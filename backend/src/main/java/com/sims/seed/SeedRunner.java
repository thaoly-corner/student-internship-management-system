package com.sims.seed;

import java.time.Clock;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import org.flywaydb.core.Flyway;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

import com.sims.application.ApplicationService;
import com.sims.evaluation.EvaluationService;
import com.sims.evaluation.EvaluationType;
import com.sims.finalreport.FinalReportService;
import com.sims.milestone.MilestoneService;
import com.sims.progress.ProgressService;
import com.sims.progress.ReportingWeeks;
import org.springframework.jdbc.core.JdbcTemplate;
import com.sims.placement.PlacementService;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.evaluation.EvaluationCriterion;
import com.sims.evaluation.EvaluationCriterionRepository;
import com.sims.milestone.MilestoneTemplateItem;
import com.sims.milestone.MilestoneTemplateItemRepository;
import com.sims.posting.Posting;
import com.sims.posting.PostingService;
import com.sims.posting.PostingService.PostingInput;
import com.sims.security.SimsUserDetails;
import com.sims.student.StudentProfile;
import com.sims.student.StudentProfileRepository;
import com.sims.term.Term;
import com.sims.term.TermRepository;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;

/**
 * Repeatable demo data (FR-70): resets the schema, then loads SeedData in one transaction. Running it twice gives
 * the same records (SeedRunnerTest). The plain password comes from SIMS_SEED_PASSWORD (NFR-09).
 * Run: ./mvnw spring-boot:run -Dspring-boot.run.profiles=seed
 */
@Component
@Profile("seed")
public class SeedRunner implements CommandLineRunner {

    private static final Logger LOG = LoggerFactory.getLogger(SeedRunner.class);

    private final Flyway flyway;
    private final TransactionTemplate tx;
    private final Clock clock;
    private final PasswordEncoder encoder;
    private final AppUserRepository users;
    private final CompanyRepository companies;
    private final TermRepository terms;
    private final MilestoneTemplateItemRepository template;
    private final EvaluationCriterionRepository criteria;
    private final StudentProfileRepository profiles;
    private final PostingService postingService;
    private final ApplicationService applicationService;
    private final PlacementService placementService;
    private final ProgressService progressService;
    private final MilestoneService milestoneService;
    private final FinalReportService finalReportService;
    private final EvaluationService evaluationService;
    private final JdbcTemplate jdbc;
    @jakarta.persistence.PersistenceContext
    private jakarta.persistence.EntityManager entityManager;
    private final String seedPassword;

    public SeedRunner(Flyway flyway, TransactionTemplate tx, Clock clock, PasswordEncoder encoder,
            AppUserRepository users, CompanyRepository companies, TermRepository terms,
            MilestoneTemplateItemRepository template, EvaluationCriterionRepository criteria,
            StudentProfileRepository profiles, PostingService postingService, ApplicationService applicationService, PlacementService placementService,
            ProgressService progressService, MilestoneService milestoneService, FinalReportService finalReportService,
            EvaluationService evaluationService, JdbcTemplate jdbc,
            @Value("${SIMS_SEED_PASSWORD:}") String seedPassword) {
        this.flyway = flyway;
        this.tx = tx;
        this.clock = clock;
        this.encoder = encoder;
        this.users = users;
        this.companies = companies;
        this.terms = terms;
        this.template = template;
        this.criteria = criteria;
        this.profiles = profiles;
        this.postingService = postingService;
        this.applicationService = applicationService;
        this.placementService = placementService;
        this.progressService = progressService;
        this.milestoneService = milestoneService;
        this.finalReportService = finalReportService;
        this.evaluationService = evaluationService;
        this.jdbc = jdbc;
        this.seedPassword = seedPassword;
    }

    @Override
    public void run(String... args) {
        if (seedPassword == null || seedPassword.length() < 8) {
            throw new IllegalStateException("Set SIMS_SEED_PASSWORD (at least 8 characters) before seeding.");
        }
        flyway.clean();
        flyway.migrate();
        LocalDate anchor = LocalDate.now(clock);
        tx.executeWithoutResult(status -> load(anchor));
        LOG.info("Seed complete (anchor {}): {} terms, {} companies, {} accounts, {} student profiles, {} template items, "
                + "{} criteria, {} applications", anchor, terms.count(), companies.count(), users.count(), profiles.count(),
                template.count(), criteria.count(), SeedData.APPLICATIONS.size());
    }

