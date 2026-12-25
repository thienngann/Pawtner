package pawtner.shop;

import static pawtner.shop.ShopReviewData.*;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.common.Role;
import pawtner.notification.NotificationService;
import tools.jackson.databind.ObjectMapper;

@Service
class OwnedShopService {
    private static final ZoneId SHOP_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final java.util.regex.Pattern USERNAME_PATTERN = java.util.regex.Pattern.compile("^[a-z0-9._]{3,30}$");
    private static final Set<String> RESERVED_USERNAMES = Set.of("me", "settings", "friends", "saved-places", "pets", "admin", "shops");
    private static final String SHOP = """
            SELECT s.id, s.owner_id, s.username, s.name, s.category, s.address, s.phone, s.description,
                   s.contact_email AS email, s.latitude AS lat, s.longitude AS lng, s.image_url, s.opening_hours,
                   s.approved_at
            FROM shops s
            """;
    private static final String CHANGES = """
            SELECT r.id, r.shop_id, r.submitted_by, u.email, r.previous::text AS previous,
                   r.proposed::text AS proposed, r.status, r.submitted_at, r.reviewed_at, r.review_note
              FROM shop_update_requests r JOIN users u ON u.id=r.submitted_by
            """;

    private final JdbcClient jdbc;
    private final ObjectMapper json;
    private final ShopApplications applications;
    private final ShopMedia media;
    private final NotificationService notifications;

    OwnedShopService(JdbcClient jdbc, ObjectMapper json, ShopApplications applications, ShopMedia media,
            NotificationService notifications) {
        this.jdbc = jdbc;
        this.json = json;
        this.applications = applications;
        this.media = media;
        this.notifications = notifications;
    }

    @Transactional(readOnly = true)
    public List<Profile> mine(UUID user) {
        applications.requireRole(user, Role.SHOP_OWNER, false);
        return jdbc.sql(SHOP + " WHERE s.owner_id=:user ORDER BY s.approved_at DESC NULLS LAST, s.id")
                .param("user", user).query(Shop.class).list().stream().map(this::profile).toList();
    }

    @Transactional
    public Profile save(UUID user, UUID id, Edit edit, ShopMedia.Upload license, List<ShopMedia.Upload> photos) {
        applications.requireRole(user, Role.SHOP_OWNER, false);
        Shop shop = lockShop(id);
        if (!shop.ownerId().equals(user)) throw missing();
        if (edit.direct() != null) applyDirect(id, edit.direct());
        if (Boolean.TRUE.equals(edit.replacePhotos())) {
            if (edit.photoIds() != null && !media.shop(id).stream().map(ShopMedia.Reference::id).toList().equals(edit.photoIds())) {
                throw conflict();
            }
            replacePhotos(id, photos);
        }
        else if (!photos.isEmpty()) throw invalid();
        if (edit.important() != null || license != null) submitChange(shop, edit, license);
        return profile(findShop(id, false));
    }

    @Transactional(readOnly = true)
    public List<Change> adminList(UUID admin) {
        applications.requireRole(admin, Role.ADMIN, false);
        return jdbc.sql(CHANGES + " WHERE r.status<>'SUPERSEDED' ORDER BY r.submitted_at DESC, r.id")
                .query(ChangeRow.class).list().stream().map(this::change).toList();
    }

    @Transactional
    public Change decide(UUID admin, UUID id, Decision decision) {
        applications.requireRole(admin, Role.ADMIN, false);
        decision.check();
        ChangeRow row = findChange(id);
        lockShop(row.shopId());
        row = findChange(id);
        if (!row.status().equals("PENDING")) throw conflict();
        if (decision.status() == Status.APPROVED) {
            Important before = json.readValue(row.previous(), Important.class);
            Important after = json.readValue(row.proposed(), Important.class);
            jdbc.sql("""
                    UPDATE shops SET name=CASE WHEN :name_changed THEN :name ELSE name END,
                        category=CASE WHEN :category_changed THEN :category ELSE category END,
                        address=CASE WHEN :address_changed THEN :address ELSE address END,
                        latitude=CASE WHEN :pin_changed THEN :lat ELSE latitude END,
                        longitude=CASE WHEN :pin_changed THEN :lng ELSE longitude END
                    WHERE id=:id
                    """).param("id", row.shopId())
                    .param("name_changed", !java.util.Objects.equals(before.name(), after.name())).param("name", after.name())
                    .param("category_changed", !java.util.Objects.equals(before.category(), after.category())).param("category", after.category())
                    .param("address_changed", !java.util.Objects.equals(before.address(), after.address())).param("address", after.address())
                    .param("pin_changed", !java.util.Objects.equals(before.lat(), after.lat()) || !java.util.Objects.equals(before.lng(), after.lng()))
                    .param("lat", after.lat()).param("lng", after.lng()).update();
        }
        jdbc.sql("""
                UPDATE shop_update_requests SET status=:status, reviewed_by=:admin, reviewed_at=now(), review_note=:note
                WHERE id=:id
                """).param("id", id).param("status", decision.status().name()).param("admin", admin)
                .param("note", decision.note()).update();
        boolean approved = decision.status() == Status.APPROVED;
        notifications.sendShopReview(row.submittedBy(), approved ? "Thay đổi cửa hàng đã được duyệt" : "Thay đổi cửa hàng bị từ chối",
                approved ? "Thông tin cửa hàng đã được cập nhật." : decision.note(), "/shop/profile/information/edit");
        notifications.shopReviewQueueChanged();
        return change(findChange(id));
    }

