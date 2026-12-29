package pawtner.shop;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.features.chat.service.ChatService;
import pawtner.notification.NotificationService;
import tools.jackson.databind.ObjectMapper;

@Service
public class AppointmentEventService {
    private static final Logger log = LoggerFactory.getLogger(AppointmentEventService.class);
    private static final ZoneId SHOP_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter SLOT_FORMAT = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");

    private final JdbcClient db;
    private final ObjectMapper json;
    private final NotificationService notifications;
    private final ChatService chat;

    public AppointmentEventService(
            JdbcClient db,
            ObjectMapper json,
            NotificationService notifications,
            ChatService chat) {
        this.db = db;
        this.json = json;
        this.notifications = notifications;
        this.chat = chat;
    }

    private record AppointmentContext(
            UUID customerId,
            UUID shopId,
            UUID shopOwnerId,
            String shopName,
            UUID petId,
            String petName,
            String petAvatarUrl,
            String serviceSummary,
            java.math.BigDecimal totalPrice,
            OffsetDateTime scheduledAt,
            String status) {}

    private record OutboxRow(
            UUID id,
            UUID appointmentId,
            String eventKey,
            String eventType,
            UUID customerId,
            UUID shopId,
            UUID shopOwnerId,
            String notificationTitle,
            String notificationBody,
            String notificationUrl,
            String chatText,
            String metadata,
            OffsetDateTime notificationDeliveredAt,
            OffsetDateTime chatDeliveredAt) {}

    public void suppressDbTrigger() {
        db.sql("SELECT set_config('pawtner.skip_appointment_trigger', 'on', true)")
                .query(String.class).optional();
    }

    public static String formatSlot(OffsetDateTime time) {
        return time == null ? "" : SLOT_FORMAT.format(time.atZoneSameInstant(SHOP_ZONE));
    }

    public static String shortCode(UUID id) {
        if (id == null) return "";
        String hex = id.toString().replace("-", "");
        return "#" + hex.substring(Math.max(0, hex.length() - 6)).toUpperCase(java.util.Locale.ROOT);
    }

    @Transactional
    public UUID recordAndDeliver(
            UUID appointmentId,
            String eventKey,
            String eventType,
            UUID actorId,
            String notificationTitle,
            String notificationBody,
            String chatText,
            Map<String, Object> extraMetadata) {
        AppointmentContext ctx = db.sql("""
                SELECT a.user_id AS customer_id, s.id AS shop_id, s.owner_id AS shop_owner_id,
                       s.name AS shop_name, p.id AS pet_id, p.name AS pet_name,
                       p.profile->>'avatarUrl' AS pet_avatar_url,
                       (
                           SELECT string_agg(aps.name, ' · ' ORDER BY aps.position)
                           FROM appointment_services aps
                           WHERE aps.appointment_id = a.id
                       ) AS service_summary,
                       CASE WHEN EXISTS (SELECT FROM appointment_services i WHERE i.appointment_id=a.id)
                           THEN (SELECT CASE WHEN count(*)=count(price) THEN sum(price) END
                                 FROM appointment_services i WHERE i.appointment_id=a.id)
                           ELSE v.price END AS total_price,
                       a.scheduled_at, a.status
                FROM appointments a
                JOIN services v ON v.id = a.service_id
                JOIN shops s ON s.id = v.shop_id
                JOIN pets p ON p.id = a.pet_id
                WHERE a.id = :id
                """).param("id", appointmentId).query(AppointmentContext.class).single();

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("appointmentId", appointmentId.toString());
        metadata.put("shopId", ctx.shopId().toString());
        metadata.put("shopName", ctx.shopName());
        metadata.put("petId", ctx.petId().toString());
        metadata.put("petName", ctx.petName());
        if (ctx.petAvatarUrl() != null && !ctx.petAvatarUrl().isBlank()) {
            metadata.put("petAvatarUrl", ctx.petAvatarUrl());
        }
        if (ctx.serviceSummary() != null && !ctx.serviceSummary().isBlank()) {
            metadata.put("serviceSummary", ctx.serviceSummary());
        }
        metadata.put("totalPrice", ctx.totalPrice());
        metadata.put("priceKnown", ctx.totalPrice() != null);
        metadata.put("status", ctx.status());
        metadata.put("scheduledAt", ctx.scheduledAt().toInstant().toString());
        metadata.put("scheduledLabel", formatSlot(ctx.scheduledAt()));
        metadata.put("eventType", eventType);
        if (extraMetadata != null) {
            metadata.putAll(extraMetadata);
        }

        String url = "/booking?appointment=" + appointmentId;
        String metadataJson = json.writeValueAsString(metadata);

        db.sql("""
                INSERT INTO appointment_event_outbox (
                    appointment_id, event_key, event_type, actor_id,
                    customer_id, shop_id, shop_owner_id,
                    notification_title, notification_body, notification_url, chat_text, metadata
                ) VALUES (
                    :appointmentId, :eventKey, :eventType, :actorId,
                    :customerId, :shopId, :shopOwnerId,
                    :title, :body, :url, :chatText, CAST(:metadata AS jsonb)
                )
                ON CONFLICT (event_key) DO NOTHING
                """)
                .param("appointmentId", appointmentId)
                .param("eventKey", eventKey)
                .param("eventType", eventType)
                .param("actorId", actorId)
                .param("customerId", ctx.customerId())
                .param("shopId", ctx.shopId())
                .param("shopOwnerId", ctx.shopOwnerId())
                .param("title", notificationTitle)
                .param("body", notificationBody)
                .param("url", url)
                .param("chatText", chatText)
                .param("metadata", metadataJson)
                .update();

        UUID outboxId = db.sql("SELECT id FROM appointment_event_outbox WHERE event_key = :eventKey")
                .param("eventKey", eventKey).query(UUID.class).single();
        deliverOutbox(outboxId);
        return outboxId;
    }

