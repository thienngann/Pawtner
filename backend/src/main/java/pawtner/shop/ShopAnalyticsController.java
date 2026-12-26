package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.UUID;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import pawtner.common.ApiException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/owner/shops/{shopId}/analytics")
@Transactional(readOnly = true)
class ShopAnalyticsController {
    private static final ZoneId SHOP_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");
    // RETURNED only follows COMPLETED and keeps completed_at, so revenue stays on the completion date.
    private static final Set<String> COMPLETED_STATUSES = Set.of("COMPLETED", "RETURNED");
    private static final Set<String> CANCELLED_STATUSES = Set.of(
            "CANCELLED", "REJECTED_BY_SHOP", "CANCELLED_BY_CUSTOMER", "CANCELLED_BY_SHOP", "NO_SHOW", "EXPIRED");

    private final JdbcClient db;
    private final ObjectMapper json;
    private final ShopCatalogController catalog;

    ShopAnalyticsController(JdbcClient db, ObjectMapper json, ShopCatalogController catalog) {
        this.db = db;
        this.json = json;
        this.catalog = catalog;
    }

    private record AppointmentRow(
            UUID id,
            UUID userId,
            String customer,
            String petName,
            String petProfileJson,
            String status,
            Instant scheduledAt,
            Instant completedAt,
            String primaryServiceName,
            BigDecimal primaryServicePrice,
            String linesJson
    ) {}

    private record LineItem(String name, BigDecimal price) {}
    private record ReviewSummaryRow(BigDecimal averageRating, long reviewCount) {}

    record DailyRevenuePoint(String date, BigDecimal revenue, long completedCount, long totalCount) {}
    record ServiceStat(String serviceName, long bookingCount, BigDecimal revenue, double revenueSharePercent) {}
    record PetTypeStat(String petType, long visitCount, double sharePercent) {}
    record PeakHourStat(String hourSlot, long appointmentCount, double sharePercent) {}
    record InvoiceRecord(UUID appointmentId, String scheduledAt, String customer, String pet, String service, BigDecimal subtotal) {}
    record RecentAppointmentItem(UUID id, String scheduledAt, String customer, String pet, String service, String status, BigDecimal amount) {}
    record OverviewMetrics(
            long totalAppointments,
            long pendingCount,
            long confirmedCount,
            long inProgressCount,
            long completedCount,
            long cancelledCount,
            long uniqueCustomers,
            BigDecimal estimatedRevenue,
            BigDecimal averageRating,
            long reviewCount,
            long unpricedCount
    ) {}
    record ShopInsights(
            BigDecimal averageOrderValue,
            double completionRate,
            double cancellationRate,
            long repeatCustomers,
            double repeatCustomerRate,
            List<PeakHourStat> peakHours
    ) {}
    record AnalyticsResponse(
            String from,
            String to,
            OverviewMetrics overview,
            ShopInsights insights,
            List<DailyRevenuePoint> dailyRevenue,
            List<ServiceStat> topServices,
            List<PetTypeStat> topPets,
            List<InvoiceRecord> invoices,
            List<RecentAppointmentItem> recentAppointments,
            BigDecimal taxRate,
            BigDecimal taxAmount,
            BigDecimal grandTotal
    ) {}

