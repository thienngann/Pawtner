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
    private final NotificationEmail email;

    public NotificationService(NotificationRepository notifications, NotificationPreferenceRepository preferences,
            NotificationStreamRegistry streams, NotificationEmail email) {
        this.notifications = notifications;
        this.preferences = preferences;
        this.streams = streams;
        this.email = email;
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
        if (!settings.inAppEnabled() && preferences.personalAccount(userId)) return;
        deliver(userId, type, title, body, url, settings.inAppEnabled());
        sendEmailAfterCommit(userId, type, title, body, settings);
    }

    @Transactional
    public void sendShopReview(UUID userId, String title, String body, String url) {
        deliver(userId, NotificationType.SYSTEM, title, body, url, preferences.get(userId).inAppEnabled());
    }

    @Transactional
    public void sendBookingIdempotent(
            UUID userId,
            String title,
            String body,
            String url,
            String dataJson,
            String eventKey) {
        var settings = preferences.get(userId);
        if (preferences.personalAccount(userId) && (!settings.inAppEnabled() || !settings.bookingEnabled())) return;
        var item = notifications.insertIdempotent(userId, NotificationType.BOOKING, title, body, url, dataJson, eventKey);
        if (item != null && settings.inAppEnabled() && settings.bookingEnabled()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    streams.publish(userId, item);
                }
            });
        }
        if (item != null) sendEmailAfterCommit(userId, NotificationType.BOOKING, title, body, settings);
    }

    private void sendEmailAfterCommit(UUID userId, NotificationType type, String title, String body, NotificationPreferences settings) {
        if (!settings.inAppEnabled() || !settings.enabled(type) || !Boolean.TRUE.equals(settings.emailEnabled())) return;
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                email.send(userId, type, title, body);
            }
        });
    }

    public void shopReviewQueueChanged() {
        var admins = notifications.adminIds();
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                admins.forEach(streams::publishShopReviewQueueChange);
            }
        });
    }

    private void deliver(UUID userId, NotificationType type, String title, String body, String url, boolean inAppEnabled) {
        var item = notifications.insert(userId, type, title, body, url);
        if (inAppEnabled) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    streams.publish(userId, item);
                }
            });
        }
    }
}
