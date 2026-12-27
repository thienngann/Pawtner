package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;

@RestController
@RequestMapping("/api")
@Transactional
public class CustomerReviewController {
    private static final String REVIEW = "id, appointment_id, user_id, shop_id, rating, comment, created_at, updated_at";
    private static final String REPLY = "id AS review_id, reply AS content, replied_at AS created_at, reply_updated_at AS updated_at";
    private static final String OWNER_FILTERS = """
            (:rating=0 OR r.rating=:rating)
            AND (:reply='ALL' OR (r.reply IS NOT NULL)=(:reply='REPLIED'))
            AND (:search='' OR strpos(lower(concat_ws(' ',u.full_name,r.comment)),lower(:search))>0)
            """;
    private final JdbcClient db;
    private final ShopViewer viewer;
    private final ShopCatalogController catalog;

    CustomerReviewController(JdbcClient db, ShopViewer viewer, ShopCatalogController catalog) {
        this.db = db;
        this.viewer = viewer;
        this.catalog = catalog;
    }

    record Review(UUID id, UUID appointmentId, UUID userId, UUID shopId, int rating, String comment,
            OffsetDateTime createdAt, OffsetDateTime updatedAt) {}
    record Reply(UUID reviewId, String content, OffsetDateTime createdAt, OffsetDateTime updatedAt) {}
    record ReviewInput(@NotNull @Min(1) @Max(5) @Digits(integer=1, fraction=0) BigDecimal rating,
            @NotNull @Size(max=4000) String comment) {}
    record NewReview(@NotNull UUID shopId, @NotNull @Min(1) @Max(5) @Digits(integer=1, fraction=0) BigDecimal rating,
            @NotNull @Size(max=4000) String comment) {}
    record ReplyInput(@NotBlank @Size(max=4000) String content) {}
    record Visit(UUID shopId, String status) {}
    enum ReplyFilter { ALL, PENDING, REPLIED }
    enum ReviewOrder { NEWEST, OLDEST }
    record Summary(BigDecimal averageRating, long reviewCount, long repliedCount, long recentCount, long matchedCount,
            long fiveStars, long fourStars, long threeStars, long twoStars, long oneStar) {}
    record DisplayReview(UUID id, String reviewerName, int rating, String comment, OffsetDateTime createdAt,
            OffsetDateTime updatedAt, String replyContent, OffsetDateTime replyCreatedAt, OffsetDateTime replyUpdatedAt) {}
    record OwnerDisplayReview(UUID id, String reviewerName, int rating, String comment, OffsetDateTime createdAt,
            OffsetDateTime updatedAt, String replyContent, OffsetDateTime replyCreatedAt, OffsetDateTime replyUpdatedAt,
            String petName, String serviceName) {}
    record ReviewPage(BigDecimal averageRating, long reviewCount, long repliedCount, long recentCount, long matchedCount,
            List<Long> ratingCounts, List<OwnerDisplayReview> items, int page, boolean hasMore) {}

    @GetMapping("/me/appointments/{appointmentId}/review")
    public Review get(HttpServletRequest request, @PathVariable UUID appointmentId) {
        UUID user = viewer.required(request);
        visit(user, appointmentId, false);
        return db.sql("SELECT " + REVIEW + " FROM reviews WHERE appointment_id=:visit AND user_id=:user")
                .param("visit", appointmentId).param("user", user).query(Review.class).optional()
                .orElseThrow(CustomerReviewController::missingReview);
    }

