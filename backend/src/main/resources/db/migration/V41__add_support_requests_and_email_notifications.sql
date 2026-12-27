ALTER TABLE notification_preferences
    ADD COLUMN email_enabled BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE support_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    feature TEXT NOT NULL CHECK (char_length(feature) BETWEEN 1 AND 120),
    description TEXT NOT NULL CHECK (char_length(description) BETWEEN 1 AND 1000),
    attachment_name TEXT,
    attachment_type TEXT CHECK (attachment_type IS NULL OR attachment_type IN ('image/png', 'image/jpeg')),
    attachment_bytes BYTEA,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK ((attachment_bytes IS NULL) = (attachment_type IS NULL))
);

CREATE INDEX support_requests_user_created_idx ON support_requests (user_id, created_at DESC);
