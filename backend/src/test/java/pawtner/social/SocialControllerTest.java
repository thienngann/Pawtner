package pawtner.social;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;
import java.time.LocalDate;
import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;
import pawtner.dev.DevDataSeeder;
import pawtner.auth.TestSessions;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@ActiveProfiles("dev")
class SocialControllerTest {
    private static final String U1 = "00000000-0000-4000-8000-000000000101";
    private static final String U2 = "00000000-0000-4000-8000-000000000104";
    private static final String U3 = "00000000-0000-4000-8000-000000000105";
    private static final String UNKNOWN = "00000000-0000-4000-8000-000000000999";
    private static final String U1_PET = "00000000-0000-4000-8000-000000000201";

    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    @Autowired WebApplicationContext context;
    @Autowired SocialService social;
    @Autowired JsonMapper json;

    @Test
    void readsSavedCollectionsForTheSignedInAccountAndHonorsSharingPrivacy() {
        runInIsolatedSchema(mvc -> {
            var user = TestSessions.demoLogin(mvc, "user@pawtner.demo");
            var other = TestSessions.demoLogin(mvc, "owner@pawtner.demo");
            String shop = "00000000-0000-4000-8000-000000000301";
            UUID postId = jdbc.queryForObject("""
                    INSERT INTO posts (user_id, caption, media_url, media_alt, visibility)
                    VALUES (CAST(? AS uuid), 'Saved collection test', '/test.jpg', '', 'PUBLIC')
                    RETURNING id
                    """, UUID.class, U1);
            String postSave = "/api/posts/" + postId + "/save";
            String ownPosts = "/api/posts/saved";
            String sharedPosts = "/api/posts/user/" + U1 + "/saved";
            String ownPlaces = "/api/me/saved-places";
            String sharedPlaces = "/api/users/" + U1 + "/saved-places";
            jdbc.update("UPDATE shops SET approved_at=now(), activated_at=now() WHERE id=CAST(? AS uuid)", shop);

            jdbc.update("""
                    UPDATE users SET profile_visibility='PUBLIC',
                    saved_videos_visibility='PRIVATE', saved_places_visibility='PRIVATE' WHERE id=CAST(? AS uuid)
                    """, U1);
            mvc.perform(get(ownPosts)).andExpect(status().isUnauthorized());
            mvc.perform(post(postSave).cookie(user)).andExpect(jsonPath("$.saved").value(true));
            mvc.perform(put(ownPlaces + "/" + shop).cookie(user)).andExpect(status().isNoContent());
            mvc.perform(get(ownPosts).cookie(user)).andExpect(jsonPath("$[0].id").value(postId.toString()));
            mvc.perform(get(ownPosts).cookie(other)).andExpect(jsonPath("$[?(@.id == '%s')]", postId).value(hasSize(0)));
            mvc.perform(get(ownPlaces).cookie(other)).andExpect(jsonPath("$.items[?(@.shopId == '%s')]", shop).value(hasSize(0)));
            mvc.perform(get(sharedPosts).cookie(other)).andExpect(jsonPath("$", hasSize(0)));
            mvc.perform(get(sharedPlaces).cookie(other)).andExpect(status().isForbidden());

            jdbc.update("""
                    UPDATE users SET profile_visibility='PUBLIC',
                    saved_videos_visibility='PUBLIC', saved_places_visibility='PUBLIC' WHERE id=CAST(? AS uuid)
                    """, U1);
            mvc.perform(get(sharedPosts).cookie(other))
                    .andExpect(jsonPath("$[0].id").value(postId.toString())).andExpect(jsonPath("$[0].saved").value(false));
            mvc.perform(get(sharedPlaces).cookie(other)).andExpect(jsonPath("$.items[0].shopId").value(shop));
            jdbc.update("UPDATE posts SET visibility='PRIVATE' WHERE id=?", postId);
            mvc.perform(get(sharedPosts).cookie(other)).andExpect(jsonPath("$[?(@.id == '%s')]", postId).value(hasSize(0)));

            mvc.perform(post(postSave).cookie(user)).andExpect(jsonPath("$.saved").value(false));
            mvc.perform(delete(ownPlaces + "/" + shop).cookie(user)).andExpect(status().isNoContent());
            mvc.perform(get(ownPosts).cookie(user)).andExpect(jsonPath("$[?(@.id == '%s')]", postId).value(hasSize(0)));
            mvc.perform(get(ownPlaces).cookie(user)).andExpect(jsonPath("$.items[?(@.shopId == '%s')]", shop).value(hasSize(0)));
        });
    }

