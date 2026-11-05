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

import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.evaluation.EvaluationCriterion;
import com.sims.evaluation.EvaluationCriterionRepository;
import com.sims.milestone.MilestoneTemplateItem;
import com.sims.milestone.MilestoneTemplateItemRepository;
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
    private final String seedPassword;

    public SeedRunner(Flyway flyway, TransactionTemplate tx, Clock clock, PasswordEncoder encoder,
            AppUserRepository users, CompanyRepository companies, TermRepository terms,
            MilestoneTemplateItemRepository template, EvaluationCriterionRepository criteria,
            StudentProfileRepository profiles, @Value("${SIMS_SEED_PASSWORD:}") String seedPassword) {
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
        LOG.info("Seed complete (anchor {}): {} terms, {} companies, {} accounts, {} student profiles, {} template items, {} criteria",
                anchor, terms.count(), companies.count(), users.count(), profiles.count(), template.count(), criteria.count());
    }

    private void load(LocalDate anchor) {
        SeedData.terms(anchor).forEach(t -> terms.save(new Term(t.name(), t.start(), t.end(), t.applicationOpen(),
                t.applicationClose(), t.status())));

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

        Map<Object, AtomicInteger> perType = new HashMap<>();
        SeedData.CRITERIA.forEach(c -> criteria.save(new EvaluationCriterion(c.type(), c.code(), c.label(),
                perType.computeIfAbsent(c.type(), k -> new AtomicInteger()).incrementAndGet())));
    }
}
