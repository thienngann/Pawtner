package pawtner.shop;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;
import java.util.Base64;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.RequestBuilder;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(properties = "pawtner.vietmap.services-key=")
class ShopRegistrationWorkflowTest {
    private static final String APPLICATIONS = "/api/shop-applications";
    private static final String ADMIN_APPLICATIONS = "/api/admin/shop-applications";
    private static final String ADMIN_UPDATES = "/api/admin/shop-update-requests";
    private static final byte[] PNG = Base64.getDecoder().decode(
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZJ0AAAAASUVORK5CYII=");
    private static final String DETAILS = """
            {"name":"Bông Pet Spa","category":"Pet shop","phone":"0901234567","address":"123 Nguyễn Đình Chiểu",
             "description":"Chăm sóc thú cưng","email":"contact@example.test",
             "lat":10.777,"lng":106.691,"opensAt":"08:00","closesAt":"18:00"}
            """;
    private static final ShopReviewData.Decision APPROVE = new ShopReviewData.Decision(ShopReviewData.Status.APPROVED, null);

    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    @Autowired WebApplicationContext context;
    @Autowired ObjectMapper json;
    @Autowired ShopApplications applications;

    private String schema;
    private Flyway flyway;
    private MockMvc mvc;
    private Cookie applicant;
    private Cookie stranger;
    private Cookie admin;
    private UUID applicantId;

    @BeforeEach
    void setup() throws Exception {
        schema = "shop_review_test_" + UUID.randomUUID().toString().replace("-", "");
        flyway = Flyway.configure().dataSource(dataSource).defaultSchema(schema).cleanDisabled(false).load();
        flyway.migrate();
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
        applicant = login("applicant");
        stranger = login("stranger");
        admin = login("reviewer");
        applicantId = inSchema(() -> jdbc.queryForObject("SELECT id FROM users WHERE email='applicant@example.test'", UUID.class));
    }

    @AfterEach
    void cleanup() {
        flyway.clean();
    }

    @Test
    void registersReviewsPublishesAndAppliesTheTwoKindsOfEdits() throws Exception {
        perform(get(APPLICATIONS + "/me")).andExpect(status().isUnauthorized());
        perform(get(ADMIN_APPLICATIONS).cookie(applicant)).andExpect(status().isForbidden());
        perform(get("/api/vietmap/autocomplete").param("text", "aa")).andExpect(status().isUnauthorized());
        perform(get("/api/vietmap/reverse").cookie(applicant).param("lat", "NaN").param("lng", "106")).andExpect(status().isBadRequest());
        perform(get("/api/vietmap/autocomplete").cookie(applicant).param("text", "aa")).andExpect(status().isServiceUnavailable());
        perform(submission(applicant, DETAILS, new MockMultipartFile("license", "payload.html", "image/png", new byte[] { 1, 2 })))
                .andExpect(status().isBadRequest());
        perform(submission(applicant, DETAILS.replace("10.777", "190"), file("license")))
                .andExpect(status().isBadRequest());

        JsonNode form = body(perform(submission(applicant, DETAILS, file("license"))).andExpect(status().isCreated()));
        String registration = form.get("id").asString();
        String license = form.at("/license/url").asString();
        String photo = form.at("/photos/0/url").asString();
        assertThat(form.get("status").asString()).isEqualTo("PENDING");
        perform(submission(applicant, DETAILS, file("license"))).andExpect(status().isConflict());
        perform(get(APPLICATIONS + "/me").cookie(stranger)).andExpect(jsonPath("$.length()").value(0));
        perform(get(APPLICATIONS + "/me").cookie(applicant)).andExpect(jsonPath("$[0].status").value("PENDING"));
        perform(get(ADMIN_APPLICATIONS).cookie(admin)).andExpect(jsonPath("$[0].id").value(registration));
        perform(get("/api/shops")).andExpect(jsonPath("$[?(@.name == 'Bông Pet Spa')]").isEmpty());
        perform(get(photo)).andExpect(status().isNotFound());
        perform(get(license).cookie(stranger)).andExpect(status().isNotFound());
        perform(get(license).cookie(admin)).andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.startsWith("attachment")))
                .andExpect(content().bytes(PNG));
        perform(decision(ADMIN_APPLICATIONS, registration, stranger, "APPROVED", "")).andExpect(status().isForbidden());
        perform(decision(ADMIN_APPLICATIONS, registration, admin, "REJECTED", "")).andExpect(status().isBadRequest());
        perform(decision(ADMIN_APPLICATIONS, registration, admin, "REJECTED", "Cần giấy phép mới")).andExpect(status().isOk());
        perform(get("/api/auth/session").cookie(applicant)).andExpect(jsonPath("$.user.role").value("USER"));
        perform(get(APPLICATIONS + "/me").cookie(applicant)).andExpect(jsonPath("$[0].status").value("REJECTED"));
        perform(get("/api/shops")).andExpect(jsonPath("$[?(@.name == 'Bông Pet Spa')]").isEmpty());

