ALTER TABLE users ADD COLUMN preferred_language VARCHAR(2) NOT NULL DEFAULT 'vi'
    CHECK (preferred_language IN ('vi', 'en'));
ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE notification_preferences ADD COLUMN offers_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE notification_preferences ADD COLUMN email_enabled BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE email_change_requests (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    email VARCHAR(254) NOT NULL,
    otp_hash TEXT NOT NULL,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    attempts_left SMALLINT NOT NULL DEFAULT 5 CHECK (attempts_left BETWEEN 0 AND 5)
);

CREATE TABLE support_reports (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id),
    feature VARCHAR(100) NOT NULL,
    description VARCHAR(1000) NOT NULL,
    attachment BYTEA,
    attachment_type VARCHAR(10),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX support_reports_user_created_idx ON support_reports(user_id, created_at DESC);
CREATE INDEX support_reports_created_idx ON support_reports(created_at DESC, id DESC);
