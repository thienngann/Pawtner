package pawtner.social;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaTypeFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;
import pawtner.common.TextSearch;
import pawtner.moderation.ModerationVisibility;
import pawtner.notification.NotificationService;
import pawtner.notification.NotificationType;

@RestController
@RequestMapping("/api/posts")
public class PostController {
    private final JdbcClient jdbc;
    private final CurrentUserAccess currentUser;
    private final SocialService social;
    private final ModerationVisibility moderation;
    private final VideoIdentity videoIdentity;
    private final NotificationService notifications;

    public PostController(JdbcClient jdbc, CurrentUserAccess currentUser, SocialService social,
            ModerationVisibility moderation, VideoIdentity videoIdentity, NotificationService notifications) {
        this.jdbc = jdbc; this.currentUser = currentUser; this.social = social; this.moderation = moderation;
        this.videoIdentity = videoIdentity;
        this.notifications = notifications;
    }

    private static final int MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
    private static final Set<String> ALLOWED_VIDEO_EXTENSIONS = Set.of(".mp4", ".webm", ".mov", ".ogg", ".m4v");
    private static final Path UPLOAD_DIR = Path.of("uploads").toAbsolutePath().normalize();

    public record CreatePost(@Size(max = 5000) String caption, @Size(max = 3_000_000) String mediaUrl,
            @Size(max = 300) String mediaAlt, @Size(max = 3_000_000) String videoUrl,
            @Size(max = 35) List<@Size(max = 3_000_000) String> mediaUrls,
            @Size(max = 100) String placeId, @Size(max = 200) String placeName,
            @Size(max = 500) String hashtags, @Size(max = 500) String extraHashtags,
            @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String visibility, UUID shopId) {}
    public record UpdatePost(@Size(max = 5000) String caption, @Size(max = 500) String hashtags,
            @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String visibility) {}
    public record UploadResult(String videoUrl, int size) {}
    public record CreateComment(@NotBlank @Size(max = 1000) String text, UUID parentAuthorId, UUID threadId) {}
    public record UpdateComment(@NotBlank @Size(max = 1000) String text) {}
    public record Post(UUID id, UUID authorId, UUID shopId, String authorUsername, String author, String avatar,
            String media, String mediaAlt, List<String> mediaUrls,
            String placeId, String placeName, String caption, String hashtags, String extraHashtags,
            int likes, int comments, int shares, int saves, int views, String videoSrc, String visibility, OffsetDateTime createdAt,
            boolean liked, boolean saved) {}
    public record LikeResult(UUID postId, boolean liked, int likes) {}
    public record SaveResult(UUID postId, boolean saved, int saves) {}
    public record ShareResult(UUID postId, int shares, String shareUrl) {}
    public record ViewResult(UUID postId, int views) {}
    public record CommentItem(UUID id, UUID postId, UUID authorId, String authorUsername, String author, String avatar,
            String text, UUID parentAuthorId, String parentAuthorUsername, String parentAuthor, UUID threadId,
            int likes, boolean liked, OffsetDateTime createdAt) {}
    public record CommentLikeResult(UUID commentId, boolean liked, int likes) {}

    @GetMapping
    public List<Post> feed(HttpServletRequest request) {
        UUID viewer = currentUser.optional(request);
        return jdbc.sql(columns() + " WHERE " + ModerationVisibility.POST_NOT_HIDDEN_SQL
                        + " ORDER BY p.created_at DESC, p.id DESC LIMIT 300")
                .param("viewer", viewer).query(PostController::map).list().stream()
                .filter(post -> viewer == null
                        ? "PUBLIC".equals(post.visibility())
                        : social.canView(viewer, post.authorId(), post.visibility())).limit(50).toList();
    }

