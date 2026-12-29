package pawtner.features.chat.service;

import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import pawtner.common.ApiException;
import pawtner.features.chat.model.ChatMessageItem;
import pawtner.moderation.ModerationData;
import pawtner.moderation.ModerationService;
import tools.jackson.databind.ObjectMapper;

@Service
public class ChatService {
    private static final Pattern SHOP_CONVERSATION = Pattern.compile("^shop:([0-9a-fA-F-]{36}):([0-9a-fA-F-]{36})$");
    private static final Pattern DM_CONVERSATION = Pattern.compile("^dm:([0-9a-fA-F-]{36}):([0-9a-fA-F-]{36})$");
    private static final Map<String, String> IMAGE_TYPES = Map.of(
            "jpg", "image/jpeg", "jpeg", "image/jpeg", "png", "image/png",
            "webp", "image/webp", "gif", "image/gif", "avif", "image/avif");
    private static final Map<String, String> AUDIO_TYPES = Map.of(
            "webm", "audio/webm", "ogg", "audio/ogg", "oga", "audio/ogg",
            "m4a", "audio/mp4", "mp4", "audio/mp4", "mp3", "audio/mpeg", "wav", "audio/wav");

    private final JdbcClient db;
    private final ObjectMapper json;
    private final ModerationService moderation;

    public ChatService(JdbcClient db, ObjectMapper json, ModerationService moderation) {
        this.db = db;
        this.json = json;
        this.moderation = moderation;
    }

    public record ConversationSummary(
            String id,
            String kind,
            UUID shopId,
            String shopName,
            UUID customerId,
            String customerName,
            String peerId,
            String peerName,
            String peerAvatarUrl,
            long unreadCount,
            ChatMessageItem lastMessage,
            UUID latestAppointmentId,
            boolean muted,
            String nickname) {}

    public record AttachmentContent(String filename, String contentType, byte[] content) {}

    private record AttachmentReference(UUID id, String name, String kind, int size) {}

    private record ResolvedConversation(
            String canonicalId,
            String kind,
            UUID shopId,
            UUID customerId,
            UUID participantA,
            UUID participantB) {}

    private record UserRow(UUID id, String email, String fullName) {}
    private record ShopRow(UUID id, UUID ownerId, String name) {}
    private record MessageRow(
            UUID id,
            String conversationId,
            UUID senderId,
            String senderEmail,
            String senderName,
            String messageType,
            UUID appointmentId,
            String metadata,
            String text,
            OffsetDateTime sentAt,
            boolean removedForEveryone) {}
    private record ConversationRow(
            String id,
            String kind,
            UUID shopId,
            String shopName,
            String shopAvatarUrl,
            UUID shopOwnerId,
            UUID customerId,
            String customerName,
            String customerAvatarUrl,
            UUID participantA,
            String participantAName,
            String participantAAvatarUrl,
            UUID participantB,
            String participantBName,
            String participantBAvatarUrl,
            long unreadCount,
            UUID lastMessageId,
            UUID lastSenderId,
            String lastSenderEmail,
            String lastSenderName,
            String lastMessageType,
            UUID lastAppointmentId,
            String lastMetadata,
            String lastText,
            OffsetDateTime lastSentAt,
            Boolean lastRemovedForEveryone,
            UUID latestAppointmentId,
            Boolean muted,
            String nickname) {}

    public static String shopConversationId(UUID shopId, UUID customerId) {
        return "shop:" + shopId + ":" + customerId;
    }

    public static String directConversationId(UUID first, UUID second) {
        String a = first.toString();
        String b = second.toString();
        return a.compareTo(b) <= 0 ? "dm:" + a + ":" + b : "dm:" + b + ":" + a;
    }

    @Transactional(readOnly = true)
    public List<ConversationSummary> listConversations(UUID currentUser) {
        return listConversations(currentUser, "ALL", null);
    }

