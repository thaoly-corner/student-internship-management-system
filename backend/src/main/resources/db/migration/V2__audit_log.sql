-- M00: append-only audit trail (FR-69, NFR-10, PA-14, DEC-12 A7).
-- Every audited business action writes one row in the same transaction as the change it records.
CREATE TABLE audit_log (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    at          TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actor_id    BIGINT       REFERENCES app_user (id),   -- NULL means "Hệ thống" (scheduled completion)
    action      VARCHAR(60)  NOT NULL,
    entity_type VARCHAR(40)  NOT NULL,
    entity_id   BIGINT       NOT NULL,
    reason      TEXT,
    old_value   JSONB,
    new_value   JSONB
);

CREATE INDEX ix_audit_log_entity ON audit_log (entity_type, entity_id, at);

-- A7: the trail cannot be edited or erased through the application's connection. A trigger is used
-- instead of role privileges so the guarantee also holds on a single-user local or demo database.
CREATE FUNCTION audit_log_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_log is append-only (% refused)', TG_OP USING ERRCODE = 'insufficient_privilege';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_log_no_update_delete
    BEFORE UPDATE OR DELETE ON audit_log
    FOR EACH ROW EXECUTE FUNCTION audit_log_append_only();

CREATE TRIGGER audit_log_no_truncate
    BEFORE TRUNCATE ON audit_log
    FOR EACH STATEMENT EXECUTE FUNCTION audit_log_append_only();
