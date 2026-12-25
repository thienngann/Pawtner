package pawtner.auth;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.common.ApiException;

@Service
class EmailChangeService {
    private static final long COOLDOWN_SECONDS = 60;
    private static final long TTL_SECONDS = 300;
    private static final int MAX_ATTEMPTS = 5;

    private record PendingChange(String email, String otpHash, Instant requestedAt, Instant expiresAt, int attemptsLeft) {}

    private final SecureRandom random = new SecureRandom();
    private final BCryptPasswordEncoder otpHashes = new BCryptPasswordEncoder();
    private final Map<UUID, PendingChange> pending = new ConcurrentHashMap<>();
    private final JdbcClient jdbc;
    private final AuthService accounts;
    private final RecoveryMail mail;

    EmailChangeService(JdbcClient jdbc, AuthService accounts, RecoveryMail mail) {
        this.jdbc = jdbc;
        this.accounts = accounts;
        this.mail = mail;
    }

    void request(String token, String newEmail) {
        var user = accounts.readSession(token).user();
        mail.requireConfigured();
        String normalized = newEmail.trim().toLowerCase(Locale.ROOT);
        if (normalized.equalsIgnoreCase(user.email())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "SAME_EMAIL", "Email mới phải khác email hiện tại.");
        }
        ensureEmailAvailable(user.id(), normalized);

        Instant now = Instant.now();
        PendingChange current = pending.get(user.id());
        if (current != null && current.requestedAt().plusSeconds(COOLDOWN_SECONDS).isAfter(now)) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "OTP_COOLDOWN", "Vui lòng đợi 1 phút trước khi yêu cầu mã OTP mới.");
        }

        String code = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        pending.put(user.id(), new PendingChange(
                normalized,
                otpHashes.encode(code),
                now,
                now.plusSeconds(TTL_SECONDS),
                MAX_ATTEMPTS
        ));
        mail.send(normalized, code, "Mã xác thực đổi email Pawtner");
    }

    @Transactional
    String confirm(String token, String newEmail, String code) {
        var user = accounts.readSession(token).user();
        String normalized = newEmail.trim().toLowerCase(Locale.ROOT);
        PendingChange current = pending.get(user.id());
        Instant now = Instant.now();
        if (current == null
                || !current.email().equals(normalized)
                || current.attemptsLeft() <= 0
                || !current.expiresAt().isAfter(now)) {
            throw invalidOtp();
        }
        if (!otpHashes.matches(code, current.otpHash())) {
            int remaining = current.attemptsLeft() - 1;
            if (remaining <= 0) pending.remove(user.id());
            else pending.put(user.id(), new PendingChange(current.email(), current.otpHash(), current.requestedAt(), current.expiresAt(), remaining));
            throw invalidOtp();
        }

        ensureEmailAvailable(user.id(), normalized);
        jdbc.sql("UPDATE users SET email = :email WHERE id = :id")
                .param("email", normalized)
                .param("id", user.id())
                .update();
        pending.remove(user.id());
        return normalized;
    }

    private void ensureEmailAvailable(UUID userId, String email) {
        boolean taken = jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE lower(email) = lower(:email) AND id <> :id)")
                .param("email", email)
                .param("id", userId)
                .query(Boolean.class)
                .single();
        if (taken) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_EXISTS", "Email này đã được sử dụng bởi tài khoản khác.");
        }
    }

    private static ApiException invalidOtp() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OTP", "Mã OTP không đúng, đã hết hạn hoặc đã hết lượt thử.");
    }
}
