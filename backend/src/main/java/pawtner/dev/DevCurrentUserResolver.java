package pawtner.dev;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import pawtner.common.ApiException;
import pawtner.notification.CurrentUserResolver;

@Component
@Profile("dev")
public class DevCurrentUserResolver implements CurrentUserResolver {
    private final JdbcClient jdbc;

    public DevCurrentUserResolver(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public UUID resolve(HttpServletRequest request, boolean stream) {
        String value = request.getHeader("X-Dev-User-Id");
        if (value == null && stream) value = request.getParameter("devUserId");
        UUID id;
        try {
            id = UUID.fromString(value == null ? "" : value);
        } catch (IllegalArgumentException exception) {
            throw unauthorized();
        }
        if (!id.toString().equalsIgnoreCase(value) || !jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE id = :id)")
                .param("id", id).query(Boolean.class).single()) throw unauthorized();
        return id;
    }

    private ApiException unauthorized() {
        return new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Vui lòng đăng nhập bằng tài khoản demo.");
    }
}