    private void submitChange(Shop shop, Edit edit, ShopMedia.Upload license) {
        Important before = new Important(shop.name(), shop.category(), shop.address(), shop.lat(), shop.lng());
        Important proposed = edit.important() == null ? before : edit.important();
        if (edit.important() != null) proposed.check();
        UUID pending = jdbc.sql("SELECT id FROM shop_update_requests WHERE shop_id=:id AND status='PENDING'")
                .param("id", shop.id()).query(UUID.class).optional().orElse(null);
        if (!java.util.Objects.equals(pending, edit.pendingId())) throw conflict();
        boolean carriesLicense = pending != null && !media.change(pending).isEmpty();
        if (pending != null) {
            jdbc.sql("UPDATE shop_update_requests SET status='SUPERSEDED', reviewed_at=now() WHERE id=:id")
                    .param("id", pending).update();
        }
        if (before.equals(proposed) && license == null && !carriesLicense) {
            if (pending != null) notifications.shopReviewQueueChanged();
            return;
        }
        UUID request = jdbc.sql("""
                INSERT INTO shop_update_requests(shop_id, submitted_by, previous, proposed)
                VALUES (:id, :user, CAST(:before AS jsonb), CAST(:proposed AS jsonb)) RETURNING id
                """).param("id", shop.id()).param("user", shop.ownerId()).param("before", json.writeValueAsString(before))
                .param("proposed", json.writeValueAsString(proposed)).query(UUID.class).single();
        if (license != null) media.save(null, request, null, true, license, 0);
        else if (carriesLicense) {
            jdbc.sql("""
                    INSERT INTO shop_media(update_request_id, kind, filename, content_type, content)
                    SELECT :request, kind, filename, content_type, content FROM shop_media WHERE update_request_id=:pending
                    """).param("request", request).param("pending", pending).update();
        }
        notifications.shopReviewQueueChanged();
    }

    private void applyDirect(UUID id, Direct direct) {
        if (direct.hours() != null && direct.weeklyHours() != null) throw invalid();
        if (direct.hours() != null) direct.hours().check();
        if (direct.weeklyHours() != null) direct.weeklyHours().forEach(Hours::check);
        String hoursDisplay = direct.hours() != null ? direct.hours().opensAt() + " – " + direct.hours().closesAt()
                : direct.weeklyHours() != null ? "Giờ hoạt động theo ngày" : null;
        String normalizedUsername = null;
        if (direct.username() != null) {
            normalizedUsername = direct.username().strip().toLowerCase(Locale.ROOT);
            if (!USERNAME_PATTERN.matcher(normalizedUsername).matches()) {
                throw error(HttpStatus.BAD_REQUEST, "INVALID_SHOP_USERNAME",
                        "User ID cửa hàng chỉ gồm chữ thường a-z, số 0-9, dấu chấm hoặc gạch dưới (3–30 ký tự).");
            }
            if (RESERVED_USERNAMES.contains(normalizedUsername)) {
                throw error(HttpStatus.BAD_REQUEST, "INVALID_SHOP_USERNAME", "User ID cửa hàng này không được phép sử dụng.");
            }
        }
        try {
            jdbc.sql("""
                    UPDATE shops SET username=coalesce(:username, username),
                        phone=coalesce(:phone, phone), description=coalesce(:description, description),
                        contact_email=coalesce(:email, contact_email),
                        opening_hours=coalesce(:hours, opening_hours)
                    WHERE id=:id
                    """).param("id", id).param("username", normalizedUsername)
                    .param("phone", direct.phone() == null ? null : direct.phone().strip()).param("description", direct.description())
                    .param("email", direct.email()).param("hours", hoursDisplay).update();
        } catch (DataIntegrityViolationException ex) {
            throw error(HttpStatus.CONFLICT, "SHOP_USERNAME_ALREADY_EXISTS", "User ID cửa hàng này đã được sử dụng.");
        }
        if (direct.hours() != null) applications.setHours(id, direct.hours().opensAt(), direct.hours().closesAt());
        if (direct.weeklyHours() != null) {
            jdbc.sql("DELETE FROM shop_weekly_hours WHERE shop_id=:id").param("id", id).update();
            for (int day = 0; day < direct.weeklyHours().size(); day++) {
                Hours hours = direct.weeklyHours().get(day);
                jdbc.sql("INSERT INTO shop_weekly_hours(shop_id, iso_day, opens, closes) VALUES (:id, :day, :opens, :closes)")
                        .param("id", id).param("day", day + 1).param("opens", hours.opensAt()).param("closes", hours.closesAt()).update();
            }
        }
    }