    @Transactional(readOnly = true)
    public List<ConversationSummary> listConversations(UUID currentUser, String scope, UUID shopId) {
        String normalizedScope = scope == null ? "ALL" : scope.strip().toUpperCase(Locale.ROOT);
        boolean filterByShop = "SHOP".equals(normalizedScope) && shopId != null;
        String scopeClause = switch (normalizedScope) {
            case "PERSONAL" -> "(c.kind = 'SHOP_CUSTOMER' AND c.customer_id = :user) OR (c.kind = 'DIRECT' AND (c.participant_a = :user OR c.participant_b = :user))";
            case "SHOP" -> filterByShop
                ? "c.kind = 'SHOP_CUSTOMER' AND s.owner_id = :user AND c.shop_id = :shopId"
                : "c.kind = 'SHOP_CUSTOMER' AND s.owner_id = :user";
            default -> "(c.kind = 'SHOP_CUSTOMER' AND (c.customer_id = :user OR s.owner_id = :user)) OR (c.kind = 'DIRECT' AND (c.participant_a = :user OR c.participant_b = :user))";
        };
        String sql = """
                SELECT c.id, c.kind, c.shop_id, s.name AS shop_name, s.image_url AS shop_avatar_url, s.owner_id AS shop_owner_id,
                       c.customer_id, cu.full_name AS customer_name, cu.avatar_url AS customer_avatar_url,
                       c.participant_a, pa.full_name AS participant_a_name, pa.avatar_url AS participant_a_avatar_url,
                       c.participant_b, pb.full_name AS participant_b_name, pb.avatar_url AS participant_b_avatar_url,
                       GREATEST(
                           coalesce((
                               SELECT count(*) FROM chat_messages m
                               WHERE m.conversation_id = c.id
                                 AND m.removed_for_everyone = false
                                 AND m.message_type = 'TEXT'
                                 AND m.sender_id IS DISTINCT FROM :user
                                 AND (st.last_read_at IS NULL OR m.sent_at > st.last_read_at)
                           ), 0),
                           CASE WHEN coalesce(st.marked_unread, false) THEN 1 ELSE 0 END
                       ) AS unread_count,
                       lm.id AS last_message_id, lm.sender_id AS last_sender_id,
                       lm.sender_email AS last_sender_email, lm.sender_name AS last_sender_name,
                       lm.message_type AS last_message_type, lm.appointment_id AS last_appointment_id,
                       lm.metadata::text AS last_metadata, lm.text AS last_text,
                       lm.sent_at AS last_sent_at, lm.removed_for_everyone AS last_removed_for_everyone,
                       coalesce(
                           (SELECT a.id FROM appointments a JOIN services v ON v.id = a.service_id
                            WHERE v.shop_id = c.shop_id AND a.user_id = c.customer_id
                            ORDER BY a.scheduled_at DESC, a.id DESC LIMIT 1),
                           lm.appointment_id
                       ) AS latest_appointment_id,
                       coalesce(st.muted, false) AS muted,
                       st.nickname
                FROM chat_conversations c
                LEFT JOIN shops s ON s.id = c.shop_id
                LEFT JOIN users cu ON cu.id = c.customer_id
                LEFT JOIN users pa ON pa.id = c.participant_a
                LEFT JOIN users pb ON pb.id = c.participant_b
                LEFT JOIN chat_user_state st ON st.conversation_id = c.id AND st.user_id = :user
                LEFT JOIN LATERAL (
                    SELECT id, sender_id, sender_email, sender_name, message_type, appointment_id,
                           metadata, text, sent_at, removed_for_everyone
                    FROM chat_messages
                    WHERE conversation_id = c.id
                    ORDER BY sent_at DESC, id DESC
                    LIMIT 1
                ) lm ON true
                WHERE """ + " " + scopeClause + " " + """
                ORDER BY coalesce(lm.sent_at, c.updated_at, c.created_at) DESC, c.id
                """;
        JdbcClient.StatementSpec spec = db.sql(sql).param("user", currentUser);
        if (filterByShop) {
            spec = spec.param("shopId", shopId);
        }
        List<ConversationRow> rows = spec.query(ConversationRow.class).list();

        return rows.stream().map(row -> {
            ChatMessageItem last = null;
            if (row.lastMessageId() != null) {
                last = mapItem(new MessageRow(
                        row.lastMessageId(), row.id(), row.lastSenderId(), row.lastSenderEmail(),
                        row.lastSenderName(), row.lastMessageType(), row.lastAppointmentId(),
                        row.lastMetadata(), row.lastText(), row.lastSentAt(),
                        Boolean.TRUE.equals(row.lastRemovedForEveryone())));
            }
            String peerId;
            String peerName;
            String peerAvatarUrl;
            if ("SHOP_CUSTOMER".equals(row.kind())) {
                boolean isShopSide = currentUser.equals(row.shopOwnerId()) && !currentUser.equals(row.customerId());
                if (isShopSide) {
                    peerId = row.customerId() != null ? row.customerId().toString() : "";
                    peerName = row.customerName() != null ? row.customerName() : "Khách hàng";
                    peerAvatarUrl = row.customerAvatarUrl();
                } else {
                    peerId = row.shopId() != null ? row.shopId().toString() : "";
                    peerName = row.shopName() != null ? row.shopName() : "Cửa hàng";
                    peerAvatarUrl = row.shopAvatarUrl();
                }
            } else {
                boolean isA = currentUser.equals(row.participantA());
                UUID other = isA ? row.participantB() : row.participantA();
                peerId = other != null ? other.toString() : "";
                peerName = isA ? row.participantBName() : row.participantAName();
                peerAvatarUrl = isA ? row.participantBAvatarUrl() : row.participantAAvatarUrl();
            }
            return new ConversationSummary(
                    row.id(), row.kind(), row.shopId(), row.shopName(),
                    row.customerId(), row.customerName(), peerId, peerName == null ? "" : peerName, peerAvatarUrl,
                    row.unreadCount(), last, row.latestAppointmentId(),
                    Boolean.TRUE.equals(row.muted()), row.nickname());
        }).toList();
    }

