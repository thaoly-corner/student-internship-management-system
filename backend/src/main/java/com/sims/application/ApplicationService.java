package com.sims.application;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Collection;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.sims.application.Application.IllegalApplicationTransition;
import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.common.error.FieldRuleException;
import com.sims.placement.Placement;
import com.sims.placement.Placement.NewPlacement;
import com.sims.placement.PlacementService;
import com.sims.posting.Posting;
import com.sims.posting.PostingService;
import com.sims.posting.PostingStatus;
import com.sims.security.SimsUserDetails;
import com.sims.term.Term;
import com.sims.term.TermStatus;
import com.sims.term.TermService;
import com.sims.user.AppUser;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;

/**
 * Applications (FR-16 to FR-30). Every rule is decided here, on the server, and the caller's identity always comes
 * from the session: a Student applies and withdraws only as themself (FR-18, FR-23); only the Coordinator approves
 * or rejects (FR-29, BR3). Approval creates the placement and its milestones in the same transaction (FR-25, FR-35).
 */
@Service
public class ApplicationService {

    private static final DateTimeFormatter VN_DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy");

    private final ApplicationRepository applications;
    private final PostingService postings;
    private final PlacementService placements;
    private final AppUserRepository users;
    private final AuditService audit;
    private final Clock clock;
    private final TermService terms;

    public ApplicationService(ApplicationRepository applications, PostingService postings, PlacementService placements,
            AppUserRepository users, AuditService audit, Clock clock, TermService terms) {
        this.applications = applications;
        this.postings = postings;
        this.placements = placements;
        this.users = users;
        this.audit = audit;
        this.clock = clock;
        this.terms = terms;
    }

    // ---- Student: apply, list own, withdraw ---------------------------------------------------------------------

