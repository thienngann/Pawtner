package pawtner.support;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import pawtner.common.ApiException;
import pawtner.social.CurrentUserAccess;

@RestController
@RequestMapping("/api")
public class SupportController {
    private static final long MAX_ATTACHMENT_BYTES = 10_000_000L;
    private final CurrentUserAccess currentUser;
    private final JdbcClient jdbc;

    public SupportController(CurrentUserAccess currentUser, JdbcClient jdbc) {
        this.currentUser = currentUser;
        this.jdbc = jdbc;
    }

    @PostMapping("/support/report")
    @Transactional
    @org.springframework.web.bind.annotation.ResponseStatus(HttpStatus.ACCEPTED)
    public AcceptedReport submit(HttpServletRequest request, @RequestParam String feature,
            @RequestParam String description, @RequestParam(required = false) MultipartFile attachment) {
        String cleanFeature = feature.strip();
        String cleanDescription = description.strip();
        if (cleanFeature.isEmpty() || cleanFeature.length() > 120 || cleanDescription.isEmpty()
                || cleanDescription.length() > 1000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SUPPORT_REPORT", "Chọn tính năng và nhập mô tả từ 1 đến 1.000 ký tự.");
        }
        byte[] bytes = null;
        String contentType = null;
        String fileName = null;
        if (attachment != null && !attachment.isEmpty()) {
            contentType = attachment.getContentType();
            if (attachment.getSize() > MAX_ATTACHMENT_BYTES
                    || !("image/png".equals(contentType) || "image/jpeg".equals(contentType))) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SUPPORT_ATTACHMENT", "Ảnh đính kèm phải là PNG hoặc JPG tối đa 10 MB.");
            }
            try {
                bytes = attachment.getBytes();
            } catch (IOException exception) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SUPPORT_ATTACHMENT", "Không thể đọc ảnh đính kèm.");
            }
            if (!validImageSignature(contentType, bytes)) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_SUPPORT_ATTACHMENT", "Nội dung tệp không khớp định dạng PNG hoặc JPG.");
            }
            fileName = attachment.getOriginalFilename();
        }
        UUID userId = currentUser.require(request);
        jdbc.sql("SELECT id FROM users WHERE id = :user FOR UPDATE").param("user", userId)
                .query(UUID.class).optional().orElseThrow(() ->
                        new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Vui lòng đăng nhập lại."));
        long recentCount = jdbc.sql("""
                SELECT count(*) FROM support_requests
                WHERE user_id = :user AND created_at >= now() - INTERVAL '1 hour'
                """).param("user", userId).query(Long.class).single();
        if (recentCount >= 5) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "SUPPORT_RATE_LIMIT",
                    "Bạn đã gửi đủ 5 báo cáo trong một giờ. Vui lòng thử lại sau.");
        }
        UUID id = jdbc.sql("""
                INSERT INTO support_requests (user_id, feature, description, attachment_name, attachment_type, attachment_bytes)
                VALUES (:user, :feature, :description, :name, :type, :bytes) RETURNING id
                """).param("user", userId).param("feature", cleanFeature)
                .param("description", cleanDescription).param("name", fileName).param("type", contentType)
                .param("bytes", bytes).query(UUID.class).single();
        return new AcceptedReport(id);
    }

    @GetMapping("/admin/support/reports")
    public List<SupportReport> adminReports(HttpServletRequest request,
            @RequestParam(defaultValue = "25") int limit) {
        requireAdmin(request);
        if (limit < 1 || limit > 100) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LIMIT", "limit phải từ 1 đến 100.");
        }
        return jdbc.sql("""
                SELECT r.id, r.user_id, u.full_name, u.email, r.feature, r.description,
                       r.attachment_name, r.attachment_type, (r.attachment_bytes IS NOT NULL) AS has_attachment,
                       r.created_at, r.resolved_at
                FROM support_requests r JOIN users u ON u.id = r.user_id
                ORDER BY (r.resolved_at IS NOT NULL), r.created_at DESC, r.id DESC LIMIT :limit
                """).param("limit", limit).query((row, index) -> new SupportReport(
                row.getObject("id", UUID.class), row.getObject("user_id", UUID.class),
                row.getString("full_name"), row.getString("email"), row.getString("feature"),
                row.getString("description"), row.getString("attachment_name"), row.getString("attachment_type"),
                row.getBoolean("has_attachment"), row.getObject("created_at", OffsetDateTime.class),
                row.getObject("resolved_at", OffsetDateTime.class))).list();
    }

    @PatchMapping("/admin/support/reports/{id}")
    @Transactional
    @org.springframework.web.bind.annotation.ResponseStatus(HttpStatus.NO_CONTENT)
    public void setResolved(HttpServletRequest request, @PathVariable UUID id, @RequestParam boolean resolved) {
        requireAdmin(request);
        int updated = jdbc.sql("""
                UPDATE support_requests
                SET resolved_at = CASE WHEN :resolved THEN COALESCE(resolved_at, now()) END
                WHERE id = :id
                """).param("resolved", resolved).param("id", id).update();
        if (updated == 0) {
            throw new ApiException(HttpStatus.NOT_FOUND, "SUPPORT_REPORT_NOT_FOUND", "Không tìm thấy báo cáo sự cố.");
        }
    }

    @GetMapping("/admin/support/reports/{id}/attachment")
    public ResponseEntity<ByteArrayResource> adminAttachment(HttpServletRequest request, @PathVariable UUID id) {
        requireAdmin(request);
        record Attachment(String type, byte[] bytes) {}
        Attachment attachment = jdbc.sql("""
                SELECT attachment_type, attachment_bytes FROM support_requests
                WHERE id = :id AND attachment_bytes IS NOT NULL
                """).param("id", id).query((row, index) -> new Attachment(
                row.getString("attachment_type"), row.getBytes("attachment_bytes"))).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ATTACHMENT_NOT_FOUND", "Không tìm thấy ảnh đính kèm."));
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(attachment.type()))
                .body(new ByteArrayResource(attachment.bytes()));
    }

    private UUID requireAdmin(HttpServletRequest request) {
        UUID userId = currentUser.require(request);
        String role = jdbc.sql("SELECT role FROM users WHERE id = :id AND lock_reason IS NULL")
                .param("id", userId).query(String.class).optional().orElse("");
        if (!"ADMIN".equals(role)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền xem báo cáo hỗ trợ.");
        }
        return userId;
    }

    public record AcceptedReport(UUID id) {}
    public record SupportReport(UUID id, UUID userId, String fullName, String email, String feature,
            String description, String attachmentName, String attachmentType, boolean hasAttachment,
            OffsetDateTime createdAt, OffsetDateTime resolvedAt) {}

    private static boolean validImageSignature(String contentType, byte[] bytes) {
        if ("image/png".equals(contentType)) {
            byte[] signature = {(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a};
            return bytes.length >= signature.length
                    && java.util.Arrays.equals(signature, java.util.Arrays.copyOf(bytes, signature.length));
        }
        return "image/jpeg".equals(contentType) && bytes.length >= 3
                && (bytes[0] & 0xff) == 0xff && (bytes[1] & 0xff) == 0xd8 && (bytes[2] & 0xff) == 0xff;
    }
}
