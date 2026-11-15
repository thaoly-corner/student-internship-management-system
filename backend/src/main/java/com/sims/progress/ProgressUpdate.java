package com.sims.progress;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/** Báo cáo tiến độ (FR-40): one reporting week of one placement, written by its Student. */
@Entity
@Table(name = "progress_update")
public class ProgressUpdate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "placement_id", nullable = false, updatable = false)
    private Long placementId;

    @Column(name = "week_start", nullable = false, updatable = false)
    private LocalDate weekStart;

    @Column(name = "completed_work", nullable = false)
    private String completedWork;

    @Column(nullable = false)
    private String blockers;

    @Column(name = "next_steps", nullable = false)
    private String nextSteps;

    @Column(name = "submitted_at", nullable = false, updatable = false)
    private Instant submittedAt;

    @Column(name = "submitted_by", nullable = false, updatable = false)
    private Long submittedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected ProgressUpdate() {
    }

    ProgressUpdate(Long placementId, LocalDate weekStart, Content content, Long studentId, Instant at) {
        this.placementId = placementId;
        this.weekStart = weekStart;
        this.submittedBy = studentId;
        this.submittedAt = at;
        apply(content);
    }

    void apply(Content content) {
        completedWork = content.completedWork();
        blockers = content.blockers();
        nextSteps = content.nextSteps();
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

    public Long getId() { return id; }
    public Long getPlacementId() { return placementId; }
    public LocalDate getWeekStart() { return weekStart; }
    public String getCompletedWork() { return completedWork; }
    public String getBlockers() { return blockers; }
    public String getNextSteps() { return nextSteps; }
    public Instant getSubmittedAt() { return submittedAt; }
    public Instant getUpdatedAt() { return updatedAt; }
    public long getVersion() { return version; }

    record Content(String completedWork, String blockers, String nextSteps) { }
}