    @Transactional(readOnly = true)
    public List<ChatMessageItem> getMessages(UUID currentUser, String rawConversationId) {
        ResolvedConversation resolved = resolveAndAuthorize(currentUser, rawConversationId);
        return db.sql("""
                SELECT m.id, m.conversation_id, m.sender_id, m.sender_email, m.sender_name, m.message_type,
                       m.appointment_id,
                       CASE WHEN m.appointment_id IS NULL THEN m.metadata::text
                            ELSE (
                                (COALESCE(m.metadata, '{}'::jsonb) - 'scheduledLabel' - 'scheduledAt' - 'status' - 'petId' - 'petName' - 'petAvatarUrl' - 'serviceSummary') || COALESCE((
                                    SELECT jsonb_build_object(
                                        'appointmentId', a.id::text,
                                        'petId', p.id::text,
                                        'petName', p.name,
                                        'petAvatarUrl', p.profile->>'avatarUrl',
                                        'scheduledAt', a.scheduled_at,
                                        'status', a.status,
                                        'serviceSummary', COALESCE((
                                            SELECT string_agg(aps.name, ' · ' ORDER BY aps.position)
                                            FROM appointment_services aps
                                            WHERE aps.appointment_id = a.id
                                        ), v.name)
                                    )
                                    FROM appointments a
                                    JOIN pets p ON p.id = a.pet_id
                                    JOIN services v ON v.id = a.service_id
                                    WHERE a.id = m.appointment_id
                                ), '{}'::jsonb)
                            )::text
                       END AS metadata,
                       m.text, m.sent_at, m.removed_for_everyone
                FROM chat_messages m
                WHERE m.conversation_id = :conv
                ORDER BY m.sent_at ASC, m.id ASC
                """).param("conv", resolved.canonicalId()).query(MessageRow.class).list()
                .stream().map(this::mapItem).toList();
    }

    @Transactional
    public ChatMessageItem sendMessage(UUID currentUser, String rawConversationId, String text) {
        return sendMessage(currentUser, rawConversationId, text, List.of());
    }

