package com.sims.seed;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Clock;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;

import com.sims.TestcontainersConfiguration;
import com.sims.evaluation.EvaluationCriterionRepository;
import com.sims.evaluation.EvaluationType;
import com.sims.term.TermRepository;
import com.sims.user.AppUserRepository;

/**
 * M03 evidence: FR-70 (repeatable seed), FR-78 (one Open and one Closed term), FR-34 (template data, A9),
 * Appendix A criteria (OI-4 proposal). The seed profile runs once at start-up; the test then runs it again.
 */
@SpringBootTest(properties = "SIMS_SEED_PASSWORD=Thu-nghiem-seed-2026") // gitleaks:allow (test-only seed password)
@ActiveProfiles("seed")
@Import({TestcontainersConfiguration.class, SeedRunnerTest.FixedClock.class})
class SeedRunnerTest {

    static final LocalDate ANCHOR = LocalDate.of(2026, 11, 5);

    @TestConfiguration
    static class FixedClock {
        @Bean
        @Primary
        Clock fixedClock() {
            ZoneId zone = ZoneId.of("Asia/Ho_Chi_Minh");
            return Clock.fixed(ANCHOR.atStartOfDay(zone).plusHours(9).toInstant(), zone);
        }
    }

    @Autowired SeedRunner seed;
    @Autowired JdbcTemplate jdbc;
    @Autowired AppUserRepository users;
    @Autowired TermRepository terms;
    @Autowired EvaluationCriterionRepository criteria;
    @Autowired PasswordEncoder encoder;

    private Map<String, Object> snapshot() {
        return Map.of(
                "users", jdbc.queryForList("select email, full_name, role, status, company_id is not null as has_company from app_user order by email"),
                "terms", jdbc.queryForList("select name, start_date, end_date, application_open_date, application_close_date, status from term order by name"),
                "companies", jdbc.queryForList("select name, address, contact_person from company order by name"),
                "template", jdbc.queryForList("select title, due_offset_days, sort_order from milestone_template_item order by sort_order"),
                "criteria", jdbc.queryForList("select type, code, label_vi, sort_order from evaluation_criterion order by type, sort_order"),
                "postings", jdbc.queryForList("select p.title, p.status, p.slots, p.application_deadline, t.name as term from posting p join term t on t.id = p.term_id order by p.title"),
                "profiles", jdbc.queryForList("select u.email, p.student_code, p.class_name, p.major from student_profile p join app_user u on u.id = p.user_id order by u.email"));
    }

    @Tag("FR-70")
    @Test
    void runningTheSeedTwiceGivesTheSameData() {
        Map<String, Object> first = snapshot();
        seed.run();
        assertThat(snapshot()).isEqualTo(first);
    }

    @Tag("FR-70")
    @Test
    void createsEveryRoleWithHashedPasswordsAndCompanyLinks() {
        assertThat(jdbc.queryForList("select role || ':' || status || ':' || count(*) from app_user group by role, status order by 1", String.class))
                .containsExactly("COMPANY:ACTIVE:4", "COORDINATOR:ACTIVE:1", "LECTURER:ACTIVE:3", "STUDENT:ACTIVE:13", "STUDENT:INACTIVE:1");
        assertThat(jdbc.queryForObject("select count(*) from app_user where role = 'COMPANY' and company_id is null", Long.class)).isZero();
        assertThat(jdbc.queryForObject("select count(distinct company_id) from app_user where role = 'COMPANY'", Long.class)).isEqualTo(3);
        var coordinator = users.findByEmailIgnoreCase("dpv.pham.thuha@sims.example.edu").orElseThrow();
        assertThat(encoder.matches("Thu-nghiem-seed-2026", coordinator.getPasswordHash())).isTrue();
        assertThat(coordinator.getPasswordHash()).startsWith("$2a$12$");
    }

    @Tag("FR-05")
    @Test
    void everyStudentHasAProfileAndNoOtherRoleDoes() {
        assertThat(jdbc.queryForObject("select count(*) from app_user u left join student_profile p on p.user_id = u.id where u.role = 'STUDENT' and p.user_id is null", Long.class)).isZero();
        assertThat(jdbc.queryForObject("select count(*) from student_profile p join app_user u on u.id = p.user_id where u.role <> 'STUDENT'", Long.class)).isZero();
    }

    @Tag("FR-09")
    @Test
    void seedsPostingsInEveryReviewStatusThroughTheRealService() {
        assertThat(jdbc.queryForList("select status || ':' || count(*) from posting group by status order by 1", String.class))
                .containsExactly("PENDING:2", "PUBLISHED:4", "REJECTED:1");
        assertThat(jdbc.queryForObject("select count(*) from posting p join term t on t.id = p.term_id where t.status = 'CLOSED'", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from posting p join term t on t.id = p.term_id where t.status = 'OPEN' and p.status = 'PUBLISHED' and p.application_deadline < ?", Long.class, ANCHOR)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from audit_log where action in ('POSTING_PUBLISHED', 'POSTING_REJECTED')", Long.class)).isGreaterThanOrEqualTo(5);
    }

    @Tag("FR-78")
    @Test
    void createsOneOpenTermUnderWayAndOneReadableClosedTerm() {
        var all = terms.findAllByOrderByStartDateDesc();
        assertThat(all).hasSize(2);
        var open = all.get(0);
        var closed = all.get(1);
        assertThat(open.getName()).isEqualTo("HK1 2026–2027");
        assertThat(open.isOpen()).isTrue();
        assertThat(open.getStartDate()).isBefore(ANCHOR);
        assertThat(open.getEndDate()).isAfter(ANCHOR);
        assertThat(open.getApplicationCloseDate()).isAfterOrEqualTo(ANCHOR); // still taking applications
        assertThat(closed.getName()).isEqualTo("HK2 2025–2026");
        assertThat(closed.isOpen()).isFalse();
        assertThat(closed.getEndDate()).isBefore(open.getStartDate());
    }

    @Tag("FR-34")
    @Test
    void loadsTheMilestoneTemplateAndTheProposedCriteria() {
        List<Integer> offsets = jdbc.queryForList("select due_offset_days from milestone_template_item order by sort_order", Integer.class);
        assertThat(offsets).containsExactly(7, 42, 70, 77, 84);
        assertThat(criteria.findByTypeAndActiveTrueOrderBySortOrderAsc(EvaluationType.COMPANY)).hasSize(5);
        assertThat(criteria.findByTypeAndActiveTrueOrderBySortOrderAsc(EvaluationType.LECTURER)).hasSize(4);
    }

    @Tag("FR-70")
    @Test
    void theDatabaseRefusesACompanyUserWithoutACompany() {
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.update(
                "insert into app_user (email, password_hash, full_name, role) values ('dn.lac@sims.example.edu', '$2a$12$x', 'Lạc', 'COMPANY')"))
                .hasMessageContaining("ck_app_user_company");
        org.assertj.core.api.Assertions.assertThatThrownBy(() -> jdbc.update(
                "insert into app_user (email, password_hash, full_name, role, company_id) values ('sv.lac@sims.example.edu', '$2a$12$x', 'Lạc', 'STUDENT', (select min(id) from company))"))
                .hasMessageContaining("ck_app_user_company");
    }
}
