package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;
import pawtner.moderation.ModerationVisibility;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api")
@Transactional
public class ShopAppointmentController {
    private static final ZoneId SHOP_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final Pattern OPENING_HOURS = Pattern.compile("^(\\d{1,2}:\\d{2})\\s*[-–]\\s*(\\d{1,2}:\\d{2})$");
    private static final DateTimeFormatter HOUR_MINUTE = DateTimeFormatter.ofPattern("H:mm");
    private static final String ACTIVE = "('PENDING','CONFIRMED','RECEIVED','IN_PROGRESS')";
    private static final String JOINS = """
            FROM appointments a JOIN services v ON v.id=a.service_id JOIN shops s ON s.id=v.shop_id
            JOIN pets p ON p.id=a.pet_id JOIN users u ON u.id=a.user_id
            """;
    private static final String APPOINTMENT = """
            SELECT jsonb_build_object('id',a.id,'shopId',s.id,'shop',s.name,'address',s.address,'photo',s.image_url,
                'petId',p.id,'pet',p.name,
                'petAvatarUrl',coalesce(nullif(btrim(p.photo_url),''),nullif(btrim(p.profile->>'avatarUrl'),'')),
                'scheduledAt',a.scheduled_at,'status',a.status,'notes',a.booking_notes,
                'customerId',a.user_id,'customer',coalesce(a.contact_name,u.full_name),'phone',a.contact_phone,
                'totalPrice',CASE WHEN lines.items IS NULL THEN v.price WHEN lines.known=lines.count THEN lines.total END,
                'priceKnown',CASE WHEN lines.items IS NULL THEN v.price IS NOT NULL ELSE lines.known=lines.count END,
                'result',NULL,'proposedAt',a.proposed_at,'rescheduleStatus',a.reschedule_status,
                'requestedAt',a.requested_at,'customerRescheduleReason',a.customer_reschedule_reason,
                'customerRescheduleStatus',a.customer_reschedule_status,'cancellation',CASE WHEN a.cancellation_reason IS NOT NULL
                    THEN jsonb_build_object('reason',a.cancellation_reason,'message',a.cancellation_message,'suggestedSlot',a.suggested_slot)
                    END,'rescheduleReason',a.reschedule_reason,'reviewId',r.id,'rating',r.rating,
                'services',coalesce(lines.items,jsonb_build_array(jsonb_build_object(
                    'id',v.id,'name',v.name,'price',v.price,'durationMinutes',v.duration_minutes))))::text
            """ + JOINS + """
            LEFT JOIN reviews r ON r.appointment_id=a.id AND r.user_id=a.user_id
            LEFT JOIN LATERAL (SELECT jsonb_agg(jsonb_build_object('id',i.service_id,'name',i.name,
                'price',i.price,'durationMinutes',i.duration_minutes) ORDER BY i.position) AS items,
                count(i.price) AS known,count(*) AS count,sum(i.price) AS total
                FROM appointment_services i WHERE i.appointment_id=a.id) lines ON true
            """;
    private static final String DURATION = """
            coalesce((SELECT sum(i.duration_minutes) FROM appointment_services i WHERE i.appointment_id=a.id),
                CASE WHEN NOT EXISTS (SELECT FROM appointment_services i WHERE i.appointment_id=a.id)
                    THEN v.duration_minutes END, 60)
            """;

    private final JdbcClient db;
    private final ObjectMapper json;
    private final ShopViewer viewer;
    private final ShopCatalogController catalog;
    private final AppointmentEventService events;

    ShopAppointmentController(
            JdbcClient db,
            ObjectMapper json,
            ShopViewer viewer,
            ShopCatalogController catalog,
            AppointmentEventService events) {
        this.db = db;
        this.json = json;
        this.viewer = viewer;
        this.catalog = catalog;
        this.events = events;
    }

    record Booking(@NotNull UUID shopId, @NotNull UUID petId, @NotEmpty @Size(max=30) List<@NotNull UUID> serviceIds,
            @NotNull OffsetDateTime scheduledAt, @NotBlank @Size(max=200) String customer,
            @NotBlank @Size(max=40) String phone, @Size(max=4000) String notes) {}
    enum Action {
        CONFIRM, RECEIVE, START, COMPLETE_RETURN, MOVE, CANCEL,
        ACCEPT_MOVE, DECLINE_MOVE, REQUEST_MOVE, APPROVE_MOVE, REJECT_MOVE
    }
    record Change(@NotNull Action action, OffsetDateTime scheduledAt, @Size(max=200) String reason,
            @Size(max=4000) String message, @Size(max=200) String suggestedSlot) {}
    record SlotService(UUID id, String name, java.math.BigDecimal price, Integer durationMinutes, boolean active, boolean ignoreOpeningHours) {}
    record ServicePets(UUID id, String name, String pets) {}