        String resubmitted = body(perform(submission(applicant, DETAILS, file("license"))).andExpect(status().isCreated())).get("id").asString();
        inSchema(() -> jdbc.update("INSERT INTO notification_preferences(user_id,in_app_enabled,system_enabled) VALUES (?,false,false)", applicantId));
        JsonNode approval = body(perform(decision(ADMIN_APPLICATIONS, resubmitted, admin, "APPROVED", "")).andExpect(status().isOk()));
        String shop = approval.get("shopId").asString();
        String publicPhoto = approval.at("/photos/0/url").asString();
        perform(get("/api/auth/session").cookie(applicant)).andExpect(jsonPath("$.user.role").value("SHOP_OWNER"));
        perform(get(APPLICATIONS + "/me").cookie(applicant)).andExpect(jsonPath("$[0].status").value("APPROVED"));
        perform(get("/api/notifications").cookie(applicant)).andExpect(jsonPath("$.items.length()").value(2));
        perform(decision(ADMIN_APPLICATIONS, resubmitted, admin, "APPROVED", "")).andExpect(status().isConflict());
        perform(get(publicPhoto)).andExpect(status().isOk()).andExpect(content().bytes(PNG));
        perform(get(approval.at("/license/url").asString())).andExpect(status().isNotFound());
        perform(get("/api/shops/map").param("lat", "10.777").param("lng", "106.691").param("radiusKm", "5").param("q", "Bông"))
                .andExpect(jsonPath("$.items[0].id").value(shop));
        String publicPath = "/api/shops/" + shop;
        String ownerPath = "/api/owner/shops/" + shop;
        perform(get("/api/owner/shops").cookie(applicant)).andExpect(jsonPath("$[0].shop.id").value(shop));
        perform(get("/api/owner/shops").cookie(stranger)).andExpect(status().isForbidden());
        perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", "{}")).cookie(stranger)).andExpect(status().isForbidden());
        inSchema(() -> jdbc.update("UPDATE users SET role='SHOP_OWNER' WHERE email='stranger@example.test'"));
        perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", "{}")).cookie(stranger)).andExpect(status().isNotFound());

