package pawtner.shop;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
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
class PlaceDiscoveryTest {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;
    private static final String USER="00000000-0000-4000-8000-000000000101";
    private static final String SHOP="00000000-0000-4000-8000-000000000301";
    private static final String SAVED="/api/me/saved-places";
    private static final String AUTH="X-Dev-User-Id";

    @Test
    void searchMapAndSavedPlacesUseTheSamePublishedShop() throws Exception {
        var mvc=MockMvcBuilders.webAppContextSetup(context).build();
        db.update("UPDATE shops SET approved_at=now(),activated_at=now(),latitude=10,longitude=106,bookings_paused=true WHERE id=?::uuid",SHOP);
        db.update("UPDATE services SET category='spa',species=ARRAY['cat'] WHERE shop_id=?::uuid AND price=150000",SHOP);
        mvc.perform(get("/api/shops/search").param("category","spa").param("species","cat").param("maxPrice","140000"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(0));
        mvc.perform(get("/api/shops/search").param("category","spa").param("species","cat").param("maxPrice","150000"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].id").value(SHOP));
        mvc.perform(get("/api/shops/map").param("lat","10").param("lng","106").param("radiusKm","1"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].distanceKm").value(0.0))
            .andExpect(jsonPath("$.items[0].acceptingBookings").value(false));
        mvc.perform(get("/api/shops/map").param("neLat","11").param("neLng","107").param("swLat","9").param("swLng","105"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].id").value(SHOP));
        for(int i=0;i<2;i++) mvc.perform(put(SAVED+"/"+SHOP).header(AUTH,USER)).andExpect(status().isNoContent());
        mvc.perform(get("/api/shops/"+SHOP).header(AUTH,USER)).andExpect(jsonPath("$.isSaved").value(true));
        db.update("UPDATE shops SET deactivated_at=now() WHERE id=?::uuid",SHOP);
        mvc.perform(get("/api/shops/"+SHOP)).andExpect(status().isNotFound());
        mvc.perform(get(SAVED).header(AUTH,USER)).andExpect(jsonPath("$.items.length()").value(1))
            .andExpect(jsonPath("$.items[0].available").value(false)).andExpect(jsonPath("$.items[0].name").isEmpty());
        mvc.perform(delete(SAVED+"/"+SHOP).header(AUTH,USER)).andExpect(status().isNoContent());
    }
}
