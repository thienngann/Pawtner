package pawtner.dev;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import javax.sql.DataSource;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

@SpringBootTest
class DevDataSeederTest {
    @Autowired
    private DataSource dataSource;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private PlatformTransactionManager transactionManager;

    @Test
    void upgradesFromV25WithoutChangingLegacyRowsOrChecksums() {
        String schema = "video_upgrade_" + UUID.randomUUID().toString().replace("-", "");
        var v25 = Flyway.configure().dataSource(dataSource).defaultSchema(schema).target("25").load();
        var latest = Flyway.configure().dataSource(dataSource).defaultSchema(schema).cleanDisabled(false).load();
        try {
            v25.migrate();
            String oldPosts = "SELECT count(*) FROM " + schema + ".posts";
            String oldCounters = "SELECT sum(likes + saves + comments + views) FROM " + schema + ".posts";
            var before = List.of(count(oldPosts), count(oldCounters));
            String checksums = "SELECT checksum FROM " + schema + ".flyway_schema_history"
                    + " WHERE version IS NOT NULL ORDER BY installed_rank";
            var original = jdbc.queryForList(checksums, Integer.class);
            assertThat(count("SELECT count(*) FROM " + schema + ".users"
                    + " WHERE email='admin@pawtner.demo' AND password_hash='!legacy-video-seed-disabled'")).isEqualTo(1);

            assertThat(latest.migrate().migrationsExecuted).isEqualTo(11);
            assertThat(latest.migrate().migrationsExecuted).isZero();
            assertThat(List.of(count(oldPosts), count(oldCounters))).isEqualTo(before);
            assertThat(jdbc.queryForList(checksums, Integer.class)).startsWith(original.toArray(Integer[]::new));
            assertThat(count("SELECT count(*) FROM " + schema + ".posts WHERE hashtags LIKE '%#PawtnerDemo%'")).isZero();
        } finally {
            latest.clean();
        }
    }

    @Test
    void seedsTwiceWithoutDuplicatesOrOrphans() {
        String schema = "seed_test_" + UUID.randomUUID().toString().replace("-", "");
        var flyway = Flyway.configure()
                .dataSource(dataSource)
                .defaultSchema(schema)
                .cleanDisabled(false)
                .load();
        try {
            Flyway.configure().dataSource(dataSource).defaultSchema(schema).target("2").load().migrate();
            var transaction = new TransactionTemplate(transactionManager);
            transaction.executeWithoutResult(status -> {
                jdbc.execute("SET LOCAL search_path TO " + schema);
                insertLegacyShop();
            });
            flyway.migrate();
            transaction.executeWithoutResult(status -> {
                jdbc.execute("SET LOCAL search_path TO " + schema);
                assertThat(count("SELECT count(*) FROM shops WHERE address IS NULL")).isEqualTo(1);
                assertThat(count("SELECT count(*) FROM services WHERE duration_minutes IS NULL")).isEqualTo(1);
            });
            var seeder = new DevDataSeeder(dataSource);
            for (int run = 0; run < 2; run++) {
                transaction.executeWithoutResult(status -> {
                    jdbc.execute("SET LOCAL search_path TO " + schema);
                    seeder.run(null);
                    assertDemoData();
                });
            }
        } finally {
            flyway.clean();
        }
    }

    private void insertLegacyShop() {
        jdbc.update("""
                INSERT INTO users (id, email, password_hash, full_name, role)
                VALUES ('00000000-0000-4000-8000-000000000102', 'owner@pawtner.demo',
                        ?, 'Trần Hoàng Nam', 'SHOP_OWNER')
                """, new BCryptPasswordEncoder().encode("PawtnerDemo2026!"));
        jdbc.update("""
                INSERT INTO shops (id, owner_id, name)
                VALUES ('00000000-0000-4000-8000-000000000301',
                        '00000000-0000-4000-8000-000000000102', 'Nhà Của Cún Mèo')
                """);
        jdbc.update("""
                INSERT INTO services (id, shop_id, name, price, description)
                VALUES ('00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000301',
                        'Tắm và sấy lông', 150000, 'Tắm bằng dầu gội dịu nhẹ, sấy khô và chải lông.')
                """);
    }

    private void assertDemoData() {
        assertThat(List.of(
                count("SELECT count(*) FROM users"),
                count("SELECT count(*) FROM pets"),
                count("SELECT count(*) FROM shops"),
                count("SELECT count(*) FROM services"),
                count("SELECT count(*) FROM appointments"),
                count("SELECT count(*) FROM reviews")))
                .containsExactly(16L, 25L, 7L, 20L, 19L, 11L);
        assertThat(count("SELECT count(*) FROM posts WHERE video_url IS NOT NULL")).isEqualTo(54);
        assertThat(count("SELECT count(DISTINCT video_url) FROM posts WHERE visibility='PUBLIC'")).isEqualTo(30);
        assertThat(count("""
                SELECT count(*) FROM shops
                WHERE address IS NULL OR phone IS NULL OR opening_hours IS NULL
                   OR image_url IS NULL OR category IS NULL OR description IS NULL
                """)).isZero();
        assertThat(count("SELECT count(*) FROM services WHERE duration_minutes IS NULL")).isZero();
        assertThat(jdbc.queryForList("""
                SELECT u.username || ': ' || s.name
                FROM shops s JOIN users u ON u.id = s.owner_id
                """, String.class)).containsExactlyInAnyOrder(
                "phanlong: Nhà Của Cún Mèo", "phamlinh: PetLovers Store", "hophuc: PawCare Clinic",
                "tranhoangnam: Milu Pet Spa", "petproowner: Bệnh viện thú y PetPro",
                "pawpawowner: PetCare PawPaw", "happypawsowner: Happy Paws Hotel");
        assertThat(count("""
                SELECT
                    (SELECT count(*) FROM pets p LEFT JOIN users u ON u.id = p.user_id
                     WHERE u.id IS NULL)
                  + (SELECT count(*) FROM shops s LEFT JOIN users u ON u.id = s.owner_id
                     WHERE u.id IS NULL OR u.role <> 'SHOP_OWNER')
                  + (SELECT count(*) FROM services s LEFT JOIN shops sh ON sh.id = s.shop_id
                     WHERE sh.id IS NULL)
                  + (SELECT count(*) FROM reviews r
                     LEFT JOIN users u ON u.id = r.user_id LEFT JOIN shops sh ON sh.id = r.shop_id
                     WHERE u.id IS NULL OR u.role <> 'USER' OR sh.id IS NULL)
                  + (SELECT count(*) FROM appointments a
                     LEFT JOIN users u ON u.id = a.user_id
                     LEFT JOIN pets p ON p.id = a.pet_id AND p.user_id = a.user_id
                     LEFT JOIN services s ON s.id = a.service_id
                     WHERE u.id IS NULL OR p.id IS NULL OR s.id IS NULL)
                """)).isZero();
        assertThat(jdbc.queryForList("SELECT status FROM appointments", String.class))
                .contains("COMPLETED", "CONFIRMED", "PENDING");
        assertThat(jdbc.queryForList("SELECT name FROM pets", String.class))
                .contains("Bánh Bao", "Mướp");
        var bcrypt = new BCryptPasswordEncoder();
        assertThat(jdbc.queryForList("SELECT password_hash FROM users", String.class))
                .allSatisfy(hash -> assertThat(bcrypt.matches("PawtnerDemo2026!", hash)).isTrue());
    }

    private long count(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }
}
