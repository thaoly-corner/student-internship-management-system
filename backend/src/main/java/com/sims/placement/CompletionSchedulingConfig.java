package com.sims.placement;

import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.EnableScheduling;

/** The seed command must terminate after loading its temporary or demo database. */
@Configuration
@EnableScheduling
@Profile("!seed")
class CompletionSchedulingConfig { }
