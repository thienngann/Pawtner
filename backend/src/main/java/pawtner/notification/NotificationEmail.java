package pawtner.notification;

import java.util.UUID;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Component
class NotificationEmail {
    private final JdbcClient jdbc;
    private final ObjectProvider<JavaMailSender> senders;
    private final String from;

    NotificationEmail(JdbcClient jdbc, ObjectProvider<JavaMailSender> senders,
            @Value("${pawtner.auth.mail-from}") String from, @Value("${spring.mail.username:}") String username) {
        this.jdbc = jdbc;
        this.senders = senders;
        this.from = (from.isBlank() ? username : from).strip().replaceAll("^\"|\"$", "");
    }

    void send(UUID userId, NotificationType type, String title, String body) {
        var email = jdbc.sql("""
                SELECT u.email FROM users u JOIN notification_preferences p ON p.user_id = u.id
                WHERE u.id = :id AND u.email_verified AND p.email_enabled AND p.in_app_enabled
                AND CASE :type WHEN 'BOOKING' THEN p.booking_enabled WHEN 'MESSAGE' THEN p.message_enabled
                    WHEN 'COMMUNITY' THEN p.community_enabled WHEN 'OFFER' THEN p.offers_enabled ELSE p.system_enabled END
                """).param("id", userId).param("type", type.name()).query(String.class).optional();
        var sender = senders.getIfAvailable();
        if (email.isEmpty() || sender == null || from.isBlank()) return;
        var message = new SimpleMailMessage();
        message.setFrom(from);
        message.setTo(email.get());
        message.setSubject(title);
        message.setText(body);
        try {
            sender.send(message);
        } catch (MailException exception) {
            LoggerFactory.getLogger(NotificationEmail.class).warn("Unable to deliver Pawtner notification email ({})", exception.getClass().getSimpleName());
        }
    }
}
