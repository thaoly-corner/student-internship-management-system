package com.sims.term;

import java.time.Instant;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;

/**
 * Kỳ thực tập (SRS section 3, Term; DEC-08). The application window is separate from Open/Closed (PA-19).
 * Editing terms is K-08 (FR-79, M10); M03 only creates them through the seed and reads them.
 */
@Entity
@Table(name = "term")
public class Term {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 60)
    private String name;

    @Column(name = "start_date", nullable = false)
    private LocalDate startDate;

    @Column(name = "end_date", nullable = false)
    private LocalDate endDate;

    @Column(name = "application_open_date", nullable = false)
    private LocalDate applicationOpenDate;

    @Column(name = "application_close_date", nullable = false)
    private LocalDate applicationCloseDate;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private TermStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Version
    private long version;

    protected Term() {
    }

    public Term(String name, LocalDate startDate, LocalDate endDate, LocalDate applicationOpenDate,
            LocalDate applicationCloseDate, TermStatus status) {
        this.name = name;
        this.startDate = startDate;
        this.endDate = endDate;
        this.applicationOpenDate = applicationOpenDate;
        this.applicationCloseDate = applicationCloseDate;
        this.status = status;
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

    public String getName() {
        return name;
    }

    public LocalDate getStartDate() {
        return startDate;
    }

    public LocalDate getEndDate() {
        return endDate;
    }

    public LocalDate getApplicationOpenDate() {
        return applicationOpenDate;
    }

    public LocalDate getApplicationCloseDate() {
        return applicationCloseDate;
    }

    public TermStatus getStatus() {
        return status;
    }

    /** Term status transitions (SRS section 4: Open ↔ Closed). The K-08 API and its audit arrive with M10. */
    public void close() {
        status = TermStatus.CLOSED;
    }

    public void open() {
        status = TermStatus.OPEN;
    }

    public boolean isOpen() {
        return status == TermStatus.OPEN;
    }

    public void edit(String name, LocalDate start, LocalDate end, LocalDate applicationOpen, LocalDate applicationClose) {
        this.name = name.strip(); this.startDate = start; this.endDate = end;
        this.applicationOpenDate = applicationOpen; this.applicationCloseDate = applicationClose;
    }
    public long getVersion() { return version; }
}