    @Test
    void managesProfilePrivacyFriendshipsBlocksAndSharedChecks() {
        runInIsolatedSchema(mvc -> {
            var minhAnh = TestSessions.demoLogin(mvc, "user@pawtner.demo");
            var baoTram = TestSessions.demoLogin(mvc, "bao-tram@pawtner.demo");
            var minhKhang = TestSessions.demoLogin(mvc, "minh-khang@pawtner.demo");

            // 1. Auth & UUID validation
            mvc.perform(get("/api/profile/me"))
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
            mvc.perform(get("/api/profile/me").cookie(new Cookie("pawtner_session", "invalid-session")))
                    .andExpect(status().isUnauthorized());
            mvc.perform(get("/api/users/{id}/profile", "valid_unknown_username").cookie(minhAnh))
                    .andExpect(status().isNotFound());
            mvc.perform(get("/api/users/{id}/profile", "invalid!").cookie(minhAnh))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
            for (String badId : new String[] {"invalid", "1-1-1-1-1"}) {
                mvc.perform(patch("/api/friend-requests/{id}", badId).cookie(minhAnh)
                                .contentType("application/json").content("{\"action\":\"ACCEPTED\"}"))
                        .andExpect(status().isBadRequest())
                        .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
                mvc.perform(delete("/api/friend-requests/{id}", badId).cookie(minhAnh))
                        .andExpect(status().isBadRequest())
                        .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
                mvc.perform(delete("/api/friends/{id}", badId).cookie(minhAnh))
                        .andExpect(status().isBadRequest())
                        .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
                mvc.perform(put("/api/blocks/{id}", badId).cookie(minhAnh))
                        .andExpect(status().isBadRequest())
                        .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
                mvc.perform(delete("/api/blocks/{id}", badId).cookie(minhAnh))
                        .andExpect(status().isBadRequest())
                        .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
            }

            // 2. Own profile view/edit & validation
            mvc.perform(get("/api/profile/me").cookie(minhAnh))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value(U1))
                    .andExpect(jsonPath("$.fullName").value("Nguyễn Minh Anh"))
                    .andExpect(jsonPath("$.email").value("user@pawtner.demo"));

            String tomorrow = LocalDate.now().plusDays(1).toString();
            mvc.perform(put("/api/profile/me").cookie(minhAnh).contentType("application/json").content("""
                    {"fullName":"Nguyễn Minh Anh","birthday":"%s","gender":"Nữ","bio":""}
                    """.formatted(tomorrow)))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"))
                    .andExpect(jsonPath("$.fieldErrors.birthday").isNotEmpty());

            mvc.perform(put("/api/profile/me").cookie(minhAnh).contentType("application/json").content("""
                    {"fullName":"  Nguyễn Minh Anh  ","avatarUrl":"https://example.com/a.png",
                     "birthday":"2001-04-15","gender":"  Nữ  ","bio":"  Yêu thú cưng  ","phone":"  0901234567  "}
                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.fullName").value("Nguyễn Minh Anh"))
                    .andExpect(jsonPath("$.gender").value("Nữ"))
                    .andExpect(jsonPath("$.bio").value("Yêu thú cưng"))
                    .andExpect(jsonPath("$.phone").value("0901234567"));

            mvc.perform(put("/api/profile/me").cookie(minhAnh).contentType("application/json").content("""
                    {"fullName":"Nguyễn Minh Anh","avatarUrl":null,"birthday":null,"gender":"Khác","bio":null,"phone":"   "}
                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.avatarUrl").doesNotExist())
                    .andExpect(jsonPath("$.birthday").doesNotExist())
                    .andExpect(jsonPath("$.bio").value(""))
                    .andExpect(jsonPath("$.phone").doesNotExist());

            // 3. Public profile & privacy defaults + updates
            mvc.perform(get("/api/users/{id}/profile", U1).cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.id").value(U1))
                    .andExpect(jsonPath("$.email").doesNotExist())
                    .andExpect(jsonPath("$.phone").doesNotExist())
                    .andExpect(jsonPath("$.birthday").doesNotExist());

            mvc.perform(get("/api/profile/me/privacy").cookie(minhAnh))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.profile").value("PUBLIC"))
                    .andExpect(jsonPath("$.posts").value("FRIENDS_ONLY"))
                    .andExpect(jsonPath("$.messages").value("FRIENDS_ONLY"))
                    .andExpect(jsonPath("$.pets").value("PRIVATE"));

            mvc.perform(put("/api/profile/me/privacy").cookie(minhAnh).contentType("application/json").content("""
                    {"profile":"INVALID","posts":"PUBLIC","messages":"PUBLIC","pets":"PUBLIC"}
                    """))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));

            mvc.perform(put("/api/profile/me/privacy").cookie(minhAnh).contentType("application/json").content("""
                    {"profile":"FRIENDS_ONLY","posts":"FRIENDS_ONLY","messages":"FRIENDS_ONLY","pets":"FRIENDS_ONLY"}
                    """))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.profile").value("FRIENDS_ONLY"));

            // Stranger U2 cannot view FRIENDS_ONLY profile or pets, or message U1
            mvc.perform(get("/api/users/{id}/profile", U1).cookie(baoTram))
                    .andExpect(status().isNotFound());
            mvc.perform(get("/api/pets/owner/{id}", U1).cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(0)));
            assertFalse(social.canMessage(UUID.fromString(U2), UUID.fromString(U1)));
            assertFalse(social.canMessage(UUID.fromString(U1), UUID.fromString(U1)));

            // Use only the posts created by this scenario in its isolated schema.
            jdbc.update("DELETE FROM posts WHERE user_id = ?", UUID.fromString(U1));

            // Create FRIENDS_ONLY post (default) and PUBLIC post
            var friendsPost = json.readTree(mvc.perform(post("/api/posts").cookie(minhAnh)
                            .contentType("application/json").content("""
                                    {"caption":"Chỉ bạn bè","mediaUrl":"/demo/1.jpg"}
                                    """))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.visibility").value("FRIENDS_ONLY"))
                    .andReturn().getResponse().getContentAsByteArray());
            var publicPost = json.readTree(mvc.perform(post("/api/posts").cookie(minhAnh)
                            .contentType("application/json").content("""
                                    {"caption":"Công khai","mediaUrl":"/demo/2.jpg","visibility":"PUBLIC"}
                                    """))
                    .andExpect(status().isCreated())
                    .andReturn().getResponse().getContentAsByteArray());
            String publicPostId = publicPost.get("id").asText();
            assertFalse(friendsPost.get("id").asText().isBlank());

            mvc.perform(get("/api/posts/user/{id}", U1).cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.id == '%s')]", publicPostId).value(hasSize(1)))
                    .andExpect(jsonPath("$[?(@.id == '%s')]", friendsPost.get("id").asText()).value(hasSize(0)));

            // 4. Friend requests lifecycle + notifications
            mvc.perform(post("/api/friend-requests").cookie(minhAnh).contentType("application/json")
                            .content("{\"recipientId\":\"" + U1 + "\"}"))
                    .andExpect(status().isBadRequest());
            mvc.perform(post("/api/friend-requests").cookie(minhAnh).contentType("application/json")
                            .content("{\"recipientId\":\"not-a-uuid\"}"))
                    .andExpect(status().isBadRequest());
            mvc.perform(post("/api/friend-requests").cookie(minhAnh).contentType("application/json")
                            .content("{\"recipientId\":\"" + UNKNOWN + "\"}"))
                    .andExpect(status().isNotFound());

            String fr1Id = json.readTree(mvc.perform(post("/api/friend-requests").cookie(minhAnh)
                            .contentType("application/json")
                            .content("{\"recipientId\":\"" + U2 + "\",\"note\":\"  Chào bạn  \"}"))
                    .andExpect(status().isCreated())
                    .andExpect(jsonPath("$.status").value("PENDING"))
                    .andExpect(jsonPath("$.note").value("Chào bạn"))
                    .andReturn().getResponse().getContentAsByteArray()).get("id").asText();

            // Notification delivered to U2
            mvc.perform(get("/api/notifications/unread-count").cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.unreadCount").value(1));

            // Duplicate & reverse pending conflict
            mvc.perform(post("/api/friend-requests").cookie(minhAnh).contentType("application/json")
                            .content("{\"recipientId\":\"" + U2 + "\"}"))
                    .andExpect(status().isConflict());
            mvc.perform(post("/api/friend-requests").cookie(baoTram).contentType("application/json")
                            .content("{\"recipientId\":\"" + U1 + "\"}"))
                    .andExpect(status().isConflict());

            // Incoming/outgoing & invalid direction
            mvc.perform(get("/api/friend-requests").cookie(baoTram).param("direction", "incoming"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].id").value(fr1Id));
            mvc.perform(get("/api/friend-requests").cookie(minhAnh).param("direction", "outgoing"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].id").value(fr1Id));
            mvc.perform(get("/api/friend-requests").cookie(minhAnh).param("direction", "other"))
                    .andExpect(status().isBadRequest());

            // Permission checks
            mvc.perform(patch("/api/friend-requests/{id}", fr1Id).cookie(minhAnh)
                            .contentType("application/json").content("{\"action\":\"ACCEPTED\"}"))
                    .andExpect(status().isForbidden());
            mvc.perform(patch("/api/friend-requests/{id}", fr1Id).cookie(minhKhang)
                            .contentType("application/json").content("{\"action\":\"DECLINED\"}"))
                    .andExpect(status().isForbidden());
            mvc.perform(delete("/api/friend-requests/{id}", fr1Id).cookie(baoTram))
                    .andExpect(status().isForbidden());

            // Cancel, resend, decline
            mvc.perform(delete("/api/friend-requests/{id}", fr1Id).cookie(minhAnh))
                    .andExpect(status().isNoContent());

            String fr2Id = json.readTree(mvc.perform(post("/api/friend-requests").cookie(minhAnh)
                            .contentType("application/json").content("{\"recipientId\":\"" + U2 + "\"}"))
                    .andExpect(status().isCreated())
                    .andReturn().getResponse().getContentAsByteArray()).get("id").asText();
            mvc.perform(patch("/api/friend-requests/{id}", fr2Id).cookie(baoTram)
                            .contentType("application/json").content("{\"action\":\"DECLINED\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("DECLINED"));
            mvc.perform(get("/api/friends").cookie(minhAnh))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(0)));

            // Reverse request & accept
            String fr3Id = json.readTree(mvc.perform(post("/api/friend-requests").cookie(baoTram)
                            .contentType("application/json").content("{\"recipientId\":\"" + U1 + "\"}"))
                    .andExpect(status().isCreated())
                    .andReturn().getResponse().getContentAsByteArray()).get("id").asText();
            mvc.perform(patch("/api/friend-requests/{id}", fr3Id).cookie(minhAnh)
                            .contentType("application/json").content("{\"action\":\"ACCEPTED\"}"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.status").value("ACCEPTED"));

            // Notification delivered to U2 on accept as well
            mvc.perform(get("/api/notifications/unread-count").cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.unreadCount").value(3));

            // Symmetric friends list & FRIENDS_ONLY access unlocked
            mvc.perform(get("/api/friends").cookie(minhAnh))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].id").value(U2));
            mvc.perform(get("/api/friends").cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].id").value(U1));
            mvc.perform(get("/api/users/{id}/profile", U1).cookie(baoTram))
                    .andExpect(status().isOk());
            mvc.perform(get("/api/pets/owner/{id}", U1).cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.id == '%s')]", U1_PET).value(hasSize(1)));
            mvc.perform(get("/api/posts/user/{id}", U1).cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.id == '%s')]", publicPostId).value(hasSize(1)))
                    .andExpect(jsonPath("$[?(@.id == '%s')]", friendsPost.get("id").asText()).value(hasSize(1)));
            assertTrue(social.canMessage(UUID.fromString(U2), UUID.fromString(U1)));

            // Already friends conflict
            mvc.perform(post("/api/friend-requests").cookie(minhAnh).contentType("application/json")
                            .content("{\"recipientId\":\"" + U2 + "\"}"))
                    .andExpect(status().isConflict());

            // Unfriend
            mvc.perform(delete("/api/friends/{id}", U2).cookie(minhAnh))
                    .andExpect(status().isNoContent());
            mvc.perform(delete("/api/friends/{id}", U2).cookie(minhAnh))
                    .andExpect(status().isNotFound());
            mvc.perform(get("/api/friends").cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(0)));

            // 5. Block / unblock & shared two-way block check
            mvc.perform(put("/api/blocks/{id}", U1).cookie(minhAnh))
                    .andExpect(status().isBadRequest());
            mvc.perform(put("/api/blocks/{id}", UNKNOWN).cookie(minhAnh))
                    .andExpect(status().isNotFound());

            // Re-befriend U1 & U2 and set all U1 privacy to PUBLIC
            String fr4Id = json.readTree(mvc.perform(post("/api/friend-requests").cookie(minhAnh)
                            .contentType("application/json").content("{\"recipientId\":\"" + U2 + "\"}"))
                    .andExpect(status().isCreated())
                    .andReturn().getResponse().getContentAsByteArray()).get("id").asText();
            mvc.perform(patch("/api/friend-requests/{id}", fr4Id).cookie(baoTram)
                            .contentType("application/json").content("{\"action\":\"ACCEPTED\"}"))
                    .andExpect(status().isOk());
            mvc.perform(put("/api/profile/me/privacy").cookie(minhAnh).contentType("application/json").content("""
                    {"profile":"PUBLIC","posts":"PUBLIC","messages":"PUBLIC","pets":"PUBLIC"}
                    """))
                    .andExpect(status().isOk());

            // Pending request U2 -> U3 to test cancellation on block
            String pendingU2U3 = json.readTree(mvc.perform(post("/api/friend-requests").cookie(baoTram)
                            .contentType("application/json").content("{\"recipientId\":\"" + U3 + "\"}"))
                    .andExpect(status().isCreated())
                    .andReturn().getResponse().getContentAsByteArray()).get("id").asText();

            // U1 blocks U2
            mvc.perform(put("/api/blocks/{id}", U2).cookie(minhAnh))
                    .andExpect(status().isNoContent());
            mvc.perform(put("/api/blocks/{id}", U2).cookie(minhAnh))
                    .andExpect(status().isNoContent());

            assertTrue(social.isBlockedBetween(UUID.fromString(U1), UUID.fromString(U2)));
            assertTrue(social.isBlockedBetween(UUID.fromString(U2), UUID.fromString(U1)));
            assertFalse(social.canMessage(UUID.fromString(U2), UUID.fromString(U1)));

            // Block list is asymmetric, friendships cleared both sides
            mvc.perform(get("/api/blocks").cookie(minhAnh))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(1)))
                    .andExpect(jsonPath("$[0].account.id").value(U2));
            mvc.perform(get("/api/blocks").cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(0)));
            mvc.perform(get("/api/friends").cookie(minhAnh))
                    .andExpect(jsonPath("$", hasSize(0)));
            mvc.perform(get("/api/friends").cookie(baoTram))
                    .andExpect(jsonPath("$", hasSize(0)));

