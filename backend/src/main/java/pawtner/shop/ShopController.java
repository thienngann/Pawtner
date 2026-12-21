package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import pawtner.common.ApiException;

@RestController
@RequestMapping("/api/shops")
public class ShopController {
    private static final String SHOP_SUMMARIES = """
            SELECT shop.id, shop.name, shop.address, shop.phone, shop.opening_hours,
                   shop.image_url, shop.category, shop.description, shop.latitude, shop.longitude,
                   (SELECT contact_email FROM shops WHERE id=shop.id) AS contact_email,
                   shop.average_rating, shop.review_count, shop.open_now, shop.accepting_bookings,
                   EXISTS(SELECT FROM saved_places sp WHERE sp.shop_id=shop.id AND sp.user_id=CAST(:viewer AS uuid)) AS is_saved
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
        UUID shopId = parseId(id);
        var shop = jdbc.sql(SHOP_SUMMARIES + "WHERE shop.id = :id")
                .param("id", shopId)
                .param("viewer", viewer.optional(request)).query(ShopSummary.class).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cửa hàng."));
        var services = jdbc.sql("""
                SELECT id, name, price, description, duration_minutes, ignore_opening_hours FROM services
                WHERE shop_id = :id AND active ORDER BY id
                """)
                .param("id", shopId)
                .query(ShopService.class).list();
        var reviews = CustomerReviewController.page(jdbc, shopId, page, size);
        UUID ownerId = jdbc.sql("SELECT owner_id FROM shops WHERE id = :id")
                .param("id", shopId).query(UUID.class).single();
        return new ShopDetails(shop.id(), shop.name(), shop.address(), shop.phone(), shop.openingHours(),
                shop.imageUrl(), shop.category(), shop.description(), shop.averageRating(), shop.reviewCount(),
                shop.openNow(), shop.acceptingBookings(), shop.isSaved(), shop.latitude(), shop.longitude(), shop.contactEmail(),
                media.shop(shopId).stream().map(ShopMedia.Reference::url).toList(), OwnedShopService.weeklyHours(jdbc, shopId),
                services, reviews.subList(0, Math.min(size, reviews.size())), page, reviews.size() > size, ownerId);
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

    public record ShopSummary(UUID id, String name, String address, String phone, String openingHours,
            String imageUrl, String category, String description, BigDecimal averageRating, long reviewCount, boolean openNow,
            boolean acceptingBookings, boolean isSaved, Double latitude, Double longitude, String contactEmail) {}

    public record ShopDetails(UUID id, String name, String address, String phone, String openingHours,
            String imageUrl, String category, String description, BigDecimal averageRating, long reviewCount,
            boolean openNow, boolean acceptingBookings, boolean isSaved, Double latitude, Double longitude, String contactEmail,
            List<String> photos, List<OwnedShopService.DayHours> weeklyHours, List<ShopService> services,
            List<CustomerReviewController.DisplayReview> reviews, int reviewPage, boolean hasMoreReviews, UUID ownerId) {}

    public record ShopService(UUID id, String name, BigDecimal price, String description, Integer durationMinutes, boolean ignoreOpeningHours) {}

}
