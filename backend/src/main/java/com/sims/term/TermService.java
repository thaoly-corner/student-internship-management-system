package com.sims.term;

import java.util.List;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.user.Role;
import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.common.error.FieldRuleException;
import com.sims.common.error.FieldRuleException.Violation;
import com.sims.security.SimsUserDetails;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.http.HttpStatus;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.transaction.annotation.Propagation;

/**
 * Reads terms in the caller's scope (SRS 5.2, "Terms"): Student and Company see Open terms only (FR-16, FR-80);
 * Lecturer and Coordinator see every term, including earlier Closed ones (FR-78, FR-79). The scope is applied
 * in the query, on the server, whatever the client asks for.
 */
@Service
public class TermService {

    private final TermRepository terms;
    private final AuditService audit;
    private final EntityManager em;

    public TermService(TermRepository terms, AuditService audit, EntityManager em) {
        this.terms = terms;
        this.audit = audit; this.em = em;
    }

    @Transactional(readOnly = true)
    public List<Term> visibleTo(Role role, TermStatus requested) {
        boolean openOnly = role == Role.STUDENT || role == Role.COMPANY;
        if (openOnly) {
            return requested == TermStatus.CLOSED ? List.of() : terms.findByStatusOrderByStartDateDesc(TermStatus.OPEN);
        }
        return requested == null ? terms.findAllByOrderByStartDateDesc() : terms.findByStatusOrderByStartDateDesc(requested);
    }

    @Transactional(readOnly = true)
    public Term get(SimsUserDetails user, Long id) {
        if (user == null) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        Term term = terms.findById(id).orElseThrow(TermService::notFound);
        if ((user.role() == Role.STUDENT || user.role() == Role.COMPANY) && !term.isOpen()) throw notFound();
        return term;
    }

    /** Intake holds a shared term lock until commit; closing/editing takes an exclusive lock on the same row. */
    @Transactional(propagation = Propagation.MANDATORY)
    public Optional<Term> lockForIntake(Long id) {
        return terms.lockForRead(id).map(t -> { em.refresh(t, LockModeType.PESSIMISTIC_READ); return t; });
    }

    @Transactional
    public Term create(SimsUserDetails user, Change change) {
        requireCoordinator(user); validate(change);
        Term term = persist(new Term(change.name().strip(), change.startDate(), change.endDate(), change.applicationOpenDate(),
                change.applicationCloseDate(), TermStatus.OPEN));
        audit.record(user.id(), "TERM_CREATED", "term", term.getId(), null, null, snapshot(term));
        return term;
    }
    @Transactional
    public Term update(SimsUserDetails user, Long id, Change change, Long version) {
        requireCoordinator(user); validate(change);
        Term term = terms.lockById(id).orElseThrow(TermService::notFound); requireVersion(term, version);
        var before = snapshot(term);
        term.edit(change.name(), change.startDate(), change.endDate(), change.applicationOpenDate(), change.applicationCloseDate());
        persist(term);
        audit.record(user.id(), "TERM_UPDATED", "term", id, null, before, snapshot(term));
        return term;
    }
    @Transactional
    public Term changeStatus(SimsUserDetails user, Long id, TermStatus status, Long version) {
        requireCoordinator(user);
        Term term = terms.lockById(id).orElseThrow(TermService::notFound); requireVersion(term, version);
        TermStatus previous = term.getStatus();
        if (previous == status) return term;
        if (status == TermStatus.OPEN) term.open(); else term.close();
        terms.saveAndFlush(term);
        audit.record(user.id(), status == TermStatus.OPEN ? "TERM_OPENED" : "TERM_CLOSED", "term", id, null,
                Map.of("status", previous), Map.of("status", status));
        return term;
    }
    private Term persist(Term term) {
        try { return terms.saveAndFlush(term); }
        catch (DataIntegrityViolationException ex) {
            if (String.valueOf(ex.getMostSpecificCause().getMessage()).contains("ux_term_name")) throw FieldRuleException.of("name", "DUPLICATE");
            throw ex;
        }
    }
    private static void validate(Change c) {
        var errors = new ArrayList<Violation>();
        if (c.name() == null || c.name().isBlank()) errors.add(new Violation("name", "REQUIRED"));
        else if (c.name().strip().length() > 60) errors.add(new Violation("name", "TOO_LONG"));
        if (c.startDate() == null) errors.add(new Violation("startDate", "REQUIRED"));
        if (c.endDate() == null) errors.add(new Violation("endDate", "REQUIRED"));
        if (c.applicationOpenDate() == null) errors.add(new Violation("applicationOpenDate", "REQUIRED"));
        if (c.applicationCloseDate() == null) errors.add(new Violation("applicationCloseDate", "REQUIRED"));
        if (c.startDate() != null && c.endDate() != null && !c.endDate().isAfter(c.startDate())) errors.add(new Violation("endDate", "END_NOT_AFTER_START"));
        if (c.applicationOpenDate() != null && c.applicationCloseDate() != null && c.applicationCloseDate().isBefore(c.applicationOpenDate()))
            errors.add(new Violation("applicationCloseDate", "BEFORE_OPEN"));
        if (!errors.isEmpty()) throw new FieldRuleException(errors);
    }
    private static Map<String, Object> snapshot(Term term) {
        return Map.of("name", term.getName(), "startDate", term.getStartDate().toString(), "endDate", term.getEndDate().toString(),
                "applicationOpenDate", term.getApplicationOpenDate().toString(), "applicationCloseDate", term.getApplicationCloseDate().toString(), "status", term.getStatus());
    }
    private static void requireVersion(Term term, Long version) {
        if (version == null) throw FieldRuleException.of("version", "REQUIRED");
        if (term.getVersion() != version) throw new ObjectOptimisticLockingFailureException(Term.class, term.getId());
    }
    private static void requireCoordinator(SimsUserDetails user) {
        if (user == null || user.role() != Role.COORDINATOR) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
    }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }
    public record Change(String name, LocalDate startDate, LocalDate endDate, LocalDate applicationOpenDate, LocalDate applicationCloseDate) { }
}
