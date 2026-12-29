package pawtner.moderation;

import static pawtner.moderation.ModerationData.*;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import pawtner.auth.AuthService;
import pawtner.notification.NotificationService;
import pawtner.notification.NotificationType;
import pawtner.social.SocialService;

@Service
public class ModerationService {
    private static final DateTimeFormatter VN_DATE_TIME =
            DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    private final JdbcClient jdbc;
    private final SocialService social;
    private final ModerationVisibility visibility;
    private final AuthService authService;
    private final NotificationService notifications;

    public ModerationService(
            JdbcClient jdbc,
            SocialService social,
            ModerationVisibility visibility,
            AuthService authService,
            NotificationService notifications
    ) {
        this.jdbc = jdbc;
        this.social = social;
        this.visibility = visibility;
        this.authService = authService;
        this.notifications = notifications;
    }

    @Transactional
    public ReportResponse createReport(UUID reporterId, CreateReportRequest body) {
        TargetType type = TargetType.parse(body.targetType());
        verifyTargetViewable(reporterId, type, body.targetId());

        jdbc.sql("""
                INSERT INTO content_moderations (target_type, target_id)
                VALUES (:type, :targetId)
                ON CONFLICT (target_type, target_id) DO NOTHING
                """).param("type", type.name()).param("targetId", body.targetId()).update();

        ModerationRow moderation = jdbc.sql("""
                SELECT id, target_type, target_id, status, decision_note, revise_deadline, revised_at,
                       account_locked, lock_until, lock_duration_label, decided_by, decided_at, current_cycle
                FROM content_moderations
                WHERE target_type = :type AND target_id = :targetId
                FOR UPDATE
                """).param("type", type.name()).param("targetId", body.targetId()).query(ModerationRow.class).single();

        int cycle = moderation.currentCycle();
        if (ModerationStatus.REVISE.name().equals(moderation.status()) && moderation.revisedAt() != null) {
            cycle += 1;
            jdbc.sql("""
                    UPDATE content_moderations
                    SET status = 'PENDING', decision_note = NULL, revise_deadline = NULL, revised_at = NULL,
                        account_locked = FALSE, lock_until = NULL, lock_duration_label = NULL,
                        decided_by = NULL, decided_at = NULL, current_cycle = :cycle, updated_at = clock_timestamp()
                    WHERE id = :id
                    """).param("cycle", cycle).param("id", moderation.id()).update();
        }

        UUID reportId = jdbc.sql("""
                INSERT INTO content_reports (moderation_id, target_type, target_id, reporter_id, reason, details, cycle)
                VALUES (:moderationId, :type, :targetId, :reporterId, :reason, :details, :cycle)
                ON CONFLICT (target_type, target_id, reporter_id, cycle) DO NOTHING
                RETURNING id
                """)
                .param("moderationId", moderation.id())
                .param("type", type.name())
                .param("targetId", body.targetId())
                .param("reporterId", reporterId)
                .param("reason", body.reason())
                .param("details", body.details())
                .param("cycle", cycle)
                .query(UUID.class).optional()
                .orElseThrow(() -> conflict("Bạn đã báo cáo đối tượng này rồi."));

        // Tell the content owner once per review cycle, without revealing who reported it.
        long reportsInCycle = jdbc.sql("SELECT count(*) FROM content_reports WHERE moderation_id = :moderationId AND cycle = :cycle")
                .param("moderationId", moderation.id()).param("cycle", cycle).query(Long.class).single();
        UUID ownerId = resolveOwnerId(type, body.targetId());
        if (reportsInCycle == 1 && ownerId != null && !ownerId.equals(reporterId)) {
            String subject = switch (type) {
                case POST -> "Bài đăng";
                case COMMENT -> "Bình luận";
                case ACCOUNT -> "Tài khoản";
                case SHOP -> "Cửa hàng";
            };
            String url = switch (type) {
                case POST -> "/posts/" + body.targetId();
                case COMMENT -> "/home";
                case ACCOUNT -> "/profile/" + body.targetId();
                case SHOP -> "/shops/" + body.targetId() + "/profile";
            };
            notifications.send(ownerId, NotificationType.SYSTEM, "Nội dung của bạn đã bị báo cáo",
                    subject + " của bạn vừa được báo cáo và đang chờ kiểm duyệt.", url);
        }

        return findReport(reportId);
    }

    public List<ReportResponse> myReports(UUID userId) {
        return jdbc.sql(REPORT_SELECT + " WHERE r.reporter_id = :userId ORDER BY r.created_at DESC, r.id DESC")
                .param("userId", userId).query(ModerationService::mapReport).list();
    }

