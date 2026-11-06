package com.sims.term;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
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
import org.springframework.transaction.support.TransactionTemplate;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.application.ApplicationService;
import com.sims.common.error.ApiException;
import com.sims.company.*;
import com.sims.posting.*;
import com.sims.security.SimsUserDetails;
import com.sims.user.*;

/** M10: FR-15/79/80, PA-19 and intake serialization against real PostgreSQL. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Tag("M10")
class TermManagementApiTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper json;
    @Autowired JdbcTemplate jdbc;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired TermRepository terms;
    @Autowired PostingRepository postings;
    @Autowired PostingService postingService;
    @Autowired TermService termService;
    @Autowired ApplicationService applications;
    @Autowired PasswordEncoder encoder;
    @Autowired TransactionTemplate tx;
    static String hash;
    SimsUserDetails coordinator, student, anotherStudent, companyUser, otherCompany, lecturer;
    Company company;
    Term term;
    Posting posting;
    long pendingApplication;
    LocalDate today;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        if (hash == null) hash = encoder.encode("M10-test-only-password"); // gitleaks:allow
        company = companies.save(new Company("Công ty M10", null, null));
        var other = companies.save(new Company("Doanh nghiệp khác", null, null));
        coordinator = account("dpv", Role.COORDINATOR, null); student = account("sv", Role.STUDENT, null);
        anotherStudent = account("sv.b", Role.STUDENT, null); companyUser = account("dn", Role.COMPANY, company.getId());
        otherCompany = account("dn.b", Role.COMPANY, other.getId()); lecturer = account("gv", Role.LECTURER, null);
        today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        term = terms.save(new Term("Kỳ hiện tại", today, today.plusDays(100), today.minusDays(10), today.plusDays(10), TermStatus.OPEN));
        posting = published(term);
        pendingApplication = applications.apply(student, posting.getId()).getId();
    }
    private SimsUserDetails account(String name, Role role, Long companyId) {
        return new SimsUserDetails(users.save(new AppUser(name + "@sims.example.edu", hash, name, role, UserStatus.ACTIVE, companyId)));
    }
    private Posting published(Term term) {
        Posting p = Posting.submit(company, term, new Posting.PostingContent("Vị trí Java", "Mô tả", "Java", 3, "TP. Thử", WorkMode.REMOTE,
                today.plusDays(10), today.plusDays(30), today.plusDays(90)), companyUser.id(), Instant.now());
        p.publish(coordinator.id(), Instant.now()); return postings.saveAndFlush(p);
    }
    private Map<String, Object> termBody(Map<String, Object> overrides) {
        var body = new LinkedHashMap<String, Object>();
        body.put("name", "Kỳ mới"); body.put("startDate", today.toString()); body.put("endDate", today.plusDays(90).toString());
        body.put("applicationOpenDate", today.toString()); body.put("applicationCloseDate", today.toString()); body.put("version", 0);
        body.putAll(overrides); return body;
    }
    private org.springframework.test.web.servlet.ResultActions termStatus(String action, long version) throws Exception {
        return mvc.perform(post("/api/v1/terms/{id}/" + action, term.getId()).with(user(coordinator)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"version\":" + version + "}"));
    }
    private org.springframework.test.web.servlet.ResultActions closePosting(SimsUserDetails who, long version) throws Exception {
        return mvc.perform(post("/api/v1/postings/{id}/close", posting.getId()).with(user(who)).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"version\":" + version + "}"));
    }

    @Test
    void coordinatorCreatesEditsAndAuditsASeparateApplicationWindowIncludingOneDayWindows() throws Exception {
        JsonNode created = json.readTree(mvc.perform(post("/api/v1/terms").with(user(coordinator)).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(termBody(Map.of("name", "  Kỳ mới  ")))))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.name").value("Kỳ mới"))
                .andExpect(jsonPath("$.status").value("OPEN")).andReturn().getResponse().getContentAsString());
        long id = created.get("id").asLong();
        mvc.perform(put("/api/v1/terms/{id}", id).with(user(coordinator)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(termBody(Map.of("name", "Kỳ mới cập nhật", "endDate", today.plusDays(120).toString())))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.version").value(1));
        assertThat(jdbc.queryForList("select action from audit_log where entity_type='term' and entity_id=? order by id", String.class, id))
                .containsExactly("TERM_CREATED", "TERM_UPDATED");
    }

    @Test
    void invalidDatesMissingFieldsAndDuplicateNamesGiveFieldMessagesWithoutSaving() throws Exception {
        mvc.perform(post("/api/v1/terms").with(user(coordinator)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors.length()").value(5));
        mvc.perform(post("/api/v1/terms").with(user(coordinator)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(termBody(Map.of("endDate", today.toString(), "applicationCloseDate", today.minusDays(1).toString())))))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors.length()").value(2));
        mvc.perform(post("/api/v1/terms").with(user(coordinator)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(termBody(Map.of("name", term.getName())))))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].field").value("name"));
        assertThat(terms.count()).isEqualTo(1);
    }

    @Test
    void closingBlocksNewPostingsApplicationsAndApprovalsButKeepsPendingHistoryAndAllowsRejection() throws Exception {
        termStatus("close", 0).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLOSED"));
        assertThat(jdbc.queryForObject("select status from application where id=?", String.class, pendingApplication)).isEqualTo("PENDING");
        mvc.perform(get("/api/v1/terms").with(user(student))).andExpect(jsonPath("$.length()").value(0));
        mvc.perform(get("/api/v1/terms/{id}", term.getId()).with(user(companyUser))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/terms").with(user(lecturer))).andExpect(jsonPath("$[0].status").value("CLOSED"));
        mvc.perform(get("/api/v1/postings").with(user(student)).param("termId", term.getId().toString())).andExpect(jsonPath("$.total").value(0));
        mvc.perform(post("/api/v1/postings/{id}/applications", posting.getId()).with(user(anotherStudent)).with(csrf()))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value("TERM_CLOSED_FOR_APPLICATIONS"));
        var input = new PostingService.PostingInput(term.getId(), new Posting.PostingContent("Tin mới", "Mô tả", "Java", 1, "TP. Thử", WorkMode.REMOTE,
                today.plusDays(1), today.plusDays(30), today.plusDays(90)));
        assertThatThrownBy(() -> postingService.create(companyUser, input)).isInstanceOf(com.sims.common.error.FieldRuleException.class);
        mvc.perform(post("/api/v1/applications/{id}/approve", pendingApplication).with(user(coordinator)).with(csrf()))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value("TERM_CLOSED_FOR_APPROVAL"));
        mvc.perform(post("/api/v1/applications/{id}/reject", pendingApplication).with(user(coordinator)).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("REJECTED"));
    }

    @Test
    void closedTermsCanBeEditedAndReopenedWithoutMutatingChildStatuses() throws Exception {
        termStatus("close", 0).andExpect(status().isOk());
        mvc.perform(put("/api/v1/terms/{id}", term.getId()).with(user(coordinator)).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(termBody(Map.of("name", "Kỳ sửa khi đóng", "version", 1)))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLOSED"));
        termStatus("open", 2).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("OPEN"));
        mvc.perform(post("/api/v1/postings/{id}/applications", posting.getId()).with(user(anotherStudent)).with(csrf())).andExpect(status().isCreated());
        assertThat(jdbc.queryForObject("select status from application where id=?", String.class, pendingApplication)).isEqualTo("PENDING");
        assertThat(jdbc.queryForList("select action from audit_log where entity_type='term' and entity_id=? order by id", String.class, term.getId()))
                .containsExactly("TERM_CLOSED", "TERM_UPDATED", "TERM_OPENED");
    }

    @Test
    void openTermOutsideWindowStillListsPostingsButRefusesApplications() throws Exception {
        jdbc.update("update term set application_close_date=? where id=?", today.minusDays(1), term.getId());
        mvc.perform(get("/api/v1/postings").with(user(anotherStudent))).andExpect(jsonPath("$.total").value(1));
        mvc.perform(post("/api/v1/postings/{id}/applications", posting.getId()).with(user(anotherStudent)).with(csrf()))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value("APPLICATION_WINDOW_CLOSED"));
    }

    @Test
    void closingPostingKeepsPendingApplicationsDecidableAndApplicantHistoryReadable() throws Exception {
        closePosting(companyUser, 0).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("CLOSED"));
        mvc.perform(get("/api/v1/postings").with(user(student))).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/postings/{id}", posting.getId()).with(user(student))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/postings/{id}", posting.getId()).with(user(anotherStudent))).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/postings/{id}/applications", posting.getId()).with(user(anotherStudent)).with(csrf()))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value("POSTING_NOT_PUBLISHED"));
        mvc.perform(post("/api/v1/applications/{id}/approve", pendingApplication).with(user(coordinator)).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("APPROVED"));
        assertThat(jdbc.queryForObject("select count(*) from audit_log where action='POSTING_CLOSED' and entity_type='posting' and entity_id=? and actor_id=?", Long.class, posting.getId(), companyUser.id())).isEqualTo(1);
    }

    @Test
    void onlyOwnerCompanyOrCoordinatorCanCloseAPublishedPosting() throws Exception {
        closePosting(otherCompany, 0).andExpect(status().isNotFound());
        for (SimsUserDetails who : List.of(student, lecturer)) {
            closePosting(who, 0).andExpect(status().isForbidden());
            assertThatThrownBy(() -> postingService.close(who, posting.getId(), 0L)).isInstanceOf(ApiException.class);
        }
        closePosting(coordinator, 99).andExpect(status().isConflict());
        jdbc.update("update posting set status='PENDING' where id=?", posting.getId());
        closePosting(coordinator, 0).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("POSTING_NOT_PUBLISHED_FOR_CLOSE"));
    }

    @Test
    void postingTermFiltersAndCountsPreserveHistoricalScope() throws Exception {
        Term previous = terms.save(new Term("Kỳ cũ", today.minusDays(100), today.minusDays(10), today.minusDays(100), today.minusDays(20), TermStatus.OPEN));
        published(previous); previous.close(); terms.saveAndFlush(previous);
        mvc.perform(get("/api/v1/postings").with(user(coordinator)).param("termId", previous.getId().toString()))
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].term.name").value("Kỳ cũ"));
        mvc.perform(get("/api/v1/postings/counts").with(user(coordinator)).param("termId", previous.getId().toString()))
                .andExpect(jsonPath("$.PUBLISHED").value(1));
        mvc.perform(get("/api/v1/postings").with(user(student)).param("termId", previous.getId().toString())).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/postings").with(user(otherCompany)).param("termId", previous.getId().toString())).andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void termWritesRequireCoordinatorFreshVersionAndCsrfIncludingDirectServiceCalls() throws Exception {
        mvc.perform(post("/api/v1/terms").with(user(coordinator))).andExpect(status().isForbidden());
        for (SimsUserDetails who : List.of(student, companyUser, lecturer)) {
            mvc.perform(post("/api/v1/terms").with(user(who)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(termBody(Map.of()))))
                    .andExpect(status().isForbidden());
            mvc.perform(put("/api/v1/terms/{id}", term.getId()).with(user(who)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                    .andExpect(status().isForbidden());
            mvc.perform(post("/api/v1/terms/{id}/close", term.getId()).with(user(who)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{\"version\":0}"))
                    .andExpect(status().isForbidden());
            assertThatThrownBy(() -> termService.changeStatus(who, term.getId(), TermStatus.CLOSED, 0L)).isInstanceOf(ApiException.class);
            assertThatThrownBy(() -> termService.create(who, new TermService.Change("A", today, today.plusDays(1), today, today))).isInstanceOf(ApiException.class);
        }
        termStatus("close", 9).andExpect(status().isConflict());
        mvc.perform(post("/api/v1/terms/{id}/close", term.getId()).with(user(coordinator)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isUnprocessableEntity());
        mvc.perform(get("/api/v1/terms").with(user(coordinator)).param("status", "FORGED")).andExpect(status().isBadRequest());
    }

    @ParameterizedTest @ValueSource(strings = {"term", "posting"})
    void closingAndConcurrentIntakeSerializeBeforeNewApplicationsAreAccepted(String resource) throws Exception {
        var changed = new CountDownLatch(1); var release = new CountDownLatch(1); var started = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var closing = pool.submit(() -> tx.execute(ignored -> {
                if (resource.equals("term")) termService.changeStatus(coordinator, term.getId(), TermStatus.CLOSED, 0L);
                else postingService.close(coordinator, posting.getId(), 0L);
                changed.countDown();
                try { if (!release.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("release timeout"); }
                catch (InterruptedException ex) { Thread.currentThread().interrupt(); throw new IllegalStateException(ex); }
                return true;
            }));
            assertThat(changed.await(10, TimeUnit.SECONDS)).isTrue();
            var submitting = pool.submit(() -> { started.countDown();
                return mvc.perform(post("/api/v1/postings/{id}/applications", posting.getId()).with(user(anotherStudent)).with(csrf()))
                        .andReturn().getResponse().getStatus(); });
            assertThat(started.await(10, TimeUnit.SECONDS)).isTrue();
            try { assertThatThrownBy(() -> submitting.get(150, TimeUnit.MILLISECONDS)).isInstanceOf(TimeoutException.class); }
            finally { release.countDown(); }
            assertThat(closing.get(15, TimeUnit.SECONDS)).isTrue();
            assertThat(submitting.get(15, TimeUnit.SECONDS)).isEqualTo(422);
        } finally { release.countDown(); }
        assertThat(jdbc.queryForObject("select count(*) from application where student_id=?", Long.class, anotherStudent.id())).isZero();
    }
}
