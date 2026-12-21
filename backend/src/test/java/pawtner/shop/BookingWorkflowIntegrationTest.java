package pawtner.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;
import pawtner.auth.TestSessions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest
@ActiveProfiles("dev")
class BookingWorkflowIntegrationTest {
    private static final String OWNER_EMAIL = "owner@pawtner.demo";
    private static final String CUSTOMER_EMAIL = "user@pawtner.demo";
    private static final String OTHER_CUSTOMER_EMAIL = "bao-tram@pawtner.demo";
    private static final UUID OWNER_ID = UUID.fromString("00000000-0000-4000-8000-000000000102");
    private static final UUID CUSTOMER_ID = UUID.fromString("00000000-0000-4000-8000-000000000101");
    private static final UUID OTHER_CUSTOMER_ID = UUID.fromString("00000000-0000-4000-8000-000000000104");
    private static final UUID CUSTOMER_PET_ID = UUID.fromString("00000000-0000-4000-8000-000000000201");
    private static final UUID OTHER_PET_ID = UUID.fromString("00000000-0000-4000-8000-000000000203");
    private static final UUID ADMIN_ID = UUID.fromString("00000000-0000-4000-8000-000000000103");
    private static final String ADMIN_EMAIL = "admin@pawtner.demo";

    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    @Autowired ObjectMapper json;
    @Autowired AppointmentEventService events;

    private MockMvc mvc;
    private Cookie ownerCookie;
    private Cookie customerCookie;
    private Cookie otherCustomerCookie;
    private Cookie adminCookie;

