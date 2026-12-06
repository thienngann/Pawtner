package pawtner.features.feed.store;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import pawtner.features.feed.model.CommentItem;
import pawtner.features.feed.model.PostItem;

public class FeedStore {
    public static class ServiceException extends RuntimeException {
        public final int statusCode;

        public ServiceException(int statusCode, String message) {
            super(message);
            this.statusCode = statusCode;
        }
    }

    public record FeedPage(List<PostItem> items, int page, int size, int totalItems, int totalPages) {}

    private final Map<String, PostItem> posts = new ConcurrentHashMap<>();
    private final List<String> postOrder = new ArrayList<>();
    private final Map<String, Set<String>> likedByEmail = new ConcurrentHashMap<>();
    private final Map<String, Set<String>> savedByEmail = new ConcurrentHashMap<>();
    private final Map<String, List<CommentItem>> commentsByPost = new ConcurrentHashMap<>();
    private final Map<String, Set<String>> friendEmailsByUser = new ConcurrentHashMap<>();
    private final Path uploadDir = Paths.get("uploads/videos");

    public FeedStore() {
        seedInitialData();
    }

    private void seedInitialData() {
        addSeedPost(
                "demo-post",
                "Vitamin Mèo",
                "vitaminmeo@pawtner.demo",
                "/assets/desktop-home/pets.png",
                "/assets/feed-videos/cat-plays.jpg",
                "Mèo lông đen trắng đang chơi",
                "/assets/feed-videos/cat-plays.webm",
                "petcare-pawpaw",
                "PetCare Store · Thủ Đức",
                "Chơi cùng bé mèo đen trắng hôm nay.",
                "#VitaminMeo #Meo #Cho #xh #xuhuong",
                "#MeoMienTay",
                "public",
                711,
                36,
                44,
                69
        );
        addSeedPost(
                "feed-2",
                "Corgi Chân Ngắn",
                "corgi@pawtner.vn",
                "/assets/pets/corgi.jpg",
                "/assets/feed-videos/corgi.jpg",
                "Chó Pembroke Welsh Corgi",
                "/assets/feed-videos/corgi.webm",
                "pawcare-clinic",
                "PawCare Clinic · Thủ Đức",
                "Một khoảnh khắc của bé Corgi.",
                "#Corgi #TiemPhong #NhatKyThuCung #Pawtner",
                "#ThuYQuan1",
                "public",
                1240,
                89,
                112,
                205
        );
        addSeedPost(
                "feed-3",
                "Tiệm Mèo Béo",
                "tiemmeobeo@pawtner.vn",
                "/assets/search/shorthair.jpg",
                "/assets/feed-videos/cat-claws.jpg",
                "Mèo đưa chân ra chơi",
                "/assets/feed-videos/cat-claws.webm",
                "milu-pet-spa",
                "Milu Pet Spa · Bình Thạnh",
                "Bé mèo giơ chân ra chơi cùng sen.",
                "#MeoAnhLongNgan #ChamSocMeo #MeoVatThuCung",
                "#GroomingMeo",
                "public",
                854,
                52,
                93,
                410
        );
        addSeedPost(
                "feed-4",
                "Hội Sen Cứu Trợ",
                "cuutro@pawtner.vn",
                "/assets/pets/pug.jpg",
                "/assets/feed-videos/pugs.jpg",
                "Những chú chó Pug",
                "/assets/feed-videos/pugs.webm",
                null,
                null,
                "Chào buổi sáng cùng hội Pug!",
                "#CuuTroDongVat #TimChuMoi #Pug #ThuDuc",
                "#NhanNuoiThuCung",
                "public",
                2310,
                164,
                530,
                318
        );

        CommentItem c1 = new CommentItem();
        c1.id = "original";
        c1.postId = "demo-post";
        c1.author = "Việt Việt";
        c1.email = "vietviet@pawtner.vn";
        c1.text = "ông nội Sú gơ và lục đại yang hồ";
        c1.likes = 36;
        c1.createdAt = Instant.now().toString();

        CommentItem c2 = new CommentItem();
        c2.id = "reply";
        c2.postId = "demo-post";
        c2.author = "Vitamin Mèo";
        c2.email = "vitaminmeo@pawtner.demo";
        c2.text = "Cả nhà đông đủ luôn!";
        c2.parentAuthor = "Việt Việt";
        c2.threadId = "original";
        c2.likes = 0;
        c2.createdAt = Instant.now().toString();

        List<CommentItem> initial = new ArrayList<>();
        initial.add(c1);
        initial.add(c2);
        commentsByPost.put("demo-post", initial);

        friendEmailsByUser.computeIfAbsent("vitaminmeo@pawtner.demo", k -> new HashSet<>()).add("vietviet@pawtner.vn");
        friendEmailsByUser.computeIfAbsent("vietviet@pawtner.vn", k -> new HashSet<>()).add("vitaminmeo@pawtner.demo");
    }

