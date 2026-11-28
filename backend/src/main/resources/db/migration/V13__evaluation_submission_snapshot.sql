-- Legacy submissions predate snapshots: preserve what can be reconstructed from their stored score rows.
ALTER TABLE evaluation ADD COLUMN snapshot_source VARCHAR(12);
ALTER TABLE evaluation ADD COLUMN snapshot_revision INTEGER NOT NULL DEFAULT 0;
ALTER TABLE evaluation ADD CONSTRAINT ck_evaluation_snapshot_source CHECK (snapshot_source IS NULL OR snapshot_source IN ('CAPTURED', 'LEGACY'));
CREATE TABLE evaluation_submission_criterion (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evaluation_id BIGINT NOT NULL REFERENCES evaluation(id) ON DELETE CASCADE,
    criterion_id BIGINT NOT NULL REFERENCES evaluation_criterion(id),
    submission_revision INTEGER NOT NULL CHECK (submission_revision > 0),
    code VARCHAR(40) NOT NULL,
    label_vi VARCHAR(200) NOT NULL,
    sort_order INTEGER NOT NULL,
    CONSTRAINT ux_submission_criterion UNIQUE (evaluation_id, submission_revision, criterion_id)
);
INSERT INTO evaluation_submission_criterion (evaluation_id, criterion_id, submission_revision, code, label_vi, sort_order)
SELECT e.id, c.id, 1, c.code, c.label_vi, c.sort_order
FROM evaluation e JOIN evaluation_score s ON s.evaluation_id = e.id
JOIN evaluation_criterion c ON c.id = s.criterion_id
WHERE e.status = 'SUBMITTED';
UPDATE evaluation SET snapshot_source = 'LEGACY', snapshot_revision = 1 WHERE status = 'SUBMITTED';
