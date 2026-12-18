package pawtner.social;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.List;
import java.util.UUID;
import java.util.regex.Pattern;

import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;
import pawtner.common.ApiException;

@Component
@Order(100)
public class VideoIdentity implements ApplicationRunner {
    static final Path UPLOADS = Path.of("uploads").toAbsolutePath().normalize();
    private static final Pattern UPLOAD_PATH = Pattern.compile("/uploads/(?:videos/)?[A-Za-z0-9_-]+\\.(?i:mp4|webm|mov|ogg|ogv|m4v)");
    private static final String SEED_PREFIX = "/assets/feed-videos/";
    private final JdbcClient jdbc;
    private final TransactionTemplate transaction;

    VideoIdentity(JdbcClient jdbc, TransactionTemplate transaction) {
        this.jdbc = jdbc;
        this.transaction = transaction;
    }

    static Path uploadPath(String url) {
        if (url == null || !UPLOAD_PATH.matcher(url).matches()) return null;
        return UPLOADS.resolve(url.substring("/uploads/".length()));
    }

    public static String protectedUrl(UUID postId, String url) {
        return uploadPath(url) == null ? url : "/api/posts/" + postId + "/video";
    }

    void registerUpload(String url, byte[] data, UUID owner) {
        transaction.executeWithoutResult(status -> resolve("upload", url, digest().digest(data), owner, false));
    }

    UUID bind(String url, UUID author) {
        if (url == null) return null;
        if (url.startsWith("/uploads/")) {
            if (uploadPath(url) == null) throw invalidUpload();
            return resolve("upload", url, null, author, true);
        }
        return resolve(kind(url), canonicalUrl(url), internalDigest(url), null, false);
    }

    private UUID resolve(String kind, String url, byte[] sha, UUID actor, boolean requireOwner) {
        byte[] key = digest().digest(url.getBytes(StandardCharsets.UTF_8));
        jdbc.sql("SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(:source, 0))")
                .param("source", kind + ":" + java.util.HexFormat.of().formatHex(key)).query(Integer.class).single();
        var existing = jdbc.sql("""
                SELECT source_url, video_key, uploaded_by FROM video_source
                WHERE source_kind = :kind AND source_key = :key
                """).param("kind", kind).param("key", key)
                .query((row, n) -> new Source(row.getString(1), row.getObject(2, UUID.class),
                        row.getObject(3, UUID.class))).optional();
        if (existing.isPresent()) {
            Source source = existing.get();
            if (!url.equals(source.url()) || (requireOwner && !actor.equals(source.owner()))) throw invalidUpload();
            return source.videoKey();
        }
        if (requireOwner) throw invalidUpload();
        UUID identity = jdbc.sql("""
                INSERT INTO video_identity (sha256) VALUES (:sha)
                ON CONFLICT (sha256) WHERE sha256 IS NOT NULL DO UPDATE SET sha256 = EXCLUDED.sha256
                RETURNING id
                """).param("sha", sha, java.sql.Types.BINARY).query(UUID.class).single();
        jdbc.sql("""
                INSERT INTO video_source (source_kind, source_key, source_url, video_key, uploaded_by, hash_status)
                VALUES (:kind, :key, :url, :identity, :owner, :status)
                """).param("kind", kind).param("key", key).param("url", url).param("identity", identity)
                .param("owner", actor).param("status", sha == null ? "url_only" : "verified").update();
        return identity;
    }

    @Override
    public void run(ApplicationArguments arguments) {
        while (Boolean.TRUE.equals(transaction.execute(status -> backfillBatch()))) {
            // Completed batches persist their progress in posts.video_key.
        }
    }

    private boolean backfillBatch() {
        List<LegacyPost> batch = jdbc.sql("""
                SELECT id, video_url FROM posts
                WHERE video_key IS NULL AND video_url IS NOT NULL AND btrim(video_url) <> ''
                ORDER BY id LIMIT 100 FOR UPDATE
                """).query((row, n) -> new LegacyPost(row.getObject(1, UUID.class), row.getString(2))).list();
        for (LegacyPost post : batch) {
            String url = post.url().strip();
            UUID key = resolve(kind(url), canonicalUrl(url), internalDigest(url), null, false);
            jdbc.sql("UPDATE posts SET video_key = :key WHERE id = :id")
                    .param("id", post.id()).param("key", key).update();
        }
        return !batch.isEmpty();
    }

    private static String kind(String url) {
        if (uploadPath(url) != null) return "upload";
        return url.startsWith(SEED_PREFIX) ? "seed" : "external";
    }

    private static String canonicalUrl(String url) {
        try {
            URI uri = URI.create(url);
            String host = uri.getHost();
            if (host == null || uri.getRawUserInfo() != null) return url;
            String scheme = uri.getScheme();
            if (scheme == null || !(scheme.equalsIgnoreCase("http") || scheme.equalsIgnoreCase("https"))) return url;
            scheme = scheme.toLowerCase(java.util.Locale.ROOT);
            int port = uri.getPort();
            String authority = host.toLowerCase(java.util.Locale.ROOT);
            if (port != -1 && port != ("http".equals(scheme) ? 80 : 443)) authority += ":" + port;
            String path = uri.getRawPath();
            String query = uri.getRawQuery() == null ? "" : "?" + uri.getRawQuery();
            String fragment = uri.getRawFragment() == null ? "" : "#" + uri.getRawFragment();
            return scheme + "://" + authority + (path == null ? "" : path) + query + fragment;
        } catch (IllegalArgumentException exception) {
            return url;
        }
    }

    private static byte[] internalDigest(String url) {
        Path path = uploadPath(url);
        try {
            if (path != null && Files.isRegularFile(path) && path.toRealPath().startsWith(UPLOADS.toRealPath())) {
                try (InputStream input = Files.newInputStream(path)) {
                    MessageDigest digest = digest();
                    byte[] buffer = new byte[65536];
                    for (int read; (read = input.read(buffer)) != -1;) digest.update(buffer, 0, read);
                    return digest.digest();
                }
            }
            if (url.startsWith(SEED_PREFIX)) {
                String name = url.substring(SEED_PREFIX.length());
                if (name.matches("[a-z0-9-]+\\.(webm|mp4)")) {
                    var manifest = new ClassPathResource("db/demo/video-sha256.properties");
                    var hashes = new java.util.Properties();
                    try (InputStream input = manifest.getInputStream()) {
                        hashes.load(input);
                    }
                    String sha = hashes.getProperty(name);
                    if (sha != null) return java.util.HexFormat.of().parseHex(sha);
                }
            }
        } catch (IOException exception) {
            // Missing legacy files keep a stable URL identity.
        }
        return null;
    }

    private static MessageDigest digest() {
        try {
            return MessageDigest.getInstance("SHA-256");
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private static ApiException invalidUpload() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_VIDEO_UPLOAD", "Tệp video tải lên không hợp lệ.");
    }

    private record Source(String url, UUID videoKey, UUID owner) {}
    private record LegacyPost(UUID id, String url) {}
}