    @GetMapping("/search")
    public List<Post> search(HttpServletRequest request,
            @RequestParam(defaultValue = "") String q,
            @RequestParam(defaultValue = "relevance") String sort,
            @RequestParam(defaultValue = "all") String category,
            @RequestParam(defaultValue = "all") String date) {
        UUID viewer = currentUser.optional(request);
        String term = TextSearch.normalize(q);
        if (term.isEmpty()) return List.of();
        if (viewer == null && List.of("friends", "liked", "followed_shops").contains(category)) return List.of();

        var args = new HashMap<String, Object>();
        args.put("q", term);
        String searchable = TextSearch.sqlNormalized(
                "concat_ws(' ', u.full_name, u.username, sh.name, sh.username, p.caption, p.media_alt, p.hashtags, p.extra_hashtags, p.place_name)");
        var where = new StringBuilder(" WHERE strpos(" + searchable + ", :q) > 0 AND "
                + ModerationVisibility.POST_NOT_HIDDEN_SQL);
        OffsetDateTime cutoff = dateCutoff(date);
        if (cutoff != null) {
            where.append(" AND p.created_at >= :cutoff");
            args.put("cutoff", cutoff);
        }
        if ("followed_shops".equals(category)) {
            where.append(" AND p.shop_id IS NOT NULL AND EXISTS (SELECT 1 FROM shop_followers sf WHERE sf.shop_id = p.shop_id AND sf.user_id = CAST(:viewer AS uuid))");
        } else if ("liked".equals(category)) {
            where.append(" AND EXISTS (SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = CAST(:viewer AS uuid))");
        }
        String captionNormalized = TextSearch.sqlNormalized("p.caption");
        String hashtagsNormalized = TextSearch.sqlNormalized("p.hashtags");
        String orderBy = switch (sort) {
            case "likes" -> " ORDER BY p.likes DESC, p.created_at DESC, p.id DESC";
            case "date" -> " ORDER BY p.created_at DESC, p.id DESC";
            default -> " ORDER BY (CASE WHEN strpos(" + captionNormalized + ", :q) > 0 THEN 2 WHEN strpos(" + hashtagsNormalized + ", :q) > 0 THEN 1 ELSE 0 END) DESC, p.created_at DESC, p.id DESC";
        };
        return jdbc.sql(columns() + where + orderBy + " LIMIT 200")
                .param("viewer", viewer).params(args).query(PostController::map).list().stream()
                .filter(post -> viewer == null
                        ? "PUBLIC".equals(post.visibility())
                        : social.canView(viewer, post.authorId(), post.visibility()))
                .filter(post -> !"friends".equals(category) || social.isFriend(viewer, post.authorId()))
                .limit(50)
                .toList();
    }

    private static OffsetDateTime dateCutoff(String date) {
        OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
        return switch (date) {
            case "24h" -> now.minusHours(24);
            case "week" -> LocalDate.now(ZoneOffset.UTC).with(java.time.DayOfWeek.MONDAY).atStartOfDay().atOffset(ZoneOffset.UTC);
            case "month" -> LocalDate.now(ZoneOffset.UTC).withDayOfMonth(1).atStartOfDay().atOffset(ZoneOffset.UTC);
            case "3m" -> now.minusMonths(3);
            case "6m" -> now.minusMonths(6);
            default -> null;
        };
    }

    @GetMapping("/user/{userId}")
    public List<Post> userPosts(HttpServletRequest request, @PathVariable UUID userId) {
        UUID viewer = currentUser.require(request);
        social.ensureAccount(userId);
        return jdbc.sql(columns() + " WHERE p.user_id = :userId AND p.shop_id IS NULL AND "
                        + ModerationVisibility.POST_NOT_HIDDEN_SQL + " ORDER BY p.created_at DESC, p.id DESC LIMIT 100")
                .param("viewer", viewer).param("userId", userId).query(PostController::map).list().stream()
                .filter(post -> social.canView(viewer, post.authorId(), post.visibility())).toList();
    }

    @GetMapping("/shop/{shopId}")
    public List<Post> shopPosts(HttpServletRequest request, @PathVariable UUID shopId) {
        UUID viewer = currentUser.optional(request);
        return jdbc.sql(columns() + " WHERE p.shop_id = :shopId AND "
                        + ModerationVisibility.POST_NOT_HIDDEN_SQL + " ORDER BY p.created_at DESC, p.id DESC LIMIT 100")
                .param("viewer", viewer).param("shopId", shopId).query(PostController::map).list().stream()
                .filter(post -> "PUBLIC".equals(post.visibility()) || (viewer != null && viewer.equals(post.authorId())))
                .toList();
    }

