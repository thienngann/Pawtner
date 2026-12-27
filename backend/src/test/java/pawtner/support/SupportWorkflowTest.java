package pawtner.support;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import pawtner.auth.TestSessions;

@SpringBootTest
@ActiveProfiles("dev")
@Transactional
class SupportWorkflowTest {
    private static final String REPORTS = "/api/admin/support/reports";
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;

    @Test
    void adminReceivesAndResolvesHelpCenterReports() throws Exception {
        db.update("DELETE FROM support_requests");
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        var user = TestSessions.demoLogin(mvc, "user@pawtner.demo");
        var admin = TestSessions.demoLogin(mvc, "admin@pawtner.demo");
        byte[] png = {(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a};

        String first = JsonPath.read(mvc.perform(multipart("/api/support/report")
                .file(new MockMultipartFile("attachment", "loi.png", "image/png", png))
                .param("feature", "Tin nhắn").param("description", "Không gửi được ảnh").cookie(user))
                .andExpect(status().isAccepted()).andReturn().getResponse().getContentAsString(), "$.id");
        String second = JsonPath.read(mvc.perform(multipart("/api/support/report")
                .param("feature", "Khác").param("description", "Trang bị trắng").cookie(user))
                .andExpect(status().isAccepted()).andReturn().getResponse().getContentAsString(), "$.id");
        // Both rows share the test transaction's now(), so give them distinct times.
        db.update("UPDATE support_requests SET created_at = created_at - INTERVAL '1 minute' WHERE id = ?::uuid", first);

        mvc.perform(get(REPORTS).cookie(user)).andExpect(status().isForbidden());
        mvc.perform(patch(REPORTS + "/" + first).cookie(user).param("resolved", "true")).andExpect(status().isForbidden());
        mvc.perform(get(REPORTS).cookie(admin)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2))
                .andExpect(jsonPath("$[0].id").value(second))
                .andExpect(jsonPath("$[1].email").value("user@pawtner.demo"))
                .andExpect(jsonPath("$[1].hasAttachment").value(true));
        mvc.perform(get(REPORTS + "/" + first + "/attachment").cookie(admin))
                .andExpect(status().isOk()).andExpect(content().bytes(png));

        mvc.perform(patch(REPORTS + "/" + second).cookie(admin).param("resolved", "true")).andExpect(status().isNoContent());
        mvc.perform(get(REPORTS).cookie(admin))
                .andExpect(jsonPath("$[0].id").value(first))
                .andExpect(jsonPath("$[1].resolvedAt").isNotEmpty());
        mvc.perform(patch(REPORTS + "/" + second).cookie(admin).param("resolved", "false")).andExpect(status().isNoContent());
        mvc.perform(get(REPORTS).cookie(admin)).andExpect(jsonPath("$[0].id").value(second));
        mvc.perform(patch(REPORTS + "/00000000-0000-4000-8000-00000000dead").cookie(admin).param("resolved", "true"))
                .andExpect(status().isNotFound());
    }
}