    public ReportResponse getReport(UUID actorId, UUID reportId) {
        ReportResponse report = jdbc.sql(REPORT_SELECT + " WHERE r.id = :id")
                .param("id", reportId).query(ModerationService::mapReport).optional()
                .orElseThrow(() -> notFound("Không tìm thấy báo cáo."));
        if (!report.reporterId().equals(actorId) && !visibility.isAdmin(actorId)) {
            throw forbidden("Bạn không có quyền xem báo cáo này.");
        }
        return report;
    }

    public List<ModerationQueueItem> entityHistory(UUID actorId, UUID userId, UUID shopId) {
        if (userId == null && shopId == null) {
            throw badRequest("Cần cung cấp userId hoặc shopId.");
        }
        boolean admin = visibility.isAdmin(actorId);
        List<ModerationRow> rows = jdbc.sql(MODERATION_SELECT + " ORDER BY m.updated_at DESC, m.id DESC")
                .query(ModerationRow.class).list();
        List<ModerationQueueItem> all = hydrateQueueItems(rows, admin);
        return all.stream()
                .filter(item -> !item.reports().isEmpty())
                .filter(item -> matchesEntity(item, userId, shopId))
                .sorted((a, b) -> b.latestReportedAt().compareTo(a.latestReportedAt()))
                .toList();
    }

    public List<WarningResponse> pendingWarnings(UUID userId) {
        return jdbc.sql("""
                SELECT id, moderation_id, target_type, target_id, target_text, reason, note, created_at, acknowledged_at
                FROM moderation_warnings
                WHERE user_id = :userId AND acknowledged_at IS NULL
                ORDER BY created_at DESC, id DESC
                """).param("userId", userId).query(ModerationService::mapWarning).list();
    }

    @Transactional
    public void acknowledgeWarning(UUID userId, UUID warningId) {
        UUID ownerId = jdbc.sql("SELECT user_id FROM moderation_warnings WHERE id = :id")
                .param("id", warningId).query(UUID.class).optional()
                .orElseThrow(() -> notFound("Không tìm thấy cảnh cáo."));
        if (!ownerId.equals(userId)) {
            throw forbidden("Bạn không có quyền xác nhận cảnh cáo này.");
        }
        jdbc.sql("""
                UPDATE moderation_warnings
                SET acknowledged_at = COALESCE(acknowledged_at, clock_timestamp())
                WHERE id = :id
                """).param("id", warningId).update();
    }

    public List<ModerationQueueItem> adminQueue(
            UUID adminId,
            String targetTypeParam,
            String statusParam,
            String reasonParam,
            String queryParam,
            String sortParam
    ) {
        requireAdmin(adminId);
        TargetType typeFilter = targetTypeParam == null || targetTypeParam.isBlank()
                ? null : TargetType.parse(targetTypeParam);
        StatusFilter statusFilter = parseStatusFilter(statusParam);
        String sort = sortParam == null || sortParam.isBlank() ? "newest" : sortParam.strip().toLowerCase(Locale.ROOT);
        if (!sort.equals("newest") && !sort.equals("count")) {
            throw badRequest("sort phải là newest hoặc count.");
        }

        var args = new HashMap<String, Object>();
        var where = new StringBuilder(" WHERE 1=1");
        if (typeFilter != null) {
            where.append(" AND m.target_type = :targetType");
            args.put("targetType", typeFilter.name());
        }
        if (statusFilter != null) {
            switch (statusFilter) {
                case REVISED -> where.append(" AND m.status = 'REVISE' AND m.revised_at IS NOT NULL");
                case REVISE -> where.append(" AND m.status = 'REVISE' AND m.revised_at IS NULL");
                default -> {
                    where.append(" AND m.status = :status");
                    args.put("status", statusFilter.name());
                }
            }
        }

        List<ModerationRow> rows = jdbc.sql(MODERATION_SELECT + where + " ORDER BY m.updated_at DESC, m.id DESC")
                .params(args).query(ModerationRow.class).list();

        List<ModerationQueueItem> items = hydrateQueueItems(rows, true);
        String reasonFilter = reasonParam == null ? "" : reasonParam.strip().toLowerCase(Locale.ROOT);
        String query = queryParam == null ? "" : queryParam.strip().toLowerCase(Locale.ROOT);

        List<ModerationQueueItem> filtered = items.stream()
                .filter(item -> !item.reports().isEmpty())
                .filter(item -> reasonFilter.isEmpty()
                        || item.reports().stream().anyMatch(r -> r.reason().toLowerCase(Locale.ROOT).equals(reasonFilter)))
                .filter(item -> query.isEmpty() || matchesQuery(item, query))
                .toList();

        List<ModerationQueueItem> mutable = new ArrayList<>(filtered);
        if (sort.equals("count")) {
            mutable.sort((a, b) -> {
                int cmp = Integer.compare(b.reportCount(), a.reportCount());
                return cmp != 0 ? cmp : b.latestReportedAt().compareTo(a.latestReportedAt());
            });
        } else {
            mutable.sort((a, b) -> b.latestReportedAt().compareTo(a.latestReportedAt()));
        }
        return mutable;
    }

