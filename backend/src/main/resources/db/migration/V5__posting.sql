-- M05: internship postings (SRS section 3, Internship posting; status model section 4).
-- Pending -> Published / Rejected; Rejected -> Pending after an edit (FR-14); Published -> Closed (FR-15, M10).
CREATE TABLE posting (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    company_id            BIGINT       NOT NULL REFERENCES company (id),
    term_id               BIGINT       NOT NULL REFERENCES term (id),
    title                 VARCHAR(200) NOT NULL,
    description           TEXT         NOT NULL,
    requirements          TEXT         NOT NULL,
    slots                 INTEGER      NOT NULL,
    location              VARCHAR(200) NOT NULL,           -- PA-34 (accepted, DEC-12 A8)
    work_mode             VARCHAR(10)  NOT NULL,           -- ONSITE | REMOTE | HYBRID
    application_deadline  DATE         NOT NULL,
    start_date            DATE         NOT NULL,
    end_date              DATE         NOT NULL,
    status                VARCHAR(10)  NOT NULL DEFAULT 'PENDING',
    rejection_reason      TEXT,
    submitted_at          TIMESTAMPTZ  NOT NULL,           -- last time it entered Pending (create or resubmit)
    decided_by            BIGINT       REFERENCES app_user (id),
    decided_at            TIMESTAMPTZ,
    created_by            BIGINT       NOT NULL REFERENCES app_user (id),
    created_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version               BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_posting_status CHECK (status IN ('PENDING', 'PUBLISHED', 'REJECTED', 'CLOSED')),
    CONSTRAINT ck_posting_work_mode CHECK (work_mode IN ('ONSITE', 'REMOTE', 'HYBRID')),
    CONSTRAINT ck_posting_slots CHECK (slots >= 1),                                        -- FR-10
    CONSTRAINT ck_posting_dates CHECK (application_deadline <= start_date AND start_date < end_date), -- FR-10
    CONSTRAINT ck_posting_rejection CHECK (status <> 'REJECTED' OR rejection_reason IS NOT NULL)      -- FR-12
);

CREATE INDEX ix_posting_term_status ON posting (term_id, status);
CREATE INDEX ix_posting_company ON posting (company_id, status);
CREATE INDEX ix_posting_queue ON posting (status, submitted_at);

-- The audit trail must outlive the rows it mentions and can never be edited (A7), so it cannot hold a foreign
-- key that would block deleting a user or require updating the trail. The actor id is kept as a plain value.
ALTER TABLE audit_log DROP CONSTRAINT audit_log_actor_id_fkey;
