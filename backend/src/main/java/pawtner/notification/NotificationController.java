package pawtner.notification;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.time.format.DateTimeParseException;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import pawtner.common.ApiException;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {
    private final ObjectProvider<CurrentUserResolver> resolvers;
    private final NotificationRepository notifications;
    private final NotificationPreferenceRepository preferences;
    private final NotificationStreamRegistry streams;

    public NotificationController(ObjectProvider<CurrentUserResolver> resolvers, NotificationRepository notifications,
            NotificationPreferenceRepository preferences, NotificationStreamRegistry streams) {
        this.resolvers = resolvers;
        this.notifications = notifications;
        this.preferences = preferences;
        this.streams = streams;
    }


    @GetMapping
    public Page list(HttpServletRequest request, @RequestParam(required = false) String cursor,
            @RequestParam(defaultValue = "20") int size, @RequestParam(defaultValue = "false") boolean unreadOnly) {
        UUID user = user(request, false);
        if (size < 1) throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "size phải lớn hơn 0.");
        int limit = Math.min(size, 50);
        var rows = notifications.list(user, decode(cursor), limit + 1, unreadOnly);
        if (rows.size() <= limit) return new Page(rows, null);
        var last = rows.get(limit - 1);
        String next = Base64.getUrlEncoder().withoutPadding().encodeToString(
                (last.createdAt() + "|" + last.id()).getBytes(StandardCharsets.UTF_8));
        return new Page(rows.subList(0, limit), next);
    }

    @GetMapping("/unread-count")
    public Count unreadCount(HttpServletRequest request) {
        return new Count(notifications.unreadCount(user(request, false)));
    }

    @PatchMapping("/{id}/read")
    public NotificationRepository.Item read(HttpServletRequest request, @PathVariable UUID id) {
        var item = notifications.markRead(user(request, false), id);
        if (item == null) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy thông báo.");
        return item;
    }

    @PatchMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void readAll(HttpServletRequest request) {
        notifications.markAllRead(user(request, false));
    }

    @GetMapping("/preferences")
    public NotificationPreferences preferences(HttpServletRequest request) {
        return preferences.get(user(request, false));
    }

    @PutMapping("/preferences")
    public NotificationPreferences updatePreferences(HttpServletRequest request,
            @Valid @RequestBody NotificationPreferences body) {
        if (Boolean.TRUE.equals(body.emailEnabled())) {
            throw new ApiException(HttpStatus.NOT_IMPLEMENTED, "EMAIL_NOT_AVAILABLE",
                    "Kênh email chưa hỗ trợ xác minh địa chỉ và gửi thông báo.");
        }
        return preferences.save(user(request, false), body);
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(HttpServletRequest request) {
        var resolver = resolver();
        return streams.open(resolver.resolve(request, true), resolver.validity(request));
    }

    private UUID user(HttpServletRequest request, boolean stream) {
        return resolver().resolve(request, stream);
    }

    private CurrentUserResolver resolver() {
        var resolver = resolvers.getIfAvailable();
        if (resolver == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Vui lòng đăng nhập.");
        return resolver;
    }

    private NotificationRepository.Cursor decode(String cursor) {
        if (cursor == null || cursor.isEmpty()) return null;
        try {
            if (cursor.length() > 128) throw new IllegalArgumentException();
            String[] parts = new String(Base64.getUrlDecoder().decode(cursor), StandardCharsets.UTF_8).split("\\|", -1);
            if (parts.length != 2) throw new IllegalArgumentException();
            return new NotificationRepository.Cursor(OffsetDateTime.parse(parts[0]), UUID.fromString(parts[1]));
        } catch (IllegalArgumentException | DateTimeParseException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Cursor không hợp lệ.");
        }
    }

    public record Page(List<NotificationRepository.Item> items, String nextCursor) {}
    public record Count(long unreadCount) {}
}
