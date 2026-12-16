package pawtner.auth;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.common.ApiException;

@Service
class PasswordRecoveryService {
    private final SecureRandom random = new SecureRandom();
    private final BCryptPasswordEncoder otpHashes = new BCryptPasswordEncoder();
    private final JdbcClient jdbc;
    private final AuthService accounts;
    private final RecoveryMail mail;

    PasswordRecoveryService(JdbcClient jdbc, AuthService accounts, RecoveryMail mail) {
        this.jdbc = jdbc;
        this.accounts = accounts;
        this.mail = mail;
    }

    @Transactional
    void request(String email) {
        mail.requireConfigured();
        var account = accounts.lockAccount(email).orElse(null);
        if (account == null || account.lockReason() != null) return;

        UUID id = account.id();
        boolean coolingDown = jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM password_recoveries
                WHERE user_id = :id AND requested_at > clock_timestamp() - INTERVAL '1 minute')
                """).param("id", id).query(Boolean.class).single();
        if (coolingDown) return;

        String code = String.format(Locale.ROOT, "%06d", random.nextInt(1_000_000));
        jdbc.sql("""
                INSERT INTO password_recoveries (user_id, otp_hash, requested_at, otp_expires_at, attempts_left)
                VALUES (:id, :hash, clock_timestamp(), clock_timestamp() + INTERVAL '5 minutes', 5)
                ON CONFLICT (user_id) DO UPDATE SET otp_hash = EXCLUDED.otp_hash,
                    requested_at = EXCLUDED.requested_at, otp_expires_at = EXCLUDED.otp_expires_at,
                    attempts_left = EXCLUDED.attempts_left, reset_token_hash = NULL, reset_expires_at = NULL
                """).param("id", id).param("hash", otpHashes.encode(code)).update();
        mail.send(account.email(), code);
    }

    @Transactional
    String verify(String email, String code) {
        var account = accounts.lockAccount(email).orElse(null);
        if (account == null || account.lockReason() != null) return null;
        UUID id = account.id();
        var hash = jdbc.sql("""
                SELECT otp_hash FROM password_recoveries
                WHERE user_id = :id AND attempts_left > 0 AND otp_expires_at > clock_timestamp()
                """).param("id", id).query(String.class).optional();
        if (hash.isEmpty()) return null;
        if (!otpHashes.matches(code, hash.get())) {
            jdbc.sql("UPDATE password_recoveries SET attempts_left = attempts_left - 1 WHERE user_id = :id")
                    .param("id", id).update();
            return null;
        }

        String token = AuthService.randomToken();
        int updated = jdbc.sql("""
                UPDATE password_recoveries SET attempts_left = 0, reset_token_hash = :token,
                    reset_expires_at = clock_timestamp() + INTERVAL '10 minutes'
                WHERE user_id = :id AND otp_expires_at > clock_timestamp()
                """).param("id", id).param("token", AuthService.hashToken(token)).update();
        return updated == 0 ? null : token;
    }

    @Transactional
    void reset(String email, String token, String password) {
        var account = accounts.lockAccount(email).orElse(null);
        if (account == null || account.lockReason() != null || !AuthService.validToken(token)) throw invalidReset();
        boolean valid = jdbc.sql("""
                SELECT EXISTS (SELECT 1 FROM password_recoveries
                WHERE user_id = :id AND reset_token_hash = :token AND reset_expires_at > clock_timestamp())
                """).param("id", account.id()).param("token", AuthService.hashToken(token)).query(Boolean.class).single();
        if (!valid) throw invalidReset();
        accounts.updatePassword(account.id(), password);
    }

    private ApiException invalidReset() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_TOKEN", "Yêu cầu đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.");
    }
}
