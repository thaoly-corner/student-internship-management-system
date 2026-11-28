package com.sims.trace;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.application.ApplicationRepository;
import com.sims.audit.AuditLog;
import com.sims.audit.AuditService;
import com.sims.common.error.ApiException;
import com.sims.cancellation.CancellationRequestRepository;
import com.sims.evaluation.*;
import com.sims.finalreport.FinalReportRepository;
import com.sims.milestone.MilestoneRepository;
import com.sims.placement.*;
import com.sims.progress.*;
import com.sims.security.SimsUserDetails;
import com.sims.user.*;

@Service
public class LifecycleService {
    private final PlacementQueryService scope;
    private final PlacementRepository placements;
    private final ApplicationRepository applications;
    private final AuditService audit;
    private final AppUserRepository users;
    private final FinalReportRepository reports;
    private final MilestoneRepository milestones;
    private final ProgressUpdateRepository progress;
    private final CancellationRequestRepository requests;
    private final LecturerCommentRepository comments;
    private final EvaluationRepository evaluations;
    private final EvaluationScoreRepository scores;
    private final EvaluationSubmissionCriterionRepository snapshots;
    private final ObjectMapper json;
    private final com.sims.student.StudentProfileRepository profiles;
    private final com.sims.files.StoredFileRepository storedFiles;
    private final com.sims.term.TermRepository terms;
    public LifecycleService(PlacementQueryService scope, PlacementRepository placements, ApplicationRepository applications, AuditService audit,
            AppUserRepository users, FinalReportRepository reports, MilestoneRepository milestones,
            ProgressUpdateRepository progress, CancellationRequestRepository requests, LecturerCommentRepository comments, EvaluationRepository evaluations,
            EvaluationScoreRepository scores, EvaluationSubmissionCriterionRepository snapshots, ObjectMapper json,
            com.sims.student.StudentProfileRepository profiles, com.sims.files.StoredFileRepository storedFiles,
            com.sims.term.TermRepository terms) {
        this.terms=terms;
        this.scope=scope; this.placements=placements; this.applications=applications; this.audit=audit; this.users=users; this.reports=reports;
        this.milestones=milestones; this.progress=progress; this.requests=requests; this.comments=comments; this.evaluations=evaluations;
        this.scores=scores; this.snapshots=snapshots; this.json=json; this.profiles=profiles; this.storedFiles=storedFiles;
    }
    public record Event(String id, String action, Instant at, String actor) { }
    private record Raw(String id, String action, Instant at, Long actor) { }
    public record Result(BigDecimal companyMean, BigDecimal lecturerMean, BigDecimal overall) { }
    /** {@code termOpen}: the X-03 page of a Student reads the placement itself, which is limited to Open terms (FR-80). */
    public record StudentPlacement(Long id, String code, PlacementStatus status, boolean termOpen) { }
    @Transactional(readOnly=true)
    public List<StudentPlacement> studentPlacements(SimsUserDetails user) {
        if (user==null || user.role()!=Role.STUDENT) throw new ApiException(HttpStatus.FORBIDDEN,"FORBIDDEN");
        return placements.findByStudentIdOrderByApprovedAtDescIdDesc(user.id()).stream()
                .map(p -> new StudentPlacement(p.getId(),p.getCode(),p.getStatus(),
                        terms.findById(p.getTermId()).orElseThrow().isOpen())).toList();
    }

