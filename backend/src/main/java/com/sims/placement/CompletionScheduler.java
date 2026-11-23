package com.sims.placement;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class CompletionScheduler {
    private static final Logger log = LoggerFactory.getLogger(CompletionScheduler.class);
    private final PlacementRepository placements;
    private final CompletionService completion;
    public CompletionScheduler(PlacementRepository placements, CompletionService completion) {
        this.placements = placements; this.completion = completion;
    }
    @Scheduled(cron = "0 5 0 * * *", zone = "${sims.time-zone}")
    public void processDue() {
        for (Long id : placements.activeIds()) {
            try { completion.process(id); }
            catch (RuntimeException ex) { log.error("Cannot process placement {}", id, ex); }
        }
    }
}
