package pawtner.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;

import static pawtner.auth.SessionCurrentUserResolver.token;

@RestController
@RequestMapping("/api")
class AuthController {
    private final AuthService auth;
    private final PasswordRecoveryService recovery;
    private final EmailChangeService emailChange;
    private final boolean secureCookie;

    AuthController(AuthService auth, PasswordRecoveryService recovery, EmailChangeService emailChange,
            @Value("${pawtner.auth.secure-cookie}") boolean secureCookie) {
        this.auth = auth;
        this.recovery = recovery;
        this.emailChange = emailChange;
        this.secureCookie = secureCookie;
    }

    @PostMapping("/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    void register(@Valid @RequestBody Registration body) {
        auth.register(body.email(), body.fullName(), body.password());
    }

    @PostMapping("/auth/login")
    ResponseEntity<AuthService.Session> login(HttpServletRequest request, @Valid @RequestBody Credentials body) {
        var login = auth.login(body.email(), body.password(), token(request));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, cookie(request, login.token(), AuthService.SESSION_SECONDS))
                .body(login.session());
    }

    @GetMapping("/auth/session")
    ResponseEntity<AuthService.Session> session(HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(auth.readSession(token(request)));
    }

    @DeleteMapping("/auth/session")
    ResponseEntity<Void> logout(HttpServletRequest request) {
        auth.logout(token(request));
        return clearCookie(request);
    }

    @PostMapping("/auth/recovery/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void requestOtp(@Valid @RequestBody EmailAddress body) {
        recovery.request(body.email());
    }

    @PostMapping("/auth/recovery/verify")
    ResponseEntity<ResetGrant> verifyOtp(@Valid @RequestBody Otp body) {
        String grant = recovery.verify(body.email(), body.code());
        if (grant == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_OTP", "Mã OTP không đúng, đã hết hạn hoặc đã hết lượt thử.");
        }
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new ResetGrant(grant));
    }

    @PostMapping("/auth/recovery/reset")
    ResponseEntity<Void> reset(HttpServletRequest request, @Valid @RequestBody ResetPassword body) {
        recovery.reset(body.email(), body.resetToken(), body.password());
        String current = token(request);
        if (current != null && auth.findSession(current).isEmpty()) return clearCookie(request);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/auth/password")
    ResponseEntity<Void> changePassword(HttpServletRequest request, @Valid @RequestBody ChangePassword body) {
        auth.changePassword(token(request), body.currentPassword(), body.password());
        return clearCookie(request);
    }

    @PostMapping("/auth/email/request")
    @ResponseStatus(HttpStatus.ACCEPTED)
    void requestEmailChange(HttpServletRequest request, @Valid @RequestBody EmailAddress body) {
        emailChange.request(token(request), body.email());
    }

    @PutMapping("/auth/email")
    ResponseEntity<EmailAddress> confirmEmailChange(HttpServletRequest request, @Valid @RequestBody Otp body) {
        String updated = emailChange.confirm(token(request), body.email(), body.code());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(new EmailAddress(updated));
    }

    @GetMapping("/admin/accounts")
    ResponseEntity<List<AuthService.AccountSummary>> accounts(HttpServletRequest request) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(auth.accounts(token(request)));
    }

    @PatchMapping("/admin/accounts/lock")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void changeLock(HttpServletRequest request, @Valid @RequestBody ChangeLock body) {
        if (body.locked() == null || (body.locked() && (body.reason() == null || body.reason().isBlank()))) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LOCK", "Nhập lý do khóa tài khoản.");
        }
        auth.setAccountLock(token(request), body.email(), body.locked() ? body.reason().strip() : null,
                body.locked() ? body.lockUntil() : null);
    }

    private ResponseEntity<Void> clearCookie(HttpServletRequest request) {
        return ResponseEntity.noContent().cacheControl(CacheControl.noStore())
                .header(HttpHeaders.SET_COOKIE, cookie(request, "", 0)).build();
    }

    private String cookie(HttpServletRequest request, String value, int seconds) {
        return ResponseCookie.from(SessionCurrentUserResolver.COOKIE, value)
                .httpOnly(true).secure(secureCookie || request.isSecure()).sameSite("Strict")
                .path("/api").maxAge(Duration.ofSeconds(seconds)).build().toString();
    }

    private static String trim(String value) { return value == null ? null : value.strip(); }

    record Registration(@NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 120) String fullName, @NotBlank @Size(max = 256) String password) {
        Registration { email = trim(email); fullName = trim(fullName); }
    }
    record Credentials(@NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(max = 256) String password) {
        Credentials { email = trim(email); }
    }
    record EmailAddress(@NotBlank @Email @Size(max = 254) String email) {
        EmailAddress { email = trim(email); }
    }
    record Otp(@NotBlank @Email @Size(max = 254) String email, @NotBlank @Pattern(regexp = "[0-9]{6}") String code) {
        Otp { email = trim(email); }
    }
    record ResetPassword(@NotBlank @Email @Size(max = 254) String email, @NotBlank @Size(max = 43) String resetToken,
            @NotBlank @Size(max = 256) String password) {
        ResetPassword { email = trim(email); }
    }
    record ChangePassword(@NotBlank @Size(max = 256) String currentPassword, @NotBlank @Size(max = 256) String password) {}
    record ChangeLock(@NotBlank @Email @Size(max = 254) String email, Boolean locked,
            @Size(max = 500) String reason, OffsetDateTime lockUntil) {
        ChangeLock { email = trim(email); }
    }
    record ResetGrant(String resetToken) {}
}