    private void addSeedPost(
            String id,
            String author,
            String authorEmail,
            String avatar,
            String media,
            String mediaAlt,
            String videoSrc,
            String placeId,
            String placeName,
            String caption,
            String hashtags,
            String extraHashtags,
            String visibility,
            int likes,
            int comments,
            int shares,
            int saves
    ) {
        PostItem post = new PostItem();
        post.id = id;
        post.author = author;
        post.authorEmail = authorEmail;
        post.avatar = avatar;
        post.media = media;
        post.mediaAlt = mediaAlt;
        post.videoSrc = videoSrc;
        post.placeId = placeId;
        post.placeName = placeName;
        post.caption = caption;
        post.hashtags = hashtags;
        post.extraHashtags = extraHashtags;
        post.visibility = visibility;
        post.status = "active";
        post.likes = likes;
        post.comments = comments;
        post.shares = shares;
        post.saves = saves;
        post.createdAt = Instant.now().toString();
        posts.put(id, post);
        synchronized (postOrder) {
            postOrder.add(id);
        }
    }

    public String saveUploadedVideo(String fileName, byte[] data) {
        if (data == null || data.length == 0) {
            throw new ServiceException(400, "File video trống hoặc không hợp lệ.");
        }
        String cleanName = (fileName == null || fileName.isBlank())
                ? "video.mp4"
                : fileName.replaceAll("[^a-zA-Z0-9._-]", "_");
        String storedName = UUID.randomUUID() + "_" + cleanName;
        try {
            Files.createDirectories(uploadDir);
            Path target = uploadDir.resolve(storedName);
            Files.write(target, data);
            return "/uploads/videos/" + storedName;
        } catch (IOException ex) {
            throw new ServiceException(500, "Không thể lưu video lên máy chủ.");
        }
    }

    public boolean canView(PostItem post, String requesterEmail, boolean isAdmin) {
        if (post == null) return false;
        boolean isOwner = requesterEmail != null && !requesterEmail.isBlank() && requesterEmail.equalsIgnoreCase(post.authorEmail);

        if ("hidden".equalsIgnoreCase(post.status) && !isOwner && !isAdmin) {
            return false;
        }

        String vis = post.visibility == null ? "public" : post.visibility.toLowerCase();
        if ("public".equals(vis)) return true;
        if (requesterEmail == null || requesterEmail.isBlank()) return false;
        if (isOwner || isAdmin) return true;

        if ("friends".equals(vis)) {
            Set<String> friends = friendEmailsByUser.get(post.authorEmail);
            return friends != null && friends.contains(requesterEmail.toLowerCase());
        }
        return false;
    }

    public boolean canModify(PostItem post, String requesterEmail, boolean isAdmin) {
        if (post == null) return false;
        if (isAdmin) return true;
        if (requesterEmail == null || requesterEmail.isBlank()) return false;
        return requesterEmail.equalsIgnoreCase(post.authorEmail);
    }

    public FeedPage getFeed(int page, int size, String requesterEmail, boolean isAdmin) {
        int safePage = Math.max(1, page);
        int safeSize = Math.min(Math.max(1, size), 50);

        List<PostItem> visiblePosts = new ArrayList<>();
        synchronized (postOrder) {
            for (String id : postOrder) {
                PostItem post = posts.get(id);
                if (canView(post, requesterEmail, isAdmin)) {
                    visiblePosts.add(post);
                }
            }
        }

        int totalItems = visiblePosts.size();
        int totalPages = totalItems == 0 ? 1 : (int) Math.ceil((double) totalItems / safeSize);
        int fromIndex = Math.min((safePage - 1) * safeSize, totalItems);
        int toIndex = Math.min(fromIndex + safeSize, totalItems);
        return new FeedPage(visiblePosts.subList(fromIndex, toIndex), safePage, safeSize, totalItems, totalPages);
    }

    public PostItem getPostOrThrow(String postId, String requesterEmail, boolean isAdmin) {
        PostItem post = posts.get(postId);
        if (post == null) {
            throw new ServiceException(404, "Không tìm thấy bài đăng.");
        }
        if (!canView(post, requesterEmail, isAdmin)) {
            throw new ServiceException(403, "Bạn không có quyền xem bài đăng này.");
        }
        return post;
    }