    @Transactional(readOnly=true)
    public List<Event> trace(SimsUserDetails user, Long id) {
        Placement p=visible(user,id);
        List<Raw> entries=new ArrayList<>();
        Set<String> known=new HashSet<>();
        if (user.role()!=Role.COMPANY) {
            var app=applications.findById(p.getApplicationId()).orElse(null);
            var history=audit.history("application",p.getApplicationId());
            for (AuditLog row:history) if (Set.of("APPLICATION_SUBMITTED","APPLICATION_APPROVED").contains(row.getAction())) {
                entries.add(raw(row)); known.add(row.getAction());
            }
            if (app!=null && app.getSubmittedAt()!=null && !known.contains("APPLICATION_SUBMITTED"))
                entries.add(new Raw("application-submitted","APPLICATION_SUBMITTED",app.getSubmittedAt(),p.getStudentId()));
            if (app!=null && app.getDecidedAt()!=null && !known.contains("APPLICATION_APPROVED"))
                entries.add(new Raw("application-approved","APPLICATION_APPROVED",app.getDecidedAt(),app.getDecidedBy()));
        }
        Set<String> evidence=new HashSet<>();
        var placementHistory = audit.history("placement",id);
        var requestRows = user.role()==Role.COMPANY ? java.util.List.<com.sims.cancellation.CancellationRequest>of() : requests.findByPlacementIdOrderByCreatedAtDescIdDesc(id);
        boolean accepted = user.role()!=Role.COMPANY && (placementHistory.stream().anyMatch(row -> row.getAction().equals("CANCELLATION_REQUEST_ACCEPTED")) || requestRows.stream().anyMatch(r -> r.getStatus().equals("ACCEPTED")));
        for (AuditLog row:placementHistory) {
            if (accepted && row.getAction().equals("PLACEMENT_CANCELLED")) continue;
            String action=row.getAction(); JsonNode value=parse(row.getNewValue());
            if (!visible(user.role(),action,value)) continue;
            entries.add(raw(row)); known.add(action);
            String key=switch(action) {
                case "FINAL_REPORT_SUBMITTED", "FINAL_REPORT_RESUBMITTED" -> "report:"+value.path("reportId").asText();
                case "MILESTONE_COMPLETED" -> "milestone:"+value.path("milestoneId").asText();
                case "PROGRESS_UPDATE_SUBMITTED" -> "progress:"+value.path("progressUpdateId").asText();
                case "PROGRESS_COMMENT_ADDED" -> "comment:"+value.path("commentId").asText();
                case "CANCELLATION_REQUESTED" -> "request:"+value.path("requestId").asText();
                case "CANCELLATION_REQUEST_ACCEPTED", "CANCELLATION_REQUEST_DECLINED" -> "decision:"+value.path("requestId").asText();
                case "EVALUATION_SUBMITTED" -> "evaluation:"+value.path("evaluationId").asText();
                default -> "";
            };
            if (!key.endsWith(":")) evidence.add(key);
        }
        if (!known.contains("PLACEMENT_CREATED") && p.getApprovedAt()!=null)
            entries.add(new Raw("placement-created","PLACEMENT_CREATED",p.getApprovedAt(),p.getApprovedBy()));
        if (!known.contains("PLACEMENT_COMPLETED") && p.getCompletedAt()!=null)
            entries.add(new Raw("placement-completed","PLACEMENT_COMPLETED",p.getCompletedAt(),null));
        if (!accepted && !known.contains("PLACEMENT_CANCELLED") && p.getCancelledAt()!=null)
            entries.add(new Raw("placement-cancelled","PLACEMENT_CANCELLED",p.getCancelledAt(),p.getCancelledBy()));
        if (user.role()!=Role.COMPANY) {
            requestRows.forEach(r -> {
                if (!evidence.contains("request:"+r.getId())) entries.add(new Raw("request-"+r.getId(),"CANCELLATION_REQUESTED",r.getCreatedAt(),r.getStudentId()));
                if (r.getDecidedAt()!=null && !evidence.contains("decision:"+r.getId())) entries.add(new Raw("decision-"+r.getId(),r.getStatus().equals("ACCEPTED")?"CANCELLATION_REQUEST_ACCEPTED":"CANCELLATION_REQUEST_DECLINED",r.getDecidedAt(),r.getDecidedBy()));
            });
            reports.findByPlacementIdOrderByVersionDesc(id).forEach(r -> {
                if (!evidence.contains("report:"+r.getId())) entries.add(new Raw("report-"+r.getId(), r.getVersion()==1?"FINAL_REPORT_SUBMITTED":"FINAL_REPORT_RESUBMITTED",r.getSubmittedAt(),r.getSubmittedBy()));
            });
            milestones.findByPlacementIdOrderBySortOrderAscIdAsc(id).forEach(m -> {
                if (m.getCompletedAt()!=null && !evidence.contains("milestone:"+m.getId())) entries.add(new Raw("milestone-"+m.getId(),"MILESTONE_COMPLETED",m.getCompletedAt(),m.getCompletedBy()));
            });
            var updates=progress.findByPlacementIdOrderByWeekStartDesc(id);
            updates.forEach(u -> { if (!evidence.contains("progress:"+u.getId())) entries.add(new Raw("progress-"+u.getId(),"PROGRESS_UPDATE_SUBMITTED",u.getSubmittedAt(),p.getStudentId())); });
            if (!updates.isEmpty()) comments.findByProgressUpdateIdIn(updates.stream().map(ProgressUpdate::getId).toList()).forEach(c -> {
                if (!evidence.contains("comment:"+c.getId())) entries.add(new Raw("comment-"+c.getId(),"PROGRESS_COMMENT_ADDED",c.getCreatedAt(),c.getLecturerId()));
            });
        }
        for (var type:EvaluationType.values()) {
            if (user.role()==Role.COMPANY && type!=EvaluationType.COMPANY) continue;
            evaluations.findByPlacementIdAndType(id,type).filter(e -> "SUBMITTED".equals(e.getStatus()) && e.getSubmittedAt()!=null).ifPresent(e -> {
                if (!evidence.contains("evaluation:"+e.getId())) entries.add(new Raw("evaluation-"+e.getId(),"EVALUATION_SUBMITTED",e.getSubmittedAt(),e.getEvaluatorId()));
            });
        }
        entries.sort(Comparator.comparing(Raw::at).thenComparing(Raw::id));
        Map<Long,String> names=new HashMap<>();
        users.findAllById(entries.stream().map(Raw::actor).filter(Objects::nonNull).distinct().toList()).forEach(u -> names.put(u.getId(),u.getFullName()));
        return entries.stream().map(e -> new Event(e.id(),e.action(),e.at(),e.actor()==null?"Hệ thống":names.get(e.actor()))).toList();
    }
    public record StudentStep(String fullName, String studentCode, String className) { }
    public record ApplicationStep(Instant submittedAt, Instant decidedAt, String decidedBy) { }
    public record ApprovedStep(String code, Instant approvedAt, String approvedBy, String company, String posting,
            String lecturer, java.time.LocalDate startDate, java.time.LocalDate plannedEndDate) { }
    public record ProgressStep(int updates, int comments, int milestonesCompleted, int milestonesTotal) { }
    public record ReportStep(Integer currentVersion, Instant submittedAt, Long fileId, String fileName) { }
    public record EvaluationStep(String status, Instant submittedAt) { }
    public record OutcomeStep(PlacementStatus status, Instant completedAt, Instant cancelledAt, String cancelledBy, String cancellationReason) { }
    /**
     * X-03 LifecycleTrace (FR-64, PAGE-LAYOUTS X-03): one entry per step, scoped on the server. A null step is not
     * rendered. Company users get only the summary steps and their own evaluation; the Student, the assigned Lecturer
     * and the Coordinator get every step. No step carries a score or an evaluation comment (PA-13).
     */
    public record Steps(StudentStep student, ApplicationStep application, ApprovedStep approved, ProgressStep progress,
            ReportStep report, EvaluationStep companyEvaluation, EvaluationStep lecturerEvaluation, OutcomeStep outcome) { }

