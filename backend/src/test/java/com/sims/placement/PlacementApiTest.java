package com.sims.placement;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.application.ApplicationService;
import com.sims.common.error.ApiException;
import com.sims.company.*;
import com.sims.posting.*;
import com.sims.security.SimsUserDetails;
import com.sims.term.*;
import com.sims.user.*;

/** M09/FR-31/32/75/80: real PostgreSQL, role matrix, lifecycle, capacity and stale/concurrent writes. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Tag("M09")
class PlacementApiTest {
    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired TermRepository terms;
    @Autowired PostingRepository postings;
    @Autowired PlacementRepository placements;
    @Autowired ApplicationService applications;
    @Autowired PlacementService service;
    @Autowired PlacementQueryService query;
    @Autowired PasswordEncoder encoder;
    static String hash;
    SimsUserDetails student, secondStudent, coordinator, companyUser, otherCompany, lecturer, otherLecturer;
    Company company;
    Term term;
    Posting posting;
    Placement placement;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        if (hash == null) hash = encoder.encode("M09-test-only-password"); // gitleaks:allow
        company = companies.save(new Company("Lá Me Kiểm thử", null, null));
        var another = companies.save(new Company("Doanh nghiệp khác", null, null));
        student = account("sv.a", Role.STUDENT, null);
        secondStudent = account("sv.b", Role.STUDENT, null);
        coordinator = account("dpv", Role.COORDINATOR, null);
        companyUser = account("dn.a", Role.COMPANY, company.getId());
        otherCompany = account("dn.b", Role.COMPANY, another.getId());
        lecturer = account("gv.a", Role.LECTURER, null);
        otherLecturer = account("gv.b", Role.LECTURER, null);
        var today = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        term = terms.save(new Term("Kỳ kiểm thử M09", today, today.plusDays(100), today.minusDays(2), today.plusDays(20), TermStatus.OPEN));
        posting = published("Lập trình Java", company, term);
        placement = applications.approve(coordinator, applications.apply(student, posting.getId()).getId(), null, null, null).placement();
    }
    private SimsUserDetails account(String name, Role role, Long companyId) {
        return new SimsUserDetails(users.save(new AppUser(name + "@sims.example.edu", hash, name, role, UserStatus.ACTIVE, companyId)));
    }
    private Posting published(String name, Company c, Term t) {
        var today = LocalDate.now(java.time.ZoneId.of("Asia/Ho_Chi_Minh"));
        Posting p = Posting.submit(c, t, new Posting.PostingContent(name, "Mô tả", "Java", 1, "TP. Thử", WorkMode.HYBRID,
                today.plusDays(10), today.plusDays(30), today.plusDays(90)), companyUser.id(), Instant.now());
        p.publish(coordinator.id(), Instant.now());
        return postings.saveAndFlush(p);
    }
    private String body(long lecturerId, long version) { return "{\"lecturerId\":" + lecturerId + ",\"version\":" + version + "}"; }
    private org.springframework.test.web.servlet.ResultActions assign(SimsUserDetails who, long lecturerId, long version) throws Exception {
        return mvc.perform(put("/api/v1/placements/{id}/lecturer", placement.getId()).with(user(who)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(body(lecturerId, version)));
    }
    private org.springframework.test.web.servlet.ResultActions cancel(SimsUserDetails who, String reason, long version) throws Exception {
        return mvc.perform(post("/api/v1/placements/{id}/cancel", placement.getId()).with(user(who)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"" + reason + "\",\"version\":" + version + "}"));
    }

    @Test
    void listAndDetailApplyRoleScopeBeforeFiltersAndPagination() throws Exception {
        applications.approve(coordinator, applications.apply(secondStudent, published("React", company, term).getId()).getId(), otherLecturer.id(), null, null);
        assign(coordinator, lecturer.id(), 0).andExpect(status().isOk());
        for (SimsUserDetails who : List.of(student, lecturer)) {
            mvc.perform(get("/api/v1/placements").with(user(who))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(placement.getId()));
        }
        mvc.perform(get("/api/v1/placements").with(user(companyUser)).param("size", "1"))
                .andExpect(jsonPath("$.total").value(2)).andExpect(jsonPath("$.items.length()").value(1));
        mvc.perform(get("/api/v1/placements").with(user(otherCompany)).param("companyId", company.getId().toString()))
                .andExpect(jsonPath("$.total").value(0));
        for (SimsUserDetails who : List.of(secondStudent, otherCompany, otherLecturer)) {
            mvc.perform(get("/api/v1/placements/{id}", placement.getId()).with(user(who))).andExpect(status().isNotFound());
        }
        mvc.perform(get("/api/v1/placements").with(user(coordinator)).param("q", "jAvA").param("termId", term.getId().toString()))
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].student.fullName").value("sv.a"));
        mvc.perform(get("/api/v1/placements").with(user(lecturer)).param("lecturerId", otherLecturer.id().toString()))
                .andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void assignmentRemovesFlagGrantsAccessAndAppendsActorAndTimeToHistory() throws Exception {
        mvc.perform(get("/api/v1/placements").with(user(coordinator)).param("lecturerNeeded", "true"))
                .andExpect(jsonPath("$.total").value(1));
        assign(coordinator, lecturer.id(), 0).andExpect(status().isOk()).andExpect(jsonPath("$.lecturerNeeded").value(false))
                .andExpect(jsonPath("$.lecturer.id").value(lecturer.id()));
        mvc.perform(get("/api/v1/placements").with(user(coordinator)).param("lecturerNeeded", "true"))
                .andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/students/{id}/profile", student.id()).with(user(lecturer))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/placements/{id}/audit", placement.getId()).with(user(coordinator)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].action").value("LECTURER_ASSIGNED"))
                .andExpect(jsonPath("$[0].actor").value("dpv")).andExpect(jsonPath("$[0].at").isNotEmpty());
        assign(coordinator, otherLecturer.id(), 1).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("LECTURER_ALREADY_ASSIGNED"));
    }

    @Test
    void assignmentRejectsWrongRoleInactiveLecturerStaleAndMissingVersion() throws Exception {
        assign(coordinator, student.id(), 0).andExpect(status().isUnprocessableEntity());
        jdbc.update("update app_user set status = 'INACTIVE' where id = ?", lecturer.id());
        assign(coordinator, lecturer.id(), 0).andExpect(status().isUnprocessableEntity());
        assign(coordinator, otherLecturer.id(), 99).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_STATE"));
        mvc.perform(put("/api/v1/placements/{id}/lecturer", placement.getId()).with(user(coordinator)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"lecturerId\":" + otherLecturer.id() + "}"))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void cancellationKeepsHistoryAndApplicationAndFreesBothBr2AndSlots() throws Exception {
        long sameStudentOtherPosting = applications.apply(student, published("Autre position", company, term).getId()).getId();
        long otherStudentSamePosting = applications.apply(secondStudent, posting.getId()).getId();
        assertThatThrownBy(() -> applications.approve(coordinator, sameStudentOtherPosting, null, null, null)).isInstanceOf(ApiException.class);
        assertThatThrownBy(() -> applications.approve(coordinator, otherStudentSamePosting, null, null, null)).isInstanceOf(ApiException.class);
        cancel(coordinator, "  Đổi kế hoạch thực tập  ", 0).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED")).andExpect(jsonPath("$.cancellation.reason").value("Đổi kế hoạch thực tập"))
                .andExpect(jsonPath("$.cancellation.by").value("dpv")).andExpect(jsonPath("$.cancellation.at").isNotEmpty());
        assertThat(jdbc.queryForObject("select status from application where id = ?", String.class, placement.getApplicationId())).isEqualTo("APPROVED");
        assertThat(applications.approve(coordinator, sameStudentOtherPosting, null, null, null).placement()).isNotNull();
        assertThat(applications.approve(coordinator, otherStudentSamePosting, null, null, null).placement()).isNotNull();
        mvc.perform(get("/api/v1/placements/{id}/audit", placement.getId()).with(user(coordinator)))
                .andExpect(jsonPath("$[0].action").value("PLACEMENT_CANCELLED")).andExpect(jsonPath("$[0].reason").value("Đổi kế hoạch thực tập"));
    }

    @Test
    void cancellationRequiresReasonAndFreshVersion() throws Exception {
        cancel(coordinator, " ", 0).andExpect(status().isUnprocessableEntity());
        cancel(coordinator, "a".repeat(2001), 0).andExpect(status().isUnprocessableEntity());
        cancel(coordinator, "Lý do", 2).andExpect(status().isConflict());
        assertThat(placements.findById(placement.getId()).orElseThrow().getStatus()).isEqualTo(PlacementStatus.APPROVED);
        assertThatThrownBy(() -> service.cancel(coordinator, placement.getId(), " ", 0)).isInstanceOf(com.sims.common.error.FieldRuleException.class);
    }

    @ParameterizedTest @ValueSource(strings = {"COMPLETED", "CANCELLED"})
    void terminalPlacementsAreReadOnly(String terminal) throws Exception {
        if (terminal.equals("CANCELLED")) service.cancel(coordinator, placement.getId(), "Kết thúc kế hoạch", 0);
        else jdbc.update("update placement set status='COMPLETED', completed_at=now() where id=?", placement.getId());
        long version = placements.findById(placement.getId()).orElseThrow().getVersion();
        assign(coordinator, lecturer.id(), version).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PLACEMENT_READ_ONLY"));
        cancel(coordinator, "Lý do khác", version).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PLACEMENT_READ_ONLY"));
    }

    @Test
    void inProgressCanBeCancelledAndClosedTermsRemainReadableToStaff() throws Exception {
        jdbc.update("update placement set status = 'IN_PROGRESS' where id = ?", placement.getId());
        cancel(coordinator, "Không thể tiếp tục", 0).andExpect(status().isOk());
        jdbc.update("update term set status = 'CLOSED' where id = ?", term.getId());
        mvc.perform(get("/api/v1/placements").with(user(student))).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/placements/{id}", placement.getId()).with(user(student))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/placements").with(user(companyUser)).param("termId", term.getId().toString()))
                .andExpect(jsonPath("$.total").value(1));
    }

    @Test
    void roleMatrixAndCsrfAlsoHoldWhenServicesAreCalledDirectly() throws Exception {
        mvc.perform(get("/api/v1/placements")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/v1/placements/{id}/cancel", placement.getId()).with(user(coordinator)))
                .andExpect(status().isForbidden());
        for (SimsUserDetails who : List.of(student, companyUser, lecturer)) {
            assign(who, lecturer.id(), 0).andExpect(status().isForbidden());
            cancel(who, "Lý do", 0).andExpect(status().isForbidden());
            mvc.perform(get("/api/v1/placements/{id}/audit", placement.getId()).with(user(who))).andExpect(status().isForbidden());
            assertThatThrownBy(() -> service.assign(who, placement.getId(), lecturer.id(), 0)).isInstanceOf(ApiException.class);
            assertThatThrownBy(() -> service.cancel(who, placement.getId(), "Lý do", 0)).isInstanceOf(ApiException.class);
            assertThatThrownBy(() -> query.history(who, placement.getId())).isInstanceOf(ApiException.class);
        }
        mvc.perform(put("/api/v1/placements/{id}", placement.getId()).with(user(student)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"CANCELLED\"}"))
                .andExpect(status().isForbidden());
    }

    @Test
    void concurrentAssignmentsProduceOneAuditAndAStaleRefusal() throws Exception {
        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var futures = List.of(lecturer, otherLecturer).stream().map(who -> pool.submit(() -> {
                start.await(10, TimeUnit.SECONDS);
                return assign(coordinator, who.id(), 0).andReturn().getResponse().getStatus();
            })).toList();
            start.countDown();
            assertThat(List.of(futures.get(0).get(30, TimeUnit.SECONDS), futures.get(1).get(30, TimeUnit.SECONDS))).containsExactlyInAnyOrder(200, 409);
        }
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action='LECTURER_ASSIGNED'", Long.class, placement.getId())).isEqualTo(1);
    }
}
