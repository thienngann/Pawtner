package pawtner.notification;

import jakarta.validation.constraints.NotNull;

public record NotificationPreferences(@NotNull Boolean inAppEnabled, @NotNull Boolean pushEnabled,
        @NotNull Boolean bookingEnabled, @NotNull Boolean messageEnabled,
        @NotNull Boolean communityEnabled, @NotNull Boolean systemEnabled, @NotNull Boolean emailEnabled) {

    public NotificationPreferences {
        if (emailEnabled == null) emailEnabled = false;
    }

    boolean enabled(NotificationType type) {
        return switch (type) {
            case BOOKING -> bookingEnabled;
            case MESSAGE -> messageEnabled;
            case COMMUNITY -> communityEnabled;
            case SYSTEM -> systemEnabled;
        };
    }
}
