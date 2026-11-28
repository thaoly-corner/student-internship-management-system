-- PA-05 is a working proposal: scores 0–10 with one decimal, pending confirmation.
CREATE TABLE evaluation (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    placement_id BIGINT NOT NULL REFERENCES placement(id),
    type VARCHAR(10) NOT NULL CHECK (type IN ('COMPANY', 'LECTURER')),
    status VARCHAR(10) NOT NULL CHECK (status IN ('DRAFT', 'SUBMITTED')),
    evaluator_id BIGINT NOT NULL REFERENCES app_user(id),
    comments TEXT,
    submitted_at TIMESTAMPTZ,
    reopened_at TIMESTAMPTZ,
    reopened_by BIGINT REFERENCES app_user(id),
    reopen_reason TEXT,
    edit_token VARCHAR(36) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT ux_evaluation_placement_type UNIQUE (placement_id, type),
    CONSTRAINT ck_evaluation_submission CHECK ((status = 'SUBMITTED') = (submitted_at IS NOT NULL)),
    CONSTRAINT ck_evaluation_reopen CHECK ((reopened_at IS NULL AND reopened_by IS NULL AND reopen_reason IS NULL)
        OR (reopened_at IS NOT NULL AND reopened_by IS NOT NULL AND reopen_reason IS NOT NULL AND length(btrim(reopen_reason)) > 0))
);
CREATE TABLE evaluation_score (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evaluation_id BIGINT NOT NULL REFERENCES evaluation(id) ON DELETE CASCADE,
    criterion_id BIGINT NOT NULL REFERENCES evaluation_criterion(id),
    score NUMERIC(3,1),
    comment TEXT,
    CONSTRAINT ux_evaluation_score_criterion UNIQUE (evaluation_id, criterion_id),
    CONSTRAINT ck_evaluation_score_range CHECK (score IS NULL OR (score >= 0 AND score <= 10))
);
CREATE INDEX ix_evaluation_score_evaluation ON evaluation_score(evaluation_id);
