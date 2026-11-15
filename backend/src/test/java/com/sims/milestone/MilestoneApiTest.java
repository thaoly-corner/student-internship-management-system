package com.sims.milestone;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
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

/** M12 (FR-35..39, FR-76, BR8, PA-29, PA-33): real PostgreSQL and disk; role/scope matrix, state rules, template. */
@SpringBootTest(properties = "sims.storage.root=target/test-files/m12")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Tag("M12")
class MilestoneApiTest {
    static final Path ROOT = Path.of("target/test-files/m12");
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
    @Autowired MilestoneTemplateItemRepository template;
    @Autowired PasswordEncoder encoder;
    SimsUserDetails student, otherStudent, coordinator, companyUser, lecturer, otherLecturer;
    Company company;
    Term term;
    Posting posting;
    Placement placement;
    LocalDate today;

    @BeforeEach
    void data() throws Exception {
        TestData.reset(jdbc);
        jdbc.update("delete from milestone_template_item");
        if (Files.exists(ROOT)) try (Stream<Path> files = Files.list(ROOT)) { for (Path p : files.toList()) Files.delete(p); }
        if (hash == null) hash = encoder.encode("M12-test-only-password"); // gitleaks:allow
        template.save(new MilestoneTemplateItem("Nộp kế hoạch thực tập", "Kế hoạch tuần đầu", 7, 1));
        template.save(new MilestoneTemplateItem("Báo cáo giữa kỳ", null, 45, 2));
        company = companies.save(new Company("Lá Me Kiểm thử", null, null));
        student = account("sv.a", Role.STUDENT, null);
        otherStudent = account("sv.b", Role.STUDENT, null);
        coordinator = account("dpv", Role.COORDINATOR, null);
        companyUser = account("dn.a", Role.COMPANY, company.getId());
        lecturer = account("gv.a", Role.LECTURER, null);
        otherLecturer = account("gv.b", Role.LECTURER, null);
        today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        term = terms.save(new Term("Kỳ kiểm thử M12", today.minusDays(30), today.plusDays(100), today.minusDays(40), today.plusDays(20), TermStatus.OPEN));
        posting = published("Lập trình Java");
        placement = applications.approve(coordinator, applications.apply(student, posting.getId()).getId(), null, null, null).placement();
    }

    private SimsUserDetails account(String name, Role role, Long companyId) {
        return new SimsUserDetails(users.save(new AppUser(name + "@sims.example.edu", hash, name, role, UserStatus.ACTIVE, companyId)));
    }

    private Posting published(String name) {
        Posting p = Posting.submit(company, term, new Posting.PostingContent(name, "Mô tả", "Java", 3, "TP. Thử", WorkMode.HYBRID,
                today.plusDays(10), today.plusDays(30), today.plusDays(90)), companyUser.id(), Instant.now());
        p.publish(coordinator.id(), Instant.now());
        return postings.saveAndFlush(p);
    }

    private void assignLecturer() {
        placementService.assign(coordinator, placement.getId(), lecturer.id(), placements.findById(placement.getId()).orElseThrow().getVersion());
    }

