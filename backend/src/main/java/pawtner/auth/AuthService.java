package pawtner.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.common.ApiException;
import pawtner.common.Role;
import pawtner.notification.NotificationService;
import pawtner.notification.NotificationType;

@Service
public class AuthService {
    static final int SESSION_SECONDS = 7 * 24 * 60 * 60;
    private static final Pattern TOKEN = Pattern.compile("[A-Za-z0-9_-]{43}");
    private static final Pattern PASSWORD = Pattern.compile("(?s)(?=.*\\p{Lu})(?=.*\\p{Ll})(?=.*[0-9]).{8,}");
    private static final Set<String> RESERVED_USERNAMES = Set.of("me", "settings", "friends", "saved-places", "pets", "admin");
    private static final SecureRandom RANDOM = new SecureRandom();
    private static final DateTimeFormatter VN_DATE_TIME =
            DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();
    private final String dummyPasswordHash = passwords.encode(randomToken());
    private final JdbcClient jdbc;
    private final NotificationService notifications;

    AuthService(JdbcClient jdbc, NotificationService notifications) {
        this.jdbc = jdbc;
        this.notifications = notifications;
    }

    void register(String email, String fullName, String password) {
        String cleanEmail = email.strip();
        String cleanName = fullName.strip();
        validatePasswordIdentity(password, cleanName, cleanEmail);
        String hash = encodePassword(password);
        String base = baseUsername(cleanName, cleanEmail);

        for (int attempt = 0; attempt < 15; attempt++) {
            String candidate = attempt == 0 && !isUsernameUnavailable(base)
                    ? base
                    : withNumericSuffix(base, attempt < 5 ? 3 : 5);
            if (isUsernameUnavailable(candidate)) continue;
            try {
                int inserted = jdbc.sql("""
                        INSERT INTO users (email, username, full_name, password_hash, role)
                        VALUES (lower(btrim(:email)), :username, :name, :hash, 'USER')
                        ON CONFLICT (email) DO NOTHING
                        """).param("email", cleanEmail).param("username", candidate).param("name", cleanName)
                        .param("hash", hash).update();
                if (inserted == 0) {
                    throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email này đã được sử dụng.");
                }
                return;
            } catch (DataIntegrityViolationException exception) {
                if (attempt == 14) throw exception;
            }
        }
        throw new ApiException(HttpStatus.CONFLICT, "USERNAME_UNAVAILABLE", "Không thể tạo username khả dụng, vui lòng thử lại.");
    }

    private boolean isUsernameUnavailable(String username) {
        return RESERVED_USERNAMES.contains(username) || jdbc.sql("""
                SELECT EXISTS(SELECT 1 FROM users WHERE lower(username) = lower(:username))
                """).param("username", username).query(Boolean.class).single();
    }

    private static String baseUsername(String fullName, String email) {
        String base = normalizeUsernamePart(fullName);
        if (base.length() < 3) {
            int at = email.indexOf('@');
            base = normalizeUsernamePart(at > 0 ? email.substring(0, at) : email);
        }
        if (base.length() < 3) base = "user" + (100 + RANDOM.nextInt(900));
        return base.length() > 30 ? base.substring(0, 30) : base;
    }