    /**
     * FR-18 to FR-21. Postings a Student was never shown (Pending or Rejected) answer "not found", as in S-03/S-04;
     * every other refusal names its rule. Nothing is saved when a check fails.
     */
    @Transactional
    public Application apply(SimsUserDetails student, Long postingId) {
        Posting posting = postings.findForApplication(postingId)
                .filter(p -> p.getStatus() == PostingStatus.PUBLISHED || p.getStatus() == PostingStatus.CLOSED)
                .orElseThrow(ApplicationService::notFound);
        terms.lockForIntake(posting.getTerm().getId());
        boolean alreadyApplied = applications.existsByStudentIdAndPostingId(student.id(), postingId);
        Optional<Refusal> refusal = applyRefusal(posting, alreadyApplied);
        if (refusal.isPresent()) {
            throw refusal.get().exception();
        }
        AppUser account = users.getReferenceById(student.id());
        Application application;
        try {
            application = applications.saveAndFlush(Application.submit(account, posting, now()));
        } catch (DataIntegrityViolationException ex) {
            // A second click or tab got there first; the unique (student, posting) constraint is the backstop (FR-19).
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "ALREADY_APPLIED");
        }
        audit.record(student.id(), "APPLICATION_SUBMITTED", "application", application.getId(), null, null,
                Map.of("postingId", postingId, "status", application.getStatus()));
        return application;
    }

    /**
     * Why a Student may not apply to this posting now, if anything. One source for the refusal and for the S-03/S-04
     * marks, so the page states the same rule the server enforces. Order: the most specific reason first.
     */
    public Optional<Refusal> applyRefusal(Posting posting, boolean alreadyApplied) {
        Term term = posting.getTerm();
        LocalDate today = LocalDate.now(clock);
        if (alreadyApplied) {
            return Optional.of(new Refusal("ALREADY_APPLIED")); // FR-19, PA-18
        }
        if (posting.getStatus() != PostingStatus.PUBLISHED) {
            return Optional.of(new Refusal("POSTING_NOT_PUBLISHED")); // FR-20
        }
        if (!term.isOpen()) {
            return Optional.of(new Refusal("TERM_CLOSED_FOR_APPLICATIONS")); // BR10, PA-19
        }
        if (today.isAfter(posting.getApplicationDeadline())) { // inclusive deadline (PA-22)
            return Optional.of(new Refusal("DEADLINE_PASSED", VN_DATE.format(posting.getApplicationDeadline()))); // FR-21
        }
        if (today.isBefore(term.getApplicationOpenDate()) || today.isAfter(term.getApplicationCloseDate())) {
            return Optional.of(new Refusal("APPLICATION_WINDOW_CLOSED", term.getName(),
                    VN_DATE.format(term.getApplicationOpenDate()), VN_DATE.format(term.getApplicationCloseDate()))); // FR-21
        }
        return Optional.empty();
    }

    /** S-05 and the S-01 panel (FR-22): own applications in Open terms (FR-80), newest first. */
    @Transactional(readOnly = true)
    public Page<Application> own(SimsUserDetails student, int page, int size) {
        return applications.ownInTerms(student.id(), TermStatus.OPEN, PageRequest.of(Math.max(page, 0),
                Math.min(Math.max(size, 1), 100), Sort.by(Sort.Order.desc("submittedAt"), Sort.Order.desc("id"))));
    }

    /** The Student's applications to these postings, keyed by posting id (S-03 "Đã ứng tuyển", S-04 panel). */
    @Transactional(readOnly = true)
    public Map<Long, Application> ownForPostings(Long studentId, Collection<Long> postingIds) {
        if (postingIds.isEmpty()) {
            return Map.of();
        }
        return applications.ownForPostings(studentId, postingIds).stream()
                .collect(Collectors.toMap(a -> a.getPosting().getId(), Function.identity()));
    }

    /** FR-23 (Should). Another student's application is "not found"; a decided one is refused (BR9, FR-29). */
    @Transactional
    public Application withdraw(SimsUserDetails student, Long id, Long version) {
        Application application = applications.lockById(id)
                .filter(a -> Objects.equals(a.getStudent().getId(), student.id()))
                .orElseThrow(ApplicationService::notFound);
        requireVersion(application, version);
        try {
            application.withdraw(now());
        } catch (IllegalApplicationTransition ex) {
            throw new ApiException(HttpStatus.CONFLICT, "APPLICATION_NOT_PENDING");
        }
        applications.saveAndFlush(application);
        audit.record(student.id(), "APPLICATION_WITHDRAWN", "application", application.getId(), null,
                Map.of("status", ApplicationStatus.PENDING), Map.of("status", application.getStatus()));
        return application;
    }

    // ---- Coordinator: list, decide ------------------------------------------------------------------------------

    /** K-03 (FR-24, FR-80 S). Pending: oldest first, the order the queue is worked in; other views: newest first. */
    @Transactional(readOnly = true)
    public Page<Application> search(ApplicationStatus status, Long termId, Long postingId, String student, int page, int size) {
        String query = student == null || student.isBlank() ? null : student.strip();
        Sort sort = status == ApplicationStatus.PENDING
                ? Sort.by(Sort.Order.asc("submittedAt"), Sort.Order.asc("id"))
                : Sort.by(Sort.Order.desc("submittedAt"), Sort.Order.desc("id"));
        return applications.search(status, termId, postingId, query,
                PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100), sort));
    }

    @Transactional(readOnly = true)
    public Map<ApplicationStatus, Long> counts(Long termId) {
        Map<ApplicationStatus, Long> counts = new EnumMap<>(ApplicationStatus.class);
        for (ApplicationStatus status : ApplicationStatus.values()) {
            counts.put(status, 0L);
        }
        applications.countByStatus(termId).forEach(row -> counts.put(row.getStatus(), row.getTotal()));
        return counts;
    }

    @Transactional(readOnly = true)
    public Application get(Long id) {
        return applications.findDetailed(id).orElseThrow(ApplicationService::notFound);
    }

    @Transactional(readOnly = true)
    public List<Long> pendingQueue() {
        return applications.pendingQueue();
    }

    /**
     * The K-04 "Kiểm tra điều kiện" rows, computed by the same rules approve() enforces (FR-27, FR-28, PA-19), so
     * the screen can disable "Duyệt" and quote the refusal before the Coordinator acts.
     */
    @Transactional(readOnly = true)
    public Eligibility eligibility(Application application) {
        Posting posting = application.getPosting();
        Term term = posting.getTerm();
        long filled = placements.countActiveForPosting(posting.getId());
        if (!application.isPending()) {
            return new Eligibility(false, term.isOpen(), null, filled, posting.getSlots(), null);
        }
        Optional<Placement> active = placements.activeInTerm(application.getStudent().getId(), term.getId());
        return new Eligibility(true, term.isOpen(), active.map(Placement::getCode).orElse(null), filled,
                posting.getSlots(), approvalRefusal(posting, active, filled).orElse(null));
    }

    private static Optional<Refusal> approvalRefusal(Posting posting, Optional<Placement> active, long filled) {
        Term term = posting.getTerm();
        if (!term.isOpen()) {
            return Optional.of(new Refusal("TERM_CLOSED_FOR_APPROVAL")); // PA-19: rejecting is still allowed
        }
        if (active.isPresent()) {
            return Optional.of(new Refusal("ACTIVE_PLACEMENT_IN_TERM", term.getName(), active.get().getCode())); // BR2
        }
        if (filled >= posting.getSlots()) {
            return Optional.of(new Refusal("NO_SLOTS_LEFT", String.valueOf(filled), String.valueOf(posting.getSlots()))); // FR-28
        }
        return Optional.empty();
    }

    /**
     * FR-25 with FR-27, FR-28, FR-30, FR-35 and FR-75. Locks the application, then the posting (always in that order,
     * so two approvals cannot deadlock), re-checks every rule on the locked rows, and creates the placement. BR2
     * across two postings is finally guaranteed by the partial unique index (NFR-04).
     */
    @Transactional
    public Decided approve(SimsUserDetails coordinator, Long id, Long lecturerId, String note, Long version) {
        Application application = applications.lockById(id).orElseThrow(ApplicationService::notFound);
        requireVersion(application, version);
        if (!application.isPending()) {
            throw new ApiException(HttpStatus.CONFLICT, "APPLICATION_NOT_PENDING");
        }
        Posting posting = postings.lockForDecision(application.getPosting().getId());
        terms.lockForIntake(posting.getTerm().getId());
        if (lecturerId != null) {
            users.findById(lecturerId)
                    .filter(u -> u.getRole() == Role.LECTURER && u.getStatus() == UserStatus.ACTIVE)
                    .orElseThrow(() -> FieldRuleException.of("lecturerId", "NOT_FOUND"));
        }
        Long studentId = application.getStudent().getId();
        Optional<Refusal> refusal = approvalRefusal(posting, placements.activeInTerm(studentId, posting.getTerm().getId()),
                placements.countActiveForPosting(posting.getId()));
        if (refusal.isPresent()) {
            throw refusal.get().exception();
        }

        application.approve(coordinator.id(), note, now());
        applications.saveAndFlush(application);
        Placement placement;
        try {
            placement = placements.createFromApproval(new NewPlacement(application.getId(), studentId, posting.getId(),
                    posting.getCompany().getId(), posting.getTerm().getId(), posting.getStartDate(), posting.getEndDate()),
                    lecturerId, coordinator.id());
        } catch (DataIntegrityViolationException ex) {
            if (String.valueOf(ex.getMostSpecificCause().getMessage()).contains("ux_placement_student_term_active")) {
                // Another Coordinator approved a different application of this student in this term a moment ago.
                throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "ACTIVE_PLACEMENT_IN_TERM_NOW", posting.getTerm().getName());
            }
            throw ex;
        }
        audit.record(coordinator.id(), "APPLICATION_APPROVED", "application", application.getId(), application.getDecisionNote(),
                Map.of("status", ApplicationStatus.PENDING),
                Map.of("status", application.getStatus(), "placementCode", placement.getCode()));
        return new Decided(application, placement);
    }

    /** FR-26: reject a Pending application with an optional note. Allowed in a Closed term too (PA-19). */
    @Transactional
    public Decided reject(SimsUserDetails coordinator, Long id, String note, Long version) {
        Application application = applications.lockById(id).orElseThrow(ApplicationService::notFound);
        requireVersion(application, version);
        try {
            application.reject(coordinator.id(), note, now());
        } catch (IllegalApplicationTransition ex) {
            throw new ApiException(HttpStatus.CONFLICT, "APPLICATION_NOT_PENDING");
        }
        applications.saveAndFlush(application);
        audit.record(coordinator.id(), "APPLICATION_REJECTED", "application", application.getId(), application.getDecisionNote(),
                Map.of("status", ApplicationStatus.PENDING), Map.of("status", application.getStatus()));
        return new Decided(application, null);
    }

    // ---- helpers -------------------------------------------------------------------------------------------------

    private static void requireVersion(Application application, Long version) {
        if (version != null && version != application.getVersion()) {
            throw new ObjectOptimisticLockingFailureException(Application.class, application.getId());
        }
    }

    private Instant now() {
        return Instant.now(clock);
    }

    private static ApiException notFound() {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND");
    }

    /** A rule that refuses the action; the code and arguments select the Vietnamese message. */
    public record Refusal(String code, Object... args) {
        public ApiException exception() {
            return new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, code, args);
        }
    }

    /**
     * K-04 checks. activePlacementCode is the student's other valid placement in the term (BR2), if any;
     * refusal is the first failing rule, or null when "Duyệt" is allowed.
     */
    public record Eligibility(boolean pending, boolean termOpen, String activePlacementCode, long slotsFilled,
            int slotsTotal, Refusal refusal) {
    }

    public record Decided(Application application, Placement placement) {
    }
}
