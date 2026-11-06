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
    private final String seedPassword;

    public SeedRunner(Flyway flyway, TransactionTemplate tx, Clock clock, PasswordEncoder encoder,
            AppUserRepository users, CompanyRepository companies, TermRepository terms,
            MilestoneTemplateItemRepository template, EvaluationCriterionRepository criteria,
            StudentProfileRepository profiles, PostingService postingService, ApplicationService applicationService, PlacementService placementService,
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

        Map<String, Long> postingIds = loadPostings(anchor);
        loadApplications(postingIds);

        SeedData.terms(anchor).stream().filter(t -> t.status() == com.sims.term.TermStatus.CLOSED)
                .forEach(t -> terms.findAll().stream().filter(term -> term.getName().equals(t.name()))
                        .forEach(term -> { term.close(); terms.save(term); }));

        Map<Object, AtomicInteger> perType = new HashMap<>();
        SeedData.CRITERIA.forEach(c -> criteria.save(new EvaluationCriterion(c.type(), c.code(), c.label(),
                perType.computeIfAbsent(c.type(), k -> new AtomicInteger()).incrementAndGet())));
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

    private SimsUserDetails principal(String email) {
        return new SimsUserDetails(users.findByEmailIgnoreCase(email).orElseThrow());
    }
}