    private void load(LocalDate anchor) {
        // Every term starts Open so its history (postings, later applications) can be created through the real
        // services; terms marked Closed in SeedData are closed at the end of the load.
        SeedData.terms(anchor).forEach(t -> terms.save(new Term(t.name(), t.start(), t.end(), t.applicationOpen(),
                t.applicationClose(), com.sims.term.TermStatus.OPEN)));

        Map<String, Long> companyIds = new HashMap<>();
        SeedData.COMPANIES.forEach(c -> companyIds.put(c.key(),
                companies.save(new Company(c.name(), c.address(), c.contactPerson())).getId()));

        String hash = encoder.encode(seedPassword);
        SeedData.ACCOUNTS.forEach(a -> users.save(new AppUser(a.email(), hash, a.fullName(), a.role(), a.status(),
                a.companyKey() == null ? null : companyIds.get(a.companyKey()))));

        SeedData.PROFILES.forEach(p -> profiles.save(new StudentProfile(
                users.findByEmailIgnoreCase(p.email()).orElseThrow().getId(), p.studentCode(), p.className(), p.major(),
                p.phone(), p.skills())));

        AtomicInteger order = new AtomicInteger();
        SeedData.TEMPLATE.forEach(i -> template.save(
                new MilestoneTemplateItem(i.title(), i.description(), i.dueOffsetDays(), order.incrementAndGet())));

        // Criteria come before the placements: the I4 demo evaluations are scored against them.
        Map<Object, AtomicInteger> perType = new HashMap<>();
        SeedData.CRITERIA.forEach(c -> criteria.save(new EvaluationCriterion(c.type(), c.code(), c.label(),
                perType.computeIfAbsent(c.type(), k -> new AtomicInteger()).incrementAndGet())));

        Map<String, Long> postingIds = loadPostings(anchor);
        loadApplications(postingIds);
        simulateRunningPlacement(anchor, postingIds.get(SeedData.RUNNING_POSTING));
        simulateFinishedPlacements(postingIds.get(SeedData.FINISHED_POSTING));

        SeedData.terms(anchor).stream().filter(t -> t.status() == com.sims.term.TermStatus.CLOSED)
                .forEach(t -> terms.findAll().stream().filter(term -> term.getName().equals(t.name()))
                        .forEach(term -> { term.close(); terms.save(term); }));
    }

    /** Postings go through PostingService, so they obey FR-09 to FR-12 and leave real audit rows. */
    private Map<String, Long> loadPostings(LocalDate anchor) {
        Map<String, Long> ids = new HashMap<>();
        SimsUserDetails coordinator = principal("dpv.pham.thuha@sims.example.edu");
        var byStart = terms.findAllByOrderByStartDateDesc(); // [current term, earlier term]
        Long openTermId = byStart.get(0).getId();
        Long closedTermId = byStart.get(1).getId();
        for (SeedData.SeedPosting p : SeedData.POSTINGS) {
            SimsUserDetails author = principal(SeedData.ACCOUNTS.stream()
                    .filter(a -> p.companyKey().equals(a.companyKey())).findFirst().orElseThrow().email());
            Long termId = p.openTerm() ? openTermId : closedTermId;
            Posting created = postingService.create(author, new PostingInput(termId, new Posting.PostingContent(
                    p.title(), p.description(), p.requirements(), p.slots(), p.location(), p.workMode(),
                    anchor.plusDays(p.deadlineOffset()), anchor.plusDays(p.startOffset()), anchor.plusDays(p.endOffset()))));
            ids.put(p.title(), created.getId());
            switch (p.decision()) {
                case PUBLISHED -> postingService.publish(coordinator, created.getId(), null);
                case REJECTED -> postingService.reject(coordinator, created.getId(), p.rejectionReason(), null);
                case PENDING -> { }
            }
            if (!p.openTerm() && p.decision() == SeedData.SeedDecision.PUBLISHED)
                postingService.close(author, created.getId(), created.getVersion());
        }
        return ids;
    }

