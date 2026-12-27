package pawtner.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/** COMPLETED and RETURNED are both finished services. Every test rolls back its own fixtures. */
@SpringBootTest(properties = "pawtner.vietmap.services-key=")
@Transactional
class ReturnedAppointmentRegressionTest {
    private static final ZoneId SHOP_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate jdbc;
    @Autowired ObjectMapper json;

    private MockMvc mvc;
    private Cookie owner;
    private Cookie customer;
    private UUID customerId;
    private UUID shop;
    private UUID service;
    private UUID pet;

    @BeforeEach
    void setUp() throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        owner = login("owner-" + suffix);
        customer = login("customer-" + suffix);
        UUID ownerId = userId("owner-" + suffix);
        customerId = userId("customer-" + suffix);
        jdbc.update("UPDATE users SET role='SHOP_OWNER' WHERE id=?", ownerId);
        shop = jdbc.queryForObject("""
                INSERT INTO shops(owner_id,name,approved_at,activated_at,opening_hours)
                VALUES (?,'Cửa hàng hồi quy',now(),now(),'08:00 - 20:00') RETURNING id
                """, UUID.class, ownerId);
        jdbc.update("""
                INSERT INTO shop_weekly_hours(shop_id,iso_day,opens,closes)
                SELECT ?, day, '08:00'::time, '20:00'::time FROM generate_series(1,7) day
                """, shop);
        service = jdbc.queryForObject("""
                INSERT INTO services(shop_id,name,price,duration_minutes) VALUES (?,'Tắm',120000,30) RETURNING id
                """, UUID.class, shop);
        pet = jdbc.queryForObject("INSERT INTO pets(user_id,name) VALUES (?,'Miu') RETURNING id", UUID.class, customerId);
    }

    @Test
    void returningThePetKeepsRevenueAndCompletionRateWithoutDoubleCounting() throws Exception {
        String visit = completeVisit();
        insertVisit("PENDING", 5);
        JsonNode before = analytics();
        assertThat(before.at("/overview/estimatedRevenue").asInt()).isEqualTo(120000);
        assertThat(before.at("/overview/completedCount").asInt()).isEqualTo(1);
        assertThat(before.at("/insights/completionRate").asDouble()).isEqualTo(50.0);

        returnPet(visit).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("RETURNED"));
        assertSameStatistics(before, analytics());
        returnPet(visit).andExpect(status().isConflict());
        assertSameStatistics(before, analytics());
        assertThat(analytics().get("invoices").size()).isEqualTo(1);
    }

    @Test
    void returnedRevenueStaysOnTheCompletionDateEvenWhenTheVisitWasScheduledOutsideTheRange() throws Exception {
        String visit = completeVisit();
        jdbc.update("UPDATE appointments SET scheduled_at=now()+interval '3 days' WHERE id=?::uuid", visit);
        LocalDate completed = jdbc.queryForObject(
                "SELECT (completed_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date FROM appointments WHERE id=?::uuid",
                LocalDate.class, visit);
        JsonNode before = analytics(completed);
        assertThat(before.at("/overview/estimatedRevenue").asInt()).isEqualTo(120000);

        returnPet(visit).andExpect(status().isOk());
        assertSameStatistics(before, analytics(completed));
        assertThat(analytics(completed.plusDays(1)).at("/overview/estimatedRevenue").asInt()).isZero();
    }

    @Test
    void customerCanCreateAndEditAReviewAfterThePetIsReturned() throws Exception {
        String visit = completeVisit();
        returnPet(visit).andExpect(status().isOk());

        postReview(visit, 5).andExpect(status().isCreated());
        assertRating(1, 5.0);
        postReview(visit, 1).andExpect(status().isConflict());
        mvc.perform(body(patch(reviewPath(visit)).cookie(customer), Map.of("rating", 4, "comment", "Đã sửa")))
                .andExpect(status().isOk());
        assertRating(1, 4.0);
    }

    @Test
    void existingReviewStaysInCountAndAverageAfterThePetIsReturned() throws Exception {
        String visit = completeVisit();
        postReview(visit, 5).andExpect(status().isCreated());
        insertReview(insertVisit("COMPLETED", 5), 2);
        assertRating(2, 3.5);

        returnPet(visit).andExpect(status().isOk());
        assertRating(2, 3.5);
        String reviewId = jdbc.queryForObject("SELECT id::text FROM reviews WHERE appointment_id=?::uuid", String.class, visit);
        mvc.perform(body(post("/api/owner/shops/" + shop + "/reviews/" + reviewId + "/reply").cookie(owner),
                Map.of("content", "Cảm ơn!"))).andExpect(status().isCreated());
    }

    @ParameterizedTest
    @ValueSource(strings = {"PENDING", "CONFIRMED", "RECEIVED", "IN_PROGRESS", "EXPIRED", "NO_SHOW", "CANCELLED",
            "REJECTED_BY_SHOP", "CANCELLED_BY_CUSTOMER", "CANCELLED_BY_SHOP"})
    void unfinishedAndCancelledVisitsNeverCount(String status) throws Exception {
        String visit = insertVisit(status, 5);
        // Even stray completion data or a stray review must not make the visit count.
        jdbc.update("UPDATE appointments SET completed_at=now() WHERE id=?::uuid", visit);
        postReview(visit, 5).andExpect(status().isConflict());
        insertReview(visit, 5);

        JsonNode result = analytics();
        assertThat(result.at("/overview/totalAppointments").asInt()).isEqualTo(1);
        assertThat(result.at("/overview/completedCount").asInt()).isZero();
        assertThat(result.at("/overview/estimatedRevenue").asInt()).isZero();
        assertThat(result.at("/insights/completionRate").asDouble()).isZero();
        assertThat(result.get("invoices").size()).isZero();
        assertRating(0, null);
    }

    private void assertSameStatistics(JsonNode before, JsonNode after) {
        // recentAppointments is left out on purpose: it shows the new status.
        for (String field : List.of("overview", "insights", "dailyRevenue", "topServices", "topPets", "invoices",
                "taxAmount", "grandTotal")) {
            assertThat(after.get(field)).as(field).isEqualTo(before.get(field));
        }
    }

    /** The public profile, the owner's review page and the overview tab must agree. */
    private void assertRating(int count, Double average) throws Exception {
        for (JsonNode source : List.of(
                read(mvc.perform(get("/api/shops/" + shop))),
                read(mvc.perform(get("/api/owner/shops/" + shop + "/reviews").cookie(owner))),
                analytics().get("overview"))) {
            assertThat(source.get("reviewCount").asInt()).isEqualTo(count);
            if (average == null) assertThat(source.get("averageRating").isNull()).isTrue();
            else assertThat(source.get("averageRating").asDouble()).isEqualTo(average);
        }
    }

    private String completeVisit() throws Exception {
        String at = LocalDate.now(SHOP_ZONE).plusDays(2) + "T10:00:00+07:00";
        String id = read(mvc.perform(body(post("/api/me/appointments").cookie(customer), Map.of(
                "shopId", shop, "petId", pet, "serviceIds", List.of(service), "scheduledAt", at,
                "customer", "Khách kiểm thử", "phone", "0901234567", "notes", "")))
                .andExpect(status().isCreated())).get("id").asString();
        change(id, "CONFIRM").andExpect(status().isOk());
        change(id, "RECEIVE").andExpect(status().isOk());
        jdbc.update("UPDATE appointments SET scheduled_at=now()+interval '15 minutes' WHERE id=?::uuid", id);
        change(id, "START").andExpect(status().isOk());
        returnPet(id).andExpect(status().isConflict());
        mvc.perform(body(post("/api/shop/appointments/" + id + "/complete").cookie(owner), Map.of("performed", "Đã tắm")))
                .andExpect(status().isNoContent());
        return id;
    }

    private String insertVisit(String status, int daysAhead) {
        return jdbc.queryForObject("""
                INSERT INTO appointments(user_id,pet_id,service_id,scheduled_at,status)
                VALUES (?,?,?,now()+make_interval(days => ?),?) RETURNING id::text
                """, String.class, customerId, pet, service, daysAhead, status);
    }

    private void insertReview(String visit, int rating) {
        jdbc.update("INSERT INTO reviews(appointment_id,user_id,shop_id,rating,comment) VALUES (?::uuid,?,?,?,'')",
                visit, customerId, shop, rating);
    }

    private ResultActions returnPet(String id) throws Exception {
        return change(id, "COMPLETE_RETURN");
    }

    private ResultActions change(String id, String action) throws Exception {
        return mvc.perform(body(patch("/api/owner/shops/" + shop + "/appointments/" + id).cookie(owner), Map.of("action", action)));
    }

    private ResultActions postReview(String visit, int rating) throws Exception {
        return mvc.perform(body(post(reviewPath(visit)).cookie(customer),
                Map.of("shopId", shop, "rating", rating, "comment", "Tốt")));
    }

    private static String reviewPath(String visit) {
        return "/api/me/appointments/" + visit + "/review";
    }

    private JsonNode analytics() throws Exception {
        LocalDate today = LocalDate.now(SHOP_ZONE);
        return analytics(today.minusDays(30), today.plusDays(30));
    }

    private JsonNode analytics(LocalDate day) throws Exception {
        return analytics(day, day);
    }

    private JsonNode analytics(LocalDate from, LocalDate to) throws Exception {
        return read(mvc.perform(get("/api/owner/shops/" + shop + "/analytics").cookie(owner)
                .param("from", from.toString()).param("to", to.toString())).andExpect(status().isOk()));
    }

    private Cookie login(String name) throws Exception {
        String password = UUID.randomUUID() + "Aa1!";
        mvc.perform(body(post("/api/auth/register"),
                Map.of("email", name + "@example.test", "password", password, "fullName", name)))
                .andExpect(status().isCreated());
        return mvc.perform(body(post("/api/auth/login"), Map.of("email", name + "@example.test", "password", password)))
                .andExpect(status().isOk()).andReturn().getResponse().getCookie("pawtner_session");
    }

    private UUID userId(String name) {
        return jdbc.queryForObject("SELECT id FROM users WHERE email=?", UUID.class, name + "@example.test");
    }

    private MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder request, Object body) {
        return request.contentType("application/json").content(json.writeValueAsString(body));
    }

    private JsonNode read(ResultActions response) {
        return json.readTree(response.andReturn().getResponse().getContentAsByteArray());
    }
}
