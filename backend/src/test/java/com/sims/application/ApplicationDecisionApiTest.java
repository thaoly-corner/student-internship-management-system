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
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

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

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.common.error.ApiException;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.milestone.MilestoneTemplateItem;
import com.sims.milestone.MilestoneTemplateItemRepository;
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
 * M08 evidence: FR-08 (X-04 scope), FR-24, FR-25, FR-26, FR-27 (BR2), FR-28 (S), FR-29, FR-30, FR-35 (A9),
 * FR-69 (decisions), FR-75 (Lecturer at approval or later), FR-80 (S, applications), NFR-04 (concurrent approvals),
 * PA-04 (BA-13: other Pending applications stay Pending), PA-15 (start date), PA-19 (closed term).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class ApplicationDecisionApiTest {

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;
    @Autowired AppUserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired TermRepository terms;
    @Autowired StudentProfileRepository profiles;
    @Autowired MilestoneTemplateItemRepository template;
    @Autowired ApplicationService service;
    @Autowired ObjectMapper json;

    LocalDate today;
    AppUser ngoc;
    AppUser khang;
    AppUser trang;
    AppUser company;
    AppUser coordinator;
    AppUser lecturer;
    AppUser otherLecturer;
    Long laMe;
    Long openTerm;
    Long closedTerm;

    @BeforeEach
    void data() {
        TestData.reset(jdbc);
        jdbc.update("delete from milestone_template_item");
        template.save(new MilestoneTemplateItem("Nộp kế hoạch thực tập", "Kế hoạch công việc.", 7, 1));
        template.save(new MilestoneTemplateItem("Báo cáo giữa kỳ", null, 42, 2));
        today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        laMe = companies.save(new Company("Công ty Lá Me Thử", null, null)).getId();
        ngoc = student("sv.ngoc@sims.example.edu", "Trần Thị Bảo Ngọc", "2212345");
        khang = student("sv.khang@sims.example.edu", "Lê Minh Khang", "2212346");
        trang = student("sv.trang@sims.example.edu", "Đặng Thu Trang", "2212347");
        company = account("dn.a@sims.example.edu", "Doanh Nghiệp A", Role.COMPANY, laMe);
        coordinator = account("dpv@sims.example.edu", "ThS. Phạm Thu Hà", Role.COORDINATOR, null);
        lecturer = account("gv.phuc@sims.example.edu", "TS. Lê Hoàng Phúc", Role.LECTURER, null);
        otherLecturer = account("gv.mai@sims.example.edu", "TS. Nguyễn Thị Mai", Role.LECTURER, null);
        openTerm = terms.save(new Term("HK1 thử", today.minusDays(30), today.plusDays(150), today.minusDays(30),
                today.plusDays(30), TermStatus.OPEN)).getId();
        closedTerm = terms.save(new Term("HK2 thử", today.minusDays(300), today.minusDays(100), today.minusDays(330),
                today.minusDays(310), TermStatus.OPEN)).getId(); // closed after its applications exist
    }

    AppUser account(String email, String name, Role role, Long companyId) {
        return users.save(new AppUser(email, "$2a$12$not-used-in-these-tests", name, role, UserStatus.ACTIVE, companyId));
    }

    AppUser student(String email, String name, String code) {
        AppUser s = account(email, name, Role.STUDENT, null);
        profiles.save(new StudentProfile(s.getId(), code, "MT22KH03", "Khoa học Máy tính", null, null));
        return s;
    }

    Long posting(String title, Long termId, int slots) {
        return jdbc.queryForObject("""
                insert into posting (company_id, term_id, title, description, requirements, slots, location, work_mode,
                    application_deadline, start_date, end_date, status, submitted_at, created_by)
                values (?, ?, ?, 'Mô tả', 'Java', ?, 'TP. Thử Nghiệm', 'ONSITE', ?, ?, ?, 'PUBLISHED', now(), ?) returning id
                """, Long.class, laMe, termId, title, slots, today.plusDays(10), today.plusDays(20), today.plusDays(110),
                company.getId());
    }

    /** A Pending application as M07 creates it (inserted directly so the deadline rules do not get in the way). */
    Long application(AppUser student, Long postingId) {
        return jdbc.queryForObject("insert into application (student_id, posting_id, submitted_at) values (?, ?, now()) returning id",
                Long.class, student.getId(), postingId);
    }

    ResultActions send(MockHttpServletRequestBuilder request, AppUser actor, Object body) throws Exception {
        request = request.with(csrf()).with(user(new SimsUserDetails(actor)));
        if (body != null) {
            request = request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        }
        return mvc.perform(request);
    }

    ResultActions approve(Long id, Map<String, Object> body) throws Exception {
        return send(post("/api/v1/applications/" + id + "/approve"), coordinator, body);
    }

    JsonNode body(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    long count(String sql, Object... args) {
        return jdbc.queryForObject(sql, Long.class, args);
    }

    @Tag("FR-25")
    @Tag("FR-30")
    @Tag("FR-35")
    @Tag("FR-75")
    @Test
    void approvingCreatesThePlacementWithPostingDatesTheChosenLecturerAndCopiedMilestones() throws Exception {
        Long postingId = posting("Backend Java", openTerm, 3);
        Long id = application(ngoc, postingId);
        JsonNode decided = body(approve(id, Map.of("lecturerId", lecturer.getId(), "note", "  Phù hợp yêu cầu.  ", "version", 0))
                .andExpect(status().isOk()));
        assertThat(decided.get("status").asText()).isEqualTo("APPROVED");
        assertThat(decided.get("decisionNote").asText()).isEqualTo("Phù hợp yêu cầu.");
        assertThat(decided.get("decidedByName").asText()).isEqualTo("ThS. Phạm Thu Hà");
        assertThat(decided.get("decidedAt").asText()).isNotBlank();
        assertThat(decided.get("placement").get("code").asText()).matches("TT-\\d{4}-\\d{4}");
        assertThat(decided.get("placement").get("lecturerName").asText()).isEqualTo("TS. Lê Hoàng Phúc");

        Map<String, Object> placement = jdbc.queryForMap("select * from placement where application_id = ?", id);
        assertThat(placement.get("student_id")).isEqualTo(ngoc.getId());
        assertThat(placement.get("posting_id")).isEqualTo(postingId);
        assertThat(placement.get("company_id")).isEqualTo(laMe);
        assertThat(placement.get("term_id")).isEqualTo(openTerm); // FR-78
        assertThat(placement.get("lecturer_id")).isEqualTo(lecturer.getId());
        assertThat(placement.get("status")).isEqualTo("APPROVED");
        assertThat(placement.get("start_date").toString()).isEqualTo(today.plusDays(20).toString()); // PA-15
        assertThat(placement.get("planned_end_date").toString()).isEqualTo(today.plusDays(110).toString()); // FR-25

        List<Map<String, Object>> milestones = jdbc.queryForList(
                "select title, due_date, status from milestone where placement_id = ? order by sort_order", placement.get("id"));
        assertThat(milestones).hasSize(2);
        assertThat(milestones.get(0).get("title")).isEqualTo("Nộp kế hoạch thực tập");
        assertThat(milestones.get(0).get("due_date").toString()).isEqualTo(today.plusDays(27).toString()); // start + 7
        assertThat(milestones.get(1).get("due_date").toString()).isEqualTo(today.plusDays(62).toString()); // start + 42
        assertThat(milestones).allSatisfy(m -> assertThat(m.get("status")).isEqualTo("OPEN"));

        Map<String, Object> app = jdbc.queryForMap("select decided_by, decided_at from application where id = ?", id);
        assertThat(app.get("decided_by")).isEqualTo(coordinator.getId());
        assertThat(count("select count(*) from audit_log where action = 'APPLICATION_APPROVED' and entity_id = ? and actor_id = ?",
                id, coordinator.getId())).isEqualTo(1);
        assertThat(count("select count(*) from audit_log where action in ('PLACEMENT_CREATED', 'LECTURER_ASSIGNED') and entity_id = ?",
                placement.get("id"))).isEqualTo(2);
    }

    @Tag("FR-75")
    @Test
    void theLecturerCanBeLeftForLaterButMustBeAnActiveLecturerWhenChosen() throws Exception {
        Long id = application(ngoc, posting("Backend Java", openTerm, 3));
        approve(id, Map.of("lecturerId", coordinator.getId())).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("lecturerId"))
                .andExpect(jsonPath("$.fieldErrors[0].message").value("Giảng viên không tồn tại hoặc không còn hoạt động."));
        assertThat(count("select count(*) from placement")).isZero();
        approve(id, Map.of()).andExpect(status().isOk()).andExpect(jsonPath("$.placement.lecturerName").doesNotExist());
        assertThat(count("select count(*) from placement where lecturer_id is null")).isEqualTo(1); // "Cần phân công giảng viên"
    }

    @Tag("FR-26")
    @Test
    void rejectingNeedsNoNoteButKeepsOneWhenGivenAndCreatesNoPlacement() throws Exception {
        Long postingId = posting("Backend Java", openTerm, 3);
        Long a = application(ngoc, postingId);
        Long b = application(khang, postingId);
        send(post("/api/v1/applications/" + a + "/reject"), coordinator, Map.of()).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED")).andExpect(jsonPath("$.decisionNote").doesNotExist());
        send(post("/api/v1/applications/" + b + "/reject"), coordinator, Map.of("note", "Thiếu kỹ năng."))
                .andExpect(jsonPath("$.decisionNote").value("Thiếu kỹ năng."));
        assertThat(count("select count(*) from placement")).isZero();
        assertThat(count("select count(*) from audit_log where action = 'APPLICATION_REJECTED' and entity_id in (?, ?)", a, b)).isEqualTo(2);
        approve(a, Map.of()).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("APPLICATION_NOT_PENDING"));
    }

    @Tag("FR-27")
    @Test
    void aSecondApprovalInTheSameTermIsRefusedWithTheBr2MessageWhileOtherPendingApplicationsStayPending() throws Exception {
        Long java = posting("Backend Java", openTerm, 3);
        Long react = posting("Web React", openTerm, 3);
        Long first = application(ngoc, java);
        Long second = application(ngoc, react);
        String code = body(approve(first, Map.of()).andExpect(status().isOk())).get("placement").get("code").asText();

        // K-04 knows before the click: "Duyệt" is disabled with the server's own sentence.
        JsonNode detail = body(send(get("/api/v1/applications/" + second), coordinator, null).andExpect(status().isOk()));
        String br2 = "Sinh viên đã có thực tập còn hiệu lực trong kỳ HK1 thử (" + code + "). Không thể duyệt thêm đơn này.";
        assertThat(detail.get("status").asText()).isEqualTo("PENDING"); // PA-04: not auto-rejected
        assertThat(detail.get("eligibility").get("canApprove").asBoolean()).isFalse();
        assertThat(detail.get("eligibility").get("activePlacementCode").asText()).isEqualTo(code);
        assertThat(detail.get("eligibility").get("refusal").asText()).isEqualTo(br2);
        // K-03 flag column.
        JsonNode pending = body(send(get("/api/v1/applications").param("status", "PENDING"), coordinator, null));
        assertThat(pending.get("items").get(0).get("hasPlacementInTerm").asBoolean()).isTrue();

        approve(second, Map.of()).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.code").value("ACTIVE_PLACEMENT_IN_TERM"))
                .andExpect(jsonPath("$.title").value("Không thể duyệt đơn"))
                .andExpect(jsonPath("$.detail").value(br2));
        assertThat(count("select count(*) from placement")).isEqualTo(1);
        send(post("/api/v1/applications/" + second + "/reject"), coordinator, Map.of()).andExpect(status().isOk()); // still allowed

        // FR-78: BR2 is per term, so the same student may be approved in another term.
        Long other = application(ngoc, posting("Kỳ khác", closedTerm, 1));
        approve(other, Map.of()).andExpect(status().isOk());
    }

    @Tag("FR-28")
    @Test
    void aFullPostingRefusesApproval() throws Exception {
        Long postingId = posting("Thiết kế UI", openTerm, 1);
        Long a = application(ngoc, postingId);
        Long b = application(khang, postingId);
        approve(a, Map.of()).andExpect(status().isOk());
        send(get("/api/v1/applications/" + b), coordinator, null)
                .andExpect(jsonPath("$.eligibility.slotsFilled").value(1)).andExpect(jsonPath("$.eligibility.slotsTotal").value(1))
                .andExpect(jsonPath("$.eligibility.canApprove").value(false));
        approve(b, Map.of()).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value("NO_SLOTS_LEFT"))
                .andExpect(jsonPath("$.detail").value("Tin đã đủ chỗ (1/1). Không thể duyệt thêm đơn."));
    }

    @Tag("FR-79")
    @Test
    void inAClosedTermPendingApplicationsCanBeRejectedButNotApproved() throws Exception {
        Long postingId = posting("Kỳ trước", closedTerm, 2);
        Long a = application(ngoc, postingId);
        Long b = application(khang, postingId);
        jdbc.update("update term set status = 'CLOSED' where id = ?", closedTerm);
        approve(a, Map.of()).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.code").value("TERM_CLOSED_FOR_APPROVAL"));
        send(post("/api/v1/applications/" + b + "/reject"), coordinator, Map.of()).andExpect(status().isOk()); // PA-19
    }

    @Tag("NFR-04")
    @Tag("FR-27")
    @Test
    void twoConcurrentApprovalsForOneStudentAndTermLetExactlyOneSucceed() throws Exception {
        Long a = application(ngoc, posting("Backend Java", openTerm, 3));
        Long b = application(ngoc, posting("Web React", openTerm, 3));
        SimsUserDetails dpv = new SimsUserDetails(coordinator);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        List<Future<String>> results = new ArrayList<>();
        for (Long id : List.of(a, b)) {
            Callable<String> task = () -> {
                start.await();
                try {
                    service.approve(dpv, id, null, null, null);
                    return "OK";
                } catch (ApiException ex) {
                    return ex.code();
                }
            };
            results.add(pool.submit(task));
        }
        start.countDown();
        List<String> outcomes = new ArrayList<>();
        for (Future<String> f : results) {
            outcomes.add(f.get());
        }
        pool.shutdown();
        assertThat(outcomes).containsExactlyInAnyOrder("OK", outcomes.contains("ACTIVE_PLACEMENT_IN_TERM")
                ? "ACTIVE_PLACEMENT_IN_TERM" : "ACTIVE_PLACEMENT_IN_TERM_NOW");
        assertThat(count("select count(*) from placement where student_id = ? and status <> 'CANCELLED'", ngoc.getId())).isEqualTo(1);
        assertThat(count("select count(*) from application where student_id = ? and status = 'APPROVED'", ngoc.getId())).isEqualTo(1);
    }

    @Tag("NFR-04")
    @Tag("FR-28")
    @Test
    void concurrentApprovalsCannotOverrunTheSlots() throws Exception {
        Long postingId = posting("Thiết kế UI", openTerm, 1);
        Long a = application(ngoc, postingId);
        Long b = application(khang, postingId);
        Long c = application(trang, postingId);
        SimsUserDetails dpv = new SimsUserDetails(coordinator);
        CountDownLatch start = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(3);
        List<Future<String>> results = new ArrayList<>();
        for (Long id : List.of(a, b, c)) {
            results.add(pool.submit(() -> {
                start.await();
                try {
                    service.approve(dpv, id, null, null, null);
                    return "OK";
                } catch (ApiException ex) {
                    return ex.code();
                }
            }));
        }
        start.countDown();
        Map<String, Integer> tally = new HashMap<>();
        for (Future<String> f : results) {
            tally.merge(f.get(), 1, Integer::sum);
        }
        pool.shutdown();
        assertThat(tally).containsEntry("OK", 1).containsEntry("NO_SLOTS_LEFT", 2);
        assertThat(count("select count(*) from placement where posting_id = ?", postingId)).isEqualTo(1);
    }

    @Tag("STALE")
    @Test
    void aDecisionOnAStaleVersionIsRefused() throws Exception {
        Long id = application(ngoc, posting("Backend Java", openTerm, 3));
        approve(id, Map.of("version", 7)).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_STATE"));
        assertThat(count("select count(*) from placement")).isZero();
    }

    @Tag("FR-24")
    @Tag("FR-80")
    @Test
    void theCoordinatorListFiltersByStatusPostingStudentAndTermAndCountsMatch() throws Exception {
        Long java = posting("Backend Java", openTerm, 3);
        Long react = posting("Web React", openTerm, 3);
        Long old = posting("Kỳ trước", closedTerm, 3);
        Long a = application(ngoc, java);
        application(khang, java);
        application(trang, react);
        application(khang, old);
        send(post("/api/v1/applications/" + a + "/reject"), coordinator, Map.of()).andExpect(status().isOk());

        send(get("/api/v1/applications"), coordinator, null).andExpect(jsonPath("$.total").value(4));
        send(get("/api/v1/applications").param("status", "PENDING"), coordinator, null).andExpect(jsonPath("$.total").value(3));
        send(get("/api/v1/applications").param("postingId", String.valueOf(java)), coordinator, null).andExpect(jsonPath("$.total").value(2));
        send(get("/api/v1/applications").param("student", "khang"), coordinator, null).andExpect(jsonPath("$.total").value(2));
        send(get("/api/v1/applications").param("student", "2212347"), coordinator, null) // by MSSV
                .andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].student.studentCode").value("2212347"));
        send(get("/api/v1/applications").param("termId", String.valueOf(closedTerm)), coordinator, null).andExpect(jsonPath("$.total").value(1));
        send(get("/api/v1/applications/counts"), coordinator, null)
                .andExpect(jsonPath("$.PENDING").value(3)).andExpect(jsonPath("$.REJECTED").value(1))
                .andExpect(jsonPath("$.APPROVED").value(0)).andExpect(jsonPath("$.WITHDRAWN").value(0));
        send(get("/api/v1/applications/counts").param("termId", String.valueOf(openTerm)), coordinator, null)
                .andExpect(jsonPath("$.PENDING").value(2));
        send(get("/api/v1/applications/counts"), company, null).andExpect(status().isForbidden());
    }

    @Tag("FR-24")
    @Test
    void theDecisionViewCarriesTheProfileThePostingAndTheQueue() throws Exception {
        Long java = posting("Backend Java", openTerm, 3);
        Long first = application(ngoc, java);
        Long second = application(khang, java);
        JsonNode detail = body(send(get("/api/v1/applications/" + first), coordinator, null).andExpect(status().isOk()));
        assertThat(detail.get("student").get("studentCode").asText()).isEqualTo("2212345");
        assertThat(detail.get("student").get("email").asText()).isEqualTo("sv.ngoc@sims.example.edu");
        assertThat(detail.get("posting").get("title").asText()).isEqualTo("Backend Java");
        assertThat(detail.get("eligibility").get("canApprove").asBoolean()).isTrue();
        assertThat(detail.get("queue").get("position").asInt()).isEqualTo(1);
        assertThat(detail.get("queue").get("total").asInt()).isEqualTo(2);
        assertThat(detail.get("queue").get("nextPendingId").asLong()).isEqualTo(second);
        JsonNode after = body(approve(first, Map.of()));
        assertThat(after.get("queue").get("total").asInt()).isEqualTo(1);
        assertThat(after.get("queue").get("nextPendingId").asLong()).isEqualTo(second);
    }

    @Tag("FR-08")
    @Test
    void theReadOnlyProfileIsForTheCoordinatorAndTheAssignedLecturerOnly() throws Exception {
        Long id = application(ngoc, posting("Backend Java", openTerm, 3));
        approve(id, Map.of("lecturerId", lecturer.getId())).andExpect(status().isOk());
        String url = "/api/v1/students/" + ngoc.getId() + "/profile";
        send(get(url), coordinator, null).andExpect(status().isOk()).andExpect(jsonPath("$.studentCode").value("2212345"))
                .andExpect(jsonPath("$.fullName").value("Trần Thị Bảo Ngọc"));
        send(get(url), lecturer, null).andExpect(status().isOk());
        send(get(url), otherLecturer, null).andExpect(status().isForbidden()); // not assigned
        send(get("/api/v1/students/" + khang.getId() + "/profile"), lecturer, null).andExpect(status().isForbidden());
        send(get(url), khang, null).andExpect(status().isForbidden());
        send(get(url), company, null).andExpect(status().isForbidden());
        send(get("/api/v1/students/" + coordinator.getId() + "/profile"), coordinator, null).andExpect(status().isNotFound());
    }

    @Tag("FR-75")
    @Test
    void onlyTheCoordinatorListsLecturers() throws Exception {
        send(get("/api/v1/lecturers"), coordinator, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2)).andExpect(jsonPath("$[0].fullName").value("TS. Lê Hoàng Phúc"));
        send(get("/api/v1/lecturers"), ngoc, null).andExpect(status().isForbidden());
        send(get("/api/v1/lecturers"), lecturer, null).andExpect(status().isForbidden());
    }
}
