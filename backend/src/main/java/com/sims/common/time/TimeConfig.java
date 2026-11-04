package com.sims.common.time;

import java.time.Clock;
import java.time.ZoneId;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Every "today" comparison goes through this clock so tests can fix the date (ARCHITECTURE.md 3.2). */
@Configuration
public class TimeConfig {

    @Bean
    Clock clock(@Value("${sims.time-zone}") String zone) {
        return Clock.system(ZoneId.of(zone));
    }
}