    private void replacePhotos(UUID id, List<ShopMedia.Upload> photos) {
        jdbc.sql("DELETE FROM shop_media WHERE shop_id=:id AND kind='PHOTO'").param("id", id).update();
        String cover = null;
        for (int i = 0; i < photos.size(); i++) {
            var photo = media.save(null, id, false, photos.get(i), i);
            if (i == 0) cover = photo.url();
        }
        jdbc.sql("UPDATE shops SET image_url=:cover, photos_replaced=true WHERE id=:id")
                .param("cover", cover).param("id", id).update();
    }

    @Transactional
    public Closure addClosure(UUID user, UUID shopId, ClosureRequest request) {
        applications.requireRole(user, Role.SHOP_OWNER, false);
        Shop shop = lockShop(shopId);
        if (!shop.ownerId().equals(user)) throw missing();
        String mode = request.mode();
        String reason = request.reason() == null || request.reason().isBlank() ? null : request.reason().strip();
        LocalDate startDate = null;
        LocalDate endDate = null;
        OffsetDateTime startAt;
        OffsetDateTime endAt;
        if ("days".equals(mode)) {
            if (request.startDate() == null) throw invalid();
            startDate = request.startDate();
            endDate = request.endDate() != null ? request.endDate() : startDate;
            LocalDate today = LocalDate.now(SHOP_ZONE);
            if (startDate.isBefore(today) || endDate.isBefore(startDate)) throw invalid();
            startAt = startDate.atStartOfDay(SHOP_ZONE).toOffsetDateTime();
            endAt = endDate.plusDays(1).atStartOfDay(SHOP_ZONE).toOffsetDateTime();
        } else {
            OffsetDateTime now = OffsetDateTime.now(SHOP_ZONE);
            if (request.endAt() == null || !request.endAt().isAfter(now)) throw invalid();
            startAt = now;
            endAt = request.endAt().atZoneSameInstant(SHOP_ZONE).toOffsetDateTime();
        }
        return jdbc.sql("""
                INSERT INTO shop_closures (shop_id, mode, start_date, end_date, start_at, end_at, reason)
                VALUES (:shopId, :mode, :startDate, :endDate, :startAt, :endAt, :reason)
                RETURNING id, mode, start_date, end_date, start_at, end_at, reason
                """)
                .param("shopId", shopId).param("mode", mode)
                .param("startDate", startDate).param("endDate", endDate)
                .param("startAt", startAt).param("endAt", endAt)
                .param("reason", reason)
                .query(Closure.class).single();
    }

    @Transactional
    public void deleteClosure(UUID user, UUID shopId, UUID closureId) {
        applications.requireRole(user, Role.SHOP_OWNER, false);
        Shop shop = lockShop(shopId);
        if (!shop.ownerId().equals(user)) throw missing();
        int deleted = jdbc.sql("DELETE FROM shop_closures WHERE id = :id AND shop_id = :shopId")
                .param("id", closureId).param("shopId", shopId).update();
        if (deleted == 0) throw missing();
    }

    private Shop lockShop(UUID id) { return findShop(id, true); }

    private Shop findShop(UUID id, boolean lock) {
        return jdbc.sql(SHOP + " WHERE s.id=:id" + (lock ? " FOR UPDATE" : ""))
                .param("id", id).query(Shop.class).optional().orElseThrow(ShopReviewData::missing);
    }

    private ChangeRow findChange(UUID id) {
        return jdbc.sql(CHANGES + " WHERE r.id=:id").param("id", id)
                .query(ChangeRow.class).optional().orElseThrow(ShopReviewData::missing);
    }

