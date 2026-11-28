package com.sims.placement;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/**
 * Thực tập (SRS section 3, Placement). Born when an application is approved (FR-25): it takes the student, posting,
 * company and term of the application (FR-78), the posting's start date (PA-15) and, as its planned end date, the
 * posting's end date. The Lecturer may be empty (FR-75, "Cần phân công giảng viên"). Later transitions (start,
 * cancel, complete) arrive with M09 and M17.
 */
@Entity
@Table(name = "placement")
public class Placement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 20, updatable = false)
    private String code;

    @Column(name = "application_id", nullable = false, updatable = false)
    private Long applicationId;

    @Column(name = "student_id", nullable = false, updatable = false)
    private Long studentId;

    @Column(name = "posting_id", nullable = false, updatable = false)
    private Long postingId;

    @Column(name = "company_id", nullable = false, updatable = false)
    private Long companyId;

    @Column(name = "term_id", nullable = false, updatable = false)
    private Long termId;

    @Column(name = "lecturer_id")
    private Long lecturerId;

    @Column(name = "start_date", nullable = false, updatable = false)
    private LocalDate startDate;

    @Column(name = "planned_end_date", nullable = false)
    private LocalDate plannedEndDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "period_override", nullable = false, length = 10)
    private PeriodOverride periodOverride;

    @Column(name = "period_override_reason")
    private String periodOverrideReason;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private PlacementStatus status;

    @Column(name = "approved_at", nullable = false, updatable = false)
    private Instant approvedAt;

    @Column(name = "approved_by", nullable = false, updatable = false)
    private Long approvedBy;

    @Column(name = "cancelled_at")
    private Instant cancelledAt;

    @Column(name = "cancelled_by")
    private Long cancelledBy;

    @Column(name = "cancellation_reason")
    private String cancellationReason;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected Placement() {
    }

    static Placement fromApproval(String code, NewPlacement source, Long lecturerId, Long coordinatorId, Instant now) {
        Placement placement = new Placement();
        placement.code = code;
        placement.applicationId = source.applicationId();
        placement.studentId = source.studentId();
        placement.postingId = source.postingId();
        placement.companyId = source.companyId();
        placement.termId = source.termId();
        placement.startDate = source.startDate();
        placement.plannedEndDate = source.endDate();
        placement.lecturerId = lecturerId;
        placement.periodOverride = PeriodOverride.NONE;
        placement.status = PlacementStatus.APPROVED;
        placement.approvedAt = now;
        placement.approvedBy = coordinatorId;
        return placement;
    }

    /** lecturer_needed (SRS section 3.1): derived, true while no Lecturer is assigned. */
    public boolean isLecturerNeeded() {
        return lecturerId == null;
    }

    /** M09/FR-75: initial assignment only. Changing an existing Lecturer is a separate M14 workflow. */
    public void assignLecturer(Long id) {
        requireMutable();
        if (lecturerId != null) throw new IllegalStateException("LECTURER_ALREADY_ASSIGNED");
        lecturerId = java.util.Objects.requireNonNull(id);
    }

    /** FR-33 (Should, M14): replaces an assigned Lecturer; the previous one loses access (FR-31, PA-20). */
    public Long changeLecturer(Long id) {
        requireMutable();
        if (lecturerId == null) throw new IllegalStateException("NO_LECTURER_TO_CHANGE");
        if (lecturerId.equals(id)) throw new IllegalArgumentException("SAME_LECTURER");
        Long previous = lecturerId;
        lecturerId = java.util.Objects.requireNonNull(id);
        return previous;
    }

    /** FR-32: cancellation keeps the application and copied milestones as historical records. */
    public void cancel(Long actor, String reason, Instant now) {
        requireMutable();
        if (reason == null || reason.isBlank()) throw new IllegalArgumentException("reason required");
        status = PlacementStatus.CANCELLED;
        cancelledAt = now;
        cancelledBy = actor;
        cancellationReason = reason.strip();
    }

    void start() { if (status == PlacementStatus.APPROVED) status = PlacementStatus.IN_PROGRESS; }
    void complete(Instant now) { if (status == PlacementStatus.IN_PROGRESS) { status = PlacementStatus.COMPLETED; completedAt = now; } }
    void changeEndDate(LocalDate date) { requireMutable(); plannedEndDate = date; }
    void changeOverride(PeriodOverride value, String reason) { requireMutable(); periodOverride = value; periodOverrideReason = reason; }

    private void requireMutable() {
        if (!isActive()) throw new IllegalStateException("PLACEMENT_READ_ONLY");
    }

    /** Approved or In progress: neither Completed nor Cancelled, so the Student's work on it can still change. */
    public boolean isActive() {
        return status == PlacementStatus.APPROVED || status == PlacementStatus.IN_PROGRESS;
    }

    /** FR-58, PA-07: an override wins; otherwise the period has ended once today reaches the planned end date. */
    public boolean isPeriodEnded(LocalDate today) {
        return switch (periodOverride) {
            case ENDED -> true;
            case NOT_ENDED -> false;
            case NONE -> !today.isBefore(plannedEndDate);
        };
    }

    public Long getApprovedBy() { return approvedBy; }
    public Instant getCompletedAt() { return completedAt; }
    public Instant getCancelledAt() { return cancelledAt; }
    public Long getCancelledBy() { return cancelledBy; }
    public String getCancellationReason() { return cancellationReason; }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public Long getApplicationId() {
        return applicationId;
    }

    public Long getStudentId() {
        return studentId;
    }

    public Long getPostingId() {
        return postingId;
    }

    public Long getCompanyId() {
        return companyId;
    }

    public Long getTermId() {
        return termId;
    }

    public Long getLecturerId() {
        return lecturerId;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getPlannedEndDate() {
        return plannedEndDate;
    }

    public PeriodOverride getPeriodOverride() {
        return periodOverride;
    }

    public PlacementStatus getStatus() {
        return status;
    }

    public Instant getApprovedAt() {
        return approvedAt;
    }

    public long getVersion() {
        return version;
    }

    /** What an approval hands over to create the placement. */
    public record NewPlacement(Long applicationId, Long studentId, Long postingId, Long companyId, Long termId,
            LocalDate startDate, LocalDate endDate) {
    }
}