    public ModerationQueueItem adminTarget(UUID adminId, UUID moderationId) {
        requireAdmin(adminId);
        ModerationRow row = jdbc.sql(MODERATION_SELECT + " WHERE m.id = :id")
                .param("id", moderationId).query(ModerationRow.class).optional()
                .orElseThrow(() -> notFound("Không tìm thấy hồ sơ báo cáo."));
        return hydrateQueueItems(List.of(row), true).getFirst();
    }

    public ModerationQueueItem adminTargetByTarget(UUID adminId, String targetTypeRaw, UUID targetId) {
        requireAdmin(adminId);
        TargetType type = TargetType.parse(targetTypeRaw);
        ModerationRow row = jdbc.sql(MODERATION_SELECT + " WHERE m.target_type = :type AND m.target_id = :targetId")
                .param("type", type.name()).param("targetId", targetId).query(ModerationRow.class).optional()
                .orElseThrow(() -> notFound("Không tìm thấy hồ sơ báo cáo."));
        return hydrateQueueItems(List.of(row), true).getFirst();
    }

    @Transactional
    public ModerationQueueItem decide(UUID adminId, UUID moderationId, DecisionRequest body) {
        requireAdmin(adminId);
        ModerationRow row = jdbc.sql(MODERATION_SELECT + " WHERE m.id = :id FOR UPDATE")
                .param("id", moderationId).query(ModerationRow.class).optional()
                .orElseThrow(() -> notFound("Không tìm thấy hồ sơ báo cáo."));
        return applyDecision(adminId, row, body);
    }

    @Transactional
    public ModerationQueueItem decideByTarget(UUID adminId, String targetTypeRaw, UUID targetId, DecisionRequest body) {
        requireAdmin(adminId);
        TargetType type = TargetType.parse(targetTypeRaw);
        ModerationRow row = jdbc.sql(MODERATION_SELECT + " WHERE m.target_type = :type AND m.target_id = :targetId FOR UPDATE")
                .param("type", type.name()).param("targetId", targetId).query(ModerationRow.class).optional()
                .orElseThrow(() -> notFound("Không tìm thấy hồ sơ báo cáo."));
        return applyDecision(adminId, row, body);
    }

