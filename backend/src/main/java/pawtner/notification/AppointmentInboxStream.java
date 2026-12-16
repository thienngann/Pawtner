package pawtner.notification;

import jakarta.annotation.PreDestroy;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.UUID;
import javax.sql.DataSource;
import org.postgresql.PGConnection;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** PostgreSQL delivers NOTIFY after commit; the durable inbox also covers disconnected clients. */
@Component
public class AppointmentInboxStream {
    private static final Logger log = LoggerFactory.getLogger(AppointmentInboxStream.class);
    private final DataSource source;
    private final NotificationRepository notifications;
    private final NotificationStreamRegistry streams;
    private Connection listener;

    public AppointmentInboxStream(DataSource source, NotificationRepository notifications, NotificationStreamRegistry streams) {
        this.source = source;
        this.notifications = notifications;
        this.streams = streams;
    }

    @Scheduled(fixedDelay = 1000)
    synchronized void deliver() {
        try {
            if (listener == null) {
                listener = source.getConnection();
                try (var statement = listener.createStatement()) {
                    statement.execute("LISTEN pawtner_appointment_inbox");
                }
            }
            var events = listener.unwrap(PGConnection.class).getNotifications();
            if (events != null) {
                for (var event : events) {
                    notifications.publishAppointmentUpdate(UUID.fromString(event.getParameter()), streams);
                }
            }
        } catch (SQLException e) {
            log.warn("Appointment notification stream disconnected", e);
            close();
        }
    }

    @PreDestroy
    synchronized void close() {
        if (listener == null) return;
        try (var connection = listener; var statement = connection.createStatement()) {
            statement.execute("UNLISTEN pawtner_appointment_inbox");
        } catch (SQLException e) {
            log.debug("Closing appointment stream", e);
        } finally {
            listener = null;
        }
    }
}
