package com.sims.progress;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Nhận xét (FR-43): author, text and date are kept as written; there is no edit. */
@Entity
@Table(name = "lecturer_comment")
public class LecturerComment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "progress_update_id", nullable = false, updatable = false)
    private Long progressUpdateId;

    @Column(name = "lecturer_id", nullable = false, updatable = false)
    private Long lecturerId;

    @Column(nullable = false, updatable = false)
    private String text;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected LecturerComment() {
    }

    LecturerComment(Long progressUpdateId, Long lecturerId, String text, Instant createdAt) {
        this.progressUpdateId = progressUpdateId;
        this.lecturerId = lecturerId;
        this.text = text;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getProgressUpdateId() { return progressUpdateId; }
    public Long getLecturerId() { return lecturerId; }
    public String getText() { return text; }
    public Instant getCreatedAt() { return createdAt; }
}
