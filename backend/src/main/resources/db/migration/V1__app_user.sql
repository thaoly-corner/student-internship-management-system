-- M02 Authentication: login accounts (SRS section 3, User). Accounts are created by the seed only (BA-02).
-- Later modules add their own tables in later migrations; company_id is added together with the company table.
CREATE TABLE app_user (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email         VARCHAR(254) NOT NULL,
    password_hash VARCHAR(100) NOT NULL,
    full_name     VARCHAR(150) NOT NULL,
    role          VARCHAR(20)  NOT NULL,
    status        VARCHAR(20)  NOT NULL DEFAULT 'ACTIVE',
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version       BIGINT       NOT NULL DEFAULT 0,
    CONSTRAINT ck_app_user_role CHECK (role IN ('STUDENT', 'COMPANY', 'LECTURER', 'COORDINATOR')),
    CONSTRAINT ck_app_user_status CHECK (status IN ('ACTIVE', 'INACTIVE')),
    CONSTRAINT ck_app_user_hash CHECK (password_hash LIKE '$2%')
);

CREATE UNIQUE INDEX ux_app_user_email ON app_user (lower(email));
