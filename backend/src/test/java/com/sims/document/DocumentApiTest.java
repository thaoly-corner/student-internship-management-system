package com.sims.document;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Arrays;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.TestData;
import com.sims.TestcontainersConfiguration;
import com.sims.application.ApplicationService;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.placement.Placement;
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

/** M11 (FR-44, FR-45, FR-46, NFR-05, PA-30): real PostgreSQL and real disk, role/scope matrix and refusals. */
@SpringBootTest(properties = "sims.storage.root=target/test-files/m11")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
@Tag("M11")
class DocumentApiTest {
    static final Path ROOT = Path.of("target/test-files/m11");
    static final int TEN_MB = 10 * 1024 * 1024;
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
    @Autowired PasswordEncoder encoder;
    SimsUserDetails student, otherStudent, coordinator, companyUser, lecturer, otherLecturer;
    Placement placement;

    @BeforeEach
    void data() throws IOException {
        TestData.reset(jdbc);
        clearDisk();
        if (hash == null) hash = encoder.encode("M11-test-only-password"); // gitleaks:allow
        Company company = companies.save(new Company("Lá Me Kiểm thử", null, null));
        student = account("sv.a", Role.STUDENT, null);
        otherStudent = account("sv.b", Role.STUDENT, null);
        coordinator = account("dpv", Role.COORDINATOR, null);
        companyUser = account("dn.a", Role.COMPANY, company.getId());
        lecturer = account("gv.a", Role.LECTURER, null);
        otherLecturer = account("gv.b", Role.LECTURER, null);
        var today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"));
        Term term = terms.save(new Term("Kỳ kiểm thử M11", today, today.plusDays(100), today.minusDays(2), today.plusDays(20), TermStatus.OPEN));
        Posting posting = Posting.submit(company, term, new Posting.PostingContent("Lập trình Java", "Mô tả", "Java", 2, "TP. Thử",
                WorkMode.HYBRID, today.plusDays(10), today.plusDays(30), today.plusDays(90)), companyUser.id(), Instant.now());
        posting.publish(coordinator.id(), Instant.now());
        posting = postings.saveAndFlush(posting);
        placement = applications.approve(coordinator, applications.apply(student, posting.getId()).getId(), lecturer.id(), null, null).placement();
        applications.approve(coordinator, applications.apply(otherStudent, posting.getId()).getId(), otherLecturer.id(), null, null);
    }

    private SimsUserDetails account(String name, Role role, Long companyId) {
        return new SimsUserDetails(users.save(new AppUser(name + "@sims.example.edu", hash, name, role, UserStatus.ACTIVE, companyId)));
    }

    private static void clearDisk() throws IOException {
        if (!Files.exists(ROOT)) return;
        try (Stream<Path> files = Files.list(ROOT)) {
            for (Path p : files.toList()) Files.delete(p);
        }
    }

    private static long filesOnDisk() throws IOException {
        if (!Files.exists(ROOT)) return 0;
        try (Stream<Path> files = Files.list(ROOT)) {
            return files.count();
        }
    }

    static byte[] pdf(int size) {
        byte[] bytes = new byte[size];
        Arrays.fill(bytes, (byte) ' ');
        byte[] magic = "%PDF-1.7\n".getBytes(StandardCharsets.US_ASCII);
        System.arraycopy(magic, 0, bytes, 0, magic.length);
        return bytes;
    }

    static byte[] zip(String... entries) throws IOException {
        var out = new ByteArrayOutputStream();
        try (var zip = new ZipOutputStream(out)) {
            for (String e : entries) {
                zip.putNextEntry(new ZipEntry(e));
                zip.write("<x/>".getBytes(StandardCharsets.UTF_8));
                zip.closeEntry();
            }
        }
        return out.toByteArray();
    }

    private ResultActions upload(SimsUserDetails who, Long placementId, String title, String name, byte[] bytes) throws Exception {
        var request = multipart("/api/v1/placements/{id}/documents", placementId);
        if (bytes != null) request.file(new MockMultipartFile("file", name, "application/octet-stream", bytes));
        if (title != null) request.param("documentTitle", title);
        return mvc.perform(request.with(user(who)).with(csrf()));
    }