    @Transactional(readOnly=true)
    public Steps steps(SimsUserDetails user, Long id) {
        Placement p=visible(user,id);
        boolean company=user.role()==Role.COMPANY;
        var app=applications.findById(p.getApplicationId()).orElse(null);
        String posting=app==null?null:app.getPosting().getTitle();
        String companyName=app==null?null:app.getPosting().getCompany().getName();
        ApprovedStep approved=new ApprovedStep(p.getCode(),p.getApprovedAt(),name(p.getApprovedBy()),companyName,posting,
                name(p.getLecturerId()),p.getStartDate(),p.getPlannedEndDate());
        EvaluationStep companyEvaluation=evaluationStep(user,id,EvaluationType.COMPANY);
        boolean cancelled=p.getStatus()==PlacementStatus.CANCELLED;
        OutcomeStep outcome=new OutcomeStep(p.getStatus(),p.getCompletedAt(),p.getCancelledAt(),
                company||!cancelled?null:name(p.getCancelledBy()),company||!cancelled?null:p.getCancellationReason());
        if (company) return new Steps(null,null,approved,null,null,companyEvaluation,null,outcome);

        var student=users.findById(p.getStudentId()).orElseThrow();
        var profile=profiles.findById(p.getStudentId()).orElse(null);
        StudentStep studentStep=new StudentStep(student.getFullName(),profile==null?null:profile.getStudentCode(),profile==null?null:profile.getClassName());
        ApplicationStep application=app==null?null:new ApplicationStep(app.getSubmittedAt(),app.getDecidedAt(),name(app.getDecidedBy()));
        var updates=progress.findByPlacementIdOrderByWeekStartDesc(id);
        int commentCount=updates.isEmpty()?0:comments.findByProgressUpdateIdIn(updates.stream().map(ProgressUpdate::getId).toList()).size();
        var items=milestones.findByPlacementIdOrderBySortOrderAscIdAsc(id);
        ProgressStep progressStep=new ProgressStep(updates.size(),commentCount,(int) items.stream().filter(m -> m.getCompletedAt()!=null).count(),items.size());
        ReportStep report=reports.findFirstByPlacementIdOrderByVersionDesc(id).map(r -> {
            var file=storedFiles.findById(r.getStoredFileId()).orElse(null);
            return new ReportStep(r.getVersion(),r.getSubmittedAt(),file==null?null:file.getId(),file==null?null:file.getOriginalName());
        }).orElse(new ReportStep(null,null,null,null));
        return new Steps(studentStep,application,approved,progressStep,report,companyEvaluation,evaluationStep(user,id,EvaluationType.LECTURER),outcome);
    }