    private ModerationQueueItem applyDecision(UUID adminId, ModerationRow row, DecisionRequest body) {
        TargetType type = TargetType.valueOf(row.targetType());
        ModerationDecision decision = ModerationDecision.parse(body.decision());
        boolean lockAccount = decision == ModerationDecision.LOCK || Boolean.TRUE.equals(body.lockAccount());
        OffsetDateTime lockUntil = decision == ModerationDecision.LOCK ? body.lockUntil() : null;
        String lockDurationLabel = decision == ModerationDecision.LOCK ? body.lockDurationLabel() : null;

        if (decision == ModerationDecision.REVISE) {
            if (type != TargetType.POST) {
                throw badRequest("Chỉ bài đăng mới hỗ trợ quyết định yêu cầu chỉnh sửa.");
            }
            if (body.reviseDeadline() == null || !body.reviseDeadline().isAfter(OffsetDateTime.now())) {
                throw badRequest("Hạn chỉnh sửa phải ở tương lai.");
            }
            if (Boolean.TRUE.equals(body.lockAccount())) {
                throw badRequest("Không thể khóa tài khoản khi yêu cầu chỉnh sửa.");
            }
        }
        if (lockUntil != null && !lockUntil.isAfter(OffsetDateTime.now())) {
            throw badRequest("Thời gian mở khóa phải ở tương lai.");
        }

        OffsetDateTime deadline = decision == ModerationDecision.REVISE ? body.reviseDeadline() : null;
        jdbc.sql("""
                UPDATE content_moderations
                SET status = :status,
                    decision_note = :note,
                    revise_deadline = :deadline,
                    revised_at = NULL,
                    account_locked = :locked,
                    lock_until = :lockUntil,
                    lock_duration_label = :lockDurationLabel,
                    decided_by = :adminId,
                    decided_at = clock_timestamp(),
                    updated_at = clock_timestamp()
                WHERE id = :id
                """)
                .param("status", decision.name())
                .param("note", body.note())
                .param("deadline", deadline)
                .param("locked", lockAccount)
                .param("lockUntil", lockUntil)
                .param("lockDurationLabel", lockDurationLabel)
                .param("adminId", adminId)
                .param("id", row.id())
                .update();

        UUID ownerId = resolveOwnerId(type, row.targetId());
        if (lockAccount) {
            if (ownerId == null) {
                throw notFound("Không tìm thấy tài khoản tác giả để khóa.");
            }
            String lockReason = formatLockReason(body.note(), lockDurationLabel, lockUntil);
            authService.lockAccountByAdmin(adminId, ownerId, lockReason, lockUntil);
        }

        jdbc.sql("DELETE FROM moderation_warnings WHERE moderation_id = :id AND acknowledged_at IS NULL")
                .param("id", row.id()).update();
        if ((decision == ModerationDecision.WARN || lockAccount) && ownerId != null) {
            TargetSnapshot snapshot = loadTargetSnapshot(type, row.targetId());
            String latestReason = jdbc.sql("""
                    SELECT reason FROM content_reports
                    WHERE moderation_id = :moderationId AND cycle = :cycle
                    ORDER BY created_at DESC, id DESC LIMIT 1
                    """).param("moderationId", row.id()).param("cycle", row.currentCycle())
                    .query(String.class).optional().orElse("");
            String warningNote = lockAccount
                    ? "Tài khoản của bạn đã vi phạm quy định, bị khóa"
                            + (lockUntil != null ? " tới " + VN_DATE_TIME.format(lockUntil) : " vĩnh viễn")
                            + ". Lý do: " + body.note()
                    : body.note();
            jdbc.sql("""
                    INSERT INTO moderation_warnings (moderation_id, user_id, target_type, target_id, target_text, reason, note)
                    VALUES (:moderationId, :userId, :type, :targetId, :targetText, :reason, :note)
                    """)
                    .param("moderationId", row.id())
                    .param("userId", ownerId)
                    .param("type", type.name())
                    .param("targetId", row.targetId())
                    .param("targetText", snapshot.text() == null ? "" : snapshot.text())
                    .param("reason", latestReason)
                    .param("note", warningNote)
                    .update();
        }

        notifyDecision(adminId, row.id(), row.currentCycle(), type, row.targetId(), ownerId, decision,
                body.note(), lockAccount, lockDurationLabel, lockUntil);

        ModerationRow updated = jdbc.sql(MODERATION_SELECT + " WHERE m.id = :id")
                .param("id", row.id()).query(ModerationRow.class).single();
        return hydrateQueueItems(List.of(updated), true).getFirst();
    }

    private static String formatLockReason(String note, String durationLabel, OffsetDateTime lockUntil) {
        if (durationLabel == null || durationLabel.isBlank()) {
            return note;
        }
        String untilSuffix = lockUntil != null ? " · đến " + VN_DATE_TIME.format(lockUntil) : "";
        String full = note + " (" + durationLabel + untilSuffix + ")";
        return full.length() > 500 ? full.substring(0, 500) : full;
    }

