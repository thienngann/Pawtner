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
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Supplier;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = "pawtner.vietmap.services-key=")
class ShopCommerceWorkflowTest {
    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    @Autowired WebApplicationContext context;
    @Autowired ObjectMapper json;

    private String schema;
    private Flyway flyway;
    private MockMvc mvc;
    private Cookie owner;
    private Cookie otherOwner;
    private Cookie customer;
    private Cookie otherCustomer;
    private UUID shop;
    private UUID otherShop;
    private UUID hiddenShop;
    private UUID pet;

    @BeforeEach
    void setup() throws Exception {
        schema = "shop_commerce_test_" + UUID.randomUUID().toString().replace("-", "");
        flyway = Flyway.configure().dataSource(dataSource).defaultSchema(schema).cleanDisabled(false).load();
        flyway.migrate();
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
        owner = login("owner", true);
        otherOwner = login("other-owner", true);
        customer = login("customer", false);
        otherCustomer = login("other-customer", false);
        shop = shop("owner", true);
        otherShop = shop("other-owner", true);
        hiddenShop = shop("owner", false);
        pet = inSchema(() -> jdbc.queryForObject("""
                INSERT INTO pets(user_id,name) SELECT id,'Miu' FROM users WHERE email='customer@example.test' RETURNING id
                """, UUID.class));
    }

    @AfterEach
    void removeOnlyTheTestSchema() {
        if (flyway != null) flyway.clean();
    }

    @Test
    void upgradesThePreviouslyAppliedV14WithoutLosingBookingAndReplyData() {
        String legacySchema = "shop_upgrade_test_" + UUID.randomUUID().toString().replace("-", "");
        var legacy = Flyway.configure().dataSource(dataSource).defaultSchema(legacySchema)
                .target("14").cleanDisabled(false).load();
        try {
            legacy.migrate();
            inSchema(legacySchema, () -> {
                var version = jdbc.queryForMap("""
                        SELECT script,checksum FROM flyway_schema_history WHERE version='14' AND success
                        """);
                assertThat(version).containsEntry("script", "V14__service_booking_and_review_details.sql")
                        .containsEntry("checksum", -867628232);
                jdbc.update("""
                        WITH fixture_user AS (
                            INSERT INTO users (email,password_hash,full_name,role,username)
                            VALUES ('legacy@example.test','fixture-only','Khách cũ','USER','legacy_fixture') RETURNING id
                        ), fixture_pet AS (
                            INSERT INTO pets (user_id,name) SELECT id,'Miu' FROM fixture_user RETURNING id,user_id
                        ), fixture_shop AS (
                            INSERT INTO shops (owner_id,name) SELECT id,'Cửa hàng cũ' FROM fixture_user RETURNING id
                        ), fixture_service AS (
                            INSERT INTO services (shop_id,name,price,duration_minutes)
                            SELECT id,'Dịch vụ cũ',120000,45 FROM fixture_shop RETURNING id,shop_id,name,price,duration_minutes
                        ), fixture_appointment AS (
                            INSERT INTO appointments (user_id,pet_id,service_id,scheduled_at,status,contact_name,contact_phone,
                                cancellation_reason,cancellation_message,suggested_slot,reschedule_reason)
                            SELECT p.user_id,p.id,s.id,now(),'COMPLETED','Liên hệ cũ','0901234567',
                                'Lý do cũ','Tin nhắn cũ','14:00','Đổi giờ cũ'
                            FROM fixture_pet p CROSS JOIN fixture_service s RETURNING id,user_id,service_id
                        ), fixture_snapshot AS (
                            INSERT INTO appointment_services (appointment_id,service_id,position,name,price,duration_minutes)
                            SELECT a.id,s.id,0,s.name,s.price,s.duration_minutes
                            FROM fixture_appointment a JOIN fixture_service s ON s.id=a.service_id
                        )
                        INSERT INTO reviews (shop_id,user_id,appointment_id,rating,comment,reply,replied_at,reply_updated_at)
                        SELECT s.shop_id,a.user_id,a.id,4,'Đánh giá cũ','Phản hồi cũ',now()-interval '2 days',now()-interval '1 day'
                        FROM fixture_appointment a JOIN fixture_service s ON s.id=a.service_id
                        """);
                return null;
            });
            var upgrade = Flyway.configure().dataSource(dataSource).defaultSchema(legacySchema).load();
            assertThat(upgrade.migrate().migrationsExecuted).isPositive();
            inSchema(legacySchema, () -> {
                assertThat(jdbc.queryForMap("""
                        SELECT reply,updated_at=created_at AS review_timestamp_set,
                            reply_updated_at-replied_at=interval '1 day' AS reply_timestamps_preserved
                        FROM verified_shop_reviews
                        """)).containsEntry("reply", "Phản hồi cũ").containsEntry("review_timestamp_set", true)
                        .containsEntry("reply_timestamps_preserved", true);
                assertThat(jdbc.queryForMap("""
                        SELECT a.contact_name,a.contact_phone,a.cancellation_reason,a.cancellation_message,a.suggested_slot,
                            a.reschedule_reason,i.name,i.price,i.duration_minutes
                        FROM appointments a JOIN appointment_services i ON i.appointment_id=a.id
                        """)).containsEntry("contact_name", "Liên hệ cũ").containsEntry("contact_phone", "0901234567")
                        .containsEntry("cancellation_reason", "Lý do cũ").containsEntry("cancellation_message", "Tin nhắn cũ")
                        .containsEntry("suggested_slot", "14:00").containsEntry("reschedule_reason", "Đổi giờ cũ")
                        .containsEntry("name", "Dịch vụ cũ").containsEntry("duration_minutes", 45);
                assertThat(jdbc.queryForObject("SELECT price FROM appointment_services", java.math.BigDecimal.class))
                        .isEqualByComparingTo("120000");
                return null;
            });
        } finally {
            legacy.clean();
        }
    }

