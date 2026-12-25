package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import pawtner.common.ApiException;
import pawtner.moderation.ModerationVisibility;

@RestController
@RequestMapping("/api/shops")
public class ShopController {
    private static final String SHOP_SUMMARIES = """
            SELECT shop.id,
                   (SELECT username FROM shops WHERE id=shop.id) AS username,
                   shop.name, shop.address, shop.phone, shop.opening_hours,
                   shop.image_url, shop.category, shop.description, shop.latitude, shop.longitude,
                   (SELECT contact_email FROM shops WHERE id=shop.id) AS contact_email,
                   shop.average_rating, shop.review_count, shop.open_now, shop.accepting_bookings,
                   EXISTS(SELECT FROM saved_places sp WHERE sp.shop_id=shop.id AND sp.user_id=CAST(:viewer AS uuid)) AS is_saved,
                   (SELECT count(*) FROM shop_followers sf WHERE sf.shop_id=shop.id) AS follower_count,
                   EXISTS(SELECT FROM shop_followers sf WHERE sf.shop_id=shop.id AND sf.user_id=CAST(:viewer AS uuid)) AS is_following,
                   (SELECT coalesce(array_to_string(array_agg(v.name ORDER BY v.name), chr(10)), '') FROM services v
                    WHERE v.shop_id=shop.id AND v.active) AS service_names
            FROM public_shops shop
            """;

    private final JdbcClient jdbc;

    private final ShopViewer viewer;
    private final ShopMedia media;

    public ShopController(JdbcClient jdbc, ShopViewer viewer, ShopMedia media) {
        this.viewer = viewer;
        this.jdbc = jdbc;
        this.media = media;
    }

    @GetMapping
    public List<ShopSummary> list(HttpServletRequest request) {
        return jdbc.sql(SHOP_SUMMARIES + "ORDER BY shop.name, shop.id")
                .param("viewer", viewer.optional(request)).query(ShopSummary.class).list();
    }

