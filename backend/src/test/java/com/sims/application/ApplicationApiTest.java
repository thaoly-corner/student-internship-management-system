package com.sims.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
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

/**
 * M07 evidence: FR-16, FR-17 (S), FR-18, FR-19 (PA-18), FR-20, FR-21 (S, PA-22 inclusive deadline), FR-22, FR-23 (S),
 * FR-29 (Student side), BR10/PA-19 (closed term), PA-31 (applied posting stays readable), SRS 5.2 "Applications".
 * Each user acts through the session principal (real login is proven by AuthHttpFlowTest).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ApplicationApiTest {

    static final DateTimeFormatter VN = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired TermRepository terms;
    @Autowired StudentProfileRepository profiles;
    @Autowired ObjectMapper json;

    LocalDate today;
    AppUser ngoc;
    AppUser khang;
    AppUser company;
    AppUser coordinator;
    AppUser lecturer;
    Long laMe;
    Long songXanh;
    Long openTerm;
    Long closedTerm;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        laMe = companies.save(new Company("Công ty Lá Me Thử", null, null)).getId();
        songXanh = companies.save(new Company("Công ty Sông Xanh Thử", null, null)).getId();
        ngoc = account("sv.ngoc@sims.example.edu", "Trần Thị Bảo Ngọc", Role.STUDENT, null);
        khang = account("sv.khang@sims.example.edu", "Lê Minh Khang", Role.STUDENT, null);
        profiles.save(new StudentProfile(ngoc.getId(), "2212345", "MT22KH03", "Khoa học Máy tính", null, "Java"));
        profiles.save(new StudentProfile(khang.getId(), "2212346", "MT22KH03", "Khoa học Máy tính", null, null));
        company = account("dn.a@sims.example.edu", "Doanh Nghiệp A", Role.COMPANY, laMe);
        coordinator = account("dpv@sims.example.edu", "ThS. Điều Phối", Role.COORDINATOR, null);
        lecturer = account("gv@sims.example.edu", "TS. Giảng Viên", Role.LECTURER, null);
        openTerm = terms.save(new Term("HK1 thử", today.minusDays(30), today.plusDays(150), today.minusDays(30),
                today.plusDays(30), TermStatus.OPEN)).getId();
        closedTerm = terms.save(new Term("HK2 thử", today.minusDays(300), today.minusDays(100), today.minusDays(330),
                today.minusDays(310), TermStatus.CLOSED)).getId();
    }

    AppUser account(String email, String name, Role role, Long companyId) {
        return users.save(new AppUser(email, "$2a$12$not-used-in-these-tests", name, role, UserStatus.ACTIVE, companyId));
    }

    static RequestPostProcessor as(AppUser account) {
        return user(new SimsUserDetails(account));
    }

    /** A posting row as M05 would leave it. Dates are days from today. */
    Long posting(Long companyId, Long termId, String title, String status, int deadline, int slots, String workMode) {
        return jdbc.queryForObject("""
                insert into posting (company_id, term_id, title, description, requirements, slots, location, work_mode,
                    application_deadline, start_date, end_date, status, submitted_at, created_by)
                values (?, ?, ?, 'Mô tả', 'Java, SQL', ?, 'TP. Thử Nghiệm', ?, ?, ?, ?, ?, now(), ?) returning id
                """, Long.class, companyId, termId, title, slots, workMode, today.plusDays(deadline),
                today.plusDays(deadline + 10), today.plusDays(deadline + 100), status, company.getId());
    }

    Long published(String title) {
        return posting(laMe, openTerm, title, "PUBLISHED", 10, 2, "HYBRID");
    }

    ResultActions send(MockHttpServletRequestBuilder request, AppUser actor, Object body) throws Exception {
        request = request.with(csrf()).with(as(actor));
        if (body != null) {
            request = request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        return mvc.perform(request);
    }

    ResultActions apply(AppUser student, Long postingId) throws Exception {
        return send(post("/api/v1/postings/" + postingId + "/applications"), student, null);
    }

    JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    long count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Long.class, args);
    }

    @Tag("FR-18")
    @Test
    void aStudentAppliesToAPublishedPostingAndTheApplicationStartsPendingWithItsDate() throws Exception {
        Long postingId = published("Backend Java");
        JsonNode created = body(apply(ngoc, postingId).andExpect(status().isCreated()));
        assertThat(created.get("status").asText()).isEqualTo("PENDING");
        assertThat(created.get("submittedAt").asText()).isNotBlank();
        assertThat(created.get("posting").get("title").asText()).isEqualTo("Backend Java");
        assertThat(count("select count(*) from application where student_id = ? and posting_id = ?", ngoc.getId(), postingId)).isEqualTo(1);
        assertThat(count("select count(*) from audit_log where action = 'APPLICATION_SUBMITTED' and entity_id = ?",
                created.get("id").asLong())).isEqualTo(1);
    }

    @Tag("FR-19")
    @Test
    void severalApplicationsPerTermAreAllowedButOnlyOnePerPostingEvenAfterWithdrawal() throws Exception {
        Long a = published("Backend Java");
        Long b = posting(songXanh, openTerm, "Web React", "PUBLISHED", 10, 2, "REMOTE");
        apply(ngoc, a).andExpect(status().isCreated());
        apply(ngoc, b).andExpect(status().isCreated()); // several in the same term
        apply(ngoc, a).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value("ALREADY_APPLIED"))
                .andExpect(jsonPath("$.detail").value("Bạn đã ứng tuyển tin này. Mỗi tin chỉ được ứng tuyển một lần."));

        Long id = jdbc.queryForObject("select id from application where posting_id = ?", Long.class, a);
        send(post("/api/v1/applications/" + id + "/withdraw"), ngoc, Map.of("version", 0)).andExpect(status().isOk());
        apply(ngoc, a).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value("ALREADY_APPLIED")); // PA-18
        assertThat(count("select count(*) from application where student_id = ?", ngoc.getId())).isEqualTo(2);
    }

    @Tag("FR-20")
    @Test
    void applyingToAPostingThatIsNotPublishedIsRefusedAndNothingIsSaved() throws Exception {
        Long pending = posting(laMe, openTerm, "Chờ duyệt", "PENDING", 10, 2, "ONSITE");
        Long closed = posting(laMe, openTerm, "Đã đóng", "PUBLISHED", 10, 2, "ONSITE");
        jdbc.update("update posting set status = 'CLOSED' where id = ?", closed); // FR-15 closing arrives with M10
        apply(ngoc, pending).andExpect(status().isNotFound()); // never shown to Students (FR-13)
        apply(ngoc, closed).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("POSTING_NOT_PUBLISHED"))
                .andExpect(jsonPath("$.detail").value("Tin này đã đóng nên không nhận đơn ứng tuyển."));
        assertThat(count("select count(*) from application")).isZero();
    }

    @Tag("FR-21")
    @Test
    void theDeadlineIsInclusiveAndAfterItOrOutsideTheTermWindowApplyingIsRefused() throws Exception {
        Long dueToday = posting(laMe, openTerm, "Hạn hôm nay", "PUBLISHED", 0, 2, "ONSITE");
        Long dueYesterday = posting(laMe, openTerm, "Hạn hôm qua", "PUBLISHED", -1, 2, "ONSITE");
        apply(ngoc, dueToday).andExpect(status().isCreated()); // PA-22: through the end of the deadline day
        apply(ngoc, dueYesterday).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("DEADLINE_PASSED"))
                .andExpect(jsonPath("$.detail").value("Đã hết hạn ứng tuyển (" + VN.format(today.minusDays(1)) + ")."));

        Long windowShut = terms.save(new Term("HK hè thử", today.plusDays(20), today.plusDays(120), today.minusDays(40),
                today.minusDays(1), TermStatus.OPEN)).getId();
        Long late = posting(laMe, windowShut, "Kỳ hết nhận đơn", "PUBLISHED", 10, 2, "ONSITE");
        apply(khang, late).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("APPLICATION_WINDOW_CLOSED"))
                .andExpect(jsonPath("$.detail").value("Kỳ HK hè thử chỉ nhận đơn từ " + VN.format(today.minusDays(40))
                        + " đến " + VN.format(today.minusDays(1)) + "."));
        assertThat(count("select count(*) from application")).isEqualTo(1);
    }

    @Tag("FR-79")
    @Test
    void aClosedTermAcceptsNoApplications() throws Exception {
        Long old = posting(laMe, closedTerm, "Kỳ trước", "PUBLISHED", 10, 2, "ONSITE");
        apply(ngoc, old).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("TERM_CLOSED_FOR_APPLICATIONS"));
    }

    @Tag("FR-16")
    @Tag("FR-17")
    @Test
    void theStudentListShowsPublishedPostingsOfOpenTermsWithFiltersAndOwnApplicationMarks() throws Exception {
        Long java = published("Backend Java");
        Long react = posting(songXanh, openTerm, "Web React", "PUBLISHED", 10, 2, "REMOTE");
        Long late = posting(songXanh, openTerm, "Thiết kế UI", "PUBLISHED", -2, 1, "ONSITE");
        posting(laMe, openTerm, "Chờ duyệt", "PENDING", 10, 2, "ONSITE");
        posting(laMe, closedTerm, "Kỳ trước", "PUBLISHED", 10, 2, "ONSITE");
        apply(ngoc, java).andExpect(status().isCreated());

        JsonNode list = body(send(get("/api/v1/postings"), ngoc, null).andExpect(status().isOk()));
        assertThat(list.get("total").asLong()).isEqualTo(3);
        Map<Long, JsonNode> byId = new java.util.HashMap<>();
        list.get("items").forEach(item -> byId.put(item.get("id").asLong(), item));
        assertThat(byId.get(java).get("student").get("myApplication").get("status").asText()).isEqualTo("PENDING");
        assertThat(byId.get(java).get("student").get("applyBlockCode").asText()).isEqualTo("ALREADY_APPLIED");
        assertThat(byId.get(react).get("student").get("myApplication").isNull()).isTrue();
        assertThat(byId.get(react).get("student").get("applyBlock").isNull()).isTrue();
        assertThat(byId.get(late).get("student").get("applyBlockCode").asText()).isEqualTo("DEADLINE_PASSED"); // PA-31

        send(get("/api/v1/postings").param("workMode", "REMOTE"), ngoc, null)
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(react));
        send(get("/api/v1/postings").param("companyId", String.valueOf(laMe)), ngoc, null)
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(java));
        send(get("/api/v1/postings").param("q", "react"), ngoc, null).andExpect(jsonPath("$.total").value(1));
        send(get("/api/v1/postings").param("q", "sql"), ngoc, null).andExpect(jsonPath("$.total").value(3)); // requirements
        // Staff responses carry no Student part.
        send(get("/api/v1/postings/" + java), coordinator, null).andExpect(jsonPath("$.student").doesNotExist());
    }

    @Tag("FR-22")
    @Test
    void aStudentSeesOnlyTheirOwnApplicationsWithDecisionDateAndNote() throws Exception {
        Long a = published("Backend Java");
        Long b = posting(songXanh, openTerm, "Web React", "PUBLISHED", 10, 2, "REMOTE");
        Long mine = body(apply(ngoc, a)).get("id").asLong();
        apply(khang, b).andExpect(status().isCreated());
        send(post("/api/v1/applications/" + mine + "/reject"), coordinator, Map.of("note", "Chưa đủ kỹ năng Spring Boot."))
                .andExpect(status().isOk());

        JsonNode own = body(send(get("/api/v1/applications"), ngoc, null).andExpect(status().isOk()));
        assertThat(own.get("total").asLong()).isEqualTo(1);
        JsonNode row = own.get("items").get(0);
        assertThat(row.get("status").asText()).isEqualTo("REJECTED");
        assertThat(row.get("decidedAt").asText()).isNotBlank();
        assertThat(row.get("decisionNote").asText()).isEqualTo("Chưa đủ kỹ năng Spring Boot.");
        assertThat(row.has("decidedByName")).isFalse(); // staff identity is not part of the Student view
    }

    @Tag("FR-23")
    @Test
    void withdrawingAPendingApplicationKeepsTheRecordAndOnlyTheOwnerMayDoItOnce() throws Exception {
        Long id = body(apply(ngoc, published("Backend Java"))).get("id").asLong();
        send(post("/api/v1/applications/" + id + "/withdraw"), khang, Map.of("version", 0)).andExpect(status().isNotFound());
        send(post("/api/v1/applications/" + id + "/withdraw"), ngoc, Map.of("version", 0))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("WITHDRAWN"))
                .andExpect(jsonPath("$.withdrawnAt").isNotEmpty());
        send(post("/api/v1/applications/" + id + "/withdraw"), ngoc, Map.of("version", 1))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("APPLICATION_NOT_PENDING"));
        assertThat(count("select count(*) from application where id = ? and status = 'WITHDRAWN'", id)).isEqualTo(1);
        assertThat(count("select count(*) from audit_log where action = 'APPLICATION_WITHDRAWN' and entity_id = ?", id)).isEqualTo(1);
    }

    @Tag("FR-29")
    @Tag("FR-03")
    @Test
    void aStudentCanChangeAnApplicationOnlyByWithdrawingAndOtherRolesCannotApply() throws Exception {
        Long postingId = published("Backend Java");
        Long id = body(apply(ngoc, postingId)).get("id").asLong();
        send(post("/api/v1/applications/" + id + "/approve"), ngoc, Map.of()).andExpect(status().isForbidden());
        send(post("/api/v1/applications/" + id + "/reject"), ngoc, Map.of()).andExpect(status().isForbidden());
        send(get("/api/v1/applications/" + id), ngoc, null).andExpect(status().isForbidden());
        send(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put("/api/v1/applications/" + id),
                ngoc, Map.of("status", "APPROVED")).andExpect(status().isForbidden()); // no such route: default deny
        apply(company, postingId).andExpect(status().isForbidden());
        apply(lecturer, postingId).andExpect(status().isForbidden());
        send(get("/api/v1/applications"), company, null).andExpect(status().isForbidden());
        send(get("/api/v1/applications"), lecturer, null).andExpect(status().isForbidden());
        assertThat(count("select count(*) from application where status = 'PENDING'")).isEqualTo(1);
    }

    @Tag("FR-16")
    @Test
    void aPostingTheStudentAppliedToStaysReadableAfterItCloses() throws Exception {
        Long postingId = published("Backend Java");
        apply(ngoc, postingId).andExpect(status().isCreated());
        jdbc.update("update posting set status = 'CLOSED' where id = ?", postingId);
        send(get("/api/v1/postings/" + postingId), ngoc, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.student.myApplication.status").value("PENDING")); // PA-31
        send(get("/api/v1/postings/" + postingId), khang, null).andExpect(status().isNotFound());
    }
}
