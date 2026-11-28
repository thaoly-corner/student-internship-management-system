package com.sims.finalreport;

import java.time.Instant;
import jakarta.persistence.*;

@Entity
@Table(name = "final_report")
public class FinalReport {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) private Long id;
    @Column(name = "placement_id", nullable = false, updatable = false) private Long placementId;
    @Column(name = "stored_file_id", nullable = false, updatable = false) private Long storedFileId;
    @Column(nullable = false, updatable = false) private int version;
    @Column(name = "submitted_at", nullable = false, updatable = false) private Instant submittedAt;
    @Column(name = "submitted_by", nullable = false, updatable = false) private Long submittedBy;
    protected FinalReport() { }
    FinalReport(Long placementId, Long storedFileId, int version, Instant submittedAt, Long submittedBy) {
        this.placementId = placementId; this.storedFileId = storedFileId; this.version = version;
        this.submittedAt = submittedAt; this.submittedBy = submittedBy;
    }
    public Long getId() { return id; }
    public Long getPlacementId() { return placementId; }
    public Long getStoredFileId() { return storedFileId; }
    public int getVersion() { return version; }
    public Instant getSubmittedAt() { return submittedAt; }
    public Long getSubmittedBy() { return submittedBy; }
}
