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
@SpringBootTest(properties = { "SIMS_SEED_PASSWORD=Thu-nghiem-seed-2026", "sims.storage.root=target/test-files/seed" }) // gitleaks:allow (test-only seed password)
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
                "profiles", jdbc.queryForList("select u.email, p.student_code, p.class_name, p.major from student_profile p join app_user u on u.id = p.user_id order by u.email"),
                "applications", jdbc.queryForList("select u.email, p.title, a.status, a.decision_note from application a join app_user u on u.id = a.student_id join posting p on p.id = a.posting_id order by u.email, p.title"),
                "placements", jdbc.queryForList("select u.email, pl.status, pl.lecturer_id is null as lecturer_needed, pl.start_date, pl.planned_end_date, (select count(*) from milestone m where m.placement_id = pl.id) as milestones from placement pl join app_user u on u.id = pl.student_id order by u.email"));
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
                .containsExactly("COMPANY:ACTIVE:4", "COORDINATOR:ACTIVE:1", "LECTURER:ACTIVE:3", "STUDENT:ACTIVE:14", "STUDENT:INACTIVE:1");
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
                .containsExactly("CLOSED:3", "PENDING:2", "PUBLISHED:3", "REJECTED:1"); // CLOSED: the earlier-term posting, the running placement's (M13) and the finished placements' (I4)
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

    @Tag("FR-70")
    @Test
    void seedsApplicationsInEveryStatusWithTheBr2AndSlotsFullCases() {
        assertThat(jdbc.queryForList("select status || ':' || count(*) from application group by status order by 1", String.class))
                .containsExactly("APPROVED:8", "PENDING:4", "REJECTED:1", "WITHDRAWN:1");
        // BR2 (FR-27): a Pending application of a student who already holds a valid placement in the same term.
        assertThat(jdbc.queryForObject("""
                select count(*) from application a join posting p on p.id = a.posting_id
                where a.status = 'PENDING' and exists (select 1 from placement pl where pl.student_id = a.student_id
                      and pl.term_id = p.term_id and pl.status <> 'CANCELLED')""", Long.class)).isEqualTo(2); // Bảo Ngọc and Quang Huy (I4)
        // Slots full (FR-28): a Pending application to a posting whose places are all taken.
        assertThat(jdbc.queryForObject("""
                select count(*) from application a join posting p on p.id = a.posting_id
                where a.status = 'PENDING' and p.slots <= (select count(*) from placement pl
                      where pl.posting_id = p.id and pl.status <> 'CANCELLED')""", Long.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from audit_log where action in ('APPLICATION_APPROVED', 'APPLICATION_REJECTED', 'APPLICATION_WITHDRAWN')", Long.class)).isEqualTo(10);
    }

    @Tag("FR-35")
    @Test
    void everySeededPlacementHasItsTemplateMilestonesAndOneStillNeedsALecturer() {
        assertThat(jdbc.queryForObject("select count(*) from placement", Long.class)).isEqualTo(8);
        assertThat(jdbc.queryForObject("select count(*) from placement where status = 'CANCELLED' and cancellation_reason is not null and cancelled_by is not null and cancelled_at is not null", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from placement where lecturer_id is null", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForList("select count(m.id) from placement pl left join milestone m on m.placement_id = pl.id group by pl.id", Long.class))
                .containsOnly(5L);
        assertThat(jdbc.queryForObject("""
                select count(*) from milestone m join placement pl on pl.id = m.placement_id
                join milestone_template_item t on t.id = m.template_item_id
                where m.due_date <> pl.start_date + t.due_offset_days""", Long.class)).isZero();
        assertThat(jdbc.queryForObject("""
                select count(*) from placement pl join posting p on p.id = pl.posting_id
                where pl.start_date <> p.start_date or pl.planned_end_date <> p.end_date or pl.term_id <> p.term_id""", Long.class)).isZero();
    }

    @Tag("M13")
    @Test
    void seedsOneRunningPlacementWithWeeklyReportsCommentsAndACompletedMilestone() {
        assertThat(jdbc.queryForObject("select count(*) from placement where status = 'IN_PROGRESS' and start_date < ? and planned_end_date > ?", Long.class, ANCHOR, ANCHOR)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from progress_update", Long.class)).isEqualTo(3);
        assertThat(jdbc.queryForObject("select count(*) from lecturer_comment", Long.class)).isEqualTo(2);
        assertThat(jdbc.queryForObject("select count(*) from milestone where status = 'COMPLETED'", Long.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("select count(*) from posting p join placement pl on pl.posting_id = p.id where pl.status = 'IN_PROGRESS' and p.status = 'CLOSED'", Long.class)).isEqualTo(3); // running + two Cần chú ý (I4)
    }

    @Autowired com.sims.placement.CompletionService completion;
    @Autowired com.sims.evaluation.EvaluationService evaluationService;

    /**
     * M19 · FR-69, NFR-10: every approval, rejection, override, reopening and submission carries its acting user and
     * time. The seed goes through the real services (submissions, approvals, rejections); this test adds a period
     * override, an end-date change and an evaluation reopening, then checks every row of those actions. It reseeds at
     * the end so the other tests see the plain seed whatever their order.
     */
    @Tag("FR-69")
    @Test
    void everyListedActionCarriesItsActorAndTime() {
        var coordinator = new com.sims.security.SimsUserDetails(users.findByEmailIgnoreCase("dpv.pham.thuha@sims.example.edu").orElseThrow());
        String placementOf = "select pl.%s from placement pl join app_user u on u.id = pl.student_id where u.email = ?";
        Long running = jdbc.queryForObject(placementOf.formatted("id"), Long.class, "sv.2212358@sims.example.edu");
        LocalDate end = jdbc.queryForObject(placementOf.formatted("planned_end_date"), LocalDate.class, "sv.2212358@sims.example.edu");
        completion.changeEndDate(coordinator, running, end.plusDays(7), "Gia hạn theo thỏa thuận",
                jdbc.queryForObject("select version from placement where id = ?", Long.class, running));
        completion.changeOverride(coordinator, running, com.sims.placement.PeriodOverride.NOT_ENDED, "Chờ xác nhận của doanh nghiệp",
                jdbc.queryForObject("select version from placement where id = ?", Long.class, running));
        Long waiting = jdbc.queryForObject(placementOf.formatted("id"), Long.class, "sv.2212352@sims.example.edu");
        long evaluationVersion = jdbc.queryForObject("select version from evaluation where placement_id = ? and type = 'COMPANY'", Long.class, waiting);
        evaluationService.reopen(coordinator, waiting, EvaluationType.COMPANY,
                new com.sims.evaluation.EvaluationService.ReopenInput(evaluationVersion, "Bổ sung nhận xét"));
        try {
            List<String> listed = List.of(
                    "POSTING_PUBLISHED", "APPLICATION_APPROVED",                                   // approvals
                    "POSTING_REJECTED", "APPLICATION_REJECTED",                                    // rejections
                    "PLACEMENT_PERIOD_OVERRIDE_CHANGED", "PLACEMENT_END_DATE_CHANGED",             // overrides
                    "EVALUATION_REOPENED",                                                         // reopenings
                    "POSTING_SUBMITTED", "APPLICATION_SUBMITTED", "PROGRESS_UPDATE_SUBMITTED",     // submissions
                    "FINAL_REPORT_SUBMITTED", "EVALUATION_SUBMITTED");
            for (String action : listed) {
                assertThat(jdbc.queryForObject("select count(*) from audit_log where action = ?", Long.class, action))
                        .as("%s is recorded", action).isPositive();
                assertThat(jdbc.queryForObject("select count(*) from audit_log where action = ? and (actor_id is null or at is null)", Long.class, action))
                        .as("%s rows without actor or time", action).isZero();
            }
            // Overrides and reopenings also keep the reason that FR-56 and FR-59 require (PA-14).
            assertThat(jdbc.queryForObject("""
                    select count(*) from audit_log where action in ('PLACEMENT_PERIOD_OVERRIDE_CHANGED', 'PLACEMENT_END_DATE_CHANGED',
                    'EVALUATION_REOPENED', 'POSTING_REJECTED') and (reason is null or btrim(reason) = '')""", Long.class)).isZero();
            // Only the date-driven transitions are recorded without a person, as the system (PA-22b).
            assertThat(jdbc.queryForList("select distinct action from audit_log where actor_id is null order by 1", String.class))
                    .isSubsetOf("PLACEMENT_COMPLETED", "PLACEMENT_STARTED");
        } finally {
            seed.run();
        }
    }

    @Tag("I4")
    @Test
    void seedsOneCompletedPlacementAndTwoEndedPlacementsWaitingForTheirLecturerEvaluation() {
        String done = "sv.2212349@sims.example.edu";
        String[] waiting = { "sv.2212352@sims.example.edu", "sv.2212355@sims.example.edu" };
        String byStudent = "select pl.%s from placement pl join app_user u on u.id = pl.student_id where u.email = ?";
        assertThat(jdbc.queryForObject(byStudent.formatted("status"), String.class, done)).isEqualTo("COMPLETED");
        for (String email : waiting)
            assertThat(jdbc.queryForObject(byStudent.formatted("status"), String.class, email)).isEqualTo("IN_PROGRESS");
        for (String email : new String[] { done, waiting[0], waiting[1] }) {
            assertThat(jdbc.queryForObject(byStudent.formatted("planned_end_date"), LocalDate.class, email)).isEqualTo(ANCHOR.minusDays(2));
            assertThat(jdbc.queryForObject(byStudent.formatted("period_override"), String.class, email)).isEqualTo("NONE"); // ended by date (FR-58)
        }
        String evaluations = "select e.type || ':' || e.status from evaluation e join placement pl on pl.id = e.placement_id join app_user u on u.id = pl.student_id where u.email = ? order by e.type";
        assertThat(jdbc.queryForList(evaluations, String.class, done)).containsExactly("COMPANY:SUBMITTED", "LECTURER:SUBMITTED");
        for (String email : waiting)
            assertThat(jdbc.queryForList(evaluations, String.class, email)).containsExactly("COMPANY:SUBMITTED", "LECTURER:DRAFT");
        assertThat(jdbc.queryForObject("select count(*) from final_report", Long.class)).isEqualTo(3);
        // The completion engine, not the seed, set Completed: its audit row is there (FR-60, FR-69).
        assertThat(jdbc.queryForObject("select count(*) from audit_log where action = 'PLACEMENT_COMPLETED'", Long.class)).isEqualTo(1);
        // Submitted evaluations carry the criteria snapshot that S-09 reads (FR-57).
        assertThat(jdbc.queryForObject("select count(*) from evaluation_submission_criterion", Long.class)).isEqualTo(5 + 4 + 5 + 5);
    }
}
