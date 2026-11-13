package com.sims.cancellation;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.application.ApplicationService;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.placement.Placement;
import com.sims.placement.PlacementRepository;
import com.sims.posting.Posting;
import com.sims.posting.PostingRepository;
import com.sims.posting.WorkMode;
import com.sims.security.SimsUserDetails;
import com.sims.student.StudentProfile;
import com.sims.student.StudentProfileRepository;
import com.sims.term.Term;
import com.sims.term.TermRepository;
import com.sims.term.TermStatus;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/** M14 (FR-33, FR-74, FR-77, FR-65 part, PA-20, PA-27): real PostgreSQL; role matrix, state rules and audit. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Tag("M14")
class M14ApiTest {
    static String hash;

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired AppUserRepository users;
    @Autowired StudentProfileRepository profiles;
    @Autowired CompanyRepository companies;
    @Autowired TermRepository terms;
    @Autowired PostingRepository postings;
    @Autowired ApplicationService applications;
    @Autowired PlacementRepository placements;
    @Autowired PasswordEncoder encoder;
    SimsUserDetails student, otherStudent, coordinator, companyUser, lecturer, otherLecturer;
    Placement placement, otherPlacement;
    LocalDate today;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        if (hash == null) hash = encoder.encode("M14-test-only-password"); // gitleaks:allow
        Company company = companies.save(new Company("Lá Me Kiểm thử", null, null));
        student = account("sv.a", Role.STUDENT, null);
        otherStudent = account("sv.b", Role.STUDENT, null);
        coordinator = account("dpv", Role.COORDINATOR, null);
        companyUser = account("dn.a", Role.COMPANY, company.getId());
        lecturer = account("gv.a", Role.LECTURER, null);
        otherLecturer = account("gv.b", Role.LECTURER, null);
        profiles.save(new StudentProfile(student.id(), "2299001", "MT22KH01", "Khoa học Máy tính", null, null));
        profiles.save(new StudentProfile(otherStudent.id(), "2299002", "MT22KT02", "Kỹ thuật Máy tính", null, null));
        today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        Term term = terms.save(new Term("Kỳ kiểm thử M14", today.minusDays(30), today.plusDays(100), today.minusDays(40), today.plusDays(20), TermStatus.OPEN));
        Posting posting = Posting.submit(company, term, new Posting.PostingContent("Lập trình Java", "Mô tả", "Java", 3, "TP. Thử",
                WorkMode.HYBRID, today.plusDays(10), today.plusDays(30), today.plusDays(90)), companyUser.id(), Instant.now());
        posting.publish(coordinator.id(), Instant.now());
        posting = postings.saveAndFlush(posting);
        placement = applications.approve(coordinator, applications.apply(student, posting.getId()).getId(), lecturer.id(), null, null).placement();
        otherPlacement = applications.approve(coordinator, applications.apply(otherStudent, posting.getId()).getId(), lecturer.id(), null, null).placement();
    }

    private SimsUserDetails account(String name, Role role, Long companyId) {
        return new SimsUserDetails(users.save(new AppUser(name + "@sims.example.edu", hash, name, role, UserStatus.ACTIVE, companyId)));
    }

    private ResultActions send(MockHttpServletRequestBuilder b, SimsUserDetails who, String body) throws Exception {
        return mvc.perform(b.with(user(who)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private JsonNode read(ResultActions r) throws Exception {
        return json.readTree(r.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private long version(Long placementId) {
        return placements.findById(placementId).orElseThrow().getVersion();
    }

    @Test
    void changingTheLecturerMovesAccessAndIsAudited() throws Exception {
        String url = "/api/v1/placements/{id}/lecturer/change";
        send(put(url, placement.getId()), lecturer, "{\"lecturerId\":" + otherLecturer.id() + ",\"version\":0}").andExpect(status().isForbidden());
        send(put(url, placement.getId()), coordinator, "{\"lecturerId\":" + lecturer.id() + ",\"version\":" + version(placement.getId()) + "}")
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].code").value("SAME_LECTURER"));
        send(put(url, placement.getId()), coordinator, "{\"lecturerId\":" + otherLecturer.id() + ",\"version\":99}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_STATE"));
        send(put(url, placement.getId()), coordinator, "{\"lecturerId\":" + otherLecturer.id() + ",\"version\":" + version(placement.getId()) + "}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.lecturer.id").value(otherLecturer.id()));
        mvc.perform(get("/api/v1/placements/{id}", placement.getId()).with(user(lecturer))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/placements/{id}/milestones", placement.getId()).with(user(lecturer))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/placements/{id}", placement.getId()).with(user(otherLecturer))).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select new_value from audit_log where action = 'LECTURER_CHANGED' and entity_id = ?", String.class, placement.getId()))
                .contains(String.valueOf(otherLecturer.id()));

        jdbc.update("update placement set lecturer_id = null where id = ?", otherPlacement.getId());
        send(put(url, otherPlacement.getId()), coordinator, "{\"lecturerId\":" + otherLecturer.id() + ",\"version\":" + version(otherPlacement.getId()) + "}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("NO_LECTURER_TO_CHANGE"));
    }

    @Test
    void studentRequestsOnceAndCannotChangeTheStatus() throws Exception {
        String url = "/api/v1/placements/{id}/cancellation-requests";
        JsonNode listing = read(mvc.perform(get(url, placement.getId()).with(user(student))).andExpect(status().isOk()));
        assertThat(listing.get("canRequest").asBoolean()).isTrue();
        send(post(url, placement.getId()), student, "{\"reason\":\"  \"}").andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("reason"));
        send(post(url, placement.getId()), otherStudent, "{\"reason\":\"Lạ\"}").andExpect(status().isNotFound());
        for (SimsUserDetails who : new SimsUserDetails[] {lecturer, coordinator, companyUser}) {
            send(post(url, placement.getId()), who, "{\"reason\":\"Lạ\"}").andExpect(status().isForbidden());
        }
        send(post(url, placement.getId()), student, "{\"reason\":\"Gia đình chuyển nơi ở.\"}").andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("OPEN")).andExpect(jsonPath("$.reason").value("Gia đình chuyển nơi ở."));
        send(post(url, placement.getId()), student, "{\"reason\":\"Lần hai\"}").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("OPEN_REQUEST_EXISTS"));
        assertThat(read(mvc.perform(get(url, placement.getId()).with(user(student)))).get("canRequest").asBoolean()).isFalse();
        assertThat(placements.findById(placement.getId()).orElseThrow().getStatus().name()).isEqualTo("APPROVED");
        mvc.perform(get(url, placement.getId()).with(user(lecturer))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/cancellation-requests/open-count").with(user(coordinator))).andExpect(jsonPath("$.open").value(1));
        mvc.perform(get("/api/v1/cancellation-requests/open-count").with(user(student))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/placements").param("openRequest", "true").with(user(coordinator)))
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(placement.getId()));
    }

    @Test
    void declineNeedsANoteAndAllowsANewRequest() throws Exception {
        JsonNode r = read(send(post("/api/v1/placements/{id}/cancellation-requests", placement.getId()), student, "{\"reason\":\"Lý do A\"}"));
        long id = r.get("id").asLong();
        send(post("/api/v1/cancellation-requests/{id}/decline", id), coordinator, "{\"note\":\" \",\"version\":0}")
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].message").value("Vui lòng nhập ghi chú."));
        send(post("/api/v1/cancellation-requests/{id}/decline", id), student, "{\"note\":\"x\",\"version\":0}").andExpect(status().isForbidden());
        send(post("/api/v1/cancellation-requests/{id}/decline", id), coordinator, "{\"note\":\"Còn 3 tuần, nên hoàn thành.\",\"version\":0}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DECLINED")).andExpect(jsonPath("$.decidedBy").value("dpv"));
        send(post("/api/v1/cancellation-requests/{id}/accept", id), coordinator, "{\"version\":1}").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("REQUEST_NOT_OPEN"));
        assertThat(placements.findById(placement.getId()).orElseThrow().getStatus().name()).isEqualTo("APPROVED");
        send(post("/api/v1/placements/{id}/cancellation-requests", placement.getId()), student, "{\"reason\":\"Lý do B\"}").andExpect(status().isCreated());
        assertThat(jdbc.queryForList("select action from audit_log where entity_id = ? and entity_type = 'placement' order by id", String.class, placement.getId()))
                .containsSubsequence("CANCELLATION_REQUESTED", "CANCELLATION_REQUEST_DECLINED", "CANCELLATION_REQUESTED");
    }

    @Test
    void acceptCancelsThePlacementWithTheRequestReason() throws Exception {
        long id = read(send(post("/api/v1/placements/{id}/cancellation-requests", placement.getId()), student, "{\"reason\":\"Nhận học bổng trao đổi.\"}")).get("id").asLong();
        send(post("/api/v1/cancellation-requests/{id}/accept", id), coordinator, "{\"version\":5}").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STALE_STATE"));
        send(post("/api/v1/cancellation-requests/{id}/accept", id), coordinator, "{\"version\":0}").andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ACCEPTED"));
        Placement p = placements.findById(placement.getId()).orElseThrow();
        assertThat(p.getStatus().name()).isEqualTo("CANCELLED");
        assertThat(p.getCancellationReason()).isEqualTo("Nhận học bổng trao đổi.");
        mvc.perform(get("/api/v1/cancellation-requests/open-count").with(user(coordinator))).andExpect(jsonPath("$.open").value(0));
        assertThat(jdbc.queryForList("select action from audit_log where entity_id = ? and entity_type = 'placement' order by id", String.class, placement.getId()))
                .containsSubsequence("CANCELLATION_REQUESTED", "PLACEMENT_CANCELLED", "CANCELLATION_REQUEST_ACCEPTED");
        assertThat(read(mvc.perform(get("/api/v1/placements/{id}/cancellation-requests", placement.getId()).with(user(coordinator)))).get("canDecide").asBoolean()).isFalse();
    }

    @Test
    void lecturerListFiltersAndSortsByClassStatusAndOverdue() throws Exception {
        jdbc.update("insert into milestone (placement_id, title, due_date, sort_order, status) values (?, 'Quá hạn', ?, 99, 'OPEN')", otherPlacement.getId(), today.minusDays(2));
        jdbc.update("insert into milestone (placement_id, title, due_date, sort_order, status) values (?, 'Còn hạn', ?, 99, 'OPEN')", placement.getId(), today);
        mvc.perform(get("/api/v1/placements/classes").with(user(lecturer))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0]").value("MT22KH01")).andExpect(jsonPath("$[1]").value("MT22KT02"));
        mvc.perform(get("/api/v1/placements/classes").with(user(coordinator))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/placements").param("className", "MT22KT02").with(user(lecturer)))
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(otherPlacement.getId()));
        mvc.perform(get("/api/v1/placements").param("overdue", "true").with(user(lecturer)))
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].overdueMilestones").value(true));
        mvc.perform(get("/api/v1/placements").param("sort", "lop").with(user(lecturer)))
                .andExpect(jsonPath("$.items[0].student.className").value("MT22KH01"))
                .andExpect(jsonPath("$.items[1].student.className").value("MT22KT02"))
                .andExpect(jsonPath("$.items[0].overdueMilestones").value(false));
        mvc.perform(get("/api/v1/placements").param("overdue", "true").with(user(otherLecturer))).andExpect(jsonPath("$.total").value(0));
    }
}
