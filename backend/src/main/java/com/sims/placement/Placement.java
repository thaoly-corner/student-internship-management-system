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

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private PlacementStatus status;

    @Column(name = "approved_at", nullable = false, updatable = false)
    private Instant approvedAt;

    @Column(name = "approved_by", nullable = false, updatable = false)
    private Long approvedBy;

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
