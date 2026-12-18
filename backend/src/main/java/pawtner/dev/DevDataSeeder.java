package pawtner.dev;

import java.nio.charset.StandardCharsets;
import javax.sql.DataSource;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("dev")
@Order(0)
public class DevDataSeeder implements ApplicationRunner {
    private final DataSource dataSource;

    public DevDataSeeder(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        var seed = new ResourceDatabasePopulator(
                new ClassPathResource("db/demo/seed.sql"),
                new ClassPathResource("db/demo/video-feed.sql"));
        seed.setSqlScriptEncoding(StandardCharsets.UTF_8.name());
        seed.execute(dataSource);
    }
}
