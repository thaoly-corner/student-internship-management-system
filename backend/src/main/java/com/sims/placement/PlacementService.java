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
import com.sims.milestone.MilestoneService;
import com.sims.placement.Placement.NewPlacement;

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

    public PlacementService(PlacementRepository placements, MilestoneService milestones, AuditService audit, Clock clock) {
        this.placements = placements;
        this.milestones = milestones;
        this.audit = audit;
        this.clock = clock;
    }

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