    @Test
    void managesServicesAndPreservesMultipleBookedServiceSnapshots() throws Exception {
        assertThat(perform(get(catalog(shop))).andReturn().getResponse().getStatus()).isEqualTo(401);
        perform(get(catalog(shop)).cookie(customer)).andExpect(status().isForbidden());
        perform(get(catalog(shop)).cookie(owner)).andExpect(jsonPath("$.length()").value(0));
        perform(get(publicShop(shop))).andExpect(jsonPath("$.services.length()").value(0))
                .andExpect(jsonPath("$.reviews.length()").value(0));
        var first = addService(shop, owner, "Tắm", 120000, 45);
        var second = addService(shop, owner, "Cắt móng", 50000, 20);
        var hidden = addService(hiddenShop, owner, "Dịch vụ riêng", 0, 30);
        perform(get(publicShop(hiddenShop))).andExpect(status().isNotFound());
        perform(body(post("/api/me/appointments").cookie(customer), booking(hiddenShop, "10:00", hidden)))
                .andExpect(status().isConflict());
        perform(body(post(catalog(shop)).cookie(owner), service("Giá âm", -1, 15))).andExpect(status().isBadRequest());
        perform(body(post(catalog(shop)).cookie(owner), service("Giá lỗi", "abc", 15))).andExpect(status().isBadRequest());
        for (Object invalid : List.of(0, -5, 1.5, "abc")) {
            perform(body(post(catalog(shop)).cookie(owner), service("Thời lượng lỗi", 0, invalid)))
                    .andExpect(status().isBadRequest());
        }
        perform(body(post(catalog(shop)).cookie(owner), service("  ", 0, 15))).andExpect(status().isBadRequest());
        perform(body(patch(catalog(shop) + "/" + first).cookie(otherOwner), service("X", 0, 1)))
                .andExpect(status().isNotFound());
        perform(body(patch(catalog(otherShop) + "/" + first).cookie(otherOwner), service("X", 0, 1)))
                .andExpect(status().isNotFound());
        perform(get(publicShop(shop))).andExpect(jsonPath("$.services.length()").value(2));

        String appointment = book(shop, "10:00", first, second);
        perform(body(post("/api/me/appointments").cookie(customer), booking(shop, "10:30", second)))
                .andExpect(status().isConflict());
        perform(body(patch(catalog(shop) + "/" + first).cookie(owner), service("Tên mới", 400000, 120)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Tên mới"));
        String stop = catalog(shop) + "/" + first + "/deactivate";
        perform(patch(stop).cookie(owner)).andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
        perform(patch(stop).cookie(owner)).andExpect(status().isOk());
        perform(get(publicShop(shop))).andExpect(jsonPath("$.services.length()").value(1))
                .andExpect(jsonPath("$.services[0].id").value(second));
        perform(body(post("/api/me/appointments").cookie(customer), booking(shop, "13:00", first)))
                .andExpect(status().isConflict());
        perform(get("/api/me/appointments").cookie(customer))
                .andExpect(jsonPath("$[0].id").value(appointment))
                .andExpect(jsonPath("$[0].services.length()").value(2))
                .andExpect(jsonPath("$[0].services[0].name").value("Tắm"))
                .andExpect(jsonPath("$[0].services[0].price").value(120000))
                .andExpect(jsonPath("$[0].services[0].durationMinutes").value(45));
        String visit = ownerPath(shop) + "/appointments/" + appointment;
        perform(body(patch(visit).cookie(owner), Map.of("action", "MOVE", "scheduledAt", time("14:00"), "reason", "Đổi giờ")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.services[0].id").value(first));
        complete(appointment);

        String reopen = catalog(shop) + "/" + first + "/reactivate";
        perform(patch(reopen).cookie(customer)).andExpect(status().isForbidden());
        perform(patch(reopen).cookie(otherOwner)).andExpect(status().isNotFound());
        var reopened = read(perform(patch(reopen).cookie(owner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true)));
        perform(patch(reopen).cookie(owner)).andExpect(status().isOk())
                .andExpect(jsonPath("$.updatedAt").value(reopened.get("updatedAt").asString()));
        perform(get(publicShop(shop))).andExpect(jsonPath("$.services.length()").value(2));
        perform(body(post("/api/me/appointments").cookie(customer), booking(shop, "16:00", first)))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.services[0].price").value(400000));
    }

    @Test
    void limitsReviewsToCompletedOwnedVisitsAndPublishesReplyAndUpdatedAverage() throws Exception {
        String service = addService(shop, owner, "Tắm", 120000, 30);
        String appointment = book(shop, "10:00", service);
        String cancelled = book(shop, "12:00", service);
        perform(body(patch("/api/me/appointments/" + cancelled).cookie(customer), Map.of("action", "CANCEL", "reason", "Bận",
                "message", "Đổi ngày khác", "suggestedSlot", "14:00")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.cancellation.reason").value("Bận"))
                .andExpect(jsonPath("$.cancellation.message").value("Đổi ngày khác"))
                .andExpect(jsonPath("$.cancellation.suggestedSlot").value("14:00"));
        var payload = Map.of("shopId", shop, "rating", 5, "comment", "Rất tốt");
        perform(body(post(review(cancelled)).cookie(customer), payload)).andExpect(status().isConflict());
        perform(body(post(review(appointment)).cookie(customer), payload)).andExpect(status().isConflict());
        perform(body(post(review(appointment)), payload)).andExpect(status().isUnauthorized());
        complete(appointment);
        perform(body(post(review(appointment)).cookie(otherCustomer), payload)).andExpect(status().isNotFound());
        perform(body(post(review(appointment)).cookie(customer), Map.of("shopId", otherShop, "rating", 5, "comment", "")))
                .andExpect(status().isBadRequest());
        for (Object rating : List.of(0, 6, 4.5)) {
            perform(body(post(review(appointment)).cookie(customer), Map.of("shopId", shop, "rating", rating, "comment", "")))
                    .andExpect(status().isBadRequest());
        }
        var created = read(perform(body(post(review(appointment)).cookie(customer), payload)).andExpect(status().isCreated()));
        String reviewId = created.get("id").asString();
        perform(get(review(appointment)).cookie(customer)).andExpect(jsonPath("$.id").value(reviewId));
        perform(body(post(review(appointment)).cookie(customer), payload)).andExpect(status().isConflict());
        perform(body(patch(review(appointment)).cookie(otherCustomer), Map.of("rating", 1, "comment", "x")))
                .andExpect(status().isNotFound());

        String reply = ownerPath(shop) + "/reviews/" + reviewId + "/reply";
        perform(body(post(reply).cookie(otherOwner), Map.of("content", "Không hợp lệ"))).andExpect(status().isNotFound());
        perform(body(post(reply).cookie(owner), Map.of("content", "  "))).andExpect(status().isBadRequest());
        var posted = read(perform(body(post(reply).cookie(owner), Map.of("content", "Cảm ơn!"))).andExpect(status().isCreated()));
        perform(body(post(reply).cookie(owner), Map.of("content", "Trùng"))).andExpect(status().isConflict());
        perform(body(patch(reply).cookie(owner), Map.of("content", "Hẹn gặp lại!")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.createdAt").value(posted.get("createdAt").asString()));
        perform(body(patch(review(appointment)).cookie(customer), Map.of("rating", 3, "comment", "Đã sửa")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.id").value(reviewId))
                .andExpect(jsonPath("$.createdAt").value(created.get("createdAt").asString()));

        perform(get(publicShop(shop)).param("page", "0").param("size", "1")).andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewCount").value(1)).andExpect(jsonPath("$.averageRating").value(3.0))
                .andExpect(jsonPath("$.reviews[0].replyContent").value("Hẹn gặp lại!"))
                .andExpect(jsonPath("$.reviews[0].replyCreatedAt").isString())
                .andExpect(jsonPath("$.reviews[0].replyUpdatedAt").isString())
                .andExpect(jsonPath("$.reviews[0].updatedAt").isString())
                .andExpect(jsonPath("$.reviews[0].email").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.reviews[0].phone").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.reviews[0].petName").doesNotHaveJsonPath())
                .andExpect(jsonPath("$.reviews[0].appointmentId").doesNotHaveJsonPath());
        String secondVisit = book(shop, "15:00", service);
        complete(secondVisit);
        perform(body(post(review(secondVisit)).cookie(customer), Map.of("shopId", shop, "rating", 5, "comment", "Dịch vụ tốt")))
                .andExpect(status().isCreated());
        String reviews = ownerPath(shop) + "/reviews";
        perform(get(reviews).cookie(owner).param("reply", "REPLIED").param("rating", "3").param("search", "Đã sửa"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.reviewCount").value(2))
                .andExpect(jsonPath("$.repliedCount").value(1)).andExpect(jsonPath("$.recentCount").value(2))
                .andExpect(jsonPath("$.matchedCount").value(1))
                .andExpect(jsonPath("$.ratingCounts[0]").value(1)).andExpect(jsonPath("$.ratingCounts[2]").value(1))
                .andExpect(jsonPath("$.items[0].petName").value("Miu")).andExpect(jsonPath("$.items[0].serviceName").value("Tắm"))
                .andExpect(jsonPath("$.items[0].replyContent").value("Hẹn gặp lại!"));
        perform(get(reviews).cookie(owner).param("size", "1").param("order", "OLDEST"))
                .andExpect(jsonPath("$.hasMore").value(true)).andExpect(jsonPath("$.items[0].id").value(reviewId));
        perform(get(reviews).cookie(owner).param("reply", "PENDING").param("search", "dịch vụ"))
                .andExpect(jsonPath("$.matchedCount").value(1)).andExpect(jsonPath("$.items[0].rating").value(5));
        perform(get(reviews).cookie(otherOwner)).andExpect(status().isNotFound());
        inSchema(() -> jdbc.update("UPDATE shops SET approved_at=NULL,activated_at=NULL WHERE id=?", shop));
        perform(get(publicShop(shop))).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.averageRating").doesNotHaveJsonPath()).andExpect(jsonPath("$.reviews").doesNotHaveJsonPath());
    }

    @Test
    void serializesReviewReplyAndServiceDeactivationRaces() throws Exception {
        String service = addService(shop, owner, "Spa", 50000, 30);
        String appointment = book(shop, "10:00", service);
        complete(appointment);
        var reviewStatuses = race(() -> http(body(post(review(appointment)).cookie(customer),
                Map.of("shopId", shop, "rating", 4, "comment", "Tốt"))),
                () -> http(body(post(review(appointment)).cookie(customer), Map.of("shopId", shop, "rating", 4, "comment", ""))));
        assertThat(reviewStatuses).containsExactlyInAnyOrder(201, 409);
        String reviewId = read(perform(get(review(appointment)).cookie(customer))).get("id").asString();
        String reply = ownerPath(shop) + "/reviews/" + reviewId + "/reply";
        assertThat(race(() -> http(body(post(reply).cookie(owner), Map.of("content", "Cảm ơn"))),
                () -> http(body(post(reply).cookie(owner), Map.of("content", "Hẹn gặp lại"))))).containsExactlyInAnyOrder(201, 409);

        var bookingRace = race(() -> http(body(post("/api/me/appointments").cookie(customer), booking(shop, "14:00", service))),
                () -> http(patch(catalog(shop) + "/" + service + "/deactivate").cookie(owner)));
        assertThat(bookingRace.get(0)).isIn(201, 409);
        assertThat(bookingRace.get(1)).isEqualTo(200);
        perform(body(post("/api/me/appointments").cookie(customer), booking(shop, "16:00", service)))
                .andExpect(status().isConflict());
        perform(get(review(appointment)).cookie(customer)).andExpect(status().isOk());
    }

    private Cookie login(String name, boolean isOwner) throws Exception {
        String email = name + "@example.test";
        String testPassword = UUID.randomUUID().toString() + "a1!";
        perform(body(post("/api/auth/register"), Map.of("email", email, "password", testPassword, "fullName", name)))
                .andExpect(status().isCreated());
        if (isOwner) inSchema(() -> jdbc.update("UPDATE users SET role='SHOP_OWNER' WHERE email=?", email));
        return perform(body(post("/api/auth/login"), Map.of("email", email, "password", testPassword)))
                .andExpect(status().isOk()).andReturn().getResponse().getCookie("pawtner_session");
    }

    private UUID shop(String name, boolean published) {
        UUID id = inSchema(() -> jdbc.queryForObject("""
                INSERT INTO shops(owner_id,name,approved_at,activated_at)
                SELECT id,'Cửa hàng kiểm thử',CASE WHEN ? THEN now() END,CASE WHEN ? THEN now() END
                FROM users WHERE email=? RETURNING id
                """, UUID.class, published, published, name + "@example.test"));
        inSchema(() -> jdbc.update("""
                INSERT INTO shop_weekly_hours(shop_id,iso_day,opens,closes)
                SELECT ?, day, '08:00'::time, '20:00'::time FROM generate_series(1,7) day
                """, id));
        return id;
    }

    private String addService(UUID id, Cookie session, String name, int price, int duration) throws Exception {
        var response = perform(body(post(catalog(id)).cookie(session), service(name, price, duration)));
        var actual = response.andReturn().getResponse();
        assertThat(actual.getStatus()).as("%s %s", actual.getContentAsString(), response.andReturn().getResolvedException()).isEqualTo(201);
        return read(response).get("id").asString();
    }

    private Map<String, Object> service(String name, Object price, Object duration) {
        return Map.of("name", name, "price", price, "durationMinutes", duration, "description", "Chăm sóc thú cưng");
    }

    private String book(UUID shopId, String at, String... serviceIds) throws Exception {
        return read(perform(body(post("/api/me/appointments").cookie(customer), booking(shopId, at, serviceIds)))
                .andExpect(status().isCreated())).get("id").asString();
    }

    private Map<String, Object> booking(UUID shopId, String at, String... serviceIds) {
        return Map.of("shopId", shopId, "petId", pet, "serviceIds", List.of(serviceIds),
                "scheduledAt", time(at), "customer", "Khách kiểm thử", "phone", "0901234567", "notes", "");
    }

    private static String time(String at) {
        return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(2) + "T" + at + ":00+07:00";
    }

    private void complete(String id) throws Exception {
        String visit = ownerPath(shop) + "/appointments/" + id;
        perform(body(patch(visit).cookie(owner), Map.of("action", "CONFIRM"))).andExpect(status().isOk());
        inSchema(() -> jdbc.update("UPDATE appointments SET scheduled_at=now()+interval '15 minutes' WHERE id=?::uuid", id));
        perform(body(patch(visit).cookie(owner), Map.of("action", "START"))).andExpect(status().isOk());
        perform(body(put("/api/shop/appointments/" + id + "/result").cookie(owner), Map.of("performed", "Đã chăm sóc")))
                .andExpect(status().isNoContent());
        perform(post("/api/shop/appointments/" + id + "/complete").cookie(owner)).andExpect(status().isNoContent());
    }

    private static String ownerPath(UUID id) { return "/api/owner/shops/" + id; }
    private static String catalog(UUID id) { return ownerPath(id) + "/services"; }
    private static String publicShop(UUID id) { return "/api/shops/" + id; }
    private static String review(String id) { return "/api/me/appointments/" + id + "/review"; }

    private MockHttpServletRequestBuilder body(MockHttpServletRequestBuilder request, Object body) {
        return request.contentType("application/json").content(json.writeValueAsString(body));
    }

    private JsonNode read(ResultActions response) {
        return json.readTree(response.andReturn().getResponse().getContentAsByteArray());
    }

    private int http(RequestBuilder request) {
        return perform(request).andReturn().getResponse().getStatus();
    }

    private ResultActions perform(RequestBuilder request) {
        return new TransactionTemplate(transactions).execute(status -> {
            jdbc.execute("SET LOCAL search_path TO " + schema);
            try {
                var result = mvc.perform(request);
                if (result.andReturn().getResponse().getStatus() >= 400) status.setRollbackOnly();
                return result;
            } catch (Exception ex) {
                throw new AssertionError(ex);
            }
        });
    }

    private <T> T inSchema(Supplier<T> action) {
        return inSchema(schema, action);
    }

    private <T> T inSchema(String testSchema, Supplier<T> action) {
        return new TransactionTemplate(transactions).execute(status -> {
            jdbc.execute("SET LOCAL search_path TO " + testSchema);
            return action.get();
        });
    }

    private static List<Integer> race(Callable<Integer> first, Callable<Integer> second) throws Exception {
        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var left = pool.submit(() -> { start.await(); return first.call(); });
            var right = pool.submit(() -> { start.await(); return second.call(); });
            start.countDown();
            return List.of(left.get(15, TimeUnit.SECONDS), right.get(15, TimeUnit.SECONDS));
        }
    }
}