    public PostItem createPost(Map<String, Object> payload, String requesterEmail) {
        if (requesterEmail == null || requesterEmail.isBlank()) {
            throw new ServiceException(401, "Vui lòng đăng nhập trước khi đăng bài.");
        }
        String caption = strVal(payload, "caption", "").trim();
        String videoSrc = strVal(payload, "videoSrc", "").trim();
        if (caption.isEmpty() && videoSrc.isEmpty()) {
            throw new ServiceException(400, "Bài đăng cần có nội dung hoặc video.");
        }

        PostItem post = new PostItem();
        post.id = "post-" + UUID.randomUUID().toString().substring(0, 8);
        post.authorEmail = requesterEmail.trim().toLowerCase();
        String fallbackAuthor = post.authorEmail.split("@")[0];
        post.author = strVal(payload, "author", fallbackAuthor.isBlank() ? "Người dùng" : fallbackAuthor);
        post.avatar = strVal(payload, "avatar", "/assets/desktop-home/pets.png");
        post.media = strVal(payload, "media", "/assets/feed-videos/cat-plays.jpg");
        post.mediaAlt = strVal(payload, "mediaAlt", "Bài đăng thú cưng");
        post.videoSrc = videoSrc.isEmpty() ? null : videoSrc;
        post.placeId = nullableStr(payload, "placeId");
        post.placeName = nullableStr(payload, "placeName");
        post.caption = caption;
        post.hashtags = strVal(payload, "hashtags", "#Pawtner #ThuCung");
        post.extraHashtags = nullableStr(payload, "extraHashtags");
        post.tags = strListVal(payload, "tags");
        post.visibility = normalizeVisibility(strVal(payload, "visibility", "public"));
        post.status = "active";
        post.createdAt = Instant.now().toString();

        posts.put(post.id, post);
        synchronized (postOrder) {
            postOrder.add(0, post.id);
        }
        return post;
    }

    public PostItem updatePost(String postId, Map<String, Object> payload, String requesterEmail, boolean isAdmin) {
        if (requesterEmail == null || requesterEmail.isBlank()) {
            throw new ServiceException(401, "Vui lòng đăng nhập để chỉnh sửa bài đăng.");
        }
        PostItem post = posts.get(postId);
        if (post == null) {
            throw new ServiceException(404, "Không tìm thấy bài đăng.");
        }
        if (!canModify(post, requesterEmail, isAdmin)) {
            throw new ServiceException(403, "Bạn không có quyền sửa bài đăng này.");
        }

        if (payload.containsKey("caption")) {
            post.caption = strVal(payload, "caption", post.caption).trim();
        }
        if (payload.containsKey("hashtags")) {
            post.hashtags = strVal(payload, "hashtags", post.hashtags);
        }
        if (payload.containsKey("extraHashtags")) {
            post.extraHashtags = nullableStr(payload, "extraHashtags");
        }
        if (payload.containsKey("placeId")) {
            post.placeId = nullableStr(payload, "placeId");
        }
        if (payload.containsKey("placeName")) {
            post.placeName = nullableStr(payload, "placeName");
        }
        if (payload.containsKey("visibility")) {
            post.visibility = normalizeVisibility(strVal(payload, "visibility", post.visibility));
        }
        if (payload.containsKey("status") && isAdmin) {
            post.status = strVal(payload, "status", post.status);
        } else if ("revise".equalsIgnoreCase(post.status)) {
            post.status = "active";
        }
        return post;
    }

    public void deletePost(String postId, String requesterEmail, boolean isAdmin) {
        if (requesterEmail == null || requesterEmail.isBlank()) {
            throw new ServiceException(401, "Vui lòng đăng nhập để xóa bài đăng.");
        }
        PostItem post = posts.get(postId);
        if (post == null) {
            throw new ServiceException(404, "Không tìm thấy bài đăng.");
        }
        if (!canModify(post, requesterEmail, isAdmin)) {
            throw new ServiceException(403, "Bạn không có quyền xóa bài đăng này.");
        }
        posts.remove(postId);
        synchronized (postOrder) {
            postOrder.remove(postId);
        }
        commentsByPost.remove(postId);
    }

    public Map<String, Object> toggleLike(String postId, String requesterEmail, boolean isAdmin) {
        if (requesterEmail == null || requesterEmail.isBlank()) {
            throw new ServiceException(401, "Vui lòng đăng nhập để thích bài đăng.");
        }
        PostItem post = getPostOrThrow(postId, requesterEmail, isAdmin);
        String userKey = requesterEmail.trim().toLowerCase();
        Set<String> users = likedByEmail.computeIfAbsent(postId, k -> new HashSet<>());
        boolean liked;
        if (users.contains(userKey)) {
            users.remove(userKey);
            post.likes = Math.max(0, post.likes - 1);
            liked = false;
        } else {
            users.add(userKey);
            post.likes += 1;
            liked = true;
        }
        Map<String, Object> res = new HashMap<>();
        res.put("postId", postId);
        res.put("liked", liked);
        res.put("likes", post.likes);
        return res;
    }

