package pawtner.notification;

import java.util.UUID;
import org.springframework.http.HttpStatus;
import pawtner.common.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class NotificationPreferenceRepository {
    private final JdbcClient jdbc;

    public NotificationPreferenceRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    private static final NotificationPreferences DEFAULTS = new NotificationPreferences(true, false, true, true, true, true, false, false);

    NotificationPreferences get(UUID userId) {
        return jdbc.sql("""
                SELECT in_app_enabled, push_enabled, booking_enabled, message_enabled, community_enabled, system_enabled, offers_enabled, email_enabled
                FROM notification_preferences WHERE user_id = :userId
                """).param("userId", userId).query(NotificationPreferences.class).optional().orElse(DEFAULTS);
    }

    boolean personalAccount(UUID userId) {
        return jdbc.sql("SELECT role = 'USER' FROM users WHERE id = :id").param("id", userId).query(Boolean.class).optional().orElse(false);
    }

    NotificationPreferences save(UUID userId, NotificationPreferences preferences) {
        var current = get(userId);
        boolean offers = preferences.offersEnabled() == null ? current.offersEnabled() : preferences.offersEnabled();
        boolean email = preferences.emailEnabled() == null ? current.emailEnabled() : preferences.emailEnabled();
        if (email && !jdbc.sql("SELECT email_verified FROM users WHERE id = :id").param("id", userId).query(Boolean.class).single()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "EMAIL_NOT_VERIFIED", "Hãy xác minh email trước khi bật thông báo qua email.");
        }
        jdbc.sql("""
                INSERT INTO notification_preferences (user_id, in_app_enabled, push_enabled, booking_enabled,
                    message_enabled, community_enabled, system_enabled, offers_enabled, email_enabled)
                VALUES (:userId, :inApp, :push, :booking, :message, :community, :system, :offers, :email)
                ON CONFLICT (user_id) DO UPDATE SET in_app_enabled = EXCLUDED.in_app_enabled,
                    push_enabled = EXCLUDED.push_enabled, booking_enabled = EXCLUDED.booking_enabled,
                    message_enabled = EXCLUDED.message_enabled, community_enabled = EXCLUDED.community_enabled,
                    system_enabled = EXCLUDED.system_enabled, offers_enabled = EXCLUDED.offers_enabled,
                    email_enabled = EXCLUDED.email_enabled, updated_at = now()
                """).param("userId", userId).param("inApp", preferences.inAppEnabled())
                .param("push", preferences.pushEnabled()).param("booking", preferences.bookingEnabled())
                .param("message", preferences.messageEnabled()).param("community", preferences.communityEnabled())
                .param("system", preferences.systemEnabled()).param("offers", offers).param("email", email).update();
        return get(userId);
    }
}
