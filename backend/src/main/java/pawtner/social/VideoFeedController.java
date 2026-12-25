package pawtner.social;

import java.util.Map;
import java.util.UUID;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;

@RestController
@RequestMapping("/api/video-feed")
class VideoFeedController {
    private final CurrentUserAccess currentUser;
    private final VideoFeedService feed;
    private final JdbcClient jdbc;
    private final boolean enabled;

    VideoFeedController(CurrentUserAccess currentUser, VideoFeedService feed, JdbcClient jdbc,
            @Value("${pawtner.video-feed.enabled:false}") boolean enabled) {
        this.currentUser = currentUser;
        this.feed = feed;
        this.jdbc = jdbc;
        this.enabled = enabled;
    }

    record OpenRequest(Integer limit) {}

    @GetMapping("/config")
    ResponseEntity<Map<String, Boolean>> config(HttpServletRequest request) {
        currentUser.require(request);
        return response(HttpStatus.OK, Map.of("enabled", enabled));
    }

    @PostMapping("/sessions")
    ResponseEntity<VideoFeedService.Page> open(HttpServletRequest request,
            @RequestBody(required = false) OpenRequest body) {
        UUID viewer = viewer(request);
        int limit = body == null || body.limit() == null ? 10 : body.limit();
        return response(HttpStatus.CREATED, feed.open(viewer, limit));
    }

    @GetMapping("/sessions/{id}/items")
    ResponseEntity<VideoFeedService.Page> next(HttpServletRequest request, @PathVariable UUID id,
            @RequestParam String cursor, @RequestParam(defaultValue = "10") int limit) {
        return response(HttpStatus.OK, feed.next(viewer(request), id, cursor, limit));
    }

    @GetMapping("/sessions/{id}/items/{ordinal}")
    ResponseEntity<VideoFeedService.Item> item(HttpServletRequest request, @PathVariable UUID id,
            @PathVariable long ordinal) {
        var item = feed.item(viewer(request), id, ordinal);
        if (item == null) throw missing();
        return response(HttpStatus.OK, item);
    }

    @PutMapping("/sessions/{id}/items/{ordinal}/watch")
    ResponseEntity<VideoFeedService.Receipt> watch(HttpServletRequest request, @PathVariable UUID id,
            @PathVariable long ordinal, @RequestBody VideoFeedService.Watch body) {
        var result = feed.watch(viewer(request), id, ordinal, body);
        if (result == null) throw missing();
        return response(HttpStatus.OK, result);
    }

    @Scheduled(fixedDelay = 60_000, initialDelay = 60_000)
    void cleanup() {
        jdbc.sql("""
                DELETE FROM video_feed_session WHERE id IN (
                    SELECT id FROM video_feed_session
                    WHERE expires_at < clock_timestamp() - interval '1 minute'
                    ORDER BY expires_at LIMIT 100 FOR UPDATE SKIP LOCKED
                )
                """).update();
    }

    private UUID viewer(HttpServletRequest request) {
        UUID viewer = currentUser.require(request);
        if (!enabled) throw VideoFeedService.error(HttpStatus.NOT_FOUND, "VIDEO_FEED_DISABLED");
        return viewer;
    }

    private static <T> ResponseEntity<T> response(HttpStatus status, T body) {
        return ResponseEntity.status(status).cacheControl(CacheControl.noStore().cachePrivate()).body(body);
    }

    static ApiException missing() {
        return VideoFeedService.error(HttpStatus.NOT_FOUND, "VIDEO_FEED_NOT_FOUND");
    }
}
