-- M12: milestone completion with evidence (FR-38, PA-29), Lecturer tailoring (FR-37) and template editing (FR-36).

-- Completion (Open -> Completed only, PA-29). Evidence is optional text, an optional file (FR-44), or both.
ALTER TABLE milestone
    ADD COLUMN completed_at      TIMESTAMPTZ,
    ADD COLUMN completed_by      BIGINT REFERENCES app_user (id),
    ADD COLUMN evidence_text     TEXT,
    ADD COLUMN evidence_file_id  BIGINT REFERENCES stored_file (id),
    ADD CONSTRAINT ck_milestone_completed CHECK ((status = 'COMPLETED') = (completed_at IS NOT NULL AND completed_by IS NOT NULL)),
    ADD CONSTRAINT ck_milestone_evidence_open CHECK (status = 'COMPLETED' OR (evidence_text IS NULL AND evidence_file_id IS NULL));

-- PA-33: removing a template item must not touch the milestones already copied from it; they only lose the link.
ALTER TABLE milestone DROP CONSTRAINT milestone_template_item_id_fkey;
ALTER TABLE milestone ADD CONSTRAINT milestone_template_item_id_fkey
    FOREIGN KEY (template_item_id) REFERENCES milestone_template_item (id) ON DELETE SET NULL;

CREATE INDEX ix_milestone_open_due ON milestone (status, due_date);