    /** Applications and their decisions go through ApplicationService: FR-18 to FR-30 apply, audit rows are real. */
    private void loadApplications(Map<String, Long> postingIds) {
        SimsUserDetails coordinator = principal("dpv.pham.thuha@sims.example.edu");
        for (SeedData.SeedApplication a : SeedData.APPLICATIONS) {
            SimsUserDetails student = principal(a.studentEmail());
            Long applicationId = applicationService.apply(student, postingIds.get(a.postingTitle())).getId();
            switch (a.outcome()) {
                case APPROVED -> {
                    var decided = applicationService.approve(coordinator, applicationId,
                        a.lecturerEmail() == null ? null : users.findByEmailIgnoreCase(a.lecturerEmail()).orElseThrow().getId(),
                        a.note(), null);
                    if (a.cancelPlacement()) placementService.cancel(coordinator, decided.placement().getId(),
                            "Sinh viên thay đổi kế hoạch thực tập (dữ liệu mẫu).", decided.placement().getVersion());
                }
                case REJECTED -> applicationService.reject(coordinator, applicationId, a.note(), null);
                case WITHDRAWN -> applicationService.withdraw(student, applicationId, null);
                case PENDING -> { }
            }
        }
    }

    /**
     * M13 demo history (ARCHITECTURE.md §3.7 "In progress with a Lecturer, with weekly updates and comments").
     * Applications can only be made before the deadline, so the posting is created and approved normally and then
     * moved back in time as a whole (posting, placement and copied milestones together, so PA-15 and FR-35 still
     * hold). The placement gets the In progress status that PA-15 gives on its start date (the scheduler is M17),
     * the posting is closed, and the reports, comments and a completed milestone go through the real services.
     */
    private void simulateRunningPlacement(LocalDate anchor, Long postingId) {
        backdate(postingId, SeedData.RUNNING_SHIFT_DAYS, "dn.ly.ngochan@sims.example.edu");
        Long placementId = jdbc.queryForObject("select id from placement where posting_id = ?", Long.class, postingId);

        SimsUserDetails student = principal(SeedData.RUNNING_STUDENT);
        SimsUserDetails lecturer = principal(SeedData.RUNNING_LECTURER);
        LocalDate start = anchor.minusDays(30);
        LocalDate week1 = ReportingWeeks.mondayOf(start);
        String[][] reports = {
            {"Cài đặt môi trường, đọc tài liệu kiến trúc cơ sở dữ liệu và quy trình sao lưu.", "Chưa có quyền truy cập máy chủ thử nghiệm.", "Viết kịch bản kiểm tra dung lượng bảng."},
            {"Viết truy vấn thống kê dung lượng bảng; đề xuất chỉ mục cho hai báo cáo chậm.", "Không có.", "Thử khôi phục từ bản sao lưu trên máy chủ thử nghiệm."},
            {"Khôi phục thành công bản sao lưu ngày; ghi lại thời gian khôi phục.", "Bản sao lưu tuần quá lớn, khôi phục lâu.", "Tìm hiểu sao lưu tăng dần."},
        };
        for (int i = 0; i < reports.length; i++) {
            var update = progressService.create(student, placementId, week1.plusWeeks(i), reports[i][0], reports[i][1], reports[i][2], java.util.List.of());
            if (i < 2) progressService.comment(lecturer, update.id(), i == 0
                    ? "Em liên hệ anh phụ trách hạ tầng để xin quyền truy cập sớm."
                    : "Đề xuất chỉ mục hợp lý; em đo lại thời gian truy vấn trước và sau khi thêm.");
        }
        var first = milestoneService.list(student, placementId).items().get(0);
        milestoneService.complete(student, first.id(), first.version(), "Kế hoạch đã được người hướng dẫn tại doanh nghiệp duyệt.", null, null);
    }

