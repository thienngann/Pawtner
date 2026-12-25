package pawtner.shop;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.context.WebApplicationContext;

import pawtner.dev.DevDataSeeder;

@SpringBootTest
class ShopControllerTest {
    private static final String SHOP_ID = "00000000-0000-4000-8000-000000000301";

    @Autowired DataSource dataSource;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactionManager;
    @Autowired WebApplicationContext context;

    @Test
    void returnsSeededShopsAndServices() throws Exception {
        String schema = "shop_test_" + UUID.randomUUID().toString().replace("-", "");
        var flyway = Flyway.configure().dataSource(dataSource).defaultSchema(schema).cleanDisabled(false).load();
        try {
            flyway.migrate();
            var mvc = MockMvcBuilders.webAppContextSetup(context).build();
            new TransactionTemplate(transactionManager).executeWithoutResult(status -> {
                jdbc.execute("SET LOCAL search_path TO " + schema);
                new DevDataSeeder(dataSource).run(null);
                try {
                    jdbc.update("UPDATE shops SET activated_at=NULL, approved_at=NULL");
                    mvc.perform(get("/api/shops")).andExpect(jsonPath("$", hasSize(0)));
                    jdbc.update("UPDATE shops SET approved_at=now(), activated_at=now()");
                    jdbc.update("UPDATE reviews SET appointment_id='00000000-0000-4000-8000-000000000501' WHERE id='00000000-0000-4000-8000-000000000601'");
                    mvc.perform(get("/api/shops"))
                            .andExpect(status().isOk())
                            .andExpect(jsonPath("$", hasSize(7)))
                            .andExpect(jsonPath("$[?(@.id == '%s')].name", SHOP_ID).value("Nhà Của Cún Mèo"))
                            .andExpect(jsonPath("$[?(@.id == '%s')].openingHours", SHOP_ID).value("08:00 - 20:00"))
                            .andExpect(jsonPath("$[?(@.name == 'PetCare PawPaw')].averageRating").value(org.hamcrest.Matchers.contains(org.hamcrest.Matchers.nullValue())))
                            .andExpect(jsonPath("$[?(@.name == 'PetCare PawPaw')].reviewCount").value(0))
                            .andExpect(jsonPath("$[*].ownerId").isEmpty())
                            .andExpect(jsonPath("$[*].password_hash").isEmpty());
                    mvc.perform(get("/api/shops/{id}", SHOP_ID))
                            .andExpect(status().isOk())
                            .andExpect(jsonPath("$.id").value(SHOP_ID))
                            .andExpect(jsonPath("$.name").value("Nhà Của Cún Mèo"))
                            .andExpect(jsonPath("$.address").value("123 Nguyễn Đình Chiểu, Phường Xuân Hòa, TP. Hồ Chí Minh"))
                            .andExpect(jsonPath("$.phone").value("028 3822 4567"))
                            .andExpect(jsonPath("$.openingHours").value("08:00 - 20:00"))
                            .andExpect(jsonPath("$.imageUrl").value("/demo/shops/shorthair.jpg"))
                            .andExpect(jsonPath("$.category").value("Pet shop"))
                            .andExpect(jsonPath("$.description").isNotEmpty())
                            .andExpect(jsonPath("$.averageRating").value(5.0))
                            .andExpect(jsonPath("$.reviewCount").value(1))
                            .andExpect(jsonPath("$.services", hasSize(2)))
                            .andExpect(jsonPath("$.services[0].id").value("00000000-0000-4000-8000-000000000401"))
                            .andExpect(jsonPath("$.services[0].name").value("Tắm và sấy lông"))
                            .andExpect(jsonPath("$.services[0].price").value(150000))
                            .andExpect(jsonPath("$.services[0].description").isNotEmpty())
                            .andExpect(jsonPath("$.services[0].durationMinutes").value(60))
                            .andExpect(jsonPath("$.services[1].durationMinutes").value(45))
                            .andExpect(jsonPath("$.reviews", hasSize(1)))
                            .andExpect(jsonPath("$.reviews[0].id").value("00000000-0000-4000-8000-000000000601"))
                            .andExpect(jsonPath("$.reviews[0].reviewerName").value("Nguyễn Minh Anh"))
                            .andExpect(jsonPath("$.reviews[0].rating").value(5))
                            .andExpect(jsonPath("$.reviews[0].comment").isNotEmpty())
                            .andExpect(jsonPath("$.reviews[0].createdAt").isString())
                            .andExpect(jsonPath("$.reviews[0].passwordHash").doesNotHaveJsonPath())
                            .andExpect(jsonPath("$.reviews[0].userId").doesNotHaveJsonPath())
                            .andExpect(jsonPath("$.reviews[0].email").doesNotHaveJsonPath());
                    mvc.perform(get("/api/shops/{id}/stats", SHOP_ID))
                            .andExpect(status().isOk())
                            .andExpect(jsonPath("$.views").value(0))
                            .andExpect(jsonPath("$.likes").value(0));
                    mvc.perform(get("/api/posts/shop/{id}", SHOP_ID))
                            .andExpect(status().isOk())
                            .andExpect(jsonPath("$", hasSize(0)));
                    mvc.perform(get("/api/shops/{id}", "00000000-0000-4000-8000-000000000399"))
                            .andExpect(status().isNotFound())
                            .andExpect(jsonPath("$.code").value("NOT_FOUND"));
                } catch (Exception exception) {
                    throw new AssertionError(exception);
                }
            });
        } finally {
            flyway.clean();
        }
    }

    @Test
    void rejectsInvalidAndNonCanonicalUuids() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        for (String id : new String[] {"invalid", "1-1-1-1-1"}) {
            mvc.perform(get("/api/shops/{id}", id))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.code").value("BAD_REQUEST"));
        }
    }
}