    private static String normalizeSpecies(String value) {
        String species = value == null ? "" : value.strip().toLowerCase(Locale.ROOT);
        return switch (species) {
            case "dog" -> "chó";
            case "cat" -> "mèo";
            default -> species;
        };
    }
    record ShopStatus(UUID id, String name, boolean canBook) {}
    record Visit(String status, long minutes, long openingMinutes, OffsetDateTime scheduledAt, String petName, String shopName) {}
    record BusySlot(OffsetDateTime start, OffsetDateTime end) {}

    @GetMapping("/shops/{shopId}/busy-slots")
    public List<BusySlot> busySlots(HttpServletRequest request, @PathVariable UUID shopId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to) {
        viewer.required(request);
        if (to.isBefore(from) || java.time.temporal.ChronoUnit.DAYS.between(from, to) >= 62) {
            throw invalid("Khoảng ngày phải từ 1 đến 62 ngày.");
        }
        boolean exists = db.sql("SELECT EXISTS(SELECT FROM shops WHERE id=:shop)")
                .param("shop", shopId).query(Boolean.class).single();
        if (!exists) throw missing();
        return db.sql("SELECT a.scheduled_at AS start_at, a.scheduled_at + (" + DURATION + """
                ) * interval '1 minute' AS end_at
                FROM appointments a JOIN services v ON v.id=a.service_id
                WHERE v.shop_id=:shop AND a.status IN """ + ACTIVE + """
                  AND a.scheduled_at < :end AND a.scheduled_at + (
                """ + DURATION + """
                ) * interval '1 minute' > :start ORDER BY a.scheduled_at
                """).param("shop", shopId)
                .param("start", from.atStartOfDay(SHOP_ZONE).toOffsetDateTime())
                .param("end", to.plusDays(1).atStartOfDay(SHOP_ZONE).toOffsetDateTime())
                .query((rs, n) -> new BusySlot(
                        rs.getObject("start_at", OffsetDateTime.class).atZoneSameInstant(SHOP_ZONE).toOffsetDateTime(),
                        rs.getObject("end_at", OffsetDateTime.class).atZoneSameInstant(SHOP_ZONE).toOffsetDateTime())).list();
    }

    @GetMapping("/me/appointments")
    public List<JsonNode> mine(HttpServletRequest request) {
        return db.sql(APPOINTMENT + " WHERE a.user_id=:user ORDER BY a.scheduled_at DESC,a.id")
                .param("user", viewer.required(request)).query(String.class).list().stream().map(json::readTree).toList();
    }

    @GetMapping("/owner/shops/{shopId}/appointments")
    public List<JsonNode> shopVisits(HttpServletRequest request, @PathVariable UUID shopId) {
        catalog.owned(request, shopId, false);
        return db.sql(APPOINTMENT + " WHERE s.id=:shop ORDER BY a.scheduled_at DESC,a.id")
                .param("shop", shopId).query(String.class).list().stream().map(json::readTree).toList();
    }

    @GetMapping("/appointments/{appointmentId}")
    @Transactional(readOnly = true)
    public JsonNode detail(HttpServletRequest request, @PathVariable UUID appointmentId) {
        UUID user = viewer.required(request);
        JsonNode record = db.sql(APPOINTMENT + " WHERE a.id=:id AND (a.user_id=:user OR s.owner_id=:user)")
                .param("id", appointmentId).param("user", user).query(String.class).optional()
                .map(json::readTree).orElseThrow(ShopAppointmentController::missing);
        if (!user.toString().equals(record.path("customerId").asString())) {
            catalog.owned(request, UUID.fromString(record.path("shopId").asString()), false);
        }
        return record;
    }

