package pawtner.notification;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.util.UUID;
import javax.sql.DataSource;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;
import pawtner.dev.DevDataSeeder;
import pawtner.common.ApiException;
import org.springframework.http.HttpStatus;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@ActiveProfiles("dev")
class NotificationControllerTest {
    @TestConfiguration
    static class HeaderResolverConfiguration {
        @Bean
        @Primary
        CurrentUserResolver notificationTestResolver() {
            return new CurrentUserResolver() {
                @Override
                public UUID resolve(jakarta.servlet.http.HttpServletRequest request, boolean stream) {
                    try {
                        return UUID.fromString(request.getHeader(HEADER));
                    } catch (RuntimeException ex) {
                        throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Vui lòng đăng nhập.");
                    }
                }

                @Override
                public java.util.function.BooleanSupplier validity(jakarta.servlet.http.HttpServletRequest request) {
                    return () -> true;
                }
            };
        }
    }
    private static final String USER = "00000000-0000-4000-8000-000000000101";
    private static final String OWNER = "00000000-0000-4000-8000-000000000102";
    private static final String HEADER = "X-Dev-User-Id";
    private static final String INBOX = "/api/notifications";
    private static final String PREFERENCES = INBOX + "/preferences";
    private static final String COUNT = INBOX + "/unread-count";

    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    @Autowired WebApplicationContext context;
    @Autowired JsonMapper json;

    @Test
    void isolatesInboxAndPreferencesAndPersistsReadState() throws Exception {
        String schema = "notification_test_" + UUID.randomUUID().toString().replace("-", "");
        var flyway = Flyway.configure().dataSource(dataSource).defaultSchema(schema).cleanDisabled(false).load();
        try {
            flyway.migrate();
            var mvc = MockMvcBuilders.webAppContextSetup(context).build();
            new TransactionTemplate(transactions).executeWithoutResult(transaction -> {
                jdbc.execute("SET LOCAL search_path TO " + schema);
                new DevDataSeeder(dataSource).run(null);
                transaction.setRollbackOnly();

                try {
                    mvc.perform(get(INBOX).param("devUserId", USER))
                            .andExpect(status().isUnauthorized())
                            .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
                    mvc.perform(get(INBOX + "/stream").accept("text/event-stream"))
                            .andExpect(status().isUnauthorized())
                            .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
                    mvc.perform(get(INBOX).header(HEADER, USER).param("cursor", "invalid"))
                            .andExpect(status().isBadRequest());
                    mvc.perform(get(PREFERENCES).header(HEADER, USER))
                            .andExpect(status().isOk())
                            .andExpect(jsonPath("$.inAppEnabled").value(true))
                            .andExpect(jsonPath("$.pushEnabled").value(false))
                            .andExpect(jsonPath("$.bookingEnabled").value(true))
                            .andExpect(jsonPath("$.messageEnabled").value(true))
                            .andExpect(jsonPath("$.communityEnabled").value(true))
                            .andExpect(jsonPath("$.systemEnabled").value(true));
                    mvc.perform(put(PREFERENCES).header(HEADER, USER).contentType("application/json").content("{}"))
                            .andExpect(status().isBadRequest())
                            .andExpect(jsonPath("$.code").value("VALIDATION_ERROR"));
                    mvc.perform(put(PREFERENCES).header(HEADER, USER).contentType("application/json").content("""
                            {"inAppEnabled":false,"pushEnabled":false,"bookingEnabled":false,
                            "messageEnabled":true,"communityEnabled":true,"systemEnabled":true}
                            """)).andExpect(status().isOk());
                    mvc.perform(get(PREFERENCES).header(HEADER, USER))
                            .andExpect(jsonPath("$.inAppEnabled").value(false))
                            .andExpect(jsonPath("$.bookingEnabled").value(false));
                    mvc.perform(get(PREFERENCES).header(HEADER, OWNER))
                            .andExpect(jsonPath("$.bookingEnabled").value(true));

                    for (String type : new String[] {"BOOKING", "SYSTEM", "MESSAGE"}) {
                        mvc.perform(post("/api/dev/notifications/test").header(HEADER, USER)
                                .contentType("application/json").content("""
                                        {"type":"%s","title":"Thử nghiệm","body":"Thông báo","url":"/home"}
                                        """.formatted(type))).andExpect(status().isNoContent());
                    }
                    mvc.perform(get(COUNT).header(HEADER, USER)).andExpect(jsonPath("$.unreadCount").value(2));
                    mvc.perform(get(COUNT).header(HEADER, OWNER)).andExpect(jsonPath("$.unreadCount").value(0));
                    mvc.perform(get(INBOX).header(HEADER, OWNER)).andExpect(jsonPath("$.items").isEmpty());

                    // now() is the transaction timestamp, so these rows also exercise the UUID tie-breaker.
                    var first = json.readTree(mvc.perform(get(INBOX).header(HEADER, USER).param("size", "1"))
                            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                            .andReturn().getResponse().getContentAsByteArray());
                    String id = first.at("/items/0/id").asText();
                    var second = json.readTree(mvc.perform(get(INBOX).header(HEADER, USER)
                            .param("cursor", first.get("nextCursor").asText()).param("size", "1"))
                            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(1))
                            .andReturn().getResponse().getContentAsByteArray());
                    assertEquals(first.at("/items/0/createdAt"), second.at("/items/0/createdAt"));
                    assertNotEquals(id, second.at("/items/0/id").asText());

                    String read = INBOX + "/" + id + "/read";
                    mvc.perform(patch(read).header(HEADER, OWNER)).andExpect(status().isNotFound());
                    var readResult = mvc.perform(patch(read).header(HEADER, USER))
                            .andExpect(status().isOk()).andReturn().getResponse();
                    var readAt = json.readTree(readResult.getContentAsByteArray()).get("readAt").asText();
                    mvc.perform(patch(read).header(HEADER, USER))
                            .andExpect(jsonPath("$.readAt").value(readAt));
                    mvc.perform(get(INBOX).header(HEADER, USER).param("unreadOnly", "true"))
                            .andExpect(jsonPath("$.items.length()").value(1));
                    mvc.perform(get(COUNT).header(HEADER, USER)).andExpect(jsonPath("$.unreadCount").value(1));
                    mvc.perform(patch(INBOX + "/read-all").header(HEADER, USER)).andExpect(status().isNoContent());
                    mvc.perform(get(COUNT).header(HEADER, USER)).andExpect(jsonPath("$.unreadCount").value(0));
                    mvc.perform(get(INBOX).header(HEADER, USER).param("unreadOnly", "true"))
                            .andExpect(jsonPath("$.items").isEmpty());
                } catch (Exception exception) {
                    throw new AssertionError(exception);
                }
            });
        } finally {
            flyway.clean();
        }
    }
}
