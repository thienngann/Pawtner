package pawtner.social;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.common.ApiException;
import pawtner.common.TextSearch;
import pawtner.moderation.ModerationVisibility;
import pawtner.notification.NotificationService;
import pawtner.notification.NotificationType;

@Service
public class SocialService {
    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[a-z0-9._]{3,30}$");
    private static final Set<String> RESERVED_USERNAMES = Set.of("me", "settings", "friends", "saved-places", "pets", "admin");

    private final JdbcClient jdbc;
    private final NotificationService notifications;
    private final ModerationVisibility moderation;

    public SocialService(JdbcClient jdbc, NotificationService notifications, ModerationVisibility moderation) {
        this.jdbc = jdbc;
        this.notifications = notifications;
        this.moderation = moderation;
    }

    public record Profile(UUID id, String username, String fullName, String avatarUrl, LocalDate birthday, String gender,
            String bio, String phone, String email) {}
    public record PublicProfile(UUID id, String username, String fullName, String avatarUrl, String bio,
            boolean canViewPets, boolean canViewSavedVideos, boolean canViewLikedVideos, boolean canViewSavedPlaces) {}
    public record ProfileStats(long friendCount, long views, long likes) {}
    public record UserSearchResult(UUID id, String username, String fullName, String avatarUrl, String bio,
            boolean isFriend, boolean requestSent, long followerCount, long likesCount) {}
    public record Privacy(String profile, String posts, String messages, String pets,
            String savedVideos, String likedVideos, String savedPlaces) {}
    public record Account(UUID id, String username, String fullName, String avatarUrl) {}
    public record FriendRequest(UUID id, Account requester, Account recipient, String note,
            String status, OffsetDateTime createdAt) {}
    public record BlockedAccount(Account account, OffsetDateTime createdAt) {}

    public Profile ownProfile(UUID userId) {
        return jdbc.sql("""
                SELECT id, username, full_name, avatar_url, birthday, gender, bio, phone, email
                FROM users WHERE id = :id
                """).param("id", userId).query((row, n) -> new Profile(row.getObject("id", UUID.class),
                row.getString("username"), row.getString("full_name"), row.getString("avatar_url"),
                row.getObject("birthday", LocalDate.class), row.getString("gender"), row.getString("bio"),
                row.getString("phone"), row.getString("email")))
                .optional().orElseThrow(SocialService::notFound);
    }