    @GetMapping("/shops/{shopId}/appointment-slots")
    @Transactional(readOnly = true)
    public List<String> availableSlots(HttpServletRequest request, @PathVariable UUID shopId,
            @RequestParam @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate day, @RequestParam List<UUID> serviceIds) {
        viewer.required(request);
        if (serviceIds.isEmpty() || serviceIds.size() > 30 || serviceIds.stream().distinct().count() != serviceIds.size()) {
            throw invalid("Vui lòng chọn dịch vụ hợp lệ.");
        }
        var shop = db.sql("""
                SELECT id,name,(approved_at IS NOT NULL AND activated_at IS NOT NULL AND activated_at<=now()
                    AND deactivated_at IS NULL AND NOT bookings_paused AND %s) AS can_book
                FROM shops s WHERE s.id=:id
                """.formatted(ModerationVisibility.SHOP_NOT_HIDDEN_SQL)).param("id", shopId).query(ShopStatus.class).optional()
                .orElseThrow(ShopAppointmentController::missing);
        if (!shop.canBook()) throw conflict("Cửa hàng hiện không nhận lịch hẹn.");
        var services = db.sql("SELECT id,name,price,duration_minutes,active,ignore_opening_hours FROM services WHERE shop_id=:shop AND id IN (:ids)")
                .param("shop", shopId).param("ids", serviceIds).query(SlotService.class).list();
        if (services.size() != serviceIds.size() || services.stream().anyMatch(s -> !s.active() || s.durationMinutes() == null)) {
            throw conflict("Một hoặc nhiều dịch vụ hiện không nhận lịch hẹn.");
        }
        if (OwnedShopService.weeklyHours(db, shopId).isEmpty()) {
            String opening = db.sql("SELECT opening_hours FROM shops WHERE id=:shop")
                    .param("shop", shopId).query(String.class).optional().orElse("");
            if (!OPENING_HOURS.matcher(opening.strip()).matches()) throw invalid("Cửa hàng chưa cấu hình giờ hoạt động.");
        }
        long minutes = services.stream().mapToLong(SlotService::durationMinutes).sum();
        long openingMinutes = services.stream().filter(s -> !s.ignoreOpeningHours()).mapToLong(SlotService::durationMinutes).sum();
        List<String> slots = new ArrayList<>();
        for (int minute = 0; minute < 1440; minute += 30) {
            LocalTime slot = LocalTime.ofSecondOfDay(minute * 60L);
            try {
                checkSlot(shopId, day.atTime(slot).atZone(SHOP_ZONE).toOffsetDateTime(), minutes, openingMinutes, null);
                slots.add(slot.toString());
            } catch (ApiException ex) {
                if (ex.status() != HttpStatus.BAD_REQUEST && ex.status() != HttpStatus.CONFLICT) throw ex;
            }
        }
        return slots;
    }

    @PostMapping("/me/appointments")
    @ResponseStatus(HttpStatus.CREATED)
    public JsonNode book(HttpServletRequest request, @Valid @RequestBody Booking input) {
        UUID user = viewer.required(request);
        if (input.serviceIds().stream().distinct().count() != input.serviceIds().size()) {
            throw invalid("Mỗi dịch vụ chỉ được chọn một lần.");
        }
        String phone = input.phone().replaceAll("[ .()\\-]", "");
        if (!phone.matches("(?:\\+?84|0)\\d{9}")) throw invalid("Số điện thoại không hợp lệ.");
        var shop = db.sql("""
                SELECT id,name,(approved_at IS NOT NULL AND activated_at IS NOT NULL AND activated_at<=now()
                    AND deactivated_at IS NULL AND NOT bookings_paused AND %s) AS can_book
                FROM shops s WHERE s.id=:id FOR UPDATE
                """.formatted(ModerationVisibility.SHOP_NOT_HIDDEN_SQL)).param("id", input.shopId()).query(ShopStatus.class).optional()
                .orElseThrow(ShopAppointmentController::missing);
        boolean ownShop = db.sql("SELECT owner_id=:user FROM shops WHERE id=:shop")
                .param("user", user).param("shop", shop.id()).query(Boolean.class).single();
        if (ownShop) throw invalid("Bạn không thể đặt lịch tại cửa hàng của chính mình.");
        if (!shop.canBook()) throw conflict("Cửa hàng hiện không nhận lịch hẹn.");
        String petName = db.sql("SELECT name FROM pets WHERE id=:pet AND user_id=:user AND archived_at IS NULL FOR UPDATE")
                .param("pet", input.petId()).param("user", user).query(String.class).optional()
                .orElseThrow(() -> invalid("Vui lòng chọn thú cưng trong hồ sơ của bạn."));
        var services = db.sql("""
                SELECT id,name,price,duration_minutes,active,ignore_opening_hours FROM services
                WHERE shop_id=:shop AND id IN (:ids) ORDER BY id FOR UPDATE
                """).param("shop", shop.id()).param("ids", input.serviceIds()).query(SlotService.class).list();
        if (services.size() != input.serviceIds().size() || services.stream().anyMatch(item -> !item.active())) {
            throw conflict("Một hoặc nhiều dịch vụ hiện không nhận lịch hẹn.");
        }
        if (services.stream().anyMatch(item -> item.durationMinutes() == null)) {
            throw conflict("Một hoặc nhiều dịch vụ chưa có thời lượng. Vui lòng liên hệ cửa hàng.");
        }
        String petSpecies = db.sql("SELECT coalesce(nullif(species,''), profile->>'species', '') FROM pets WHERE id=:pet")
                .param("pet", input.petId()).query(String.class).single();
        String normalizedPetSpecies = normalizeSpecies(petSpecies);
        if (!normalizedPetSpecies.isEmpty()) {
            var servicePets = db.sql("SELECT id,name,array_to_string(species,'|') AS pets FROM services WHERE shop_id=:shop AND id IN (:ids)")
                    .param("shop", shop.id()).param("ids", input.serviceIds()).query(ServicePets.class).list();
            for (ServicePets service : servicePets) {
                if (service.pets() == null || service.pets().isBlank()) continue;
                boolean supported = Arrays.stream(service.pets().split("\\|"))
                        .anyMatch(pet -> normalizeSpecies(pet).equals(normalizedPetSpecies));
                if (!supported) {
                    throw invalid("Dịch vụ \"" + service.name() + "\" không áp dụng cho thú cưng loài " + petSpecies.strip() + ".");
                }
            }
        }
        long duration = services.stream()
                .mapToLong(item -> item.durationMinutes() == null ? 0L : item.durationMinutes().longValue())
                .sum();
        long openingMinutes = services.stream()
                .filter(item -> !item.ignoreOpeningHours())
                .mapToLong(item -> item.durationMinutes() == null ? 0L : item.durationMinutes().longValue())
                .sum();
        checkSlot(shop.id(), input.scheduledAt(), duration, openingMinutes, null);
        UUID visitId = db.sql("""
                INSERT INTO appointments (user_id,pet_id,service_id,scheduled_at,contact_name,contact_phone,booking_notes)
                VALUES (:user,:pet,:service,:time,:customer,:phone,:notes) RETURNING id
                """).param("user", user).param("pet", input.petId()).param("service", input.serviceIds().getFirst())
                .param("time", input.scheduledAt()).param("customer", input.customer().strip()).param("phone", phone)
                .param("notes", input.notes() == null ? null : input.notes().strip()).query(UUID.class).single();
        List<String> serviceIdStrings = input.serviceIds().stream()
                .map(id -> Objects.requireNonNull(id).toString())
                .toList();
        db.sql("""
                INSERT INTO appointment_services (appointment_id,service_id,position,name,price,duration_minutes,ignore_opening_hours)
                SELECT :visit,s.id,booked.position-1,s.name,s.price,s.duration_minutes,s.ignore_opening_hours
                FROM unnest(string_to_array(:ids, ',')::uuid[]) WITH ORDINALITY booked(id,position)
                JOIN services s ON s.id=booked.id
                """).param("visit", visitId).param("ids", String.join(",", serviceIdStrings)).update();

        String slotLabel = AppointmentEventService.formatSlot(input.scheduledAt());
        String code = AppointmentEventService.shortCode(visitId);
        String summary = "Đã đặt lịch " + code + " cho " + petName + " tại " + shop.name() + " lúc " + slotLabel + ".";
        events.recordAndDeliver(
                visitId,
                "appointment:" + visitId + ":BOOKED",
                "BOOKED",
                user,
                "Lịch hẹn mới",
                summary,
                summary,
                Map.of("fromStatus", "", "toStatus", "PENDING", "customerName", input.customer().strip()));
        return appointment(visitId);
    }

