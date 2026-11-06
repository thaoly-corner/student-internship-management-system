package com.sims.posting;

import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.application.ApplicationRepository;
import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.common.error.FieldRuleException;
import com.sims.common.error.FieldRuleException.Violation;
import com.sims.company.Company;
import com.sims.company.CompanyRepository;
import com.sims.posting.Posting.IllegalPostingTransition;
import com.sims.posting.Posting.PostingContent;
import com.sims.security.SimsUserDetails;
import com.sims.user.Role;
import com.sims.term.Term;
import com.sims.term.TermRepository;
import com.sims.term.TermStatus;
import com.sims.term.TermService;
import org.springframework.transaction.annotation.Propagation;

/**
 * Postings (FR-09 to FR-14). Every rule and every scope is decided here, on the server:
 * a Company sees and edits only its own company's postings (FR-11); a Student sees only Published postings of Open
 * terms (FR-13); only the Coordinator confirms or rejects (FR-12, BR4). Records outside the caller's scope are
 * reported as not found, so their existence is not revealed.
 */
@Service
public class PostingService {

    private final PostingRepository postings;
    private final TermRepository terms;
    private final CompanyRepository companies;
    private final AuditService audit;
    private final Clock clock;
    private final TermService termService;
    // Read-only existence check for PA-31. The application module depends on this service, not the other way round.
    private final ApplicationRepository applications;

    public PostingService(PostingRepository postings, TermRepository terms, CompanyRepository companies,
            AuditService audit, Clock clock, ApplicationRepository applications, TermService termService) {
        this.postings = postings;
        this.terms = terms;
        this.companies = companies;
        this.audit = audit;
        this.clock = clock;
        this.termService = termService;
        this.applications = applications;
    }

    @Transactional(readOnly = true)
    public Page<Posting> list(SimsUserDetails user, PostingStatus status, String q, int page, int size) {
        return list(user, status, q, null, null, page, size);
    }

    /** companyId and workMode are the Student's FR-17 (S) filters; staff lists ignore them. */
    @Transactional(readOnly = true)
    public Page<Posting> list(SimsUserDetails user, PostingStatus status, String q, Long companyId, WorkMode workMode,
            int page, int size) {
        return list(user, status, q, companyId, workMode, null, page, size);
    }

    @Transactional(readOnly = true)
    public Page<Posting> list(SimsUserDetails user, PostingStatus status, String q, Long companyId, WorkMode workMode,
            Long termId, int page, int size) {
        PageRequest request = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        String query = q == null || q.isBlank() ? null : q.strip();
        return switch (user.role()) {
            case COMPANY -> postings.search(user.companyId(), status, query, termId,
                    request.withSort(Sort.by(Sort.Order.desc("submittedAt"), Sort.Order.desc("id"))));
            case COORDINATOR -> postings.search(null, status, query, termId,
                    request.withSort(Sort.by(Sort.Order.asc("submittedAt"), Sort.Order.asc("id"))));
            case STUDENT -> postings.visibleToStudents(TermStatus.OPEN, query, companyId, workMode, termId,
                    request.withSort(Sort.by(Sort.Order.asc("applicationDeadline"), Sort.Order.asc("id"))));
            default -> throw new AccessDeniedException("no posting access");
        };
    }

    /** Counts per status in the caller's scope, for C-02 and K-02 tabs and the M06 home panels. */
    @Transactional(readOnly = true)
    public Map<PostingStatus, Long> counts(SimsUserDetails user) {
        return counts(user, null);
    }
    @Transactional(readOnly = true)
    public Map<PostingStatus, Long> counts(SimsUserDetails user, Long termId) {
        Long companyId = switch (user.role()) {
            case COMPANY -> user.companyId();
            case COORDINATOR -> null;
            default -> throw new AccessDeniedException("no posting counts");
        };
        Map<PostingStatus, Long> counts = new EnumMap<>(PostingStatus.class);
        for (PostingStatus status : PostingStatus.values()) {
            counts.put(status, 0L);
        }
        postings.countByStatus(companyId, termId).forEach(row -> counts.put(row.getStatus(), row.getTotal()));
        return counts;
    }

    @Transactional(readOnly = true)
    public Posting get(SimsUserDetails user, Long id) {
        Posting posting = postings.findWithCompanyAndTerm(id).orElseThrow(PostingService::notFound);
        boolean visible = switch (user.role()) {
            case COORDINATOR -> true;
            case COMPANY -> Objects.equals(posting.getCompany().getId(), user.companyId());
            // FR-13; PA-31: a posting the Student applied to stays readable from S-05, even once it is not listed.
            case STUDENT -> (posting.getStatus() == PostingStatus.PUBLISHED && posting.getTerm().isOpen())
                    || applications.existsByStudentIdAndPostingId(user.id(), posting.getId());
            default -> false;
        };
        if (!visible) {
            throw notFound();
        }
        return posting;
    }

    /** The posting an application refers to, loaded with its company and term, without any role scope. */
    @Transactional(propagation = Propagation.MANDATORY)
    public java.util.Optional<Posting> findForApplication(Long id) {
        return postings.lockById(id);
    }

    /** Locks the posting row for the rest of the approval's transaction (FR-28, ARCHITECTURE.md 3.4). */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public Posting lockForDecision(Long id) {
        return postings.lockById(id).orElseThrow(PostingService::notFound);
    }

    /** The Coordinator's review queue (K-02 QueueNext): Pending postings, oldest submission first. */
    @Transactional(readOnly = true)
    public List<Long> pendingQueue() {
        return postings.pendingQueue();
    }

