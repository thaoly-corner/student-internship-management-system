package com.sims.seed;

import org.springframework.boot.autoconfigure.flyway.FlywayMigrationStrategy;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;

/**
 * In the seed profile the start-up migration resets the schema first. Without this, a database holding data
 * from an older seed could fail a new migration's constraints before SeedRunner gets to reset it
 * (for example V3's rule that every Company user belongs to a company).
 */
@Configuration
@Profile("seed")
class SeedMigrationConfig {

    @Bean
    FlywayMigrationStrategy resetThenMigrate() {
        return flyway -> {
            flyway.clean();
            flyway.migrate();
        };
    }
}