    @PatchMapping("/owner/shops/{shopId}/appointments/{appointmentId}")
    public JsonNode shopChange(HttpServletRequest request, @PathVariable UUID shopId, @PathVariable UUID appointmentId,
            @Valid @RequestBody Change change) {
        UUID actorId = viewer.required(request);
        catalog.owned(request, shopId, true);
        events.suppressDbTrigger();
        Visit visit = db.sql("SELECT a.status," + DURATION + " AS minutes,coalesce((SELECT sum(i.duration_minutes) FROM appointment_services i WHERE i.appointment_id=a.id AND NOT i.ignore_opening_hours), CASE WHEN NOT EXISTS (SELECT FROM appointment_services i WHERE i.appointment_id=a.id) AND NOT v.ignore_opening_hours THEN v.duration_minutes ELSE 0 END,0) AS opening_minutes,a.scheduled_at,p.name AS pet_name,s.name AS shop_name "
                        + JOINS + " WHERE a.id=:id AND s.id=:shop FOR UPDATE OF a")
                .param("id", appointmentId).param("shop", shopId).query(Visit.class).optional()
                .orElseThrow(ShopAppointmentController::missing);
        String code = AppointmentEventService.shortCode(appointmentId);
        switch (change.action()) {
            case CONFIRM -> {
                setStatus(appointmentId, visit, "PENDING", "CONFIRMED");
                String msg = "Lịch " + code + " cho " + visit.petName() + " đã được cửa hàng xác nhận (PENDING → CONFIRMED).";
                events.recordAndDeliver(appointmentId, "appointment:" + appointmentId + ":CONFIRMED", "CONFIRMED", actorId,
                        "Lịch hẹn đã xác nhận", msg, msg, Map.of("fromStatus", "PENDING", "toStatus", "CONFIRMED"));
            }
            case RECEIVE -> {
                setStatus(appointmentId, visit, "CONFIRMED", "RECEIVED");
                String msg = "Cửa hàng đã tiếp nhận thú cưng " + visit.petName() + " cho lịch " + code + " (CONFIRMED → RECEIVED).";
                events.recordAndDeliver(appointmentId, "appointment:" + appointmentId + ":RECEIVED", "RECEIVED", actorId,
                        "Đã tiếp nhận thú cưng", msg, msg, Map.of("fromStatus", "CONFIRMED", "toStatus", "RECEIVED"));
            }
            case START -> {
                if (!"RECEIVED".equals(visit.status())) throw statusConflict();
                if (Instant.now().isBefore(visit.scheduledAt().toInstant().minusSeconds(1800))) {
                    throw conflict("Chỉ có thể bắt đầu trong vòng 30 phút trước giờ hẹn.");
                }
                String fromStatus = visit.status();
                db.sql("UPDATE appointments SET status='IN_PROGRESS' WHERE id=:id").param("id", appointmentId).update();
                String msg = "Lịch " + code + " cho " + visit.petName() + " đã bắt đầu thực hiện (" + fromStatus + " → IN_PROGRESS).";
                events.recordAndDeliver(appointmentId, "appointment:" + appointmentId + ":STARTED", "STARTED", actorId,
                        "Dịch vụ đang thực hiện", msg, msg, Map.of("fromStatus", fromStatus, "toStatus", "IN_PROGRESS"));
            }
            case COMPLETE_RETURN -> {
                setStatus(appointmentId, visit, "COMPLETED", "RETURNED");
                String msg = "Cửa hàng đã trả thú cưng " + visit.petName() + " cho lịch " + code + " (COMPLETED → RETURNED).";
                events.recordAndDeliver(appointmentId, "appointment:" + appointmentId + ":RETURNED", "RETURNED", actorId,
                        "Đã trả thú cưng", msg, msg, Map.of("fromStatus", "COMPLETED", "toStatus", "RETURNED"));
            }
            case MOVE -> {
                if (!List.of("PENDING", "CONFIRMED", "RECEIVED").contains(visit.status())) throw statusConflict();
                checkSlot(shopId, change.scheduledAt(), visit.minutes(), visit.openingMinutes(), appointmentId);
                if (change.reason() == null || change.reason().isBlank()) throw invalid("Vui lòng nhập lý do đổi giờ.");
                db.sql("UPDATE appointments SET proposed_at=:time,reschedule_reason=:reason,reschedule_status='PROPOSED' WHERE id=:id")
                        .param("time", change.scheduledAt()).param("reason", change.reason()).param("id", appointmentId).update();
                String fromSlot = AppointmentEventService.formatSlot(visit.scheduledAt());
                String toSlot = AppointmentEventService.formatSlot(change.scheduledAt());
                String reasonPart = " Lý do: " + change.reason().strip() + ".";
                String msg = "Lịch " + code + " cho " + visit.petName() + " được đề xuất đổi giờ (" + fromSlot + " → " + toSlot + ")." + reasonPart;
                String eventKey = "appointment:" + appointmentId + ":MOVED:"
                        + visit.scheduledAt().toInstant().toEpochMilli() + ":"
                        + change.scheduledAt().toInstant().toEpochMilli();
                events.recordAndDeliver(appointmentId, eventKey, "MOVED", actorId,
                        "Lịch hẹn đã đổi giờ", msg, msg,
                        Map.of("previousScheduledAt", visit.scheduledAt().toInstant().toString(),
                                "proposedAt", change.scheduledAt().toInstant().toString(), "rescheduleStatus", "PROPOSED",
                                "rescheduleReason", change.reason().strip()));
            }
            case APPROVE_MOVE -> {
                if (!List.of("PENDING", "CONFIRMED", "RECEIVED").contains(visit.status())) throw statusConflict();
                record CustomerProposal(OffsetDateTime requestedAt, String customerRescheduleStatus, String customerRescheduleReason) {}
                CustomerProposal proposal = db.sql("""
                        SELECT requested_at, customer_reschedule_status, customer_reschedule_reason
                        FROM appointments WHERE id=:id
                        """).param("id", appointmentId).query(CustomerProposal.class).single();
                if (!"REQUESTED".equals(proposal.customerRescheduleStatus()) || proposal.requestedAt() == null) {
                    throw statusConflict();
                }
                checkSlot(shopId, proposal.requestedAt(), visit.minutes(), visit.openingMinutes(), appointmentId);
                db.sql("""
                        UPDATE appointments
                        SET scheduled_at=:time, customer_reschedule_status='APPROVED'
                        WHERE id=:id
                        """).param("time", proposal.requestedAt()).param("id", appointmentId).update();
                String fromSlot = AppointmentEventService.formatSlot(visit.scheduledAt());
                String toSlot = AppointmentEventService.formatSlot(proposal.requestedAt());
                String msg = "Cửa hàng đã duyệt yêu cầu đổi giờ lịch " + code + " cho " + visit.petName()
                        + " (" + fromSlot + " → " + toSlot + ").";
                events.recordAndDeliver(appointmentId,
                        "appointment:" + appointmentId + ":RESCHEDULE_APPROVED:" + proposal.requestedAt().toInstant().toEpochMilli(),
                        "MOVED", actorId, "Đã duyệt đổi giờ hẹn", msg, msg,
                        Map.of("previousScheduledAt", visit.scheduledAt().toInstant().toString(),
                                "scheduledAt", proposal.requestedAt().toInstant().toString(),
                                "customerRescheduleStatus", "APPROVED"));
            }
            case REJECT_MOVE -> {
                record CustomerProposal(OffsetDateTime requestedAt, String customerRescheduleStatus) {}
                CustomerProposal proposal = db.sql("""
                        SELECT requested_at, customer_reschedule_status
                        FROM appointments WHERE id=:id
                        """).param("id", appointmentId).query(CustomerProposal.class).single();
                if (!"REQUESTED".equals(proposal.customerRescheduleStatus())) throw statusConflict();
                String reason = Objects.requireNonNullElse(change.reason(), "").strip();
                db.sql("UPDATE appointments SET customer_reschedule_status='REJECTED' WHERE id=:id")
                        .param("id", appointmentId).update();
                String slotText = proposal.requestedAt() != null ? " (" + AppointmentEventService.formatSlot(proposal.requestedAt()) + ")" : "";
                String reasonPart = reason.isEmpty() ? "" : " Lý do: " + reason + ".";
                String msg = "Cửa hàng đã từ chối yêu cầu đổi giờ" + slotText + " cho lịch " + code + "." + reasonPart;
                events.recordAndDeliver(appointmentId,
                        "appointment:" + appointmentId + ":RESCHEDULE_REJECTED:" + Instant.now().toEpochMilli(),
                        "RESCHEDULE_REJECTED", actorId, "Từ chối đổi giờ hẹn", msg, msg,
                        Map.of("customerRescheduleStatus", "REJECTED", "reason", reason));
            }
            case ACCEPT_MOVE, DECLINE_MOVE, REQUEST_MOVE -> throw invalid("Thao tác lịch hẹn không hợp lệ.");
            case CANCEL -> {
                cancel(appointmentId, visit, change, "CANCELLED_BY_SHOP");
                String reason = Objects.requireNonNullElse(change.reason(), "").strip();
                String msg = "Lịch " + code + " cho " + visit.petName() + " đã bị cửa hàng hủy ("
                        + visit.status() + " → CANCELLED_BY_SHOP). Lý do: " + reason + ".";
                events.recordAndDeliver(appointmentId, "appointment:" + appointmentId + ":CANCELLED", "CANCELLED", actorId,
                        "Lịch hẹn đã hủy", msg, msg,
                        Map.of("fromStatus", visit.status(), "toStatus", "CANCELLED_BY_SHOP", "reason", reason));
            }
        }
        return appointment(appointmentId);
    }

