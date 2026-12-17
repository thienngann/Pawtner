package pawtner.moderation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;
import java.time.OffsetDateTime;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;
import pawtner.auth.TestSessions;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@ActiveProfiles("dev")
class ModerationWorkflowTest {
    private static final UUID USER1_ID = UUID.fromString("00000000-0000-4000-8000-000000000101");
    private static final UUID OWNER_ID = UUID.fromString("00000000-0000-4000-8000-000000000102");
    private static final UUID USER2_ID = UUID.fromString("00000000-0000-4000-8000-000000000104");
    private static final UUID USER3_ID = UUID.fromString("00000000-0000-4000-8000-000000000105");
    private static final UUID SHOP_ID = UUID.fromString("00000000-0000-4000-8000-000000000301");
    private static final UUID UNKNOWN_ID = UUID.fromString("00000000-0000-4000-8000-000000000999");

    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    @Autowired WebApplicationContext context;
    @Autowired JsonMapper json;

    private static final String USER1_EMAIL = "user@pawtner.demo";
    private static final String OWNER_EMAIL = "owner@pawtner.demo";
    private static final String ADMIN_EMAIL = "admin@pawtner.demo";
    private static final String USER2_EMAIL = "bao-tram@pawtner.demo";
    private static final String USER3_EMAIL = "minh-khang@pawtner.demo";

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @FunctionalInterface
    private interface TestAction {
        void run() throws Exception;
    }

    private void runRolledBack(TestAction action) {
        new TransactionTemplate(transactions).executeWithoutResult(transaction -> {
            transaction.setRollbackOnly();
            try {
                action.run();
            } catch (Exception exception) {
                throw new AssertionError(exception);
            }
        });
    }

    @Test
    void enforcesTargetExistenceViewPermissionsAndAdminOnlyDecisions() {
        runRolledBack(() -> {
        Cookie user1 = TestSessions.demoLogin(mvc, USER1_EMAIL);
        Cookie user2 = TestSessions.demoLogin(mvc, USER2_EMAIL);
        Cookie user3 = TestSessions.demoLogin(mvc, USER3_EMAIL);
        Cookie admin = TestSessions.demoLogin(mvc, ADMIN_EMAIL);

        // Unauthenticated cannot report
        mvc.perform(post("/api/reports").contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Spam"}
                """.formatted(UNKNOWN_ID)))
                .andExpect(status().isUnauthorized());

        // Non-existent targets -> 404
        for (String type : new String[] {"POST", "COMMENT", "ACCOUNT", "SHOP"}) {
            mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                    {"targetType":"%s","targetId":"%s","reason":"Spam"}
                    """.formatted(type, UNKNOWN_ID)))
                    .andExpect(status().isNotFound());
        }

        // Self-report account -> 400
        mvc.perform(post("/api/reports").cookie(user1).contentType("application/json").content("""
                {"targetType":"ACCOUNT","targetId":"%s","reason":"Spam"}
                """.formatted(USER1_ID)))
                .andExpect(status().isBadRequest());

        // Create PRIVATE and FRIENDS_ONLY posts owned by user1
        UUID privatePost = createPost(user1, "PRIVATE", "Secret private post");
        UUID friendsPost = createPost(user1, "FRIENDS_ONLY", "Friends only post");
        UUID publicPost = createPost(user1, "PUBLIC", "UniqueSearchKeywordAlpha post");

        // user3 cannot view PRIVATE or FRIENDS_ONLY (not friends with user1) -> 403
        mvc.perform(post("/api/reports").cookie(user3).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Spam"}
                """.formatted(privatePost)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/reports").cookie(user3).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Spam"}
                """.formatted(friendsPost)))
                .andExpect(status().isForbidden());

