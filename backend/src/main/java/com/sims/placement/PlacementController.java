package com.sims.placement;

import java.util.List;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;
import com.sims.placement.PlacementQueryService.View;

/** M09: the same scoped read model feeds K-05, C-04, L-02 and the role-home panels. */
@RestController
@RequestMapping(SecurityConfig.API + "/placements")
public class PlacementController {
    private final PlacementQueryService query;
    private final PlacementService service;
    private final CompletionService completion;
    public PlacementController(PlacementQueryService query, PlacementService service, CompletionService completion) { this.query = query; this.service = service; this.completion = completion; }

    @GetMapping
    PageResponse list(@AuthenticationPrincipal SimsUserDetails user, @RequestParam(required = false) Long termId,
            @RequestParam(required = false) Long companyId, @RequestParam(required = false) Long lecturerId,
            @RequestParam(required = false) PlacementStatus status,
            @RequestParam(defaultValue = "false") boolean lecturerNeeded, @RequestParam(required = false) String q,
            @RequestParam(required = false) String className, @RequestParam(defaultValue = "false") boolean overdue,
            @RequestParam(defaultValue = "false") boolean openRequest, @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "false") boolean attention, @RequestParam(defaultValue = "false") boolean evaluationDue,
            @RequestParam(defaultValue = "0") int page, @RequestParam(defaultValue = "50") int size) {
        var result = query.list(user, new PlacementQueryService.Filter(termId, companyId, lecturerId, status, lecturerNeeded, q,
                className, overdue, openRequest, sort, attention, evaluationDue), page, size);
        return new PageResponse(result.getContent(), result.getNumber(), result.getSize(), result.getTotalElements());
    }
    @GetMapping("/companies")
    List<PlacementQueryService.Ref> companies(@AuthenticationPrincipal SimsUserDetails user) { return query.companyOptions(user); }
    @GetMapping("/classes")
    List<String> classes(@AuthenticationPrincipal SimsUserDetails user) { return query.lecturerClasses(user); }
    @PutMapping("/{id}/lecturer/change")
    View change(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @Valid @RequestBody AssignRequest body) {
        service.changeLecturer(user, id, body.lecturerId(), body.version());
        return query.detail(user, id);
    }
    @GetMapping("/{id}")
    View detail(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) { return query.detail(user, id); }
    @GetMapping("/{id}/audit")
    List<PlacementQueryService.History> history(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) { return query.history(user, id); }
    @PutMapping("/{id}/lecturer")
    View assign(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @Valid @RequestBody AssignRequest body) {
        service.assign(user, id, body.lecturerId(), body.version());
        return query.detail(user, id);
    }
    @PostMapping("/{id}/cancel")
    View cancel(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @Valid @RequestBody CancelRequest body) {
        service.cancel(user, id, body.reason(), body.version());
        return query.detail(user, id);
    }
    @GetMapping("/{id}/completion")
    CompletionService.Summary completion(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) { return completion.summary(user, id); }
    @PutMapping("/{id}/planned-end-date")
    CompletionService.Summary endDate(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @Valid @RequestBody EndDateRequest body) {
        return completion.changeEndDate(user, id, body.plannedEndDate(), body.reason(), body.version());
    }
    @PutMapping("/{id}/period-override")
    CompletionService.Summary override(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @Valid @RequestBody OverrideRequest body) {
        return completion.changeOverride(user, id, body.periodOverride(), body.reason(), body.version());
    }
    record EndDateRequest(@NotNull(message="REQUIRED") java.time.LocalDate plannedEndDate,
            @NotBlank(message="REQUIRED") @Size(max=2000, message="TOO_LONG") String reason, @NotNull(message="REQUIRED") Long version) { }
    record OverrideRequest(@NotNull(message="REQUIRED") PeriodOverride periodOverride,
            @NotBlank(message="REQUIRED") @Size(max=2000, message="TOO_LONG") String reason, @NotNull(message="REQUIRED") Long version) { }
    record PageResponse(List<View> items, int page, int size, long total) { }
    record AssignRequest(@NotNull(message="REQUIRED") Long lecturerId, @NotNull(message="REQUIRED") Long version) { }
    record CancelRequest(@NotBlank(message="REQUIRED") @Size(max=2000, message="TOO_LONG") String reason,
            @NotNull(message="REQUIRED") Long version) { }
}