    @Transactional
    public ChatMessageItem sendMessage(UUID currentUser, String rawConversationId, String text, List<MultipartFile> attachments) {
        String cleanText = text == null ? "" : text.strip();
        if (cleanText.isEmpty() && attachments.isEmpty()) {
            throw badRequest("Nội dung tin nhắn không được để trống.");
        }
        if (attachments.size() > 5 || attachments.stream().anyMatch(file -> file.getSize() > 10_000_000)) {
            throw badRequest("Mỗi tin nhắn có thể đính kèm tối đa 5 tệp, mỗi tệp tối đa 10 MB.");
        }
        if (cleanText.length() > 4000) {
            throw badRequest("Tin nhắn tối đa 4000 ký tự.");
        }
        ResolvedConversation resolved = resolveAndAuthorize(currentUser, rawConversationId);
        ensureNotBlocked(currentUser, resolved);
        ensureConversation(resolved);

        UserRow sender = db.sql("SELECT id, email, full_name FROM users WHERE id = :id")
                .param("id", currentUser).query(UserRow.class).single();

        MessageRow inserted = db.sql("""
                INSERT INTO chat_messages (
                    conversation_id, sender_id, sender_email, sender_name, message_type, text
                ) VALUES (:conv, :senderId, :email, :name, 'TEXT', :text)
                RETURNING id, conversation_id, sender_id, sender_email, sender_name, message_type,
                          appointment_id, metadata::text AS metadata, text, sent_at, removed_for_everyone
                """).param("conv", resolved.canonicalId()).param("senderId", sender.id())
                .param("email", sender.email()).param("name", sender.fullName()).param("text", cleanText)
                .query(MessageRow.class).single();
        ChatMessageItem item = mapItem(inserted);
        if (!attachments.isEmpty()) {
            List<AttachmentReference> references = new ArrayList<>(attachments.size());
            for (MultipartFile attachment : attachments) {
                references.add(saveAttachment(inserted.id(), attachment));
            }
            item.metadata = json.valueToTree(Map.of("attachments", references));
            db.sql("UPDATE chat_messages SET metadata = CAST(:metadata AS jsonb) WHERE id = :id")
                    .param("metadata", item.metadata.toString()).param("id", inserted.id()).update();
        }
        db.sql("UPDATE chat_conversations SET updated_at = now() WHERE id = :id")
                .param("id", resolved.canonicalId()).update();
        return item;
    }

    private AttachmentReference saveAttachment(UUID messageId, MultipartFile file) {
        String filename = file.getOriginalFilename();
        filename = filename == null ? "" : filename.replace('\\', '/');
        filename = filename.substring(filename.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}]", "").strip();
        if (filename.isEmpty()) filename = "tep-dinh-kem";
        if (filename.length() > 255) filename = filename.substring(0, 255);