    private JsonNode listAs(SimsUserDetails who) throws Exception {
        String body = mvc.perform(get("/api/v1/placements/{id}/milestones", placement.getId()).with(user(who)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        return json.readTree(body);
    }

    private JsonNode first() throws Exception { return listAs(coordinator).get("items").get(0); }

    private ResultActions complete(SimsUserDetails who, long id, long version, String text, MockMultipartFile file) throws Exception {
        var request = multipart("/api/v1/milestones/{id}/complete", id);
        if (file != null) request.file(file);
        request.param("version", String.valueOf(version));
        if (text != null) request.param("evidenceText", text);
        return mvc.perform(request.with(user(who)).with(csrf()));
    }

    private static MockMultipartFile pdf(String name) {
        byte[] bytes = new byte[256];
        Arrays.fill(bytes, (byte) ' ');
        System.arraycopy("%PDF-1.7".getBytes(StandardCharsets.US_ASCII), 0, bytes, 0, 8);
        return new MockMultipartFile("file", name, "application/pdf", bytes);
    }

    private ResultActions send(org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder builder, SimsUserDetails who, String body) throws Exception {
        return mvc.perform(builder.with(user(who)).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private static long filesOnDisk() throws Exception {
        if (!Files.exists(ROOT)) return 0;
        try (Stream<Path> files = Files.list(ROOT)) { return files.count(); }
    }

    @Test
    void listIsScopedAndOrderedWithDueDateStatusAndOverdueFlag() throws Exception {
        assignLecturer();
        long firstId = first().get("id").asLong();
        jdbc.update("update milestone set due_date = ? where id = ?", today.minusDays(1), firstId);
        JsonNode own = listAs(student);
        assertThat(own.get("items")).hasSize(2);
        assertThat(own.get("items").get(0).get("title").asText()).isEqualTo("Nộp kế hoạch thực tập");
        assertThat(own.get("items").get(0).get("overdue").asBoolean()).isTrue();
        assertThat(own.get("items").get(1).get("overdue").asBoolean()).isFalse();
        assertThat(own.get("items").get(1).get("dueDate").asText()).isEqualTo(placement.getStartDate().plusDays(45).toString());
        assertThat(own.get("canComplete").asBoolean()).isTrue();
        assertThat(own.get("canEdit").asBoolean()).isFalse();
        jdbc.update("update milestone set due_date = ? where id = ?", today, firstId);
        assertThat(listAs(student).get("items").get(0).get("overdue").asBoolean()).as("due today is not overdue").isFalse();

        JsonNode asLecturer = listAs(lecturer);
        assertThat(asLecturer.get("canEdit").asBoolean()).isTrue();
        assertThat(asLecturer.get("canComplete").asBoolean()).isFalse();
        assertThat(listAs(coordinator).get("canEdit").asBoolean()).isFalse();
        for (SimsUserDetails who : new SimsUserDetails[] {otherStudent, otherLecturer}) {
            mvc.perform(get("/api/v1/placements/{id}/milestones", placement.getId()).with(user(who))).andExpect(status().isNotFound());
        }
        mvc.perform(get("/api/v1/placements/{id}/milestones", placement.getId()).with(user(companyUser))).andExpect(status().isForbidden());
    }

    @Test
    void completionIsRefusedWithoutALecturerAtTheApi() throws Exception {
        JsonNode own = listAs(student);
        assertThat(own.get("canComplete").asBoolean()).isFalse();
        assertThat(own.get("completeBlocked").asText()).isEqualTo("LECTURER_REQUIRED");
        JsonNode m = own.get("items").get(0);
        complete(student, m.get("id").asLong(), m.get("version").asLong(), "Đã nộp", null).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("LECTURER_REQUIRED"))
                .andExpect(jsonPath("$.detail").value("Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ."));
        assertThat(jdbc.queryForObject("select count(*) from milestone where status = 'COMPLETED'", Long.class)).isZero();
    }

    @Test
    void studentCompletesWithTextAndFileAndTheMilestoneBecomesImmutable() throws Exception {
        assignLecturer();
        JsonNode m = first();
        long id = m.get("id").asLong();
        String body = complete(student, id, m.get("version").asLong(), "  Đã nộp kế hoạch cho người hướng dẫn  ", pdf("ke-hoach.pdf"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.evidenceText").value("Đã nộp kế hoạch cho người hướng dẫn"))
                .andExpect(jsonPath("$.evidenceFile.name").value("ke-hoach.pdf"))
                .andExpect(jsonPath("$.completedBy").value("sv.a"))
                .andExpect(jsonPath("$.completedAt").isNotEmpty())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        long fileId = json.readTree(body).get("evidenceFile").get("id").asLong();
        long version = json.readTree(body).get("version").asLong();
        assertThat(filesOnDisk()).isEqualTo(1);
        mvc.perform(get("/api/v1/files/{id}", fileId).with(user(lecturer))).andExpect(status().isOk());

        complete(student, id, version, "Lần hai", null).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("MILESTONE_COMPLETED"));
        send(put("/api/v1/milestones/{id}", id), lecturer, "{\"title\":\"Đổi\",\"dueDate\":\"" + today + "\",\"version\":" + version + "}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("MILESTONE_COMPLETED"));
        mvc.perform(delete("/api/v1/milestones/{id}", id).param("version", String.valueOf(version)).with(user(lecturer)).with(csrf()))
                .andExpect(status().isConflict());
        assertThat(jdbc.queryForObject("select evidence_text from milestone where id = ?", String.class, id))
                .isEqualTo("Đã nộp kế hoạch cho người hướng dẫn");
        assertThat(jdbc.queryForList("select action from audit_log where entity_type = 'placement' and entity_id = ?", String.class, placement.getId()))
                .contains("MILESTONE_COMPLETED");
    }

    @Test
    void evidenceIsOptionalButAnInvalidFileOrStaleVersionChangesNothing() throws Exception {
        assignLecturer();
        JsonNode m = first();
        long id = m.get("id").asLong();
        complete(student, id, m.get("version").asLong(), null, new MockMultipartFile("file", "anh.pdf", "application/pdf", new byte[] {(byte) 0x89, 'P', 'N', 'G'}))
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TYPE"));
        complete(student, id, m.get("version").asLong(), "x".repeat(2001), null)
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].field").value("evidenceText"));
        complete(student, id, m.get("version").asLong() + 5, null, null)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_STATE"));
        assertThat(first().get("status").asText()).isEqualTo("OPEN");
        assertThat(filesOnDisk()).isZero();
        complete(student, id, m.get("version").asLong(), null, null).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED")).andExpect(jsonPath("$.evidenceText").doesNotExist());
    }

    @Test
    void onlyTheOwningStudentCompletes() throws Exception {
        assignLecturer();
        JsonNode m = first();
        complete(otherStudent, m.get("id").asLong(), m.get("version").asLong(), null, null).andExpect(status().isNotFound());
        for (SimsUserDetails who : new SimsUserDetails[] {lecturer, coordinator, companyUser}) {
            complete(who, m.get("id").asLong(), m.get("version").asLong(), null, null).andExpect(status().isForbidden());
        }
    }

    @Test
    void assignedLecturerAddsEditsAndRemovesOpenMilestones() throws Exception {
        assignLecturer();
        String created = send(post("/api/v1/placements/{id}/milestones", placement.getId()), lecturer,
                "{\"title\":\"  Demo sản phẩm  \",\"description\":\"Trình bày với doanh nghiệp\",\"dueDate\":\"" + today.plusDays(20) + "\"}")
                .andExpect(status().isCreated()).andExpect(jsonPath("$.title").value("Demo sản phẩm"))
                .andExpect(jsonPath("$.status").value("OPEN")).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        JsonNode added = json.readTree(created);
        assertThat(listAs(student).get("items")).hasSize(3);
        assertThat(listAs(student).get("items").get(0).get("title").asText()).as("ordered by due date (start + 7 is later)").isEqualTo("Demo sản phẩm");

        String edited = send(put("/api/v1/milestones/{id}", added.get("id").asLong()), lecturer,
                "{\"title\":\"Demo sản phẩm lần 1\",\"dueDate\":\"" + today.plusDays(25) + "\",\"version\":" + added.get("version").asLong() + "}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("Demo sản phẩm lần 1"))
                .andExpect(jsonPath("$.description").doesNotExist()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        send(put("/api/v1/milestones/{id}", added.get("id").asLong()), lecturer,
                "{\"title\":\"Cũ\",\"dueDate\":\"" + today + "\",\"version\":" + added.get("version").asLong() + "}")
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_STATE"));
        send(post("/api/v1/placements/{id}/milestones", placement.getId()), lecturer, "{\"title\":\" \"}")
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='milestoneTitle')].message").value("Vui lòng nhập tiêu đề mốc công việc."))
                .andExpect(jsonPath("$.fieldErrors[?(@.field=='dueDate')].code").value("REQUIRED"));

        mvc.perform(delete("/api/v1/milestones/{id}", added.get("id").asLong()).param("version", json.readTree(edited).get("version").asText())
                .with(user(lecturer)).with(csrf())).andExpect(status().isNoContent());
        assertThat(listAs(student).get("items")).hasSize(2);
        assertThat(jdbc.queryForList("select action from audit_log where entity_type = 'placement' and entity_id = ? order by id", String.class, placement.getId()))
                .containsSubsequence("MILESTONE_ADDED", "MILESTONE_UPDATED", "MILESTONE_REMOVED");
    }

    @Test
    void onlyTheAssignedLecturerTailorsMilestones() throws Exception {
        assignLecturer();
        String body = "{\"title\":\"Thêm\",\"dueDate\":\"" + today.plusDays(5) + "\"}";
        send(post("/api/v1/placements/{id}/milestones", placement.getId()), otherLecturer, body).andExpect(status().isNotFound());
        send(post("/api/v1/placements/{id}/milestones", placement.getId()), student, body).andExpect(status().isForbidden());
        send(post("/api/v1/placements/{id}/milestones", placement.getId()), coordinator, body).andExpect(status().isForbidden());
        JsonNode m = first();
        send(put("/api/v1/milestones/{id}", m.get("id").asLong()), otherLecturer,
                "{\"title\":\"Lạ\",\"dueDate\":\"" + today + "\",\"version\":" + m.get("version").asLong() + "}").andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/milestones/{id}", m.get("id").asLong()).param("version", m.get("version").asText())
                .with(user(otherLecturer)).with(csrf())).andExpect(status().isNotFound());
    }

    @Test
    void cancelledPlacementIsReadOnlyForEveryMilestoneChange() throws Exception {
        assignLecturer();
        Placement fresh = placements.findById(placement.getId()).orElseThrow();
        placementService.cancel(coordinator, placement.getId(), "Sinh viên dừng thực tập", fresh.getVersion());
        JsonNode own = listAs(student);
        assertThat(own.get("canComplete").asBoolean()).isFalse();
        assertThat(own.get("completeBlocked").asText()).isEqualTo("PLACEMENT_READ_ONLY");
        assertThat(listAs(lecturer).get("canEdit").asBoolean()).isFalse();
        JsonNode m = own.get("items").get(0);
        complete(student, m.get("id").asLong(), m.get("version").asLong(), null, null)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PLACEMENT_READ_ONLY_WORK"));
        send(post("/api/v1/placements/{id}/milestones", placement.getId()), lecturer, "{\"title\":\"Thêm\",\"dueDate\":\"" + today + "\"}")
                .andExpect(status().isConflict());
    }

    @Test
    void templateEditsReachOnlyLaterPlacementsAndRemovingAnItemKeepsCopies() throws Exception {
        String list = mvc.perform(get("/api/v1/milestone-template/items").with(user(coordinator))).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2)).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        JsonNode item = json.readTree(list).get(0);
        send(put("/api/v1/milestone-template/items/{id}", item.get("id").asLong()), coordinator,
                "{\"title\":\"Nộp kế hoạch (bản mới)\",\"dueOffsetDays\":10,\"version\":" + item.get("version").asLong() + "}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.dueOffsetDays").value(10));
        send(post("/api/v1/milestone-template/items"), coordinator, "{\"title\":\"Bảo vệ cuối kỳ\",\"dueOffsetDays\":80}")
                .andExpect(status().isCreated());
        send(post("/api/v1/milestone-template/items"), coordinator, "{\"title\":\"Sai\",\"dueOffsetDays\":-1}")
                .andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].field").value("dueOffsetDays"));

