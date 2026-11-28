package com.sims.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.builder.SpringApplicationBuilder;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

import com.sims.SimsApplication;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/**
 * NFR-03 / FR-67: records survive a full application restart. The app is started, writes a record, is shut
 * down completely, then started again against the same database and reads the record back.
 */
class PersistenceAcrossRestartTest {

    static final PostgreSQLContainer<?> DB = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));

    @BeforeAll
    static void start() {
        DB.start();
    }

    @AfterAll
    static void stop() {
        DB.stop();
    }

    private static ConfigurableApplicationContext boot(String... extra) {
        // Command-line arguments outrank application.properties (${DB_URL}), unlike builder defaults.
        var args = new java.util.ArrayList<>(java.util.List.of(
                "--spring.datasource.url=" + DB.getJdbcUrl(),
                "--spring.datasource.username=" + DB.getUsername(),
                "--spring.datasource.password=" + DB.getPassword(),
                "--spring.main.web-application-type=none",
                "--sims.storage.root=target/test-files/restart"));
        args.addAll(java.util.List.of(extra));
        return new SpringApplicationBuilder(SimsApplication.class).run(args.toArray(String[]::new));
    }

    /** Row counts and the key states of every business table, read through a fresh application context. */
    private static java.util.Map<String, Object> snapshot(ConfigurableApplicationContext context) {
        var jdbc = context.getBean(org.springframework.jdbc.core.JdbcTemplate.class);
        var result = new java.util.TreeMap<String, Object>();
        for (String table : java.util.List.of("term", "company", "app_user", "student_profile", "posting", "application", "placement",
                "milestone", "progress_update", "lecturer_comment", "stored_file", "document", "final_report", "evaluation",
                "evaluation_score", "evaluation_submission_criterion", "cancellation_request", "audit_log"))
            result.put(table, jdbc.queryForObject("select count(*) from " + table, Long.class));
        result.put("placement states", jdbc.queryForList("select code || ':' || status || ':' || period_override from placement order by code", String.class));
        result.put("evaluation states", jdbc.queryForList("select placement_id || ':' || type || ':' || status from evaluation order by 1", String.class));
        result.put("final reports", jdbc.queryForList("select placement_id || ':v' || version from final_report order by 1", String.class));
        return result;
    }

    /**
     * Every kind of record (I1–I4: terms, postings, applications, placements, milestones, progress updates and
     * comments, files, final reports, evaluations with their criteria snapshot, audit rows) survives a restart.
     * The first run loads the seed through the real services; the second run only reads.
     */
    @Tag("NFR-03")
    @Tag("FR-67")
    @Test
    void theWholeSeedSurvivesARestart() {
        java.util.Map<String, Object> before;
        try (ConfigurableApplicationContext first = boot("--spring.profiles.active=seed", "--SIMS_SEED_PASSWORD=Thu-nghiem-seed-2026",
                "--spring.flyway.clean-disabled=false")) {
            before = snapshot(first);
        }
        assertThat((Long) before.get("final_report")).isPositive();
        assertThat((Long) before.get("evaluation_submission_criterion")).isPositive();
        assertThat((Long) before.get("progress_update")).isPositive();
        try (ConfigurableApplicationContext second = boot()) {
            assertThat(snapshot(second)).isEqualTo(before);
        }
    }

    /** PA-22b: a start date that passed while the application was off is picked up at the next start, not at 00:05. */
    @Tag("FR-60")
    @Test
    void aStartDatePassedWhileTheApplicationWasOffIsPickedUpAtStartup() {
        String status = "select status from placement where id = ?";
        Long id;
        try (ConfigurableApplicationContext first = boot("--spring.profiles.active=seed", "--SIMS_SEED_PASSWORD=Thu-nghiem-seed-2026",
                "--spring.flyway.clean-disabled=false")) {
            var jdbc = first.getBean(org.springframework.jdbc.core.JdbcTemplate.class);
            id = jdbc.queryForObject("select min(id) from placement where status = 'APPROVED' and start_date > current_date", Long.class);
            jdbc.update("update placement set start_date = current_date - 2 where id = ?", id);
            assertThat(jdbc.queryForObject(status, String.class, id)).isEqualTo("APPROVED");
        }
        try (ConfigurableApplicationContext second = boot()) {
            var jdbc = second.getBean(org.springframework.jdbc.core.JdbcTemplate.class);
            assertThat(jdbc.queryForObject(status, String.class, id)).isEqualTo("IN_PROGRESS");
        }
    }

    @Tag("NFR-03")
    @Tag("FR-67")
    @Test
    void aRecordWrittenBeforeARestartIsStillThereAfterIt() {
        try (ConfigurableApplicationContext first = boot()) {
            PasswordEncoder encoder = first.getBean(PasswordEncoder.class);
            first.getBean(AppUserRepository.class).save(new AppUser("ben-vung@sims.example.edu",
                    encoder.encode("Thu-nghiem-2026"), "Người Dùng Bền Vững", Role.LECTURER, UserStatus.ACTIVE));
        }

        try (ConfigurableApplicationContext second = boot()) {
            var found = second.getBean(AppUserRepository.class).findByEmailIgnoreCase("ben-vung@sims.example.edu");
            assertThat(found).isPresent();
            assertThat(found.get().getFullName()).isEqualTo("Người Dùng Bền Vững");
            assertThat(found.get().getRole()).isEqualTo(Role.LECTURER);
        }
    }
}
