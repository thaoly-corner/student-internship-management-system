package com.sims.term;

import java.time.LocalDate;
import java.util.List;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.sims.security.SecurityConfig;
import com.sims.security.SimsUserDetails;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** GET /api/v1/terms: role-scoped term list (FR-78). Creating and editing terms is K-08, module M10. */
@RestController
@RequestMapping(SecurityConfig.API + "/terms")
public class TermController {

    private final TermService service;

    public TermController(TermService service) {
        this.service = service;
    }

    @GetMapping
    List<TermResponse> list(@AuthenticationPrincipal SimsUserDetails user,
            @RequestParam(required = false) TermStatus status) {
        return service.visibleTo(user.role(), status).stream().map(TermResponse::from).toList();
    }

    @GetMapping("/{id}")
    TermResponse get(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id) { return TermResponse.from(service.get(user, id)); }
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    TermResponse create(@AuthenticationPrincipal SimsUserDetails user, @RequestBody TermRequest body) { return TermResponse.from(service.create(user, body.change())); }
    @PutMapping("/{id}")
    TermResponse update(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @RequestBody TermRequest body) {
        return TermResponse.from(service.update(user, id, body.change(), body.version()));
    }
    @PostMapping("/{id}/open")
    TermResponse open(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @Valid @RequestBody StatusRequest body) {
        return TermResponse.from(service.changeStatus(user, id, TermStatus.OPEN, body.version()));
    }
    @PostMapping("/{id}/close")
    TermResponse close(@AuthenticationPrincipal SimsUserDetails user, @PathVariable Long id, @Valid @RequestBody StatusRequest body) {
        return TermResponse.from(service.changeStatus(user, id, TermStatus.CLOSED, body.version()));
    }
    record StatusRequest(@NotNull(message="REQUIRED") Long version) { }
    record TermRequest(String name, LocalDate startDate, LocalDate endDate, LocalDate applicationOpenDate, LocalDate applicationCloseDate, Long version) {
        TermService.Change change() { return new TermService.Change(name, startDate, endDate, applicationOpenDate, applicationCloseDate); }
    }
    record TermResponse(Long id, String name, LocalDate startDate, LocalDate endDate, LocalDate applicationOpenDate,
            LocalDate applicationCloseDate, TermStatus status, long version) {

        static TermResponse from(Term term) {
            return new TermResponse(term.getId(), term.getName(), term.getStartDate(), term.getEndDate(),
                    term.getApplicationOpenDate(), term.getApplicationCloseDate(), term.getStatus(), term.getVersion());
        }
    }
}