    public Profile updateProfile(UUID userId, ProfileUpdate body) {
        validateAvatar(body.avatarUrl());
        String normalizedUsername = null;
        if (body.username() != null) {
            normalizedUsername = body.username().strip().toLowerCase(Locale.ROOT);
            if (!USERNAME_PATTERN.matcher(normalizedUsername).matches()) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ.",
                        Map.of("username", "Username chỉ gồm chữ thường a-z, số 0-9, dấu chấm hoặc gạch dưới (3–30 ký tự)."));
            }
            if (RESERVED_USERNAMES.contains(normalizedUsername)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ.",
                        Map.of("username", "Username này không được phép sử dụng."));
            }
        }
        try {
            jdbc.sql("""
                    UPDATE users SET full_name = :name, username = COALESCE(:username, username),
                        avatar_url = :avatar, birthday = :birthday, gender = :gender, bio = :bio, phone = :phone
                    WHERE id = :id
                    """).param("name", body.fullName().trim()).param("username", normalizedUsername)
                    .param("avatar", body.avatarUrl()).param("birthday", body.birthday())
                    .param("gender", body.gender().trim()).param("bio", body.bio().trim())
                    .param("phone", normalizeOptional(body.phone())).param("id", userId).update();
        } catch (DataIntegrityViolationException exception) {
            throw new ApiException(HttpStatus.CONFLICT, "USERNAME_ALREADY_EXISTS", "Username này đã được sử dụng.",
                    Map.of("username", "Username này đã được sử dụng."));
        }
        return ownProfile(userId);
    }

    public record ProfileUpdate(String fullName, String username, String avatarUrl, LocalDate birthday, String gender,
            String bio, String phone) {}

    private static void validateAvatar(String avatarUrl) {
        if (avatarUrl == null || !avatarUrl.startsWith("data:")) return;
        int comma = avatarUrl.indexOf(',');
        String header = comma < 0 ? "" : avatarUrl.substring(0, comma).toLowerCase(Locale.ROOT);
        if (comma < 0 || !(header.equals("data:image/jpeg;base64") || header.equals("data:image/png;base64"))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR", "Ảnh đại diện phải là JPG hoặc PNG.");
        }
        try {
            byte[] bytes = java.util.Base64.getDecoder().decode(avatarUrl.substring(comma + 1));
            if (bytes.length > 2 * 1024 * 1024) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR", "Ảnh đại diện tối đa 2 MB.");
            }
            boolean png = header.equals("data:image/png;base64") && bytes.length >= 8
                    && java.util.Arrays.equals(new byte[] {(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a},
                            java.util.Arrays.copyOf(bytes, 8));
            boolean jpeg = header.equals("data:image/jpeg;base64") && bytes.length >= 3
                    && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff;
            if (!png && !jpeg) throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR", "Nội dung ảnh không hợp lệ.");
        } catch (IllegalArgumentException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR", "Ảnh đại diện không hợp lệ.");
        }
    }

    public PublicProfile publicProfile(UUID viewerId, String idOrUsername) {
        return publicProfile(viewerId, resolveUserId(idOrUsername));
    }

    public ProfileStats profileStats(UUID viewerId, UUID targetId) {
        publicProfile(viewerId, targetId);
        boolean own = viewerId.equals(targetId);
        boolean friend = !own && isFriend(viewerId, targetId);
        int friendCount = visibleFriends(viewerId, targetId).size();
        return jdbc.sql("""
                SELECT COALESCE(SUM(p.views), 0) AS views, COALESCE(SUM(p.likes), 0) AS likes
                FROM posts p WHERE p.user_id = :targetId AND p.shop_id IS NULL
                  AND (:own OR p.visibility = 'PUBLIC' OR (:friend AND p.visibility = 'FRIENDS_ONLY'))
                  AND
                """ + ModerationVisibility.POST_NOT_HIDDEN_SQL)
                .param("targetId", targetId).param("own", own).param("friend", friend)
                .query((row, n) -> new ProfileStats(friendCount, row.getLong("views"), row.getLong("likes")))
                .single();
    }

    public PublicProfile publicProfile(UUID viewerId, UUID targetId) {
        ensureAccount(targetId);
        if (moderation.isAccountHidden(targetId) && !moderation.isAdmin(viewerId)) throw notFound();
        Privacy targetPrivacy = privacy(targetId);
        if (!canView(viewerId, targetId, targetPrivacy.profile())) throw notFound();
        boolean canViewPets = canView(viewerId, targetId, targetPrivacy.pets())
                || (!isBlockedBetween(viewerId, targetId) && !bookedPetIdsForShopOwner(viewerId, targetId).isEmpty());
        return jdbc.sql("SELECT id, username, full_name, avatar_url, bio FROM users WHERE id = :id")
                .param("id", targetId).query((row, n) -> new PublicProfile(
                        row.getObject("id", UUID.class),
                        row.getString("username"),
                        row.getString("full_name"),
                        row.getString("avatar_url"),
                        row.getString("bio"),
                        canViewPets,
                        canView(viewerId, targetId, targetPrivacy.savedVideos()),
                        canView(viewerId, targetId, targetPrivacy.likedVideos()),
                        canView(viewerId, targetId, targetPrivacy.savedPlaces())))
                .single();
    }

    private UUID resolveUserId(String idOrUsername) {
        if (idOrUsername != null) {
            try {
                UUID id = UUID.fromString(idOrUsername);
                if (id.toString().equalsIgnoreCase(idOrUsername)) return id;
            } catch (IllegalArgumentException ignored) {}
        }
        String normalized = idOrUsername == null ? "" : idOrUsername.strip().toLowerCase(Locale.ROOT);
        if (normalized.startsWith("@")) normalized = normalized.substring(1);
        if (!USERNAME_PATTERN.matcher(normalized).matches()) {
            throw badRequest("ID tài khoản hoặc username không hợp lệ.");
        }
        return jdbc.sql("SELECT id FROM users WHERE lower(username) = :username")
                .param("username", normalized).query(UUID.class).optional().orElseThrow(SocialService::notFound);
    }

    public List<UserSearchResult> searchUsers(UUID viewerId, String query) {
        String q = TextSearch.normalize(query);
        if (q.isEmpty()) return List.of();
        record Candidate(UUID id, String username, String fullName, String avatarUrl, String bio, String profileVisibility,
                long followerCount, long likesCount) {}
        var candidates = jdbc.sql("""
                SELECT u.id, u.username, u.full_name, u.avatar_url, u.bio, u.profile_visibility,
                       (SELECT count(*) FROM friendships f WHERE f.user_low_id = u.id OR f.user_high_id = u.id) AS follower_count,
                       (SELECT COALESCE(SUM(p.likes), 0) FROM posts p WHERE p.user_id = u.id AND %3$s) AS likes_count
                FROM users u
                WHERE u.role <> 'ADMIN'
                  AND %4$s
                  AND (CAST(:viewer AS uuid) IS NULL OR u.id <> CAST(:viewer AS uuid))
                  AND (strpos(%1$s, :q) > 0
                    OR strpos(lower(u.username), :q) > 0
                    OR strpos(%2$s, :q) > 0)
                ORDER BY strpos(%1$s, :q) > 0 DESC, u.full_name, u.id
                LIMIT 50
                """.formatted(
                        TextSearch.sqlNormalized("u.full_name"),
                        TextSearch.sqlNormalized("u.bio"),
                        ModerationVisibility.POST_NOT_HIDDEN_SQL,
                        ModerationVisibility.ACCOUNT_NOT_HIDDEN_SQL))
                .param("viewer", viewerId).param("q", q)
                .query((row, n) -> new Candidate(row.getObject("id", UUID.class), row.getString("username"),
                        row.getString("full_name"), row.getString("avatar_url"), row.getString("bio"),
                        row.getString("profile_visibility"), row.getLong("follower_count"), row.getLong("likes_count")))
                .list();
        return candidates.stream()
                .filter(c -> viewerId == null
                        ? "PUBLIC".equals(c.profileVisibility())
                        : canView(viewerId, c.id(), c.profileVisibility()))
                .limit(30)
                .map(c -> {
                    boolean friend = viewerId != null && isFriend(viewerId, c.id());
                    boolean sent = viewerId != null && !friend && hasPendingOutgoingRequest(viewerId, c.id());
                    return new UserSearchResult(c.id(), c.username(), c.fullName(), c.avatarUrl(), c.bio(), friend, sent,
                            c.followerCount(), c.likesCount());
                })
                .toList();
    }

    private boolean hasPendingOutgoingRequest(UUID requester, UUID recipient) {
        return jdbc.sql("""
                SELECT EXISTS(SELECT 1 FROM friend_requests
                  WHERE status = 'PENDING' AND requester_id = :requester AND recipient_id = :recipient)
                """).param("requester", requester).param("recipient", recipient).query(Boolean.class).single();
    }

    public Privacy privacy(UUID userId) {
        return jdbc.sql("""
                SELECT profile_visibility, posts_visibility, messages_visibility, pets_visibility,
                       saved_videos_visibility, liked_videos_visibility, saved_places_visibility
                FROM users WHERE id = :id
                """).param("id", userId)
                .query((row, n) -> new Privacy(
                        row.getString("profile_visibility"),
                        row.getString("posts_visibility"),
                        row.getString("messages_visibility"),
                        row.getString("pets_visibility"),
                        row.getString("saved_videos_visibility"),
                        row.getString("liked_videos_visibility"),
                        row.getString("saved_places_visibility")))
                .optional().orElseThrow(SocialService::notFound);
    }

    public Privacy updatePrivacy(UUID userId, Privacy body) {
        validateVisibility(body.profile()); validateVisibility(body.posts());
        validateVisibility(body.messages()); validateVisibility(body.pets());
        validateVisibility(body.savedVideos()); validateVisibility(body.likedVideos());
        validateVisibility(body.savedPlaces());
        jdbc.sql("""
                UPDATE users SET profile_visibility = :profile, posts_visibility = :posts,
                    messages_visibility = :messages, pets_visibility = :pets,
                    saved_videos_visibility = :savedVideos, liked_videos_visibility = :likedVideos,
                    saved_places_visibility = :savedPlaces
                WHERE id = :id
                """).param("profile", body.profile()).param("posts", body.posts())
                .param("messages", body.messages()).param("pets", body.pets())
                .param("savedVideos", body.savedVideos()).param("likedVideos", body.likedVideos())
                .param("savedPlaces", body.savedPlaces()).param("id", userId).update();
        return privacy(userId);
    }

    @Transactional
    public FriendRequest sendRequest(UUID requester, UUID recipient, String note) {
        if (requester.equals(recipient)) throw badRequest("Không thể gửi lời mời kết bạn cho chính mình.");
        ensureAccount(recipient);
        if (isBlockedBetween(requester, recipient)) throw forbidden();
        if (isFriend(requester, recipient)) throw conflict("Hai tài khoản đã là bạn bè.");
        boolean pending = jdbc.sql("""
                SELECT EXISTS(SELECT 1 FROM friend_requests WHERE status = 'PENDING'
                  AND LEAST(requester_id, recipient_id) = LEAST(:a, :b)
                  AND GREATEST(requester_id, recipient_id) = GREATEST(:a, :b))
                """).param("a", requester).param("b", recipient).query(Boolean.class).single();
        if (pending) throw conflict("Đã có lời mời kết bạn đang chờ xử lý.");
        UUID id;
        String cleanNote = normalizeOptional(note);
        try {
            id = jdbc.sql("""
                    INSERT INTO friend_requests (requester_id, recipient_id, note)
                    VALUES (:requester, :recipient, :note) RETURNING id
                    """).param("requester", requester).param("recipient", recipient).param("note", cleanNote)
                    .query(UUID.class).single();
        } catch (DataIntegrityViolationException exception) {
            throw conflict("Đã có lời mời kết bạn đang chờ xử lý.");
        }
        FriendRequest created = request(id);
        notifications.send(recipient, NotificationType.COMMUNITY,
                "Lời mời kết bạn mới",
                created.requester().fullName() + " đã gửi cho bạn lời mời kết bạn.",
                "/profile/friends/requests",
                created.requester().fullName(),
                created.requester().avatarUrl());
        return created;
    }

    @Transactional
    public FriendRequest resolveRequest(UUID actor, UUID requestId, String action) {
        var existing = jdbc.sql("SELECT requester_id, recipient_id FROM friend_requests WHERE id = :id AND status = 'PENDING' FOR UPDATE")
                .param("id", requestId).query((row, n) -> new UUID[] {
                        row.getObject("requester_id", UUID.class), row.getObject("recipient_id", UUID.class)})
                .optional().orElseThrow(SocialService::notFound);
        UUID requester = existing[0], recipient = existing[1];
        boolean recipientAction = action.equals("ACCEPTED") || action.equals("DECLINED");
        if (recipientAction ? !recipient.equals(actor) : !requester.equals(actor)) throw forbidden();
        if (isBlockedBetween(requester, recipient)) throw forbidden();
        jdbc.sql("UPDATE friend_requests SET status = :status, updated_at = now() WHERE id = :id")
                .param("status", action).param("id", requestId).update();
        if (action.equals("ACCEPTED")) insertFriendship(requester, recipient);
        FriendRequest resolved = request(requestId);
        if (action.equals("ACCEPTED")) {
            notifications.send(requester, NotificationType.COMMUNITY,
                    "Đã chấp nhận lời mời kết bạn",
                    resolved.recipient().fullName() + " đã chấp nhận lời mời kết bạn của bạn.",
                    "/profile/friends",
                    resolved.recipient().fullName(),
                    resolved.recipient().avatarUrl());
        }
        return resolved;
    }

    public List<FriendRequest> requests(UUID userId, String direction) {
        if (!direction.equals("incoming") && !direction.equals("outgoing")) throw badRequest("direction phải là incoming hoặc outgoing.");
        String owner = direction.equals("incoming") ? "recipient_id" : "requester_id";
        return jdbc.sql("""
                SELECT r.id, r.requester_id, r.recipient_id, r.note, r.status, r.created_at,
                       a.username AS requester_username, a.full_name AS requester_name, a.avatar_url AS requester_avatar,
                       b.username AS recipient_username, b.full_name AS recipient_name, b.avatar_url AS recipient_avatar
                FROM friend_requests r JOIN users a ON a.id = r.requester_id
                JOIN users b ON b.id = r.recipient_id
                WHERE r.%s = :user AND r.status = 'PENDING'
                  AND NOT EXISTS (SELECT 1 FROM user_blocks x WHERE
                    (x.blocker_id = r.requester_id AND x.blocked_id = r.recipient_id) OR
                    (x.blocker_id = r.recipient_id AND x.blocked_id = r.requester_id))
                ORDER BY r.created_at DESC, r.id DESC
                """.formatted(owner)).param("user", userId).query((row, n) -> new FriendRequest(
                row.getObject("id", UUID.class),
                new Account(row.getObject("requester_id", UUID.class), row.getString("requester_username"), row.getString("requester_name"), row.getString("requester_avatar")),
                new Account(row.getObject("recipient_id", UUID.class), row.getString("recipient_username"), row.getString("recipient_name"), row.getString("recipient_avatar")),
                row.getString("note"), row.getString("status"), row.getObject("created_at", OffsetDateTime.class))).list();
    }

    public List<Account> friends(UUID userId) {
        return visibleFriends(userId, userId);
    }

    public List<Account> publicFriends(UUID viewerId, String idOrUsername) {
        UUID ownerId = resolveUserId(idOrUsername);
        publicProfile(viewerId, ownerId);
        return visibleFriends(viewerId, ownerId);
    }

    private List<Account> visibleFriends(UUID viewerId, UUID userId) {
        return jdbc.sql("""
                SELECT u.id, u.username, u.full_name, u.avatar_url FROM friendships f
                JOIN users u ON u.id = CASE WHEN f.user_low_id = :id THEN f.user_high_id ELSE f.user_low_id END
                WHERE (f.user_low_id = :id OR f.user_high_id = :id)
                  AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
                    (b.blocker_id = :id AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = :id))
                  AND NOT EXISTS (SELECT 1 FROM user_blocks b WHERE
                    (b.blocker_id = :viewer AND b.blocked_id = u.id) OR (b.blocker_id = u.id AND b.blocked_id = :viewer))
                ORDER BY f.created_at DESC, u.full_name, u.id
                """).param("id", userId).param("viewer", viewerId).query((row, n) -> new Account(row.getObject("id", UUID.class),
                row.getString("username"), row.getString("full_name"), row.getString("avatar_url"))).list();
    }

    @Transactional
    public void unfriend(UUID userId, UUID otherId) {
        int deleted = jdbc.sql("DELETE FROM friendships WHERE user_low_id = LEAST(:a, :b) AND user_high_id = GREATEST(:a, :b)")
                .param("a", userId).param("b", otherId).update();
        if (deleted == 0) throw notFound();
    }

    @Transactional
    public void block(UUID blocker, UUID blocked) {
        if (blocker.equals(blocked)) throw badRequest("Không thể chặn chính mình.");
        ensureAccount(blocked);
        jdbc.sql("INSERT INTO user_blocks (blocker_id, blocked_id) VALUES (:a, :b) ON CONFLICT DO NOTHING")
                .param("a", blocker).param("b", blocked).update();
        jdbc.sql("DELETE FROM friendships WHERE user_low_id = LEAST(:a, :b) AND user_high_id = GREATEST(:a, :b)")
                .param("a", blocker).param("b", blocked).update();
        jdbc.sql("""
                UPDATE friend_requests SET status = 'CANCELED', updated_at = now()
                WHERE status = 'PENDING' AND ((requester_id = :a AND recipient_id = :b)
                  OR (requester_id = :b AND recipient_id = :a))
                """).param("a", blocker).param("b", blocked).update();
    }

    public List<BlockedAccount> blocks(UUID userId) {
        return jdbc.sql("""
                SELECT u.id, u.username, u.full_name, u.avatar_url, b.created_at FROM user_blocks b
                JOIN users u ON u.id = b.blocked_id WHERE b.blocker_id = :id
                ORDER BY b.created_at DESC, u.id
                """).param("id", userId).query((row, n) -> new BlockedAccount(
                new Account(row.getObject("id", UUID.class), row.getString("username"), row.getString("full_name"), row.getString("avatar_url")),
                row.getObject("created_at", OffsetDateTime.class))).list();
    }

    public void unblock(UUID blocker, UUID blocked) {
        jdbc.sql("DELETE FROM user_blocks WHERE blocker_id = :a AND blocked_id = :b")
                .param("a", blocker).param("b", blocked).update();
    }

    public boolean isFriend(UUID a, UUID b) {
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM friendships WHERE user_low_id = LEAST(:a, :b) AND user_high_id = GREATEST(:a, :b))")
                .param("a", a).param("b", b).query(Boolean.class).single();
    }

    /** Shared two-way block check. Content and social APIs use this policy entry point. */
    public boolean isBlockedBetween(UUID a, UUID b) {
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM user_blocks WHERE (blocker_id = :a AND blocked_id = :b) OR (blocker_id = :b AND blocked_id = :a))")
                .param("a", a).param("b", b).query(Boolean.class).single();
    }

    public boolean canView(UUID viewer, UUID owner, String visibility) {
        if (viewer.equals(owner)) return true;
        if (isBlockedBetween(viewer, owner)) return false;
        return switch (visibility) {
            case "PUBLIC" -> true;
            case "FRIENDS_ONLY" -> isFriend(viewer, owner);
            default -> false;
        };
    }

    /** Shared check for the chat module: whether sender may start/send messages to recipient. */
    public boolean canMessage(UUID sender, UUID recipient) {
        if (sender.equals(recipient)) return false;
        return canView(sender, recipient, privacy(recipient).messages());
    }

    /** Whether a shop owner has a non-cancelled appointment involving this pet. */
    public boolean hasAppointmentAccessForPet(UUID viewerId, UUID petId) {
        return jdbc.sql("""
                SELECT EXISTS(
                    SELECT 1 FROM appointments a
                    JOIN services sv ON sv.id = a.service_id
                    JOIN shops sh ON sh.id = sv.shop_id
                    WHERE a.pet_id = :petId AND sh.owner_id = :viewer AND a.status <> 'CANCELLED'
                )
                """).param("petId", petId).param("viewer", viewerId).query(Boolean.class).single();
    }

    /** Pets of ownerId booked at any shop owned by viewerId (when pets_visibility is private). */
    public List<UUID> bookedPetIdsForShopOwner(UUID viewerId, UUID ownerId) {
        return jdbc.sql("""
                SELECT DISTINCT a.pet_id FROM appointments a
                JOIN services sv ON sv.id = a.service_id
                JOIN shops sh ON sh.id = sv.shop_id
                WHERE a.user_id = :ownerId AND sh.owner_id = :viewer AND a.status <> 'CANCELLED'
                """).param("ownerId", ownerId).param("viewer", viewerId).query(UUID.class).list();
    }

    public void ensureAccount(UUID id) {
        if (!jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE id = :id)").param("id", id).query(Boolean.class).single()) throw notFound();
    }

    private FriendRequest request(UUID id) {
        return jdbc.sql("""
                SELECT r.id, r.requester_id, r.recipient_id, r.note, r.status, r.created_at,
                       a.username AS requester_username, a.full_name AS requester_name, a.avatar_url AS requester_avatar,
                       b.username AS recipient_username, b.full_name AS recipient_name, b.avatar_url AS recipient_avatar
                FROM friend_requests r JOIN users a ON a.id = r.requester_id JOIN users b ON b.id = r.recipient_id
                WHERE r.id = :id
                """).param("id", id).query((row, n) -> new FriendRequest(row.getObject("id", UUID.class),
                new Account(row.getObject("requester_id", UUID.class), row.getString("requester_username"), row.getString("requester_name"), row.getString("requester_avatar")),
                new Account(row.getObject("recipient_id", UUID.class), row.getString("recipient_username"), row.getString("recipient_name"), row.getString("recipient_avatar")),
                row.getString("note"), row.getString("status"), row.getObject("created_at", OffsetDateTime.class))).single();
    }

    private void insertFriendship(UUID a, UUID b) {
        jdbc.sql("INSERT INTO friendships (user_low_id, user_high_id) VALUES (LEAST(:a, :b), GREATEST(:a, :b)) ON CONFLICT DO NOTHING")
                .param("a", a).param("b", b).update();
    }

    private static String normalizeOptional(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static void validateVisibility(String value) {
        if (!List.of("PUBLIC", "FRIENDS_ONLY", "PRIVATE").contains(value)) throw badRequest("Quyền riêng tư không hợp lệ.");
    }
    private static ApiException badRequest(String message) { return new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", message); }
    private static ApiException forbidden() { return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền thực hiện thao tác này."); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy tài nguyên."); }
    private static ApiException conflict(String message) { return new ApiException(HttpStatus.CONFLICT, "CONFLICT", message); }
}
