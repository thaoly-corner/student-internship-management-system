package com.sims.application;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

import com.sims.posting.Posting;
import com.sims.user.AppUser;

/**
 * Đơn ứng tuyển (SRS section 3). The status model of SRS section 4 lives in the transition methods:
 * Pending → Approved / Rejected (the Coordinator, FR-25, FR-26, FR-29) or Withdrawn (the Student, FR-23).
 * Any other move throws IllegalApplicationTransition.
 */
@Entity
@Table(name = "application")
public class Application {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "student_id", nullable = false, updatable = false)
    private AppUser student;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "posting_id", nullable = false, updatable = false)
    private Posting posting;

    @Column(name = "submitted_at", nullable = false, updatable = false)
    private Instant submittedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private ApplicationStatus status;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decided_by")
    private Long decidedBy;

    @Column(name = "decision_note")
    private String decisionNote;

    @Column(name = "withdrawn_at")
    private Instant withdrawnAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected Application() {
    }

    /** FR-18: a new application starts Pending and records its submission date. */
    public static Application submit(AppUser student, Posting posting, Instant now) {
        Application application = new Application();
        application.student = student;
        application.posting = posting;
        application.status = ApplicationStatus.PENDING;
        application.submittedAt = now;
        return application;
    }

    /** FR-23 (Should): the Student withdraws a Pending application; the record is kept. */
    public void withdraw(Instant now) {
        requirePending();
        status = ApplicationStatus.WITHDRAWN;
        withdrawnAt = now;
    }

    /** FR-25 + FR-30: the Coordinator approves; decision date, user and optional note are recorded. */
    public void approve(Long coordinatorId, String note, Instant now) {
        decide(ApplicationStatus.APPROVED, coordinatorId, note, now);
    }

    /** FR-26 + FR-30: the Coordinator rejects, with an optional note. */
    public void reject(Long coordinatorId, String note, Instant now) {
        decide(ApplicationStatus.REJECTED, coordinatorId, note, now);
    }

    private void decide(ApplicationStatus outcome, Long coordinatorId, String note, Instant now) {
        requirePending();
        status = outcome;
        decidedBy = coordinatorId;
        decidedAt = now;
        decisionNote = note == null || note.isBlank() ? null : note.strip();
    }

    private void requirePending() {
        if (status != ApplicationStatus.PENDING) {
            throw new IllegalApplicationTransition();
        }
    }

    public boolean isPending() {
        return status == ApplicationStatus.PENDING;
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

    public AppUser getStudent() {
        return student;
    }

    public Posting getPosting() {
        return posting;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public ApplicationStatus getStatus() {
        return status;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public Long getDecidedBy() {
        return decidedBy;
    }

    public String getDecisionNote() {
        return decisionNote;
    }

    public Instant getWithdrawnAt() {
        return withdrawnAt;
    }

    public long getVersion() {
        return version;
    }

    /** The application is no longer Pending, so it cannot be decided or withdrawn. */
    public static class IllegalApplicationTransition extends RuntimeException {
        IllegalApplicationTransition() {
            super("application is not pending");
        }
    }
}
