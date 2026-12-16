package pawtner.social;

import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import jakarta.servlet.http.HttpServletRequest;
import pawtner.common.ApiException;
import pawtner.notification.CurrentUserResolver;

@Component
public class CurrentUserAccess {
    private final ObjectProvider<CurrentUserResolver> resolvers;

    public CurrentUserAccess(ObjectProvider<CurrentUserResolver> resolvers) {
        this.resolvers = resolvers;
    }

    public UUID require(HttpServletRequest request) {
        var resolver = resolvers.getIfAvailable();
        if (resolver == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Vui lòng đăng nhập.");
        return resolver.resolve(request, false);
    }

    public UUID optional(HttpServletRequest request) {
        try {
            return require(request);
        } catch (ApiException exception) {
            if (exception.status() == HttpStatus.UNAUTHORIZED && request.getHeader("X-Dev-User-Id") == null
                    && request.getHeader("Authorization") == null) {
                return null;
            }
            throw exception;
        }
    }
}
