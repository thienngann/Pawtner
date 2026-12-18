package pawtner.auth;

import jakarta.servlet.http.Cookie;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

public final class TestSessions {
    private TestSessions() {}

    public static Cookie demoLogin(MockMvc mvc, String email) throws Exception {
        return login(mvc, email, "PawtnerDemo2026!");
    }

    public static Cookie login(MockMvc mvc, String email, String password) throws Exception {
        var result = mvc.perform(post("/api/auth/login").contentType("application/json").content("""
                {"email":"%s","password":"%s"}
                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andExpect(cookie().httpOnly(SessionCurrentUserResolver.COOKIE, true))
                .andReturn();
        return result.getResponse().getCookie(SessionCurrentUserResolver.COOKIE);
    }
}
