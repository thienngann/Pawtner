package pawtner.notification;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

public interface CurrentUserResolver {
    UUID resolve(HttpServletRequest request, boolean stream);
}
