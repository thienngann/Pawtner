package pawtner.moderation;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import pawtner.common.ApiException;

public final class ModerationData {
    private ModerationData() {}

    public enum TargetType {
        POST, COMMENT, ACCOUNT, SHOP;

        public static TargetType parse(String raw) {
            if (raw == null || raw.isBlank()) {
                throw badRequest("Loại đối tượng báo cáo không hợp lệ.");
            }
            try {
                return TargetType.valueOf(raw.strip().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException exception) {
                throw badRequest("Loại đối tượng báo cáo phải là POST, COMMENT, ACCOUNT hoặc SHOP.");
            }
        }
    }

    public enum ModerationStatus {
        PENDING, KEEP, WARN, REMOVE, LOCK, REVISE
    }

    public enum ModerationDecision {
        KEEP, WARN, REMOVE, LOCK, REVISE;

        public static ModerationDecision parse(String raw) {
            if (raw == null || raw.isBlank()) {
                throw badRequest("Quyết định kiểm duyệt không hợp lệ.");
            }
            try {
                return ModerationDecision.valueOf(raw.strip().toUpperCase(Locale.ROOT));
            } catch (IllegalArgumentException exception) {
                throw badRequest("Quyết định kiểm duyệt phải là KEEP, WARN, REMOVE, LOCK hoặc REVISE.");
            }
        }
    }

    public record CreateReportRequest(
            @NotBlank String targetType,
            @NotNull UUID targetId,
            @NotBlank @Size(max = 200) String reason,
            @Size(max = 500) String details
    ) {
        public CreateReportRequest {
            targetType = trim(targetType);
            reason = trim(reason);
            details = details == null ? "" : details.strip();
        }
    }

    public record DecisionRequest(
            @NotBlank String decision,
            @NotBlank @Size(max = 500) String note,
            OffsetDateTime reviseDeadline,
            Boolean lockAccount,
            OffsetDateTime lockUntil,
            @Size(max = 80) String lockDurationLabel
    ) {
        public DecisionRequest {
            decision = trim(decision);
            note = trim(note);
            lockDurationLabel = trim(lockDurationLabel);
        }
    }

    public record ReportResponse(
            UUID id,
            UUID moderationId,
            TargetType targetType,
            UUID targetId,
            UUID reporterId,
            String reason,
            String details,
            ModerationStatus status,
            String decisionNote,
            OffsetDateTime reviseDeadline,
            OffsetDateTime revisedAt,
            boolean accountLocked,
            OffsetDateTime lockUntil,
            String lockDurationLabel,
            OffsetDateTime decidedAt,
            OffsetDateTime createdAt
    ) {}

    public record TargetSnapshot(
            UUID id,
            TargetType kind,
            UUID authorId,
            String authorName,
            String authorUsername,
            String authorEmail,
            String avatar,
            String text,
            String media,
            String videoSrc,
            UUID postId,
            UUID shopId,
            OffsetDateTime createdAt
    ) {}

    public record ReportEntry(
            UUID id,
            UUID reporterId,
            String reporterName,
            String reporterEmail,
            String reason,
            String details,
            ModerationStatus status,
            String decisionNote,
            OffsetDateTime reviseDeadline,
            OffsetDateTime revisedAt,
            boolean accountLocked,
            OffsetDateTime lockUntil,
            String lockDurationLabel,
            OffsetDateTime decidedAt,
            OffsetDateTime createdAt
    ) {}

    public record ModerationQueueItem(
            UUID id,
            TargetType targetType,
            UUID targetId,
            ModerationStatus status,
            boolean hidden,
            String decisionNote,
            OffsetDateTime reviseDeadline,
            OffsetDateTime revisedAt,
            boolean accountLocked,
            OffsetDateTime lockUntil,
            String lockDurationLabel,
            UUID decidedBy,
            OffsetDateTime decidedAt,
            int reportCount,
            String latestReason,
            OffsetDateTime latestReportedAt,
            TargetSnapshot target,
            List<ReportEntry> reports
    ) {}

    public record WarningResponse(
            UUID id,
            UUID moderationId,
            TargetType targetType,
            UUID targetId,
            String targetText,
            String reason,
            String note,
            OffsetDateTime createdAt,
            OffsetDateTime acknowledgedAt
    ) {}

    static ApiException badRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", message);
    }

    static ApiException forbidden(String message) {
        return new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", message);
    }

    static ApiException notFound(String message) {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", message);
    }

    static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, "CONFLICT", message);
    }

    private static String trim(String value) {
        return value == null ? null : value.strip();
    }
}
