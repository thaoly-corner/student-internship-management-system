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

    private static ConfigurableApplicationContext boot() {
        // Command-line arguments outrank application.properties (${DB_URL}), unlike builder defaults.
        return new SpringApplicationBuilder(SimsApplication.class).run(
                "--spring.datasource.url=" + DB.getJdbcUrl(),
                "--spring.datasource.username=" + DB.getUsername(),
                "--spring.datasource.password=" + DB.getPassword(),
                "--spring.main.web-application-type=none");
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
