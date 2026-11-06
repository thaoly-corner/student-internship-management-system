package com.sims.posting;

import java.time.Instant;
import java.time.LocalDate;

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

import com.sims.company.Company;
import com.sims.term.Term;

/**
 * Tin thực tập (SRS section 3). Every state change goes through one transition method, so the status model of
 * SRS section 4 is enforced in one place: an illegal transition throws IllegalPostingTransition.
 */
@Entity
@Table(name = "posting")
public class Posting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false, updatable = false)
    private Company company;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "term_id", nullable = false)
    private Term term;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(nullable = false)
    private String description;

    @Column(nullable = false)
    private String requirements;

    @Column(nullable = false)
    private int slots;

    @Column(nullable = false, length = 200)
    private String location;

    @Enumerated(EnumType.STRING)
    @Column(name = "work_mode", nullable = false, length = 10)
    private WorkMode workMode;

    @Column(name = "application_deadline", nullable = false)
    private LocalDate applicationDeadline;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private PostingStatus status;

    @Column(name = "rejection_reason")
    private String rejectionReason;

    @Column(name = "submitted_at", nullable = false)
    private Instant submittedAt;

    @Column(name = "decided_by")
    private Long decidedBy;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "created_by", nullable = false, updatable = false)
    private Long createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected Posting() {
    }

    /** FR-09: a new posting starts Pending (awaiting the Coordinator's confirmation, BR4). */
    public static Posting submit(Company company, Term term, PostingContent content, Long createdBy, Instant now) {
        Posting posting = new Posting();
        posting.company = company;
        posting.createdBy = createdBy;
        posting.apply(term, content);
        posting.status = PostingStatus.PENDING;
        posting.submittedAt = now;
        return posting;
    }

    /**
     * FR-14 (Should): the Company edits a Pending or Rejected posting. Saving a Rejected posting returns it to
     * Pending for a new review; the earlier rejection stays in the audit trail.
     * @return true when the edit resubmitted a Rejected posting
     */
    public boolean edit(Term newTerm, PostingContent content, Instant now) {
        if (status != PostingStatus.PENDING && status != PostingStatus.REJECTED) {
            throw new IllegalPostingTransition("NOT_EDITABLE");
        }
        boolean resubmitted = status == PostingStatus.REJECTED;
        apply(newTerm, content);
        if (resubmitted) {
            status = PostingStatus.PENDING;
            rejectionReason = null;
            decidedBy = null;
            decidedAt = null;
            submittedAt = now;
        }
        return resubmitted;
    }

    /** FR-12: the Coordinator confirms a Pending posting; it becomes visible to Students (FR-13). */
    public void publish(Long coordinatorId, Instant now) {
        requirePending();
        status = PostingStatus.PUBLISHED;
        decidedBy = coordinatorId;
        decidedAt = now;
    }

    /** FR-12: the Coordinator rejects a Pending posting; a reason is required. */
    public void reject(Long coordinatorId, String reason, Instant now) {
        requirePending();
        if (reason == null || reason.isBlank()) {
            throw new IllegalPostingTransition("REASON_REQUIRED");
        }
        status = PostingStatus.REJECTED;
        rejectionReason = reason.strip();
        decidedBy = coordinatorId;
        decidedAt = now;
    }

    private void requirePending() {
        if (status != PostingStatus.PENDING) {
            throw new IllegalPostingTransition("NOT_PENDING");
        }
    }

    /** FR-15: closing stops new applications; it does not change existing applications. */
    public void close() {
        if (status != PostingStatus.PUBLISHED) throw new IllegalPostingTransition("NOT_PUBLISHED");
        status = PostingStatus.CLOSED;
    }

    private void apply(Term newTerm, PostingContent content) {
        term = newTerm;
        title = content.title();
        description = content.description();
        requirements = content.requirements();
        slots = content.slots();
        location = content.location();
        workMode = content.workMode();
        applicationDeadline = content.applicationDeadline();
        startDate = content.startDate();
        endDate = content.endDate();
    }

    public boolean isEditable() {
        return status == PostingStatus.PENDING || status == PostingStatus.REJECTED;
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

    public Company getCompany() {
        return company;
    }

    public Term getTerm() {
        return term;
    }

    public String getTitle() {
        return title;
    }

    public String getDescription() {
        return description;
    }

    public String getRequirements() {
        return requirements;
    }

    public int getSlots() {
        return slots;
    }

    public String getLocation() {
        return location;
    }

    public WorkMode getWorkMode() {
        return workMode;
    }

    public LocalDate getApplicationDeadline() {
        return applicationDeadline;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public PostingStatus getStatus() {
        return status;
    }

    public String getRejectionReason() {
        return rejectionReason;
    }

    public Instant getSubmittedAt() {
        return submittedAt;
    }

    public Long getDecidedBy() {
        return decidedBy;
    }

    public Instant getDecidedAt() {
        return decidedAt;
    }

    public long getVersion() {
        return version;
    }

    /** The fields a Company fills in (FR-09). Company and term are set separately. */
    public record PostingContent(String title, String description, String requirements, int slots, String location,
            WorkMode workMode, LocalDate applicationDeadline, LocalDate startDate, LocalDate endDate) {
    }

    /** An illegal status transition; the code selects the Vietnamese message. */
    public static class IllegalPostingTransition extends RuntimeException {
        private final String code;

        IllegalPostingTransition(String code) {
            super(code);
            this.code = code;
        }

        public String code() {
            return code;
        }
    }
}
