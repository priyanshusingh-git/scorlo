CREATE TABLE IF NOT EXISTS ranking_share_links (
    id BIGSERIAL PRIMARY KEY,
    app_user_id BIGINT NOT NULL UNIQUE REFERENCES app_users(id) ON DELETE CASCADE,
    student_id BIGINT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    token VARCHAR(32) NOT NULL UNIQUE,
    scope VARCHAR(16) NOT NULL DEFAULT 'branch',
    show_branch BOOLEAN NOT NULL DEFAULT TRUE,
    show_batch BOOLEAN NOT NULL DEFAULT FALSE,
    focus_metric VARCHAR(16) NOT NULL DEFAULT 'cgpa',
    show_cgpa BOOLEAN NOT NULL DEFAULT TRUE,
    show_percentage BOOLEAN NOT NULL DEFAULT TRUE,
    show_latest BOOLEAN NOT NULL DEFAULT TRUE,
    show_semesters BOOLEAN NOT NULL DEFAULT FALSE,
    hidden_semesters INTEGER[] NOT NULL DEFAULT '{}',
    theme VARCHAR(16) NOT NULL DEFAULT 'cream',
    show_name BOOLEAN NOT NULL DEFAULT TRUE,
    show_roll_no BOOLEAN NOT NULL DEFAULT FALSE,
    show_institute BOOLEAN NOT NULL DEFAULT TRUE,
    show_branch_label BOOLEAN NOT NULL DEFAULT TRUE,
    show_batch_label BOOLEAN NOT NULL DEFAULT TRUE,
    show_scores BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ
);

ALTER TABLE ranking_share_links
    ADD COLUMN IF NOT EXISTS show_branch BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS show_batch BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS show_cgpa BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS show_percentage BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS show_latest BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS show_semesters BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS hidden_semesters INTEGER[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS show_branch_label BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS show_batch_label BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE ranking_share_links
    ALTER COLUMN theme SET DEFAULT 'cream';

UPDATE ranking_share_links SET show_scores = FALSE WHERE show_scores = TRUE;

CREATE INDEX IF NOT EXISTS ix_ranking_share_links_student_id
    ON ranking_share_links(student_id);

CREATE INDEX IF NOT EXISTS ix_ranking_share_links_token_active
    ON ranking_share_links(token, is_active);