    public Map<String, Object> toggleSave(String postId, String requesterEmail, boolean isAdmin) {
        if (requesterEmail == null || requesterEmail.isBlank()) {
            throw new ServiceException(401, "Vui lòng đăng nhập để lưu bài đăng.");
        }
        PostItem post = getPostOrThrow(postId, requesterEmail, isAdmin);
        String userKey = requesterEmail.trim().toLowerCase();
        Set<String> users = savedByEmail.computeIfAbsent(postId, k -> new HashSet<>());
        boolean saved;
        if (users.contains(userKey)) {
            users.remove(userKey);
            post.saves = Math.max(0, post.saves - 1);
            saved = false;
        } else {
            users.add(userKey);
            post.saves += 1;
            saved = true;
        }
        Map<String, Object> res = new HashMap<>();
        res.put("postId", postId);
        res.put("saved", saved);
        res.put("saves", post.saves);
        return res;
    }

    public Map<String, Object> sharePost(String postId, String requesterEmail, boolean isAdmin) {
        PostItem post = getPostOrThrow(postId, requesterEmail, isAdmin);
        post.shares += 1;
        Map<String, Object> res = new HashMap<>();
        res.put("postId", postId);
        res.put("shares", post.shares);
        res.put("shareUrl", "/home?post=" + postId);
        return res;
    }

    public List<CommentItem> getComments(String postId, String requesterEmail, boolean isAdmin) {
        getPostOrThrow(postId, requesterEmail, isAdmin);
        List<CommentItem> list = commentsByPost.getOrDefault(postId, List.of());
        List<CommentItem> result = new ArrayList<>();
        for (CommentItem c : list) {
            if (!c.hidden || isAdmin) {
                result.add(c);
            }
        }
        result.sort(Comparator.comparing(c -> c.createdAt == null ? "" : c.createdAt));
        return result;
    }

    public CommentItem addComment(String postId, Map<String, Object> payload, String requesterEmail, boolean isAdmin) {
        if (requesterEmail == null || requesterEmail.isBlank()) {
            throw new ServiceException(401, "Vui lòng đăng nhập để bình luận.");
        }
        PostItem post = getPostOrThrow(postId, requesterEmail, isAdmin);
        String text = strVal(payload, "text", "").trim();
        if (text.isEmpty()) {
            throw new ServiceException(400, "Nội dung bình luận không được để trống.");
        }

        CommentItem comment = new CommentItem();
        comment.id = "cmt-" + UUID.randomUUID().toString().substring(0, 8);
        comment.postId = postId;
        comment.email = requesterEmail.trim().toLowerCase();
        String fallbackName = comment.email.split("@")[0];
        comment.author = strVal(payload, "author", fallbackName.isBlank() ? "Bạn" : fallbackName);
        comment.text = text;
        comment.parentAuthor = nullableStr(payload, "parentAuthor");
        comment.threadId = nullableStr(payload, "threadId");
        comment.createdAt = Instant.now().toString();

        commentsByPost.computeIfAbsent(postId, k -> new ArrayList<>()).add(comment);
        post.comments += 1;
        return comment;
    }

    public boolean isLikedBy(String postId, String requesterEmail) {
        if (requesterEmail == null || requesterEmail.isBlank()) return false;
        Set<String> set = likedByEmail.get(postId);
        return set != null && set.contains(requesterEmail.trim().toLowerCase());
    }

    public boolean isSavedBy(String postId, String requesterEmail) {
        if (requesterEmail == null || requesterEmail.isBlank()) return false;
        Set<String> set = savedByEmail.get(postId);
        return set != null && set.contains(requesterEmail.trim().toLowerCase());
    }

    private static String normalizeVisibility(String raw) {
        if (raw == null) return "public";
        return switch (raw.trim().toLowerCase()) {
            case "friends", "private", "public" -> raw.trim().toLowerCase();
            default -> "public";
        };
    }

    private static String strVal(Map<String, Object> map, String key, String fallback) {
        Object val = map.get(key);
        return val instanceof String s ? s : fallback;
    }

    private static String nullableStr(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (val == null) return null;
        String s = String.valueOf(val).trim();
        return s.isEmpty() ? null : s;
    }

    @SuppressWarnings("unchecked")
    private static List<String> strListVal(Map<String, Object> map, String key) {
        Object val = map.get(key);
        if (!(val instanceof List<?> rawList)) return new ArrayList<>();
        List<String> out = new ArrayList<>();
        for (Object item : rawList) {
            if (item != null) out.add(String.valueOf(item));
        }
        return out;
    }
}