            // Two-way block overrides PUBLIC visibility everywhere
            mvc.perform(get("/api/users/{id}/profile", U1).cookie(baoTram)).andExpect(status().isNotFound());
            mvc.perform(get("/api/users/{id}/profile", U2).cookie(minhAnh)).andExpect(status().isNotFound());
            mvc.perform(post("/api/friend-requests").cookie(minhAnh).contentType("application/json")
                            .content("{\"recipientId\":\"" + U2 + "\"}"))
                    .andExpect(status().isForbidden());
            mvc.perform(post("/api/friend-requests").cookie(baoTram).contentType("application/json")
                            .content("{\"recipientId\":\"" + U1 + "\"}"))
                    .andExpect(status().isForbidden());
            mvc.perform(get("/api/pets/owner/{id}", U1).cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(0)));
            mvc.perform(get("/api/pets/{id}", U1_PET).cookie(baoTram)).andExpect(status().isNotFound());
            mvc.perform(get("/api/pets/{id}/health", U1_PET).cookie(baoTram)).andExpect(status().isNotFound());
            mvc.perform(get("/api/posts/user/{id}", U1).cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(0)));
            mvc.perform(get("/api/posts/{id}", publicPostId).cookie(baoTram)).andExpect(status().isNotFound());

            // Blocking cancels pending friend request
            mvc.perform(put("/api/blocks/{id}", U3).cookie(baoTram)).andExpect(status().isNoContent());
            mvc.perform(get("/api/friend-requests").cookie(minhKhang).param("direction", "incoming"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$", hasSize(0)));
            mvc.perform(patch("/api/friend-requests/{id}", pendingU2U3).cookie(minhKhang)
                            .contentType("application/json").content("{\"action\":\"ACCEPTED\"}"))
                    .andExpect(status().isNotFound());

            // Mutual block: unblocking only one side keeps two-way block active
            mvc.perform(put("/api/blocks/{id}", U1).cookie(baoTram)).andExpect(status().isNoContent());
            mvc.perform(delete("/api/blocks/{id}", U2).cookie(minhAnh)).andExpect(status().isNoContent());
            assertTrue(social.isBlockedBetween(UUID.fromString(U1), UUID.fromString(U2)));
            mvc.perform(get("/api/users/{id}/profile", U1).cookie(baoTram)).andExpect(status().isNotFound());

            // Unblocking second side restores access
            mvc.perform(delete("/api/blocks/{id}", U1).cookie(baoTram)).andExpect(status().isNoContent());
            assertFalse(social.isBlockedBetween(UUID.fromString(U1), UUID.fromString(U2)));
            mvc.perform(get("/api/users/{id}/profile", U1).cookie(baoTram)).andExpect(status().isOk());
            mvc.perform(get("/api/pets/owner/{id}", U1).cookie(baoTram))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$[?(@.id == '%s')]", U1_PET).value(hasSize(1)));
        });
    }

    @FunctionalInterface
    private interface TestAction {
        void run(MockMvc mvc) throws Exception;
    }

    private void runInIsolatedSchema(TestAction action) {
        String schema = "social_test_" + UUID.randomUUID().toString().replace("-", "");
        var flyway = Flyway.configure().dataSource(dataSource).defaultSchema(schema).cleanDisabled(false).load();
        try {
            flyway.migrate();
            var mvc = MockMvcBuilders.webAppContextSetup(context).build();
            new TransactionTemplate(transactions).executeWithoutResult(transaction -> {
                jdbc.execute("SET LOCAL search_path TO " + schema);
                new DevDataSeeder(dataSource).run(null);
                transaction.setRollbackOnly();
                try {
                    action.run(mvc);
                } catch (Exception exception) {
                    throw new AssertionError(exception);
                }
            });
        } finally {
            flyway.clean();
        }
    }
}
