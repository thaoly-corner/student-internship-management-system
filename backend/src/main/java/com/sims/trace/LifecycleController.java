package com.sims.trace;
import java.util.List;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import com.sims.security.SimsUserDetails;

@RestController
@RequestMapping("/api/v1/placements")
public class LifecycleController {
    private final LifecycleService service;
    public LifecycleController(LifecycleService service) { this.service=service; }
    @GetMapping("/mine/results") List<LifecycleService.StudentPlacement> studentPlacements(@AuthenticationPrincipal SimsUserDetails user) { return service.studentPlacements(user); }
    @GetMapping("/{id}/trace") List<LifecycleService.Event> trace(@AuthenticationPrincipal SimsUserDetails user,@PathVariable Long id) { return service.trace(user,id); }
    @GetMapping("/{id}/trace/steps") LifecycleService.Steps steps(@AuthenticationPrincipal SimsUserDetails user,@PathVariable Long id) { return service.steps(user,id); }
    @GetMapping("/{id}/result")LifecycleService.Result result(@AuthenticationPrincipal SimsUserDetails user,@PathVariable Long id) { return service.result(user,id); }
    @GetMapping("/{id}/result/evaluations") java.util.List<LifecycleService.EvaluationResult> evaluations(@AuthenticationPrincipal SimsUserDetails user,@PathVariable Long id) { return service.evaluations(user,id); }
}
