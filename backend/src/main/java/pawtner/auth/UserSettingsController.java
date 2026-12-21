package pawtner.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import pawtner.common.ApiException;
import pawtner.common.ImageValidation;

@RestController
@RequestMapping("/api/user/settings")
public class UserSettingsController {
    private static final Set<String> SUPPORT_FEATURES = Set.of("Trang cá nhân", "Tài khoản & bảo mật", "Lịch hẹn", "Nhắn tin",
            "Cộng đồng", "Hồ sơ thú cưng", "Thông báo", "Khác");
    private final UserSettingsService settings;
    private final JdbcClient jdbc;

    UserSettingsController(UserSettingsService settings, JdbcClient jdbc) {
        this.settings = settings;
        this.jdbc = jdbc;
    }

    record Language(@NotBlank @Pattern(regexp = "vi|en") String language) {}
    record EmailRequest(@NotBlank @Email @Size(max = 254) String email) {}
    record Verification(@NotBlank @Pattern(regexp = "[0-9]{6}") String code) {}
    record SupportReceipt(UUID id, OffsetDateTime createdAt) {}

    @GetMapping
    UserSettingsService.Preferences preferences(HttpServletRequest request) {
        return settings.preferences(user(request));
    }

    @PutMapping("/language")
    UserSettingsService.Preferences language(HttpServletRequest request, @Valid @RequestBody Language body) {
        return settings.language(user(request), body.language());
    }

    @PostMapping("/email/request")
    UserSettingsService.Preferences email(HttpServletRequest request, @Valid @RequestBody EmailRequest body) {
        return settings.requestEmail(user(request), body.email());
    }

    @PostMapping("/email/verify")
    UserSettingsService.Preferences verify(HttpServletRequest request, @Valid @RequestBody Verification body) {
        UUID id = user(request);
        if (!settings.verifyEmail(id, body.code())) throw new ApiException(HttpStatus.BAD_REQUEST,
                "INVALID_VERIFICATION", "Mã xác minh không hợp lệ hoặc đã hết hạn.");
        return settings.preferences(id);
    }

    @PostMapping("/support")
    @ResponseStatus(HttpStatus.CREATED)
    SupportReceipt support(HttpServletRequest request, @RequestParam String feature, @RequestParam String description,
            @RequestParam(required = false) MultipartFile attachment) throws IOException {
        UUID id = user(request);
        if (!SUPPORT_FEATURES.contains(feature) || description.isBlank() || description.length() > 1000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Chọn tính năng và nhập mô tả tối đa 1.000 ký tự.");
        }
        byte[] bytes = null;
        String type = null;
        if (attachment != null) {
            if (attachment.isEmpty() || attachment.getSize() > 10_000_000) throw invalidAttachment();
            bytes = attachment.getBytes();
            type = attachment.getContentType();
            if (!ImageValidation.matches(bytes, type)) throw invalidAttachment();
        }
        return jdbc.sql("""
                INSERT INTO support_reports (id, user_id, feature, description, attachment, attachment_type)
                VALUES (:reportId, :id, :feature, :description, :attachment, :type) RETURNING id, created_at
                """).param("reportId", UUID.randomUUID()).param("id", id).param("feature", feature.strip())
                .param("description", description.strip()).param("attachment", bytes).param("type", type)
                .query(SupportReceipt.class).single();
    }

    private static ApiException invalidAttachment() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_ATTACHMENT", "Chỉ chấp nhận ảnh PNG hoặc JPG tối đa 10 MB.");
    }

    private UUID user(HttpServletRequest request) {
        return settings.requireUser(SessionCurrentUserResolver.token(request));
    }
}
