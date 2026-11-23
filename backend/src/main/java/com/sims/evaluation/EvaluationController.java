package com.sims.evaluation;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;

@RestController
@RequestMapping(SecurityConfig.API + "/placements/{id}/evaluations/{type}")
public class EvaluationController {
    private final EvaluationService evaluations;
    public EvaluationController(EvaluationService evaluations) { this.evaluations = evaluations; }
    @GetMapping
    EvaluationService.View get(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @PathVariable EvaluationType type) {
        return evaluations.get(user, id, type);
    }
    @PutMapping
    EvaluationService.View save(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @PathVariable EvaluationType type,
            @RequestBody EvaluationService.Input input) { return evaluations.save(user, id, type, input, false); }
    @PostMapping("/submit")
    EvaluationService.View submit(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @PathVariable EvaluationType type,
            @RequestBody EvaluationService.Input input) { return evaluations.save(user, id, type, input, true); }
    @PostMapping("/reopen")
    EvaluationService.View reopen(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @PathVariable EvaluationType type,
            @RequestBody EvaluationService.ReopenInput input) { return evaluations.reopen(user, id, type, input); }
}
