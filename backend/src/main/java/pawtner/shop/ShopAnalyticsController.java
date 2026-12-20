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
            long reviewCount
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
            List<RecentAppointmentItem> recentAppointments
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
                       a.scheduled_at,
                       v.name AS primary_service_name,
                       coalesce(v.price, 0) AS primary_service_price,
                       coalesce(lines.items_json, '[]') AS lines_json
                FROM appointments a
                JOIN services v ON v.id = a.service_id
                JOIN pets p ON p.id = a.pet_id
                JOIN users u ON u.id = a.user_id
                LEFT JOIN LATERAL (
                    SELECT jsonb_agg(
                        jsonb_build_object('name', i.name, 'price', coalesce(i.price, 0))
                        ORDER BY i.position
                    )::text AS items_json
                    FROM appointment_services i
                    WHERE i.appointment_id = a.id
                ) lines ON true
                WHERE v.shop_id = :shopId
                  AND (:fromTs IS NULL OR a.scheduled_at >= :fromTs)
                  AND (:toTs IS NULL OR a.scheduled_at < :toTs)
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

        long pendingCount = 0;
        long confirmedCount = 0;
        long inProgressCount = 0;
        long completedCount = 0;
        long cancelledCount = 0;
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
            customerIds.add(row.userId());
            visitsByCustomer.merge(row.userId(), 1L, Long::sum);

            String status = row.status() == null ? "" : row.status().toUpperCase(Locale.ROOT);
            OffsetDateTime zonedSchedule = row.scheduledAt().atZone(SHOP_ZONE).toOffsetDateTime();
            LocalDate localDay = zonedSchedule.toLocalDate();
            hourCounts.merge(zonedSchedule.getHour(), 1L, Long::sum);

            List<LineItem> lines = parseLines(row);
            BigDecimal rowAmount = lines.stream().map(LineItem::price).reduce(BigDecimal.ZERO, BigDecimal::add);
            String serviceSummary = lines.stream().map(LineItem::name).distinct().reduce((a, b) -> a + " · " + b).orElse(row.primaryServiceName());

            long[] dc = dayCounts.computeIfAbsent(localDay, k -> new long[2]);
            dc[0] += 1;
            dayRevenue.putIfAbsent(localDay, BigDecimal.ZERO);

            boolean isCompleted = "COMPLETED".equals(status);
            if ("PENDING".equals(status)) pendingCount++;
            else if ("CONFIRMED".equals(status)) confirmedCount++;
            else if ("IN_PROGRESS".equals(status)) inProgressCount++;
            else if (isCompleted) {
                completedCount++;
                dc[1] += 1;
                estimatedRevenue = estimatedRevenue.add(rowAmount);
                dayRevenue.put(localDay, dayRevenue.get(localDay).add(rowAmount));
                invoices.add(new InvoiceRecord(
                        row.id(),
                        zonedSchedule.toString(),
                        row.customer(),
                        row.petName(),
                        serviceSummary,
                        rowAmount
                ));
            } else if (CANCELLED_STATUSES.contains(status) || status.startsWith("CANCELLED") || "REJECTED_BY_SHOP".equals(status)) {
                cancelledCount++;
            }

            if (!CANCELLED_STATUSES.contains(status) && !status.startsWith("CANCELLED") && !"REJECTED_BY_SHOP".equals(status)) {
                for (LineItem line : lines) {
                    serviceCounts.computeIfAbsent(line.name(), k -> new long[1])[0] += 1;
                    BigDecimal lineRev = isCompleted ? line.price() : BigDecimal.ZERO;
                    serviceRevenue.put(line.name(), serviceRevenue.getOrDefault(line.name(), BigDecimal.ZERO).add(lineRev));
                }
            }

            String petType = extractPetType(row.petProfileJson(), row.petName());
            petTypeCounts.put(petType, petTypeCounts.getOrDefault(petType, 0L) + 1);

            if (recentAppointments.size() < 15) {
                recentAppointments.add(new RecentAppointmentItem(
                        row.id(),
                        zonedSchedule.toString(),
                        row.customer(),
                        row.petName(),
                        serviceSummary,
                        status,
                        rowAmount
                ));
            }
        }

        List<DailyRevenuePoint> dailyRevenue = new ArrayList<>();
        for (Map.Entry<LocalDate, long[]> entry : dayCounts.entrySet()) {
            LocalDate d = entry.getKey();
            long[] c = entry.getValue();
            dailyRevenue.add(new DailyRevenuePoint(d.toString(), dayRevenue.getOrDefault(d, BigDecimal.ZERO), c[1], c[0]));
        }

        BigDecimal totalServiceRevenue = serviceRevenue.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        List<ServiceStat> topServices = serviceCounts.entrySet().stream()
                .map(entry -> {
                    String name = entry.getKey();
                    long count = entry.getValue()[0];
                    BigDecimal rev = serviceRevenue.getOrDefault(name, BigDecimal.ZERO);
                    double share = totalServiceRevenue.compareTo(BigDecimal.ZERO) > 0
                            ? rev.multiply(BigDecimal.valueOf(100)).divide(totalServiceRevenue, 1, RoundingMode.HALF_UP).doubleValue()
                            : 0.0;
                    return new ServiceStat(name, count, rev, share);
                })
                .sorted(Comparator.comparingLong(ServiceStat::bookingCount).reversed()
                        .thenComparing(ServiceStat::revenue, Comparator.reverseOrder()))
                .toList();

        long totalPetVisits = Math.max(1L, rows.size());
        List<PetTypeStat> topPets = petTypeCounts.entrySet().stream()
                .map(entry -> {
                    double share = BigDecimal.valueOf(entry.getValue() * 100.0)
                            .divide(BigDecimal.valueOf(totalPetVisits), 1, RoundingMode.HALF_UP).doubleValue();
                    return new PetTypeStat(entry.getKey(), entry.getValue(), share);
                })
                .sorted(Comparator.comparingLong(PetTypeStat::visitCount).reversed())
                .toList();

        long totalRows = rows.size();
        double completionRate = totalRows > 0
                ? BigDecimal.valueOf(completedCount * 100.0).divide(BigDecimal.valueOf(totalRows), 1, RoundingMode.HALF_UP).doubleValue()
                : 0.0;
        double cancellationRate = totalRows > 0
                ? BigDecimal.valueOf(cancelledCount * 100.0).divide(BigDecimal.valueOf(totalRows), 1, RoundingMode.HALF_UP).doubleValue()
                : 0.0;
        BigDecimal averageOrderValue = completedCount > 0
                ? estimatedRevenue.divide(BigDecimal.valueOf(completedCount), 0, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        long repeatCustomers = visitsByCustomer.values().stream().filter(count -> count >= 2).count();
        double repeatCustomerRate = !customerIds.isEmpty()
                ? BigDecimal.valueOf(repeatCustomers * 100.0).divide(BigDecimal.valueOf(customerIds.size()), 1, RoundingMode.HALF_UP).doubleValue()
                : 0.0;

        List<PeakHourStat> peakHours = hourCounts.entrySet().stream()
                .map(entry -> {
                    int h = entry.getKey();
                    String slot = String.format(Locale.ROOT, "%02d:00 - %02d:00", h, (h + 1) % 24);
                    double share = totalRows > 0
                            ? BigDecimal.valueOf(entry.getValue() * 100.0).divide(BigDecimal.valueOf(totalRows), 1, RoundingMode.HALF_UP).doubleValue()
                            : 0.0;
                    return new PeakHourStat(slot, entry.getValue(), share);
                })
                .sorted(Comparator.comparingLong(PeakHourStat::appointmentCount).reversed())
                .limit(5)
                .toList();

        OverviewMetrics overview = new OverviewMetrics(
                totalRows,
                pendingCount,
                confirmedCount,
                inProgressCount,
                completedCount,
                cancelledCount,
                customerIds.size(),
                estimatedRevenue,
                reviewSummary.averageRating(),
                reviewSummary.reviewCount()
        );

        ShopInsights insights = new ShopInsights(
                averageOrderValue,
                completionRate,
                cancellationRate,
                repeatCustomers,
                repeatCustomerRate,
                peakHours
        );

        return new AnalyticsResponse(
                from != null ? from.toString() : null,
                to != null ? to.toString() : null,
                overview,
                insights,
                dailyRevenue,
                topServices,
                topPets,
                invoices,
                recentAppointments
        );
    }

    private List<LineItem> parseLines(AppointmentRow row) {
        List<LineItem> result = new ArrayList<>();
        if (row.linesJson() != null && !row.linesJson().isBlank()) {
            JsonNode arr = json.readTree(row.linesJson());
            if (arr.isArray()) {
                for (JsonNode node : arr) {
                    String name = node.path("name").asString("").strip();
                    BigDecimal price = node.path("price").isNumber() ? node.path("price").decimalValue() : BigDecimal.ZERO;
                    if (!name.isEmpty()) result.add(new LineItem(name, price));
                }
            }
        }
        if (result.isEmpty() && row.primaryServiceName() != null && !row.primaryServiceName().isBlank()) {
            result.add(new LineItem(row.primaryServiceName().strip(), row.primaryServicePrice() == null ? BigDecimal.ZERO : row.primaryServicePrice()));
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