    private long uploadId(String title, String name, byte[] bytes) throws Exception {
        String body = upload(student, placement.getId(), title, name, bytes).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        return json.readTree(body).get("id").asLong();
    }

    private long fileIdOf(long documentId) {
        return jdbc.queryForObject("select file_id from document where id = ?", Long.class, documentId);
    }

    @Test
    void exactlyTenMegabytesIsAcceptedAndStoredOnDiskWithMetadata() throws Exception {
        upload(student, placement.getId(), "  Hợp đồng thực tập  ", "hop-dong.pdf", pdf(TEN_MB))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Hợp đồng thực tập"))
                .andExpect(jsonPath("$.file.name").value("hop-dong.pdf"))
                .andExpect(jsonPath("$.file.sizeBytes").value(TEN_MB))
                .andExpect(jsonPath("$.file.contentType").value("application/pdf"));
        assertThat(filesOnDisk()).isEqualTo(1);
        assertThat(jdbc.queryForObject("select length(sha256) from stored_file", Integer.class)).isEqualTo(64);
    }

    @Test
    void oversizeWrongContentExeAndFakeDocxAreRefusedAndNothingIsWritten() throws Exception {
        upload(student, placement.getId(), "Quá lớn", "lon.pdf", pdf(TEN_MB + 1)).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("file"))
                .andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TOO_LARGE"))
                .andExpect(jsonPath("$.fieldErrors[0].message").value("Tệp vượt quá 10 MB."));
        byte[] png = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0};
        upload(student, placement.getId(), "Ảnh đổi đuôi", "anh.pdf", png).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TYPE"))
                .andExpect(jsonPath("$.fieldErrors[0].message").value("Chỉ chấp nhận tệp PDF hoặc DOCX."));
        upload(student, placement.getId(), "Chương trình", "setup.exe", new byte[] {'M', 'Z', 0, 0}).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TYPE"));
        upload(student, placement.getId(), "PDF đổi đuôi", "tai-lieu.docx", pdf(100)).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TYPE"));
        upload(student, placement.getId(), "Zip thường", "nen.docx", zip("readme.txt")).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TYPE"));
        upload(student, placement.getId(), "Rỗng", "rong.pdf", new byte[0]).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_REQUIRED"));
        upload(student, placement.getId(), "Không có tệp", null, null).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_REQUIRED"));
        assertThat(filesOnDisk()).isZero();
        assertThat(jdbc.queryForObject("select count(*) from stored_file", Long.class)).isZero();
    }

    @Test
    void realDocxIsAcceptedAndTitleIsRequired() throws Exception {
        byte[] docx = zip("[Content_Types].xml", "_rels/.rels", "word/document.xml");
        upload(student, placement.getId(), "Kế hoạch", "Kế hoạch tuần 1.DOCX", docx).andExpect(status().isCreated())
                .andExpect(jsonPath("$.file.contentType").value("application/vnd.openxmlformats-officedocument.wordprocessingml.document"))
                .andExpect(jsonPath("$.file.name").value("Kế hoạch tuần 1.DOCX"));
        upload(student, placement.getId(), "   ", "a.pdf", pdf(50)).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("documentTitle"))
                .andExpect(jsonPath("$.fieldErrors[0].message").value("Vui lòng nhập tiêu đề tài liệu."));
        upload(student, placement.getId(), "x".repeat(201), "a.pdf", pdf(50)).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("TOO_LONG"));
        assertThat(filesOnDisk()).isEqualTo(1);
    }

    @Test
    void pathInFileNameNeverChoosesTheStoragePath() throws Exception {
        upload(student, placement.getId(), "Đường dẫn", "..\\..\\evil/../bao-cao.pdf", pdf(64)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.file.name").value("bao-cao.pdf"));
        assertThat(filesOnDisk()).isEqualTo(1);
    }

    @Test
    void downloadIsScopedToOwnerAssignedLecturerAndCoordinator() throws Exception {
        long documentId = uploadId("Hợp đồng", "Hợp đồng thực tập.pdf", pdf(2048));
        long fileId = fileIdOf(documentId);
        for (SimsUserDetails who : new SimsUserDetails[] {student, lecturer, coordinator}) {
            mvc.perform(get("/api/v1/files/{id}", fileId).with(user(who))).andExpect(status().isOk())
                    .andExpect(header().string("Content-Type", "application/pdf"))
                    .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith("attachment;")))
                    .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("UTF-8''")))
                    .andExpect(header().string("X-Content-Type-Options", "nosniff"))
                    .andExpect(content().bytes(pdf(2048)));
            mvc.perform(get("/api/v1/placements/{id}/documents", placement.getId()).with(user(who))).andExpect(status().isOk())
                    .andExpect(jsonPath("$.items.length()").value(1))
                    .andExpect(jsonPath("$.items[0].file.id").value(fileId))
                    .andExpect(jsonPath("$.canManage").value(who == student));
        }
        for (SimsUserDetails who : new SimsUserDetails[] {otherStudent, otherLecturer}) {
            mvc.perform(get("/api/v1/files/{id}", fileId).with(user(who))).andExpect(status().isNotFound());
            mvc.perform(get("/api/v1/placements/{id}/documents", placement.getId()).with(user(who))).andExpect(status().isNotFound());
        }
        mvc.perform(get("/api/v1/files/{id}", fileId).with(user(companyUser))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/placements/{id}/documents", placement.getId()).with(user(companyUser))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/files/{id}", fileId)).andExpect(status().isUnauthorized());
    }

    @Test
    void onlyTheOwningStudentUploadsOrDeletes() throws Exception {
        upload(otherStudent, placement.getId(), "Lạ", "a.pdf", pdf(64)).andExpect(status().isNotFound());
        for (SimsUserDetails who : new SimsUserDetails[] {lecturer, coordinator, companyUser}) {
            upload(who, placement.getId(), "Lạ", "a.pdf", pdf(64)).andExpect(status().isForbidden());
        }
        long documentId = uploadId("Của tôi", "a.pdf", pdf(64));
        mvc.perform(delete("/api/v1/documents/{id}", documentId).with(user(otherStudent)).with(csrf())).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/documents/{id}", documentId).with(user(coordinator)).with(csrf())).andExpect(status().isForbidden());
        mvc.perform(delete("/api/v1/documents/{id}", documentId).with(user(student))).andExpect(status().isForbidden()); // no CSRF
        assertThat(filesOnDisk()).isEqualTo(1);
    }

    @Test
    void deleteRemovesRowsAndBytesAndIsAudited() throws Exception {
        long documentId = uploadId("Xóa thử", "xoa.pdf", pdf(64));
        long fileId = fileIdOf(documentId);
        assertThat(filesOnDisk()).isEqualTo(1);
        mvc.perform(delete("/api/v1/documents/{id}", documentId).with(user(student)).with(csrf())).andExpect(status().isNoContent());
        assertThat(filesOnDisk()).isZero();
        assertThat(jdbc.queryForObject("select count(*) from stored_file", Long.class)).isZero();
        mvc.perform(get("/api/v1/files/{id}", fileId).with(user(student))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/placements/{id}/documents", placement.getId()).with(user(student)))
                .andExpect(jsonPath("$.items.length()").value(0));
        var actions = jdbc.queryForList("select action from audit_log where entity_type = 'placement' and entity_id = ? order by id",
                String.class, placement.getId());
        assertThat(actions).containsSubsequence("DOCUMENT_UPLOADED", "DOCUMENT_DELETED");
    }

    @Test
    void cancelledPlacementKeepsDocumentsReadableButRefusesChanges() throws Exception {
        long documentId = uploadId("Giữ lại", "giu.pdf", pdf(64));
        placementService.cancel(coordinator, placement.getId(), "Sinh viên chuyển kỳ", placement.getVersion());
        mvc.perform(get("/api/v1/placements/{id}/documents", placement.getId()).with(user(student))).andExpect(status().isOk())
                .andExpect(jsonPath("$.canManage").value(false)).andExpect(jsonPath("$.items.length()").value(1));
        upload(student, placement.getId(), "Mới", "moi.pdf", pdf(64)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DOCUMENTS_READ_ONLY"));
        mvc.perform(delete("/api/v1/documents/{id}", documentId).with(user(student)).with(csrf())).andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("Thực tập đã hoàn thành hoặc đã hủy nên không thể tải lên hay xóa tài liệu."));
        assertThat(filesOnDisk()).isEqualTo(1);
    }

    @Test
    void completedPlacementRefusesChanges() throws Exception {
        long documentId = uploadId("Giữ lại", "giu.pdf", pdf(64));
        jdbc.update("update placement set status = 'COMPLETED', completed_at = now() where id = ?", placement.getId());
        upload(student, placement.getId(), "Mới", "moi.pdf", pdf(64)).andExpect(status().isConflict());
        mvc.perform(delete("/api/v1/documents/{id}", documentId).with(user(student)).with(csrf())).andExpect(status().isConflict());
    }

    @Test
    void databaseRefusesAFileAboveTheLimitEvenIfTheServiceWereBypassed() {
        assertThatThrownBy(() -> jdbc.update("""
                insert into stored_file (placement_id, original_name, content_type, size_bytes, storage_key, sha256, uploaded_by, uploaded_at)
                values (?, 'x.pdf', 'application/pdf', 10485761, 'k', repeat('a', 64), ?, now())""", placement.getId(), student.id()))
                .hasMessageContaining("ck_stored_file_size");
    }
    private ResultActions submitFinal(SimsUserDetails who, String name, byte[] bytes) throws Exception {
        var request = multipart("/api/v1/placements/{id}/final-reports", placement.getId());
        if (bytes != null) request.file(new MockMultipartFile("file", name, "application/octet-stream", bytes));
        return mvc.perform(request.with(user(who)).with(csrf()));
    }

    @Test
    void finalReportVersionsArePreservedAndOnlyCurrentIsDownloadableWithinScope() throws Exception {
        String first = submitFinal(student, "v1.pdf", pdf(64)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(1)).andReturn().getResponse().getContentAsString();
        String second = submitFinal(student, "v2.pdf", pdf(128)).andExpect(status().isCreated())
                .andExpect(jsonPath("$.version").value(2)).andReturn().getResponse().getContentAsString();
        long v1 = json.readTree(first).path("file").path("id").asLong();
        long v2 = json.readTree(second).path("file").path("id").asLong();
        for (SimsUserDetails who : new SimsUserDetails[] {student, lecturer, coordinator}) {
            mvc.perform(get("/api/v1/files/{id}", v2).with(user(who))).andExpect(status().isOk()).andExpect(content().bytes(pdf(128)));
            mvc.perform(get("/api/v1/files/{id}", v1).with(user(who))).andExpect(status().isNotFound());
        }
        for (SimsUserDetails who : new SimsUserDetails[] {otherStudent, otherLecturer}) {
            mvc.perform(get("/api/v1/files/{id}", v2).with(user(who))).andExpect(status().isNotFound());
            mvc.perform(get("/api/v1/placements/{id}/final-reports", placement.getId()).with(user(who))).andExpect(status().isNotFound());
        }
        mvc.perform(get("/api/v1/files/{id}", v2).with(user(companyUser))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/placements/{id}/final-reports", placement.getId()).with(user(student)))
                .andExpect(jsonPath("$.items.length()").value(2)).andExpect(jsonPath("$.items[0].version").value(2));
        assertThat(filesOnDisk()).isEqualTo(2);
        assertThat(jdbc.queryForList("select action from audit_log where entity_type = 'placement' and entity_id = ? order by id", String.class, placement.getId()))
                .containsSubsequence("FINAL_REPORT_SUBMITTED", "FINAL_REPORT_RESUBMITTED");
    }

    @Test
    void finalReportRejectsInvalidFilesWrongRolesAndTerminalPlacements() throws Exception {
        submitFinal(otherStudent, "x.pdf", pdf(64)).andExpect(status().isNotFound());
        submitFinal(lecturer, "x.pdf", pdf(64)).andExpect(status().isForbidden());
        submitFinal(student, "x.exe", pdf(64)).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TYPE"));
        submitFinal(student, "x.pdf", pdf(TEN_MB + 1)).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].code").value("FILE_TOO_LARGE"));
        jdbc.update("update placement set status = 'COMPLETED', completed_at = now() where id = ?", placement.getId());
        submitFinal(student, "x.pdf", pdf(64)).andExpect(status().isConflict());
        jdbc.update("update placement set status = 'CANCELLED', completed_at = null, cancelled_at = now(), cancelled_by = ?, cancellation_reason = 'test' where id = ?", coordinator.id(), placement.getId());
        submitFinal(student, "x.pdf", pdf(64)).andExpect(status().isConflict());
        assertThat(filesOnDisk()).isZero();
    }

    @Autowired com.sims.finalreport.FinalReportService finalReportService;
    @Autowired org.springframework.transaction.support.TransactionTemplate transactionTemplate;

    @Test
    void finalReportRollbackRemovesFileAndDatabaseRows() throws Exception {
        transactionTemplate.executeWithoutResult(tx -> {
            finalReportService.submit(student, placement.getId(), "rollback.pdf", pdf(64));
            tx.setRollbackOnly();
        });
        assertThat(filesOnDisk()).isZero();
        assertThat(jdbc.queryForObject("select count(*) from final_report", Long.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from stored_file", Long.class)).isZero();
    }

    @Test
    void concurrentFinalReportsHaveDistinctVersions() throws Exception {
        var executor = java.util.concurrent.Executors.newFixedThreadPool(2);
        var start = new java.util.concurrent.CountDownLatch(1);
        try {
            var tasks = java.util.stream.IntStream.range(0, 2).mapToObj(i -> executor.submit(() -> {
                start.await();
                return finalReportService.submit(student, placement.getId(), "parallel.pdf", pdf(64)).version();
            })).toList();
            start.countDown();
            assertThat(tasks.get(0).get()).isNotEqualTo(tasks.get(1).get());
            assertThat(jdbc.queryForList("select version from final_report order by version", Integer.class)).containsExactly(1, 2);
            assertThat(filesOnDisk()).isEqualTo(2);
        } finally { executor.shutdownNow(); }
    }

    @Autowired com.sims.evaluation.EvaluationCriterionRepository evaluationCriteria;
    private void ensureCriteria() {
        for (var type : com.sims.evaluation.EvaluationType.values()) {
            if (evaluationCriteria.findByTypeAndActiveTrueOrderBySortOrderAsc(type).isEmpty()) {
                evaluationCriteria.saveAndFlush(new com.sims.evaluation.EvaluationCriterion(type, "TEST_" + type, "Tiêu chí thử", 1));
                evaluationCriteria.saveAndFlush(new com.sims.evaluation.EvaluationCriterion(type, "TEST_2_" + type, "Tiêu chí hai", 2));
            }
        }
    }
    private com.fasterxml.jackson.databind.JsonNode evaluation(SimsUserDetails who, String type) throws Exception {
        return json.readTree(mvc.perform(get("/api/v1/placements/{id}/evaluations/{type}", placement.getId(), type).with(user(who)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }
    private com.fasterxml.jackson.databind.node.ObjectNode evalInput(com.fasterxml.jackson.databind.JsonNode view, boolean complete) {
        var input = json.createObjectNode(); input.set("id", view.get("id")); input.set("version", view.get("version"));
        input.put("comments", "Nhận xét chung"); var items = input.putArray("scores"); int index = 0;
        for (var criterion : view.get("criteria")) {
            var score = items.addObject(); score.put("criterionId", criterion.get("id").asLong());
            if (complete || index == 0) score.put("score", 8.5); else score.putNull("score");
            score.put("comment", "Nhận xét"); index++;
        }
        return input;
    }
    private ResultActions writeEvaluation(SimsUserDetails who, String type, com.fasterxml.jackson.databind.JsonNode input, boolean submit) throws Exception {
        String path = "/api/v1/placements/" + placement.getId() + "/evaluations/" + type + (submit ? "/submit" : "");
        var request = submit ? post(path) : put(path);
        return mvc.perform(request.with(user(who)).with(csrf()).contentType("application/json").content(json.writeValueAsBytes(input)));
    }
    private com.fasterxml.jackson.databind.JsonNode responseJson(ResultActions result) throws Exception {
        return json.readTree(result.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }
    @Test
    void evaluationsDraftSubmitLockReopenAndTwoTypes() throws Exception {
        ensureCriteria();
        var draft = responseJson(writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), false), false).andExpect(status().isOk()));
        writeEvaluation(companyUser, "COMPANY", evalInput(draft, false), true).andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.fieldErrors[0].code").value("INCOMPLETE"));
        var bad = evalInput(draft, true); ((com.fasterxml.jackson.databind.node.ObjectNode) bad.withArray("scores").get(0)).put("score", 10.1);
        writeEvaluation(companyUser, "COMPANY", bad, false).andExpect(status().isUnprocessableEntity());
        var submitted = responseJson(writeEvaluation(companyUser, "COMPANY", evalInput(draft, true), true).andExpect(status().isOk()));
        writeEvaluation(companyUser, "COMPANY", evalInput(submitted, true), false).andExpect(status().isConflict());
        writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select count(*) from evaluation where placement_id = ?", Long.class, placement.getId())).isEqualTo(2);
        String url = "/api/v1/placements/" + placement.getId() + "/evaluations/COMPANY/reopen";
        var reopen = json.createObjectNode().put("version", submitted.get("version").asLong()).put("reason", " ");
        mvc.perform(post(url).with(user(coordinator)).with(csrf()).contentType("application/json").content(json.writeValueAsBytes(reopen))).andExpect(status().isUnprocessableEntity());
        reopen.put("reason", "Cần bổ sung");
        mvc.perform(post(url).with(user(coordinator)).with(csrf()).contentType("application/json").content(json.writeValueAsBytes(reopen)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DRAFT")).andExpect(jsonPath("$.criteria[0].score").value(8.5));
        assertThat(jdbc.queryForList("select action from audit_log where entity_type='placement' and entity_id=?", String.class, placement.getId()))
                .contains("EVALUATION_DRAFT_CREATED", "EVALUATION_SUBMITTED", "EVALUATION_REOPENED");
    }
    @Test
    void evaluationScopeCriteriaAndStaleVersion() throws Exception {
        ensureCriteria();
        mvc.perform(get("/api/v1/placements/{id}/evaluations/LECTURER", placement.getId()).with(user(otherLecturer))).andExpect(status().isNotFound());
        mvc.perform(get("/api/v1/placements/{id}/evaluations/LECTURER", placement.getId()).with(user(companyUser))).andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/placements/{id}/evaluations/LECTURER", placement.getId()).with(user(student))).andExpect(status().isForbidden());
        var otherCompany = companies.save(new Company("Doanh nghiệp khác", null, null));
        var outsider = account("dn.b", Role.COMPANY, otherCompany.getId());
        mvc.perform(get("/api/v1/placements/{id}/evaluations/COMPANY", placement.getId()).with(user(outsider))).andExpect(status().isNotFound());
        var initial = evaluation(lecturer, "LECTURER"); var wrong = evalInput(initial, true);
        ((com.fasterxml.jackson.databind.node.ObjectNode) wrong.withArray("scores").get(0)).put("criterionId", evaluation(companyUser, "COMPANY").get("criteria").get(0).get("id").asLong());
        writeEvaluation(lecturer, "LECTURER", wrong, false).andExpect(status().isUnprocessableEntity());
        var duplicate = evalInput(initial, true); duplicate.withArray("scores").add(duplicate.withArray("scores").get(0).deepCopy());
        writeEvaluation(lecturer, "LECTURER", duplicate, false).andExpect(status().isUnprocessableEntity());
        var draft = responseJson(writeEvaluation(lecturer, "LECTURER", evalInput(initial, false), false).andExpect(status().isOk()));
        var oldInput = evalInput(draft, false);
        writeEvaluation(lecturer, "LECTURER", oldInput, false).andExpect(status().isOk());
        writeEvaluation(lecturer, "LECTURER", oldInput, false).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_STATE"));
    }
    @Test
    void lecturerChangeRevokesOpenFormAndVoidsDraft() throws Exception {
        ensureCriteria();
        var draft = responseJson(writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), false), false).andExpect(status().isOk()));
        var openForm = evalInput(draft, true);
        placementService.changeLecturer(coordinator, placement.getId(), otherLecturer.id(), placement.getVersion());
        writeEvaluation(lecturer, "LECTURER", openForm, false).andExpect(status().isNotFound());
        assertThat(evaluation(otherLecturer, "LECTURER").get("id").isNull()).isTrue();
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_id=? and action='LECTURER_EVALUATION_DRAFT_VOIDED'", Long.class, placement.getId())).isEqualTo(1);
    }
    @Test
    void completedPlacementCannotReopenEvaluation() throws Exception {
        ensureCriteria();
        var submitted = responseJson(writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk()));
        jdbc.update("update placement set status='COMPLETED', completed_at=now() where id=?", placement.getId());
        var body = json.createObjectNode().put("version", submitted.get("version").asLong()).put("reason", "Cần bổ sung");
        mvc.perform(post("/api/v1/placements/{id}/evaluations/LECTURER/reopen", placement.getId()).with(user(coordinator)).with(csrf())
                .contentType("application/json").content(json.writeValueAsBytes(body))).andExpect(status().isConflict());
    }

    @Autowired com.sims.evaluation.EvaluationService evaluationService;

    @Test
    void simultaneousDraftSavesRejectOneStaleWriter() throws Exception {
        ensureCriteria();
        var draft = responseJson(writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), false), false).andExpect(status().isOk()));
        var payload = json.treeToValue(evalInput(draft, false), com.sims.evaluation.EvaluationService.Input.class);
        var executor = java.util.concurrent.Executors.newFixedThreadPool(2);
        var start = new java.util.concurrent.CountDownLatch(1);
        try {
            var tasks = java.util.stream.IntStream.range(0, 2).mapToObj(i -> executor.submit(() -> {
                start.await();
                try { evaluationService.save(companyUser, placement.getId(), com.sims.evaluation.EvaluationType.COMPANY, payload, false); return "ok"; }
                catch (org.springframework.dao.OptimisticLockingFailureException ex) { return "stale"; }
            })).toList();
            start.countDown();
            assertThat(java.util.List.of(tasks.get(0).get(), tasks.get(1).get())).containsExactlyInAnyOrder("ok", "stale");
        } finally { executor.shutdownNow(); }
    }
    @Test
    void lecturerChangeKeepsSubmittedEvaluation() throws Exception {
        ensureCriteria();
        var submitted = responseJson(writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk()));
        placementService.changeLecturer(coordinator, placement.getId(), otherLecturer.id(), placement.getVersion());
        var kept = evaluation(otherLecturer, "LECTURER");
        assertThat(kept.get("id").asLong()).isEqualTo(submitted.get("id").asLong());
        assertThat(kept.get("status").asText()).isEqualTo("SUBMITTED");
        writeEvaluation(lecturer, "LECTURER", evalInput(submitted, true), false).andExpect(status().isNotFound());
    }

    @Test
    void databaseEnforcesEvaluationUniquenessAndReopenReason() throws Exception {
        ensureCriteria();
        var saved = responseJson(writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), true), false).andExpect(status().isOk()));
        long id = saved.get("id").asLong();
        assertThatThrownBy(() -> jdbc.update("insert into evaluation (placement_id,type,status,evaluator_id,edit_token) select placement_id,type,status,evaluator_id,'test' from evaluation where id = ?", id))
                .hasMessageContaining("ux_evaluation_placement_type");
        assertThatThrownBy(() -> jdbc.update("insert into evaluation_score (evaluation_id,criterion_id,score) select evaluation_id,criterion_id,score from evaluation_score where evaluation_id = ? limit 1", id))
                .hasMessageContaining("ux_evaluation_score_criterion");
        assertThatThrownBy(() -> jdbc.update("update evaluation set reopened_at=now(), reopened_by=?, reopen_reason=null where id=?", coordinator.id(), id))
                .hasMessageContaining("ck_evaluation_reopen");
    }

}