    private static String normalizeUsernamePart(String value) {
        if (value == null) return "";
        String lower = value.strip().toLowerCase(Locale.ROOT).replace('đ', 'd');
        String ascii = Normalizer.normalize(lower, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        return ascii.replaceAll("[^a-z0-9._]", "");
    }

    private static String withNumericSuffix(String base, int digits) {
        int bound = (int) Math.pow(10, digits);
        int min = bound / 10;
        String suffix = Integer.toString(min + RANDOM.nextInt(bound - min));
        int maxBase = 30 - suffix.length();
        String prefix = base.length() > maxBase ? base.substring(0, maxBase) : base;
        return prefix + suffix;
    }

    @Transactional
    Login login(String email, String password, String previousToken) {
        var account = lockAccount(email).orElse(null);
        if (!matches(password, account == null ? dummyPasswordHash : account.passwordHash()) || account == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
        }
        if (account.lockReason() != null) throw locked(account.lockReason(), account.lockUntil());

        UUID userId = account.identity().id();
        jdbc.sql("DELETE FROM auth_sessions WHERE user_id = :id AND expires_at <= clock_timestamp()")
                .param("id", userId).update();
        String token = randomToken();
        var expiresAt = jdbc.sql("""
                INSERT INTO auth_sessions (token_hash, user_id, expires_at)
                VALUES (:token, :id, clock_timestamp() + make_interval(secs => :seconds))
                RETURNING expires_at
                """).param("token", hashToken(token)).param("id", userId).param("seconds", SESSION_SECONDS)
                .query(OffsetDateTime.class).single();
        logout(previousToken);
        return new Login(token, new Session(account.identity(), expiresAt));
    }

    Session readSession(String token) {
        return findSession(token).orElseThrow(AuthService::unauthorized);
    }

    Optional<Session> findSession(String token) {
        if (!validToken(token)) return Optional.empty();
        return jdbc.sql("""
                SELECT u.id, u.email, u.full_name, u.username, u.role, s.expires_at
                FROM auth_sessions s JOIN users u ON u.id = s.user_id
                WHERE s.token_hash = :token AND s.expires_at > clock_timestamp() AND u.lock_reason IS NULL
                """).param("token", hashToken(token)).query(SessionRow.class).optional()
                .map(row -> new Session(new Identity(row.id(), row.email(), row.fullName(), row.username(), row.role()), row.expiresAt()));
    }

    void logout(String token) {
        if (validToken(token)) {
            jdbc.sql("DELETE FROM auth_sessions WHERE token_hash = :token").param("token", hashToken(token)).update();
        }
    }

    @Transactional
    void changePassword(String token, String currentPassword, String newPassword) {
        var user = readSession(token).user();
        var account = lockAccount(user.email()).orElseThrow(AuthService::unauthorized);
        readSession(token);
        if (!matches(currentPassword, account.passwordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_CURRENT_PASSWORD", "Mật khẩu hiện tại không đúng.");
        }
        updatePassword(user.id(), newPassword);
    }

    List<AccountSummary> accounts(String token) {
        requireAdmin(token);
        jdbc.sql("""
                UPDATE users SET lock_reason = NULL, lock_until = NULL
                WHERE lock_reason IS NOT NULL AND lock_until IS NOT NULL AND lock_until <= clock_timestamp()
                """).update();
        return jdbc.sql("""
                SELECT id, email, full_name, username, role, created_at, lock_reason, lock_until
                FROM users ORDER BY created_at DESC, id
                """).query(AccountSummary.class).list();
    }

    @Transactional
    void setAccountLock(String token, String email, String reason) {
        setAccountLock(token, email, reason, null);
    }

    @Transactional
    void setAccountLock(String token, String email, String reason, OffsetDateTime lockUntil) {
        requireAdmin(token);
        validateLockUntil(reason, lockUntil);
        var account = lockAccount(email).orElseThrow(() ->
                new ApiException(HttpStatus.NOT_FOUND, "ACCOUNT_NOT_FOUND", "Không tìm thấy tài khoản."));
        UUID targetId = account.identity().id();
        applyAccountLock(targetId, reason, reason == null ? null : lockUntil);
        if (reason != null && !reason.isBlank()) {
            String cleanReason = reason.strip();
            String untilPart = lockUntil != null ? " tới " + VN_DATE_TIME.format(lockUntil) : " vĩnh viễn";
            String message = "Tài khoản của bạn đã vi phạm quy định, bị khóa" + untilPart + ". Lý do: " + cleanReason;
            notifications.send(targetId, NotificationType.SYSTEM, "Tài khoản đã bị khóa", message, "/profile");
            UUID moderationId = jdbc.sql("""
                    INSERT INTO content_moderations (target_type, target_id, status, decision_note, account_locked, lock_until, updated_at)
                    VALUES ('ACCOUNT', :id, 'LOCK', :note, TRUE, :lockUntil, clock_timestamp())
                    ON CONFLICT (target_type, target_id) DO UPDATE
                    SET status = 'LOCK',
                        decision_note = EXCLUDED.decision_note,
                        account_locked = TRUE,
                        lock_until = EXCLUDED.lock_until,
                        updated_at = clock_timestamp()
                    RETURNING id
                    """).param("id", targetId).param("note", cleanReason).param("lockUntil", lockUntil)
                    .query(UUID.class).single();
            jdbc.sql("DELETE FROM moderation_warnings WHERE moderation_id = :id AND acknowledged_at IS NULL")
                    .param("id", moderationId).update();
            jdbc.sql("""
                    INSERT INTO moderation_warnings (moderation_id, user_id, target_type, target_id, target_text, reason, note)
                    VALUES (:moderationId, :userId, 'ACCOUNT', :targetId, :targetText, :reason, :note)
                    """)
                    .param("moderationId", moderationId)
                    .param("userId", targetId)
                    .param("targetId", targetId)
                    .param("targetText", account.identity().fullName())
                    .param("reason", "Vi phạm quy định cộng đồng")
                    .param("note", message)
                    .update();
        }
    }

    /** Locks a user account on behalf of an admin and revokes all active auth sessions and recovery tokens. */
    @Transactional
    public void lockAccountByAdmin(UUID adminId, UUID targetUserId, String reason) {
        lockAccountByAdmin(adminId, targetUserId, reason, null);
    }

    /** Locks a user account (optionally until lockUntil) on behalf of an admin and revokes all active sessions. */
    @Transactional
    public void lockAccountByAdmin(UUID adminId, UUID targetUserId, String reason, OffsetDateTime lockUntil) {
        requireAdminUser(adminId);
        if (reason == null || reason.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LOCK", "Nhập lý do khóa tài khoản.");
        }
        validateLockUntil(reason, lockUntil);
        UUID lockedId = jdbc.sql("SELECT id FROM users WHERE id = :id FOR UPDATE")
                .param("id", targetUserId).query(UUID.class).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ACCOUNT_NOT_FOUND", "Không tìm thấy tài khoản."));
        applyAccountLock(lockedId, reason.strip(), lockUntil);
    }

    private void validateLockUntil(String reason, OffsetDateTime lockUntil) {
        if (reason != null && lockUntil != null && !lockUntil.isAfter(OffsetDateTime.now())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LOCK", "Thời gian mở khóa phải ở tương lai.");
        }
    }

    private void applyAccountLock(UUID userId, String reason, OffsetDateTime lockUntil) {
        jdbc.sql("UPDATE users SET lock_reason = :reason, lock_until = :lockUntil WHERE id = :id")
                .param("id", userId).param("reason", reason).param("lockUntil", lockUntil).update();
        if (reason != null) {
            revokeCredentials(userId);
        } else {
            clearAccountModerationLock(userId);
        }
    }

    private void clearAccountModerationLock(UUID userId) {
        jdbc.sql("""
                UPDATE content_moderations
                SET account_locked = FALSE,
                    lock_until = NULL,
                    lock_duration_label = NULL,
                    status = CASE WHEN status IN ('LOCK', 'REMOVE') THEN 'DISMISS' ELSE status END,
                    updated_at = clock_timestamp()
                WHERE target_type = 'ACCOUNT' AND target_id = :id
                """).param("id", userId).update();
    }

    Optional<Account> lockAccount(String email) {
        Optional<Account> account = jdbc.sql("""
                SELECT id, email, full_name, username, role, password_hash, lock_reason, lock_until FROM users
                WHERE email = lower(btrim(:email)) FOR UPDATE
                """).param("email", email.strip()).query(Account.class).optional();
        if (account.isPresent() && account.get().lockReason() != null
                && account.get().lockUntil() != null
                && !account.get().lockUntil().isAfter(OffsetDateTime.now())) {
            Account expired = account.get();
            jdbc.sql("UPDATE users SET lock_reason = NULL, lock_until = NULL WHERE id = :id")
                    .param("id", expired.id()).update();
            clearAccountModerationLock(expired.id());
            return Optional.of(new Account(expired.id(), expired.email(), expired.fullName(),
                    expired.username(), expired.role(), expired.passwordHash(), null, null));
        }
        return account;
    }

    void updatePassword(UUID userId, String password) {
        var identity = jdbc.sql("SELECT full_name, email FROM users WHERE id = :id")
                .param("id", userId).query((row, n) -> new String[] {row.getString("full_name"), row.getString("email")})
                .optional().orElseThrow(AuthService::unauthorized);
        validatePasswordIdentity(password, identity[0], identity[1]);
        jdbc.sql("UPDATE users SET password_hash = :hash WHERE id = :id")
                .param("hash", encodePassword(password)).param("id", userId).update();
        revokeCredentials(userId);
    }

    private static void validatePasswordIdentity(String password, String fullName, String email) {
        String normalizedPassword = normalizeIdentityText(password);
        boolean containsName = java.util.Arrays.stream(normalizeIdentityText(fullName).split("\\s+"))
                .filter(part -> part.length() >= 3).anyMatch(normalizedPassword::contains);
        String emailName = normalizeIdentityText(email).split("@", 2)[0];
        if (containsName || (emailName.length() >= 3 && normalizedPassword.contains(emailName))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PASSWORD", "Mật khẩu không được chứa họ tên hoặc thông tin dễ đoán.");
        }
    }

    private static String normalizeIdentityText(String value) {
    return Normalizer.normalize(value, Normalizer.Form.NFD)
            .replaceAll("\\p{M}+", "")
            .toLowerCase(Locale.ROOT)
            .replace('đ', 'd');
    }

    private void revokeCredentials(UUID userId) {
        jdbc.sql("DELETE FROM auth_sessions WHERE user_id = :id").param("id", userId).update();
        jdbc.sql("DELETE FROM password_recoveries WHERE user_id = :id").param("id", userId).update();
    }

    private String encodePassword(String password) {
        if (!PASSWORD.matcher(password).matches() || !fitsBcrypt(password)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PASSWORD",
                    "Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, chữ thường và số, tối đa 72 byte UTF-8.");
        }
        return passwords.encode(password);
    }

    private boolean matches(String password, String hash) {
        return fitsBcrypt(password) && passwords.matches(password, hash);
    }

    private static boolean fitsBcrypt(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length <= 72;
    }

    private void requireAdmin(String token) {
        var identity = readSession(token).user();
        if (identity.role() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền quản lý tài khoản.");
        }
    }

    private void requireAdminUser(UUID adminId) {
        if (adminId == null) throw unauthorized();
        var role = jdbc.sql("SELECT role FROM users WHERE id = :id AND lock_reason IS NULL")
                .param("id", adminId).query(String.class).optional().orElse(null);
        if (!Role.ADMIN.name().equals(role)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền quản lý tài khoản.");
        }
    }

    static ApiException unauthorized() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn.");
    }

