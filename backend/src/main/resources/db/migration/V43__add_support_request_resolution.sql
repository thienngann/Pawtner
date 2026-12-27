ALTER TABLE support_requests ADD COLUMN resolved_at TIMESTAMPTZ;

CREATE INDEX support_requests_open_created_idx ON support_requests (created_at DESC) WHERE resolved_at IS NULL;
