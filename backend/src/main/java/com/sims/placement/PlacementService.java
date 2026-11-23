package com.sims.placement;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import com.sims.audit.AuditService;
import com.sims.evaluation.EvaluationService;
import com.sims.milestone.MilestoneService;
import com.sims.placement.Placement.NewPlacement;
import com.sims.common.error.ApiException;
import com.sims.common.error.FieldRuleException;
import com.sims.posting.PostingRepository;
import com.sims.security.SimsUserDetails;
import com.sims.user.AppUserRepository;
import com.sims.user.Role;
import com.sims.user.UserStatus;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;

/**
 * Placements. In M08 a placement is only created, from an approval (FR-25), and its milestones are copied from the
 * template at the same moment (FR-35, A9). Listing, Lecturer assignment after approval and cancellation are M09.
 */
@Service
public class PlacementService {

    private final PlacementRepository placements;
    private final MilestoneService milestones;
    private final AuditService audit;
    private final Clock clock;
    private final AppUserRepository users;
    private final PostingRepository postings;
    private final EvaluationService evaluations;

    public PlacementService(PlacementRepository placements, MilestoneService milestones, AuditService audit, Clock clock,
            AppUserRepository users, PostingRepository postings, EvaluationService evaluations) {
        this.placements = placements;
        this.milestones = milestones;
        this.audit = audit;
        this.clock = clock;
        this.users = users;
        this.postings = postings;
        this.evaluations = evaluations;
    }

    @Transactional
    public Placement assign(SimsUserDetails user, Long id, Long lecturerId, long version) {
        requireCoordinator(user);
        Placement p = placements.lockById(id).orElseThrow(PlacementService::notFound);
        requireVersion(p, version);
        users.findById(lecturerId).filter(u -> u.getRole() == Role.LECTURER && u.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> FieldRuleException.of("lecturerId", "NOT_FOUND"));
        try { p.assignLecturer(lecturerId); }
        catch (IllegalStateException ex) { throw new ApiException(HttpStatus.CONFLICT, ex.getMessage()); }
        placements.saveAndFlush(p);
        audit.record(user.id(), "LECTURER_ASSIGNED", "placement", id, null, null, Map.of("lecturerId", lecturerId));
        return p;
    }

    /**
     * FR-33 (Should): the Coordinator replaces the Lecturer. The previous Lecturer loses access at once (FR-31); their
     * comments keep their author. A Draft Lecturer evaluation is archived in the audit and voided (PA-20).
     */
    @Transactional
    public Placement changeLecturer(SimsUserDetails user, Long id, Long lecturerId, long version) {
        requireCoordinator(user);
        Placement p = placements.lockById(id).orElseThrow(PlacementService::notFound);
        requireVersion(p, version);
        users.findById(lecturerId).filter(u -> u.getRole() == Role.LECTURER && u.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> FieldRuleException.of("lecturerId", "NOT_FOUND"));
        Long previous;
        try { previous = p.changeLecturer(lecturerId); }
        catch (IllegalStateException ex) { throw new ApiException(HttpStatus.CONFLICT, ex.getMessage()); }
        catch (IllegalArgumentException ex) { throw FieldRuleException.of("lecturerId", ex.getMessage()); }
        evaluations.voidLecturerDraft(id, user.id(), previous);
        placements.saveAndFlush(p);
        audit.record(user.id(), "LECTURER_CHANGED", "placement", id, null, Map.of("lecturerId", previous), Map.of("lecturerId", lecturerId));
        return p;
    }

    @Transactional
    public Placement cancel(SimsUserDetails user, Long id, String reason, long version) {
        requireCoordinator(user);
        if (reason == null || reason.isBlank()) throw FieldRuleException.of("reason", "REQUIRED");
        if (reason.strip().length() > 2000) throw FieldRuleException.of("reason", "TOO_LONG");
        Long postingId = placements.findById(id).orElseThrow(PlacementService::notFound).getPostingId();
        // Approval holds this same posting row while checking capacity. Cancellation frees its slot atomically.
        postings.lockById(postingId).orElseThrow(PlacementService::notFound);
        Placement p = placements.lockById(id).orElseThrow(PlacementService::notFound);
        requireVersion(p, version);
        PlacementStatus previous = p.getStatus();
        try { p.cancel(user.id(), reason, clock.instant()); }
        catch (IllegalStateException ex) { throw new ApiException(HttpStatus.CONFLICT, ex.getMessage()); }
        placements.saveAndFlush(p);
        audit.record(user.id(), "PLACEMENT_CANCELLED", "placement", id, p.getCancellationReason(),
                Map.of("status", previous), Map.of("status", p.getStatus()));
        return p;
    }

    private static void requireCoordinator(SimsUserDetails user) {
        if (user == null || user.role() != Role.COORDINATOR) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
    }
    private static void requireVersion(Placement p, long version) {
        if (p.getVersion() != version) throw new ObjectOptimisticLockingFailureException(Placement.class, p.getId());
    }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }

    /**
     * Creates the placement inside the approval's transaction. The partial unique index
     * ux_placement_student_term_active is the last word on BR2: under a concurrent approval the flush fails and the
     * caller turns that into the BR2 refusal.
     */
    @Transactional(propagation = Propagation.MANDATORY)
    public Placement createFromApproval(NewPlacement source, Long lecturerId, Long coordinatorId) {
        Instant now = Instant.now(clock);
        String code = "TT-%d-%04d".formatted(LocalDate.now(clock).getYear(), placements.nextCodeNumber());
        Placement placement = placements.saveAndFlush(Placement.fromApproval(code, source, lecturerId, coordinatorId, now));
        int copied = milestones.copyTemplate(placement.getId(), placement.getStartDate());
        audit.record(coordinatorId, "PLACEMENT_CREATED", "placement", placement.getId(), null, null,
                Map.of("code", code, "applicationId", source.applicationId(), "startDate", placement.getStartDate().toString(),
                        "plannedEndDate", placement.getPlannedEndDate().toString(), "milestones", copied));
        if (lecturerId != null) {
            audit.record(coordinatorId, "LECTURER_ASSIGNED", "placement", placement.getId(), null, null,
                    Map.of("lecturerId", lecturerId));
        }
        return placement;
    }

    @Transactional(readOnly = true)
    public Optional<Placement> activeInTerm(Long studentId, Long termId) {
        return placements.activeInTerm(studentId, termId);
    }

    @Transactional(readOnly = true)
    public List<Placement> activeForStudents(Collection<Long> studentIds) {
        return studentIds.isEmpty() ? List.of() : placements.activeForStudents(studentIds);
    }

    @Transactional(readOnly = true)
    public long countActiveForPosting(Long postingId) {
        return placements.countActiveForPosting(postingId);
    }

    @Transactional(readOnly = true)
    public Optional<Placement> forApplication(Long applicationId) {
        return placements.findByApplicationId(applicationId);
    }

    @Transactional(readOnly = true)
    public boolean lecturerSupervises(Long lecturerId, Long studentId) {
        return placements.existsByStudentIdAndLecturerId(studentId, lecturerId);
    }
}
