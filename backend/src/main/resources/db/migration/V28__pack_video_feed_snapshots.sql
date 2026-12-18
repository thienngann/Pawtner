-- The ordered arrays freeze membership and ordinal. Item rows are allocated for
-- receipts and revocations, so opening a session does not write one row per clip.
ALTER TABLE video_feed_session
    ADD COLUMN post_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
    ADD COLUMN video_keys uuid[] NOT NULL DEFAULT '{}'::uuid[],
    ADD COLUMN replay_from integer NOT NULL DEFAULT 1,
    ADD CONSTRAINT video_feed_snapshot_lengths CHECK (cardinality(post_ids) = cardinality(video_keys)),
    ADD CONSTRAINT video_feed_snapshot_phase CHECK (replay_from BETWEEN 1 AND cardinality(video_keys) + 1);

UPDATE video_feed_session s
SET post_ids = packed.post_ids, video_keys = packed.video_keys, replay_from = packed.replay_from
FROM (
    SELECT session_id, array_agg(post_id ORDER BY ordinal) AS post_ids,
        array_agg(video_key ORDER BY ordinal) AS video_keys,
        (count(*) FILTER (WHERE phase = 'NEW') + 1)::int AS replay_from
    FROM video_feed_item
    GROUP BY session_id
) packed
WHERE s.id = packed.session_id;
