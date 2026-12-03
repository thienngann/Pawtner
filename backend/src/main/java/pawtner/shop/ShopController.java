package pawtner.shop;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import pawtner.common.ApiException;

@RestController
@RequestMapping("/api/shops")
public class ShopController {
    private static final String SHOP_SUMMARIES = """
            SELECT shop.id, shop.name, shop.address, shop.phone, shop.opening_hours,
                   shop.image_url, shop.category, shop.description,
                   round(stats.average_rating, 1) AS average_rating, stats.review_count
            FROM shops shop
            CROSS JOIN LATERAL (
                SELECT avg(rating) AS average_rating, count(*) AS review_count
                FROM reviews WHERE shop_id = shop.id
            ) stats
            """;

    private final JdbcClient jdbc;

    public ShopController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    public List<ShopSummary> list() {
        return jdbc.sql(SHOP_SUMMARIES + "ORDER BY shop.name, shop.id")
                .query(ShopSummary.class).list();
    }

    @GetMapping("/{id}")
    public ShopDetails detail(@PathVariable("id") String id) {
        UUID shopId = parseId(id);
        var shop = jdbc.sql(SHOP_SUMMARIES + "WHERE shop.id = :id")
                .param("id", shopId)
                .query(ShopSummary.class).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cửa hàng."));
        var services = jdbc.sql("""
                SELECT id, name, price, description, duration_minutes FROM services
                WHERE shop_id = :id ORDER BY id
                """)
                .param("id", shopId)
                .query(ShopService.class).list();
        var reviews = jdbc.sql("""
                SELECT review.id, reviewer.full_name AS reviewer_name,
                       review.rating, review.comment, review.created_at
                FROM reviews review JOIN users reviewer ON reviewer.id = review.user_id
                WHERE review.shop_id = :id
                ORDER BY review.created_at DESC, review.id
                """)
                .param("id", shopId)
                .query(ShopReview.class).list();
        return new ShopDetails(shop.id(), shop.name(), shop.address(), shop.phone(), shop.openingHours(),
                shop.imageUrl(), shop.category(), shop.description(), shop.averageRating(), shop.reviewCount(),
                services, reviews);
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
            String imageUrl, String category, String description, BigDecimal averageRating, long reviewCount) {}

    public record ShopDetails(UUID id, String name, String address, String phone, String openingHours,
            String imageUrl, String category, String description, BigDecimal averageRating, long reviewCount,
            List<ShopService> services, List<ShopReview> reviews) {}

    public record ShopService(UUID id, String name, BigDecimal price, String description, Integer durationMinutes) {}

    public record ShopReview(UUID id, String reviewerName, int rating, String comment, OffsetDateTime createdAt) {}
}
