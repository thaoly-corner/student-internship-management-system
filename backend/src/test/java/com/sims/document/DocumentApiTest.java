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
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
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

    @Autowired com.sims.placement.CompletionService completion;

    @Test
    void completionRequiresAllSubmissionsAndRejectsOutOfScope() throws Exception {
        ensureCriteria();
        jdbc.update("update placement set start_date = current_date - 3, planned_end_date = current_date - 1, status='IN_PROGRESS' where id=?", placement.getId());
        mvc.perform(get("/api/v1/placements/{id}/completion", placement.getId()).with(user(otherStudent))).andExpect(status().isNotFound());
        submitFinal(student, "completion.pdf", pdf(64)).andExpect(status().isCreated());
        writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), true), true).andExpect(status().isOk());
        writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), false), false).andExpect(status().isOk());
        mvc.perform(get("/api/v1/placements/{id}/completion", placement.getId()).with(user(coordinator)))
            .andExpect(jsonPath("$.periodEnded").value(true)).andExpect(jsonPath("$.finalReport").value(true))
            .andExpect(jsonPath("$.companyEvaluation").value(true)).andExpect(jsonPath("$.lecturerEvaluation").value(false))
            .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
        writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk());
        completion.process(placement.getId()); completion.process(placement.getId());
        assertThat(jdbc.queryForObject("select status from placement where id=?", String.class, placement.getId())).isEqualTo("COMPLETED");
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action='PLACEMENT_COMPLETED'", Long.class, placement.getId())).isEqualTo(1);
    }

    @Test
    void concurrentReopenAndCompletionNeverLeaveCompletedWithDraft() throws Exception {
        ensureCriteria();
        jdbc.update("update placement set start_date=current_date - 3, planned_end_date=current_date - 1, status='IN_PROGRESS', period_override='NOT_ENDED' where id=?", placement.getId());
        submitFinal(student, "completion.pdf", pdf(64)).andExpect(status().isCreated());
        writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), true), true).andExpect(status().isOk());
        var submitted = responseJson(writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk()));
        long version = jdbc.queryForObject("select version from placement where id=?", Long.class, placement.getId());
        var start = new java.util.concurrent.CountDownLatch(1);
        var pool = java.util.concurrent.Executors.newFixedThreadPool(2);
        try {
            var first = pool.submit(() -> { start.await(); try { completion.changeOverride(coordinator, placement.getId(), com.sims.placement.PeriodOverride.ENDED, "Kiểm thử", version); return true; } catch (com.sims.common.error.ApiException ignored) { return false; } });
            var second = pool.submit(() -> { start.await(); try { evaluationService.reopen(coordinator, placement.getId(), com.sims.evaluation.EvaluationType.LECTURER, new com.sims.evaluation.EvaluationService.ReopenInput(submitted.get("version").asLong(), "Kiểm thử")); return true; } catch (com.sims.common.error.ApiException ignored) { return false; } });
            start.countDown(); boolean firstSucceeded = first.get(); boolean secondSucceeded = second.get();
            assertThat(firstSucceeded || secondSucceeded).isTrue();
        } finally { pool.shutdownNow(); }
        String status = jdbc.queryForObject("select status from placement where id=?", String.class, placement.getId());
        String evaluationStatus = jdbc.queryForObject("select status from evaluation where placement_id=? and type='LECTURER'", String.class, placement.getId());
        assertThat(status.equals("COMPLETED") && evaluationStatus.equals("DRAFT")).isFalse();
        assertThat(status).isIn("IN_PROGRESS", "COMPLETED");
    }

    @Test
    void completionOverrideRequiresCoordinatorReasonAndCanBeCleared() throws Exception {
        long id = placement.getId();
        String base = "/api/v1/placements/" + id + "/period-override";
        jdbc.update("update placement set start_date=current_date - 3, status='IN_PROGRESS' where id=?", id);
        long version = jdbc.queryForObject("select version from placement where id=?", Long.class, id);
        String body = "{\"periodOverride\":\"ENDED\",\"version\":" + version + ",\"reason\":\"Thử nghiệm\"}";
        mvc.perform(put(base).with(user(student)).with(csrf()).contentType("application/json").content(body)).andExpect(status().isForbidden());
        mvc.perform(put(base).with(user(coordinator)).with(csrf()).contentType("application/json").content(body.replace("Thử nghiệm", " "))).andExpect(status().isUnprocessableEntity());
        mvc.perform(put(base).with(user(coordinator)).with(csrf()).contentType("application/json").content(body))
            .andExpect(status().isOk()).andExpect(jsonPath("$.periodEnded").value(true)).andExpect(jsonPath("$.finalReport").value(false));
        long newVersion = jdbc.queryForObject("select version from placement where id=?", Long.class, id);
        String clear = "{\"periodOverride\":\"NONE\",\"version\":" + newVersion + ",\"reason\":\"Thu hồi\"}";
        mvc.perform(put(base).with(user(coordinator)).with(csrf()).contentType("application/json").content(clear))
            .andExpect(status().isOk()).andExpect(jsonPath("$.periodEnded").value(false));
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action='PLACEMENT_PERIOD_OVERRIDE_CHANGED'", Long.class, id)).isEqualTo(2);
    }

    private long placementVersion() {
        return jdbc.queryForObject("select version from placement where id=?", Long.class, placement.getId());
    }
    private String periodBody(String value, String reason, long version) throws Exception {
        return json.writeValueAsString(java.util.Map.of("periodOverride", value, "reason", reason, "version", version));
    }
    private String dateBody(LocalDate date, String reason, long version) throws Exception {
        return json.writeValueAsString(java.util.Map.of("plannedEndDate", date.toString(), "reason", reason, "version", version));
    }
    private ResultActions setPeriod(SimsUserDetails who, String value, String reason, long version) throws Exception {
        return mvc.perform(put("/api/v1/placements/{id}/period-override", placement.getId()).with(user(who)).with(csrf())
                .contentType("application/json").content(periodBody(value, reason, version)));
    }
    private ResultActions setEndDate(SimsUserDetails who, LocalDate date, String reason, long version) throws Exception {
        return mvc.perform(put("/api/v1/placements/{id}/planned-end-date", placement.getId()).with(user(who)).with(csrf())
                .contentType("application/json").content(dateBody(date, reason, version)));
    }

    /** All 16 combinations through the real HTTP endpoints and database, including incomplete drafts. */
    @Test
    void endedOverrideIsRefusedBeforeTheStartDateButNotEndedIsAllowed() throws Exception {
        // PA-35: the default placement starts in 30 days and is still Approved.
        setPeriod(coordinator, "ENDED", "Kết thúc sớm", placementVersion())
            .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("PERIOD_NOT_STARTED"));
        assertThat(jdbc.queryForObject("select period_override from placement where id=?", String.class, placement.getId())).isEqualTo("NONE");
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action='PLACEMENT_PERIOD_OVERRIDE_CHANGED'", Long.class, placement.getId())).isZero();
        setPeriod(coordinator, "NOT_ENDED", "Gia hạn", placementVersion())
            .andExpect(status().isOk()).andExpect(jsonPath("$.periodEnded").value(false)).andExpect(jsonPath("$.status").value("APPROVED"));
        // From the start date on, the scheduler-independent path starts the placement and the override is accepted.
        jdbc.update("update placement set start_date=current_date where id=?", placement.getId());
        setPeriod(coordinator, "ENDED", "Kết thúc sớm", placementVersion())
            .andExpect(status().isOk()).andExpect(jsonPath("$.periodEnded").value(true)).andExpect(jsonPath("$.status").value("IN_PROGRESS"));
    }

    @ParameterizedTest(name = "completion conditions mask {0}")
    @ValueSource(ints = {0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15})
    void completionApiEvaluatesAllSixteenCombinations(int mask) throws Exception {
        ensureCriteria();
        jdbc.update("update placement set start_date=current_date - 3, planned_end_date=current_date - 1, status='IN_PROGRESS', period_override='NOT_ENDED' where id=?", placement.getId());
        boolean ended = (mask & 1) != 0, report = (mask & 2) != 0;
        boolean companySubmitted = (mask & 4) != 0, lecturerSubmitted = (mask & 8) != 0;
        if (report) submitFinal(student, "conditions.pdf", pdf(64)).andExpect(status().isCreated());
        writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), companySubmitted), companySubmitted).andExpect(status().isOk());
        writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), lecturerSubmitted), lecturerSubmitted).andExpect(status().isOk());
        setPeriod(coordinator, ended ? "ENDED" : "NOT_ENDED", "Kiểm tra tổ hợp", placementVersion())
            .andExpect(status().isOk()).andExpect(jsonPath("$.periodEnded").value(ended))
            .andExpect(jsonPath("$.finalReport").value(report)).andExpect(jsonPath("$.companyEvaluation").value(companySubmitted))
            .andExpect(jsonPath("$.lecturerEvaluation").value(lecturerSubmitted))
            .andExpect(jsonPath("$.status").value(mask == 15 ? "COMPLETED" : "IN_PROGRESS"));
        mvc.perform(get("/api/v1/placements/{id}/completion", placement.getId()).with(user(student)))
            .andExpect(status().isOk()).andExpect(jsonPath("$.status").value(mask == 15 ? "COMPLETED" : "IN_PROGRESS"));
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action='PLACEMENT_COMPLETED'", Long.class, placement.getId()))
                .isEqualTo(mask == 15 ? 1 : 0);
    }

    @Test
    void completionApiEnforcesAllReadScopesAndCoordinatorWrites() throws Exception {
        var outsiderCompany = companies.save(new Company("Công ty ngoài phạm vi", null, null));
        var outsider = account("dn.outside", Role.COMPANY, outsiderCompany.getId());
        String summary = "/api/v1/placements/" + placement.getId() + "/completion";
        mvc.perform(get(summary)).andExpect(status().isUnauthorized());
        for (var authorized : new SimsUserDetails[] { student, companyUser, lecturer, coordinator })
            mvc.perform(get(summary).with(user(authorized))).andExpect(status().isOk());
        for (var unrelated : new SimsUserDetails[] { otherStudent, outsider, otherLecturer })
            mvc.perform(get(summary).with(user(unrelated))).andExpect(status().isNotFound());
        for (var role : new SimsUserDetails[] { student, otherStudent, companyUser, outsider, lecturer, otherLecturer }) {
            setPeriod(role, "ENDED", "Lý do", placementVersion()).andExpect(status().isForbidden());
            setEndDate(role, placement.getPlannedEndDate().plusDays(1), "Lý do", placementVersion()).andExpect(status().isForbidden());
        }
        mvc.perform(put("/api/v1/placements/{id}/period-override", placement.getId()).with(csrf())
                .contentType("application/json").content(periodBody("ENDED", "Lý do", placementVersion()))).andExpect(status().isUnauthorized());
        mvc.perform(put("/api/v1/placements/{id}/planned-end-date", placement.getId()).with(user(coordinator))
                .contentType("application/json").content(dateBody(placement.getPlannedEndDate().plusDays(1), "Lý do", placementVersion()))).andExpect(status().isForbidden());
    }

    @Test
    void completionApiRejectsInvalidDatesReasonsBodiesAndStaleWrites() throws Exception {
        long version = placementVersion();
        LocalDate end = placement.getPlannedEndDate();
        setEndDate(coordinator, placement.getStartDate(), "Lý do", version).andExpect(status().isUnprocessableEntity()).andExpect(jsonPath("$.fieldErrors[0].code").value("INVALID_DATE"));
        setEndDate(coordinator, placement.getStartDate().minusDays(1), "Lý do", version).andExpect(status().isUnprocessableEntity());
        for (String reason : new String[] { " ", "x".repeat(2001) }) {
            setEndDate(coordinator, end.plusDays(1), reason, version).andExpect(status().isUnprocessableEntity());
            setPeriod(coordinator, "ENDED", reason, version).andExpect(status().isUnprocessableEntity());
        }
        mvc.perform(put("/api/v1/placements/{id}/period-override", placement.getId()).with(user(coordinator))
                .contentType("application/json").content(periodBody("ENDED", "Lý do", version))).andExpect(status().isForbidden());
        for (String path : new String[] { "period-override", "planned-end-date" }) {
            mvc.perform(put("/api/v1/placements/{id}/" + path, placement.getId()).with(user(coordinator)).with(csrf())
                    .contentType("application/json").content("{}")).andExpect(status().isUnprocessableEntity());
        }
        mvc.perform(put("/api/v1/placements/{id}/planned-end-date", placement.getId()).with(user(coordinator)).with(csrf())
                .contentType("application/json").content("{\"plannedEndDate\":\"khong-phai-ngay\",\"reason\":\"Lý do\",\"version\":" + version + "}"))
                .andExpect(status().isBadRequest());
        setPeriod(coordinator, "INVALID", "Lý do", version).andExpect(status().isBadRequest());
        setPeriod(coordinator, "ENDED", "Lý do", version + 1).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_STATE"));
        setEndDate(coordinator, end.plusDays(1), "Lý do", version + 1).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("STALE_STATE"));
        mvc.perform(put("/api/v1/placements/99999999/period-override").with(user(coordinator)).with(csrf())
                .contentType("application/json").content(periodBody("ENDED", "Lý do", version))).andExpect(status().isNotFound());
        assertThat(jdbc.queryForObject("select planned_end_date from placement where id=?", LocalDate.class, placement.getId())).isEqualTo(end);
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action in ('PLACEMENT_END_DATE_CHANGED','PLACEMENT_PERIOD_OVERRIDE_CHANGED')", Long.class, placement.getId())).isZero();
    }

    @Test
    void endDateChangeAffectsOnlyPlacementAndRecordsAudit() throws Exception {
        long otherId = jdbc.queryForObject("select id from placement where student_id=?", Long.class, otherStudent.id());
        LocalDate otherEnd = jdbc.queryForObject("select planned_end_date from placement where id=?", LocalDate.class, otherId);
        LocalDate original = placement.getPlannedEndDate();
        long postingId = placement.getPostingId();
        LocalDate postingEnd = jdbc.queryForObject("select end_date from posting where id=?", LocalDate.class, postingId);
        setEndDate(coordinator, original.plusDays(7), "Gia hạn theo thỏa thuận", placementVersion())
            .andExpect(status().isOk()).andExpect(jsonPath("$.plannedEndDate").value(original.plusDays(7).toString()));
        assertThat(jdbc.queryForObject("select planned_end_date from placement where id=?", LocalDate.class, otherId)).isEqualTo(otherEnd);
        assertThat(jdbc.queryForObject("select end_date from posting where id=?", LocalDate.class, postingId)).isEqualTo(postingEnd);
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action='PLACEMENT_END_DATE_CHANGED' and actor_id=? and reason='Gia hạn theo thỏa thuận' and at is not null", Long.class, placement.getId(), coordinator.id())).isEqualTo(1);
    }

    @ParameterizedTest
    @ValueSource(strings = { "COMPLETED", "CANCELLED" })
    void terminalPlacementsRejectTimeChangesAndNeverAutoCompleteAgain(String terminal) throws Exception {
        long id = placement.getId();
        if (terminal.equals("COMPLETED")) jdbc.update("update placement set status='COMPLETED', completed_at=now() where id=?", id);
        else jdbc.update("update placement set status='CANCELLED', cancelled_at=now(), cancelled_by=?, cancellation_reason='test' where id=?", coordinator.id(), id);
        long version = placementVersion();
        setPeriod(coordinator, "ENDED", "Lý do", version).andExpect(status().isConflict());
        setEndDate(coordinator, placement.getPlannedEndDate().plusDays(1), "Lý do", version).andExpect(status().isConflict());
        completion.process(id); completion.process(id);
        assertThat(jdbc.queryForObject("select status from placement where id=?", String.class, id)).isEqualTo(terminal);
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action='PLACEMENT_COMPLETED'", Long.class, id)).isZero();
    }

    @ParameterizedTest
    @ValueSource(strings = { "COMPANY", "LECTURER" })
    void reopenedEvaluationStopsCompletionUntilResubmitted(String type) throws Exception {
        ensureCriteria();
        jdbc.update("update placement set start_date=current_date - 3, planned_end_date=current_date - 1, status='IN_PROGRESS', period_override='NOT_ENDED' where id=?", placement.getId());
        submitFinal(student, "reopened.pdf", pdf(64)).andExpect(status().isCreated());
        writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), true), true).andExpect(status().isOk());
        writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk());
        SimsUserDetails evaluator = type.equals("COMPANY") ? companyUser : lecturer;
        var submitted = evaluation(evaluator, type);
        var reopen = json.createObjectNode().put("version", submitted.get("version").asLong()).put("reason", "Bổ sung nhận xét");
        mvc.perform(post("/api/v1/placements/{id}/evaluations/{type}/reopen", placement.getId(), type).with(user(coordinator)).with(csrf())
                .contentType("application/json").content(json.writeValueAsBytes(reopen))).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("DRAFT"));
        setPeriod(coordinator, "ENDED", "Kỳ đã kết thúc", placementVersion())
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath(type.equals("COMPANY") ? "$.companyEvaluation" : "$.lecturerEvaluation").value(false));
        writeEvaluation(evaluator, type, evalInput(evaluation(evaluator, type), true), true).andExpect(status().isOk());
        assertThat(jdbc.queryForObject("select count(distinct sc.submission_revision) from evaluation_submission_criterion sc join evaluation e on e.id=sc.evaluation_id where e.placement_id=? and e.type=?", Long.class, placement.getId(), type)).isEqualTo(2);
        mvc.perform(get("/api/v1/placements/{id}/completion", placement.getId()).with(user(coordinator)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("COMPLETED"));
        assertThat(jdbc.queryForObject("select count(*) from audit_log where entity_type='placement' and entity_id=? and action='PLACEMENT_COMPLETED'", Long.class, placement.getId())).isEqualTo(1);
    }

    @Test
    void traceAndResultRespectScopeAndHideScoresUntilCompleted() throws Exception {
        ensureCriteria();
        var outsiderCompany = companies.save(new Company("Ngoài phạm vi trace", null, null));
        var outsider = account("dn.trace", Role.COMPANY, outsiderCompany.getId());
        String trace = "/api/v1/placements/" + placement.getId() + "/trace";
        String result = "/api/v1/placements/" + placement.getId() + "/result";
        for (var viewer : new SimsUserDetails[] {student, companyUser, lecturer, coordinator})
            mvc.perform(get(trace).with(user(viewer))).andExpect(status().isOk());
        for (var viewer : new SimsUserDetails[] {otherStudent, otherLecturer, outsider})
            mvc.perform(get(trace).with(user(viewer))).andExpect(status().isNotFound());
        mvc.perform(get(result).with(user(otherStudent))).andExpect(status().isNotFound());
        mvc.perform(get(result).with(user(companyUser))).andExpect(status().isForbidden());
        mvc.perform(get(result).with(user(otherLecturer))).andExpect(status().isNotFound());
        for (var viewer : new SimsUserDetails[] {lecturer, coordinator})
            mvc.perform(get(result).with(user(viewer))).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RESULT_NOT_AVAILABLE"));
        String details = result + "/evaluations";
        mvc.perform(get(details).with(user(student))).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RESULT_NOT_AVAILABLE"));
        for (var viewer : new SimsUserDetails[] {companyUser, lecturer, coordinator})
            mvc.perform(get(details).with(user(viewer))).andExpect(status().isForbidden());
        mvc.perform(get(details).with(user(otherStudent))).andExpect(status().isNotFound());
        jdbc.update("update placement set start_date=current_date - 3, planned_end_date=current_date + 10, status='IN_PROGRESS' where id=?", placement.getId());
        submitFinal(student, "trace.pdf", pdf(64)).andExpect(status().isCreated());
        writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), true), true).andExpect(status().isOk());
        writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk());
        mvc.perform(get(result).with(user(student))).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RESULT_NOT_AVAILABLE"));
        String studentTrace=mvc.perform(get(trace).with(user(student))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(studentTrace).doesNotContain("8.5", "Nhận xét chung", "reopenReason");
        var events=json.readTree(studentTrace);
        int reportCount=0; Instant previous=Instant.MIN;
        for (var event : events) {
            Instant at=Instant.parse(event.get("at").asText()); assertThat(at).isAfterOrEqualTo(previous); previous=at;
            if (event.get("action").asText().equals("FINAL_REPORT_SUBMITTED")) reportCount++;
        }
        assertThat(reportCount).isEqualTo(1);
        String companyTrace=mvc.perform(get(trace).with(user(companyUser))).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(companyTrace).doesNotContain("FINAL_REPORT_SUBMITTED", "APPLICATION_SUBMITTED", "Nhận xét chung");
        setPeriod(coordinator, "ENDED", "Test hoàn thành", placementVersion()).andExpect(status().isOk());
        mvc.perform(get(result).with(user(student))).andExpect(status().isOk())
            .andExpect(jsonPath("$.companyMean").value(8.5)).andExpect(jsonPath("$.lecturerMean").value(8.5)).andExpect(jsonPath("$.overall").value(8.5));
        for (var viewer : new SimsUserDetails[] {lecturer, coordinator})
            mvc.perform(get(result).with(user(viewer))).andExpect(status().isOk()).andExpect(jsonPath("$.overall").value(8.5));
        mvc.perform(get(result).with(user(companyUser))).andExpect(status().isForbidden());
        mvc.perform(get(result).with(user(otherLecturer))).andExpect(status().isNotFound());
        mvc.perform(get(details).with(user(student))).andExpect(status().isOk())
            .andExpect(jsonPath("$[0].type").value("COMPANY")).andExpect(jsonPath("$[1].type").value("LECTURER"))
            .andExpect(jsonPath("$[0].comments").value("Nhận xét chung")).andExpect(jsonPath("$[0].submittedAt").isNotEmpty())
            .andExpect(jsonPath("$[0].criteria[0].label").value("Tiêu chí thử")).andExpect(jsonPath("$[0].criteria[0].score").value(8.5))
            .andExpect(jsonPath("$[1].criteria[1].comment").value("Nhận xét"));
        for (var viewer : new SimsUserDetails[] {companyUser, lecturer, coordinator})
            mvc.perform(get(details).with(user(viewer))).andExpect(status().isForbidden());
        long companyEvaluationId = jdbc.queryForObject("select id from evaluation where placement_id=? and type='COMPANY'", Long.class, placement.getId());
        assertThat(jdbc.queryForObject("select snapshot_source from evaluation where id=?", String.class, companyEvaluationId)).isEqualTo("CAPTURED");
        int snapshotCount = jdbc.queryForObject("select count(*) from evaluation_submission_criterion where evaluation_id=?", Integer.class, companyEvaluationId);
        var added = evaluationCriteria.saveAndFlush(new com.sims.evaluation.EvaluationCriterion(com.sims.evaluation.EvaluationType.COMPANY,
                "AFTER_SUBMISSION", "Tiêu chí mới", 999));
        mvc.perform(get(result).with(user(student))).andExpect(status().isOk()).andExpect(jsonPath("$.overall").value(8.5));
        assertThat(evaluation(companyUser, "COMPANY").get("criteria").size()).isEqualTo(snapshotCount);
        assertThat(jdbc.queryForObject("select count(*) from evaluation_submission_criterion where evaluation_id=?", Integer.class, companyEvaluationId)).isEqualTo(snapshotCount);
        evaluationCriteria.delete(added);
        mvc.perform(get("/api/v1/placements/mine/results").with(user(student))).andExpect(jsonPath("$[0].termOpen").value(true));
        jdbc.update("update term set status='CLOSED' where id=?", placement.getTermId());
        mvc.perform(get("/api/v1/placements/mine/results").with(user(student))).andExpect(jsonPath("$[0].termOpen").value(false));
        mvc.perform(get(result).with(user(student))).andExpect(status().isOk());
        mvc.perform(get(trace).with(user(student))).andExpect(status().isOk());
        mvc.perform(get("/api/v1/placements/mine/results").with(user(student))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(placement.getId()));
        mvc.perform(get("/api/v1/placements/mine/results").with(user(lecturer))).andExpect(status().isForbidden());
        jdbc.update("delete from evaluation_score where evaluation_id in (select id from evaluation where placement_id=? and type='COMPANY')", placement.getId());
        mvc.perform(get(result).with(user(student))).andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RESULT_NOT_AVAILABLE"));
    }

    /** X-03 LifecycleTrace steps (FR-64, PAGE-LAYOUTS X-03): every step for staff and the Student, a limited view for Company. */
    @Test
    void traceStepsAreScopedPerRoleAndNeverCarryScores() throws Exception {
        ensureCriteria();
        String steps = "/api/v1/placements/" + placement.getId() + "/trace/steps";
        mvc.perform(get(steps)).andExpect(status().isUnauthorized());
        var outsider = account("dn.steps", Role.COMPANY, companies.save(new Company("Công ty ngoài", null, null)).getId());
        for (var unrelated : new SimsUserDetails[] { otherStudent, otherLecturer, outsider })
            mvc.perform(get(steps).with(user(unrelated))).andExpect(status().isNotFound());

        jdbc.update("update placement set start_date=current_date - 3, planned_end_date=current_date + 10, status='IN_PROGRESS' where id=?", placement.getId());
        submitFinal(student, "steps.pdf", pdf(64)).andExpect(status().isCreated());
        writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), false), false).andExpect(status().isOk()); // Draft
        writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk());

        String asStudent = mvc.perform(get(steps).with(user(student))).andExpect(status().isOk())
            .andExpect(jsonPath("$.student.fullName").isNotEmpty())
            .andExpect(jsonPath("$.application.submittedAt").isNotEmpty())
            .andExpect(jsonPath("$.approved.code").value(placement.getCode()))
            .andExpect(jsonPath("$.approved.lecturer").isNotEmpty())
            .andExpect(jsonPath("$.progress.milestonesTotal").value(jdbc.queryForObject("select count(*) from milestone where placement_id=?", Integer.class, placement.getId())))
            .andExpect(jsonPath("$.progress.updates").value(0))
            .andExpect(jsonPath("$.report.currentVersion").value(1)).andExpect(jsonPath("$.report.fileName").value("steps.pdf"))
            .andExpect(jsonPath("$.companyEvaluation.status").value("NONE")) // a Draft is not present (FR-55)
            .andExpect(jsonPath("$.lecturerEvaluation.status").value("SUBMITTED"))
            .andExpect(jsonPath("$.outcome.status").value("IN_PROGRESS"))
            .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(asStudent).doesNotContain("8.5", "Nhận xét chung", "score"); // PA-13
        mvc.perform(get(steps).with(user(lecturer))).andExpect(status().isOk())
            .andExpect(jsonPath("$.companyEvaluation.status").value("NONE")).andExpect(jsonPath("$.lecturerEvaluation.status").value("SUBMITTED"));
        mvc.perform(get(steps).with(user(coordinator))).andExpect(status().isOk())
            .andExpect(jsonPath("$.companyEvaluation.status").value("DRAFT")).andExpect(jsonPath("$.report.fileId").isNumber());
        String asCompany = mvc.perform(get(steps).with(user(companyUser))).andExpect(status().isOk())
            .andExpect(jsonPath("$.student").value(org.hamcrest.Matchers.nullValue())).andExpect(jsonPath("$.application").value(org.hamcrest.Matchers.nullValue()))
            .andExpect(jsonPath("$.progress").value(org.hamcrest.Matchers.nullValue())).andExpect(jsonPath("$.report").value(org.hamcrest.Matchers.nullValue()))
            .andExpect(jsonPath("$.lecturerEvaluation").value(org.hamcrest.Matchers.nullValue()))
            .andExpect(jsonPath("$.companyEvaluation.status").value("DRAFT")) // its own Draft
            .andExpect(jsonPath("$.approved.company").isNotEmpty())
            .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        assertThat(asCompany).doesNotContain("steps.pdf", "8.5");

        placementService.cancel(coordinator, placement.getId(), "Sinh viên chuyển kỳ", placementVersion());
        mvc.perform(get(steps).with(user(coordinator))).andExpect(jsonPath("$.outcome.status").value("CANCELLED"))
            .andExpect(jsonPath("$.outcome.cancellationReason").value("Sinh viên chuyển kỳ")).andExpect(jsonPath("$.outcome.cancelledBy").isNotEmpty());
        mvc.perform(get(steps).with(user(companyUser))).andExpect(jsonPath("$.outcome.status").value("CANCELLED"))
            .andExpect(jsonPath("$.outcome.cancellationReason").value(org.hamcrest.Matchers.nullValue()));
    }

    /** K-05 / K-01 attention (FR-62, FR-65, DEC-07) and C-01 / L-01 "Đánh giá cần nộp" (DEC-07) list filters. */
    @Test
    void listRowsCarryCompletionAndAttentionAndEvaluationDueFilters() throws Exception {
        ensureCriteria();
        long other = jdbc.queryForObject("select id from placement where id<>?", Long.class, placement.getId());
        String attention = "/api/v1/placements?attention=true";
        String due = "/api/v1/placements?evaluationDue=true";
        mvc.perform(get(attention).with(user(coordinator))).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get("/api/v1/placements").with(user(coordinator))).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].completion.periodEnded").value(false))
                .andExpect(jsonPath("$.items[0].completion.finalReport").value(false));
        // The other placement ends by date today (FR-58: today >= planned end date); this one by override (PA-07).
        jdbc.update("update placement set start_date=current_date - 10, planned_end_date=current_date, status='IN_PROGRESS' where id=?", other);
        jdbc.update("update placement set start_date=current_date - 3, planned_end_date=current_date + 10, status='IN_PROGRESS' where id=?", placement.getId());
        mvc.perform(get(attention).with(user(coordinator))).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(other));
        setPeriod(coordinator, "ENDED", "Kết thúc sớm", placementVersion()).andExpect(status().isOk());
        mvc.perform(get(attention).with(user(coordinator))).andExpect(jsonPath("$.total").value(2));
        // Filters only narrow the role scope: a Lecturer sees only the own assigned placement.
        mvc.perform(get(attention).with(user(lecturer))).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(placement.getId()));

        mvc.perform(get(due).with(user(companyUser))).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(2));
        mvc.perform(get(due).with(user(lecturer))).andExpect(status().isOk()).andExpect(jsonPath("$.total").value(1));
        for (var viewer : new SimsUserDetails[] {coordinator, student})
            mvc.perform(get(due).with(user(viewer))).andExpect(status().isForbidden());
        // A Draft does not count as submitted (FR-55).
        writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), false), false).andExpect(status().isOk());
        mvc.perform(get(due).with(user(companyUser))).andExpect(jsonPath("$.total").value(2));
        var draft = evaluation(companyUser, "COMPANY");
        writeEvaluation(companyUser, "COMPANY", evalInput(draft, true), true).andExpect(status().isOk());
        mvc.perform(get(due).with(user(companyUser))).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(other));
        mvc.perform(get("/api/v1/placements/{id}", placement.getId()).with(user(coordinator)))
                .andExpect(jsonPath("$.completion.periodEnded").value(true)).andExpect(jsonPath("$.completion.companyEvaluation").value(true))
                .andExpect(jsonPath("$.completion.lecturerEvaluation").value(false));
        writeEvaluation(lecturer, "LECTURER", evalInput(evaluation(lecturer, "LECTURER"), true), true).andExpect(status().isOk());
        mvc.perform(get(due).with(user(lecturer))).andExpect(jsonPath("$.total").value(0));
        submitFinal(student, "ketqua.pdf", pdf(64)).andExpect(status().isCreated());
        // All four conditions now hold, so the placement completes and leaves both lists.
        assertThat(jdbc.queryForObject("select status from placement where id=?", String.class, placement.getId())).isEqualTo("COMPLETED");
        mvc.perform(get(attention).with(user(coordinator))).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].id").value(other));
        jdbc.update("update placement set status='CANCELLED', cancelled_at=now(), cancelled_by=?, cancellation_reason='Thử' where id=?", coordinator.id(), other);
        mvc.perform(get(attention).with(user(coordinator))).andExpect(jsonPath("$.total").value(0));
        mvc.perform(get(due).with(user(companyUser))).andExpect(jsonPath("$.total").value(0));
    }

    @Test
    void timelineDoesNotExposeEvaluationScoresCommentsOrReopenReasons() throws Exception {
        ensureCriteria();
        var submitted = responseJson(writeEvaluation(companyUser, "COMPANY", evalInput(evaluation(companyUser, "COMPANY"), true), true).andExpect(status().isOk()));
        var body = json.createObjectNode().put("version", submitted.get("version").asLong()).put("reason", "Thông tin nội bộ cần bảo mật");
        mvc.perform(post("/api/v1/placements/{id}/evaluations/COMPANY/reopen", placement.getId()).with(user(coordinator)).with(csrf())
                .contentType("application/json").content(json.writeValueAsBytes(body))).andExpect(status().isOk());
        String url = "/api/v1/placements/" + placement.getId() + "/trace";
        for (var viewer : new SimsUserDetails[] { student, companyUser, lecturer, coordinator }) {
            String payload = mvc.perform(get(url).with(user(viewer))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
            assertThat(payload).doesNotContain("Thông tin nội bộ cần bảo mật", "Nhận xét chung", "8.5", "reopenReason", "comment");
            if (viewer == coordinator) assertThat(payload).contains("EVALUATION_REOPENED");
            else assertThat(payload).doesNotContain("EVALUATION_REOPENED");
        }
    }

}