    @GetMapping("/user/{userId}/liked")
    public List<Post> userLikedPosts(HttpServletRequest request, @PathVariable UUID userId) {
        UUID viewer = currentUser.require(request);
        social.ensureAccount(userId);
        return userReactionPosts(viewer, userId, "post_likes", social.privacy(userId).likedVideos());
    }

    @GetMapping("/saved")
    public List<Post> savedPosts(HttpServletRequest request) {
        UUID viewer = currentUser.require(request);
        return userSavedPosts(request, viewer);
    }

    @GetMapping("/user/{userId}/saved")
    public List<Post> userSavedPosts(HttpServletRequest request, @PathVariable UUID userId) {
        UUID viewer = currentUser.require(request);
        if (!social.publicProfile(viewer, userId).canViewSavedVideos()) return List.of();
        return userReactionPosts(viewer, userId, "post_saves", social.privacy(userId).savedVideos());
    }

    private List<Post> userReactionPosts(UUID viewer, UUID userId, String joinTable, String visibility) {
        if (!social.canView(viewer, userId, visibility)) return List.of();
        return jdbc.sql(columns()
                        + " JOIN " + joinTable + " rel ON rel.post_id = p.id"
                        + " WHERE rel.user_id = :userId AND " + ModerationVisibility.POST_NOT_HIDDEN_SQL
                        + " ORDER BY rel.created_at DESC, p.created_at DESC, p.id DESC"
                          + ("post_saves".equals(joinTable) ? "" : " LIMIT 100"))
                .param("viewer", viewer).param("userId", userId).query(PostController::map).list().stream()
                .filter(post -> social.canView(viewer, post.authorId(), post.visibility())).toList();
    }

    @GetMapping("/{id}")
    public Post detail(HttpServletRequest request, @PathVariable UUID id) {
        UUID viewer = currentUser.require(request);
        return loadVisiblePost(viewer, id, true);
    }

    @PostMapping("/{id}/like")
    @Transactional
    public LikeResult toggleLike(HttpServletRequest request, @PathVariable UUID id) {
        UUID viewer = currentUser.require(request);
        Post post = loadVisiblePost(viewer, id);
        int deleted = jdbc.sql("DELETE FROM post_likes WHERE post_id = :postId AND user_id = :userId")
                .param("postId", id).param("userId", viewer).update();
        boolean liked = deleted == 0;
        int added = liked ? jdbc.sql("INSERT INTO post_likes (post_id, user_id) VALUES (:postId, :userId) ON CONFLICT DO NOTHING")
                .param("postId", id).param("userId", viewer).update() : 0;
        int likes = jdbc.sql("""
                UPDATE posts
                SET likes = GREATEST(0, likes + :delta),
                    views = GREATEST(views, GREATEST(0, likes + :delta))
                WHERE id = :postId RETURNING likes
                """).param("delta", added - deleted).param("postId", id).query(Integer.class).single();
        if (added > 0) notifyPostOwner(viewer, post, "Lượt thích mới", "đã thích bài viết của bạn.", null);
        return new LikeResult(id, liked, likes);
    }

    @PostMapping("/{id}/save")
    @Transactional
    public SaveResult toggleSave(HttpServletRequest request, @PathVariable UUID id) {
        UUID viewer = currentUser.require(request);
        Post post = loadVisiblePost(viewer, id);
        jdbc.sql("SELECT id FROM posts WHERE id = :id FOR UPDATE").param("id", id)
                .query(UUID.class).optional().orElseThrow(PostController::notFound);
        int deleted = jdbc.sql("DELETE FROM post_saves WHERE post_id = :postId AND user_id = :userId")
                .param("postId", id).param("userId", viewer).update();
        boolean saved = deleted == 0;
        int added = saved ? jdbc.sql("INSERT INTO post_saves (post_id, user_id) VALUES (:postId, :userId) ON CONFLICT DO NOTHING")
                .param("postId", id).param("userId", viewer).update() : 0;
        int saves = jdbc.sql("""
                UPDATE posts SET saves = GREATEST(0, saves + :delta)
                WHERE id = :postId RETURNING saves
                """).param("delta", added - deleted).param("postId", id).query(Integer.class).single();
        if (added > 0) notifyPostOwner(viewer, post, "Lượt lưu mới", "đã lưu bài viết của bạn.", null);
        return new SaveResult(id, saved, saves);
    }