        String mixedEdit = """
                {"direct":{"phone":"0901238888","description":"Mô tả mới","email":"new@example.test",
                 "hours":{"opensAt":"09:00","closesAt":"17:00"}},
                 "important":{"name":"Bông Pet Spa mới","category":"Pet shop","address":"Địa chỉ mới","lat":10.8,"lng":106.72}}
                """;
        JsonNode edit = body(perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", mixedEdit))
                .file(file("license")).cookie(applicant)).andExpect(status().isOk()));
        String update = edit.at("/history/0/id").asString();
        String newLicense = edit.at("/history/0/license/url").asString();
        perform(get(publicPath)).andExpect(jsonPath("$.name").value("Bông Pet Spa"))
                .andExpect(jsonPath("$.phone").value("0901238888")).andExpect(jsonPath("$.openingHours").value("09:00 – 17:00"))
                .andExpect(jsonPath("$.description").value("Mô tả mới")).andExpect(jsonPath("$.contactEmail").value("new@example.test"));
        perform(get(newLicense)).andExpect(status().isNotFound());
        perform(get(newLicense).cookie(admin)).andExpect(status().isOk());
        perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", mixedEdit)).cookie(applicant)).andExpect(status().isConflict());
        perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", "{\"replacePhotos\":true,\"photoIds\":[]}"))
                .file(file("photos")).cookie(applicant)).andExpect(status().isConflict());
        perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", "{\"replacePhotos\":true}"))
                .file(file("photos")).cookie(applicant)).andExpect(status().isOk());
        perform(get(publicPhoto)).andExpect(status().isNotFound());
        perform(get(publicPath)).andExpect(jsonPath("$.photos.length()").value(1)).andExpect(jsonPath("$.name").value("Bông Pet Spa"));
        perform(get(ADMIN_UPDATES).cookie(admin)).andExpect(jsonPath("$[0].id").value(update));
        perform(decision(ADMIN_UPDATES, update, admin, "REJECTED", "Chưa đủ thông tin")).andExpect(status().isOk());
        perform(get(publicPath)).andExpect(jsonPath("$.name").value("Bông Pet Spa"));

        JsonNode retry = body(perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", mixedEdit))
                .file(file("license")).cookie(applicant)).andExpect(status().isOk()));
        String next = retry.at("/history/0/id").asString();
        String replacement = mixedEdit.replace("Bông Pet Spa mới", "Bông Pet Spa chính thức")
                .replaceFirst("\\{", "{\"pendingId\":\"" + next + "\",");
        JsonNode newer = body(perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", replacement))
                .cookie(applicant)).andExpect(status().isOk()));
        String latest = newer.at("/history/0/id").asString();
        assertThat(newer.at("/history/1/status").asString()).isEqualTo("SUPERSEDED");
        perform(decision(ADMIN_UPDATES, next, admin, "APPROVED", "")).andExpect(status().isConflict());
        perform(decision(ADMIN_UPDATES, latest, admin, "APPROVED", "")).andExpect(status().isOk());
        perform(get(publicPath)).andExpect(jsonPath("$.name").value("Bông Pet Spa chính thức"))
                .andExpect(jsonPath("$.latitude").value(10.8)).andExpect(jsonPath("$.phone").value("0901238888"));
        perform(get("/api/shops")).andExpect(jsonPath("$[?(@.name == 'Bông Pet Spa chính thức')]").isNotEmpty());
        var hours = new java.util.ArrayList<>(java.util.Collections.nCopies(7, java.util.Map.of("opensAt", "08:00", "closesAt", "17:00")));
        hours.set(6, java.util.Map.of("opensAt", "09:00", "closesAt", "13:00"));
        String hoursOnly = json.writeValueAsString(java.util.Map.of("direct", java.util.Map.of("weeklyHours", hours)));
        perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", hoursOnly)).cookie(applicant)).andExpect(status().isOk());
        perform(get(publicPath)).andExpect(jsonPath("$.phone").value("0901238888"))
                .andExpect(jsonPath("$.weeklyHours[6].isoDay").value(7))
                .andExpect(jsonPath("$.weeklyHours[6].closesAt", org.hamcrest.Matchers.startsWith("13:00")));
        perform(get(ADMIN_UPDATES).cookie(admin)).andExpect(jsonPath("$.length()").value(2));
        perform(get("/api/notifications").cookie(applicant)).andExpect(jsonPath("$.items.length()").value(4));

        String temporary = """
                {"important":{"name":"Đề xuất tạm","category":"Pet shop","address":"Địa chỉ mới","lat":10.8,"lng":106.72}}
                """;
        JsonNode draft = body(perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", temporary))
                .cookie(applicant)).andExpect(status().isOk()));
        String draftId = draft.at("/history/0/id").asString();
        String reverted = temporary.replace("Đề xuất tạm", "Bông Pet Spa chính thức")
                .replaceFirst("\\{", "{\"pendingId\":\"" + draftId + "\",");
        perform(multipart(HttpMethod.PATCH, ownerPath).file(part("edit", reverted)).cookie(applicant))
                .andExpect(status().isOk()).andExpect(jsonPath("$.history[0].status").value("SUPERSEDED"));
        perform(decision(ADMIN_UPDATES, draftId, admin, "APPROVED", "")).andExpect(status().isConflict());
        perform(get(publicPath)).andExpect(jsonPath("$.name").value("Bông Pet Spa chính thức"));
    }

    @Test
    void serializesApprovalAndRollsBackShopRoleAndNotificationTogether() throws Exception {
        ShopReviewData.Details details = json.readValue(DETAILS, ShopReviewData.Details.class);
        UUID registration = inSchema(() -> applications.submit(applicantId, details,
                new ShopMedia.Upload("license.png", "image/png", PNG), List.of()).id());
        UUID reviewer = inSchema(() -> jdbc.queryForObject("SELECT id FROM users WHERE role='ADMIN' ORDER BY created_at LIMIT 1", UUID.class));
        assertThatThrownBy(() -> inSchema(() -> {
            applications.decide(reviewer, registration, APPROVE);
            throw new IllegalStateException("test rollback");
        })).isInstanceOf(IllegalStateException.class);
        perform(get("/api/shops")).andExpect(jsonPath("$[?(@.name == 'Bông Pet Spa chính thức')]").isEmpty());
        perform(get(APPLICATIONS + "/me").cookie(applicant)).andExpect(jsonPath("$[0].status").value("PENDING"));
        perform(get("/api/auth/session").cookie(applicant)).andExpect(jsonPath("$.user.role").value("USER"));
        perform(get("/api/notifications").cookie(applicant)).andExpect(jsonPath("$.items.length()").value(0));

        try (var executor = Executors.newFixedThreadPool(2)) {
            var ready = new CountDownLatch(2);
            var start = new CountDownLatch(1);
            Callable<Integer> approve = () -> {
                ready.countDown();
                if (!start.await(5, TimeUnit.SECONDS)) throw new IllegalStateException("approval workers did not start");
                return perform(decision(ADMIN_APPLICATIONS, registration.toString(), admin, "APPROVED", "")).andReturn().getResponse().getStatus();
            };
            var first = executor.submit(approve);
            var second = executor.submit(approve);
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            start.countDown();
            assertThat(List.of(first.get(15, TimeUnit.SECONDS), second.get(15, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(200, 409);
        }
        perform(get("/api/shops")).andExpect(jsonPath("$[?(@.name == 'Bông Pet Spa')]").isNotEmpty());
        perform(get("/api/auth/session").cookie(applicant)).andExpect(jsonPath("$.user.role").value("SHOP_OWNER"));
        perform(get("/api/notifications").cookie(applicant)).andExpect(jsonPath("$.items.length()").value(1));
    }

    private Cookie login(String name) throws Exception {
        var email = name + "@example.test";
        var credentials = "{\"email\":\"" + email + "\",\"password\":\"LocalTest2026!\"}";
        perform(post("/api/auth/register").contentType("application/json")
                .content(credentials.replaceFirst("\\{", "{\"fullName\":\"" + name + "\","))).andExpect(status().isCreated());
        if (name.equals("reviewer")) inSchema(() -> jdbc.update("UPDATE users SET role='ADMIN' WHERE email=?", email));
        return perform(post("/api/auth/login").contentType("application/json").content(credentials)).andExpect(status().isOk())
                .andReturn().getResponse().getCookie("pawtner_session");
    }

    private RequestBuilder submission(Cookie session, String data, MockMultipartFile license) {
        return multipart(APPLICATIONS).file(part("details", data)).file(license).file(file("photos")).cookie(session);
    }

    private MockHttpServletRequestBuilder decision(String path, String id, Cookie session, String status, String note) {
        return post(path + "/" + id + "/decision").cookie(session).contentType("application/json")
                .content(json.writeValueAsString(java.util.Map.of("status", status, "note", note)));
    }

    private static MockMultipartFile part(String name, String value) {
        return new MockMultipartFile(name, name + ".json", "application/json", value.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    private static MockMultipartFile file(String field) {
        return new MockMultipartFile(field, "fixture.png", "image/png", PNG);
    }

    private JsonNode body(org.springframework.test.web.servlet.ResultActions result) {
        return json.readTree(result.andReturn().getResponse().getContentAsByteArray());
    }

    private org.springframework.test.web.servlet.ResultActions perform(RequestBuilder request) {
        return new TransactionTemplate(transactions).execute(transaction -> {
            jdbc.execute("SET LOCAL search_path TO " + schema);
            try {
                var result = mvc.perform(request);
                if (result.andReturn().getResponse().getStatus() >= 400) transaction.setRollbackOnly();
                return result;
            } catch (Exception error) {
                throw new AssertionError(error);
            }
        });
    }

    private <T> T inSchema(Callable<T> action) {
        return new TransactionTemplate(transactions).execute(transaction -> {
            jdbc.execute("SET LOCAL search_path TO " + schema);
            try {
                return action.call();
            } catch (RuntimeException error) {
                throw error;
            } catch (Exception error) {
                throw new AssertionError(error);
            }
        });
    }
}
