package com.sims.milestone;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/**
 * One item of the standard milestone template (FR-34): title, description, due-date offset in days from the
 * placement start. Seeded in M03 (A9); copied into placements in M08 (FR-35); edited in K-07 (FR-36, Should).
 */
@Entity
@Table(name = "milestone_template_item")
public class MilestoneTemplateItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    private String description;

    @Column(name = "due_offset_days", nullable = false)
    private int dueOffsetDays;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected MilestoneTemplateItem() {
    }

    public MilestoneTemplateItem(String title, String description, int dueOffsetDays, int sortOrder) {
        this.title = title;
        this.description = description;
        this.dueOffsetDays = dueOffsetDays;
        this.sortOrder = sortOrder;
    }

    /** FR-36 (K-07): changes reach only placements approved afterwards (PA-33). */
    void edit(String newTitle, String newDescription, int newOffset) {
        title = newTitle;
        description = newDescription;
        dueOffsetDays = newOffset;
    }

    public long getVersion() {
        return version;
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

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public int getDueOffsetDays() {
        return dueOffsetDays;
    }

    public int getSortOrder() {
        return sortOrder;
    }
}
