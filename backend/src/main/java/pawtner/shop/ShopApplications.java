package pawtner.shop;

import static pawtner.shop.ShopReviewData.*;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.common.Role;
import pawtner.notification.NotificationService;
import tools.jackson.databind.ObjectMapper;

@Service
class ShopApplications {
    private static final String SELECT = """
            SELECT a.id, a.applicant_id, u.email, a.details::text AS details, a.status,
                   a.shop_id, a.submitted_at, a.reviewed_at, a.review_note
            FROM shop_applications a JOIN users u ON u.id=a.applicant_id
            """;
    private final JdbcClient jdbc;
    private final ObjectMapper json;
    private final ShopMedia media;
    private final NotificationService notifications;

    ShopApplications(JdbcClient jdbc, ObjectMapper json, ShopMedia media, NotificationService notifications) {
        this.jdbc = jdbc;
        this.json = json;
        this.media = media;
        this.notifications = notifications;
    }

    @Transactional
    public Application submit(UUID user, Details details, ShopMedia.Upload license, List<ShopMedia.Upload> photos) {
        requireRole(user, Role.USER, true);
        details.check();
        if (jdbc.sql("SELECT EXISTS(SELECT 1 FROM shops WHERE owner_id=:user)")
                .param("user", user).query(Boolean.class).single()) throw conflict();
        UUID id = jdbc.sql("""
                INSERT INTO shop_applications(applicant_id, details) VALUES (:user, CAST(:details AS jsonb))
                ON CONFLICT DO NOTHING RETURNING id
                """).param("user", user).param("details", json.writeValueAsString(details))
                .query(UUID.class).optional().orElseThrow(ShopReviewData::conflict);
        media.save(id, null, true, license, 0);
        for (int i = 0; i < photos.size(); i++) media.save(id, null, false, photos.get(i), i);
        notifications.shopReviewQueueChanged();
        return toApplication(find(id, false));
    }

    @Transactional
    public Application updatePending(UUID user, Details details, ShopMedia.Upload license, List<ShopMedia.Upload> photos) {
        requireRole(user, Role.USER, true);
        details.check();
        UUID id = jdbc.sql("""
                UPDATE shop_applications
                SET details = CAST(:details AS jsonb), submitted_at = clock_timestamp()
                WHERE applicant_id = :user AND status = 'PENDING'
                RETURNING id
                """).param("user", user).param("details", json.writeValueAsString(details))
                .query(UUID.class).optional().orElseThrow(ShopReviewData::conflict);
        if (license != null) {
            jdbc.sql("DELETE FROM shop_media WHERE application_id = :id AND kind = 'LICENSE'").param("id", id).update();
            media.save(id, null, true, license, 0);
        }
        if (photos != null && !photos.isEmpty()) {
            jdbc.sql("DELETE FROM shop_media WHERE application_id = :id AND kind = 'PHOTO'").param("id", id).update();
            for (int i = 0; i < photos.size(); i++) media.save(id, null, false, photos.get(i), i);
        }
        notifications.shopReviewQueueChanged();
        return toApplication(find(id, false));
    }

    List<Application> history(UUID user) {
        return jdbc.sql(SELECT + " WHERE a.applicant_id=:user ORDER BY a.submitted_at DESC, a.id")
                .param("user", user).query(Row.class).list().stream().map(this::toApplication).toList();
    }

    List<Application> adminList(UUID admin) {
        requireRole(admin, Role.ADMIN, false);
        return jdbc.sql(SELECT + " ORDER BY a.submitted_at DESC, a.id").query(Row.class).list()
                .stream().map(this::toApplication).toList();
    }

    @Transactional
    public Application decide(UUID admin, UUID id, Decision decision) {
        requireRole(admin, Role.ADMIN, false);
        decision.check();
        Row row = find(id, true);
        if (row.status() != Status.PENDING) throw conflict();
        UUID shop = null;
        if (decision.status() == Status.APPROVED) {
            requireRole(row.applicantId(), Role.USER, true);
            shop = publish(row, json.readValue(row.details(), Details.class));
            jdbc.sql("UPDATE users SET role='SHOP_OWNER' WHERE id=:user")
                    .param("user", row.applicantId()).update();
        }
        jdbc.sql("""
                UPDATE shop_applications SET status=:status, shop_id=:shop, reviewed_by=:admin,
                    reviewed_at=now(), review_note=:note WHERE id=:id
                """).param("id", id).param("shop", shop).param("status", decision.status().name())
                .param("admin", admin).param("note", decision.note()).update();
        String title = shop == null ? "Hồ sơ cửa hàng bị từ chối" : "Hồ sơ cửa hàng đã được duyệt";
        notifications.sendShopReview(row.applicantId(), title,
                shop == null ? decision.note() : "Bạn có thể chuyển sang tài khoản cửa hàng.",
                "/shop/register");
        notifications.shopReviewQueueChanged();
        return toApplication(find(id, false));
    }

    private UUID publish(Row row, Details details) {
        String photo = media.application(row.id(), false).stream().findFirst().map(ShopMedia.Reference::url).orElse(null);
        UUID id = jdbc.sql("""
                INSERT INTO shops(owner_id, name, category, phone, address, description, contact_email, latitude,
                    longitude, opening_hours, image_url, approved_at, activated_at)
                VALUES (:user, :name, :category, :phone, :address, :description, :email, :lat, :lng,
                    :hours, :photo, now(), now()) RETURNING id
                """).param("user", row.applicantId()).param("name", details.name()).param("category", details.category())
                .param("phone", details.phone()).param("address", details.address()).param("description", details.description())
                .param("email", details.email()).param("lat", details.lat()).param("lng", details.lng())
                .param("hours", details.opensAt() + " – " + details.closesAt()).param("photo", photo).query(UUID.class).single();
        setHours(id, details.opensAt(), details.closesAt());
        return id;
    }

    void setHours(UUID id, java.time.LocalTime opens, java.time.LocalTime closes) {
        jdbc.sql("DELETE FROM shop_weekly_hours WHERE shop_id=:id").param("id", id).update();
        jdbc.sql("""
                INSERT INTO shop_weekly_hours(shop_id, iso_day, opens, closes)
                SELECT :id, day, :opens, :closes FROM generate_series(1, 7) day
                """).param("id", id).param("opens", opens).param("closes", closes).update();
    }

    void requireRole(UUID user, Role role, boolean lock) {
        var actual = jdbc.sql("SELECT role FROM users WHERE id=:user" + (lock ? " FOR UPDATE" : ""))
                .param("user", user).query(String.class).optional();
        if (actual.isEmpty() || !actual.get().equals(role.name())) throw forbidden();
    }

    private Row find(UUID id, boolean lock) {
        return jdbc.sql(SELECT + " WHERE a.id=:id" + (lock ? " FOR UPDATE OF a" : ""))
                .param("id", id).query(Row.class).optional().orElseThrow(ShopReviewData::missing);
    }

    private Application toApplication(Row row) {
        return new Application(row.id(), row.email(), json.readValue(row.details(), Details.class), row.status(),
                row.shopId(), row.submittedAt(), row.reviewedAt(), row.reviewNote(),
                media.application(row.id(), true).getFirst(), media.application(row.id(), false));
    }

    private record Row(UUID id, UUID applicantId, String email, String details, Status status, UUID shopId,
            OffsetDateTime submittedAt, OffsetDateTime reviewedAt, String reviewNote) {}
    record Application(UUID id, String email, Details details, Status status, UUID shopId, OffsetDateTime submittedAt,
            OffsetDateTime reviewedAt, String reviewNote, ShopMedia.Reference license, List<ShopMedia.Reference> photos) {}
}
