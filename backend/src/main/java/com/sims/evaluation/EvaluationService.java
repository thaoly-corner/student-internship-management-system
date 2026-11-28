package com.sims.evaluation;

import java.math.BigDecimal;
import java.time.Clock;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.common.error.FieldRuleException;
import com.sims.placement.Placement;
import com.sims.placement.CompletionService;
import com.sims.placement.PlacementRepository;
import com.sims.security.SimsUserDetails;
import com.sims.user.Role;

@Service
public class EvaluationService {
    private final EvaluationRepository evaluations;
    private final EvaluationScoreRepository scores;
    private final EvaluationSubmissionCriterionRepository snapshots;
    private final EvaluationCriterionRepository criteria;
    private final PlacementRepository placements;
    private final AuditService audit;
    private final Clock clock;
    private final CompletionService completion;
    public EvaluationService(EvaluationRepository evaluations, EvaluationScoreRepository scores,
            EvaluationCriterionRepository criteria, PlacementRepository placements, AuditService audit, Clock clock, CompletionService completion, EvaluationSubmissionCriterionRepository snapshots) {
        this.evaluations = evaluations; this.scores = scores; this.criteria = criteria;
        this.placements = placements; this.audit = audit; this.clock = clock; this.completion = completion; this.snapshots = snapshots;
    }

    @Transactional(readOnly = true)
    public View get(SimsUserDetails user, Long placementId, EvaluationType type) {
        Placement p = placements.findById(placementId).orElseThrow(EvaluationService::notFound);
        requireScope(user, p, type, false);
        return view(p, type, evaluations.findByPlacementIdAndType(placementId, type).orElse(null), user);
    }

    @Transactional
    public View save(SimsUserDetails user, Long placementId, EvaluationType type, Input input, boolean submit) {
        // Lock first: a Lecturer reassignment, cancellation, and another writer all serialize on the same row.
        Placement p = placements.lockById(placementId).orElseThrow(EvaluationService::notFound);
        requireScope(user, p, type, true);
        if (!p.isActive()) throw conflict("PLACEMENT_READ_ONLY_WORK");
        if (input == null) throw FieldRuleException.of("scores", "REQUIRED");
        Evaluation evaluation = evaluations.findByPlacementIdAndType(placementId, type).orElse(null);
        if (evaluation == null) {
            if (input.id() != null || input.version() != null) throw stale(placementId);
        } else {
            if (!Objects.equals(evaluation.getId(), input.id()) || input.version() == null || evaluation.getVersion() != input.version()) throw stale(evaluation.getId());
            if (!"DRAFT".equals(evaluation.getStatus())) throw conflict("EVALUATION_LOCKED");
        }
        String comments = optionalText("comments", input.comments());
        List<EvaluationCriterion> active = criteria.findByTypeAndActiveTrueOrderBySortOrderAsc(type);
        Map<Long, EvaluationCriterion> allowed = active.stream().collect(Collectors.toMap(EvaluationCriterion::getId, Function.identity()));
        Map<Long, ScoreInput> received = new LinkedHashMap<>();
        for (ScoreInput score : input.scores() == null ? List.<ScoreInput>of() : input.scores()) {
            if (score == null || score.criterionId() == null || !allowed.containsKey(score.criterionId()) || received.putIfAbsent(score.criterionId(), score) != null)
                throw FieldRuleException.of("scores", "INVALID_CRITERIA");
            if (score.score() != null && (score.score().compareTo(BigDecimal.ZERO) < 0 || score.score().compareTo(BigDecimal.TEN) > 0 || score.score().stripTrailingZeros().scale() > 1))
                throw FieldRuleException.of("scores", "INVALID_SCORE");
            optionalText("scoreComment", score.comment());
        }
        if (submit && (active.isEmpty() || active.stream().anyMatch(c -> !received.containsKey(c.getId()) || received.get(c.getId()).score() == null)))
            throw FieldRuleException.of("scores", "INCOMPLETE");
        boolean created = evaluation == null;
        if (created) evaluation = evaluations.saveAndFlush(new Evaluation(placementId, type, user.id()));
        evaluation.edit(user.id(), comments);
        scores.deleteByEvaluationId(evaluation.getId());
        scores.flush();
        for (ScoreInput score : received.values()) {
            String comment = optionalText("scoreComment", score.comment());
            if (score.score() != null || comment != null) scores.save(new EvaluationScore(evaluation.getId(), score.criterionId(), score.score(), comment));
        }
        if (submit) {
            evaluation.submit(clock.instant());
            for (EvaluationCriterion criterion : active) snapshots.save(new EvaluationSubmissionCriterion(evaluation.getId(), evaluation.getSnapshotRevision(), criterion));
            snapshots.flush();
        }
        evaluations.saveAndFlush(evaluation);
        if (created) audit.record(user.id(), "EVALUATION_DRAFT_CREATED", "placement", placementId, null, null,
                Map.of("evaluationId", evaluation.getId(), "type", type.name()));
        if (submit) audit.record(user.id(), "EVALUATION_SUBMITTED", "placement", placementId, null, null,
                Map.of("evaluationId", evaluation.getId(), "type", type.name()));
        if (submit) completion.processLocked(p);
        return view(p, type, evaluation, user);
    }

