CREATE TABLE video_feed_session (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    as_of timestamptz NOT NULL,
    expires_at timestamptz NOT NULL CHECK (expires_at > as_of)
);
CREATE INDEX ix_video_feed_session_expiry ON video_feed_session (expires_at);
CREATE INDEX ix_video_feed_session_owner ON video_feed_session (user_id, as_of DESC);

CREATE TABLE video_feed_item (
    session_id uuid NOT NULL REFERENCES video_feed_session(id) ON DELETE CASCADE,
    ordinal bigint NOT NULL CHECK (ordinal > 0),
    video_key uuid NOT NULL REFERENCES video_identity(id),
    post_id uuid REFERENCES posts(id) ON DELETE SET NULL,
    phase text NOT NULL CHECK (phase IN ('NEW', 'REPLAY')),
    revoked_at timestamptz,
    PRIMARY KEY (session_id, ordinal),
    UNIQUE (session_id, video_key)
);
CREATE INDEX ix_video_feed_item_page ON video_feed_item (session_id, phase, ordinal) WHERE revoked_at IS NULL;
CREATE INDEX ix_video_feed_item_post ON video_feed_item (post_id);
CREATE INDEX ix_video_feed_item_video ON video_feed_item (video_key);

CREATE TABLE video_view_receipt (
    session_id uuid NOT NULL,
    video_key uuid NOT NULL,
    post_id uuid NOT NULL,
    qualified_at timestamptz NOT NULL,
    counted boolean NOT NULL,
    views_at_write integer NOT NULL,
    PRIMARY KEY (session_id, video_key),
    FOREIGN KEY (session_id, video_key) REFERENCES video_feed_item(session_id, video_key) ON DELETE CASCADE
);
