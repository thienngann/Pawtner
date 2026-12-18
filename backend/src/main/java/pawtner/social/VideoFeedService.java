package pawtner.social;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.common.ApiException;
import pawtner.moderation.ModerationVisibility;

@Service
class VideoFeedService {
    private static final String VISIBLE = """
            (p.user_id = :viewer OR (
                NOT EXISTS (SELECT 1 FROM user_blocks b
                    WHERE (b.blocker_id = :viewer AND b.blocked_id = p.user_id)
                       OR (b.blocker_id = p.user_id AND b.blocked_id = :viewer))
                AND (p.visibility = 'PUBLIC' OR (p.visibility = 'FRIENDS_ONLY'
                    AND EXISTS (SELECT 1 FROM friendships f
                        WHERE f.user_low_id = LEAST(:viewer, p.user_id)
                          AND f.user_high_id = GREATEST(:viewer, p.user_id))))
            )) AND
            """ + ModerationVisibility.POST_NOT_HIDDEN_SQL;
    private static final String ELIGIBLE = "p.video_key = i.video_key AND (" + VISIBLE + ")";
    private static final String CANDIDATES = """
            SELECT slice.ord + :low - 1 AS ordinal, slice.post_id, slice.video_key
            FROM video_feed_session s
            CROSS JOIN LATERAL unnest(s.post_ids[(:low) : (:high)], s.video_keys[(:low) : (:high)])
                WITH ORDINALITY AS slice(post_id, video_key, ord)
            WHERE s.id = :session
            """;
    private static final String NOT_REVOKED = """
            NOT EXISTS (SELECT 1 FROM video_feed_item revoked
                WHERE revoked.session_id = :session AND revoked.ordinal = i.ordinal AND revoked.revoked_at IS NOT NULL)
            """;
    private final JdbcClient jdbc;
    private final byte[] secret;
    private final int openBudget;

    VideoFeedService(JdbcClient jdbc, @Value("${pawtner.video-feed.cursor-secret:}") String configuredSecret,
            @Value("${pawtner.video-feed.opens-per-minute:10}") int openBudget) {
        this.jdbc = jdbc;
        this.openBudget = openBudget;
        if (configuredSecret.isBlank()) {
            secret = new byte[32];
            new SecureRandom().nextBytes(secret);
        } else {
            secret = configuredSecret.getBytes(StandardCharsets.UTF_8);
        }
    }

    record Item(PostController.Post post, UUID videoKey, long ordinal) {}
    record Page(UUID sessionId, OffsetDateTime expiresAt, List<Item> items, String nextCursor,
            String replayCursor, String phase, String status) {}
    record Watch(Long playedMs, Long durationMs) {}
    record Receipt(UUID postId, OffsetDateTime qualifiedAt, boolean counted, int viewsAtWrite) {}
    private record Session(UUID id, OffsetDateTime asOf, OffsetDateTime expiresAt, boolean expired,
            int size, int replayFrom) {}
    private record Position(String phase, long after) {}
    private record Target(UUID postId, UUID videoKey) {}

    @Transactional(timeout = 10)
    public Page open(UUID viewer, int limit) {
        validateLimit(limit);
        // Serialize the per-account opening budget across application instances.
        jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(CAST(:viewer AS text), 1))")
                .param("viewer", viewer).query(Integer.class).single();
        int recent = jdbc.sql("""
                SELECT count(*) FROM video_feed_session
                WHERE user_id = :viewer AND as_of > clock_timestamp() - interval '1 minute'
                """).param("viewer", viewer).query(Integer.class).single();
        if (recent >= openBudget) throw error(HttpStatus.TOO_MANY_REQUESTS, "VIDEO_FEED_RATE_LIMIT");
        Session session = jdbc.sql("""
                WITH stamp AS (SELECT clock_timestamp() AS as_of)
                INSERT INTO video_feed_session (user_id, as_of, expires_at)
                SELECT :viewer, as_of, as_of + interval '2 hours' FROM stamp
                RETURNING id, as_of, expires_at, false AS expired, 0 AS size, 1 AS replay_from
                """).param("viewer", viewer).query(VideoFeedService::mapSession).single();

