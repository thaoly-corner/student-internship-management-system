package com.sims.milestone;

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

/**
 * A placement's own milestone (SRS section 3, Milestone), copied from the template when the placement is created
 * (FR-35). It keeps its own title, description and due date, so later template edits do not change it (PA-33).
 * Completion with evidence (FR-38) and Lecturer tailoring (FR-37) are M12.
 */
@Entity
@Table(name = "milestone")
public class Milestone {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "placement_id", nullable = false, updatable = false)
    private Long placementId;

    @Column(name = "template_item_id", updatable = false)
    private Long templateItemId;

    @Column(nullable = false, length = 200)
    private String title;

    private String description;

    @Column(name = "due_date", nullable = false)
    private LocalDate dueDate;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    @Column(nullable = false, length = 10)
    private String status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected Milestone() {
    }

    /** FR-35: due date = placement start date + the template item's offset in days. */
    static Milestone fromTemplate(Long placementId, MilestoneTemplateItem item, LocalDate placementStart) {
        Milestone milestone = new Milestone();
        milestone.placementId = placementId;
        milestone.templateItemId = item.getId();
        milestone.title = item.getTitle();
        milestone.description = item.getDescription();
        milestone.dueDate = placementStart.plusDays(item.getDueOffsetDays());
        milestone.sortOrder = item.getSortOrder();
        milestone.status = "OPEN";
        return milestone;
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

    public Long getPlacementId() {
        return placementId;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public LocalDate getDueDate() {
        return dueDate;
    }

    public int getSortOrder() {
        return sortOrder;
    }

    public String getStatus() {
        return status;
    }
}
