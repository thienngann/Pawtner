package pawtner.notification;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Repository
public class NotificationRepository {
    private final JdbcClient jdbc;
    private final JsonMapper json;

    public NotificationRepository(JdbcClient jdbc, JsonMapper json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    private static final String COLUMNS = "id, type, title, body, url, data, created_at, read_at";

    public record Item(UUID id, NotificationType type, String title, String body, String url, JsonNode data,
            OffsetDateTime createdAt, OffsetDateTime readAt) {}

    record Cursor(OffsetDateTime createdAt, UUID id) {}

    private org.springframework.jdbc.core.RowMapper<Item> mapper() {
        return (row, index) -> {
            String data = row.getString("data");
            return new Item(row.getObject("id", UUID.class), NotificationType.valueOf(row.getString("type")),
                    row.getString("title"), row.getString("body"), row.getString("url"),
                    data == null ? null : json.readTree(data), row.getObject("created_at", OffsetDateTime.class),
                    row.getObject("read_at", OffsetDateTime.class));
        };
    }

    List<Item> list(UUID userId, Cursor cursor, int limit, boolean unreadOnly) {
        var query = jdbc.sql("SELECT " + COLUMNS + " FROM notifications WHERE user_id = :userId"
                + (unreadOnly ? " AND read_at IS NULL" : "")
                + (cursor == null ? "" : " AND (created_at, id) < (:createdAt, :id)")
                + " ORDER BY created_at DESC, id DESC LIMIT :limit")
                .param("userId", userId).param("limit", limit);
        if (cursor != null) query.param("createdAt", cursor.createdAt()).param("id", cursor.id());
        return query.query(mapper()).list();
    }

    void publishAppointmentUpdate(UUID id, NotificationStreamRegistry streams) {
        jdbc.sql("""
                SELECT n.user_id FROM notifications n LEFT JOIN notification_preferences p ON p.user_id=n.user_id
                WHERE n.id=? AND coalesce(p.in_app_enabled,true) AND coalesce(p.booking_enabled,true)
                """).param(id).query(UUID.class).optional().ifPresent(user ->
            jdbc.sql("SELECT " + COLUMNS + " FROM notifications WHERE user_id=? AND id=?")
                .params(user,id).query(mapper()).optional().ifPresent(item -> streams.publish(user,item)));
    }

    long unreadCount(UUID userId) {
        return jdbc.sql("SELECT count(*) FROM notifications WHERE user_id = :userId AND read_at IS NULL")
                .param("userId", userId).query(Long.class).single();
    }

    List<UUID> adminIds() {
        return jdbc.sql("SELECT id FROM users WHERE role = 'ADMIN'").query(UUID.class).list();
    }

    Item markRead(UUID userId, UUID id) {
        return jdbc.sql("""
                UPDATE notifications SET read_at = COALESCE(read_at, clock_timestamp())
                WHERE user_id = :userId AND id = :id RETURNING
                """ + COLUMNS).param("userId", userId).param("id", id).query(mapper()).optional().orElse(null);
    }

    void markAllRead(UUID userId) {
        jdbc.sql("UPDATE notifications SET read_at = clock_timestamp() WHERE user_id = :userId AND read_at IS NULL")
                .param("userId", userId).update();
    }

    String actorDataJson(String actorName, String actorAvatarUrl) {
        boolean hasName = actorName != null && !actorName.isBlank();
        boolean hasAvatar = actorAvatarUrl != null && !actorAvatarUrl.isBlank();
        if (!hasName && !hasAvatar) return null;
        var map = new java.util.LinkedHashMap<String, Object>();
        if (hasName) map.put("actorName", actorName.trim());
        if (hasAvatar) map.put("actorAvatarUrl", actorAvatarUrl.trim());
        return json.writeValueAsString(map);
    }

    Item insert(UUID userId, NotificationType type, String title, String body, String url, String dataJson) {
        return jdbc.sql("""
                INSERT INTO notifications (user_id, type, title, body, url, data)
                VALUES (:userId, :type, :title, :body, :url, CAST(:data AS jsonb)) RETURNING
                """ + COLUMNS).param("userId", userId).param("type", type.name())
                .param("title", title).param("body", body).param("url", url).param("data", dataJson)
                .query(mapper()).single();
    }

    public Item insertIdempotent(
            UUID userId,
            NotificationType type,
            String title,
            String body,
            String url,
            String dataJson,
            String eventKey) {
        return jdbc.sql("""
                INSERT INTO notifications (user_id, type, title, body, url, data, event_key)
                VALUES (:userId, :type, :title, :body, :url, CAST(:data AS jsonb), :eventKey)
                ON CONFLICT (user_id, event_key) WHERE event_key IS NOT NULL DO NOTHING
                RETURNING
                """ + COLUMNS)
                .param("userId", userId)
                .param("type", type.name())
                .param("title", title)
                .param("body", body)
                .param("url", url)
                .param("data", dataJson)
                .param("eventKey", eventKey)
                .query(mapper())
                .optional()
                .orElse(null);
    }
}
