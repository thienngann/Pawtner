package pawtner.dev;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import pawtner.notification.CurrentUserResolver;
import pawtner.notification.NotificationService;
import pawtner.notification.NotificationType;

@RestController
@Profile("dev")
@RequestMapping("/api/dev/notifications")
public class DevNotificationController {
    private final CurrentUserResolver users;
    private final NotificationService notifications;

    public DevNotificationController(CurrentUserResolver users, NotificationService notifications) {
        this.users = users;
        this.notifications = notifications;
    }

    @PostMapping("/test")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void send(HttpServletRequest request, @Valid @RequestBody TestNotification body) {
        notifications.send(users.resolve(request, false), body.type(), body.title(), body.body(), body.url());
    }

    public record TestNotification(@NotNull NotificationType type, @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 5000) String body, @Size(max = 2048) String url) {}
}
