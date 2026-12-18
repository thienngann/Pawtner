package pawtner.auth;

import jakarta.servlet.http.Cookie;
import java.util.Locale;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"pawtner.auth.mail-from=otp@example.test", "spring.mail.host=localhost"})
@ActiveProfiles("dev")
class AuthWorkflowTest {
    private static final String AUTH = "/api/auth";
    private static final String SESSION = AUTH + "/session";
    private static final String RECOVERY = AUTH + "/recovery";
    private static final String ORIGINAL = "ExamplePassword42";
    private static final String CHANGED = "ReplacementPassword51";

    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate jdbc;
    @Autowired JsonMapper json;
    @MockitoBean JavaMailSender mail;
    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    @Test
    void registersOneUserPerEmailAndEnforcesSessionAndAccountState() throws Exception {
        String email = address();
        register(" " + email.toUpperCase(Locale.ROOT) + " ").andExpect(status().isCreated());
        register(email).andExpect(status().isConflict());
        assertThat(new BCryptPasswordEncoder().matches(ORIGINAL, jdbc.queryForObject(
                "SELECT password_hash FROM users WHERE email = ?", String.class, email))).isTrue();

        var first = TestSessions.login(mvc, email, ORIGINAL);
        var second = TestSessions.login(mvc, email, ORIGINAL);
        mvc.perform(get(SESSION).cookie(first)).andExpect(status().isOk())
                .andExpect(jsonPath("$.user.email").value(email)).andExpect(jsonPath("$.user.role").value("USER"));
        mvc.perform(get("/api/admin/accounts").cookie(first)).andExpect(status().isForbidden());
        mvc.perform(delete(SESSION).cookie(first)).andExpect(status().isNoContent());
        assertRejected(first);
        mvc.perform(get(SESSION).cookie(second)).andExpect(status().isOk());

        var expired = TestSessions.login(mvc, email, ORIGINAL);
        jdbc.update("UPDATE auth_sessions SET expires_at = clock_timestamp() WHERE token_hash = ?",
                AuthService.hashToken(expired.getValue()));
        assertRejected(expired);

        var third = TestSessions.login(mvc, email, ORIGINAL);
        changePassword(second, "Incorrect1234").andExpect(status().isBadRequest());
        mvc.perform(get(SESSION).cookie(third)).andExpect(status().isOk());
        changePassword(second, ORIGINAL).andExpect(status().isNoContent());
        assertRejected(second);
        assertRejected(third);
        login(email, ORIGINAL).andExpect(status().isUnauthorized());

        var owner = TestSessions.demoLogin(mvc, "owner@pawtner.demo");
        mvc.perform(get(SESSION).cookie(owner)).andExpect(jsonPath("$.user.role").value("SHOP_OWNER"));
        var admin = TestSessions.demoLogin(mvc, "admin@pawtner.demo");
        mvc.perform(get(SESSION).cookie(admin)).andExpect(jsonPath("$.user.role").value("ADMIN"));
        mvc.perform(get("/api/admin/accounts").cookie(admin)).andExpect(status().isOk());
        var beforeLock = TestSessions.login(mvc, email, CHANGED);
        var alsoBeforeLock = TestSessions.login(mvc, email, CHANGED);
        lock(admin, email, true).andExpect(status().isNoContent());
        assertRejected(beforeLock);
        assertRejected(alsoBeforeLock);
        login(email, CHANGED).andExpect(status().isForbidden());
        lock(admin, email, false).andExpect(status().isNoContent());
        assertRejected(beforeLock);
        TestSessions.login(mvc, email, CHANGED);
    }

    @Test
    void rejectsExpiredOtpAndLimitsAttemptsThenAllowsOneReset() throws Exception {
        String email = address();
        register(email).andExpect(status().isCreated());
        var first = TestSessions.login(mvc, email, ORIGINAL);
        var second = TestSessions.login(mvc, email, ORIGINAL);
        requestOtp(email);
        requestOtp(email);
        var message = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(message.capture());
        assertThat(message.getValue().getTo()).containsExactly(email);
        String code = message.getValue().getText().replaceAll("(?s).*?([0-9]{6}).*", "$1");

        String wrongCode = code.equals("000000") ? "000001" : "000000";
        for (int attempt = 0; attempt < 5; attempt++) verifyOtp(email, wrongCode).andExpect(status().isBadRequest());
        verifyOtp(email, code).andExpect(status().isBadRequest());

        var hashes = new BCryptPasswordEncoder();
        jdbc.update("""
                UPDATE password_recoveries SET otp_hash = ?, attempts_left = 5, otp_expires_at = clock_timestamp()
                WHERE user_id = (SELECT id FROM users WHERE email = ?)
                """, hashes.encode(code), email);
        verifyOtp(email, code).andExpect(status().isBadRequest());
        jdbc.update("""
                UPDATE password_recoveries SET otp_expires_at = clock_timestamp() + INTERVAL '5 minutes'
                WHERE user_id = (SELECT id FROM users WHERE email = ?)
                """, email);

        byte[] response = verifyOtp(email, code).andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
        String grant = json.readTree(response).get("resetToken").asText();
        verifyOtp(email, code).andExpect(status().isBadRequest());
        reset(email, grant).andExpect(status().isNoContent());
        reset(email, grant).andExpect(status().isBadRequest());
        assertRejected(first);
        assertRejected(second);
        login(email, ORIGINAL).andExpect(status().isUnauthorized());
        TestSessions.login(mvc, email, CHANGED);
    }

    private String address() {
        return UUID.randomUUID() + "@example.test";
    }