    @GetMapping
    public AnalyticsResponse summary(
            HttpServletRequest request,
            @PathVariable UUID shopId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        catalog.owned(request, shopId, false);
        if (from != null && to != null && from.isAfter(to)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Ngày bắt đầu không được lớn hơn ngày kết thúc.");
        }

        OffsetDateTime startInclusive = from == null ? null : from.atStartOfDay(SHOP_ZONE).toOffsetDateTime();
        OffsetDateTime endExclusive = to == null ? null : to.plusDays(1).atStartOfDay(SHOP_ZONE).toOffsetDateTime();

        List<AppointmentRow> rows = db.sql("""
                SELECT a.id,
                       a.user_id,
                       coalesce(nullif(btrim(a.contact_name), ''), u.full_name) AS customer,
                       p.name AS pet_name,
                       p.profile::text AS pet_profile_json,
                       a.status,
                       a.scheduled_at, a.completed_at,
                       v.name AS primary_service_name,
                       v.price AS primary_service_price,
                       coalesce(lines.items_json, '[]') AS lines_json
                FROM appointments a
                JOIN services v ON v.id = a.service_id
                JOIN pets p ON p.id = a.pet_id
                JOIN users u ON u.id = a.user_id
                LEFT JOIN LATERAL (
                    SELECT jsonb_agg(
                        jsonb_build_object('name', i.name, 'price', i.price)
                        ORDER BY i.position
                    )::text AS items_json
                    FROM appointment_services i
                    WHERE i.appointment_id = a.id
                ) lines ON true
                WHERE v.shop_id = :shopId
                  AND (((:fromTs IS NULL OR a.scheduled_at >= :fromTs)
                    AND (:toTs IS NULL OR a.scheduled_at < :toTs))
                    OR (a.status IN ('COMPLETED','RETURNED') AND (:fromTs IS NULL OR a.completed_at >= :fromTs)
                        AND (:toTs IS NULL OR a.completed_at < :toTs)))
                ORDER BY a.scheduled_at DESC, a.id
                """)
                .param("shopId", shopId)
                .param("fromTs", startInclusive)
                .param("toTs", endExclusive)
                .query((rs, rowNum) -> new AppointmentRow(
                        rs.getObject("id", UUID.class),
                        rs.getObject("user_id", UUID.class),
                        rs.getString("customer"),
                        rs.getString("pet_name"),
                        rs.getString("pet_profile_json"),
                        rs.getString("status"),
                        rs.getTimestamp("scheduled_at").toInstant(),
                        rs.getTimestamp("completed_at") == null ? null : rs.getTimestamp("completed_at").toInstant(),
                        rs.getString("primary_service_name"),
                        rs.getBigDecimal("primary_service_price"),
                        rs.getString("lines_json")
                ))
                .list();

        ReviewSummaryRow reviewSummary = db.sql("""
                SELECT round(avg(r.rating), 1) AS average_rating, count(*) AS review_count
                FROM verified_shop_reviews r
                WHERE r.shop_id = :shopId
                  AND (:fromTs IS NULL OR r.created_at >= :fromTs)
                  AND (:toTs IS NULL OR r.created_at < :toTs)
                """)
                .param("shopId", shopId)
                .param("fromTs", startInclusive)
                .param("toTs", endExclusive)
                .query(ReviewSummaryRow.class)
                .optional()
                .orElse(new ReviewSummaryRow(null, 0L));

        long pendingCount = 0, confirmedCount = 0, inProgressCount = 0, completedCount = 0;
        long cancelledCount = 0, totalRows = 0, unpricedCount = 0, revenueCount = 0, eligibleCount = 0;
        BigDecimal estimatedRevenue = BigDecimal.ZERO;
        Set<UUID> customerIds = new HashSet<>();
        Map<UUID, Long> visitsByCustomer = new HashMap<>();
        Map<Integer, Long> hourCounts = new TreeMap<>();
        Map<LocalDate, long[]> dayCounts = new TreeMap<>();
        Map<LocalDate, BigDecimal> dayRevenue = new TreeMap<>();
        Map<String, long[]> serviceCounts = new LinkedHashMap<>();
        Map<String, BigDecimal> serviceRevenue = new LinkedHashMap<>();
        Map<String, Long> petTypeCounts = new LinkedHashMap<>();
        List<InvoiceRecord> invoices = new ArrayList<>();
        List<RecentAppointmentItem> recentAppointments = new ArrayList<>();

        for (AppointmentRow row : rows) {
            String status = row.status() == null ? "" : row.status().toUpperCase(Locale.ROOT);
            boolean cancelled = CANCELLED_STATUSES.contains(status) || status.startsWith("CANCELLED");
            boolean completed = COMPLETED_STATUSES.contains(status);
            boolean scheduledInRange = inRange(row.scheduledAt(), startInclusive, endExclusive);
            boolean completedInRange = completed && inRange(row.completedAt(), startInclusive, endExclusive);
            OffsetDateTime scheduled = row.scheduledAt().atZone(SHOP_ZONE).toOffsetDateTime();
            List<LineItem> lines = parseLines(row);
            BigDecimal amount = lines.stream().anyMatch(line -> line.price() == null) ? null
                    : lines.stream().map(LineItem::price).reduce(BigDecimal.ZERO, BigDecimal::add);
            String service = lines.stream().map(LineItem::name).distinct().reduce((x, y) -> x + " · " + y)
                    .orElse(row.primaryServiceName());

            if (scheduledInRange) {
                totalRows++;
                LocalDate day = scheduled.toLocalDate();
                dayCounts.computeIfAbsent(day, k -> new long[2])[0]++;
                if ("PENDING".equals(status)) pendingCount++;
                else if ("CONFIRMED".equals(status)) confirmedCount++;
                else if ("IN_PROGRESS".equals(status)) inProgressCount++;
                else if (completed) completedCount++;
                else if (cancelled) cancelledCount++;
                if (!cancelled) {
                    eligibleCount++;
                    if (row.userId() != null) {
                        customerIds.add(row.userId());
                        visitsByCustomer.merge(row.userId(), 1L, Long::sum);
                    }
                    hourCounts.merge(scheduled.getHour(), 1L, Long::sum);
                    petTypeCounts.merge(extractPetType(row.petProfileJson(), row.petName()), 1L, Long::sum);
                }
                if (recentAppointments.size() < 15) {
                    recentAppointments.add(new RecentAppointmentItem(row.id(), scheduled.toString(), row.customer(),
                            row.petName(), service, status, amount));
                }
            }
            if (completedInRange) {
                revenueCount++;
                LocalDate day = row.completedAt().atZone(SHOP_ZONE).toLocalDate();
                dayCounts.computeIfAbsent(day, k -> new long[2])[1]++;
                if (amount == null) unpricedCount++;
                else {
                    estimatedRevenue = estimatedRevenue.add(amount);
                    dayRevenue.merge(day, amount, BigDecimal::add);
                }
                invoices.add(new InvoiceRecord(row.id(), scheduled.toString(), row.customer(), row.petName(), service, amount));
                for (LineItem line : lines) {
                    serviceCounts.computeIfAbsent(line.name(), k -> new long[1])[0]++;
                    BigDecimal value = amount == null || line.price() == null ? BigDecimal.ZERO : line.price();
                    serviceRevenue.merge(line.name(), value, BigDecimal::add);
                }
            }
        }
        List<DailyRevenuePoint> dailyRevenue = dayCounts.entrySet().stream()
                .map(e -> new DailyRevenuePoint(e.getKey().toString(), dayRevenue.getOrDefault(e.getKey(), BigDecimal.ZERO),
                        e.getValue()[1], e.getValue()[0])).toList();
        BigDecimal totalServiceRevenue = serviceRevenue.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        List<ServiceStat> topServices = serviceCounts.entrySet().stream().map(e -> {
            BigDecimal revenue = serviceRevenue.getOrDefault(e.getKey(), BigDecimal.ZERO);
            double share = totalServiceRevenue.signum() == 0 ? 0 : revenue.multiply(BigDecimal.valueOf(100))
                    .divide(totalServiceRevenue, 1, RoundingMode.HALF_UP).doubleValue();
            return new ServiceStat(e.getKey(), e.getValue()[0], revenue, share);
        }).sorted(Comparator.comparingLong(ServiceStat::bookingCount).reversed()).toList();
        final long eligible = eligibleCount;
        List<PetTypeStat> topPets = petTypeCounts.entrySet().stream().map(e ->
                new PetTypeStat(e.getKey(), e.getValue(), percent(e.getValue(), eligible)))
                .sorted(Comparator.comparingLong(PetTypeStat::visitCount).reversed()).toList();
        List<PeakHourStat> peakHours = hourCounts.entrySet().stream().map(e -> {
            int h = e.getKey();
            return new PeakHourStat(String.format(Locale.ROOT, "%02d:00 - %02d:00", h, (h + 1) % 24),
                    e.getValue(), percent(e.getValue(), eligible));
        }).sorted(Comparator.comparingLong(PeakHourStat::appointmentCount).reversed()).limit(5).toList();
        long repeatCustomers = visitsByCustomer.values().stream().filter(count -> count >= 2).count();
        long pricedCount = revenueCount - unpricedCount;
        BigDecimal average = pricedCount == 0 ? BigDecimal.ZERO
                : estimatedRevenue.divide(BigDecimal.valueOf(pricedCount), 0, RoundingMode.HALF_UP);
        OverviewMetrics overview = new OverviewMetrics(totalRows, pendingCount, confirmedCount, inProgressCount,
                completedCount, cancelledCount, customerIds.size(), estimatedRevenue,
                reviewSummary.averageRating(), reviewSummary.reviewCount(), unpricedCount);
        ShopInsights insights = new ShopInsights(average, percent(completedCount, totalRows),
                percent(cancelledCount, totalRows), repeatCustomers, percent(repeatCustomers, customerIds.size()), peakHours);
        BigDecimal taxRate = db.sql("SELECT tax_rate FROM shops WHERE id=:shop").param("shop", shopId)
                .query(BigDecimal.class).single();
        BigDecimal taxAmount = estimatedRevenue.multiply(taxRate).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP);
        return new AnalyticsResponse(from == null ? null : from.toString(), to == null ? null : to.toString(),
                overview, insights, dailyRevenue, topServices, topPets, invoices, recentAppointments,
                taxRate, taxAmount, estimatedRevenue.add(taxAmount));
    }

    private static boolean inRange(Instant value, OffsetDateTime start, OffsetDateTime end) {
        return value != null && (start == null || !value.isBefore(start.toInstant()))
                && (end == null || value.isBefore(end.toInstant()));
    }

    private static double percent(long count, long total) {
        return total == 0 ? 0 : BigDecimal.valueOf(count).multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(total), 1, RoundingMode.HALF_UP).doubleValue();
    }

    private List<LineItem> parseLines(AppointmentRow row) {
        List<LineItem> result = new ArrayList<>();
        if (row.linesJson() != null && !row.linesJson().isBlank()) {
            JsonNode arr = json.readTree(row.linesJson());
            if (arr.isArray()) {
                for (JsonNode node : arr) {
                    String name = node.path("name").asString("").strip();
                    BigDecimal price = node.path("price").isNumber() ? node.path("price").decimalValue() : null;
                    if (!name.isEmpty()) result.add(new LineItem(name, price));
                }
            }
        }
        if (result.isEmpty() && row.primaryServiceName() != null && !row.primaryServiceName().isBlank()) {
            result.add(new LineItem(row.primaryServiceName().strip(), row.primaryServicePrice()));
        }
        return result;
    }

    private String extractPetType(String profileJson, String fallbackName) {
        if (profileJson != null && !profileJson.isBlank()) {
            try {
                JsonNode node = json.readTree(profileJson);
                for (String key : List.of("species", "type", "animalType", "breed")) {
                    String val = node.path(key).asString("").strip();
                    if (!val.isEmpty()) {
                        String lower = val.toLowerCase(Locale.ROOT);
                        if (lower.equals("dog") || lower.equals("chó") || lower.equals("cun") || lower.equals("cún")) return "Chó";
                        if (lower.equals("cat") || lower.equals("mèo")) return "Mèo";
                        return val;
                    }
                }
            } catch (Exception ignored) {
                // Fallback to pet name when profile JSON is malformed or empty
            }
        }
        return (fallbackName == null || fallbackName.isBlank()) ? "Khác" : fallbackName.strip();
    }
}