    @GetMapping("/{id}")
    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ, noRollbackFor = ApiException.class)
    public ShopDetails detail(@PathVariable("id") String id, HttpServletRequest request,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        CustomerReviewController.validatePage(page, size);
        UUID shopId = resolveShopId(id);
        var shop = jdbc.sql(SHOP_SUMMARIES + "WHERE shop.id = :id")
                .param("id", shopId)
                .param("viewer", viewer.optional(request)).query(ShopSummary.class).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cửa hàng."));
        var services = jdbc.sql("""
                SELECT id, name, price, description, duration_minutes, ignore_opening_hours, array_to_string(species, ', ') AS pets FROM services
                WHERE shop_id = :id AND active ORDER BY id
                """)
                .param("id", shopId)
                .query(ShopService.class).list();
        var reviews = CustomerReviewController.page(jdbc, shopId, page, size);
        UUID ownerId = jdbc.sql("SELECT owner_id FROM shops WHERE id = :id")
                .param("id", shopId).query(UUID.class).single();
        return new ShopDetails(shop.id(), shop.username(), shop.name(), shop.address(), shop.phone(), shop.openingHours(),
                shop.imageUrl(), shop.category(), shop.description(), shop.averageRating(), shop.reviewCount(),
                shop.openNow(), shop.acceptingBookings(), shop.isSaved(), shop.followerCount(), shop.isFollowing(),
                shop.latitude(), shop.longitude(), shop.contactEmail(),
                media.shop(shopId).stream().map(ShopMedia.Reference::url).toList(), OwnedShopService.weeklyHours(jdbc, shopId),
                OwnedShopService.publicClosures(jdbc, shopId), services, reviews.subList(0, Math.min(size, reviews.size())), page, reviews.size() > size, ownerId);
    }

    @GetMapping("/{id}/stats")
    public ShopStats stats(@PathVariable("id") String id) {
        UUID shopId = resolveShopId(id);
        boolean exists = jdbc.sql("SELECT EXISTS(SELECT FROM shops WHERE id=:id)").param("id", shopId).query(Boolean.class).single();
        if (!exists) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cửa hàng.");
        long followerCount = jdbc.sql("SELECT count(*) FROM shop_followers WHERE shop_id=:id").param("id", shopId).query(Long.class).single();
        return jdbc.sql("""
                SELECT COALESCE(SUM(p.views), 0) AS views, COALESCE(SUM(p.likes), 0) AS likes
                FROM posts p WHERE p.shop_id = :id AND p.visibility = 'PUBLIC'
                  AND
                """ + ModerationVisibility.POST_NOT_HIDDEN_SQL).param("id", shopId)
                .query((rs, n) -> new ShopStats(followerCount, rs.getLong("views"), rs.getLong("likes")))
                .single();
    }

    @PutMapping("/{id}/follow")
    @Transactional
    public FollowResult follow(@PathVariable("id") String id, HttpServletRequest request) {
        return setFollow(id, viewer.required(request), true);
    }

    @DeleteMapping("/{id}/follow")
    @Transactional
    public FollowResult unfollow(@PathVariable("id") String id, HttpServletRequest request) {
        return setFollow(id, viewer.required(request), false);
    }

    private FollowResult setFollow(String id, UUID userId, boolean following) {
        UUID shopId = resolveShopId(id);
        boolean exists = jdbc.sql("SELECT EXISTS(SELECT FROM public_shops WHERE id=:id)").param("id", shopId).query(Boolean.class).single();
        if (!exists) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cửa hàng.");
        if (following) {
            jdbc.sql("INSERT INTO shop_followers (shop_id, user_id) VALUES (:shop, :user) ON CONFLICT DO NOTHING")
                    .param("shop", shopId).param("user", userId).update();
        } else {
            jdbc.sql("DELETE FROM shop_followers WHERE shop_id=:shop AND user_id=:user")
                    .param("shop", shopId).param("user", userId).update();
        }
        long followerCount = jdbc.sql("SELECT count(*) FROM shop_followers WHERE shop_id=:id").param("id", shopId).query(Long.class).single();
        return new FollowResult(following, followerCount);
    }

    private UUID resolveShopId(String id) {
        try {
            UUID parsed = UUID.fromString(id);
            if (parsed.toString().equalsIgnoreCase(id)) return parsed;
        } catch (IllegalArgumentException ignored) {
        }
        return jdbc.sql("SELECT id FROM shops WHERE lower(username) = lower(:username) LIMIT 1")
                .param("username", id)
                .query(UUID.class)
                .optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cửa hàng."));
    }

    private static UUID parseId(String id) {
        UUID parsed;
        try {
            parsed = UUID.fromString(id);
        } catch (IllegalArgumentException exception) {
            throw invalidId();
        }
        if (!parsed.toString().equalsIgnoreCase(id)) {
            throw invalidId();
        }
        return parsed;
    }

    private static ApiException invalidId() {
        return new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "ID cửa hàng phải là UUID hợp lệ.");
    }

    public record ShopSummary(UUID id, String username, String name, String address, String phone, String openingHours,
            String imageUrl, String category, String description, BigDecimal averageRating, long reviewCount, boolean openNow,
            boolean acceptingBookings, boolean isSaved, long followerCount, boolean isFollowing, Double latitude, Double longitude, String contactEmail,
            String serviceNames) {}

    public record ShopDetails(UUID id, String username, String name, String address, String phone, String openingHours,
            String imageUrl, String category, String description, BigDecimal averageRating, long reviewCount,
            boolean openNow, boolean acceptingBookings, boolean isSaved, long followerCount, boolean isFollowing, Double latitude, Double longitude, String contactEmail,
            List<String> photos, List<OwnedShopService.DayHours> weeklyHours, List<OwnedShopService.Closure> closures, List<ShopService> services,
            List<CustomerReviewController.DisplayReview> reviews, int reviewPage, boolean hasMoreReviews, UUID ownerId) {}

    public record ShopService(UUID id, String name, BigDecimal price, String description, Integer durationMinutes, boolean ignoreOpeningHours, String pets) {}
    public record ShopStats(long followerCount, long views, long likes) {}
    public record FollowResult(boolean following, long followerCount) {}

}
