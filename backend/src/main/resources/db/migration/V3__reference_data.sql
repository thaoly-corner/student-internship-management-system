-- M03: reference data (ARCHITECTURE.md section 8).

-- Term (kỳ thực tập): BA-08, confirmed as DEC-08. Several terms exist; earlier ones stay readable (FR-78, FR-79).
CREATE TABLE term (
    id                      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name                    VARCHAR(60) NOT NULL,
    start_date              DATE        NOT NULL,
    end_date                DATE        NOT NULL,
    application_open_date   DATE        NOT NULL,
    application_close_date  DATE        NOT NULL,
    status                  VARCHAR(10) NOT NULL DEFAULT 'OPEN',
    created_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at              TIMESTAMPTZ NOT NULL DEFAULT now(),
    version                 BIGINT      NOT NULL DEFAULT 0,
    CONSTRAINT ux_term_name UNIQUE (name),
    CONSTRAINT ck_term_status CHECK (status IN ('OPEN', 'CLOSED')),
    CONSTRAINT ck_term_dates CHECK (start_date < end_date),
    CONSTRAINT ck_term_window CHECK (application_open_date <= application_close_date)
);

-- Company (BA-08). Referenced by postings and by Company users (PA-28: several users per company).
CREATE TABLE company (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(200) NOT NULL,
    address         VARCHAR(300),
    contact_person  VARCHAR(150),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version         BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ux_company_name UNIQUE (name)
);

-- Company users belong to exactly one company; no other role does (SRS section 3, User).
ALTER TABLE app_user ADD COLUMN company_id BIGINT REFERENCES company (id);
ALTER TABLE app_user ADD CONSTRAINT ck_app_user_company
    CHECK ((role = 'COMPANY') = (company_id IS NOT NULL));
CREATE INDEX ix_app_user_company ON app_user (company_id);

-- Standard milestone template (FR-34, decision 4). Copied into each placement at approval (FR-35, built in M08).
-- Edits apply only to placements approved later (PA-33).
CREATE TABLE milestone_template_item (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title            VARCHAR(200) NOT NULL,
    description      TEXT,
    due_offset_days  INTEGER      NOT NULL,
    sort_order       INTEGER      NOT NULL,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version          BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_template_offset CHECK (due_offset_days >= 0)
);

-- Evaluation criteria (Appendix A). A TEAM PROPOSAL (OI-4, BA-07), kept as data so it can change without code.
CREATE TABLE evaluation_criterion (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type        VARCHAR(10)  NOT NULL,
    code        VARCHAR(40)  NOT NULL,
    label_vi    VARCHAR(200) NOT NULL,
    sort_order  INTEGER      NOT NULL,
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    CONSTRAINT ck_criterion_type CHECK (type IN ('COMPANY', 'LECTURER')),
    CONSTRAINT ux_criterion_code UNIQUE (type, code)
);