    /**
     * Moves a posting, its placements and their copied milestones back in time together (so PA-15 and FR-35 still
     * hold), gives the placements the In progress status PA-15 gives on their start date, and closes the posting.
     */
    private void backdate(Long postingId, int shift, String companyUserEmail) {
        entityManager.flush();
        jdbc.update("update posting set application_deadline = application_deadline - ?, start_date = start_date - ?, end_date = end_date - ? where id = ?",
                shift, shift, shift, postingId);
        jdbc.update("update placement set start_date = start_date - ?, planned_end_date = planned_end_date - ?, status = 'IN_PROGRESS' where posting_id = ?",
                shift, shift, postingId);
        jdbc.update("update milestone set due_date = due_date - ? where placement_id in (select id from placement where posting_id = ?)",
                shift, postingId);
        entityManager.clear(); // the managed posting/placements/milestones still hold the pre-shift dates
        postingService.close(principal(companyUserEmail), postingId,
                jdbc.queryForObject("select version from posting where id = ?", Long.class, postingId));
    }

    /**
     * I4 demo (SeedData.FINISHED_POSTING): the period of both placements has ended by date (FR-58). Final reports
     * and evaluations go through the real services, so the completion engine (FR-60) decides the status: the first
     * becomes Completed, the others stay In progress because their Lecturer evaluation is still a Draft.
     */
    private void simulateFinishedPlacements(Long postingId) {
        backdate(postingId, SeedData.FINISHED_SHIFT_DAYS, SeedData.FINISHED_COMPANY_USER);
        SimsUserDetails company = principal(SeedData.FINISHED_COMPANY_USER);
        SimsUserDetails lecturer = principal(SeedData.FINISHED_LECTURER);

        SimsUserDetails done = principal(SeedData.COMPLETED_STUDENT);
        Long doneId = placementOf(done, postingId);
        finalReportService.submit(done, doneId, "bao-cao-cuoi-ky-2212349.pdf", samplePdf("2212349"));
        evaluate(company, doneId, EvaluationType.COMPANY, SeedData.COMPLETED_COMPANY_SCORES, SeedData.COMPLETED_COMPANY_COMMENTS, true);
        evaluate(lecturer, doneId, EvaluationType.LECTURER, SeedData.COMPLETED_LECTURER_SCORES, SeedData.COMPLETED_LECTURER_COMMENTS, true);

        for (String email : SeedData.ATTENTION_STUDENTS) {
            SimsUserDetails waiting = principal(email);
            Long waitingId = placementOf(waiting, postingId);
            String code = email.substring(3, email.indexOf('@'));
            finalReportService.submit(waiting, waitingId, "bao-cao-cuoi-ky-" + code + ".pdf", samplePdf(code));
            evaluate(company, waitingId, EvaluationType.COMPANY, SeedData.ATTENTION_COMPANY_SCORES, null, true);
            evaluate(lecturer, waitingId, EvaluationType.LECTURER, SeedData.ATTENTION_LECTURER_DRAFT, null, false);
        }
    }

    private Long placementOf(SimsUserDetails student, Long postingId) {
        return jdbc.queryForObject("select id from placement where posting_id = ? and student_id = ?", Long.class,
                postingId, student.id());
    }

    private void evaluate(SimsUserDetails who, Long placementId, EvaluationType type, java.util.List<SeedData.SeedScore> values,
            String comments, boolean submit) {
        Map<String, Long> ids = new HashMap<>();
        criteria.findByTypeAndActiveTrueOrderBySortOrderAsc(type).forEach(c -> ids.put(c.getCode(), c.getId()));
        var scores = values.stream().map(v -> new EvaluationService.ScoreInput(ids.get(v.code()),
                new java.math.BigDecimal(v.score()), v.comment())).toList();
        evaluationService.save(who, placementId, type, new EvaluationService.Input(null, null, comments, scores), submit);
    }

    /** A minimal PDF (FR-44 checks the %PDF- signature) with placeholder content. */
    private static byte[] samplePdf(String studentCode) {
        return ("%PDF-1.4\n% Bao cao cuoi ky mau - sinh vien " + studentCode + "\n%%EOF\n")
                .getBytes(java.nio.charset.StandardCharsets.US_ASCII);
    }

    private SimsUserDetails principal(String email) {
        return new SimsUserDetails(users.findByEmailIgnoreCase(email).orElseThrow());
    }
}