    private void verifyTargetViewable(UUID reporterId, TargetType type, UUID targetId) {
        switch (type) {
            case POST -> {
                var post = jdbc.sql("SELECT user_id, visibility FROM posts WHERE id = :id")
                        .param("id", targetId)
                        .query((row, n) -> new PostTarget(row.getObject("user_id", UUID.class), row.getString("visibility")))
                        .optional().orElseThrow(() -> notFound("Không tìm thấy bài đăng."));
                if (visibility.isPostHidden(targetId)) {
                    throw notFound("Nội dung này đã bị ẩn hoặc không khả dụng.");
                }
                if (!social.canView(reporterId, post.userId(), post.visibility())) {
                    throw forbidden("Bạn không có quyền xem bài đăng này.");
                }
            }
            case COMMENT -> {
                var comment = jdbc.sql("""
                        SELECT c.user_id AS comment_author_id, c.post_id, p.user_id AS post_author_id, p.visibility
                        FROM post_comments c
                        JOIN posts p ON p.id = c.post_id
                        WHERE c.id = :id
                        """).param("id", targetId)
                        .query((row, n) -> new CommentTarget(
                                row.getObject("comment_author_id", UUID.class),
                                row.getObject("post_id", UUID.class),
                                row.getObject("post_author_id", UUID.class),
                                row.getString("visibility")))
                        .optional().orElseThrow(() -> notFound("Không tìm thấy bình luận."));
                if (visibility.isCommentHidden(targetId) || visibility.isPostHidden(comment.postId())) {
                    throw notFound("Nội dung này đã bị ẩn hoặc không khả dụng.");
                }
                if (!social.canView(reporterId, comment.postAuthorId(), comment.visibility())
                        || social.isBlockedBetween(reporterId, comment.commentAuthorId())) {
                    throw forbidden("Bạn không có quyền xem bình luận này.");
                }
            }
            case ACCOUNT -> {
                if (reporterId.equals(targetId)) {
                    throw badRequest("Không thể tự báo cáo tài khoản của chính mình.");
                }
                String profileVisibility = jdbc.sql("SELECT profile_visibility FROM users WHERE id = :id")
                        .param("id", targetId).query(String.class).optional()
                        .orElseThrow(() -> notFound("Không tìm thấy tài khoản."));
                if (visibility.isAccountHidden(targetId)) {
                    throw notFound("Tài khoản này không khả dụng.");
                }
                if (!social.canView(reporterId, targetId, profileVisibility)) {
                    throw forbidden("Bạn không có quyền xem tài khoản này.");
                }
            }
            case SHOP -> {
                var shop = jdbc.sql("""
                        SELECT owner_id, approved_at, activated_at, deactivated_at
                        FROM shops WHERE id = :id
                        """).param("id", targetId)
                        .query((row, n) -> new ShopTarget(
                                row.getObject("owner_id", UUID.class),
                                row.getObject("approved_at", OffsetDateTime.class),
                                row.getObject("activated_at", OffsetDateTime.class),
                                row.getObject("deactivated_at", OffsetDateTime.class)))
                        .optional().orElseThrow(() -> notFound("Không tìm thấy cửa hàng."));
                if (visibility.isShopHidden(targetId)) {
                    throw notFound("Cửa hàng này không khả dụng.");
                }
                boolean isPublic = shop.approvedAt() != null
                        && shop.activatedAt() != null
                        && !shop.activatedAt().isAfter(OffsetDateTime.now())
                        && shop.deactivatedAt() == null;
                if (!isPublic && !reporterId.equals(shop.ownerId())) {
                    throw forbidden("Bạn không có quyền xem cửa hàng này.");
                }
            }
        }
    }

    private UUID resolveOwnerId(TargetType type, UUID targetId) {
        return switch (type) {
            case POST -> jdbc.sql("SELECT user_id FROM posts WHERE id = :id")
                    .param("id", targetId).query(UUID.class).optional().orElse(null);
            case COMMENT -> jdbc.sql("SELECT user_id FROM post_comments WHERE id = :id")
                    .param("id", targetId).query(UUID.class).optional().orElse(null);
            case ACCOUNT -> jdbc.sql("SELECT id FROM users WHERE id = :id")
                    .param("id", targetId).query(UUID.class).optional().orElse(null);
            case SHOP -> jdbc.sql("SELECT owner_id FROM shops WHERE id = :id")
                    .param("id", targetId).query(UUID.class).optional().orElse(null);
        };
    }

    private void notifyDecision(
            UUID adminId,
            UUID moderationId,
            int cycle,
            TargetType type,
            UUID targetId,
            UUID ownerId,
            ModerationDecision decision,
            String note,
            boolean lockAccount,
            String lockDurationLabel,
            OffsetDateTime lockUntil
    ) {
        String label = switch (decision) {
            case KEEP -> "Giữ lại nội dung";
            case WARN -> (type == TargetType.ACCOUNT || type == TargetType.SHOP) ? "Cảnh cáo tài khoản" : "Cảnh cáo vi phạm";
            case REMOVE -> "Gỡ bỏ / ẩn nội dung";
            case LOCK -> "Khóa tài khoản";
            case REVISE -> "Yêu cầu chỉnh sửa bài đăng";
        };
        String lockPart = lockAccount
                ? " Thời gian khóa: "
                        + (lockDurationLabel != null && !lockDurationLabel.isBlank() ? lockDurationLabel : "Khóa tài khoản")
                        + (lockUntil != null ? " (đến " + VN_DATE_TIME.format(lockUntil) + ")" : " (vĩnh viễn)") + "."
                : "";
        String body = label + ". Ghi chú: " + note + lockPart;
        String url = switch (type) {
            case POST -> "/posts/" + targetId;
            case COMMENT -> "/home";
            case ACCOUNT -> "/profile/" + targetId;
            case SHOP -> "/shops/" + targetId + "/profile";
        };

        Set<UUID> recipients = new LinkedHashSet<>(jdbc.sql("""
                SELECT DISTINCT reporter_id FROM content_reports
                WHERE moderation_id = :moderationId AND cycle = :cycle
                """).param("moderationId", moderationId).param("cycle", cycle).query(UUID.class).list());
        recipients.remove(adminId);
        if (ownerId != null && !ownerId.equals(adminId)) {
            if (lockAccount) {
                String ownerMessage = "Tài khoản của bạn đã vi phạm quy định, bị khóa"
                        + (lockUntil != null ? " tới " + VN_DATE_TIME.format(lockUntil) : " vĩnh viễn")
                        + ". Lý do: " + note;
                notifications.send(ownerId, NotificationType.SYSTEM, "Tài khoản đã bị khóa", ownerMessage, url);
                recipients.remove(ownerId);
            } else {
                recipients.add(ownerId);
            }
        }

        for (UUID recipient : recipients) {
            notifications.send(recipient, NotificationType.SYSTEM, "Kết quả kiểm duyệt", body, url);
        }
    }

