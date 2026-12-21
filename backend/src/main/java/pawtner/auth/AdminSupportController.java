package pawtner.auth;

import jakarta.servlet.http.HttpServletRequest;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;
import pawtner.common.Role;

@RestController
@RequestMapping("/api/admin/support/reports")
public class AdminSupportController {
    private final AuthService auth;
    private final JdbcClient jdbc;

    AdminSupportController(AuthService auth, JdbcClient jdbc) {
        this.auth = auth;
        this.jdbc = jdbc;
    }

    record Report(UUID id, UUID userId, String feature, String description, boolean hasAttachment, OffsetDateTime createdAt) {}

    @GetMapping
    List<Report> reports(HttpServletRequest request, @RequestParam(defaultValue = "0") int offset) {
        requireAdmin(request);
        if (offset < 0) throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Vị trí không hợp lệ.");
        return jdbc.sql("""
                SELECT id, user_id, feature, description, attachment IS NOT NULL AS has_attachment, created_at
                FROM support_reports ORDER BY created_at DESC, id DESC LIMIT 50 OFFSET :offset
                """).param("offset", offset).query(Report.class).list();
    }

    @GetMapping("/{id}/attachment")
    ResponseEntity<byte[]> attachment(HttpServletRequest request, @PathVariable UUID id) {
        requireAdmin(request);
        record Attachment(byte[] bytes, String type) {}
        var attachment = jdbc.sql("SELECT attachment, attachment_type FROM support_reports WHERE id = :id AND attachment IS NOT NULL")
                .param("id", id).query((row, n) -> new Attachment(row.getBytes(1), row.getString(2))).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy ảnh đính kèm."));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(attachment.type()))
                .header("Content-Disposition", "attachment; filename=\"screenshot" + ("image/png".equals(attachment.type()) ? ".png" : ".jpg") + "\"")
                .header("X-Content-Type-Options", "nosniff").body(attachment.bytes());
    }

    private void requireAdmin(HttpServletRequest request) {
        if (auth.readSession(SessionCurrentUserResolver.token(request)).user().role() != Role.ADMIN) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền truy cập yêu cầu hỗ trợ.");
        }
    }
}