    @PostMapping("/{id}/share")
    @Transactional
    public ShareResult share(HttpServletRequest request, @PathVariable UUID id) {
        UUID viewer = currentUser.optional(request);
        Post post = loadVisiblePost(viewer, id);
        int shares = jdbc.sql("UPDATE posts SET shares = shares + 1 WHERE id = :postId RETURNING shares")
                .param("postId", id).query(Integer.class).single();
        notifyPostOwner(viewer, post, "Lượt chia sẻ mới", "đã chia sẻ bài viết của bạn.", null);
        return new ShareResult(id, shares, "/posts/" + id);
    }

    @PostMapping("/{id}/view")
    @Transactional
    public ViewResult recordView(HttpServletRequest request, @PathVariable UUID id) {
        UUID viewer = currentUser.optional(request);
        loadVisiblePost(viewer, id);
        int views = jdbc.sql("UPDATE posts SET views = views + 1 WHERE id = :postId RETURNING views")
                .param("postId", id).query(Integer.class).single();
        return new ViewResult(id, views);
    }

    @GetMapping("/{id}/comments")
    public List<CommentItem> comments(HttpServletRequest request, @PathVariable UUID id) {
        UUID viewer = currentUser.optional(request);
        boolean admin = moderation.isAdmin(viewer);
        loadVisiblePost(viewer, id, admin);
        String hiddenFilter = admin ? "" : " AND " + ModerationVisibility.COMMENT_NOT_HIDDEN_SQL;
        return jdbc.sql(commentColumns() + " WHERE c.post_id = :postId" + hiddenFilter
                        + " ORDER BY c.created_at ASC, c.id ASC LIMIT 300")
                .param("viewer", viewer).param("postId", id).query(PostController::mapComment).list();
    }

    @PostMapping("/{id}/comments")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public CommentItem addComment(HttpServletRequest request, @PathVariable UUID id, @Valid @RequestBody CreateComment body) {
        UUID viewer = currentUser.require(request);
        Post post = loadVisiblePost(viewer, id);
        if (body.parentAuthorId() != null) social.ensureAccount(body.parentAuthorId());
        if (body.threadId() != null) {
            boolean samePost = jdbc.sql("SELECT EXISTS(SELECT 1 FROM post_comments c WHERE c.id = :tid AND c.post_id = :postId AND "
                            + ModerationVisibility.COMMENT_NOT_HIDDEN_SQL + ")")
                    .param("tid", body.threadId()).param("postId", id).query(Boolean.class).single();
            if (!samePost) throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Bình luận gốc không hợp lệ.");
        }
        UUID commentId = jdbc.sql("""
                INSERT INTO post_comments (post_id, user_id, parent_author_id, thread_id, text)
                VALUES (:postId, :userId, :parentAuthorId, :threadId, :text)
                RETURNING id
                """).param("postId", id).param("userId", viewer)
                .param("parentAuthorId", body.parentAuthorId()).param("threadId", body.threadId())
                .param("text", body.text().trim()).query(UUID.class).single();
        jdbc.sql("UPDATE posts SET comments = comments + 1 WHERE id = :postId").param("postId", id).update();
        notifyPostOwner(viewer, post, "Bình luận mới", "đã bình luận về bài viết của bạn.", commentId);
        return jdbc.sql(commentColumns() + " WHERE c.id = :commentId")
                .param("viewer", viewer).param("commentId", commentId).query(PostController::mapComment).single();
    }

    private void notifyPostOwner(UUID actor, Post post, String title, String action, UUID commentId) {
        if (actor == null || actor.equals(post.authorId())) return;
        record ActorInfo(String fullName, String avatarUrl) {}
        var actorInfo = jdbc.sql("SELECT full_name, avatar_url FROM users WHERE id = :id")
                .param("id", actor).query(ActorInfo.class).single();
        String url = "/posts/" + post.id() + (commentId == null ? "" : "?comment=" + commentId);
        notifications.send(post.authorId(), NotificationType.COMMUNITY, title, actorInfo.fullName() + " " + action,
                url, actorInfo.fullName(), actorInfo.avatarUrl());
    }