    private List<ModerationQueueItem> hydrateQueueItems(List<ModerationRow> rows, boolean includeSensitive) {
        if (rows.isEmpty()) return List.of();
        List<UUID> moderationIds = rows.stream().map(ModerationRow::id).toList();

        Map<UUID, List<ReportEntry>> reportsByModeration = new HashMap<>();
        jdbc.sql("""
                SELECT r.id, r.moderation_id, r.reporter_id, u.full_name AS reporter_name, u.email AS reporter_email,
                       r.reason, r.details, m.status, m.decision_note, m.revise_deadline, m.revised_at,
                       m.account_locked, m.lock_until, m.lock_duration_label, m.decided_at, r.created_at
                FROM content_reports r
                JOIN content_moderations m ON m.id = r.moderation_id
                JOIN users u ON u.id = r.reporter_id
                WHERE r.moderation_id IN (:ids)
                  AND r.cycle = m.current_cycle
                ORDER BY r.created_at DESC, r.id DESC
                """).param("ids", moderationIds)
                .query((row, n) -> {
                    UUID modId = row.getObject("moderation_id", UUID.class);
                    ReportEntry entry = new ReportEntry(
                            row.getObject("id", UUID.class),
                            includeSensitive ? row.getObject("reporter_id", UUID.class) : null,
                            includeSensitive ? row.getString("reporter_name") : null,
                            includeSensitive ? row.getString("reporter_email") : null,
                            row.getString("reason"),
                            row.getString("details"),
                            ModerationStatus.valueOf(row.getString("status")),
                            row.getString("decision_note"),
                            row.getObject("revise_deadline", OffsetDateTime.class),
                            row.getObject("revised_at", OffsetDateTime.class),
                            row.getBoolean("account_locked"),
                            row.getObject("lock_until", OffsetDateTime.class),
                            row.getString("lock_duration_label"),
                            row.getObject("decided_at", OffsetDateTime.class),
                            row.getObject("created_at", OffsetDateTime.class));
                    reportsByModeration.computeIfAbsent(modId, k -> new ArrayList<>()).add(entry);
                    return modId;
                }).list();

        OffsetDateTime now = OffsetDateTime.now();
        List<ModerationQueueItem> result = new ArrayList<>(rows.size());
        for (ModerationRow row : rows) {
            TargetType type = TargetType.valueOf(row.targetType());
            ModerationStatus status = ModerationStatus.valueOf(row.status());
            boolean hidden = status == ModerationStatus.REMOVE
                    || (status == ModerationStatus.REVISE
                    && row.revisedAt() == null
                    && row.reviseDeadline() != null
                    && !row.reviseDeadline().isAfter(now));
            List<ReportEntry> entries = reportsByModeration.getOrDefault(row.id(), List.of());
            String latestReason = entries.isEmpty() ? "" : entries.getFirst().reason();
            OffsetDateTime latestReportedAt = entries.isEmpty() ? row.decidedAt() : entries.getFirst().createdAt();
            TargetSnapshot snapshot = loadTargetSnapshot(type, row.targetId());
            if (!includeSensitive && hidden) {
                snapshot = new TargetSnapshot(snapshot.id(), snapshot.kind(), snapshot.authorId(), snapshot.authorName(),
                        snapshot.authorUsername(), null, snapshot.avatar(), "Nội dung đã bị gỡ bỏ do vi phạm.",
                        null, null, snapshot.postId(), snapshot.shopId(), snapshot.createdAt());
            } else if (!includeSensitive) {
                snapshot = new TargetSnapshot(snapshot.id(), snapshot.kind(), snapshot.authorId(), snapshot.authorName(),
                        snapshot.authorUsername(), null, snapshot.avatar(), snapshot.text(),
                        snapshot.media(), snapshot.videoSrc(), snapshot.postId(), snapshot.shopId(), snapshot.createdAt());
            }
            result.add(new ModerationQueueItem(
                    row.id(),
                    type,
                    row.targetId(),
                    status,
                    hidden,
                    row.decisionNote(),
                    row.reviseDeadline(),
                    row.revisedAt(),
                    row.accountLocked(),
                    row.lockUntil(),
                    row.lockDurationLabel(),
                    includeSensitive ? row.decidedBy() : null,
                    row.decidedAt(),
                    entries.size(),
                    latestReason,
                    latestReportedAt,
                    snapshot,
                    entries
            ));
        }
        return result;
    }

