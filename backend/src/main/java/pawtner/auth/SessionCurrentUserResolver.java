package pawtner.auth;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;
import java.util.function.BooleanSupplier;
import org.springframework.stereotype.Component;
import pawtner.notification.CurrentUserResolver;

@Component
public class SessionCurrentUserResolver implements CurrentUserResolver {
    static final String COOKIE = "pawtner_session";
    private final AuthService auth;

    SessionCurrentUserResolver(AuthService auth) {
        this.auth = auth;
    }

    @Override
    public UUID resolve(HttpServletRequest request, boolean stream) {
        return auth.readSession(token(request)).user().id();
    }

    @Override
    public BooleanSupplier validity(HttpServletRequest request) {
        String token = token(request);
        return () -> auth.findSession(token).isPresent();
    }

    public static String token(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        for (Cookie cookie : cookies) {
            if (COOKIE.equals(cookie.getName())) return cookie.getValue();
        }
        return null;
    }
}
