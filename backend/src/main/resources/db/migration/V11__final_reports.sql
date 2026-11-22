CREATE TABLE final_report (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    placement_id BIGINT NOT NULL REFERENCES placement(id),
    stored_file_id BIGINT NOT NULL UNIQUE REFERENCES stored_file(id),
    version INTEGER NOT NULL CHECK (version > 0),
    submitted_at TIMESTAMPTZ NOT NULL,
    submitted_by BIGINT NOT NULL REFERENCES app_user(id),
    CONSTRAINT ux_final_report_placement_version UNIQUE (placement_id, version)
);
CREATE INDEX ix_final_report_placement ON final_report (placement_id, version DESC);
