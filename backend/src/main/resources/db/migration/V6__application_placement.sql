-- M07 + M08: applications, placements and the placement's copied milestones (SRS section 3; status models section 4).

-- Đơn ứng tuyển. Pending -> Approved / Rejected (Coordinator only, FR-29) / Withdrawn (Student, while Pending, FR-23).
CREATE TABLE application (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id     BIGINT      NOT NULL REFERENCES app_user (id),
    posting_id     BIGINT      NOT NULL REFERENCES posting (id),
    submitted_at   TIMESTAMPTZ NOT NULL,                       -- FR-18
    status         VARCHAR(10) NOT NULL DEFAULT 'PENDING',
    decided_at     TIMESTAMPTZ,                                -- FR-30
    decided_by     BIGINT      REFERENCES app_user (id),       -- FR-30
    decision_note  TEXT,                                       -- FR-26: optional
    withdrawn_at   TIMESTAMPTZ,                                -- FR-23
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    version        BIGINT      NOT NULL DEFAULT 0,
    CONSTRAINT ck_application_status CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN')),
    CONSTRAINT ck_application_decided CHECK ((status IN ('APPROVED', 'REJECTED')) = (decided_at IS NOT NULL AND decided_by IS NOT NULL)),
    CONSTRAINT ck_application_withdrawn CHECK ((status = 'WITHDRAWN') = (withdrawn_at IS NOT NULL)),
    -- FR-19 with PA-18: at most one application per student per posting, whatever its status.
    CONSTRAINT ux_application_student_posting UNIQUE (student_id, posting_id)
);

CREATE INDEX ix_application_status_posting ON application (status, posting_id);
CREATE INDEX ix_application_queue ON application (status, submitted_at);

-- Placement codes TT-yyyy-nnnn (COMPONENT-INVENTORY §1, display only).
CREATE SEQUENCE placement_code_seq START WITH 1;

-- Thực tập. Created when an application is approved (FR-25). Approved -> In progress -> Completed; Approved or
-- In progress -> Cancelled by the Coordinator with a reason (FR-32, M09).
CREATE TABLE placement (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code                    VARCHAR(20) NOT NULL,
    application_id          BIGINT      NOT NULL REFERENCES application (id),
    student_id              BIGINT      NOT NULL REFERENCES app_user (id),
    posting_id              BIGINT      NOT NULL REFERENCES posting (id),
    company_id              BIGINT      NOT NULL REFERENCES company (id),
    term_id                 BIGINT      NOT NULL REFERENCES term (id),    -- FR-78: the term of its posting
    lecturer_id             BIGINT      REFERENCES app_user (id),         -- empty until assigned (FR-75, BR8)
    start_date              DATE        NOT NULL,                         -- PA-15: copied from the posting
    planned_end_date        DATE        NOT NULL,                         -- FR-25: initially the posting's end date
    period_override         VARCHAR(10) NOT NULL DEFAULT 'NONE',          -- PA-07 (FR-59, M17)
    period_override_reason  TEXT,
    status                  VARCHAR(12) NOT NULL DEFAULT 'APPROVED',
    approved_at             TIMESTAMPTZ NOT NULL,
    approved_by             BIGINT      NOT NULL REFERENCES app_user (id),
    completed_at            TIMESTAMPTZ,
    cancelled_at            TIMESTAMPTZ,
    cancelled_by            BIGINT      REFERENCES app_user (id),
    cancellation_reason     TEXT,
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                 BIGINT      NOT NULL DEFAULT 0,
    CONSTRAINT ux_placement_code UNIQUE (code),
    CONSTRAINT ux_placement_application UNIQUE (application_id),
    CONSTRAINT ck_placement_status CHECK (status IN ('APPROVED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    CONSTRAINT ck_placement_override CHECK (period_override IN ('NONE', 'ENDED', 'NOT_ENDED')),
    CONSTRAINT ck_placement_dates CHECK (start_date < planned_end_date),
    CONSTRAINT ck_placement_cancelled CHECK ((status = 'CANCELLED') =
        (cancelled_at IS NOT NULL AND cancelled_by IS NOT NULL AND cancellation_reason IS NOT NULL))
);

-- BR2 / FR-27 / NFR-04: one valid (not Cancelled) placement per student per term. The service checks first and
-- answers with a friendly message; this index guarantees it under concurrent approvals.
CREATE UNIQUE INDEX ux_placement_student_term_active ON placement (student_id, term_id) WHERE status <> 'CANCELLED';
CREATE INDEX ix_placement_term_status ON placement (term_id, status);
CREATE INDEX ix_placement_posting ON placement (posting_id, status);
CREATE INDEX ix_placement_lecturer ON placement (lecturer_id);
CREATE INDEX ix_placement_company ON placement (company_id);

-- Mốc công việc, copied from the template when the placement is created (FR-35, A9). Due date = placement start +
-- offset. Completion and evidence (FR-38, PA-29) arrive with M12; tailoring by the Lecturer (FR-37) with M12.
CREATE TABLE milestone (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    placement_id      BIGINT       NOT NULL REFERENCES placement (id),
    template_item_id  BIGINT       REFERENCES milestone_template_item (id),
    title             VARCHAR(200) NOT NULL,
    description       TEXT,
    due_date          DATE         NOT NULL,
    sort_order        INTEGER      NOT NULL,
    status            VARCHAR(10)  NOT NULL DEFAULT 'OPEN',
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version           BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_milestone_status CHECK (status IN ('OPEN', 'COMPLETED'))
);

CREATE INDEX ix_milestone_placement ON milestone (placement_id, sort_order);
