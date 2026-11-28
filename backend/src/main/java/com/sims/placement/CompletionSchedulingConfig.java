package com.sims.placement;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.ApplicationListener;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;

/** The seed command must terminate after loading its temporary or demo database. */
@Configuration
@EnableScheduling
@Profile("!seed")
class CompletionSchedulingConfig {
    /**
     * PA-22b: a period that starts or ends purely by date is picked up once a day. A machine that is off at 00:05 would
     * miss that run, so the same check also runs when the application has started.
     */
    @Bean
    ApplicationListener<ApplicationReadyEvent> completionCatchUp(CompletionScheduler scheduler) {
        return event -> scheduler.processDue();
    }
}
