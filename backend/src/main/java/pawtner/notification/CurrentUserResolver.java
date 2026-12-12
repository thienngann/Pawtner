package pawtner.notification;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import java.util.function.BooleanSupplier;

public interface CurrentUserResolver {
    UUID resolve(HttpServletRequest request, boolean stream);
    BooleanSupplier validity(HttpServletRequest request);
}
