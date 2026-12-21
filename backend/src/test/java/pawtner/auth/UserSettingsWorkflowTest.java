package pawtner.auth;

import java.util.UUID;
import java.util.regex.Pattern;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {"pawtner.auth.mail-from=otp@example.test", "spring.mail.host=localhost"})
@ActiveProfiles("dev")
@Transactional
class UserSettingsWorkflowTest {
    private static final String API = "/api/user/settings";
    @Autowired WebApplicationContext context;
    @MockitoBean JavaMailSender mail;
    MockMvc mvc;

    @BeforeEach
    void setup() { mvc = MockMvcBuilders.webAppContextSetup(context).build(); }

    @Test
    void verifiesEmailBeforeChangingItAndPersistsAccountLanguage() throws Exception {
        String old = UUID.randomUUID() + "@example.test";
        String next = UUID.randomUUID() + "@example.test";
        mvc.perform(post("/api/auth/register").contentType("application/json").content("""
                {"email":"%s","fullName":"Settings Test","password":"TestAccount42!"}
                """.formatted(old))).andExpect(status().isCreated());
        var cookie = TestSessions.login(mvc, old, "TestAccount42!");
        mvc.perform(get(API)).andExpect(status().isUnauthorized());
        mvc.perform(get(API).cookie(TestSessions.demoLogin(mvc, "owner@pawtner.demo"))).andExpect(status().isForbidden());
        mvc.perform(put(API + "/language").cookie(cookie).contentType("application/json").content("{\"language\":\"en\"}"))
                .andExpect(status().isOk());
        mvc.perform(get(API).cookie(cookie)).andExpect(jsonPath("$.language").value("en"));
        mvc.perform(post(API + "/email/request").cookie(cookie).contentType("application/json").content("{\"email\":\"" + next + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.email").value(old))
                .andExpect(jsonPath("$.emailVerified").value(false)).andExpect(jsonPath("$.pendingEmail").value(next));
        var captured = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(captured.capture());
        var matcher = Pattern.compile("\\b[0-9]{6}\\b").matcher(captured.getValue().getText());
        assertThat(matcher.find()).isTrue();
        String code = matcher.group();
        String incorrect = code.equals("000000") ? "111111" : "000000";
        mvc.perform(post(API + "/email/verify").cookie(cookie).contentType("application/json").content("{\"code\":\"" + incorrect + "\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(get(API).cookie(cookie)).andExpect(jsonPath("$.email").value(old));
        mvc.perform(post(API + "/email/verify").cookie(cookie).contentType("application/json").content("{\"code\":\"" + code + "\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.email").value(next)).andExpect(jsonPath("$.emailVerified").value(true));
    }

    @Test
    void validatesSupportAttachmentsAndRestrictsReportHistory() throws Exception {
        var cookie = TestSessions.demoLogin(mvc, "user@pawtner.demo");
        mvc.perform(get("/api/reports/history").cookie(cookie).param("userId", "00000000-0000-4000-8000-000000000102"))
                .andExpect(status().isForbidden());
        mvc.perform(multipart(API + "/support").file(new MockMultipartFile("attachment", "bad.txt", "text/plain", new byte[] {1, 2, 3}))
                .param("feature", "Trang cá nhân").param("description", "Unable to save").cookie(cookie)).andExpect(status().isBadRequest());
        mvc.perform(multipart(API + "/support").file(new MockMultipartFile("attachment", "large.png", "image/png", new byte[10_000_001]))
                .param("feature", "Trang cá nhân").param("description", "Unable to save").cookie(cookie)).andExpect(status().isBadRequest());
        mvc.perform(multipart(API + "/support").file(new MockMultipartFile("attachment", "invalid.png", "image/png", new byte[] {(byte) 137, 80, 78, 71, 13, 10, 26, 10}))
                .param("feature", "Trang cá nhân").param("description", "Unable to save").cookie(cookie)).andExpect(status().isBadRequest());
        var image = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(1, 1, BufferedImage.TYPE_INT_RGB), "png", image);
        mvc.perform(multipart(API + "/support").file(new MockMultipartFile("attachment", "valid.png", "image/png", image.toByteArray()))
                .param("feature", "Trang cá nhân").param("description", "Unable to save").cookie(cookie))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.id").isNotEmpty());
        mvc.perform(get("/api/admin/support/reports").cookie(cookie)).andExpect(status().isForbidden());
    }

    @Test
    void persistsProfileAndPrivacyAndEnforcesPasswordAndNotificationRules() throws Exception {
        String email = UUID.randomUUID() + "@example.test";
        mvc.perform(post("/api/auth/register").contentType("application/json").content("""
                {"email":"%s","fullName":"Settings Test","password":"TestAccount42!"}
                """.formatted(email))).andExpect(status().isCreated());
        var cookie = TestSessions.login(mvc, email, "TestAccount42!");
        var otherSession = TestSessions.login(mvc, email, "TestAccount42!");
        mvc.perform(put("/api/profile/me").cookie(cookie).contentType("application/json").content("""
                {"fullName":"New Name","gender":"Không muốn tiết lộ","bio":"Pet enthusiast","phone":"0123456789"}
                """)).andExpect(status().isOk());
        mvc.perform(get("/api/profile/me").cookie(cookie)).andExpect(jsonPath("$.fullName").value("New Name"))
                .andExpect(jsonPath("$.phone").value("0123456789"));
        mvc.perform(put("/api/profile/me/privacy").cookie(cookie).contentType("application/json").content("""
                {"profile":"PRIVATE","posts":"FRIENDS_ONLY","messages":"PRIVATE","pets":"PRIVATE"}
                """)).andExpect(status().isOk());
        mvc.perform(get("/api/profile/me/privacy").cookie(cookie)).andExpect(jsonPath("$.posts").value("FRIENDS_ONLY"));

        mvc.perform(put("/api/notifications/preferences").cookie(cookie).contentType("application/json").content("""
                {"inAppEnabled":false,"pushEnabled":false,"bookingEnabled":true,"messageEnabled":false,"communityEnabled":true,"systemEnabled":true,"offersEnabled":true,"emailEnabled":true}
                """)).andExpect(status().isBadRequest());
        mvc.perform(put("/api/notifications/preferences").cookie(cookie).contentType("application/json").content("""
                {"inAppEnabled":false,"pushEnabled":false,"bookingEnabled":true,"messageEnabled":false,"communityEnabled":true,"systemEnabled":true,"offersEnabled":true,"emailEnabled":false}
                """)).andExpect(status().isOk());
        mvc.perform(get("/api/notifications/preferences").cookie(cookie)).andExpect(jsonPath("$.inAppEnabled").value(false))
                .andExpect(jsonPath("$.bookingEnabled").value(true)).andExpect(jsonPath("$.offersEnabled").value(true));

        mvc.perform(put("/api/auth/password").cookie(cookie).contentType("application/json").content("""
                {"currentPassword":"WrongPassword77!","password":"ValidPassword42!"}
                """)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_CURRENT_PASSWORD"));
        mvc.perform(put("/api/auth/password").cookie(cookie).contentType("application/json").content("""
                {"currentPassword":"TestAccount42!","password":"lowercase42!"}
                """)).andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_PASSWORD"));
        mvc.perform(put("/api/auth/password").cookie(cookie).contentType("application/json").content("""
                {"currentPassword":"TestAccount42!","password":"ValidPassword42!"}
                """)).andExpect(status().isNoContent());
        mvc.perform(get("/api/auth/session").cookie(otherSession)).andExpect(status().isUnauthorized());
    }
}
