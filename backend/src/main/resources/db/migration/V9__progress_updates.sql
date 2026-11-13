-- M13: weekly progress updates, their attachments and Lecturer comments (FR-40 to FR-43, PA-17).

-- Báo cáo tiến độ. One per placement per reporting week (FR-41, Should); a week is Monday-Sunday in
-- Asia/Ho_Chi_Minh, stored as its Monday (PA-17). All content fields are mandatory (FR-40).
CREATE TABLE progress_update (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    placement_id    BIGINT      NOT NULL REFERENCES placement (id),
    week_start      DATE        NOT NULL,
    completed_work  TEXT        NOT NULL,
    blockers        TEXT        NOT NULL,
    next_steps      TEXT        NOT NULL,
    submitted_at    TIMESTAMPTZ NOT NULL,
    submitted_by    BIGINT      NOT NULL REFERENCES app_user (id),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    version         BIGINT      NOT NULL DEFAULT 0,
    CONSTRAINT ux_progress_update_week UNIQUE (placement_id, week_start),
    CONSTRAINT ck_progress_update_monday CHECK (EXTRACT(ISODOW FROM week_start) = 1),
    CONSTRAINT ck_progress_update_content CHECK (btrim(completed_work) <> '' AND btrim(blockers) <> '' AND btrim(next_steps) <> '')
);

CREATE TABLE progress_update_file (
    progress_update_id  BIGINT NOT NULL REFERENCES progress_update (id),
    file_id             BIGINT NOT NULL REFERENCES stored_file (id),
    PRIMARY KEY (progress_update_id, file_id),
    CONSTRAINT ux_progress_update_file UNIQUE (file_id)
);

-- Nhận xét của giảng viên (FR-43): author, text and date are kept; comments are never edited.
CREATE TABLE lecturer_comment (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    progress_update_id  BIGINT      NOT NULL REFERENCES progress_update (id),
    lecturer_id         BIGINT      NOT NULL REFERENCES app_user (id),
    text                TEXT        NOT NULL,
    created_at          TIMESTAMPTZ NOT NULL,
    CONSTRAINT ck_lecturer_comment_text CHECK (btrim(text) <> '')
);

CREATE INDEX ix_lecturer_comment_update ON lecturer_comment (progress_update_id, created_at);
CREATE INDEX ix_progress_update_placement ON progress_update (placement_id, week_start);
