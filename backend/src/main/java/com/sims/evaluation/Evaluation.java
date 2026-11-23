package com.sims.evaluation;

import java.time.Instant;
import jakarta.persistence.*;

@Entity
@Table(name = "evaluation")
public class Evaluation {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "placement_id", nullable = false, updatable = false) private Long placementId;
    @Enumerated(EnumType.STRING) @Column(nullable = false, updatable = false) private EvaluationType type;
    @Column(nullable = false) private String status = "DRAFT";
    @Column(name = "evaluator_id", nullable = false) private Long evaluatorId;
    private String comments;
    @Column(name = "submitted_at") private Instant submittedAt;
    @Column(name = "snapshot_source", length = 12) private String snapshotSource;
    @Column(name = "snapshot_revision", nullable = false) private int snapshotRevision;
    @Column(name = "reopened_at") private Instant reopenedAt;
    @Column(name = "reopened_by") private Long reopenedBy;
    @Column(name = "reopen_reason") private String reopenReason;
    @Column(name = "edit_token", nullable = false) private String editToken = java.util.UUID.randomUUID().toString();
    @Version private long version;
    protected Evaluation() { }
    Evaluation(Long placementId, EvaluationType type, Long evaluatorId) {
        this.placementId = placementId; this.type = type; this.evaluatorId = evaluatorId;
    }
    void edit(Long actor, String comments) { this.evaluatorId = actor; this.comments = comments; touch(); }
    void submit(Instant at) { this.status = "SUBMITTED"; this.submittedAt = at; this.snapshotSource = "CAPTURED"; this.snapshotRevision++; }
    void reopen(Long actor, String reason, Instant at) {
        this.status = "DRAFT"; this.submittedAt = null; this.reopenedAt = at;
        this.reopenedBy = actor; this.reopenReason = reason; touch();
    }
    private void touch() { editToken = java.util.UUID.randomUUID().toString(); }
    public int getSnapshotRevision() { return snapshotRevision; }
    public Long getId() { return id; }
    public Long getPlacementId() { return placementId; }
    public EvaluationType getType() { return type; }
    public String getStatus() { return status; }
    public Long getEvaluatorId() { return evaluatorId; }
    public String getComments() { return comments; }
    public Instant getSubmittedAt() { return submittedAt; }
    public Instant getReopenedAt() { return reopenedAt; }
    public Long getReopenedBy() { return reopenedBy; }
    public String getReopenReason() { return reopenReason; }
    public long getVersion() { return version; }
}
