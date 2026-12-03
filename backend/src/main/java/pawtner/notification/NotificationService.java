package pawtner.notification;

import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class NotificationService {
    private final NotificationRepository notifications;
    private final NotificationPreferenceRepository preferences;
    private final NotificationStreamRegistry streams;

    public NotificationService(NotificationRepository notifications, NotificationPreferenceRepository preferences,
            NotificationStreamRegistry streams) {
        this.notifications = notifications;
        this.preferences = preferences;
        this.streams = streams;
    }


    /**
     * Sends an inbox notification to a Pawtner user by ID. Call this from the transaction
     * that performs the originating action so the notification rolls back with it.
     * A disabled category skips delivery. When in-app delivery is enabled, connected
     * clients receive an event after commit. Use an app-relative path or null for url.
     */
    @Transactional
    public void send(UUID userId, NotificationType type, String title, String body, String url) {
        var settings = preferences.get(userId);
        if (!settings.enabled(type)) return;
        var item = notifications.insert(userId, type, title, body, url);
        if (settings.inAppEnabled()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    streams.publish(userId, item);
                }
            });
        }
    }
}
