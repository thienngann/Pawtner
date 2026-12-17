package pawtner.moderation;

import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import pawtner.common.Role;

/**
 * Shared visibility predicates and helpers for moderation-hidden content across feed, search,
 * detail, profile, and shop modules.
 */
@Component
public class ModerationVisibility {
    public static final String POST_NOT_HIDDEN_SQL = """
            NOT EXISTS (
                SELECT 1 FROM content_moderations pm
                WHERE pm.target_type = 'POST' AND pm.target_id = p.id
                  AND (pm.status = 'REMOVE'
                       OR (pm.status = 'REVISE' AND pm.revised_at IS NULL AND pm.revise_deadline <= clock_timestamp()))
            )
            AND NOT EXISTS (
                SELECT 1 FROM content_moderations am
                WHERE am.target_type = 'ACCOUNT' AND am.target_id = p.user_id AND am.status = 'REMOVE'
            )
            """;

    public static final String COMMENT_NOT_HIDDEN_SQL = """
            NOT EXISTS (
                SELECT 1 FROM content_moderations cm
                WHERE cm.target_type = 'COMMENT' AND cm.target_id = c.id AND cm.status = 'REMOVE'
            )
            AND NOT EXISTS (
                SELECT 1 FROM content_moderations am
                WHERE am.target_type = 'ACCOUNT' AND am.target_id = c.user_id AND am.status = 'REMOVE'
            )
            """;

    public static final String ACCOUNT_NOT_HIDDEN_SQL = """
            NOT EXISTS (
                SELECT 1 FROM content_moderations am
                WHERE am.target_type = 'ACCOUNT' AND am.target_id = u.id AND am.status = 'REMOVE'
            )
            """;

    public static final String SHOP_NOT_HIDDEN_SQL = """
            NOT EXISTS (
                SELECT 1 FROM content_moderations sm
                WHERE sm.target_type = 'SHOP' AND sm.target_id = s.id AND sm.status = 'REMOVE'
            )
            AND NOT EXISTS (
                SELECT 1 FROM content_moderations am
                WHERE am.target_type = 'ACCOUNT' AND am.target_id = s.owner_id AND am.status = 'REMOVE'
            )
            """;

    private final JdbcClient jdbc;

    public ModerationVisibility(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public boolean isAdmin(UUID userId) {
        if (userId == null) return false;
        return jdbc.sql("SELECT EXISTS(SELECT 1 FROM users WHERE id = :id AND role = :role AND lock_reason IS NULL)")
                .param("id", userId).param("role", Role.ADMIN.name()).query(Boolean.class).single();
    }

    public boolean isPostHidden(UUID postId) {
        return jdbc.sql("""
                SELECT EXISTS(
                    SELECT 1 FROM posts p
                    WHERE p.id = :id AND NOT (%s)
                )
                """.formatted(POST_NOT_HIDDEN_SQL))
                .param("id", postId).query(Boolean.class).single();
    }

    public boolean isCommentHidden(UUID commentId) {
        return jdbc.sql("""
                SELECT EXISTS(
                    SELECT 1 FROM post_comments c
                    WHERE c.id = :id AND NOT (%s)
                )
                """.formatted(COMMENT_NOT_HIDDEN_SQL))
                .param("id", commentId).query(Boolean.class).single();
    }

    public boolean isAccountHidden(UUID userId) {
        return jdbc.sql("""
                SELECT EXISTS(
                    SELECT 1 FROM content_moderations am
                    WHERE am.target_type = 'ACCOUNT' AND am.target_id = :id AND am.status = 'REMOVE'
                )
                """).param("id", userId).query(Boolean.class).single();
    }

    public boolean isShopHidden(UUID shopId) {
        return jdbc.sql("""
                SELECT EXISTS(
                    SELECT 1 FROM shops s
                    WHERE s.id = :id AND NOT (%s)
                )
                """.formatted(SHOP_NOT_HIDDEN_SQL))
                .param("id", shopId).query(Boolean.class).single();
    }

    public void markPostRevisedIfPending(UUID postId) {
        jdbc.sql("""
                UPDATE content_moderations
                SET revised_at = clock_timestamp(), updated_at = clock_timestamp()
                WHERE target_type = 'POST' AND target_id = :id
                  AND status = 'REVISE' AND revised_at IS NULL AND revise_deadline > clock_timestamp()
                """).param("id", postId).update();
    }
}