    private ResultActions register(String email) throws Exception {
        return mvc.perform(post(AUTH + "/register").contentType("application/json").content("""
                {"email":"%s","fullName":"Test Account","password":"%s","role":"ADMIN"}
                """.formatted(email, ORIGINAL)));
    }

    private ResultActions login(String email, String password) throws Exception {
        return mvc.perform(post(AUTH + "/login").contentType("application/json").content("""
                {"email":"%s","password":"%s"}
                """.formatted(email, password)));
    }

    private void assertRejected(Cookie cookie) throws Exception {
        mvc.perform(get(SESSION).cookie(cookie)).andExpect(status().isUnauthorized());
    }

    private ResultActions changePassword(Cookie cookie, String current) throws Exception {
        return mvc.perform(put(AUTH + "/password").cookie(cookie).contentType("application/json").content("""
                {"currentPassword":"%s","password":"%s"}
                """.formatted(current, CHANGED)));
    }

    private ResultActions lock(Cookie admin, String email, boolean locked) throws Exception {
        return mvc.perform(patch("/api/admin/accounts/lock").cookie(admin).contentType("application/json").content("""
                {"email":"%s","locked":%s,"reason":"Integration test"}
                """.formatted(email, locked)));
    }

    private void requestOtp(String email) throws Exception {
        mvc.perform(post(RECOVERY + "/request").contentType("application/json")
                .content("{\"email\":\"%s\"}".formatted(email))).andExpect(status().isAccepted());
    }

    private ResultActions verifyOtp(String email, String code) throws Exception {
        return mvc.perform(post(RECOVERY + "/verify").contentType("application/json").content("""
                {"email":"%s","code":"%s"}
                """.formatted(email, code)));
    }

    private ResultActions reset(String email, String grant) throws Exception {
        return mvc.perform(post(RECOVERY + "/reset").contentType("application/json").content("""
                {"email":"%s","resetToken":"%s","password":"%s"}
                """.formatted(email, grant, CHANGED)));
    }

    @Test
    void generatesUniqueUsernameAllowsUpdatingAndResolvesProfileByUuidOrUsername() throws Exception {
        String email = address();
        mvc.perform(post(AUTH + "/register").contentType("application/json").content("""
                {"email":"%s","fullName":"Phạm Bảo Trâm","password":"%s"}
                """.formatted(email, ORIGINAL))).andExpect(status().isCreated());

        var cookie = TestSessions.login(mvc, email, ORIGINAL);
        var profileJson = json.readTree(mvc.perform(get("/api/profile/me").cookie(cookie))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        String userId = profileJson.get("id").asText();
        String generated = profileJson.get("username").asText();
        assertThat(generated).matches("^phambaotram\\d+$");

        mvc.perform(put("/api/profile/me").cookie(cookie).contentType("application/json").content("""
                {"fullName":"Phạm Bảo Trâm","username":"settings","gender":"Nữ","bio":""}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.username").isNotEmpty());

        mvc.perform(put("/api/profile/me").cookie(cookie).contentType("application/json").content("""
                {"fullName":"Phạm Bảo Trâm","username":"ab","gender":"Nữ","bio":""}
                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors.username").isNotEmpty());

        mvc.perform(put("/api/profile/me").cookie(cookie).contentType("application/json").content("""
                {"fullName":"Phạm Bảo Trâm","username":"PhamBaoTram","gender":"Nữ","bio":""}
                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.fieldErrors.username").value("Username này đã được sử dụng."));

        String custom = "tram_" + UUID.randomUUID().toString().substring(0, 8);
        mvc.perform(put("/api/profile/me").cookie(cookie).contentType("application/json").content("""
                {"fullName":"Phạm Bảo Trâm","username":"%s","gender":"Nữ","bio":""}
                """.formatted(custom)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value(custom));

        var viewer = TestSessions.demoLogin(mvc, "user@pawtner.demo");
        mvc.perform(get("/api/users/{idOrUsername}/profile", custom.toUpperCase(Locale.ROOT)).cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId))
                .andExpect(jsonPath("$.username").value(custom));
        mvc.perform(get("/api/users/{idOrUsername}/profile", userId).cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(userId))
                .andExpect(jsonPath("$.username").value(custom));

        String seededPostId = "00000000-0000-4000-8000-000000000701";
        mvc.perform(post("/api/posts/{id}/like", seededPostId).cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.liked").value(true))
                .andExpect(jsonPath("$.likes").value(712));
        mvc.perform(post("/api/posts/{id}/like", seededPostId).cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.liked").value(false))
                .andExpect(jsonPath("$.likes").value(711));

        var parent = TestSessions.demoLogin(mvc, "minh-khang@pawtner.demo");
        String rootId = json.readTree(mvc.perform(post("/api/posts/{id}/comments", seededPostId).cookie(parent)
                        .contentType("application/json").content("{\"text\":\"Bình luận gốc\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString()).get("id").asText();
        var commentJson = json.readTree(mvc.perform(post("/api/posts/{id}/comments", seededPostId).cookie(viewer)
                        .contentType("application/json").content("""
                                {"text":"Bình luận mới","parentAuthorId":"00000000-0000-4000-8000-000000000105","threadId":"%s"}
                                """.formatted(rootId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.authorUsername").value("nguyenminhanh"))
                .andExpect(jsonPath("$.parentAuthorUsername").value("nguyenminhkhang"))
                .andReturn().getResponse().getContentAsString());

        mvc.perform(post("/api/posts/{postId}/comments/{commentId}/like", seededPostId, commentJson.get("id").asText()).cookie(viewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.liked").value(true))
                .andExpect(jsonPath("$.likes").value(1));
    }
}