    @GetMapping("/me/appointments/{appointmentId}")
    public JsonNode myDetail(HttpServletRequest request, @PathVariable UUID appointmentId) {
        UUID user = viewer.required(request);
        return detail(" WHERE a.id=:id AND a.user_id=:scope", appointmentId, user);
    }

    @GetMapping("/owner/shops/{shopId}/appointments/{appointmentId}")
    public JsonNode shopDetail(HttpServletRequest request, @PathVariable UUID shopId, @PathVariable UUID appointmentId) {
        catalog.owned(request, shopId, false);
        return detail(" WHERE a.id=:id AND s.id=:scope", appointmentId, shopId);
    }

    private JsonNode detail(String where, UUID id, UUID scope) {
        String sql = APPOINTMENT.replace("'result',NULL", "'result',a.care_result");
        return json.readTree(db.sql(sql + where).param("id", id).param("scope", scope)
                .query(String.class).optional().orElseThrow(ShopAppointmentController::missing));
    }

    @PatchMapping("/me/appointments/{appointmentId}")
    public JsonNode customerChange(HttpServletRequest request, @PathVariable UUID appointmentId,
            @Valid @RequestBody Change change) {
        UUID user = viewer.required(request);
        boolean moving = change.action() == Action.ACCEPT_MOVE || change.action() == Action.DECLINE_MOVE;
        boolean requestingMove = change.action() == Action.REQUEST_MOVE;
        if (!moving && !requestingMove && change.action() != Action.CANCEL) {
            throw invalid("Thao tác lịch hẹn không hợp lệ.");
        }
        UUID shopId = db.sql("""
                SELECT s.id FROM appointments a JOIN services v ON v.id=a.service_id
                JOIN shops s ON s.id=v.shop_id WHERE a.id=:id AND a.user_id=:user FOR UPDATE OF s
                """).param("id", appointmentId).param("user", user).query(UUID.class).optional()
                .orElseThrow(ShopAppointmentController::missing);
        events.suppressDbTrigger();
        Visit visit = db.sql("SELECT a.status," + DURATION + " AS minutes,coalesce((SELECT sum(i.duration_minutes) FROM appointment_services i WHERE i.appointment_id=a.id AND NOT i.ignore_opening_hours), CASE WHEN NOT EXISTS (SELECT FROM appointment_services i WHERE i.appointment_id=a.id) AND NOT v.ignore_opening_hours THEN v.duration_minutes ELSE 0 END,0) AS opening_minutes,a.scheduled_at,p.name AS pet_name,s.name AS shop_name "
                        + JOINS + " WHERE a.id=:id AND a.user_id=:user FOR UPDATE OF a")
                .param("id", appointmentId).param("user", user).query(Visit.class).optional()
                .orElseThrow(ShopAppointmentController::missing);

        if (requestingMove) {
            if (!List.of("PENDING", "CONFIRMED", "RECEIVED").contains(visit.status())) throw statusConflict();
            String reason = Objects.requireNonNullElse(change.reason(), "").strip();
            if (reason.isEmpty()) throw invalid("Vui lòng nhập lý do yêu cầu đổi giờ.");
            checkSlot(shopId, change.scheduledAt(), visit.minutes(), visit.openingMinutes(), appointmentId);
            db.sql("""
                    UPDATE appointments
                    SET requested_at=:time, customer_reschedule_reason=:reason, customer_reschedule_status='REQUESTED'
                    WHERE id=:id
                    """).param("time", change.scheduledAt()).param("reason", reason).param("id", appointmentId).update();
            String code = AppointmentEventService.shortCode(appointmentId);
            String toSlot = AppointmentEventService.formatSlot(change.scheduledAt());
            String msg = "Khách yêu cầu đổi giờ lịch " + code + " cho " + visit.petName()
                    + " sang " + toSlot + ". Lý do: " + reason + ".";
            events.recordAndDeliver(appointmentId,
                    "appointment:" + appointmentId + ":RESCHEDULE_REQUESTED:" + change.scheduledAt().toInstant().toEpochMilli(),
                    "RESCHEDULE_REQUESTED", user, "Yêu cầu đổi giờ hẹn", msg, msg,
                    Map.of("requestedAt", change.scheduledAt().toInstant().toString(),
                            "customerRescheduleStatus", "REQUESTED",
                            "customerRescheduleReason", reason));
            return appointment(appointmentId);
        }

        if (moving) {
            if (!List.of("PENDING", "CONFIRMED", "RECEIVED").contains(visit.status())) throw statusConflict();
            record Proposal(OffsetDateTime proposedAt, String rescheduleStatus, String reason) {}
            Proposal proposal = db.sql("SELECT proposed_at,reschedule_status,reschedule_reason AS reason FROM appointments WHERE id=:id")
                    .param("id", appointmentId).query(Proposal.class).single();
            if (!"PROPOSED".equals(proposal.rescheduleStatus()) || proposal.proposedAt() == null) throw statusConflict();
            boolean accepted = change.action() == Action.ACCEPT_MOVE;
            if (accepted) {
                checkSlot(shopId, proposal.proposedAt(), visit.minutes(), visit.openingMinutes(), appointmentId);
                db.sql("UPDATE appointments SET scheduled_at=:time,reschedule_status='ACCEPTED' WHERE id=:id")
                        .param("time", proposal.proposedAt()).param("id", appointmentId).update();
            } else {
                db.sql("UPDATE appointments SET reschedule_status='DECLINED' WHERE id=:id").param("id", appointmentId).update();
            }
            String outcome = accepted ? "ACCEPTED" : "DECLINED";
            String msg = "Khách đã " + (accepted ? "đồng ý" : "từ chối") + " giờ hẹn đề xuất "
                    + AppointmentEventService.formatSlot(proposal.proposedAt()) + ".";
            events.recordAndDeliver(appointmentId, "appointment:" + appointmentId + ":" + outcome + ":" + proposal.proposedAt().toInstant(),
                    outcome, user, "Phản hồi đổi giờ hẹn", msg, msg, Map.of("rescheduleStatus", outcome));
            return appointment(appointmentId);
        }
        if (List.of("RECEIVED", "IN_PROGRESS").contains(visit.status())) throw statusConflict();
        cancel(appointmentId, visit, change, "CANCELLED_BY_CUSTOMER");
        String reason = Objects.requireNonNullElse(change.reason(), "").strip();
        String msg = "Lịch " + AppointmentEventService.shortCode(appointmentId) + " cho " + visit.petName()
                + " đã được khách hủy. Lý do: " + reason + ".";
        events.recordAndDeliver(appointmentId, "appointment:" + appointmentId + ":CANCELLED", "CANCELLED", user,
                "Lịch hẹn đã hủy", msg, msg, Map.of("fromStatus", visit.status(), "toStatus", "CANCELLED_BY_CUSTOMER", "reason", reason));
        return appointment(appointmentId);
    }

