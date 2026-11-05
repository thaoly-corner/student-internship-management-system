package com.sims.term;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.user.Role;

/**
 * Reads terms in the caller's scope (SRS 5.2, "Terms"): Student and Company see Open terms only (FR-16, FR-80);
 * Lecturer and Coordinator see every term, including earlier Closed ones (FR-78, FR-79). The scope is applied
 * in the query, on the server, whatever the client asks for.
 */
@Service
public class TermService {

    private final TermRepository terms;

    public TermService(TermRepository terms) {
        this.terms = terms;
    }

    @Transactional(readOnly = true)
    public List<Term> visibleTo(Role role, TermStatus requested) {
        boolean openOnly = role == Role.STUDENT || role == Role.COMPANY;
        if (openOnly) {
            return requested == TermStatus.CLOSED ? List.of() : terms.findByStatusOrderByStartDateDesc(TermStatus.OPEN);
        }
        return requested == null ? terms.findAllByOrderByStartDateDesc() : terms.findByStatusOrderByStartDateDesc(requested);
    }
}