    /**
     * NONE, DRAFT or SUBMITTED. A Draft is shown only to the Coordinator and to the evaluating party itself; everyone
     * else sees it as not submitted, because a Draft does not count as present (FR-55).
     */
    private EvaluationStep evaluationStep(SimsUserDetails user, Long id, EvaluationType type) {
        var evaluation=evaluations.findByPlacementIdAndType(id,type).orElse(null);
        if (evaluation==null) return new EvaluationStep("NONE",null);
        if ("SUBMITTED".equals(evaluation.getStatus())) return new EvaluationStep("SUBMITTED",evaluation.getSubmittedAt());
        boolean own=(type==EvaluationType.COMPANY && user.role()==Role.COMPANY) || (type==EvaluationType.LECTURER && user.role()==Role.LECTURER);
        return new EvaluationStep(own || user.role()==Role.COORDINATOR ? "DRAFT" : "NONE",null);
    }

    private String name(Long userId) {
        return userId==null?null:users.findById(userId).map(AppUser::getFullName).orElse(null);
    }

    private Placement visible(SimsUserDetails user, Long id) {
        if (user!=null && user.role()==Role.STUDENT) {
            Placement p=placements.findById(id).orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND"));
            if (!Objects.equals(p.getStudentId(),user.id())) throw new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND");
            return p;
        }
        return scope.requireVisible(user,id);
    }
    private static Raw raw(AuditLog row) { return new Raw("audit-"+row.getId(),row.getAction(),row.getAt(),row.getActorId()); }
    private JsonNode parse(String value) {
        try { return value==null?json.createObjectNode():json.readTree(value); }
        catch (Exception ex) { return json.createObjectNode(); }
    }
    private static boolean visible(Role role,String action,JsonNode value) {
        if (role==Role.COORDINATOR) return Set.of("PLACEMENT_CREATED","PLACEMENT_STARTED","PLACEMENT_COMPLETED","PLACEMENT_CANCELLED","LECTURER_ASSIGNED","LECTURER_CHANGED","CANCELLATION_REQUESTED","CANCELLATION_REQUEST_ACCEPTED","CANCELLATION_REQUEST_DECLINED","MILESTONE_COMPLETED","MILESTONE_ADDED","MILESTONE_UPDATED","MILESTONE_REMOVED","PROGRESS_UPDATE_SUBMITTED","PROGRESS_UPDATE_EDITED","PROGRESS_COMMENT_ADDED","FINAL_REPORT_SUBMITTED","FINAL_REPORT_RESUBMITTED","EVALUATION_DRAFT_CREATED","EVALUATION_SUBMITTED","EVALUATION_REOPENED","LECTURER_EVALUATION_DRAFT_VOIDED","PLACEMENT_END_DATE_CHANGED","PLACEMENT_PERIOD_OVERRIDE_CHANGED").contains(action);
        if (role==Role.COMPANY) return Set.of("PLACEMENT_CREATED","PLACEMENT_STARTED","PLACEMENT_COMPLETED","PLACEMENT_CANCELLED").contains(action) || (action.equals("EVALUATION_SUBMITTED") && value.path("type").asText().equals("COMPANY"));
        return Set.of("PLACEMENT_CREATED","PLACEMENT_STARTED","PLACEMENT_COMPLETED","PLACEMENT_CANCELLED","LECTURER_ASSIGNED","LECTURER_CHANGED","CANCELLATION_REQUESTED","CANCELLATION_REQUEST_ACCEPTED","CANCELLATION_REQUEST_DECLINED","MILESTONE_COMPLETED","MILESTONE_ADDED","MILESTONE_UPDATED","MILESTONE_REMOVED","PROGRESS_UPDATE_SUBMITTED","PROGRESS_UPDATE_EDITED","PROGRESS_COMMENT_ADDED","FINAL_REPORT_SUBMITTED","FINAL_REPORT_RESUBMITTED","EVALUATION_SUBMITTED").contains(action);
    }
    /**
     * FR-63 ScoreSummary on X-03 and S-09: the own Student, the assigned Lecturer and the Coordinator, only once the
     * placement is Completed (PA-13). Company users are refused: their X-03 view is limited to the summary steps and
     * their own evaluation (PAGE-LAYOUTS X-03, FR-64), so they do not see the Lecturer score or the overall result.
     */
    @Transactional(readOnly=true)
    public Result result(SimsUserDetails user,Long id) {
        if (user==null || user.role()==Role.COMPANY) throw new ApiException(HttpStatus.FORBIDDEN,"FORBIDDEN");
        Placement p=completed(user,id);
        var company=values(id,EvaluationType.COMPANY); var lecturer=values(id,EvaluationType.LECTURER);
        return calculate(company,lecturer);
    }