    private JsonNode appointment(UUID id) {
        return json.readTree(db.sql(APPOINTMENT + " WHERE a.id=:id").param("id", id).query(String.class).single());
    }

    private void setStatus(UUID id, Visit visit, String current, String next) {
        if (!current.equals(visit.status())) throw statusConflict();
        db.sql("UPDATE appointments SET status=:status WHERE id=:id").param("status", next).param("id", id).update();
    }

    private void cancel(UUID id, Visit visit, Change change, String status) {
        if (!List.of("PENDING", "CONFIRMED", "RECEIVED", "IN_PROGRESS").contains(visit.status())) throw statusConflict();
        String reason = Objects.requireNonNullElse(change.reason(), "").strip();
        if (reason.isEmpty()) throw invalid("Vui lòng nhập lý do hủy lịch.");
        db.sql("""
                UPDATE appointments SET status=:status,cancellation_reason=:reason,
                    cancellation_message=:message,suggested_slot=:slot WHERE id=:id
                """).param("status", status).param("reason", reason).param("message", change.message())
                .param("slot", change.suggestedSlot()).param("id", id).update();
    }

    private void checkSlot(UUID shopId, OffsetDateTime time, long minutes, long openingMinutes, UUID ignored) {
        if (time == null || !time.toInstant().isAfter(Instant.now())) throw invalid("Vui lòng chọn giờ hẹn trong tương lai.");
        LocalDateTime start = time.atZoneSameInstant(SHOP_ZONE).toLocalDateTime();
        if (start.getMinute() % 15 != 0 || start.getSecond() != 0 || start.getNano() != 0) {
            throw invalid("Giờ hẹn phải theo mỗi 15 phút và không có giây.");
        }
        LocalDateTime end = start.plusMinutes(openingMinutes);
        var hours = OwnedShopService.weeklyHours(db, shopId);
        boolean fits;
        if (!hours.isEmpty()) {
            fits = hours.stream().anyMatch(window -> fitsWindow(start, end, window.isoDay(), window.opensAt(), window.closesAt()));
        } else {
            String summaryHours = db.sql("SELECT opening_hours FROM shops WHERE id=:shop")
                    .param("shop", shopId).query(String.class).optional().orElse(null);
            Matcher matcher = summaryHours == null ? null : OPENING_HOURS.matcher(summaryHours.strip());
            if (matcher == null || !matcher.matches()) {
                throw invalid("Cửa hàng chưa cấu hình giờ hoạt động.");
            }
            LocalTime opens = LocalTime.parse(matcher.group(1), HOUR_MINUTE);
            LocalTime closes = LocalTime.parse(matcher.group(2), HOUR_MINUTE);
            fits = fitsWindow(start, end, start.getDayOfWeek().getValue(), opens, closes)
                    || fitsWindow(start, end, start.minusDays(1).getDayOfWeek().getValue(), opens, closes);
        }
        if (!fits) throw invalid("Khung giờ nằm ngoài giờ hoạt động của cửa hàng.");
        boolean closed = db.sql("""
                SELECT EXISTS(SELECT 1 FROM shop_closures c
                WHERE c.shop_id = :shop AND c.start_at < :closureEnd AND c.end_at > :closureStart)
                """).param("shop", shopId).param("closureStart", time)
                .param("closureEnd", time.plusMinutes(Math.max(1L, openingMinutes))).query(Boolean.class).single();
        if (closed) throw conflict("Cửa hàng tạm nghỉ trong khung giờ này. Vui lòng chọn thời gian khác.");
        boolean overlaps = db.sql("""
                SELECT EXISTS(SELECT FROM appointments a JOIN services v ON v.id=a.service_id
                WHERE v.shop_id=:shop AND a.status IN
                """ + ACTIVE + """
                AND (:ignore::uuid IS NULL OR a.id<>:ignore::uuid)
                AND a.scheduled_at<:end AND a.scheduled_at+(
                """ + DURATION + """
                ) * interval '1 minute'>:time)
                """).param("shop", shopId).param("ignore", ignored)
                .param("end", time.plusMinutes(minutes)).param("time", time).query(Boolean.class).single();
        if (overlaps) throw conflict("Khung giờ đã có lịch khác. Vui lòng chọn giờ khác.");
    }

    private static boolean fitsWindow(LocalDateTime start, LocalDateTime end, int isoDay, LocalTime opensAt, LocalTime closesAt) {
        LocalDate day = start.toLocalDate();
        if (isoDay != day.getDayOfWeek().getValue()) day = day.minusDays(1);
        if (isoDay != day.getDayOfWeek().getValue()) return false;
        var opens = day.atTime(opensAt);
        var closes = day.atTime(closesAt);
        if (!closes.isAfter(opens)) closes = closes.plusDays(1);
        return !start.isBefore(opens) && start.isBefore(closes) && !end.isAfter(closes);
    }

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", message);
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cửa hàng hoặc lịch hẹn.");
    }

    private static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, "CONFLICT", message);
    }

    private static ApiException statusConflict() {
        return conflict("Trạng thái lịch hẹn không cho phép thao tác này.");
    }
}
