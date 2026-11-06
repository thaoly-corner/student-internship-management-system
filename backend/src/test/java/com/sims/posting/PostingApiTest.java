package com.sims.posting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.term.Term;
import com.sims.term.TermRepository;
import com.sims.term.TermStatus;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/** M05 evidence: FR-09, FR-10, FR-11, FR-12, FR-13, FR-14 (S), BR4, FR-69 (posting decisions), SRS 5.2 Postings row. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class PostingApiTest {

    private static final String PASSWORD = "Thu-nghiem-2026"; // gitleaks:allow (throwaway Testcontainers account)
    private static final String API = "/api/v1/postings";

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired TermRepository terms;
    @Autowired PasswordEncoder encoder;
    @Autowired ObjectMapper json;

    Long openTerm;
    Long closedTerm;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        String hash = encoder.encode(PASSWORD);
        Long laMe = companies.save(new Company("Công ty Lá Me Thử", null, null)).getId();
        Long songXanh = companies.save(new Company("Công ty Sông Xanh Thử", null, null)).getId();
        users.save(new AppUser("dn.a@sims.example.edu", hash, "Doanh Nghiệp A", Role.COMPANY, UserStatus.ACTIVE, laMe));
        users.save(new AppUser("dn.b@sims.example.edu", hash, "Doanh Nghiệp B", Role.COMPANY, UserStatus.ACTIVE, songXanh));
        users.save(new AppUser("dpv.tin@sims.example.edu", hash, "ThS. Điều Phối", Role.COORDINATOR, UserStatus.ACTIVE));
        users.save(new AppUser("sv.tin@sims.example.edu", hash, "Sinh Viên", Role.STUDENT, UserStatus.ACTIVE));
        users.save(new AppUser("gv.tin@sims.example.edu", hash, "Giảng Viên", Role.LECTURER, UserStatus.ACTIVE));
        openTerm = terms.save(new Term("HK1 2026–2027", LocalDate.of(2026, 8, 3), LocalDate.of(2027, 1, 15),
                LocalDate.of(2026, 6, 1), LocalDate.of(2026, 11, 30), TermStatus.OPEN)).getId();
        closedTerm = terms.save(new Term("HK2 2025–2026", LocalDate.of(2026, 1, 12), LocalDate.of(2026, 6, 5),
                LocalDate.of(2025, 11, 1), LocalDate.of(2025, 12, 15), TermStatus.CLOSED)).getId();
    }

    private MockHttpSession login(String email) throws Exception {
        return (MockHttpSession) mvc.perform(post("/api/v1/auth/login").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + email + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk()).andReturn().getRequest().getSession(false);
    }

    private Map<String, Object> posting(Map<String, Object> overrides) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("termId", openTerm);
        body.put("title", "Thực tập sinh Phát triển Backend (Java)");
        body.put("description", "Tham gia phát triển dịch vụ thanh toán.");
        body.put("requirements", "Java, Spring Boot, SQL");
        body.put("slots", 3);
        body.put("location", "TP. Thử Nghiệm");
        body.put("workMode", "HYBRID");
        body.put("applicationDeadline", "2026-12-01");
        body.put("startDate", "2027-01-04");
        body.put("endDate", "2027-03-26");
        body.putAll(overrides);
        return body;
    }

    private ResultActions create(MockHttpSession session, Map<String, Object> body) throws Exception {
        return mvc.perform(post(API).with(csrf()).session(session).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(body)));
    }

    private JsonNode created(MockHttpSession session, Map<String, Object> overrides) throws Exception {
        return json.readTree(create(session, posting(overrides)).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
    }

    private ResultActions decide(MockHttpSession session, long id, String action, Map<String, Object> body) throws Exception {
        return mvc.perform(post(API + "/" + id + "/" + action).with(csrf()).session(session)
                .contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)));
    }

    private long auditCount(String action, long postingId) {
        return jdbc.queryForObject("select count(*) from audit_log where action = ? and entity_type = 'posting' and entity_id = ?",
                Long.class, action, postingId);
    }

    @Tag("FR-09")
    @Test
    void aCompanyCreatesAPostingThatStartsPendingForItsOwnCompany() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        JsonNode posting = created(company, Map.of("title", "  Thực tập sinh Kiểm thử  "));
        assertThat(posting.get("status").asText()).isEqualTo("PENDING");
        assertThat(posting.get("company").get("name").asText()).isEqualTo("Công ty Lá Me Thử");
        assertThat(posting.get("title").asText()).isEqualTo("Thực tập sinh Kiểm thử");
        assertThat(posting.get("editable").asBoolean()).isTrue();
        assertThat(auditCount("POSTING_SUBMITTED", posting.get("id").asLong())).isEqualTo(1);
    }

    @Tag("FR-10")
    @Tag("FR-66")
    @Test
    void invalidPostingsAreRefusedWithVietnameseFieldMessagesAndNothingIsSaved() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        create(company, posting(Map.of("title", "", "slots", 0, "location", " ")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='title')].message").value("Vui lòng nhập vị trí."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='slots')].message").value("Số chỗ phải từ 1 trở lên."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='location')].message").value("Vui lòng nhập địa điểm."));

        create(company, posting(Map.of("applicationDeadline", "2027-01-05", "endDate", "2027-01-04")))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='applicationDeadline')].message")
                        .value("Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu thực tập."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='endDate')].message")
                        .value("Ngày kết thúc phải sau ngày bắt đầu thực tập."));
        assertThat(jdbc.queryForObject("select count(*) from posting", Long.class)).isZero();
    }

    @Tag("FR-10")
    @Test
    void theDeadlineMayFallOnTheStartDate() throws Exception {
        created(login("dn.a@sims.example.edu"), Map.of("applicationDeadline", "2027-01-04"));
    }

    @Tag("FR-79")
    @Test
    void aClosedTermAcceptsNoNewPostings() throws Exception {
        create(login("dn.a@sims.example.edu"), posting(Map.of("termId", closedTerm)))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("termId"))
                .andExpect(jsonPath("$.fieldErrors[0].message").value("Kỳ thực tập này đã đóng, không nhận tin mới."));
    }

    @Tag("FR-11")
    @Test
    void aCompanySeesAndTouchesOnlyItsOwnPostings() throws Exception {
        MockHttpSession a = login("dn.a@sims.example.edu");
        MockHttpSession b = login("dn.b@sims.example.edu");
        long mine = created(a, Map.of()).get("id").asLong();
        long theirs = created(b, Map.of("title", "Tin của Sông Xanh")).get("id").asLong();

        mvc.perform(get(API).session(a))
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].id").value(mine));
        mvc.perform(get(API + "/" + theirs).session(a)).andExpect(status().isNotFound());
        mvc.perform(put(API + "/" + theirs).with(csrf()).session(a).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(posting(Map.of("version", 0)))))
                .andExpect(status().isNotFound());
        mvc.perform(get(API + "/counts").session(a)).andExpect(jsonPath("$.PENDING").value(1)).andExpect(jsonPath("$.PUBLISHED").value(0));
    }

    @Tag("FR-12")
    @Tag("FR-69")
    @Test
    void theCoordinatorPublishesAPendingPostingAndTheDecisionIsRecorded() throws Exception {
        long id = created(login("dn.a@sims.example.edu"), Map.of()).get("id").asLong();
        MockHttpSession coordinator = login("dpv.tin@sims.example.edu");

        decide(coordinator, id, "publish", Map.of("version", 0))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.decidedByName").value("ThS. Điều Phối"))
                .andExpect(jsonPath("$.decidedAt").isNotEmpty());
        assertThat(auditCount("POSTING_PUBLISHED", id)).isEqualTo(1);

        // A second decision on the same posting is refused: it is no longer Pending.
        decide(coordinator, id, "reject", Map.of("reason", "Trùng tin"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("POSTING_NOT_PENDING"));
    }

    @Tag("FR-12")
    @Test
    void aRejectionNeedsAReasonAndTheCompanySeesIt() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        long id = created(company, Map.of()).get("id").asLong();
        MockHttpSession coordinator = login("dpv.tin@sims.example.edu");

        decide(coordinator, id, "reject", Map.of("reason", "  "))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].message").value("Vui lòng nhập lý do."));
        decide(coordinator, id, "reject", Map.of("reason", "Thiếu mô tả công việc cụ thể.", "version", 0))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"));
        assertThat(jdbc.queryForObject("select reason from audit_log where action = 'POSTING_REJECTED' and entity_id = ?", String.class, id))
                .isEqualTo("Thiếu mô tả công việc cụ thể.");

        mvc.perform(get(API).param("status", "REJECTED").session(company))
                .andExpect(jsonPath("$.items[0].rejectionReason").value("Thiếu mô tả công việc cụ thể."));
    }

    @Tag("FR-14")
    @Test
    void editingARejectedPostingSendsItBackForReview() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        long id = created(company, Map.of()).get("id").asLong();
        decide(login("dpv.tin@sims.example.edu"), id, "reject", Map.of("reason", "Thiếu thông tin."));

        mvc.perform(put(API + "/" + id).with(csrf()).session(company).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(posting(Map.of("description", "Mô tả đã bổ sung.", "version", 1)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.rejectionReason").doesNotExist())
                .andExpect(jsonPath("$.description").value("Mô tả đã bổ sung."));
        assertThat(auditCount("POSTING_RESUBMITTED", id)).isEqualTo(1);
    }

    @Tag("FR-14")
    @Test
    void aPublishedPostingCannotBeEdited() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        long id = created(company, Map.of()).get("id").asLong();
        decide(login("dpv.tin@sims.example.edu"), id, "publish", Map.of());

        mvc.perform(put(API + "/" + id).with(csrf()).session(company).contentType(MediaType.APPLICATION_JSON)
                        .content(json.writeValueAsString(posting(Map.of("version", 1)))))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("POSTING_NOT_EDITABLE"))
                .andExpect(jsonPath("$.detail").value("Tin đã đăng hoặc đã đóng không thể sửa."));
        mvc.perform(get(API + "/" + id).session(company)).andExpect(jsonPath("$.editable").value(false));
    }

    @Test
    void aDecisionOnAStaleVersionIsRefused() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        long id = created(company, Map.of()).get("id").asLong();
        mvc.perform(put(API + "/" + id).with(csrf()).session(company).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(posting(Map.of("slots", 4, "version", 0))))).andExpect(status().isOk());

        decide(login("dpv.tin@sims.example.edu"), id, "publish", Map.of("version", 0))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STALE_STATE"));
    }

    @Tag("FR-79")
    @Test
    void aPendingPostingCannotBePublishedOnceItsTermIsClosed() throws Exception {
        long id = created(login("dn.a@sims.example.edu"), Map.of()).get("id").asLong();
        jdbc.update("update term set status = 'CLOSED' where id = ?", openTerm);
        decide(login("dpv.tin@sims.example.edu"), id, "publish", Map.of())
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("TERM_CLOSED"));
    }

    @Tag("FR-12")
    @Test
    void theReviewQueueIsOldestFirstAndPointsToTheNextPendingPosting() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        long first = created(company, Map.of("title", "Tin 1")).get("id").asLong();
        long second = created(company, Map.of("title", "Tin 2")).get("id").asLong();
        MockHttpSession coordinator = login("dpv.tin@sims.example.edu");

        mvc.perform(get(API).param("status", "PENDING").session(coordinator))
                .andExpect(jsonPath("$.items[0].id").value(first));
        mvc.perform(get(API + "/" + first).session(coordinator))
                .andExpect(jsonPath("$.queue.position").value(1))
                .andExpect(jsonPath("$.queue.total").value(2))
                .andExpect(jsonPath("$.queue.nextPendingId").value(second));
        decide(coordinator, first, "publish", Map.of())
                .andExpect(jsonPath("$.queue.total").value(1))
                .andExpect(jsonPath("$.queue.nextPendingId").value(second));
        mvc.perform(get(API + "/counts").session(coordinator))
                .andExpect(jsonPath("$.PENDING").value(1))
                .andExpect(jsonPath("$.PUBLISHED").value(1));
    }

    @Tag("FR-65")
    @Tag("FR-68")
    @Test
    void homeCountsEqualTheTotalsOfTheListsTheyLinkTo() throws Exception {
        // M06 (DEC-07): every count on C-01 and K-01 opens a list whose total must be the same number.
        MockHttpSession a = login("dn.a@sims.example.edu");
        MockHttpSession b = login("dn.b@sims.example.edu");
        long p1 = created(a, Map.of("title", "A1")).get("id").asLong();
        created(a, Map.of("title", "A2"));
        long p3 = created(b, Map.of("title", "B1")).get("id").asLong();
        MockHttpSession coordinator = login("dpv.tin@sims.example.edu");
        decide(coordinator, p1, "publish", Map.of());
        decide(coordinator, p3, "reject", Map.of("reason", "Thiếu thông tin."));

        for (MockHttpSession session : new MockHttpSession[] {a, b, coordinator}) {
            JsonNode counts = json.readTree(mvc.perform(get(API + "/counts").session(session)).andReturn()
                    .getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
            for (PostingStatus status : PostingStatus.values()) {
                mvc.perform(get(API).param("status", status.name()).session(session))
                        .andExpect(jsonPath("$.total").value(counts.get(status.name()).asLong()));
            }
        }
        mvc.perform(get(API + "/counts").session(coordinator)).andExpect(jsonPath("$.PENDING").value(1)).andExpect(jsonPath("$.CLOSED").value(0));
        mvc.perform(get(API + "/counts").session(b)).andExpect(jsonPath("$.REJECTED").value(1)).andExpect(jsonPath("$.PENDING").value(0));
    }

    @Tag("FR-13")
    @Test
    void studentsSeeOnlyPublishedPostingsOfOpenTermsWithoutReviewDetails() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        long published = created(company, Map.of("title", "Đã đăng")).get("id").asLong();
        long pending = created(company, Map.of("title", "Chờ duyệt")).get("id").asLong();
        long rejected = created(company, Map.of("title", "Bị từ chối")).get("id").asLong();
        MockHttpSession coordinator = login("dpv.tin@sims.example.edu");
        decide(coordinator, published, "publish", Map.of());
        decide(coordinator, rejected, "reject", Map.of("reason", "Lý do nội bộ"));

        MockHttpSession student = login("sv.tin@sims.example.edu");
        mvc.perform(get(API).param("status", "PENDING").session(student)) // a status filter cannot widen the scope
                .andExpect(jsonPath("$.total").value(1))
                .andExpect(jsonPath("$.items[0].id").value(published))
                .andExpect(jsonPath("$.items[0].submittedAt").doesNotExist());
        mvc.perform(get(API + "/" + published).session(student))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.decidedByName").doesNotExist());
        mvc.perform(get(API + "/" + pending).session(student)).andExpect(status().isNotFound());
        mvc.perform(get(API + "/" + rejected).session(student)).andExpect(status().isNotFound());

        // Once its term closes, a Published posting is no longer shown to Students (FR-16 "of the Open terms").
        jdbc.update("update term set status = 'CLOSED' where id = ?", openTerm);
        mvc.perform(get(API).session(student)).andExpect(jsonPath("$.total").value(0));
    }

    @Tag("FR-03")
    @Test
    void eachRoleCanOnlyDoItsOwnPartOfThePostingWorkflow() throws Exception {
        MockHttpSession company = login("dn.a@sims.example.edu");
        long id = created(company, Map.of()).get("id").asLong();
        MockHttpSession student = login("sv.tin@sims.example.edu");
        MockHttpSession lecturer = login("gv.tin@sims.example.edu");
        MockHttpSession coordinator = login("dpv.tin@sims.example.edu");

        create(student, posting(Map.of())).andExpect(status().isForbidden());
        create(coordinator, posting(Map.of())).andExpect(status().isForbidden());
        decide(company, id, "publish", Map.of()).andExpect(status().isForbidden());
        decide(student, id, "reject", Map.of("reason", "x")).andExpect(status().isForbidden());
        mvc.perform(get(API).session(lecturer)).andExpect(status().isForbidden());
        mvc.perform(get(API + "/counts").session(student)).andExpect(status().isForbidden());
        mvc.perform(get(API)).andExpect(status().isUnauthorized());
        assertThat(jdbc.queryForObject("select status from posting where id = ?", String.class, id)).isEqualTo("PENDING");
    }
}
