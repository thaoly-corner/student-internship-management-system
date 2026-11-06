-- M04: Student profile (SRS section 3; FR-05, FR-06). One profile per Student account.
-- Full name and university email live on app_user (PA-16, PA-21): the university email IS the login email,
-- so there is a single source that cannot drift.
CREATE TABLE student_profile (
    user_id       BIGINT       PRIMARY KEY REFERENCES app_user (id),
    student_code  VARCHAR(20)  NOT NULL,
    class_name    VARCHAR(50)  NOT NULL,
    major         VARCHAR(150) NOT NULL,
    phone         VARCHAR(20),
    skills        TEXT,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    version       BIGINT       NOT NULL DEFAULT 0
);

-- FR-06: student ID unique (case-insensitive, so "2212345" and " 2212345" cannot both exist after trimming).
CREATE UNIQUE INDEX ux_student_profile_code ON student_profile (lower(student_code));