    @PostMapping("/me/appointments/{appointmentId}/review")
    @ResponseStatus(HttpStatus.CREATED)
    public Review create(HttpServletRequest request, @PathVariable UUID appointmentId, @Valid @RequestBody NewReview input) {
        UUID user = viewer.required(request);
        Visit visit = visit(user, appointmentId, true);
        if (!visit.shopId().equals(input.shopId())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "WRONG_SHOP", "Cửa hàng không khớp với lịch hẹn.");
        }
        requireCompleted(visit);
        return db.sql("""
                INSERT INTO reviews (appointment_id,user_id,shop_id,rating,comment)
                VALUES (:visit,:user,:shop,:rating,:comment)
                ON CONFLICT (appointment_id) DO NOTHING RETURNING
                """ + REVIEW).param("visit", appointmentId).param("user", user).param("shop", visit.shopId())
                .param("rating", input.rating().intValueExact()).param("comment", input.comment().strip())
                .query(Review.class).optional()
                .orElseThrow(() -> conflict("Lịch hẹn này đã được đánh giá."));
    }

    @PatchMapping("/me/appointments/{appointmentId}/review")
    public Review update(HttpServletRequest request, @PathVariable UUID appointmentId, @Valid @RequestBody ReviewInput input) {
        UUID user = viewer.required(request);
        requireCompleted(visit(user, appointmentId, true));
        return db.sql("""
                UPDATE reviews SET rating=:rating, comment=:comment, updated_at=clock_timestamp()
                WHERE appointment_id=:visit AND user_id=:user RETURNING
                """ + REVIEW).param("visit", appointmentId).param("user", user)
                .param("rating", input.rating().intValueExact()).param("comment", input.comment().strip())
                .query(Review.class).optional().orElseThrow(CustomerReviewController::missingReview);
    }

    @GetMapping("/owner/shops/{shopId}/reviews")
    public ReviewPage ownerReviews(HttpServletRequest request, @PathVariable UUID shopId,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size,
            @RequestParam(defaultValue="0") int rating, @RequestParam(defaultValue="ALL") ReplyFilter reply,
            @RequestParam(defaultValue="NEWEST") ReviewOrder order, @RequestParam(defaultValue="") String search) {
        catalog.owned(request, shopId, false);
        validatePage(page, size);
        if (rating < 0 || rating > 5 || search.length() > 120) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Số sao hoặc từ khóa tìm kiếm không hợp lệ.");
        }
        var summary = ownerQuery("""
                SELECT round(avg(r.rating),1) AS average_rating, count(*) AS review_count,
                    count(r.reply) AS replied_count, count(*) FILTER (WHERE
                        date_trunc('month',r.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh') =
                        date_trunc('month',now() AT TIME ZONE 'Asia/Ho_Chi_Minh')) AS recent_count,
                    count(*) FILTER (WHERE r.rating=5) AS five_stars, count(*) FILTER (WHERE r.rating=4) AS four_stars,
                    count(*) FILTER (WHERE r.rating=3) AS three_stars, count(*) FILTER (WHERE r.rating=2) AS two_stars,
                    count(*) FILTER (WHERE r.rating=1) AS one_star,
                    count(*) FILTER (WHERE
                """ + OWNER_FILTERS + """
                ) AS matched_count
                FROM verified_shop_reviews r JOIN users u ON u.id=r.user_id WHERE r.shop_id=:shop
                """, shopId, rating, reply, search).query(Summary.class).single();
        String direction = order == ReviewOrder.OLDEST ? "ASC" : "DESC";
        var reviews = ownerQuery("""
                SELECT r.id,u.full_name AS reviewer_name,r.rating,r.comment,r.created_at,r.updated_at,
                    r.reply AS reply_content,r.replied_at AS reply_created_at,r.reply_updated_at,p.name AS pet_name,
                    coalesce((SELECT string_agg(i.name,' · ' ORDER BY i.position) FROM appointment_services i
                        WHERE i.appointment_id=a.id),v.name) AS service_name
                FROM verified_shop_reviews r JOIN users u ON u.id=r.user_id
                JOIN appointments a ON a.id=r.appointment_id JOIN pets p ON p.id=a.pet_id JOIN services v ON v.id=a.service_id
                WHERE r.shop_id=:shop AND
                """ + OWNER_FILTERS + " ORDER BY r.created_at " + direction + ",r.id LIMIT :limit OFFSET :offset",
                shopId, rating, reply, search).param("limit", size).param("offset", (long) page * size)
                .query(OwnerDisplayReview.class).list();
        return new ReviewPage(summary.averageRating(), summary.reviewCount(), summary.repliedCount(), summary.recentCount(),
                summary.matchedCount(), List.of(summary.fiveStars(), summary.fourStars(), summary.threeStars(), summary.twoStars(), summary.oneStar()),
                reviews, page, ((long) page + 1) * size < summary.matchedCount());
    }

    private JdbcClient.StatementSpec ownerQuery(String sql, UUID shopId, int rating, ReplyFilter reply, String search) {
        return db.sql(sql).param("shop", shopId).param("rating", rating).param("reply", reply.name()).param("search", search.strip());
    }

    @PostMapping("/owner/shops/{shopId}/reviews/{reviewId}/reply")
    @ResponseStatus(HttpStatus.CREATED)
    public Reply reply(HttpServletRequest request, @PathVariable UUID shopId, @PathVariable UUID reviewId,
            @Valid @RequestBody ReplyInput input) {
        requireShopReview(request, shopId, reviewId);
        return db.sql("""
                UPDATE reviews SET reply=:content, replied_at=statement_timestamp(), reply_updated_at=statement_timestamp()
                WHERE id=:id AND shop_id=:shop AND reply IS NULL RETURNING
                """ + REPLY).param("id", reviewId).param("shop", shopId).param("content", input.content().strip())
                .query(Reply.class).optional().orElseThrow(() -> conflict("Đánh giá đã có phản hồi."));
    }

    @PatchMapping("/owner/shops/{shopId}/reviews/{reviewId}/reply")
    public Reply editReply(HttpServletRequest request, @PathVariable UUID shopId, @PathVariable UUID reviewId,
            @Valid @RequestBody ReplyInput input) {
        requireShopReview(request, shopId, reviewId);
        return db.sql("""
                UPDATE reviews SET reply=:content, reply_updated_at=clock_timestamp()
                WHERE id=:id AND shop_id=:shop AND reply IS NOT NULL RETURNING
                """ + REPLY).param("id", reviewId).param("shop", shopId).param("content", input.content().strip())
                .query(Reply.class).optional().orElseThrow(() ->
                        new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Đánh giá chưa có phản hồi."));
    }

    static List<DisplayReview> page(JdbcClient db, UUID shopId, int page, int size) {
        return db.sql("""
                SELECT r.id,u.full_name AS reviewer_name,r.rating,r.comment,r.created_at,r.updated_at,
                    r.reply AS reply_content,r.replied_at AS reply_created_at,r.reply_updated_at
                FROM verified_shop_reviews r JOIN users u ON u.id=r.user_id
                WHERE r.shop_id=:shop ORDER BY r.created_at DESC,r.id LIMIT :limit OFFSET :offset
                """).param("shop", shopId).param("limit", size + 1).param("offset", (long) page * size)
                .query(DisplayReview.class).list();
    }

    static void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "page phải từ 0, size từ 1 đến 100.");
        }
    }

    private Visit visit(UUID user, UUID appointmentId, boolean lock) {
        return db.sql("""
                SELECT s.shop_id,a.status FROM appointments a JOIN services s ON s.id=a.service_id
                WHERE a.id=:id AND a.user_id=:user
                """ + (lock ? " FOR UPDATE OF a" : "")).param("id", appointmentId).param("user", user)
                .query(Visit.class).optional().orElseThrow(() ->
                        new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy lịch hẹn của bạn."));
    }

    private void requireShopReview(HttpServletRequest request, UUID shopId, UUID reviewId) {
        catalog.owned(request, shopId, false);
        db.sql("SELECT id FROM verified_shop_reviews WHERE id=:id AND shop_id=:shop")
                .param("id", reviewId).param("shop", shopId).query(UUID.class).optional()
                .orElseThrow(CustomerReviewController::missingReview);
    }

    private static void requireCompleted(Visit visit) {
        if (!List.of("COMPLETED", "RETURNED").contains(visit.status())) {
            throw conflict("Chỉ được đánh giá sau khi lịch hẹn hoàn tất.");
        }
    }

    private static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, "CONFLICT", message);
    }

    private static ApiException missingReview() {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy đánh giá.");
    }
}