        Session ranked = jdbc.sql("""
                WITH blocked_authors AS MATERIALIZED (
                    SELECT blocked_id AS author_id FROM user_blocks WHERE blocker_id = :viewer
                    UNION ALL
                    SELECT blocker_id FROM user_blocks WHERE blocked_id = :viewer
                ), friends AS MATERIALIZED (
                    SELECT user_high_id AS author_id FROM friendships WHERE user_low_id = :viewer
                    UNION ALL
                    SELECT user_low_id FROM friendships WHERE user_high_id = :viewer
                ), representatives AS (
                    SELECT DISTINCT ON (p.video_key) p.id, p.video_key, p.created_at,
                        p.likes, p.comments, p.saves, p.shares
                    FROM posts p
                    WHERE p.video_key IS NOT NULL
                        AND (p.user_id = :viewer OR (
                            p.user_id NOT IN (SELECT author_id FROM blocked_authors)
                            AND (p.visibility = 'PUBLIC' OR (p.visibility = 'FRIENDS_ONLY'
                                AND p.user_id IN (SELECT author_id FROM friends)))))
                        AND (
                """ + ModerationVisibility.POST_NOT_HIDDEN_SQL + """
                        )
                    ORDER BY p.video_key, p.created_at DESC, p.id DESC
                ), ranked AS (
                    SELECT p.id, p.video_key, p.created_at,
                        CASE WHEN h.last_watched_at IS NULL THEN 0
                             WHEN h.last_watched_at <= :asOf - interval '48 hours' THEN 1
                             ELSE 2 END AS watch_group,
                        greatest(0, 168 - greatest(0, floor(date_part('epoch', :asOf - p.created_at) / 3600)))
                        + least(48, 2 * (length(ltrim(((1
                            + greatest(0, p.likes)::bigint
                            + 2 * CASE WHEN p.comments = 0 THEN 0 ELSE greatest(0, p.comments::bigint - (
                                SELECT count(*) FROM post_comments c
                                WHERE c.post_id = p.id AND NOT (
                """ + ModerationVisibility.COMMENT_NOT_HIDDEN_SQL + """
                                ))) END
                            + 3 * greatest(0, p.saves)::bigint
                            + greatest(0, p.shares)::bigint)::bit(64))::text, '0')) - 1)) AS score
                    FROM representatives p
                    LEFT JOIN video_watch_history h ON h.video_key = p.video_key AND h.user_id = :viewer
                ), packed AS (
                    SELECT coalesce(array_agg(id), '{}') AS posts,
                        coalesce(array_agg(video_key), '{}') AS videos,
                        (count(*) FILTER (WHERE watch_group = 0) + 1)::int AS replay_from
                    FROM (SELECT id, video_key, watch_group FROM ranked
                        ORDER BY watch_group, CASE WHEN watch_group <> 0 THEN score END DESC, created_at DESC, id DESC) ordered
                )
                UPDATE video_feed_session s
                SET post_ids = packed.posts, video_keys = packed.videos, replay_from = packed.replay_from
                FROM packed WHERE s.id = :session
                RETURNING s.id, s.as_of, s.expires_at, false AS expired,
                    cardinality(s.video_keys) AS size, s.replay_from
                """).param("viewer", viewer).param("asOf", session.asOf()).param("session", session.id())
                .query(VideoFeedService::mapSession).single();
        return page(viewer, ranked, new Position("NEW", 0), limit, true);
    }

    @Transactional(timeout = 10)
    public Page next(UUID viewer, UUID id, String cursor, int limit) {
        validateLimit(limit);
        Session session = session(viewer, id);
        return page(viewer, session, decode(cursor, viewer, id), limit, false);
    }

    private Page page(UUID viewer, Session session, Position position, int limit, boolean opening) {
        boolean isNew = "NEW".equals(position.phase());
        int low = (int) Math.max(Math.min(position.after(), session.size()) + 1, isNew ? 1 : session.replayFrom());
        int end = isNew ? session.replayFrom() - 1 : session.size();
        var rows = new java.util.ArrayList<Item>(limit + 1);
        int batch = 64;
        while (low <= end && rows.size() <= limit) {
            int high = (int) Math.min((long) low + batch - 1, end);
            var available = jdbc.sql("""
                    WITH chosen AS MATERIALIZED (
                        SELECT i.* FROM (
                    """ + CANDIDATES + """
                        ) i JOIN posts p ON p.id = i.post_id
                        WHERE
                    """ + ELIGIBLE + " AND " + NOT_REVOKED + """
                        ORDER BY i.ordinal LIMIT :limit
                    )
                    SELECT i.ordinal, i.video_key, post.* FROM chosen i
                    JOIN LATERAL (
                    """ + PostController.columns() + """
                        WHERE p.id = i.post_id
                    ) post ON true
                    ORDER BY i.ordinal
                    """).param("viewer", viewer).param("session", session.id()).param("low", low)
                    .param("high", high).param("limit", limit + 1 - rows.size())
                    .query(VideoFeedService::mapItem).list();
            rows.addAll(available);
            int visited = rows.size() > limit ? (int) rows.getLast().ordinal() : high;
            if (!opening) revokeInvalid(viewer, session.id(), position.phase(), low, visited);
            low = high + 1;
            batch = Math.min(4096, batch * 4);
        }
        boolean more = rows.size() > limit;
        List<Item> items = List.copyOf(more ? rows.subList(0, limit) : rows);
        boolean canReplay = !more && isNew && session.replayFrom() <= session.size() && hasReplay(viewer, session);
        String next = more ? encode(viewer, session.id(), new Position(position.phase(), items.getLast().ordinal())) : null;
        String replay = canReplay ? encode(viewer, session.id(), new Position("REPLAY", 0)) : null;
        String status = more ? "MORE" : canReplay ? "NEW_EXHAUSTED" : opening && items.isEmpty() ? "EMPTY" : "END";
        return new Page(session.id(), session.expiresAt(), items, next, replay, position.phase(), status);
    }

    private boolean hasReplay(UUID viewer, Session session) {
        return jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM (
                """ + CANDIDATES + """
                ) i JOIN posts p ON p.id = i.post_id WHERE
                """ + ELIGIBLE + " AND " + NOT_REVOKED + ")")
                .param("viewer", viewer).param("session", session.id())
                .param("low", session.replayFrom()).param("high", session.size()).query(Boolean.class).single();
    }

    private void revokeInvalid(UUID viewer, UUID id, String phase, int low, int high) {
        jdbc.sql("""
                INSERT INTO video_feed_item (session_id, ordinal, video_key, phase, revoked_at)
                SELECT :session, i.ordinal, i.video_key, :phase, clock_timestamp() FROM (
                """ + CANDIDATES + """
                ) i WHERE
                """ + NOT_REVOKED + " AND NOT EXISTS (SELECT 1 FROM posts p WHERE p.id = i.post_id AND " + ELIGIBLE + """
                )
                ON CONFLICT (session_id, ordinal) DO UPDATE SET revoked_at = EXCLUDED.revoked_at
                WHERE video_feed_item.revoked_at IS NULL
                """).param("viewer", viewer).param("session", id).param("phase", phase)
                .param("low", low).param("high", high).update();
    }

    @Transactional
    public Item item(UUID viewer, UUID id, long ordinal) {
        Session session = session(viewer, id);
        if (ordinal < 1 || ordinal > session.size()) return null;
        var item = jdbc.sql("""
                SELECT i.ordinal, i.video_key, post.*
                FROM (
                """ + CANDIDATES + """
                ) i JOIN LATERAL (
                """ + PostController.columns() + " WHERE p.id = i.post_id AND " + ELIGIBLE + """
                ) post ON true
                WHERE
                """ + NOT_REVOKED).param("viewer", viewer).param("session", id)
                .param("low", (int) ordinal).param("high", (int) ordinal)
                .query(VideoFeedService::mapItem).optional();
        if (item.isEmpty()) revokeInvalid(viewer, id, phase(session, ordinal), (int) ordinal, (int) ordinal);
        return item.orElse(null);
    }

    @Transactional
    public Receipt watch(UUID viewer, UUID id, long ordinal, Watch watch) {
        Session session = session(viewer, id);
        if (ordinal < 1 || ordinal > session.size()) return null;
        jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(:item, 2))")
                .param("item", id + ":" + ordinal).query(Integer.class).single();
        session(viewer, id);
        var target = jdbc.sql("""
                SELECT i.post_id, i.video_key FROM (
                """ + CANDIDATES + """
                ) i JOIN posts p ON p.id = i.post_id WHERE
                """ + ELIGIBLE + " AND " + NOT_REVOKED)
                .param("viewer", viewer).param("session", id).param("low", (int) ordinal).param("high", (int) ordinal)
                .query((row, n) -> new Target(row.getObject(1, UUID.class), row.getObject(2, UUID.class))).optional();
        if (target.isEmpty()) {
            revokeInvalid(viewer, id, phase(session, ordinal), (int) ordinal, (int) ordinal);
            return null;
        }
        UUID key = target.get().videoKey();
        UUID postId = target.get().postId();
        var previous = jdbc.sql("""
                SELECT post_id, qualified_at, counted, views_at_write FROM video_view_receipt
                WHERE session_id = :session AND video_key = :key
                """).param("session", id).param("key", key).query((row, n) ->
                new Receipt(row.getObject(1, UUID.class), row.getObject(2, OffsetDateTime.class),
                        row.getBoolean(3), row.getInt(4))).optional();
        if (previous.isPresent()) return previous.get();

        validateWatch(watch);
        jdbc.sql("""
                INSERT INTO video_feed_item (session_id, ordinal, video_key, post_id, phase)
                VALUES (:session, :ordinal, :key, :post, :phase)
                ON CONFLICT (session_id, ordinal) DO NOTHING
                """).param("session", id).param("ordinal", ordinal).param("key", key)
                .param("post", postId).param("phase", phase(session, ordinal)).update();
        jdbc.sql("""
                WITH stamp AS (SELECT clock_timestamp() AS watched_at)
                INSERT INTO video_watch_history (user_id, video_key, first_watched_at, last_watched_at)
                SELECT :viewer, :key, watched_at, watched_at FROM stamp ON CONFLICT DO NOTHING
                """).param("viewer", viewer).param("key", key).update();
        jdbc.sql("""
                SELECT 1 FROM video_watch_history WHERE user_id = :viewer AND video_key = :key FOR UPDATE
                """).param("viewer", viewer).param("key", key).query(Integer.class).single();
        session(viewer, id);
        OffsetDateTime now = jdbc.sql("SELECT clock_timestamp()").query(OffsetDateTime.class).single();
        boolean counted = jdbc.sql("""
                SELECT last_counted_at IS NULL OR last_counted_at <= :now - interval '48 hours'
                FROM video_watch_history WHERE user_id = :viewer AND video_key = :key
                """).param("viewer", viewer).param("key", key).param("now", now).query(Boolean.class).single();
        String query = counted
                ? "UPDATE posts p SET views = views + 1 WHERE p.id = :id AND " + VISIBLE + " RETURNING views"
                : "SELECT views FROM posts p WHERE p.id = :id AND " + VISIBLE;
        int views = jdbc.sql(query).param("id", postId).param("viewer", viewer).query(Integer.class)
                .optional().orElseThrow(VideoFeedController::missing);
        jdbc.sql("""
                UPDATE video_watch_history SET last_watched_at = :now,
                    last_counted_at = CASE WHEN :counted THEN :now ELSE last_counted_at END
                WHERE user_id = :viewer AND video_key = :key
                """).param("viewer", viewer).param("key", key).param("now", now).param("counted", counted).update();
        jdbc.sql("""
                INSERT INTO video_view_receipt (session_id, video_key, post_id, qualified_at, counted, views_at_write)
                VALUES (:session, :key, :post, :now, :counted, :views)
                """).param("session", id).param("key", key).param("post", postId)
                .param("now", now).param("counted", counted).param("views", views).update();
        return new Receipt(postId, now, counted, views);
    }

    private static String phase(Session session, long ordinal) {
        return ordinal < session.replayFrom() ? "NEW" : "REPLAY";
    }

    private Session session(UUID viewer, UUID id) {
        Session session = jdbc.sql("""
                SELECT id, as_of, expires_at, expires_at <= clock_timestamp() AS expired,
                    cardinality(video_keys) AS size, replay_from
                FROM video_feed_session WHERE id = :session AND user_id = :viewer FOR KEY SHARE
                """).param("session", id).param("viewer", viewer).query(VideoFeedService::mapSession)
                .optional().orElseThrow(VideoFeedController::missing);
        if (session.expired()) throw error(HttpStatus.GONE, "VIDEO_FEED_EXPIRED");
        return session;
    }

    private static Session mapSession(java.sql.ResultSet row, int n) throws java.sql.SQLException {
        return new Session(row.getObject("id", UUID.class), row.getObject("as_of", OffsetDateTime.class),
                row.getObject("expires_at", OffsetDateTime.class), row.getBoolean("expired"),
                row.getInt("size"), row.getInt("replay_from"));
    }

    private static Item mapItem(java.sql.ResultSet row, int n) throws java.sql.SQLException {
        return new Item(PostController.map(row, n), row.getObject("video_key", UUID.class), row.getLong("ordinal"));
    }

    private static void validateLimit(int limit) {
        if (limit < 1 || limit > 20) throw error(HttpStatus.BAD_REQUEST, "VIDEO_FEED_LIMIT_INVALID");
    }

    private static void validateWatch(Watch watch) {
        if (watch == null || watch.playedMs() == null || watch.playedMs() <= 0 || watch.playedMs() > 7_200_000
                || (watch.durationMs() != null && (watch.durationMs() <= 0 || watch.durationMs() > 86_400_000))) {
            throw error(HttpStatus.UNPROCESSABLE_ENTITY, "VIDEO_FEED_WATCH_INVALID");
        }
        long threshold = watch.durationMs() == null ? 1000 : Math.min(1000, (4 * watch.durationMs() + 4) / 5);
        if (watch.playedMs() < threshold) throw error(HttpStatus.UNPROCESSABLE_ENTITY, "VIDEO_FEED_WATCH_TOO_SHORT");
    }

    private String encode(UUID viewer, UUID id, Position position) {
        String value = "1:" + viewer + ":" + id + ":" + position.phase() + ":" + position.after();
        return Base64.getUrlEncoder().withoutPadding().encodeToString(value.getBytes(StandardCharsets.US_ASCII))
                + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(sign(value));
    }

    private Position decode(String cursor, UUID viewer, UUID id) {
        try {
            if (cursor.length() > 256) throw new IllegalArgumentException();
            String[] parts = cursor.split("\\.", -1);
            if (parts.length != 2) throw new IllegalArgumentException();
            String value = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.US_ASCII);
            if (!MessageDigest.isEqual(sign(value), Base64.getUrlDecoder().decode(parts[1]))) throw new IllegalArgumentException();
            String[] fields = value.split(":", -1);
            if (fields.length != 5 || !"1".equals(fields[0])) throw new IllegalArgumentException();
            if (!viewer.toString().equals(fields[1])) throw VideoFeedController.missing();
            if (!id.toString().equals(fields[2]) || !List.of("NEW", "REPLAY").contains(fields[3])) {
                throw new IllegalArgumentException();
            }
            long after = Long.parseLong(fields[4]);
            if (after < 0) throw new IllegalArgumentException();
            return new Position(fields[3], after);
        } catch (IllegalArgumentException exception) {
            throw error(HttpStatus.BAD_REQUEST, "VIDEO_FEED_CURSOR_INVALID");
        }
    }

    private byte[] sign(String value) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret, "HmacSHA256"));
            return mac.doFinal(value.getBytes(StandardCharsets.US_ASCII));
        } catch (java.security.GeneralSecurityException exception) {
            throw new IllegalStateException(exception);
        }
    }

    static ApiException error(HttpStatus status, String code) {
        return new ApiException(status, code, "Không thể xử lý yêu cầu Video Feed.");
    }
}