        // user1 blocks user2 -> user2 cannot report user1's PUBLIC post or account -> 403
        mvc.perform(put("/api/blocks/{id}", USER2_ID).cookie(user1)).andExpect(status().isNoContent());
        mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Spam"}
                """.formatted(publicPost)))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"ACCOUNT","targetId":"%s","reason":"Spam"}
                """.formatted(USER1_ID)))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/blocks/{id}", USER2_ID).cookie(user1)).andExpect(status().isNoContent());

        // Unapproved shop cannot be reported by strangers -> 403
        UUID hiddenShop = UUID.randomUUID();
        jdbc.update("INSERT INTO shops (id, owner_id, name) VALUES (?, ?, ?)", hiddenShop, OWNER_ID, "Unapproved Shop");
        mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"SHOP","targetId":"%s","reason":"Spam"}
                """.formatted(hiddenShop)))
                .andExpect(status().isForbidden());

        // Valid report succeeds
        JsonNode report = readJson(mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Spam","details":"Quảng cáo lặp lại"}
                """.formatted(publicPost)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andReturn());

        // Duplicate report by same user in same cycle -> 409
        mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Spam"}
                """.formatted(publicPost)))
                .andExpect(status().isConflict());

        UUID moderationId = UUID.fromString(report.get("moderationId").asText());

        // Non-admin cannot view admin queue, decide, or lock/unlock accounts
        mvc.perform(get("/api/admin/reports").cookie(user2)).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(user2)
                .contentType("application/json").content("""
                        {"decision":"REMOVE","note":"Không hợp lệ"}
                        """))
                .andExpect(status().isForbidden());
        mvc.perform(patch("/api/admin/accounts/lock").cookie(user2)
                .contentType("application/json").content("""
                        {"email":"user@pawtner.demo","locked":true,"reason":"Unauthorized attempt"}
                        """))
                .andExpect(status().isForbidden());

        // Admin can decide
        mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"KEEP","note":"Nội dung hợp lệ"}
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("KEEP"));
        });
    }

    @Test
    void reflectsConsistentDecisionAcrossReportsFiltersHiddenContentAndSupportsQueueFilters() {
        runRolledBack(() -> {
        Cookie user1 = TestSessions.demoLogin(mvc, USER1_EMAIL);
        Cookie user2 = TestSessions.demoLogin(mvc, USER2_EMAIL);
        Cookie user3 = TestSessions.demoLogin(mvc, USER3_EMAIL);
        Cookie admin = TestSessions.demoLogin(mvc, ADMIN_EMAIL);

        UUID postId = createPost(user1, "PUBLIC", "ModerationFilterNeedle991 bài đăng thử nghiệm");
        UUID commentId = createComment(user2, postId, "Bình luận thử nghiệm cần kiểm duyệt");

        // Two users report the same post
        JsonNode reportA = readJson(mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Spam","details":"Chi tiết 1"}
                """.formatted(postId)))
                .andExpect(status().isCreated())
                .andReturn());
        JsonNode reportB = readJson(mvc.perform(post("/api/reports").cookie(user3).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Lừa đảo","details":"Chi tiết 2"}
                """.formatted(postId)))
                .andExpect(status().isCreated())
                .andReturn());
        assertThat(reportA.get("moderationId").asText()).isEqualTo(reportB.get("moderationId").asText());

        // Also report comment and shop
        JsonNode commentReport = readJson(mvc.perform(post("/api/reports").cookie(user3).contentType("application/json").content("""
                {"targetType":"COMMENT","targetId":"%s","reason":"Ngôn từ thù ghét"}
                """.formatted(commentId)))
                .andExpect(status().isCreated())
                .andReturn());
        JsonNode shopReport = readJson(mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"SHOP","targetId":"%s","reason":"Thông tin sai lệch"}
                """.formatted(SHOP_ID)))
                .andExpect(status().isCreated())
                .andReturn());

        // Queue supports filtering by targetType and status
        mvc.perform(get("/api/admin/reports").cookie(admin)
                .param("targetType", "POST").param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].targetId").value(postId.toString()))
                .andExpect(jsonPath("$[0].reportCount").value(2));

        mvc.perform(get("/api/admin/reports").cookie(admin)
                .param("targetType", "COMMENT").param("status", "PENDING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].targetId").value(commentId.toString()));

        // Decide REMOVE on comment first -> comment hidden in post comments API & count decremented
        mvc.perform(post("/api/admin/reports/{id}/decision", commentReport.get("moderationId").asText()).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REMOVE","note":"Bình luận vi phạm"}
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REMOVE"))
                .andExpect(jsonPath("$.hidden").value(true));

        mvc.perform(get("/api/posts/{id}/comments", postId).cookie(user3))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(commentId.toString()))));

        // Decide REMOVE on post -> both reports reflect REMOVE consistently
        mvc.perform(post("/api/admin/reports/{id}/decision", reportA.get("moderationId").asText()).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REMOVE","note":"Vi phạm quy định cộng đồng"}
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REMOVE"))
                .andExpect(jsonPath("$.hidden").value(true))
                .andExpect(jsonPath("$.reports[*].status", hasItem("REMOVE")));

        for (String reportId : new String[] {reportA.get("id").asText(), reportB.get("id").asText()}) {
            mvc.perform(get("/api/reports/{id}", reportId).cookie(admin))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("REMOVE"))
                    .andExpect(jsonPath("$.decisionNote").value("Vi phạm quy định cộng đồng"));
        }
        mvc.perform(get("/api/reports/me").cookie(user3))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id=='" + reportB.get("id").asText() + "')].status", hasItem("REMOVE")));

        // Hidden post filtered in feed, search, user posts, and detail (404)
        mvc.perform(get("/api/posts").cookie(user3))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(postId.toString()))));
        mvc.perform(get("/api/posts"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(postId.toString()))));
        mvc.perform(get("/api/posts/search").cookie(user3).param("q", "ModerationFilterNeedle991"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/posts/user/{userId}", USER1_ID).cookie(user3))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(postId.toString()))));
        mvc.perform(get("/api/posts/{id}", postId).cookie(user3))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/posts/{id}", postId).cookie(user1))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/posts/{id}/like", postId).cookie(user3))
                .andExpect(status().isNotFound());

        // Decide REMOVE on shop -> hidden from shop list, detail, search
        mvc.perform(post("/api/admin/reports/{id}/decision", shopReport.get("moderationId").asText()).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REMOVE","note":"Cửa hàng tạm gỡ"}
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REMOVE"));

        mvc.perform(get("/api/shops/{id}", SHOP_ID)).andExpect(status().isNotFound());
        mvc.perform(get("/api/shops"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(SHOP_ID.toString()))));
        mvc.perform(get("/api/shops/search").param("q", "Pet"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[*].id", not(hasItem(SHOP_ID.toString()))));

        // Filter queue by REMOVE
        mvc.perform(get("/api/admin/reports").cookie(admin)
                .param("targetType", "SHOP").param("status", "REMOVE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].targetId").value(SHOP_ID.toString()));
        });
    }

    @Test
    void handlesReviseDeadlineExpiryAndAuthorLockWithSessionRevocationAndUnlock() {
        runRolledBack(() -> {
        Cookie owner = TestSessions.demoLogin(mvc, OWNER_EMAIL);
        Cookie ownerSecondSession = TestSessions.demoLogin(mvc, OWNER_EMAIL);
        Cookie user2 = TestSessions.demoLogin(mvc, USER2_EMAIL);
        Cookie admin = TestSessions.demoLogin(mvc, ADMIN_EMAIL);

        UUID postId = createPost(owner, "PUBLIC", "ReviseDeadlineNeedle777");
        JsonNode report = readJson(mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Thông tin y tế sai lệch"}
                """.formatted(postId)))
                .andExpect(status().isCreated())
                .andReturn());
        UUID moderationId = UUID.fromString(report.get("moderationId").asText());

        // REVISE requires future deadline and cannot lock account
        mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REVISE","note":"Sửa lại","reviseDeadline":"%s"}
                        """.formatted(OffsetDateTime.now().minusMinutes(5))))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REVISE","note":"Sửa lại","reviseDeadline":"%s","lockAccount":true}
                        """.formatted(OffsetDateTime.now().plusHours(2))))
                .andExpect(status().isBadRequest());

        // Set REVISE in the future -> still visible before expiry
        mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REVISE","note":"Vui lòng chỉnh sửa nội dung","reviseDeadline":"%s"}
                        """.formatted(OffsetDateTime.now().plusHours(2))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REVISE"))
                .andExpect(jsonPath("$.hidden").value(false));

        mvc.perform(get("/api/posts/{id}", postId).cookie(user2)).andExpect(status().isOk());

        // Simulate deadline passing without revision -> hidden immediately in feed, search, detail, and author cannot edit
        jdbc.update("UPDATE content_moderations SET revise_deadline = clock_timestamp() - interval '1 minute' WHERE id = ?",
                moderationId);

        mvc.perform(get("/api/posts/{id}", postId).cookie(user2)).andExpect(status().isNotFound());
        mvc.perform(get("/api/posts/search").cookie(user2).param("q", "ReviseDeadlineNeedle777"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/posts").cookie(user2))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(postId.toString()))));
        mvc.perform(patch("/api/posts/{id}", postId).cookie(owner).contentType("application/json").content("""
                {"caption":"Trying to resurrect"}
                """))
                .andExpect(status().isForbidden());

        // Admin decides REMOVE + lockAccount=true -> revokes all owner sessions & blocks login
        mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REMOVE","note":"Quá hạn chỉnh sửa, khóa tài khoản","lockAccount":true}
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REMOVE"))
                .andExpect(jsonPath("$.accountLocked").value(true));

        mvc.perform(get("/api/auth/session").cookie(owner)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/session").cookie(ownerSecondSession)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType("application/json").content("""
                {"email":"owner@pawtner.demo","password":"PawtnerDemo2026!"}
                """))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"));

        // Admin unlocks -> old sessions stay invalid, new login succeeds
        mvc.perform(patch("/api/admin/accounts/lock").cookie(admin).contentType("application/json").content("""
                {"email":"owner@pawtner.demo","locked":false}
                """))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/auth/session").cookie(owner)).andExpect(status().isUnauthorized());
        TestSessions.demoLogin(mvc, "owner@pawtner.demo");
        });
    }

    @Test
    void supportsPostRevisionBeforeDeadlineAndHidesRemovedAccountsEverywhere() {
        runRolledBack(() -> {
        Cookie user1 = TestSessions.demoLogin(mvc, USER1_EMAIL);
        Cookie user2 = TestSessions.demoLogin(mvc, USER2_EMAIL);
        Cookie user3 = TestSessions.demoLogin(mvc, USER3_EMAIL);
        Cookie admin = TestSessions.demoLogin(mvc, ADMIN_EMAIL);

        UUID postId = createPost(user1, "PUBLIC", "EditablePostNeedle555");
        JsonNode report = readJson(mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Spam"}
                """.formatted(postId)))
                .andExpect(status().isCreated())
                .andReturn());
        UUID moderationId = UUID.fromString(report.get("moderationId").asText());

        mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REVISE","note":"Chỉnh sửa trước hạn","reviseDeadline":"%s"}
                        """.formatted(OffsetDateTime.now().plusHours(4))))
                .andExpect(status().isOk());

        // Author edits post before deadline -> revisedAt is recorded, post stays visible
        mvc.perform(patch("/api/posts/{id}", postId).cookie(user1).contentType("application/json").content("""
                {"caption":"EditedPostNeedle555 clean"}
                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.caption").value("EditedPostNeedle555 clean"));

        mvc.perform(get("/api/admin/reports/{id}", moderationId).cookie(admin))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.revisedAt").isNotEmpty())
                .andExpect(jsonPath("$.hidden").value(false));

        // New report after revision reopens moderation cycle to PENDING
        mvc.perform(post("/api/reports").cookie(user3).contentType("application/json").content("""
                {"targetType":"POST","targetId":"%s","reason":"Nội dung chưa phù hợp"}
                """.formatted(postId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PENDING"));

        // Report and remove ACCOUNT -> hidden from user search, profile detail, and author's posts hidden in feed & search
        JsonNode accReport = readJson(mvc.perform(post("/api/reports").cookie(user3).contentType("application/json").content("""
                {"targetType":"ACCOUNT","targetId":"%s","reason":"Giả mạo"}
                """.formatted(USER1_ID)))
                .andExpect(status().isCreated())
                .andReturn());

        mvc.perform(post("/api/admin/reports/{id}/decision", accReport.get("moderationId").asText()).cookie(admin)
                .contentType("application/json").content("""
                        {"decision":"REMOVE","note":"Ẩn tài khoản vi phạm"}
                        """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REMOVE"));

        mvc.perform(get("/api/users/{id}/profile", USER1_ID).cookie(user3)).andExpect(status().isNotFound());
        mvc.perform(get("/api/users/search").cookie(user3).param("q", "Minh Anh"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(USER1_ID.toString()))));
        mvc.perform(get("/api/posts").cookie(user3))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].id", not(hasItem(postId.toString()))));
        mvc.perform(get("/api/posts/search").cookie(user3).param("q", "EditedPostNeedle555"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(0)));
        mvc.perform(get("/api/posts/{id}", postId).cookie(user3)).andExpect(status().isNotFound());
        });
    }

    @Test
    void deliversAndAcknowledgesWarningsAndAutoUnlocksExpiredTimedLocks() {
        runRolledBack(() -> {
            Cookie user1 = TestSessions.demoLogin(mvc, USER1_EMAIL);
            Cookie user2 = TestSessions.demoLogin(mvc, USER2_EMAIL);
            Cookie admin = TestSessions.demoLogin(mvc, ADMIN_EMAIL);

            UUID postId = createPost(user1, "PUBLIC", "WarningAndLockTestPost888");
            JsonNode report = readJson(mvc.perform(post("/api/reports").cookie(user2).contentType("application/json").content("""
                    {"targetType":"POST","targetId":"%s","reason":"Spam"}
                    """.formatted(postId)))
                    .andExpect(status().isCreated())
                    .andReturn());
            UUID moderationId = UUID.fromString(report.get("moderationId").asText());

            // Admin sends WARN -> creates pending warning for author, content stays visible
            mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(admin)
                    .contentType("application/json").content("""
                            {"decision":"WARN","note":"Vui lòng không đăng quảng cáo lặp lại"}
                            """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("WARN"))
                    .andExpect(jsonPath("$.hidden").value(false));

            JsonNode warnings = readJson(mvc.perform(get("/api/moderation/warnings/me").cookie(user1))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].note").value("Vui lòng không đăng quảng cáo lặp lại"))
                    .andReturn());
            UUID warningId = UUID.fromString(warnings.get(0).get("id").asText());

            // Other user cannot acknowledge user1's warning -> 403
            mvc.perform(post("/api/moderation/warnings/{id}/acknowledge", warningId).cookie(user2))
                    .andExpect(status().isForbidden());

            // User1 acknowledges warning -> cleared from pending list
            mvc.perform(post("/api/moderation/warnings/{id}/acknowledge", warningId).cookie(user1))
                    .andExpect(status().isNoContent());
            mvc.perform(get("/api/moderation/warnings/me").cookie(user1))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(0)));

            // Non-admin entity history hides reporter PII
            mvc.perform(get("/api/reports/history").cookie(user2).param("userId", USER1_ID.toString()))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[0].reports[0].reporterEmail").doesNotExist());

            // Admin decides LOCK with future lockUntil -> revokes sessions & blocks login
            OffsetDateTime until = OffsetDateTime.now().plusDays(3);
            mvc.perform(post("/api/admin/reports/{id}/decision", moderationId).cookie(admin)
                    .contentType("application/json").content("""
                            {"decision":"LOCK","note":"Khóa 3 ngày","lockUntil":"%s","lockDurationLabel":"3 ngày"}
                            """.formatted(until)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("LOCK"))
                    .andExpect(jsonPath("$.accountLocked").value(true))
                    .andExpect(jsonPath("$.lockDurationLabel").value("3 ngày"));

            mvc.perform(get("/api/auth/session").cookie(user1)).andExpect(status().isUnauthorized());
            mvc.perform(post("/api/auth/login").contentType("application/json").content("""
                    {"email":"%s","password":"PawtnerDemo2026!"}
                    """.formatted(USER1_EMAIL)))
                    .andExpect(status().isForbidden())
                    .andExpect(jsonPath("$.code").value("ACCOUNT_LOCKED"));

            // When lock_until passes, login automatically unlocks and succeeds
            jdbc.update("UPDATE users SET lock_until = clock_timestamp() - interval '1 minute' WHERE id = ?", USER1_ID);
            TestSessions.demoLogin(mvc, USER1_EMAIL);
        });
    }

    private UUID createPost(Cookie author, String visibility, String caption) throws Exception {
        MvcResult result = mvc.perform(post("/api/posts").cookie(author).contentType("application/json").content("""
                {"caption":"%s","visibility":"%s"}
                """.formatted(caption, visibility)))
                .andExpect(status().isCreated())
                .andReturn();
        return UUID.fromString(readJson(result).get("id").asText());
    }

    private UUID createComment(Cookie author, UUID postId, String text) throws Exception {
        MvcResult result = mvc.perform(post("/api/posts/{id}/comments", postId).cookie(author)
                .contentType("application/json").content("""
                        {"text":"%s"}
                        """.formatted(text)))
                .andExpect(status().isCreated())
                .andReturn();
        return UUID.fromString(readJson(result).get("id").asText());
    }

    private JsonNode readJson(MvcResult result) throws Exception {
        return json.readTree(result.getResponse().getContentAsString());
    }
}