    @PostMapping("/{postId}/comments/{commentId}/like")
    @Transactional
    public CommentLikeResult toggleCommentLike(HttpServletRequest request, @PathVariable UUID postId, @PathVariable UUID commentId) {
        UUID viewer = currentUser.require(request);
        loadVisiblePost(viewer, postId);
        boolean exists = jdbc.sql("SELECT EXISTS(SELECT 1 FROM post_comments c WHERE c.id = :commentId AND c.post_id = :postId AND "
                        + ModerationVisibility.COMMENT_NOT_HIDDEN_SQL + ")")
                .param("commentId", commentId).param("postId", postId).query(Boolean.class).single();
        if (!exists) throw notFound();
        int deleted = jdbc.sql("DELETE FROM post_comment_likes WHERE comment_id = :commentId AND user_id = :userId")
                .param("commentId", commentId).param("userId", viewer).update();
        boolean liked = deleted == 0;
        if (liked) {
            jdbc.sql("INSERT INTO post_comment_likes (comment_id, user_id) VALUES (:commentId, :userId) ON CONFLICT DO NOTHING")
                    .param("commentId", commentId).param("userId", viewer).update();
        }
        int likes = jdbc.sql("""
                UPDATE post_comments SET likes = GREATEST(0, likes + :delta)
                WHERE id = :commentId RETURNING likes
                """).param("delta", liked ? 1 : -1).param("commentId", commentId).query(Integer.class).single();
        return new CommentLikeResult(commentId, liked, likes);
    }

