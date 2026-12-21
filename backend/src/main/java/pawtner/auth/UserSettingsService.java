package pawtner.auth;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.common.ApiException;
import pawtner.common.Role;

@Service
class UserSettingsService {
    private final JdbcClient jdbc;
    private final AuthService auth;
    private final RecoveryMail mail;
    private final BCryptPasswordEncoder hashes = new BCryptPasswordEncoder();
    private final SecureRandom random = new SecureRandom();

    UserSettingsService(JdbcClient jdbc, AuthService auth, RecoveryMail mail) {
        this.jdbc = jdbc;
        this.auth = auth;
        this.mail = mail;
    }

    UUID requireUser(String token) {
        var user = auth.readSession(token).user();
        if (user.role() != Role.USER) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Cài đặt này dành cho người dùng.");
        return user.id();
    }

    record Preferences(String language, String email, boolean emailVerified, String pendingEmail) {}

    Preferences preferences(UUID id) {
        return jdbc.sql("""
                SELECT u.preferred_language AS language, u.email, u.email_verified, c.email AS pending_email
                FROM users u LEFT JOIN email_change_requests c ON c.user_id = u.id
                WHERE u.id = :id
                """).param("id", id).query(Preferences.class).single();
    }

    Preferences language(UUID id, String language) {
        jdbc.sql("UPDATE users SET preferred_language = :language WHERE id = :id")
                .param("language", language).param("id", id).update();
        return preferences(id);
    }

    @Transactional
    Preferences requestEmail(UUID id, String input) {
        String email = input.strip().toLowerCase(Locale.ROOT);
        String oldEmail = jdbc.sql("SELECT email FROM users WHERE id = :id FOR UPDATE")
                .param("id", id).query(String.class).single();
        if (email.equals(oldEmail) && preferences(id).emailVerified()) return preferences(id);
        if (jdbc.sql("SELECT EXISTS (SELECT 1 FROM users WHERE email = :email AND id <> :id)")
                .param("email", email).param("id", id).query(Boolean.class).single()) throw emailConflict();
        if (jdbc.sql("SELECT EXISTS (SELECT 1 FROM email_change_requests WHERE user_id = :id AND requested_at > now() - interval '1 minute')")
                .param("id", id).query(Boolean.class).single()) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "EMAIL_COOLDOWN", "Vui lòng chờ một phút trước khi gửi lại mã.");
        }
        mail.requireConfigured();
        String code = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        jdbc.sql("""
                INSERT INTO email_change_requests(user_id, email, otp_hash, expires_at)
                VALUES (:id, :email, :hash, now() + interval '5 minutes')
                ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email, otp_hash = EXCLUDED.otp_hash,
                    expires_at = EXCLUDED.expires_at, requested_at = now(), attempts_left = 5
                """).param("id", id).param("email", email).param("hash", hashes.encode(code)).update();
        mail.sendEmailVerification(email, code);
        return preferences(id);
    }

    @Transactional
    boolean verifyEmail(UUID id, String code) {
        jdbc.sql("SELECT id FROM users WHERE id = :id FOR UPDATE").param("id", id).query(UUID.class).single();
        record Pending(String email, String otpHash) {}
        var pending = jdbc.sql("""
                SELECT email, otp_hash FROM email_change_requests
                WHERE user_id = :id AND expires_at > now() AND attempts_left > 0 FOR UPDATE
                """).param("id", id).query(Pending.class).optional();
        if (pending.isEmpty()) return false;
        if (!hashes.matches(code, pending.get().otpHash())) {
            jdbc.sql("UPDATE email_change_requests SET attempts_left = attempts_left - 1 WHERE user_id = :id").param("id", id).update();
            return false;
        }
        try {
            jdbc.sql("UPDATE users SET email = :email, email_verified = true WHERE id = :id")
                    .param("email", pending.get().email()).param("id", id).update();
        } catch (DataIntegrityViolationException exception) {
            throw emailConflict();
        }
        jdbc.sql("DELETE FROM email_change_requests WHERE user_id = :id").param("id", id).update();
        jdbc.sql("DELETE FROM password_recoveries WHERE user_id = :id").param("id", id).update();
        return true;
    }

    private ApiException emailConflict() {
        return new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "Email này đã được sử dụng.");
    }
}
