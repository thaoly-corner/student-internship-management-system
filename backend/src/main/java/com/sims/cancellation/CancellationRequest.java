package com.sims.cancellation;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/** Yêu cầu hủy thực tập (FR-77, PA-27): Open, then Accepted or Declined by the Coordinator. */
@Entity
@Table(name = "cancellation_request")
public class CancellationRequest {

    public static final String OPEN = "OPEN";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "placement_id", nullable = false, updatable = false)
    private Long placementId;

    @Column(name = "student_id", nullable = false, updatable = false)
    private Long studentId;

    @Column(nullable = false, updatable = false)
    private String reason;

    @Column(nullable = false, length = 10)
    private String status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decided_by")
    private Long decidedBy;

    @Column(name = "decision_note")
    private String decisionNote;

    @Version
    private long version;

    protected CancellationRequest() {
    }

    CancellationRequest(Long placementId, Long studentId, String reason, Instant at) {
        this.placementId = placementId;
        this.studentId = studentId;
        this.reason = reason;
        this.status = OPEN;
        this.createdAt = at;
    }

    void decide(boolean accepted, Long coordinatorId, String note, Instant at) {
        if (!OPEN.equals(status)) throw new IllegalStateException("REQUEST_NOT_OPEN");
        status = accepted ? "ACCEPTED" : "DECLINED";
        decidedBy = coordinatorId;
        decidedAt = at;
        decisionNote = note;
    }

    public Long getId() { return id; }
    public Long getPlacementId() { return placementId; }
    public Long getStudentId() { return studentId; }
    public String getReason() { return reason; }
    public String getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getDecidedAt() { return decidedAt; }
    public Long getDecidedBy() { return decidedBy; }
    public String getDecisionNote() { return decisionNote; }
    public long getVersion() { return version; }
}