    @PatchMapping("/{postId}/comments/{commentId}")
    @Transactional
    public CommentItem updateComment(
            HttpServletRequest request,
            @PathVariable UUID postId,
            @PathVariable UUID commentId,
            @Valid @RequestBody UpdateComment body) {
        UUID viewer = currentUser.require(request);
        loadVisiblePost(viewer, postId);
        UUID owner = jdbc.sql("SELECT user_id FROM post_comments WHERE id = :commentId AND post_id = :postId")
                .param("commentId", commentId).param("postId", postId).query(UUID.class)
                .optional().orElseThrow(PostController::notFound);
        if (!owner.equals(viewer)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn chỉ có thể chỉnh sửa bình luận của mình.");
        }
        boolean visible = jdbc.sql("SELECT EXISTS(SELECT 1 FROM post_comments c WHERE c.id = :commentId AND c.post_id = :postId AND "
                        + ModerationVisibility.COMMENT_NOT_HIDDEN_SQL + ")")
                .param("commentId", commentId).param("postId", postId).query(Boolean.class).single();
        if (!visible) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bình luận đã bị ẩn nên không thể chỉnh sửa.");
        }
        jdbc.sql("UPDATE post_comments SET text = :text WHERE id = :commentId AND post_id = :postId AND user_id = :viewer")
                .param("text", body.text().trim()).param("commentId", commentId).param("postId", postId).param("viewer", viewer)
                .update();
        return jdbc.sql(commentColumns() + " WHERE c.id = :commentId")
                .param("viewer", viewer).param("commentId", commentId).query(PostController::mapComment).single();
    }

    @DeleteMapping("/{postId}/comments/{commentId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void deleteComment(HttpServletRequest request, @PathVariable UUID postId, @PathVariable UUID commentId) {
        UUID viewer = currentUser.require(request);
        UUID owner = jdbc.sql("SELECT user_id FROM post_comments WHERE id = :commentId AND post_id = :postId")
                .param("commentId", commentId).param("postId", postId).query(UUID.class)
                .optional().orElseThrow(PostController::notFound);
        if (!owner.equals(viewer)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn chỉ có thể xóa bình luận của mình.");
        }
        jdbc.sql("DELETE FROM post_comments WHERE id = :commentId AND post_id = :postId AND user_id = :viewer")
                .param("commentId", commentId).param("postId", postId).param("viewer", viewer).update();
        jdbc.sql("UPDATE posts SET comments = (SELECT count(*)::int FROM post_comments WHERE post_id = :postId) WHERE id = :postId")
                .param("postId", postId).update();
    }

    @PostMapping("/upload")
    @ResponseStatus(HttpStatus.CREATED)
    public UploadResult uploadVideo(HttpServletRequest request,
            @RequestHeader(value = "X-File-Name", required = false) String fileName,
            @RequestBody(required = false) byte[] body) {
        UUID owner = currentUser.require(request);
        if (body == null || body.length == 0) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Tệp video không được để trống.");
        }
        if (body.length > MAX_UPLOAD_BYTES) {
            throw new ApiException(HttpStatus.CONTENT_TOO_LARGE, "FILE_TOO_LARGE", "Video vượt quá dung lượng tối đa 50 MB.");
        }
        String ext = extractVideoExtension(fileName);
        String savedName = UUID.randomUUID() + ext;
        try {
            Files.createDirectories(UPLOAD_DIR);
            Files.write(UPLOAD_DIR.resolve(savedName), body);
        } catch (IOException exception) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "UPLOAD_FAILED", "Không thể lưu video lên máy chủ.");
        }
        String url = "/uploads/" + savedName;
        try {
            videoIdentity.registerUpload(url, body, owner);
        } catch (RuntimeException exception) {
            try {
                Files.deleteIfExists(UPLOAD_DIR.resolve(savedName));
            } catch (IOException cleanupError) {
                exception.addSuppressed(cleanupError);
            }
            throw exception;
        }
        return new UploadResult(url, body.length);
    }

    @GetMapping("/{id}/video")
    public ResponseEntity<Resource> video(HttpServletRequest request, @PathVariable UUID id) throws IOException {
        loadVisiblePost(currentUser.optional(request), id, true);
        String url = jdbc.sql("SELECT video_url FROM posts WHERE id = :id AND video_url IS NOT NULL")
                .param("id", id).query(String.class).optional().orElseThrow(PostController::notFound);
        Path path = VideoIdentity.uploadPath(url);
        if (path == null || !Files.isRegularFile(path)
                || !path.toRealPath().startsWith(UPLOAD_DIR.toRealPath())) throw notFound();
        Resource resource = new FileSystemResource(path);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore().cachePrivate())
                .header("X-Content-Type-Options", "nosniff")
                .contentType(MediaTypeFactory.getMediaType(resource).filter(type -> "video".equals(type.getType()))
                        .orElse(org.springframework.http.MediaType.APPLICATION_OCTET_STREAM))
                .body(resource);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Post create(HttpServletRequest request, @Valid @RequestBody CreatePost body) {
        UUID author = currentUser.require(request);
        String caption = body.caption() == null ? "" : body.caption().trim();
        List<String> mediaUrls = body.mediaUrls() == null ? List.of()
                : body.mediaUrls().stream().filter(u -> u != null && !u.isBlank()).map(String::trim).toList();
        String media = body.mediaUrl() == null ? "" : body.mediaUrl().trim();
        if (media.isEmpty() && !mediaUrls.isEmpty()) media = mediaUrls.getFirst();
        String video = body.videoUrl() == null || body.videoUrl().isBlank() ? null : body.videoUrl().trim();
        if (caption.isEmpty() && media.isEmpty() && mediaUrls.isEmpty() && video == null) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Vui lòng nhập nội dung, chọn ảnh hoặc chọn video.");
        }
        if (media.isEmpty()) media = "/assets/feed-videos/cat-plays.jpg";
        if (body.shopId() != null) {
            boolean ownsShop = jdbc.sql("SELECT EXISTS(SELECT 1 FROM shops WHERE id = :shopId AND owner_id = :owner)")
                    .param("shopId", body.shopId()).param("owner", author).query(Boolean.class).single();
            if (!ownsShop) {
                throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn không có quyền đăng bài dưới tên cửa hàng này.");
            }
        }
        String visibility = body.visibility() == null ? (body.shopId() != null ? "PUBLIC" : social.privacy(author).posts()) : body.visibility();
        UUID id = jdbc.sql("""
                INSERT INTO posts (user_id, shop_id, caption, media_url, media_alt, media_urls, video_url, video_key, place_id, place_name,
                    hashtags, extra_hashtags, visibility)
                VALUES (:user, :shopId, :caption, :media, :alt, :mediaUrls, :video, :videoKey, :placeId, :placeName, :hashtags, :extra, :visibility)
                RETURNING id
                """).param("user", author).param("shopId", body.shopId()).param("caption", caption)
                .param("media", media).param("alt", body.mediaAlt() == null ? "" : body.mediaAlt())
                .param("mediaUrls", mediaUrls.toArray(String[]::new))
                .param("video", video).param("videoKey", videoIdentity.bind(video, author))
                .param("placeId", body.placeId()).param("placeName", body.placeName())
                .param("hashtags", body.hashtags() == null ? "" : body.hashtags())
                .param("extra", body.extraHashtags()).param("visibility", visibility)
                .query(UUID.class).single();
        return describe(author, id);
    }

    @PatchMapping("/{id}")
    @Transactional
    public Post update(HttpServletRequest request, @PathVariable UUID id, @Valid @RequestBody UpdatePost body) {
        UUID actor = currentUser.require(request);
        UUID owner = jdbc.sql("SELECT user_id FROM posts WHERE id = :id").param("id", id)
                .query(UUID.class).optional().orElseThrow(PostController::notFound);
        if (!owner.equals(actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn chỉ có thể chỉnh sửa bài đăng của mình.");
        }
        if (moderation.isPostHidden(id)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bài đăng đã bị ẩn nên không thể chỉnh sửa.");
        }
        jdbc.sql("""
                UPDATE posts
                SET caption = COALESCE(:caption, caption),
                    hashtags = COALESCE(:hashtags, hashtags),
                    visibility = COALESCE(:visibility, visibility)
                WHERE id = :id AND user_id = :owner
                """).param("caption", body.caption() == null ? null : body.caption().trim())
                .param("hashtags", body.hashtags() == null ? null : body.hashtags().trim())
                .param("visibility", body.visibility())
                .param("id", id).param("owner", actor).update();
        moderation.markPostRevisedIfPending(id);
        return describe(actor, id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(HttpServletRequest request, @PathVariable UUID id) {
        UUID actor = currentUser.require(request);
        UUID owner = jdbc.sql("SELECT user_id FROM posts WHERE id = :id").param("id", id)
                .query(UUID.class).optional().orElseThrow(PostController::notFound);
        if (!owner.equals(actor)) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Bạn chỉ có thể xóa bài đăng của mình.");
        }
        jdbc.sql("DELETE FROM posts WHERE id = :id AND user_id = :owner")
                .param("id", id).param("owner", actor).update();
    }

    private static String extractVideoExtension(String rawName) {
        if (rawName == null || rawName.isBlank()) return ".mp4";
        String decoded;
        try {
            decoded = URLDecoder.decode(rawName, StandardCharsets.UTF_8);
        } catch (IllegalArgumentException exception) {
            decoded = rawName;
        }
        int dot = decoded.lastIndexOf('.');
        if (dot >= 0 && dot < decoded.length() - 1) {
            String ext = decoded.substring(dot).toLowerCase(Locale.ROOT);
            if (ALLOWED_VIDEO_EXTENSIONS.contains(ext)) return ext;
        }
        return ".mp4";
    }

    private Post loadVisiblePost(UUID viewer, UUID id) {
        return loadVisiblePost(viewer, id, false);
    }

    private Post loadVisiblePost(UUID viewer, UUID id, boolean allowAdminHidden) {
        Post post = jdbc.sql(columns() + " WHERE p.id = :id").param("viewer", viewer).param("id", id)
                .query(PostController::map).optional().orElseThrow(PostController::notFound);
        boolean admin = allowAdminHidden && moderation.isAdmin(viewer);
        if (!admin && moderation.isPostHidden(id)) throw notFound();
        boolean visible = admin || (viewer == null
                ? "PUBLIC".equals(post.visibility())
                : social.canView(viewer, post.authorId(), post.visibility()));
        if (!visible) throw notFound();
        return post;
    }

    static String columns() {
        return """
                SELECT p.id, p.user_id AS author_id, p.shop_id,
                       COALESCE(sh.username, u.username) AS author_username,
                       COALESCE(sh.name, u.full_name) AS author,
                       COALESCE(sh.image_url, u.avatar_url) AS avatar,
                       p.media_url AS media, p.media_alt, p.media_urls, p.place_id, p.place_name, p.caption, p.hashtags,
                       p.extra_hashtags, p.likes,
                       GREATEST(0, p.comments - (SELECT count(*)::int FROM post_comments c WHERE c.post_id = p.id AND NOT ("""
                + ModerationVisibility.COMMENT_NOT_HIDDEN_SQL + """
                       ))) AS comments,
                       p.shares, p.saves, p.views,
                       p.video_url AS video_src, p.visibility, p.created_at,
                       CASE WHEN CAST(:viewer AS uuid) IS NULL THEN FALSE
                            ELSE EXISTS(SELECT 1 FROM post_likes pl WHERE pl.post_id = p.id AND pl.user_id = CAST(:viewer AS uuid)) END AS liked,
                       CASE WHEN CAST(:viewer AS uuid) IS NULL THEN FALSE
                            ELSE EXISTS(SELECT 1 FROM post_saves ps WHERE ps.post_id = p.id AND ps.user_id = CAST(:viewer AS uuid)) END AS saved
                FROM posts p JOIN users u ON u.id = p.user_id LEFT JOIN shops sh ON sh.id = p.shop_id
                """;
    }

    private String commentColumns() {
        return """
                SELECT c.id, c.post_id, c.user_id AS author_id, u.username AS author_username, u.full_name AS author, u.avatar_url AS avatar,
                       c.text, c.parent_author_id, p.username AS parent_author_username, p.full_name AS parent_author,
                       c.thread_id, c.likes,
                       CASE WHEN CAST(:viewer AS uuid) IS NULL THEN FALSE
                            ELSE EXISTS(SELECT 1 FROM post_comment_likes cl WHERE cl.comment_id = c.id AND cl.user_id = CAST(:viewer AS uuid)) END AS liked,
                       c.created_at
                FROM post_comments c
                JOIN users u ON u.id = c.user_id
                LEFT JOIN users p ON p.id = c.parent_author_id
                """;
    }

    private Post describe(UUID viewer, UUID id) {
        return jdbc.sql(columns() + " WHERE p.id = :id").param("viewer", viewer).param("id", id).query(PostController::map).single();
    }
    static Post map(java.sql.ResultSet row, int n) throws java.sql.SQLException {
        java.sql.Array mediaUrlsArray = row.getArray("media_urls");
        List<String> mediaUrls = mediaUrlsArray == null
                ? List.of()
                : java.util.Arrays.stream((String[]) mediaUrlsArray.getArray())
                        .filter(s -> s != null && !s.isBlank())
                        .toList();
        return new Post(row.getObject("id", UUID.class), row.getObject("author_id", UUID.class), row.getObject("shop_id", UUID.class),
                row.getString("author_username"), row.getString("author"),
                row.getString("avatar"), row.getString("media"), row.getString("media_alt"), mediaUrls, row.getString("place_id"),
                row.getString("place_name"), row.getString("caption"), row.getString("hashtags"), row.getString("extra_hashtags"),
                row.getInt("likes"), row.getInt("comments"), row.getInt("shares"), row.getInt("saves"), row.getInt("views"),
                VideoIdentity.protectedUrl(row.getObject("id", UUID.class), row.getString("video_src")),
                row.getString("visibility"), row.getObject("created_at", OffsetDateTime.class),
                row.getBoolean("liked"), row.getBoolean("saved"));
    }
    private static CommentItem mapComment(java.sql.ResultSet row, int n) throws java.sql.SQLException {
        return new CommentItem(row.getObject("id", UUID.class), row.getObject("post_id", UUID.class),
                row.getObject("author_id", UUID.class), row.getString("author_username"), row.getString("author"),
                row.getString("avatar"), row.getString("text"),
                row.getObject("parent_author_id", UUID.class), row.getString("parent_author_username"), row.getString("parent_author"),
                row.getObject("thread_id", UUID.class), row.getInt("likes"), row.getBoolean("liked"),
                row.getObject("created_at", OffsetDateTime.class));
    }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy bài đăng."); }
}