        String type = file.getContentType();
        if (type != null) {
            // Drop codec parameters such as "audio/webm;codecs=opus" before matching the allow-list.
            type = type.split(";", 2)[0].strip().toLowerCase(Locale.ROOT);
        }
        if (type == null || type.isEmpty() || type.equals("application/octet-stream")) {
            int dot = filename.lastIndexOf('.');
            String extension = dot < 0 ? "" : filename.substring(dot + 1).toLowerCase(Locale.ROOT);
            type = IMAGE_TYPES.getOrDefault(extension, AUDIO_TYPES.get(extension));
        }
        boolean image = type != null && IMAGE_TYPES.containsValue(type);
        boolean audio = type != null && AUDIO_TYPES.containsValue(type);

        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException exception) {
            throw badRequest("Không thể đọc tệp đính kèm.");
        }
        UUID id = db.sql("""
                INSERT INTO chat_attachments (message_id, filename, content_type, content)
                VALUES (:message, :filename, :type, :content) RETURNING id
                """).param("message", messageId).param("filename", filename)
                .param("type", image || audio ? type : "application/octet-stream").param("content", content)
                .query(UUID.class).single();
        String kind = image ? "image" : audio ? "audio" : "file";
        return new AttachmentReference(id, filename, kind, content.length);
    }

    @Transactional(readOnly = true)
    public AttachmentContent getAttachment(UUID currentUser, UUID id) {
        return db.sql("""
                SELECT a.filename, a.content_type, a.content
                FROM chat_attachments a
                JOIN chat_messages m ON m.id = a.message_id
                JOIN chat_conversations c ON c.id = m.conversation_id
                LEFT JOIN shops s ON s.id = c.shop_id
                WHERE a.id = :id AND NOT m.removed_for_everyone AND (
                    (c.kind = 'SHOP_CUSTOMER' AND (c.customer_id = :user OR s.owner_id = :user))
                    OR (c.kind = 'DIRECT' AND (c.participant_a = :user OR c.participant_b = :user))
                    OR (c.kind = 'CUSTOM' AND c.participant_a = :user)
                )
                """).param("id", id).param("user", currentUser).query(AttachmentContent.class).optional()
                .orElseThrow(() -> notFound("Không tìm thấy tệp đính kèm."));
    }

    @Transactional
    public void postSystemAppointmentMessage(
            UUID shopId,
            UUID customerId,
            UUID appointmentId,
            String eventKey,
            String text,
            String metadataJson) {
        String convId = shopConversationId(shopId, customerId);
        db.sql("""
                INSERT INTO chat_conversations (id, kind, shop_id, customer_id)
                VALUES (:id, 'SHOP_CUSTOMER', :shopId, :customerId)
                ON CONFLICT (id) DO UPDATE SET updated_at = now()
                """).param("id", convId).param("shopId", shopId).param("customerId", customerId).update();
        db.sql("""
                INSERT INTO chat_messages (
                    conversation_id, sender_id, sender_email, sender_name,
                    message_type, appointment_id, event_key, text, metadata
                ) VALUES (
                    :convId, NULL, NULL, 'Hệ thống Pawtner',
                    'SYSTEM', :appointmentId, :eventKey, :text, CAST(:metadata AS jsonb)
                )
                ON CONFLICT (conversation_id, event_key) WHERE event_key IS NOT NULL DO NOTHING
                """).param("convId", convId).param("appointmentId", appointmentId)
                .param("eventKey", eventKey).param("text", text).param("metadata", metadataJson).update();
    }

    @Transactional
    public Map<String, Object> recallMessage(UUID currentUser, String rawConversationId, String messageId) {
        if (messageId == null || messageId.isBlank()) {
            throw badRequest("Thiếu thông tin tin nhắn cần thu hồi.");
        }
        ResolvedConversation resolved = resolveAndAuthorize(currentUser, rawConversationId);
        UUID msgUuid = parseUuidOrNull(messageId.strip());
        if (msgUuid == null) {
            throw badRequest("Mã tin nhắn không hợp lệ.");
        }
        MessageRow existing = db.sql("""
                SELECT id, conversation_id, sender_id, sender_email, sender_name, message_type,
                       appointment_id, metadata::text AS metadata, text, sent_at, removed_for_everyone
                FROM chat_messages WHERE id = :id AND conversation_id = :conv FOR UPDATE
                """).param("id", msgUuid).param("conv", resolved.canonicalId())
                .query(MessageRow.class).optional().orElse(null);
        if (existing != null) {
            if ("SYSTEM".equals(existing.messageType())) {
                throw forbidden("Không thể thu hồi tin nhắn hệ thống.");
            }
            if (!currentUser.equals(existing.senderId())) {
                throw forbidden("Bạn chỉ có thể thu hồi tin nhắn của chính mình.");
            }
            db.sql("DELETE FROM chat_attachments WHERE message_id = :id").param("id", msgUuid).update();
            db.sql("UPDATE chat_messages SET text = '', metadata = NULL, removed_for_everyone = true WHERE id = :id")
                    .param("id", msgUuid).update();
        }
        return Map.of(
                "conversationId", resolved.canonicalId(),
                "messageId", messageId,
                "removedForEveryone", true);
    }

    @Transactional
    public Map<String, Object> markRead(UUID currentUser, String rawConversationId) {
        ResolvedConversation resolved = resolveAndAuthorize(currentUser, rawConversationId);
        boolean exists = db.sql("SELECT EXISTS(SELECT 1 FROM chat_conversations WHERE id = :id)")
                .param("id", resolved.canonicalId()).query(Boolean.class).single();
        if (exists) {
            db.sql("""
                    INSERT INTO chat_user_state (conversation_id, user_id, last_read_at, marked_unread)
                    VALUES (:conv, :user, now(), false)
                    ON CONFLICT (conversation_id, user_id)
                    DO UPDATE SET last_read_at = now(), marked_unread = false
                    """).param("conv", resolved.canonicalId()).param("user", currentUser).update();
        }
        return Map.of("conversationId", resolved.canonicalId(), "unread", 0);
    }

    @Transactional
    public Map<String, Object> markUnread(UUID currentUser, String rawConversationId) {
        ResolvedConversation resolved = resolveAndAuthorize(currentUser, rawConversationId);
        boolean exists = db.sql("SELECT EXISTS(SELECT 1 FROM chat_conversations WHERE id = :id)")
                .param("id", resolved.canonicalId()).query(Boolean.class).single();
        if (exists) {
            db.sql("""
                    INSERT INTO chat_user_state (conversation_id, user_id, marked_unread)
                    VALUES (:conv, :user, true)
                    ON CONFLICT (conversation_id, user_id)
                    DO UPDATE SET marked_unread = true
                    """).param("conv", resolved.canonicalId()).param("user", currentUser).update();
        }
        return Map.of("conversationId", resolved.canonicalId(), "unread", 1);
    }

    @Transactional
    public Map<String, Object> updateSettings(UUID currentUser, String rawConversationId, String nickname, Boolean muted) {
        ResolvedConversation resolved = resolveAndAuthorize(currentUser, rawConversationId);
        ensureConversation(resolved);
        String cleanNickname = nickname == null ? null : nickname.strip();
        db.sql("""
                INSERT INTO chat_user_state (conversation_id, user_id, nickname, muted)
                VALUES (:conv, :user, :nickname, coalesce(:muted, false))
                ON CONFLICT (conversation_id, user_id)
                DO UPDATE SET
                    nickname = CASE WHEN :nicknameSet THEN :nickname ELSE chat_user_state.nickname END,
                    muted = CASE WHEN :mutedSet THEN coalesce(:muted, false) ELSE chat_user_state.muted END
                """).param("conv", resolved.canonicalId()).param("user", currentUser)
                .param("nickname", cleanNickname).param("nicknameSet", nickname != null)
                .param("muted", muted).param("mutedSet", muted != null).update();
        var state = db.sql("SELECT nickname, muted FROM chat_user_state WHERE conversation_id = :conv AND user_id = :user")
                .param("conv", resolved.canonicalId()).param("user", currentUser)
                .query((rs, n) -> Map.<String, Object>of(
                        "conversationId", resolved.canonicalId(),
                        "nickname", rs.getString("nickname") == null ? "" : rs.getString("nickname"),
                        "muted", rs.getBoolean("muted")))
                .single();
        return state;
    }

    @Transactional
    public Map<String, Object> reportConversation(
            UUID currentUser, String rawConversationId, String targetName, String reason, String note) {
        String cleanReason = reason == null ? "" : reason.strip();
        if (cleanReason.isEmpty()) {
            throw badRequest("Vui lòng chọn lý do báo cáo.");
        }
        ResolvedConversation resolved = resolveAndAuthorize(currentUser, rawConversationId);
        UUID reportId = db.sql("""
                INSERT INTO chat_reports (conversation_id, reporter_id, target_name, reason, note)
                VALUES (:conv, :reporter, :target, :reason, :note) RETURNING id
                """).param("conv", resolved.canonicalId()).param("reporter", currentUser)
                .param("target", targetName == null ? "" : targetName.strip())
                .param("reason", cleanReason)
                .param("note", note == null ? "" : note.strip())
                .query(UUID.class).single();

        String targetType = null;
        UUID targetId = null;
        if ("DIRECT".equals(resolved.kind()) && resolved.participantA() != null && resolved.participantB() != null) {
            targetType = "ACCOUNT";
            targetId = currentUser.equals(resolved.participantA()) ? resolved.participantB() : resolved.participantA();
        } else if ("SHOP_CUSTOMER".equals(resolved.kind()) && resolved.shopId() != null && resolved.customerId() != null) {
            if (currentUser.equals(resolved.customerId())) {
                targetType = "SHOP";
                targetId = resolved.shopId();
            } else {
                targetType = "ACCOUNT";
                targetId = resolved.customerId();
            }
        }
        if (targetType != null && targetId != null) {
            try {
                moderation.createReport(currentUser, new ModerationData.CreateReportRequest(
                        targetType, targetId, cleanReason, note == null ? "" : note.strip()));
            } catch (ApiException ex) {
                if (ex.status() != HttpStatus.CONFLICT) {
                    throw ex;
                }
            }
        }
        return Map.of("reportId", reportId.toString(), "status", "received");
    }

    private ResolvedConversation resolveAndAuthorize(UUID currentUser, String rawConversationId) {
        if (rawConversationId == null || rawConversationId.isBlank()) {
            throw badRequest("Thiếu conversationId.");
        }
        String convId = rawConversationId.strip();

        Matcher shopMatcher = SHOP_CONVERSATION.matcher(convId);
        if (shopMatcher.matches()) {
            UUID shopId = UUID.fromString(shopMatcher.group(1));
            UUID customerId = UUID.fromString(shopMatcher.group(2));
            ShopRow shop = db.sql("SELECT id, owner_id, name FROM shops WHERE id = :id")
                    .param("id", shopId).query(ShopRow.class).optional()
                    .orElseThrow(() -> notFound("Không tìm thấy cửa hàng cho cuộc trò chuyện."));
            if (!currentUser.equals(customerId) && !currentUser.equals(shop.ownerId())) {
                throw forbidden("Bạn không có quyền truy cập cuộc trò chuyện của lịch hẹn này.");
            }
            return new ResolvedConversation(shopConversationId(shopId, customerId), "SHOP_CUSTOMER", shopId, customerId, null, null);
        }

        Matcher dmMatcher = DM_CONVERSATION.matcher(convId);
        if (dmMatcher.matches()) {
            UUID a = UUID.fromString(dmMatcher.group(1));
            UUID b = UUID.fromString(dmMatcher.group(2));
            if (!currentUser.equals(a) && !currentUser.equals(b)) {
                throw forbidden("Bạn không có quyền truy cập cuộc trò chuyện này.");
            }
            return new ResolvedConversation(directConversationId(a, b), "DIRECT", null, null, a, b);
        }

        UUID plainUuid = parseUuidOrNull(convId);
        if (plainUuid != null) {
            ShopRow shop = db.sql("SELECT id, owner_id, name FROM shops WHERE id = :id")
                    .param("id", plainUuid).query(ShopRow.class).optional().orElse(null);
            if (shop != null) {
                if (currentUser.equals(shop.ownerId())) {
                    throw badRequest("Vui lòng chọn cuộc trò chuyện với khách hàng cụ thể.");
                }
                return new ResolvedConversation(
                        shopConversationId(shop.id(), currentUser), "SHOP_CUSTOMER", shop.id(), currentUser, null, null);
            }
            UserRow peer = db.sql("SELECT id, email, full_name FROM users WHERE id = :id")
                    .param("id", plainUuid).query(UserRow.class).optional().orElse(null);
            if (peer != null) {
                if (currentUser.equals(peer.id())) {
                    throw badRequest("Không thể tự trò chuyện với chính mình.");
                }
                UUID min = currentUser.toString().compareTo(peer.id().toString()) <= 0 ? currentUser : peer.id();
                UUID max = min.equals(currentUser) ? peer.id() : currentUser;
                return new ResolvedConversation(directConversationId(min, max), "DIRECT", null, null, min, max);
            }
            throw notFound("Không tìm thấy cuộc trò chuyện.");
        }

        return new ResolvedConversation("demo:" + currentUser + ":" + convId, "CUSTOM", null, null, currentUser, null);
    }

    private void ensureNotBlocked(UUID currentUser, ResolvedConversation resolved) {
        UUID peerId = null;
        if ("SHOP_CUSTOMER".equals(resolved.kind()) && resolved.shopId() != null && resolved.customerId() != null) {
            UUID ownerId = db.sql("SELECT owner_id FROM shops WHERE id = :id")
                    .param("id", resolved.shopId()).query(UUID.class).single();
            peerId = currentUser.equals(resolved.customerId()) ? ownerId : resolved.customerId();
        } else if ("DIRECT".equals(resolved.kind()) && resolved.participantA() != null && resolved.participantB() != null) {
            peerId = currentUser.equals(resolved.participantA()) ? resolved.participantB() : resolved.participantA();
        }
        if (peerId == null || peerId.equals(currentUser)) return;
        boolean blocked = db.sql("""
                SELECT EXISTS(
                    SELECT 1 FROM user_blocks
                    WHERE (blocker_id = :a AND blocked_id = :b) OR (blocker_id = :b AND blocked_id = :a)
                )
                """).param("a", currentUser).param("b", peerId).query(Boolean.class).single();
        if (blocked) {
            throw forbidden("Không thể gửi tin nhắn vì tài khoản đã bị chặn.");
        }
        // Quyền riêng tư "Tin nhắn" chỉ áp dụng cho chat trực tiếp; chat với cửa hàng luôn được phép.
        if (!"DIRECT".equals(resolved.kind())) return;
        boolean allowed = db.sql("""
                SELECT EXISTS(SELECT 1 FROM users u WHERE u.id = :peer AND (
                    u.messages_visibility = 'PUBLIC'
                    OR (u.messages_visibility = 'FRIENDS_ONLY' AND EXISTS(
                        SELECT 1 FROM friendships f
                          WHERE f.user_low_id = LEAST(:me, :peer) AND f.user_high_id = GREATEST(:me, :peer)))))
                """).param("me", currentUser).param("peer", peerId).query(Boolean.class).single();
        if (!allowed) {
            throw forbidden("Người này không nhận tin nhắn từ bạn.");
        }
    }

    private void ensureConversation(ResolvedConversation resolved) {
        db.sql("""
                INSERT INTO chat_conversations (id, kind, shop_id, customer_id, participant_a, participant_b)
                VALUES (:id, :kind, :shopId, :customerId, :a, :b)
                ON CONFLICT (id) DO NOTHING
                """).param("id", resolved.canonicalId()).param("kind", resolved.kind())
                .param("shopId", resolved.shopId()).param("customerId", resolved.customerId())
                .param("a", resolved.participantA()).param("b", resolved.participantB()).update();
    }

    private ChatMessageItem mapItem(MessageRow row) {
        ChatMessageItem item = new ChatMessageItem();
        item.id = row.id().toString();
        item.conversationId = row.conversationId();
        item.senderId = row.senderId();
        item.senderEmail = row.senderEmail();
        item.senderName = row.senderName();
        item.messageType = row.messageType();
        item.appointmentId = row.appointmentId();
        item.metadata = row.metadata() == null ? null : json.readTree(row.metadata());
        item.text = row.text();
        item.sentAt = row.sentAt().toInstant().toString();
        item.removedForEveryone = row.removedForEveryone();
        return item;
    }

    private static UUID parseUuidOrNull(String value) {
        try {
            UUID parsed = UUID.fromString(value);
            return parsed.toString().equalsIgnoreCase(value) ? parsed : null;
        } catch (IllegalArgumentException exception) {
            return null;
        }
    }

    private static ApiException badRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", message);
    }

    private static ApiException forbidden(String message) {
        return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", message);
    }

    private static ApiException notFound(String message) {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
    }
}