    @Transactional
    public void deliverIfPending(String eventKey) {
        db.sql("""
                SELECT id FROM appointment_event_outbox
                WHERE event_key = :eventKey
                  AND (notification_delivered_at IS NULL OR chat_delivered_at IS NULL)
                """).param("eventKey", eventKey).query(UUID.class).optional()
                .ifPresent(this::deliverOutbox);
    }

    @Transactional
    public void deliverOutbox(UUID outboxId) {
        OutboxRow row = db.sql("""
                SELECT id, appointment_id, event_key, event_type, customer_id, shop_id, shop_owner_id,
                       notification_title, notification_body, notification_url, chat_text,
                       metadata::text AS metadata, notification_delivered_at, chat_delivered_at
                FROM appointment_event_outbox
                WHERE id = :id
                FOR UPDATE
                """).param("id", outboxId).query(OutboxRow.class).optional().orElse(null);
        if (row == null) return;

        if (row.notificationDeliveredAt() == null) {
            record ActorSummary(String name, String avatarUrl) {}
            ActorSummary customer = db.sql("SELECT full_name AS name, avatar_url FROM users WHERE id = :id")
                    .param("id", row.customerId()).query(ActorSummary.class).optional().orElse(null);
            ActorSummary shop = db.sql("SELECT name, image_url AS avatar_url FROM shops WHERE id = :id")
                    .param("id", row.shopId()).query(ActorSummary.class).optional().orElse(null);
            Set<UUID> recipients = new LinkedHashSet<>();
            recipients.add(row.customerId());
            recipients.add(row.shopOwnerId());
            var metadata = json.readTree(row.metadata());
            Map<String, Object> baseData = new LinkedHashMap<>();
            baseData.put("appointmentId", row.appointmentId().toString());
            baseData.put("shopId", row.shopId().toString());
            baseData.put("eventType", row.eventType());
            baseData.put("priceKnown", metadata.path("priceKnown").asBoolean(false));
            baseData.put("totalPrice", metadata.path("totalPrice").isNumber()
                    ? metadata.path("totalPrice").decimalValue() : null);
            for (UUID recipient : recipients) {
                boolean toShopOwner = recipient.equals(row.shopOwnerId());
                ActorSummary actor = toShopOwner ? customer : shop;
                Map<String, Object> notificationData = new LinkedHashMap<>(baseData);
                if (actor != null) {
                    if (actor.name() != null && !actor.name().isBlank()) {
                        notificationData.put("actorName", actor.name().trim());
                    }
                    if (actor.avatarUrl() != null && !actor.avatarUrl().isBlank()) {
                        notificationData.put("actorAvatarUrl", actor.avatarUrl().trim());
                    }
                }
                if (!toShopOwner) {
                    notificationData.put("actorIsShop", true);
                }
                String dataJson = json.writeValueAsString(notificationData);
                String body = row.notificationBody();
                if ("BOOKED".equals(row.eventType()) && toShopOwner && metadata.hasNonNull("customerName")) {
                    String id = row.appointmentId().toString();
                    String reference = id.substring(id.length() - 6).toUpperCase(Locale.ROOT);
                    body = "%s đã đặt lịch #%s cho %s với dịch vụ %s.".formatted(
                            metadata.path("customerName").asString(), reference,
                            metadata.path("petName").asString(), metadata.path("serviceSummary").asString());
                }
                notifications.sendBookingIdempotent(
                        recipient,
                        row.notificationTitle(),
                        body,
                        row.notificationUrl(),
                        dataJson,
                        row.eventKey());
            }
            db.sql("UPDATE appointment_event_outbox SET notification_delivered_at = now() WHERE id = :id")
                    .param("id", row.id()).update();
        }

        if (row.chatDeliveredAt() == null) {
            chat.postSystemAppointmentMessage(
                    row.shopId(),
                    row.customerId(),
                    row.appointmentId(),
                    row.eventKey(),
                    row.chatText(),
                    row.metadata());
            db.sql("UPDATE appointment_event_outbox SET chat_delivered_at = now() WHERE id = :id")
                    .param("id", row.id()).update();
        }
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
    @Transactional
    public void expireOverdueAppointments() {
        record Overdue(UUID id, String status) {}
        List<Overdue> overdue = db.sql("""
                SELECT id,status FROM appointments
                WHERE (status='PENDING' AND scheduled_at < now() - interval '30 minutes')
                   OR (status='CONFIRMED' AND scheduled_at < now() - interval '60 minutes')
                ORDER BY scheduled_at LIMIT 50 FOR UPDATE SKIP LOCKED
                """).query(Overdue.class).list();
        if (overdue.isEmpty()) return;
        suppressDbTrigger();
        for (Overdue item : overdue) {
            String next = item.status().equals("PENDING") ? "EXPIRED" : "NO_SHOW";
            db.sql("UPDATE appointments SET status=:status WHERE id=:id")
                    .param("status", next).param("id", item.id()).update();
            String message = next.equals("EXPIRED") ? "Lịch hẹn đã hết hạn xác nhận." : "Lịch hẹn được ghi nhận vắng mặt.";
            recordAndDeliver(item.id(), "appointment:" + item.id() + ":" + next, next, null,
                    "Lịch hẹn đã cập nhật", message, message, Map.of("fromStatus", item.status(), "toStatus", next));
        }
    }

    @Scheduled(fixedDelay = 15_000)
    public void retryPendingOutbox() {
        try {
            List<UUID> pending = db.sql("""
                    SELECT id FROM appointment_event_outbox
                    WHERE notification_delivered_at IS NULL OR chat_delivered_at IS NULL
                    ORDER BY created_at
                    LIMIT 50
                    """).query(UUID.class).list();
            for (UUID outboxId : pending) {
                try {
                    deliverOutbox(outboxId);
                } catch (RuntimeException ex) {
                    log.warn("Failed delivering appointment outbox event {}", outboxId, ex);
                }
            }
        } catch (DataAccessException ex) {
            log.debug("Skipping appointment outbox poll: {}", ex.getMessage());
        }
    }
}
