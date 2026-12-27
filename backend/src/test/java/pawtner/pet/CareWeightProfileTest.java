package pawtner.pet;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import java.math.BigDecimal;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import pawtner.auth.TestSessions;

/** The weight a shop records replaces the one in the pet profile once the visit is completed. */
@SpringBootTest
@ActiveProfiles("dev")
@Transactional
class CareWeightProfileTest {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;

    @Test
    void completingAVisitCopiesTheRecordedWeightToTheProfile() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        var customer = TestSessions.demoLogin(mvc, "user@pawtner.demo");
        UUID user = db.queryForObject("SELECT id FROM users WHERE email='user@pawtner.demo'", UUID.class);
        UUID service = db.queryForObject("""
                SELECT v.id FROM services v JOIN shops s ON s.id=v.shop_id JOIN users u ON u.id=s.owner_id
                WHERE u.email='owner@pawtner.demo' LIMIT 1
                """, UUID.class);
        var owner = TestSessions.demoLogin(mvc, "owner@pawtner.demo");
        UUID pet = db.queryForObject("""
                INSERT INTO pets(user_id,name,weight,profile) VALUES (?,'Thử cân',9.4,'{"weightKg":9.4,"breed":"Corgi"}') RETURNING id
                """, UUID.class, user);

        UUID draft = visit(user, pet, service);
        mvc.perform(put("/api/shop/appointments/" + draft + "/result").cookie(owner)
                .contentType("application/json").content(result("4"))).andExpect(status().isNoContent());
        assertWeight(pet, "9.4");
        mvc.perform(post("/api/shop/appointments/" + draft + "/complete").cookie(owner)).andExpect(status().isNoContent());
        assertWeight(pet, "4");
        mvc.perform(get("/api/me/pets/" + pet + "/history").cookie(customer)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].weight").value("4"))
                .andExpect(jsonPath("$[0].shopName").isNotEmpty());

        complete(mvc, owner, visit(user, pet, service), "4,25 kg");
        assertWeight(pet, "4.25");
        for (String unusable : new String[] {"", "0", "khoảng 5", "99999"}) {
            complete(mvc, owner, visit(user, pet, service), unusable);
            assertWeight(pet, "4.25");
        }
        assertThat(db.queryForObject("SELECT profile->>'breed' FROM pets WHERE id=?", String.class, pet)).isEqualTo("Corgi");
    }

    private void complete(MockMvc mvc, jakarta.servlet.http.Cookie owner, UUID visit, String weight) throws Exception {
        mvc.perform(post("/api/shop/appointments/" + visit + "/complete").cookie(owner)
                .contentType("application/json").content(result(weight))).andExpect(status().isNoContent());
    }

    private static String result(String weight) {
        return "{\"performed\":\"Đã tắm\",\"weight\":\"" + weight + "\"}";
    }

    private UUID visit(UUID user, UUID pet, UUID service) {
        return db.queryForObject("""
                INSERT INTO appointments(user_id,pet_id,service_id,scheduled_at,status) VALUES (?,?,?,now(),'IN_PROGRESS') RETURNING id
                """, UUID.class, user, pet, service);
    }

    private void assertWeight(UUID pet, String expected) {
        var row = db.queryForMap("SELECT weight,(profile->>'weightKg')::numeric AS booking FROM pets WHERE id=?", pet);
        assertThat((BigDecimal) row.get("weight")).isEqualByComparingTo(expected);
        assertThat((BigDecimal) row.get("booking")).isEqualByComparingTo(expected);
    }
}
