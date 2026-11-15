-- M11: stored files and the Student's related documents (FR-44, FR-45, NFR-05; ARCHITECTURE.md 3.6).

-- Tệp đã lưu. The bytes live on local disk under sims.storage.root at storage_key (a random UUID); only metadata is
-- kept here. Every file belongs to one placement, which is the scope checked before any download (FR-46).
CREATE TABLE stored_file (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    placement_id   BIGINT       NOT NULL REFERENCES placement (id),
    original_name  VARCHAR(255) NOT NULL,
    content_type   VARCHAR(100) NOT NULL,
    size_bytes     BIGINT       NOT NULL,
    storage_key    VARCHAR(64)  NOT NULL,
    sha256         VARCHAR(64)  NOT NULL,
    uploaded_by    BIGINT       NOT NULL REFERENCES app_user (id),
    uploaded_at    TIMESTAMPTZ  NOT NULL,
    CONSTRAINT ux_stored_file_key UNIQUE (storage_key),
    -- FR-44 / NFR-05 (BA-03): at most 10 MB = 10,485,760 bytes per file; empty files are refused.
    CONSTRAINT ck_stored_file_size CHECK (size_bytes > 0 AND size_bytes <= 10485760),
    CONSTRAINT ck_stored_file_type CHECK (content_type IN ('application/pdf',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'))
);

CREATE INDEX ix_stored_file_placement ON stored_file (placement_id);

-- Tài liệu liên quan (FR-45). The Student may delete their own document while the placement is not Completed or
-- Cancelled (PA-30); deleting removes the row, its stored_file row and the bytes.
CREATE TABLE document (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    placement_id  BIGINT       NOT NULL REFERENCES placement (id),
    title         VARCHAR(200) NOT NULL,
    file_id       BIGINT       NOT NULL REFERENCES stored_file (id),
    uploaded_at   TIMESTAMPTZ  NOT NULL,
    CONSTRAINT ux_document_file UNIQUE (file_id)
);

CREATE INDEX ix_document_placement ON document (placement_id, uploaded_at);