    private static boolean matchesEntity(ModerationQueueItem item, UUID userId, UUID shopId) {
        TargetSnapshot target = item.target();
        if (shopId != null) {
            if (shopId.equals(target.shopId()) || (item.targetType() == TargetType.SHOP && shopId.equals(item.targetId()))) {
                return true;
            }
        }
        if (userId != null) {
            return userId.equals(target.authorId()) || (item.targetType() == TargetType.ACCOUNT && userId.equals(item.targetId()));
        }
        return false;
    }

    private TargetSnapshot loadTargetSnapshot(TargetType type, UUID targetId) {
        return switch (type) {
            case POST -> jdbc.sql("""
                    SELECT p.id, p.user_id AS author_id, u.full_name AS author_name, u.username AS author_username,
                           u.email AS author_email, u.avatar_url AS avatar, p.caption AS text, p.media_url AS media,
                           p.video_url AS video_src, p.created_at
                    FROM posts p
                    JOIN users u ON u.id = p.user_id
                    WHERE p.id = :id
                    """).param("id", targetId).query((row, n) -> new TargetSnapshot(
                    row.getObject("id", UUID.class), TargetType.POST, row.getObject("author_id", UUID.class),
                    row.getString("author_name"), row.getString("author_username"), row.getString("author_email"),
                    row.getString("avatar"), row.getString("text"), row.getString("media"),
                    pawtner.social.VideoIdentity.protectedUrl(targetId, row.getString("video_src")),
                    row.getObject("id", UUID.class), null,
                    row.getObject("created_at", OffsetDateTime.class))).optional().orElse(missingSnapshot(type, targetId));
            case COMMENT -> jdbc.sql("""
                    SELECT c.id, c.user_id AS author_id, u.full_name AS author_name, u.username AS author_username,
                           u.email AS author_email, u.avatar_url AS avatar, c.text, c.post_id, c.created_at
                    FROM post_comments c
                    JOIN users u ON u.id = c.user_id
                    WHERE c.id = :id
                    """).param("id", targetId).query((row, n) -> new TargetSnapshot(
                    row.getObject("id", UUID.class), TargetType.COMMENT, row.getObject("author_id", UUID.class),
                    row.getString("author_name"), row.getString("author_username"), row.getString("author_email"),
                    row.getString("avatar"), row.getString("text"), null, null,
                    row.getObject("post_id", UUID.class), null,
                    row.getObject("created_at", OffsetDateTime.class))).optional().orElse(missingSnapshot(type, targetId));
            case ACCOUNT -> jdbc.sql("""
                    SELECT u.id, u.full_name AS author_name, u.username AS author_username,
                           u.email AS author_email, u.avatar_url AS avatar, u.bio AS text, u.created_at
                    FROM users u
                    WHERE u.id = :id
                    """).param("id", targetId).query((row, n) -> new TargetSnapshot(
                    row.getObject("id", UUID.class), TargetType.ACCOUNT, row.getObject("id", UUID.class),
                    row.getString("author_name"), row.getString("author_username"), row.getString("author_email"),
                    row.getString("avatar"), row.getString("text"), null, null, null, null,
                    row.getObject("created_at", OffsetDateTime.class))).optional().orElse(missingSnapshot(type, targetId));
            case SHOP -> jdbc.sql("""
                    SELECT s.id, s.owner_id AS author_id, s.name AS shop_name, u.username AS author_username,
                           COALESCE(s.contact_email, u.email) AS author_email, s.image_url AS avatar,
                           COALESCE(s.description, s.address, '') AS text, u.created_at
                    FROM shops s
                    JOIN users u ON u.id = s.owner_id
                    WHERE s.id = :id
                    """).param("id", targetId).query((row, n) -> new TargetSnapshot(
                    row.getObject("id", UUID.class), TargetType.SHOP, row.getObject("author_id", UUID.class),
                    row.getString("shop_name"), row.getString("author_username"), row.getString("author_email"),
                    row.getString("avatar"), row.getString("text"), row.getString("avatar"), null, null,
                    row.getObject("id", UUID.class), row.getObject("created_at", OffsetDateTime.class)))
                    .optional().orElse(missingSnapshot(type, targetId));
        };
    }