    private Profile profile(Shop shop) {
        var schedule = weeklyHours(jdbc, shop.id());
        var hours = schedule.stream().findFirst().map(day -> new Hours(day.opensAt(), day.closesAt())).orElse(null);
        var history = jdbc.sql(CHANGES + " WHERE r.shop_id=:id ORDER BY r.submitted_at DESC, r.id")
                .param("id", shop.id()).query(ChangeRow.class).list().stream().map(this::change).toList();
        var license = history.stream().filter(item -> item.status().equals("APPROVED") && item.license() != null)
                .map(Change::license).findFirst().orElseGet(() -> jdbc.sql("SELECT id FROM shop_applications WHERE shop_id=:id")
                        .param("id", shop.id()).query(UUID.class).optional()
                        .flatMap(id -> media.application(id, true).stream().findFirst()).orElse(null));
        return new Profile(shop, hours, schedule, media.shop(shop.id()), license, history, publicClosures(jdbc, shop.id()));
    }

    static List<Closure> publicClosures(JdbcClient jdbc, UUID shop) {
        return jdbc.sql("""
                SELECT id, mode, start_date, end_date, start_at, end_at, reason
                FROM shop_closures
                WHERE shop_id = :id AND end_at > now()
                ORDER BY start_at, id
                """).param("id", shop).query(Closure.class).list();
    }

    static List<DayHours> weeklyHours(JdbcClient jdbc, UUID shop) {
        return jdbc.sql("""
                SELECT iso_day, opens AS opens_at, closes AS closes_at FROM shop_weekly_hours
                WHERE shop_id=:id ORDER BY iso_day, opens
                """).param("id", shop).query(DayHours.class).list();
    }

    private Change change(ChangeRow row) {
        return new Change(row.id(), row.shopId(), row.email(), json.readValue(row.previous(), Important.class),
                json.readValue(row.proposed(), Important.class), row.status(), row.submittedAt(), row.reviewedAt(),
                row.reviewNote(), media.change(row.id()).stream().findFirst().orElse(null));
    }

    private static RuntimeException invalid() {
        return error(HttpStatus.BAD_REQUEST, "INVALID_SHOP_EDIT", "Thông tin cập nhật cửa hàng không hợp lệ.");
    }

    record Important(@NotBlank @Size(max = 150) String name, @NotBlank @Size(max = 80) String category,
            @NotBlank @Size(max = 350) String address, @NotNull Double lat, @NotNull Double lng) {
        Important {
            if (name != null) name = name.strip();
            if (category != null) category = category.strip();
            if (address != null) address = address.strip();
        }
        void check() { if (!VietmapController.validCoordinates(lat, lng)) throw invalid(); }
    }
    record Hours(@NotNull LocalTime opensAt, @NotNull LocalTime closesAt) {
        void check() { if (opensAt.equals(closesAt)) throw invalid(); }
    }
    record DayHours(int isoDay, LocalTime opensAt, LocalTime closesAt) {}
    record Closure(UUID id, String mode, LocalDate startDate, LocalDate endDate, OffsetDateTime startAt,
            OffsetDateTime endAt, String reason) {}
    record ClosureRequest(@NotBlank @Pattern(regexp = "days|from-now") String mode, LocalDate startDate,
            LocalDate endDate, OffsetDateTime endAt, @Size(max = 500) String reason) {}
    record Direct(String username, @Pattern(regexp = "[+0-9(). -]{7,25}") String phone, @Size(max = 3000) String description,
            @Email @Size(max = 254) String email, @Valid Hours hours, @Size(min = 7, max = 7) List<@NotNull @Valid Hours> weeklyHours) {}
    record Edit(@Valid Direct direct, @Valid Important important, UUID pendingId, Boolean replacePhotos, @Size(max = 8) List<UUID> photoIds) {}
    record Shop(UUID id, UUID ownerId, String username, String name, String category, String address, String phone,
            String description, String email, Double lat, Double lng, String imageUrl, String openingHours, OffsetDateTime approvedAt) {}
    record Profile(Shop shop, Hours hours, List<DayHours> weeklyHours, List<ShopMedia.Reference> photos,
            ShopMedia.Reference license, List<Change> history, List<Closure> closures) {}
    private record ChangeRow(UUID id, UUID shopId, UUID submittedBy, String email, String previous, String proposed,
            String status, OffsetDateTime submittedAt, OffsetDateTime reviewedAt, String reviewNote) {}
    record Change(UUID id, UUID shopId, String email, Important previous, Important proposed, String status,
            OffsetDateTime submittedAt, OffsetDateTime reviewedAt, String reviewNote, ShopMedia.Reference license) {}
}
