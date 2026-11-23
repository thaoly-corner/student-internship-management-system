package com.sims.placement;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import java.time.*;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import com.sims.audit.AuditService;
import com.sims.evaluation.*;
import com.sims.finalreport.*;

class CompletionServiceTest {
    final PlacementRepository placements = mock(PlacementRepository.class);
    final FinalReportRepository reports = mock(FinalReportRepository.class);
    final EvaluationRepository evaluations = mock(EvaluationRepository.class);
    final PlacementQueryService scope = mock(PlacementQueryService.class);
    final AuditService audit = mock(AuditService.class);
    final LocalDate start = LocalDate.of(2026, 1, 1), end = LocalDate.of(2026, 2, 1);

    Placement placement() {
        Placement p = Placement.fromApproval("TT-TEST", new Placement.NewPlacement(1L, 2L, 3L, 4L, 5L, start, end), 6L, 7L, Instant.EPOCH);
        ReflectionTestUtils.setField(p, "id", 1L);
        return p;
    }
    CompletionService service(LocalDate date) {
        Clock clock = Clock.fixed(date.atStartOfDay(ZoneId.of("Asia/Ho_Chi_Minh")).toInstant(), ZoneId.of("Asia/Ho_Chi_Minh"));
        return new CompletionService(placements, reports, evaluations, scope, audit, clock);
    }
    void submitted(EvaluationType type) {
        Evaluation evaluation = mock(Evaluation.class);
        when(evaluation.getStatus()).thenReturn("SUBMITTED");
        when(evaluations.findByPlacementIdAndType(1L, type)).thenReturn(Optional.of(evaluation));
    }
    @Test void endDateBoundaryUsesWorkingAssumptionIncludingEndDate() {
        Placement p = placement();
        when(scope.requireVisible(null, 1L)).thenReturn(p);
        assertThat(service(end.minusDays(1)).summary(null, 1L).periodEnded()).isFalse();
        assertThat(service(end).summary(null, 1L).periodEnded()).isTrue();
        assertThat(service(end.plusDays(1)).summary(null, 1L).periodEnded()).isTrue();
        p.changeOverride(PeriodOverride.NOT_ENDED, "test");
        assertThat(service(end.plusDays(1)).summary(null, 1L).periodEnded()).isFalse();
        p.changeOverride(PeriodOverride.ENDED, "test");
        assertThat(service(end.minusDays(1)).summary(null, 1L).periodEnded()).isTrue();
        p.changeOverride(PeriodOverride.NONE, "test");
        assertThat(service(end.minusDays(1)).summary(null, 1L).periodEnded()).isFalse();
    }
    @Test void everyPrerequisiteRequiredAndCompletionIsIdempotent() {
        Placement p = placement(); p.start();
        CompletionService service = service(end);
        service.processLocked(p);
        assertThat(p.getStatus()).isEqualTo(PlacementStatus.IN_PROGRESS);
        when(reports.findFirstByPlacementIdOrderByVersionDesc(1L)).thenReturn(Optional.of(mock(FinalReport.class)));
        service.processLocked(p);
        assertThat(p.getStatus()).isEqualTo(PlacementStatus.IN_PROGRESS);
        submitted(EvaluationType.COMPANY);
        service.processLocked(p);
        assertThat(p.getStatus()).isEqualTo(PlacementStatus.IN_PROGRESS);
        submitted(EvaluationType.LECTURER);
        service.processLocked(p); service.processLocked(p);
        assertThat(p.getStatus()).isEqualTo(PlacementStatus.COMPLETED);
        verify(audit, times(1)).record(isNull(), eq("PLACEMENT_COMPLETED"), eq("placement"), eq(1L), isNull(), any(), any());
    }
    @Test void startsAtStartDateAndCancelledDoesNotTransition() {
        Placement p = placement();
        service(start.minusDays(1)).processLocked(p);
        assertThat(p.getStatus()).isEqualTo(PlacementStatus.APPROVED);
        service(start).processLocked(p);
        assertThat(p.getStatus()).isEqualTo(PlacementStatus.IN_PROGRESS);
        p.cancel(7L, "test", Instant.EPOCH);
        service(end.plusDays(1)).processLocked(p);
        assertThat(p.getStatus()).isEqualTo(PlacementStatus.CANCELLED);
    }
    @Test void submittedDocumentsDoNotCompleteBeforeTheEndDate() {
        Placement p = placement(); p.start();
        when(reports.findFirstByPlacementIdOrderByVersionDesc(1L)).thenReturn(Optional.of(mock(FinalReport.class)));
        submitted(EvaluationType.COMPANY); submitted(EvaluationType.LECTURER);
        service(end.minusDays(1)).processLocked(p);
        assertThat(p.getStatus()).isEqualTo(PlacementStatus.IN_PROGRESS);
        verify(audit, never()).record(isNull(), eq("PLACEMENT_COMPLETED"), anyString(), anyLong(), isNull(), any(), any());
    }

}