    public record CriterionResult(String code, String label, BigDecimal score, String comment) { }
    public record EvaluationResult(EvaluationType type, Instant submittedAt, String comments, List<CriterionResult> criteria) { }

    /** FR-57 (S-09, Should): the own Student sees both submitted evaluations, scores and comments, after Completed only. */
    @Transactional(readOnly=true)
    public List<EvaluationResult> evaluations(SimsUserDetails user,Long id) {
        if (user==null || user.role()!=Role.STUDENT) throw new ApiException(HttpStatus.FORBIDDEN,"FORBIDDEN");
        completed(user,id);
        return List.of(evaluation(id,EvaluationType.COMPANY),evaluation(id,EvaluationType.LECTURER));
    }

    private Placement completed(SimsUserDetails user,Long id) {
        Placement p=visible(user,id);
        if (p.getStatus()!=PlacementStatus.COMPLETED) throw new ApiException(HttpStatus.CONFLICT,"RESULT_NOT_AVAILABLE");
        return p;
    }

    /** The criteria come from the submission snapshot, so a later change to the criteria list does not alter a result. */
    private EvaluationResult evaluation(Long id,EvaluationType type) {
        Evaluation evaluation=evaluations.findByPlacementIdAndType(id,type).filter(e -> "SUBMITTED".equals(e.getStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT,"RESULT_NOT_AVAILABLE"));
        var byCriterion=new HashMap<Long,EvaluationScore>();
        scores.findByEvaluationId(evaluation.getId()).forEach(row -> byCriterion.put(row.getCriterionId(),row));
        var rows=snapshots.findByEvaluationIdAndSubmissionRevisionOrderBySortOrderAscIdAsc(evaluation.getId(),evaluation.getSnapshotRevision()).stream()
                .map(c -> { var score=byCriterion.get(c.getCriterionId());
                    return new CriterionResult(c.getCode(),c.getLabel(),score==null?null:score.getScore(),score==null?null:score.getComment()); })
                .toList();
        return new EvaluationResult(type,evaluation.getSubmittedAt(),evaluation.getComments(),rows);
    }
    public static Result calculate(List<BigDecimal> company,List<BigDecimal> lecturer) {
        if (company.isEmpty() || lecturer.isEmpty() || company.contains(null) || lecturer.contains(null))
            throw new ApiException(HttpStatus.CONFLICT,"RESULT_NOT_AVAILABLE");
        BigDecimal cs=company.stream().reduce(BigDecimal.ZERO,BigDecimal::add), ls=lecturer.stream().reduce(BigDecimal.ZERO,BigDecimal::add);
        BigDecimal cn=BigDecimal.valueOf(company.size()), ln=BigDecimal.valueOf(lecturer.size());
        BigDecimal numerator=cs.multiply(ln).add(ls.multiply(cn));
        BigDecimal denominator=cn.multiply(ln).multiply(BigDecimal.valueOf(2));
        BigDecimal overall=numerator.divide(denominator,1,RoundingMode.HALF_UP);
        return new Result(cs.divide(cn,1,RoundingMode.HALF_UP),ls.divide(ln,1,RoundingMode.HALF_UP),overall);
    }

    private List<BigDecimal> values(Long id,EvaluationType type) {
        Evaluation evaluation=evaluations.findByPlacementIdAndType(id,type).filter(e -> "SUBMITTED".equals(e.getStatus()))
                .orElseThrow(() -> new ApiException(HttpStatus.CONFLICT,"RESULT_NOT_AVAILABLE"));
        var rows=scores.findByEvaluationId(evaluation.getId());
        var required=snapshots.findByEvaluationIdAndSubmissionRevisionOrderBySortOrderAscIdAsc(evaluation.getId(), evaluation.getSnapshotRevision());
        var byCriterion=new HashMap<Long,BigDecimal>();
        rows.forEach(row -> byCriterion.put(row.getCriterionId(),row.getScore()));
        if (required.isEmpty() || rows.size()!=required.size() || required.stream().anyMatch(c -> byCriterion.get(c.getCriterionId())==null))
            throw new ApiException(HttpStatus.CONFLICT,"RESULT_NOT_AVAILABLE");
        return required.stream().map(c -> byCriterion.get(c.getCriterionId())).toList();
    }

}