    @Transactional
    public Posting create(SimsUserDetails user, PostingInput input) {
        Term term = openTermFor(input);
        Company company = companies.findById(user.companyId()).orElseThrow(); // loaded: the response shows its name
        Posting posting = postings.save(Posting.submit(company, term, input.content(), user.id(), now()));
        audit.record(user.id(), "POSTING_SUBMITTED", "posting", posting.getId(), null, null, snapshot(posting));
        return posting;
    }

    @Transactional
    public Posting update(SimsUserDetails user, Long id, PostingInput input, Long version) {
        Posting posting = get(user, id); // Company scope: another company's posting is "not found"
        requireVersion(posting, version);
        Term term = openTermFor(input);
        boolean resubmitted;
        try {
            resubmitted = posting.edit(term, input.content(), now());
        } catch (IllegalPostingTransition ex) {
            throw new ApiException(HttpStatus.CONFLICT, "POSTING_NOT_EDITABLE");
        }
        postings.saveAndFlush(posting);
        if (resubmitted) {
            audit.record(user.id(), "POSTING_RESUBMITTED", "posting", posting.getId(), null, null, snapshot(posting));
        }
        return posting;
    }

    @Transactional
    public Posting publish(SimsUserDetails coordinator, Long id, Long version) {
        Posting posting = get(coordinator, id);
        termService.lockForIntake(posting.getTerm().getId());
        requireVersion(posting, version);
        if (posting.getStatus() == PostingStatus.PENDING && !posting.getTerm().isOpen()) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "TERM_CLOSED"); // PA-19
        }
        PostingStatus before = posting.getStatus();
        try {
            posting.publish(coordinator.id(), now());
        } catch (IllegalPostingTransition ex) {
            throw new ApiException(HttpStatus.CONFLICT, "POSTING_NOT_PENDING");
        }
        postings.saveAndFlush(posting);
        audit.record(coordinator.id(), "POSTING_PUBLISHED", "posting", posting.getId(), null,
                Map.of("status", before), Map.of("status", posting.getStatus()));
        return posting;
    }

    @Transactional
    public Posting reject(SimsUserDetails coordinator, Long id, String reason, Long version) {
        if (reason == null || reason.isBlank()) {
            throw FieldRuleException.of("reason", "REQUIRED");
        }
        Posting posting = get(coordinator, id);
        requireVersion(posting, version);
        PostingStatus before = posting.getStatus();
        try {
            posting.reject(coordinator.id(), reason, now());
        } catch (IllegalPostingTransition ex) {
            throw new ApiException(HttpStatus.CONFLICT, "POSTING_NOT_PENDING");
        }
        postings.saveAndFlush(posting);
        audit.record(coordinator.id(), "POSTING_REJECTED", "posting", posting.getId(), posting.getRejectionReason(),
                Map.of("status", before), Map.of("status", posting.getStatus()));
        return posting;
    }

    /** FR-10 cross-field rules plus "Closed terms accept no new postings" (FR-79, PA-19). */
    private Term openTermFor(PostingInput input) {
        List<Violation> violations = new ArrayList<>();
        Term term = termService.lockForIntake(input.termId()).orElse(null);
        if (term == null) {
            violations.add(new Violation("termId", "NOT_FOUND"));
        } else if (term.getStatus() != TermStatus.OPEN) {
            violations.add(new Violation("termId", "TERM_CLOSED"));
        }
        PostingContent c = input.content();
        if (c.applicationDeadline().isAfter(c.startDate())) {
            violations.add(new Violation("applicationDeadline", "DEADLINE_AFTER_START"));
        }
        if (!c.startDate().isBefore(c.endDate())) {
            violations.add(new Violation("endDate", "END_NOT_AFTER_START"));
        }
        if (!violations.isEmpty()) {
            throw new FieldRuleException(violations);
        }
        return term;
    }

    private static void requireVersion(Posting posting, Long version) {
        if (version != null && version != posting.getVersion()) {
            throw new ObjectOptimisticLockingFailureException(Posting.class, posting.getId());
        }
    }

    private Instant now() {
        return Instant.now(clock);
    }

    private static Map<String, Object> snapshot(Posting posting) {
        return Map.of("status", posting.getStatus(), "title", posting.getTitle(), "termId", posting.getTerm().getId(),
                "slots", posting.getSlots());
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND");
    }

    @Transactional
    public Posting close(SimsUserDetails user, Long id, Long version) {
        if (user == null || (user.role() != Role.COMPANY && user.role() != Role.COORDINATOR))
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        if (version == null) throw FieldRuleException.of("version", "REQUIRED");
        Posting posting = postings.lockById(id).orElseThrow(PostingService::notFound);
        if (user.role() == Role.COMPANY && !Objects.equals(user.companyId(), posting.getCompany().getId())) throw notFound();
        requireVersion(posting, version);
        try { posting.close(); }
        catch (IllegalPostingTransition ex) { throw new ApiException(HttpStatus.CONFLICT, "POSTING_NOT_PUBLISHED_FOR_CLOSE"); }
        postings.saveAndFlush(posting);
        audit.record(user.id(), "POSTING_CLOSED", "posting", id, null,
                Map.of("status", PostingStatus.PUBLISHED), Map.of("status", posting.getStatus()));
        return posting;
    }

    /** Validated input from C-03. */
    public record PostingInput(Long termId, PostingContent content) {
    }
}
