package pawtner.moderation;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import pawtner.moderation.ModerationData.CreateReportRequest;
import pawtner.moderation.ModerationData.DecisionRequest;
import pawtner.moderation.ModerationData.ModerationQueueItem;
import pawtner.moderation.ModerationData.ReportResponse;
import pawtner.moderation.ModerationData.WarningResponse;
import pawtner.social.CurrentUserAccess;

@RestController
@RequestMapping("/api")
public class ModerationController {
    private final CurrentUserAccess currentUser;
    private final ModerationService moderation;

    public ModerationController(CurrentUserAccess currentUser, ModerationService moderation) {
        this.currentUser = currentUser;
        this.moderation = moderation;
    }

    @PostMapping("/reports")
    @ResponseStatus(HttpStatus.CREATED)
    public ReportResponse createReport(HttpServletRequest request, @Valid @RequestBody CreateReportRequest body) {
        return moderation.createReport(currentUser.require(request), body);
    }

    @GetMapping("/reports/me")
    public List<ReportResponse> myReports(HttpServletRequest request) {
        return moderation.myReports(currentUser.require(request));
    }

    @GetMapping("/reports/history")
    public List<ModerationQueueItem> entityHistory(
            HttpServletRequest request,
            @RequestParam(required = false) UUID userId,
            @RequestParam(required = false) UUID shopId
    ) {
        return moderation.entityHistory(currentUser.require(request), userId, shopId);
    }

    @GetMapping("/reports/{id}")
    public ReportResponse getReport(HttpServletRequest request, @PathVariable UUID id) {
        return moderation.getReport(currentUser.require(request), id);
    }

    @GetMapping("/moderation/warnings/me")
    public List<WarningResponse> myWarnings(HttpServletRequest request) {
        return moderation.pendingWarnings(currentUser.require(request));
    }

    @PostMapping("/moderation/warnings/{id}/acknowledge")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void acknowledgeWarning(HttpServletRequest request, @PathVariable UUID id) {
        moderation.acknowledgeWarning(currentUser.require(request), id);
    }

    @GetMapping("/admin/reports")
    public List<ModerationQueueItem> adminQueue(
            HttpServletRequest request,
            @RequestParam(required = false) String targetType,
            @RequestParam(required = false) String kind,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String reason,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "newest") String sort
    ) {
        String effectiveType = (targetType != null && !targetType.isBlank()) ? targetType : kind;
        return moderation.adminQueue(currentUser.require(request), effectiveType, status, reason, q, sort);
    }

    @GetMapping("/admin/reports/{moderationId}")
    public ModerationQueueItem adminTarget(HttpServletRequest request, @PathVariable UUID moderationId) {
        return moderation.adminTarget(currentUser.require(request), moderationId);
    }

    @GetMapping("/admin/reports/target/{targetType}/{targetId}")
    public ModerationQueueItem adminTargetByTarget(
            HttpServletRequest request,
            @PathVariable String targetType,
            @PathVariable UUID targetId
    ) {
        return moderation.adminTargetByTarget(currentUser.require(request), targetType, targetId);
    }

    @PostMapping("/admin/reports/{moderationId}/decision")
    public ModerationQueueItem decide(
            HttpServletRequest request,
            @PathVariable UUID moderationId,
            @Valid @RequestBody DecisionRequest body
    ) {
        return moderation.decide(currentUser.require(request), moderationId, body);
    }

    @PostMapping("/admin/reports/target/{targetType}/{targetId}/decision")
    public ModerationQueueItem decideByTarget(
            HttpServletRequest request,
            @PathVariable String targetType,
            @PathVariable UUID targetId,
            @Valid @RequestBody DecisionRequest body
    ) {
        return moderation.decideByTarget(currentUser.require(request), targetType, targetId, body);
    }
}