    @BeforeEach
    void setUp() throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
        ownerCookie = TestSessions.demoLogin(mvc, OWNER_EMAIL);
        customerCookie = TestSessions.demoLogin(mvc, CUSTOMER_EMAIL);
        otherCustomerCookie = TestSessions.demoLogin(mvc, OTHER_CUSTOMER_EMAIL);
        adminCookie = TestSessions.demoLogin(mvc, ADMIN_EMAIL);
    }

    @Test
    void usesPriceSnapshotsAndCompletionDatesForTaxedRevenue() throws Exception {
        UUID shopId = UUID.randomUUID();
        UUID priced = UUID.randomUUID();
        UUID unpriced = UUID.randomUUID();
        try {
            jdbc.update("""
                    INSERT INTO shops (id, owner_id, name, approved_at, activated_at, opening_hours)
                    VALUES (?, ?, 'Shop kiểm thử doanh thu', now(), now(), '08:00 - 20:00')
                    """, shopId, OWNER_ID);
            jdbc.update("""
                    INSERT INTO services (id, shop_id, name, price, duration_minutes, active)
                    VALUES (?, ?, 'Có giá', 100000, 30, true), (?, ?, 'Báo giá', NULL, 30, true)
                    """, priced, shopId, unpriced, shopId);
            var first = mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, priced, slot(2, "10:00"))))
                    .andExpect(status().isCreated()).andExpect(jsonPath("$.totalPrice").value(100000))
                    .andExpect(jsonPath("$.priceKnown").value(true)).andReturn();
            var second = mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, unpriced, slot(2, "11:00"))))
                    .andExpect(status().isCreated()).andExpect(jsonPath("$.priceKnown").value(false))
                    .andExpect(jsonPath("$.totalPrice").value(org.hamcrest.Matchers.nullValue())).andReturn();
            jdbc.update("UPDATE services SET price=200000 WHERE id=?", priced);
            UUID firstId = UUID.fromString(readJson(first).get("id").asString());
            UUID secondId = UUID.fromString(readJson(second).get("id").asString());
            jdbc.update("UPDATE appointments SET status='COMPLETED', completed_at=now() WHERE id IN (?,?)", firstId, secondId);
            mvc.perform(jsonBody(patch("/api/owner/shops/" + shopId + "/tax-rate").cookie(ownerCookie),
                    Map.of("taxRate", 10))).andExpect(status().isOk()).andExpect(jsonPath("$.taxRate").value(10));
            String today = LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).toString();
            mvc.perform(get("/api/owner/shops/" + shopId + "/analytics").cookie(ownerCookie)
                    .param("from", today).param("to", today))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.overview.estimatedRevenue").value(100000))
                    .andExpect(jsonPath("$.overview.unpricedCount").value(1))
                    .andExpect(jsonPath("$.taxAmount").value(10000))
                    .andExpect(jsonPath("$.grandTotal").value(110000));
        } finally {
            cleanupShop(shopId);
        }
    }

    @Test
    void exposesOnlyBusyIntervalsAndAllowsLongStayWithinOpeningHours() throws Exception {
        UUID shopId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        try {
            jdbc.update("""
                    INSERT INTO shops (id, owner_id, name, approved_at, activated_at, opening_hours)
                    VALUES (?, ?, 'Khách sạn kiểm thử', now(), now(), '08:00 - 20:00')
                    """, shopId, OWNER_ID);
            jdbc.update("""
                    INSERT INTO services (id, shop_id, name, price, duration_minutes, active, ignore_opening_hours)
                    VALUES (?, ?, 'Lưu trú qua đêm', 350000, 1440, true, true)
                    """, serviceId, shopId);
            mvc.perform(jsonBody(post("/api/me/appointments").cookie(ownerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, serviceId, slot(2, "10:15"))))
                    .andExpect(status().isBadRequest());
            mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, serviceId, slot(2, "10:15"))))
                    .andExpect(status().isCreated());
            mvc.perform(jsonBody(post("/api/me/appointments").cookie(otherCustomerCookie),
                    bookingBody(shopId, OTHER_PET_ID, serviceId, slot(2, "11:00"))))
                    .andExpect(status().isConflict());
            mvc.perform(get("/api/shops/" + shopId + "/busy-slots").cookie(customerCookie)
                    .param("from", slot(2, "10:15").substring(0, 10))
                    .param("to", slot(2, "10:15").substring(0, 10)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.length()").value(1))
                    .andExpect(jsonPath("$[0].start").exists())
                    .andExpect(jsonPath("$[0].end").exists())
                    .andExpect(jsonPath("$[0].customer").doesNotExist());
            mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, serviceId, slot(3, "10:16"))))
                    .andExpect(status().isBadRequest());
        } finally {
            cleanupShop(shopId);
        }
    }

    @Test
    void preventsConcurrentOverlapValidatesConstraintsReschedulesAndReleasesOnCancel() throws Exception {
        UUID shopId = UUID.randomUUID();
        UUID activeServiceId = UUID.randomUUID();
        UUID inactiveServiceId = UUID.randomUUID();
        try {
            jdbc.update("""
                    INSERT INTO shops (id, owner_id, name, approved_at, activated_at, opening_hours)
                    VALUES (?, ?, 'Shop Kiểm Thử Đồng Thời', now(), now(), '08:00 - 20:00')
                    """, shopId, OWNER_ID);
            jdbc.update("""
                    INSERT INTO shop_weekly_hours (shop_id, iso_day, opens, closes)
                    SELECT ?, d, '08:00'::time, '20:00'::time FROM generate_series(1,7) d
                    """, shopId);
            jdbc.update("""
                    INSERT INTO services (id, shop_id, name, price, duration_minutes, active)
                    VALUES (?, ?, 'Tắm spa', 150000, 60, true),
                           (?, ?, 'Dịch vụ tắt', 100000, 30, false)
                    """, activeServiceId, shopId, inactiveServiceId, shopId);

            // Rejects pet owned by another user, inactive service, and outside opening hours.
            mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, OTHER_PET_ID, activeServiceId, slot(2, "10:00"))))
                    .andExpect(status().isBadRequest());
            mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, inactiveServiceId, slot(2, "10:00"))))
                    .andExpect(status().isConflict());
            mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, activeServiceId, slot(2, "19:30"))))
                    .andExpect(status().isBadRequest());

            // Two concurrent requests for the exact same time slot must NOT create overlapping bookings.
            List<Integer> raceStatuses = race(
                    () -> mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                            bookingBody(shopId, CUSTOMER_PET_ID, activeServiceId, slot(2, "10:00"))))
                            .andReturn().getResponse().getStatus(),
                    () -> mvc.perform(jsonBody(post("/api/me/appointments").cookie(otherCustomerCookie),
                            bookingBody(shopId, OTHER_PET_ID, activeServiceId, slot(2, "10:30"))))
                            .andReturn().getResponse().getStatus());
            assertThat(raceStatuses).containsExactlyInAnyOrder(201, 409);

            UUID appointmentId = jdbc.queryForObject("""
                    SELECT a.id FROM appointments a JOIN services s ON s.id = a.service_id
                    WHERE s.shop_id = ?
                    """, UUID.class, shopId);
            assertThat(appointmentId).isNotNull();

            // Reschedule reuses overlap & opening-hours checks.
            MvcResult secondBook = mvc.perform(jsonBody(post("/api/me/appointments").cookie(otherCustomerCookie),
                    bookingBody(shopId, OTHER_PET_ID, activeServiceId, slot(2, "13:00"))))
                    .andExpect(status().isCreated()).andReturn();
            String secondId = readJson(secondBook).get("id").asString();

            mvc.perform(jsonBody(patch("/api/owner/shops/" + shopId + "/appointments/" + secondId).cookie(ownerCookie),
                    Map.of("action", "MOVE", "scheduledAt", slot(2, "10:30"), "reason", "Trùng lịch")))
                    .andExpect(status().isConflict());
            mvc.perform(jsonBody(patch("/api/owner/shops/" + shopId + "/appointments/" + secondId).cookie(ownerCookie),
                    Map.of("action", "MOVE", "scheduledAt", slot(2, "19:30"), "reason", "Ngoài giờ")))
                    .andExpect(status().isBadRequest());
            mvc.perform(jsonBody(patch("/api/owner/shops/" + shopId + "/appointments/" + secondId).cookie(ownerCookie),
                    Map.of("action", "MOVE", "scheduledAt", slot(2, "15:00"), "reason", "Khách yêu cầu")))
                    .andExpect(status().isOk());

            // Cancelling releases the original 13:00 slot and 15:00 slot.
            mvc.perform(jsonBody(patch("/api/me/appointments/" + secondId).cookie(otherCustomerCookie),
                    Map.of("action", "CANCEL", "reason", "Bận đột xuất")))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("CANCELLED_BY_CUSTOMER"));

            mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, activeServiceId, slot(2, "15:00"))))
                    .andExpect(status().isCreated());
        } finally {
            cleanupShop(shopId);
        }
    }

    @Test
    void deliversImageOnlyChatMessagesAndRestrictsAttachmentAccess() throws Exception {
        UUID shopId = UUID.randomUUID();
        try {
            jdbc.update("""
                    INSERT INTO shops (id, owner_id, name, approved_at, activated_at, opening_hours)
                    VALUES (?, ?, 'Shop Kiểm Thử Ảnh Chat', now(), now(), '08:00 - 20:00')
                    """, shopId, OWNER_ID);
            String convId = "shop:" + shopId + ":" + CUSTOMER_ID;
            byte[] image = Base64.getDecoder().decode(
                    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9LsAAAAASUVORK5CYII=");
            var upload = new MockMultipartFile("attachments", "pet.png", "image/png", image);

            var sent = readJson(mvc.perform(multipart("/api/chat/messages").file(upload)
                            .param("conversationId", shopId.toString()).cookie(customerCookie))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.text").value(""))
                    .andExpect(jsonPath("$.metadata.attachments[0].kind").value("image"))
                    .andReturn());
            String messageId = sent.get("id").asString();
            String attachmentId = sent.at("/metadata/attachments/0/id").asString();
            String attachmentPath = "/api/chat/attachments/" + attachmentId;

            mvc.perform(get("/api/chat/conversations").cookie(ownerCookie))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.id == '%s')].lastMessage.metadata.attachments[0].id", convId)
                            .value(org.hamcrest.Matchers.contains(attachmentId)));
            mvc.perform(get("/api/chat/messages").param("conversationId", convId).cookie(ownerCookie))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].metadata.attachments[0].id").value(attachmentId));
            mvc.perform(get(attachmentPath).cookie(ownerCookie))
                    .andExpect(status().isOk()).andExpect(content().contentType("image/png"))
                    .andExpect(content().bytes(image));
            mvc.perform(get(attachmentPath).cookie(otherCustomerCookie)).andExpect(status().isNotFound());

            mvc.perform(jsonBody(post("/api/chat/messages/recall").cookie(customerCookie),
                            Map.of("conversationId", convId, "messageId", messageId)))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/chat/messages").param("conversationId", convId).cookie(ownerCookie))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].removedForEveryone").value(true))
                    .andExpect(jsonPath("$[0].metadata.attachments").doesNotExist());
            mvc.perform(get(attachmentPath).cookie(ownerCookie)).andExpect(status().isNotFound());
        } finally {
            cleanupShop(shopId);
        }
    }

    @Test
    void enforcesPermissionsStateTransitionsSingleTransactionCompletionAndIdempotentOutbox() throws Exception {
        UUID shopId = UUID.randomUUID();
        UUID serviceId = UUID.randomUUID();
        try {
            jdbc.update("""
                    INSERT INTO shops (id, owner_id, name, approved_at, activated_at, opening_hours)
                    VALUES (?, ?, 'Shop Kiểm Thử Hoàn Tất', now(), now(), '08:00 - 20:00')
                    """, shopId, OWNER_ID);
            jdbc.update("""
                    INSERT INTO services (id, shop_id, name, price, duration_minutes, active)
                    VALUES (?, ?, 'Khám tổng quát', 200000, 30, true)
                    """, serviceId, shopId);

            MvcResult booked = mvc.perform(jsonBody(post("/api/me/appointments").cookie(customerCookie),
                    bookingBody(shopId, CUSTOMER_PET_ID, serviceId, slot(3, "09:00"))))
                    .andExpect(status().isCreated()).andReturn();
            UUID appointmentId = UUID.fromString(readJson(booked).get("id").asString());
            String convId = "shop:" + shopId + ":" + CUSTOMER_ID;

            // View permissions: customer & owner can view; unrelated customer & admin cannot.
            mvc.perform(get("/api/me/appointments").cookie(otherCustomerCookie))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.id == '%s')]", appointmentId).isEmpty());
            mvc.perform(get("/api/owner/shops/" + shopId + "/appointments").cookie(otherCustomerCookie))
                    .andExpect(status().isForbidden());
            mvc.perform(get("/api/owner/shops/" + shopId + "/appointments").cookie(ownerCookie))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].id").value(appointmentId.toString()));

            // Chat permissions: customer & owner can read; other customer & admin get 403 FORBIDDEN.
            mvc.perform(get("/api/chat/messages").param("conversationId", convId).cookie(otherCustomerCookie))
                    .andExpect(status().isForbidden());
            mvc.perform(get("/api/chat/messages").param("conversationId", convId).cookie(adminCookie))
                    .andExpect(status().isForbidden());
            mvc.perform(post("/api/chat/messages").param("conversationId", convId)
                    .contentType("application/json").content("{\"text\":\"Xen ngang\"}")
                    .cookie(otherCustomerCookie))
                    .andExpect(status().isForbidden());

            // Invalid state transitions rejected.
            String ownerApptPath = "/api/owner/shops/" + shopId + "/appointments/" + appointmentId;
            mvc.perform(jsonBody(patch("/api/me/appointments/" + appointmentId).cookie(customerCookie),
                    Map.of("action", "CONFIRM"))).andExpect(status().isBadRequest());
            mvc.perform(jsonBody(patch(ownerApptPath).cookie(ownerCookie), Map.of("action", "START")))
                    .andExpect(status().isConflict());
            mvc.perform(jsonBody(post("/api/shop/appointments/" + appointmentId + "/complete").cookie(ownerCookie),
                    Map.of("performed", "Chưa bắt đầu"))).andExpect(status().isConflict());

            // Confirm -> Start -> Customer cannot cancel IN_PROGRESS.
            mvc.perform(jsonBody(patch(ownerApptPath).cookie(ownerCookie), Map.of("action", "CONFIRM")))
                    .andExpect(status().isOk());
            mvc.perform(jsonBody(patch(ownerApptPath).cookie(ownerCookie), Map.of("action", "START")))
                    .andExpect(status().isOk());
            mvc.perform(jsonBody(patch("/api/me/appointments/" + appointmentId).cookie(customerCookie),
                    Map.of("action", "CANCEL", "reason", "Thử hủy")))
                    .andExpect(status().isConflict());

            // Complete + save care result in ONE transaction; retrying does NOT create duplicate history/notifications/chat.
            Map<String, Object> resultBody = Map.of("performed", "Khám tai và cắt móng", "findings", "Ổn định");
            mvc.perform(jsonBody(post("/api/shop/appointments/" + appointmentId + "/complete").cookie(ownerCookie), resultBody))
                    .andExpect(status().isNoContent());
            mvc.perform(jsonBody(post("/api/shop/appointments/" + appointmentId + "/complete").cookie(ownerCookie), resultBody))
                    .andExpect(status().isNoContent());

            mvc.perform(get("/api/me/pets/" + CUSTOMER_PET_ID + "/history").cookie(customerCookie))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.appointmentId == '%s')]", appointmentId).value(org.hamcrest.Matchers.hasSize(1)));

            // Verify both customer and owner chat views see the system messages containing appointmentId.
            mvc.perform(get("/api/chat/messages").param("conversationId", shopId.toString()).cookie(customerCookie))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.messageType == 'SYSTEM' && @.appointmentId == '%s')]", appointmentId)
                            .value(org.hamcrest.Matchers.hasSize(4)));
            mvc.perform(get("/api/chat/messages").param("conversationId", convId).cookie(ownerCookie))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.messageType == 'SYSTEM' && @.appointmentId == '%s')]", appointmentId)
                            .value(org.hamcrest.Matchers.hasSize(4)));

            // Simulate partial failure where notification succeeded on previous run but chat failed, then retry outbox twice.
            String completedKey = "appointment:" + appointmentId + ":COMPLETED";
            UUID outboxId = jdbc.queryForObject(
                    "SELECT id FROM appointment_event_outbox WHERE event_key = ?", UUID.class, completedKey);
            jdbc.update("DELETE FROM chat_messages WHERE conversation_id = ? AND event_key = ?", convId, completedKey);
            jdbc.update("UPDATE appointment_event_outbox SET chat_delivered_at = NULL WHERE id = ?", outboxId);

            events.deliverOutbox(outboxId);
            events.deliverOutbox(outboxId);

            Integer notifCount = jdbc.queryForObject(
                    "SELECT count(*) FROM notifications WHERE event_key = ?", Integer.class, completedKey);
            Integer chatCount = jdbc.queryForObject(
                    "SELECT count(*) FROM chat_messages WHERE conversation_id = ? AND event_key = ?",
                    Integer.class, convId, completedKey);
            assertThat(notifCount).isEqualTo(2); // 1 customer + 1 shop owner, NO duplicates
            assertThat(chatCount).isEqualTo(1);  // 1 system message, healed without duplicating notifications

            // Also simulate reverse partial failure (chat succeeded, notifications failed for one recipient), then retry.
            jdbc.update("DELETE FROM notifications WHERE user_id = ? AND event_key = ?", CUSTOMER_ID, completedKey);
            jdbc.update("UPDATE appointment_event_outbox SET notification_delivered_at = NULL WHERE id = ?", outboxId);

            events.deliverOutbox(outboxId);
            events.deliverOutbox(outboxId);

            assertThat(jdbc.queryForObject(
                    "SELECT count(*) FROM notifications WHERE event_key = ?", Integer.class, completedKey))
                    .isEqualTo(2);
            assertThat(jdbc.queryForObject(
                    "SELECT count(*) FROM chat_messages WHERE conversation_id = ? AND event_key = ?",
                    Integer.class, convId, completedKey))
                    .isEqualTo(1);
            // Verify third-party user never received notifications for this appointment.
            assertThat(jdbc.queryForObject(
                    "SELECT count(*) FROM notifications WHERE user_id = ? AND data->>'appointmentId' = ?",
                    Integer.class, OTHER_CUSTOMER_ID, appointmentId.toString()))
                    .isEqualTo(0);
        } finally {
            cleanupShop(shopId);
        }
    }

    private void cleanupShop(UUID shopId) {
        new TransactionTemplate(transactions).executeWithoutResult(status -> {
            jdbc.update("DELETE FROM notifications WHERE data->>'shopId' = ?", shopId.toString());
            jdbc.update("DELETE FROM chat_conversations WHERE shop_id = ?", shopId);
            jdbc.update("""
                    DELETE FROM appointment_services WHERE appointment_id IN (
                        SELECT a.id FROM appointments a JOIN services s ON s.id = a.service_id WHERE s.shop_id = ?
                    )
                    """, shopId);
            jdbc.update("""
                    DELETE FROM appointments WHERE service_id IN (
                        SELECT id FROM services WHERE shop_id = ?
                    )
                    """, shopId);
            jdbc.update("DELETE FROM services WHERE shop_id = ?", shopId);
            jdbc.update("DELETE FROM shop_weekly_hours WHERE shop_id = ?", shopId);
            jdbc.update("DELETE FROM shops WHERE id = ?", shopId);
        });
    }

    private static Map<String, Object> bookingBody(UUID shopId, UUID petId, UUID serviceId, String scheduledAt) {
        return Map.of(
                "shopId", shopId,
                "petId", petId,
                "serviceIds", List.of(serviceId),
                "scheduledAt", scheduledAt,
                "customer", "Khách Kiểm Thử",
                "phone", "0901234567",
                "notes", "Ghi chú");
    }

    private static String slot(int daysAhead, String time) {
        return LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).plusDays(daysAhead) + "T" + time + ":00+07:00";
    }

    private MockHttpServletRequestBuilder jsonBody(MockHttpServletRequestBuilder req, Object body) {
        return req.contentType("application/json").content(json.writeValueAsString(body));
    }

    private JsonNode readJson(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsByteArray());
    }

    private static List<Integer> race(Callable<Integer> first, Callable<Integer> second) throws Exception {
        var start = new CountDownLatch(1);
        try (var pool = Executors.newFixedThreadPool(2)) {
            var left = pool.submit(() -> {
                start.await();
                return first.call();
            });
            var right = pool.submit(() -> {
                start.await();
                return second.call();
            });
            start.countDown();
            return List.of(left.get(15, TimeUnit.SECONDS), right.get(15, TimeUnit.SECONDS));
        }
    }
}