    private static TargetSnapshot missingSnapshot(TargetType type, UUID targetId) {
        return new TargetSnapshot(targetId, type, null, "Nội dung không còn tồn tại", null, null,
                null, "", null, null, null, null, null);
    }

    private static boolean matchesQuery(ModerationQueueItem item, String q) {
        TargetSnapshot t = item.target();
        return contains(t.text(), q)
                || contains(t.authorName(), q)
                || contains(t.authorEmail(), q)
                || contains(item.latestReason(), q);
    }

    private static boolean contains(String value, String q) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(q);
    }

    private ReportResponse findReport(UUID reportId) {
        return jdbc.sql(REPORT_SELECT + " WHERE r.id = :id")
                .param("id", reportId).query(ModerationService::mapReport).single();
    }

    private void requireAdmin(UUID actorId) {
        if (!visibility.isAdmin(actorId)) {
            throw forbidden("Chỉ quản trị viên mới có quyền xử lý báo cáo kiểm duyệt.");
        }
    }

    private static StatusFilter parseStatusFilter(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return StatusFilter.valueOf(raw.strip().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw badRequest("Trạng thái lọc phải là PENDING, KEEP, WARN, REMOVE, LOCK, REVISE hoặc REVISED.");
        }
    }

    private enum StatusFilter { PENDING, KEEP, WARN, REMOVE, LOCK, REVISE, REVISED }

    private record PostTarget(UUID userId, String visibility) {}
    private record CommentTarget(UUID commentAuthorId, UUID postId, UUID postAuthorId, String visibility) {}
    private record ShopTarget(UUID ownerId, OffsetDateTime approvedAt, OffsetDateTime activatedAt, OffsetDateTime deactivatedAt) {}
    private record ModerationRow(
            UUID id,
            String targetType,
            UUID targetId,
            String status,
            String decisionNote,
            OffsetDateTime reviseDeadline,
            OffsetDateTime revisedAt,
            boolean accountLocked,
            OffsetDateTime lockUntil,
            String lockDurationLabel,
            UUID decidedBy,
            OffsetDateTime decidedAt,
            int currentCycle
    ) {}

    private static final String MODERATION_SELECT = """
            SELECT m.id, m.target_type, m.target_id, m.status, m.decision_note, m.revise_deadline, m.revised_at,
                   m.account_locked, m.lock_until, m.lock_duration_label, m.decided_by, m.decided_at, m.current_cycle
            FROM content_moderations m
            """;

    private static final String REPORT_SELECT = """
            SELECT r.id, r.moderation_id, r.target_type, r.target_id, r.reporter_id, r.reason, r.details,
                   m.status, m.decision_note, m.revise_deadline, m.revised_at, m.account_locked,
                   m.lock_until, m.lock_duration_label, m.decided_at, r.created_at
            FROM content_reports r
            JOIN content_moderations m ON m.id = r.moderation_id
            """;

    private static ReportResponse mapReport(java.sql.ResultSet row, int n) throws java.sql.SQLException {
        return new ReportResponse(
                row.getObject("id", UUID.class),
                row.getObject("moderation_id", UUID.class),
                TargetType.valueOf(row.getString("target_type")),
                row.getObject("target_id", UUID.class),
                row.getObject("reporter_id", UUID.class),
                row.getString("reason"),
                row.getString("details"),
                ModerationStatus.valueOf(row.getString("status")),
                row.getString("decision_note"),
                row.getObject("revise_deadline", OffsetDateTime.class),
                row.getObject("revised_at", OffsetDateTime.class),
                row.getBoolean("account_locked"),
                row.getObject("lock_until", OffsetDateTime.class),
                row.getString("lock_duration_label"),
                row.getObject("decided_at", OffsetDateTime.class),
                row.getObject("created_at", OffsetDateTime.class)
        );
    }

    private static WarningResponse mapWarning(java.sql.ResultSet row, int n) throws java.sql.SQLException {
        return new WarningResponse(
                row.getObject("id", UUID.class),
                row.getObject("moderation_id", UUID.class),
                TargetType.valueOf(row.getString("target_type")),
                row.getObject("target_id", UUID.class),
                row.getString("target_text"),
                row.getString("reason"),
                row.getString("note"),
                row.getObject("created_at", OffsetDateTime.class),
                row.getObject("acknowledged_at", OffsetDateTime.class)
        );
    }
}
