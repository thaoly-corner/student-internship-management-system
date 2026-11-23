package com.sims.placement;

import java.time.Clock;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.common.error.FieldRuleException;
import com.sims.evaluation.EvaluationRepository;
import com.sims.evaluation.EvaluationType;
import com.sims.finalreport.FinalReportRepository;
import com.sims.security.SimsUserDetails;
import com.sims.user.Role;

/** Completion and evaluator reopen share the placement row lock, including all relevant writes. */
@Service
public class CompletionService {
    private final PlacementRepository placements;
    private final FinalReportRepository reports;
    private final EvaluationRepository evaluations;
    private final PlacementQueryService scope;
    private final AuditService audit;
    private final Clock clock;
    public CompletionService(PlacementRepository placements, FinalReportRepository reports, EvaluationRepository evaluations,
            PlacementQueryService scope, AuditService audit, Clock clock) {
        this.placements = placements; this.reports = reports; this.evaluations = evaluations;
        this.scope = scope; this.audit = audit; this.clock = clock;
    }
    public record Summary(PlacementStatus status, LocalDate plannedEndDate, PeriodOverride periodOverride,
            boolean periodEnded, boolean finalReport, boolean companyEvaluation, boolean lecturerEvaluation) { }

    @Transactional(readOnly = true)
    public Summary summary(SimsUserDetails user, Long id) { return inspect(scope.requireVisible(user, id)); }

    private Summary inspect(Placement p) {
        boolean ended = p.isPeriodEnded(LocalDate.now(clock));
        return new Summary(p.getStatus(), p.getPlannedEndDate(), p.getPeriodOverride(), ended,
                reports.findFirstByPlacementIdOrderByVersionDesc(p.getId()).isPresent(),
                submitted(p.getId(), EvaluationType.COMPANY), submitted(p.getId(), EvaluationType.LECTURER));
    }
    private boolean submitted(Long id, EvaluationType type) {
        return evaluations.findByPlacementIdAndType(id, type).map(e -> "SUBMITTED".equals(e.getStatus())).orElse(false);
    }
    @Transactional
    public void process(Long id) { processLocked(placements.lockById(id).orElseThrow(CompletionService::notFound)); }

    @Transactional(propagation = Propagation.MANDATORY)
    public void processLocked(Placement p) {
        if (p.getStatus() == PlacementStatus.APPROVED && !LocalDate.now(clock).isBefore(p.getStartDate())) {
            p.start(); placements.saveAndFlush(p);
            audit.record(null, "PLACEMENT_STARTED", "placement", p.getId(), null,
                    Map.of("status", "APPROVED"), Map.of("status", "IN_PROGRESS"));
        }
        if (p.getStatus() != PlacementStatus.IN_PROGRESS) return;
        Summary c = inspect(p);
        if (c.periodEnded() && c.finalReport() && c.companyEvaluation() && c.lecturerEvaluation()) {
            p.complete(clock.instant()); placements.saveAndFlush(p);
            audit.record(null, "PLACEMENT_COMPLETED", "placement", p.getId(), null,
                    Map.of("status", "IN_PROGRESS"), Map.of("status", "COMPLETED"));
        }
    }
    @Transactional
    public Summary changeEndDate(SimsUserDetails user, Long id, LocalDate date, String reason, long version) {
        Placement p = mutable(user, id, version, reason);
        if (date == null || !date.isAfter(p.getStartDate())) throw FieldRuleException.of("plannedEndDate", "INVALID_DATE");
        LocalDate old = p.getPlannedEndDate();
        p.changeEndDate(date); placements.saveAndFlush(p);
        audit.record(user.id(), "PLACEMENT_END_DATE_CHANGED", "placement", id, reason.strip(),
                Map.of("plannedEndDate", old.toString()), Map.of("plannedEndDate", date.toString()));
        processLocked(p); return inspect(p);
    }
    @Transactional
    public Summary changeOverride(SimsUserDetails user, Long id, PeriodOverride value, String reason, long version) {
        Placement p = mutable(user, id, version, reason);
        if (value == null) throw FieldRuleException.of("periodOverride", "REQUIRED");
        // PA-35 (pending team review): the period cannot be declared ended before the placement has started (SRS §3.1, PA-15).
        if (value == PeriodOverride.ENDED && LocalDate.now(clock).isBefore(p.getStartDate()))
            throw new ApiException(HttpStatus.CONFLICT, "PERIOD_NOT_STARTED");
        PeriodOverride old = p.getPeriodOverride();
        p.changeOverride(value, reason.strip()); placements.saveAndFlush(p);
        audit.record(user.id(), "PLACEMENT_PERIOD_OVERRIDE_CHANGED", "placement", id, reason.strip(),
                Map.of("periodOverride", old), Map.of("periodOverride", value));
        processLocked(p); return inspect(p);
    }
    private Placement mutable(SimsUserDetails user, Long id, long version, String reason) {
        if (user == null || user.role() != Role.COORDINATOR) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN");
        if (reason == null || reason.isBlank()) throw FieldRuleException.of("reason", "REQUIRED");
        if (reason.strip().length() > 2000) throw FieldRuleException.of("reason", "TOO_LONG");
        Placement p = placements.lockById(id).orElseThrow(CompletionService::notFound);
        if (p.getVersion() != version) throw new ObjectOptimisticLockingFailureException(Placement.class, id);
        if (!p.isActive()) throw new ApiException(HttpStatus.CONFLICT, "PLACEMENT_READ_ONLY_WORK");
        return p;
    }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }
}
