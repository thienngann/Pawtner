package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import pawtner.auth.SessionCurrentUserResolver;
import pawtner.common.ApiException;
import pawtner.notification.CurrentUserResolver;

@Component
class ShopViewer {
    private final ObjectProvider<CurrentUserResolver> resolvers;

    ShopViewer(ObjectProvider<CurrentUserResolver> resolvers) {
        this.resolvers = resolvers;
    }

    UUID required(HttpServletRequest request) {
        var resolver = resolvers.getIfAvailable();
        if (resolver == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Vui lòng đăng nhập.");
        return resolver.resolve(request, false);
    }

    UUID optional(HttpServletRequest request) {
        try {
            return required(request);
        } catch (ApiException e) {
            if (e.status() == HttpStatus.UNAUTHORIZED && SessionCurrentUserResolver.token(request) == null
                    && request.getHeader("Authorization") == null) return null;
            throw e;
        }
    }
}
