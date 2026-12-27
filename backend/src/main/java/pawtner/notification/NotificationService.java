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
     * Category preferences control live delivery while notifications remain in the inbox.
     * Use an app-relative path or null for url.
     */
    @Transactional
    public void send(UUID userId, NotificationType type, String title, String body, String url) {
        var settings = preferences.get(userId);
        deliver(userId, type, title, body, url, settings.inAppEnabled() && settings.enabled(type));
    }

    @Transactional
    public void sendShopReview(UUID userId, String title, String body, String url) {
        var settings = preferences.get(userId);
        deliver(userId, NotificationType.SYSTEM, title, body, url,
                settings.inAppEnabled() && settings.systemEnabled());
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
        var item = notifications.insertIdempotent(userId, NotificationType.BOOKING, title, body, url, dataJson, eventKey);
        if (item != null && settings.inAppEnabled() && settings.bookingEnabled()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    streams.publish(userId, item);
                }
            });
        }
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