        assertThat(listAs(coordinator).get("items").get(0).get("title").asText()).as("PA-33: existing copy unchanged").isEqualTo("Nộp kế hoạch thực tập");
        Placement later = applications.approve(coordinator, applications.apply(otherStudent, posting.getId()).getId(), null, null, null).placement();
        String laterList = mvc.perform(get("/api/v1/placements/{id}/milestones", later.getId()).with(user(coordinator)))
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        JsonNode laterItems = json.readTree(laterList).get("items");
        assertThat(laterItems).hasSize(3);
        assertThat(laterItems.get(0).get("title").asText()).isEqualTo("Nộp kế hoạch (bản mới)");
        assertThat(laterItems.get(0).get("dueDate").asText()).isEqualTo(later.getStartDate().plusDays(10).toString());

        String current = mvc.perform(get("/api/v1/milestone-template/items").with(user(coordinator))).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        JsonNode edited = json.readTree(current).get(0);
        mvc.perform(delete("/api/v1/milestone-template/items/{id}", edited.get("id").asLong()).param("version", edited.get("version").asText())
                .with(user(coordinator)).with(csrf())).andExpect(status().isNoContent());
        assertThat(listAs(coordinator).get("items")).as("copies survive template deletion").hasSize(2);
        for (SimsUserDetails who : new SimsUserDetails[] {student, lecturer, companyUser}) {
            mvc.perform(get("/api/v1/milestone-template/items").with(user(who))).andExpect(status().isForbidden());
        }
    }
}
