package com.sims.document;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Tài liệu liên quan (FR-45): a titled file the Student attaches to their placement. */
@Entity
@Table(name = "document")
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "placement_id", nullable = false, updatable = false)
    private Long placementId;

    @Column(nullable = false, updatable = false, length = 200)
    private String title;

    @Column(name = "file_id", nullable = false, updatable = false)
    private Long fileId;

    @Column(name = "uploaded_at", nullable = false, updatable = false)
    private Instant uploadedAt;

    protected Document() {
    }

    Document(Long placementId, String title, Long fileId, Instant uploadedAt) {
        this.placementId = placementId;
        this.title = title;
        this.fileId = fileId;
        this.uploadedAt = uploadedAt;
    }

    public Long getId() { return id; }
    public Long getPlacementId() { return placementId; }
    public String getTitle() { return title; }
    public Long getFileId() { return fileId; }
    public Instant getUploadedAt() { return uploadedAt; }
}