    @Transactional
    public View reopen(SimsUserDetails user, Long placementId, EvaluationType type, ReopenInput input) {
        if (user == null || user.role() != Role.COORDINATOR) throw forbidden();
        Placement p = placements.lockById(placementId).orElseThrow(EvaluationService::notFound);
        if (!p.isActive()) throw conflict("PLACEMENT_READ_ONLY_WORK");
        Evaluation e = evaluations.findByPlacementIdAndType(placementId, type).orElseThrow(EvaluationService::notFound);
        if (input == null || input.version() == null) throw FieldRuleException.of("version", "REQUIRED");
        if (e.getVersion() != input.version()) throw stale(e.getId());
        String reason = input.reason() == null ? "" : input.reason().strip();
        if (reason.isEmpty()) throw FieldRuleException.of("reason", "REQUIRED");
        if (reason.length() > 2000) throw FieldRuleException.of("reason", "TOO_LONG");
        if (!"SUBMITTED".equals(e.getStatus())) throw conflict("EVALUATION_NOT_SUBMITTED");
        e.reopen(user.id(), reason, clock.instant());
        evaluations.saveAndFlush(e);
        audit.record(user.id(), "EVALUATION_REOPENED", "placement", placementId, reason,
                Map.of("evaluationId", e.getId(), "type", type.name(), "status", "SUBMITTED"), Map.of("status", "DRAFT"));
        completion.processLocked(p);
        return view(p, type, e, user);
    }

    /** PA-20: archive the old draft in the immutable audit before removing it; submitted evaluations remain valid. */
    @Transactional(propagation = Propagation.MANDATORY)
    public void voidLecturerDraft(Long placementId, Long coordinatorId, Long previousLecturer) {
        evaluations.findByPlacementIdAndType(placementId, EvaluationType.LECTURER).filter(e -> "DRAFT".equals(e.getStatus())).ifPresent(e -> {
            Map<String, Object> snapshot = new LinkedHashMap<>();
            snapshot.put("evaluationId", e.getId()); snapshot.put("evaluatorId", e.getEvaluatorId());
            snapshot.put("previousLecturerId", previousLecturer); snapshot.put("comments", e.getComments());
            snapshot.put("scores", scores.findByEvaluationId(e.getId()).stream().map(s -> new ScoreView(s.getCriterionId(), s.getScore(), s.getComment())).toList());
            audit.record(coordinatorId, "LECTURER_EVALUATION_DRAFT_VOIDED", "placement", placementId, null, snapshot, null);
            scores.deleteByEvaluationId(e.getId()); scores.flush(); evaluations.delete(e); evaluations.flush();
        });
    }

    private View view(Placement p, EvaluationType type, Evaluation e, SimsUserDetails user) {
        List<EvaluationCriterion> active = criteria.findByTypeAndActiveTrueOrderBySortOrderAsc(type);
        Map<Long, EvaluationScore> saved = e == null ? Map.of() : scores.findByEvaluationId(e.getId()).stream()
                .collect(Collectors.toMap(EvaluationScore::getCriterionId, Function.identity()));
        List<CriterionView> rows;
        if (e != null && "SUBMITTED".equals(e.getStatus())) {
            rows = snapshots.findByEvaluationIdAndSubmissionRevisionOrderBySortOrderAscIdAsc(e.getId(), e.getSnapshotRevision()).stream().map(c -> {
                EvaluationScore score = saved.get(c.getCriterionId());
                return new CriterionView(c.getCriterionId(), c.getCode(), c.getLabel(), score == null ? null : score.getScore(), score == null ? null : score.getComment());
            }).toList();
        } else {
            rows = active.stream().map(c -> {
                EvaluationScore score = saved.get(c.getId());
                return new CriterionView(c.getId(), c.getCode(), c.getLabelVi(), score == null ? null : score.getScore(), score == null ? null : score.getComment());
            }).toList();
        }
        boolean editor = user.role() == (type == EvaluationType.COMPANY ? Role.COMPANY : Role.LECTURER);
        return new View(e == null ? null : e.getId(), type, e == null ? "DRAFT" : e.getStatus(),
                e == null ? null : e.getVersion(), e == null ? null : e.getEvaluatorId(), e == null ? null : e.getComments(),
                e == null ? null : e.getSubmittedAt(), e == null ? null : e.getReopenedAt(), e == null ? null : e.getReopenReason(),
                p.isActive() && editor && (e == null || "DRAFT".equals(e.getStatus())),
                p.isActive() && user.role() == Role.COORDINATOR && e != null && "SUBMITTED".equals(e.getStatus()), rows);
    }
    private static String optionalText(String field, String value) {
        if (value == null || value.isBlank()) return null;
        String clean = value.strip();
        if (clean.length() > 2000) throw FieldRuleException.of(field, "TOO_LONG");
        return clean;
    }
    private static void requireScope(SimsUserDetails user, Placement p, EvaluationType type, boolean write) {
        if (user == null) throw forbidden();
        if (user.role() == Role.COORDINATOR && !write) return;
        boolean roleAllowed = type == EvaluationType.COMPANY ? user.role() == Role.COMPANY : user.role() == Role.LECTURER;
        if (!roleAllowed) throw forbidden();
        boolean scoped = type == EvaluationType.COMPANY ? Objects.equals(p.getCompanyId(), user.companyId()) : Objects.equals(p.getLecturerId(), user.id());
        if (!scoped) throw notFound();
    }
    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN"); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND"); }
    private static ApiException conflict(String code) { return new ApiException(HttpStatus.CONFLICT, code); }
    private static ObjectOptimisticLockingFailureException stale(Long id) { return new ObjectOptimisticLockingFailureException(Evaluation.class, id); }
    public record ScoreInput(Long criterionId, BigDecimal score, String comment) { }
    public record Input(Long id, Long version, String comments, List<ScoreInput> scores) { }
    public record ReopenInput(Long version, String reason) { }
    public record ScoreView(Long criterionId, BigDecimal score, String comment) { }
    public record CriterionView(Long id, String code, String label, BigDecimal score, String comment) { }
    public record View(Long id, EvaluationType type, String status, Long version, Long evaluatorId, String comments,
            Instant submittedAt, Instant reopenedAt, String reopenReason, boolean canEdit, boolean canReopen, List<CriterionView> criteria) { }
}
