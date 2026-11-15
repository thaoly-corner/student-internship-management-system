package com.sims.progress;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.application.ApplicationService;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.placement.Placement;
import com.sims.placement.PlacementRepository;
import com.sims.placement.PlacementService;
import com.sims.posting.Posting;
import com.sims.posting.PostingRepository;
import com.sims.posting.WorkMode;
import com.sims.security.SimsUserDetails;
import com.sims.term.Term;
import com.sims.term.TermRepository;
import com.sims.term.TermStatus;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/** M13 (FR-40..43, FR-76, PA-17): real PostgreSQL; week rules, BR8, edit window, scope and comment matrix. */
@SpringBootTest(properties = "sims.storage.root=target/test-files/m13")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Tag("M13")
class ProgressApiTest {
    static String hash;

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired TermRepository terms;
    @Autowired PostingRepository postings;
    @Autowired ApplicationService applications;
    @Autowired PlacementService placementService;
    @Autowired PlacementRepository placements;
    @Autowired PasswordEncoder encoder;
    SimsUserDetails student, otherStudent, coordinator, companyUser, lecturer, otherLecturer;
    Placement placement;
    LocalDate today, thisWeek, start;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        if (hash == null) hash = encoder.encode("M13-test-only-password"); // gitleaks:allow
        Company company = companies.save(new Company("Lá Me Kiểm thử", null, null));
        student = account("sv.a", Role.STUDENT, null);
        otherStudent = account("sv.b", Role.STUDENT, null);
        coordinator = account("dpv", Role.COORDINATOR, null);
        companyUser = account("dn.a", Role.COMPANY, company.getId());
        lecturer = account("gv.a", Role.LECTURER, null);
        otherLecturer = account("gv.b", Role.LECTURER, null);
        today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        thisWeek = ReportingWeeks.mondayOf(today);
        Term term = terms.save(new Term("Kỳ kiểm thử M13", today.minusDays(60), today.plusDays(100), today.minusDays(70), today.plusDays(20), TermStatus.OPEN));
        Posting posting = Posting.submit(company, term, new Posting.PostingContent("Lập trình Java", "Mô tả", "Java", 3, "TP. Thử",
                WorkMode.HYBRID, today.plusDays(10), today.plusDays(30), today.plusDays(90)), companyUser.id(), Instant.now());
        posting.publish(coordinator.id(), Instant.now());
        posting = postings.saveAndFlush(posting);
        placement = applications.approve(coordinator, applications.apply(student, posting.getId()).getId(), null, null, null).placement();
        applications.approve(coordinator, applications.apply(otherStudent, posting.getId()).getId(), otherLecturer.id(), null, null);
        // Test data only: the placement started three weeks ago (the date-driven start itself is M17).
        start = thisWeek.minusWeeks(3).plusDays(2);
        jdbc.update("update placement set start_date = ?, planned_end_date = ? where id = ?", start, today.plusDays(60), placement.getId());
    }

    private SimsUserDetails account(String name, Role role, Long companyId) {
        return new SimsUserDetails(users.save(new AppUser(name + "@sims.example.edu", hash, name, role, UserStatus.ACTIVE, companyId)));
    }

    private void assignLecturer() {
        placementService.assign(coordinator, placement.getId(), lecturer.id(), placements.findById(placement.getId()).orElseThrow().getVersion());
    }

    private ResultActions submit(SimsUserDetails who, LocalDate week, String work, String blockers, String next, MockMultipartFile file) throws Exception {
        var request = multipart("/api/v1/placements/{id}/progress-updates", placement.getId());
        if (file != null) request.file(file);
        if (week != null) request.param("weekStart", week.toString());
        if (work != null) request.param("completedWork", work);
        if (blockers != null) request.param("blockers", blockers);
        if (next != null) request.param("nextSteps", next);
        return mvc.perform(request.with(user(who)).with(csrf()));
    }

    private ResultActions edit(SimsUserDetails who, long id, long version, String work) throws Exception {
        var request = multipart(HttpMethod.PUT, "/api/v1/progress-updates/{id}", id);
        request.param("version", String.valueOf(version)).param("completedWork", work).param("blockers", "Không có").param("nextSteps", "Tiếp tục");
        return mvc.perform(request.with(user(who)).with(csrf()));
    }

    private JsonNode ok(ResultActions actions) throws Exception {
        return json.readTree(actions.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private JsonNode get(SimsUserDetails who, String path, Object... vars) throws Exception {
        return ok(mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get(path, vars).with(user(who))).andExpect(status().isOk()));
    }

    private static MockMultipartFile pdf(String name) {
        byte[] bytes = new byte[128];
        Arrays.fill(bytes, (byte) ' ');
        System.arraycopy("%PDF-1.7".getBytes(StandardCharsets.US_ASCII), 0, bytes, 0, 8);
        return new MockMultipartFile("files", name, "application/pdf", bytes);
    }

    @Test
    void reportingWeeksFollowPa17() {
        LocalDate monday = LocalDate.of(2026, 11, 9);
        assertThat(ReportingWeeks.mondayOf(LocalDate.of(2026, 11, 15))).isEqualTo(monday);
        assertThat(ReportingWeeks.number(LocalDate.of(2026, 11, 11), monday)).isEqualTo(1);
        assertThat(ReportingWeeks.number(LocalDate.of(2026, 11, 11), monday.plusWeeks(2))).isEqualTo(3);
        assertThat(ReportingWeeks.allowed(LocalDate.of(2026, 11, 11), LocalDate.of(2027, 1, 1), LocalDate.of(2026, 11, 23)))
                .containsExactly(monday, monday.plusWeeks(1), monday.plusWeeks(2));
        assertThat(ReportingWeeks.isAllowed(monday.plusWeeks(1), monday, monday.plusDays(30), monday.plusDays(6))).as("future week").isFalse();
        assertThat(ReportingWeeks.isAllowed(monday.plusDays(1), monday, monday.plusDays(30), monday.plusDays(20))).as("not a Monday").isFalse();
        assertThat(ReportingWeeks.editable(monday, monday.plusDays(6))).as("Sunday").isTrue();
        assertThat(ReportingWeeks.editable(monday, monday.plusDays(7))).as("next Monday 00:00").isFalse();
    }

    @Test
    void submissionIsRefusedWithoutALecturer() throws Exception {
        JsonNode listing = get(student, "/api/v1/placements/{id}/progress-updates", placement.getId());
        assertThat(listing.get("canCreate").asBoolean()).isFalse();
        assertThat(listing.get("createBlocked").asText()).isEqualTo("LECTURER_REQUIRED");
        submit(student, thisWeek, "Làm API", "Không có", "Viết test", null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LECTURER_REQUIRED"));
        assertThat(jdbc.queryForObject("select count(*) from progress_update", Long.class)).isZero();
    }

    @Test
    void oneUpdatePerAllowedWeekWithAllFieldsRequired() throws Exception {
        assignLecturer();
        JsonNode weeks = get(student, "/api/v1/placements/{id}/reporting-weeks", placement.getId());
        assertThat(weeks).hasSize(4);
        assertThat(weeks.get(0).get("weekStart").asText()).isEqualTo(thisWeek.toString());
        assertThat(weeks.get(0).get("weekNumber").asInt()).isEqualTo(4);

        submit(student, thisWeek, " ", null, "", null).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors.length()").value(3))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='blockers')].message").value("Vui lòng nhập vướng mắc (ghi \"Không có\" nếu không có)."));
        submit(student, thisWeek.plusWeeks(1), "a", "b", "c", null).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("WEEK_NOT_ALLOWED"));
        submit(student, thisWeek.plusDays(1), "a", "b", "c", null).andExpect(status().isUnprocessableEntity());
        submit(student, ReportingWeeks.mondayOf(start).minusWeeks(1), "a", "b", "c", null).andExpect(status().isUnprocessableEntity());

        submit(student, thisWeek, "  Làm API đăng nhập  ", "Không có", "Viết test", null).andExpect(status().isCreated())
                .andExpect(jsonPath("$.completedWork").value("Làm API đăng nhập"))
                .andExpect(jsonPath("$.weekNumber").value(4)).andExpect(jsonPath("$.canEdit").value(true));
        submit(student, thisWeek, "Lần hai", "Không", "Không", null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("WEEK_ALREADY_REPORTED"))
                .andExpect(jsonPath("$.detail").value("Tuần này đã có báo cáo. Bạn có thể sửa báo cáo đã gửi."));
        assertThat(get(student, "/api/v1/placements/{id}/reporting-weeks", placement.getId()).get(0).get("updateId").isNull()).isFalse();
    }

    @Test
    void editAllowedOnlyUntilTheFollowingMondayAndWithTheCurrentVersion() throws Exception {
        assignLecturer();
        JsonNode current = ok(submit(student, thisWeek, "Tuần này", "Không có", "Tiếp", null).andExpect(status().isCreated()));
        JsonNode past = ok(submit(student, thisWeek.minusWeeks(1), "Tuần trước", "Không có", "Tiếp", null).andExpect(status().isCreated()));
        assertThat(past.get("canEdit").asBoolean()).isFalse();
        edit(student, past.get("id").asLong(), past.get("version").asLong(), "Sửa muộn").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("EDIT_WINDOW_CLOSED"));
        edit(student, current.get("id").asLong(), current.get("version").asLong() + 3, "Cũ").andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STALE_STATE"));
        edit(student, current.get("id").asLong(), current.get("version").asLong(), "Đã sửa").andExpect(status().isOk())
                .andExpect(jsonPath("$.completedWork").value("Đã sửa"));
        edit(otherStudent, current.get("id").asLong(), current.get("version").asLong() + 1, "Lạ").andExpect(status().isNotFound());
        JsonNode list = get(student, "/api/v1/placements/{id}/progress-updates", placement.getId());
        assertThat(list.get("items").get(0).get("editable").asBoolean()).isTrue();
        assertThat(list.get("items").get(1).get("editable").asBoolean()).isFalse();
    }

    @Test
    void attachmentsAreStoredAndAnInvalidFileRollsBackTheUpdate() throws Exception {
        assignLecturer();
        submit(student, thisWeek, "a", "b", "c", new MockMultipartFile("files", "anh.pdf", "application/pdf", new byte[] {(byte) 0x89, 'P', 'N', 'G'}))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TYPE"));
        assertThat(jdbc.queryForObject("select count(*) from progress_update", Long.class)).isZero();
        JsonNode created = ok(submit(student, thisWeek, "a", "b", "c", pdf("bao-cao-tuan.pdf")).andExpect(status().isCreated()));
        long fileId = created.get("files").get(0).get("id").asLong();
        assertThat(created.get("files").get(0).get("name").asText()).isEqualTo("bao-cao-tuan.pdf");
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/v1/files/{id}", fileId).with(user(lecturer)))
                .andExpect(status().isOk());
    }

    @Test
    void readScopeAndTheCommentMatrix() throws Exception {
        assignLecturer();
        long id = ok(submit(student, thisWeek, "a", "b", "c", null)).get("id").asLong();
        for (SimsUserDetails who : new SimsUserDetails[] {student, lecturer, coordinator}) {
            get(who, "/api/v1/progress-updates/{id}", id);
            assertThat(get(who, "/api/v1/placements/{id}/progress-updates", placement.getId()).get("items")).hasSize(1);
        }
        for (SimsUserDetails who : new SimsUserDetails[] {otherStudent, otherLecturer}) {
            mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/v1/progress-updates/{id}", id).with(user(who)))
                    .andExpect(status().isNotFound());
        }
        mvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get("/api/v1/progress-updates/{id}", id).with(user(companyUser)))
                .andExpect(status().isForbidden());

        assertThat(get(lecturer, "/api/v1/progress-updates/awaiting-comment")).hasSize(1);
        String body = "{\"text\":\"Tốt, cần bổ sung test.\"}";
        mvc.perform(post("/api/v1/progress-updates/{id}/comments", id).with(user(otherLecturer)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isNotFound());
        for (SimsUserDetails who : new SimsUserDetails[] {student, coordinator}) {
            mvc.perform(post("/api/v1/progress-updates/{id}/comments", id).with(user(who)).with(csrf())
                    .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isForbidden());
        }
        mvc.perform(post("/api/v1/progress-updates/{id}/comments", id).with(user(lecturer)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"  \"}")).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("commentText"));
        mvc.perform(post("/api/v1/progress-updates/{id}/comments", id).with(user(lecturer)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(body)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.comments[0].author").value("gv.a"));

        JsonNode seen = get(student, "/api/v1/progress-updates/{id}", id);
        assertThat(seen.get("comments").get(0).get("text").asText()).isEqualTo("Tốt, cần bổ sung test.");
        assertThat(seen.get("comments").get(0).get("createdAt").asText()).isNotEmpty();
        assertThat(seen.get("canComment").asBoolean()).isFalse();
        assertThat(get(lecturer, "/api/v1/progress-updates/{id}", id).get("canComment").asBoolean()).isTrue();
        assertThat(get(lecturer, "/api/v1/progress-updates/awaiting-comment")).isEmpty();
        assertThat(get(student, "/api/v1/placements/{id}/progress-updates", placement.getId()).get("items").get(0).get("commentCount").asInt()).isEqualTo(1);
        assertThat(jdbc.queryForList("select action from audit_log where entity_type = 'placement' and entity_id = ?", String.class, placement.getId()))
                .contains("PROGRESS_UPDATE_SUBMITTED", "PROGRESS_COMMENT_ADDED");
    }

    @Test
    void previousAndNextFollowTheWeeks() throws Exception {
        assignLecturer();
        long older = ok(submit(student, thisWeek.minusWeeks(2), "a", "b", "c", null)).get("id").asLong();
        long newer = ok(submit(student, thisWeek, "a", "b", "c", null)).get("id").asLong();
        JsonNode first = get(student, "/api/v1/progress-updates/{id}", older);
        assertThat(first.get("previousId").isNull()).isTrue();
        assertThat(first.get("nextId").asLong()).isEqualTo(newer);
        assertThat(get(student, "/api/v1/progress-updates/{id}", newer).get("previousId").asLong()).isEqualTo(older);
    }

    @Test
    void cancelledPlacementRefusesWritesButStaysReadable() throws Exception {
        assignLecturer();
        long id = ok(submit(student, thisWeek, "a", "b", "c", null)).get("id").asLong();
        placementService.cancel(coordinator, placement.getId(), "Dừng", placements.findById(placement.getId()).orElseThrow().getVersion());
        submit(student, thisWeek.minusWeeks(1), "a", "b", "c", null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("PLACEMENT_READ_ONLY_WORK"));
        mvc.perform(post("/api/v1/progress-updates/{id}/comments", id).with(user(lecturer)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"x\"}")).andExpect(status().isConflict());
        assertThat(get(coordinator, "/api/v1/progress-updates/{id}", id).get("canEdit").asBoolean()).isFalse();
    }
}
