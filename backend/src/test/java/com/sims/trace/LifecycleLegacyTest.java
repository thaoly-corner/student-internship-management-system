package com.sims.trace;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sims.application.*;
import com.sims.audit.*;
import com.sims.cancellation.CancellationRequestRepository;
import com.sims.evaluation.*;
import com.sims.finalreport.*;
import com.sims.milestone.MilestoneRepository;
import com.sims.placement.*;
import com.sims.progress.*;
import com.sims.security.SimsUserDetails;
import com.sims.user.*;
class LifecycleLegacyTest {
    @Test void derivesOnlyEvidenceAvailableWhenAuditIsMissing() {
        var scope=mock(PlacementQueryService.class); var placements=mock(PlacementRepository.class); var apps=mock(ApplicationRepository.class); var audit=mock(AuditService.class);
        var users=mock(AppUserRepository.class); var reports=mock(FinalReportRepository.class); var milestones=mock(MilestoneRepository.class);
        var progress=mock(ProgressUpdateRepository.class); var requests=mock(CancellationRequestRepository.class); var comments=mock(LecturerCommentRepository.class);
        var evaluations=mock(EvaluationRepository.class); var scores=mock(EvaluationScoreRepository.class); var criteria=mock(EvaluationSubmissionCriterionRepository.class);
        var user=mock(SimsUserDetails.class); var placement=mock(Placement.class); var app=mock(Application.class); var report=mock(FinalReport.class);
        Instant a=Instant.parse("2026-01-01T00:00:00Z"), b=a.plusSeconds(60), c=b.plusSeconds(60);
        when(user.role()).thenReturn(Role.STUDENT); when(user.id()).thenReturn(2L); when(placement.getStudentId()).thenReturn(2L); when(placements.findById(5L)).thenReturn(Optional.of(placement));
        when(placement.getApplicationId()).thenReturn(7L); when(placement.getApprovedAt()).thenReturn(b);
        when(apps.findById(7L)).thenReturn(Optional.of(app)); when(app.getSubmittedAt()).thenReturn(a);
        when(report.getId()).thenReturn(9L); when(report.getVersion()).thenReturn(1); when(report.getSubmittedAt()).thenReturn(c);
        when(reports.findByPlacementIdOrderByVersionDesc(5L)).thenReturn(List.of(report));
        var service=new LifecycleService(scope,placements,apps,audit,users,reports,milestones,progress,requests,comments,evaluations,scores,criteria,new ObjectMapper(),mock(com.sims.student.StudentProfileRepository.class),mock(com.sims.files.StoredFileRepository.class),mock(com.sims.term.TermRepository.class));
        var events=service.trace(user,5L);
        assertThat(events).extracting(LifecycleService.Event::action).containsExactly("APPLICATION_SUBMITTED","PLACEMENT_CREATED","FINAL_REPORT_SUBMITTED");
    }
    @Test void includesPreviouslySubmittedScoreAfterCriterionIsDeactivated() {
        var scope=mock(PlacementQueryService.class); var placements=mock(PlacementRepository.class); var apps=mock(ApplicationRepository.class);
        var audit=mock(AuditService.class); var users=mock(AppUserRepository.class); var reports=mock(FinalReportRepository.class);
        var milestones=mock(MilestoneRepository.class); var progress=mock(ProgressUpdateRepository.class); var requests=mock(CancellationRequestRepository.class);
        var comments=mock(LecturerCommentRepository.class); var evaluations=mock(EvaluationRepository.class); var scores=mock(EvaluationScoreRepository.class);
        var criteria=mock(EvaluationSubmissionCriterionRepository.class); var user=mock(SimsUserDetails.class); var placement=mock(Placement.class);
        when(user.role()).thenReturn(Role.STUDENT); when(user.id()).thenReturn(2L); when(placement.getStudentId()).thenReturn(2L);
        when(placement.getStatus()).thenReturn(PlacementStatus.COMPLETED); when(placements.findById(5L)).thenReturn(Optional.of(placement));
        var company=mock(Evaluation.class); var lecturer=mock(Evaluation.class);
        when(company.getStatus()).thenReturn("SUBMITTED"); when(company.getId()).thenReturn(10L); when(company.getSnapshotRevision()).thenReturn(1);
        when(lecturer.getStatus()).thenReturn("SUBMITTED"); when(lecturer.getId()).thenReturn(11L); when(lecturer.getSnapshotRevision()).thenReturn(1);
        when(evaluations.findByPlacementIdAndType(5L,EvaluationType.COMPANY)).thenReturn(Optional.of(company));
        when(evaluations.findByPlacementIdAndType(5L,EvaluationType.LECTURER)).thenReturn(Optional.of(lecturer));
        var active=mock(EvaluationSubmissionCriterion.class); when(active.getCriterionId()).thenReturn(100L);
        var inactiveSnapshot=mock(EvaluationSubmissionCriterion.class); when(inactiveSnapshot.getCriterionId()).thenReturn(101L);
        when(criteria.findByEvaluationIdAndSubmissionRevisionOrderBySortOrderAscIdAsc(10L,1)).thenReturn(List.of(active,inactiveSnapshot));
        when(criteria.findByEvaluationIdAndSubmissionRevisionOrderBySortOrderAscIdAsc(11L,1)).thenReturn(List.of(active));
        var high=mock(EvaluationScore.class); when(high.getCriterionId()).thenReturn(100L); when(high.getScore()).thenReturn(new java.math.BigDecimal("10.0"));
        var inactive=mock(EvaluationScore.class); when(inactive.getCriterionId()).thenReturn(101L); when(inactive.getScore()).thenReturn(new java.math.BigDecimal("6.0"));
        when(scores.findByEvaluationId(10L)).thenReturn(List.of(high,inactive)); when(scores.findByEvaluationId(11L)).thenReturn(List.of(high));
        var service=new LifecycleService(scope,placements,apps,audit,users,reports,milestones,progress,requests,comments,evaluations,scores,criteria,new ObjectMapper(),mock(com.sims.student.StudentProfileRepository.class),mock(com.sims.files.StoredFileRepository.class),mock(com.sims.term.TermRepository.class));
        var result=service.result(user,5L);
        assertThat(result.companyMean()).isEqualByComparingTo("8.00");
        assertThat(result.overall()).isEqualByComparingTo("9.0");
    }

}
