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

    record TermResponse(Long id, String name, LocalDate startDate, LocalDate endDate, LocalDate applicationOpenDate,
            LocalDate applicationCloseDate, TermStatus status) {

        static TermResponse from(Term term) {
            return new TermResponse(term.getId(), term.getName(), term.getStartDate(), term.getEndDate(),
                    term.getApplicationOpenDate(), term.getApplicationCloseDate(), term.getStatus());
        }
    }
}