    private static ApiException locked(String reason, OffsetDateTime lockUntil) {
        String untilPart = lockUntil != null ? " tới " + VN_DATE_TIME.format(lockUntil) : " vĩnh viễn";
        String cleanReason = reason == null ? "" : reason.strip();
        String message = cleanReason.isEmpty()
                ? "Tài khoản đã bị khóa" + untilPart + "."
                : "Tài khoản đã bị khóa" + untilPart + " vì lý do: " + cleanReason;
        return new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_LOCKED", message);
    }

    static boolean validToken(String token) {
        return token != null && TOKEN.matcher(token).matches();
    }

    static String randomToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String hashToken(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is unavailable", exception);
        }
    }

    record Account(UUID id, String email, String fullName, String username, Role role, String passwordHash,
            String lockReason, OffsetDateTime lockUntil) {
        Identity identity() { return new Identity(id, email, fullName, username, role); }
    }
    record Identity(UUID id, String email, String fullName, String username, Role role) {}
    record Session(Identity user, OffsetDateTime expiresAt) {}
    record Login(String token, Session session) {}
    record SessionRow(UUID id, String email, String fullName, String username, Role role, OffsetDateTime expiresAt) {}
    record AccountSummary(UUID id, String email, String fullName, String username, Role role, OffsetDateTime createdAt,
            String lockReason, OffsetDateTime lockUntil) {}
}
