package pawtner.pet;

import pawtner.auth.TestSessions;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest
@ActiveProfiles("dev")
@Transactional
class PetWorkflowTest {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;
    private static final String USER="00000000-0000-4000-8000-000000000101";
    private static final String SHOP="00000000-0000-4000-8000-000000000102";
    private static final String PET="/api/me/pets/00000000-0000-4000-8000-000000000202";
    private static final String ID="00000000-0000-4000-8000-000000000502";
    private static final String VISIT="/api/shop/appointments/"+ID;

    @Test
    void liveConsentAndCompletionRespectOwnershipAndNotifyBothInboxes() throws Exception {
        var mvc=MockMvcBuilders.webAppContextSetup(context).build();
        var user = TestSessions.demoLogin(mvc, "user@pawtner.demo");
        var owner = TestSessions.demoLogin(mvc, "owner@pawtner.demo");
        mvc.perform(get(PET).cookie(owner)).andExpect(status().isNotFound());
        mvc.perform(get(VISIT+"/pet").cookie(user)).andExpect(status().isNotFound());
        mvc.perform(patch(PET).cookie(user).contentType("application/json")
            .content("{\"shareCare\":true,\"careNotes\":\"gentle handling\"}")).andExpect(status().isOk());
        mvc.perform(get(VISIT+"/pet").cookie(owner)).andExpect(jsonPath("$.careNotes").value("gentle handling"));
        mvc.perform(patch(PET).cookie(user).contentType("application/json")
            .content("{\"shareCare\":false}")).andExpect(status().isOk());
        mvc.perform(get(VISIT+"/pet").cookie(owner)).andExpect(jsonPath("$.careNotes").doesNotHaveJsonPath());
        db.update("UPDATE appointments SET status='IN_PROGRESS' WHERE id=?::uuid",ID);
        mvc.perform(put(VISIT+"/result").cookie(owner).contentType("application/json")
            .content("{\"performed\":\"Grooming\"}")).andExpect(status().isNoContent());
        mvc.perform(get(PET+"/history").cookie(user)).andExpect(jsonPath("$.length()").value(0));
        db.update("INSERT INTO notification_preferences(user_id,booking_enabled) VALUES (?::uuid,false) ON CONFLICT(user_id) DO UPDATE SET booking_enabled=false",USER);
        for(int i=0;i<2;i++) mvc.perform(post(VISIT+"/complete").cookie(owner)).andExpect(status().isNoContent());
        mvc.perform(get(PET+"/history").cookie(user)).andExpect(jsonPath("$.length()").value(1))
            .andExpect(jsonPath("$[0].appointmentId").value(ID));
        assertThat(db.queryForList("SELECT user_id::text FROM notifications WHERE data->>'appointmentId'=? AND body LIKE '%COMPLETED%'",String.class,ID))
            .containsExactlyInAnyOrder(USER,SHOP);
    }
}
