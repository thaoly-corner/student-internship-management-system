-- M14: the Student's cancellation request (FR-77, Should; PA-27) and its handling by the Coordinator in K-06.

-- Yêu cầu hủy thực tập. At most one Open request per placement (PA-27). Accepting it cancels the placement with the
-- request's reason (FR-32); declining it needs a note (PA-27). The Student never changes the placement status.
CREATE TABLE cancellation_request (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    placement_id   BIGINT      NOT NULL REFERENCES placement (id),
    student_id     BIGINT      NOT NULL REFERENCES app_user (id),
    reason         TEXT        NOT NULL,
    status         VARCHAR(10) NOT NULL DEFAULT 'OPEN',
    created_at     TIMESTAMPTZ NOT NULL,
    decided_at     TIMESTAMPTZ,
    decided_by     BIGINT      REFERENCES app_user (id),
    decision_note  TEXT,
    version        BIGINT      NOT NULL DEFAULT 0,
    CONSTRAINT ck_cancellation_request_status CHECK (status IN ('OPEN', 'ACCEPTED', 'DECLINED')),
    CONSTRAINT ck_cancellation_request_reason CHECK (btrim(reason) <> ''),
    CONSTRAINT ck_cancellation_request_decided CHECK ((status = 'OPEN') = (decided_at IS NULL AND decided_by IS NULL)),
    CONSTRAINT ck_cancellation_request_note CHECK (status <> 'DECLINED' OR (decision_note IS NOT NULL AND btrim(decision_note) <> ''))
);

CREATE UNIQUE INDEX ux_cancellation_request_open ON cancellation_request (placement_id) WHERE status = 'OPEN';
CREATE INDEX ix_cancellation_request_placement ON cancellation_request (placement_id, created_at);
