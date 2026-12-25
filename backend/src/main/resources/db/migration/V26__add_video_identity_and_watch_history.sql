CREATE TABLE video_identity (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sha256 bytea CHECK (octet_length(sha256) = 32),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_video_identity_sha256 ON video_identity (sha256) WHERE sha256 IS NOT NULL;

CREATE TABLE video_source (
    source_kind text NOT NULL CHECK (source_kind IN ('seed', 'upload', 'external')),
    source_key bytea NOT NULL CHECK (octet_length(source_key) = 32),
    source_url text NOT NULL,
    video_key uuid NOT NULL REFERENCES video_identity(id),
    uploaded_by uuid REFERENCES users(id) ON DELETE SET NULL,
    hash_status text NOT NULL CHECK (hash_status IN ('verified', 'url_only')),
    PRIMARY KEY (source_kind, source_key)
);
CREATE INDEX ix_video_source_video ON video_source (video_key);
CREATE INDEX ix_video_source_uploader ON video_source (uploaded_by) WHERE uploaded_by IS NOT NULL;

ALTER TABLE posts ADD COLUMN video_key uuid REFERENCES video_identity(id);
CREATE INDEX ix_posts_video ON posts (video_key, created_at DESC, id DESC) WHERE video_key IS NOT NULL;
CREATE INDEX ix_posts_video_backfill ON posts (id)
    WHERE video_key IS NULL AND video_url IS NOT NULL AND btrim(video_url) <> '';

CREATE TABLE video_watch_history (
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    video_key uuid NOT NULL REFERENCES video_identity(id),
    first_watched_at timestamptz NOT NULL,
    last_watched_at timestamptz NOT NULL,
    last_counted_at timestamptz,
    PRIMARY KEY (user_id, video_key),
    CHECK (first_watched_at <= last_watched_at),
    CHECK (last_counted_at BETWEEN first_watched_at AND last_watched_at)
);
CREATE INDEX ix_video_watch_history_video ON video_watch_history (video_key);
