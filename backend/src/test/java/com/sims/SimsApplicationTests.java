package com.sims;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;

/** The application starts and Flyway migrates a real PostgreSQL schema that JPA validates. */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
class SimsApplicationTests {

    @Test
    void contextLoads() {
    }
}
