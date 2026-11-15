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
 * M12: the Student completes it with optional evidence (FR-38, PA-29: Open -> Completed only, never back); the
 * assigned Lecturer adds, edits or removes Open milestones (FR-37). A completed milestone is immutable.
 */
@Entity
@Table(name = "milestone")
public class Milestone {

    public static final String OPEN = "OPEN";
    public static final String COMPLETED = "COMPLETED";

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

    @Column(name = "completed_at")
    private Instant completedAt;

    @Column(name = "completed_by")
    private Long completedBy;

    @Column(name = "evidence_text")
    private String evidenceText;

    @Column(name = "evidence_file_id")
    private Long evidenceFileId;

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
        milestone.status = OPEN;
        return milestone;
    }

    /** FR-37: a milestone the assigned Lecturer adds to one placement. */
    static Milestone added(Long placementId, String title, String description, LocalDate dueDate, int sortOrder) {
        Milestone milestone = new Milestone();
        milestone.placementId = placementId;
        milestone.title = title;
        milestone.description = description;
        milestone.dueDate = dueDate;
        milestone.sortOrder = sortOrder;
        milestone.status = OPEN;
        return milestone;
    }

    /** FR-37 / PA-29: only an Open milestone can be edited. */
    void edit(String newTitle, String newDescription, LocalDate newDueDate) {
        requireOpen();
        title = newTitle;
        description = newDescription;
        dueDate = newDueDate;
    }

    /** FR-38 / PA-29: Open -> Completed, once; the evidence is optional. */
    void complete(Long studentId, Instant at, String text, Long fileId) {
        requireOpen();
        status = COMPLETED;
        completedAt = at;
        completedBy = studentId;
        evidenceText = text;
        evidenceFileId = fileId;
    }

    void requireOpen() {
        if (!isOpen()) throw new IllegalStateException("MILESTONE_COMPLETED");
    }

    public boolean isOpen() {
        return OPEN.equals(status);
    }

    /** FR-39 (Should): Open and its due date is before today (business date, Asia/Ho_Chi_Minh). Derived, not stored. */
    public boolean isOverdue(LocalDate today) {
        return isOpen() && dueDate.isBefore(today);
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
    public Long getTemplateItemId() { return templateItemId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public LocalDate getDueDate() { return dueDate; }
    public int getSortOrder() { return sortOrder; }
    public String getStatus() { return status; }
    public Instant getCompletedAt() { return completedAt; }
    public Long getCompletedBy() { return completedBy; }
    public String getEvidenceText() { return evidenceText; }
    public Long getEvidenceFileId() { return evidenceFileId; }
    public long getVersion() { return version; }
}
