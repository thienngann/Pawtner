package pawtner.social;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;

import java.nio.file.Files;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import pawtner.common.ApiException;
import pawtner.auth.TestSessions;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties = "pawtner.video-feed.enabled=true")
@ActiveProfiles("dev")
class VideoFeedTest {
    private static final String PASSWORD = "VideoFeedFixture2026!";
    @Autowired VideoFeedService feed;
    @Autowired VideoIdentity identity;
    @Autowired JdbcTemplate jdbc;
    @Autowired WebApplicationContext context;
    @Autowired JsonMapper json;
    private final List<UUID> accounts = new ArrayList<>();

    @AfterEach
    void deleteFixtures() {
        for (UUID account : accounts) jdbc.update("DELETE FROM users WHERE id = ?", account);
    }

    @Test
    void servesSeedPostersAndVideoByteRanges() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        mvc.perform(get("/assets/feed-videos/cat-plays.jpg"))
                .andExpect(status().isOk())
                .andExpect(content().contentType("image/jpeg"));
        mvc.perform(get("/assets/feed-videos/demo-care-pupils.mp4").header("Range", "bytes=0-15"))
                .andExpect(status().isPartialContent())
                .andExpect(content().contentType("video/mp4"))
                .andExpect(header().string("Content-Range", org.hamcrest.Matchers.startsWith("bytes 0-15/")))
                .andExpect(result -> assertThat(result.getResponse().getContentAsByteArray()).hasSize(16));
    }

    @Test
    void freshSessionStartsWithNewestUnwatchedVideos() {
        UUID viewer = account();
        UUID owner = account();
        UUID older = insertPost(owner, key(), "PUBLIC", 10);
        UUID watched = insertPost(owner, key(), "PUBLIC", 11);
        jdbc.update("UPDATE posts SET likes=100000 WHERE id=?", older);

        var first = feed.open(viewer, 10);
        assertThat(first.items()).extracting(item -> item.post().id()).startsWith(watched, older);
        long watchedOrdinal = ordinal(first, watched);
        assertThatThrownBy(() -> feed.watch(viewer, first.sessionId(), watchedOrdinal,
                new VideoFeedService.Watch(999L, 5000L)))
                .isInstanceOfSatisfying(ApiException.class, error -> assertThat(error.status().value()).isEqualTo(422));
        feed.watch(viewer, first.sessionId(), watchedOrdinal, new VideoFeedService.Watch(1000L, 5000L));

        UUID newest = insertPost(owner, key(), "PUBLIC", 12);
        var refreshed = feed.open(viewer, 10);
        assertThat(refreshed.sessionId()).isNotEqualTo(first.sessionId());
        assertThat(refreshed.items()).extracting(item -> item.post().id()).startsWith(newest, older).doesNotContain(watched);
    }

    @Test
    void notifiesPostOwnerAboutInteractionsFromAnotherAccount() throws Exception {
        UUID owner = account();
        UUID viewer = account();
        UUID postId = insertPost(owner, key(), "PUBLIC", 0);
        String path = "/api/posts/" + postId;
        String detail = "/posts/" + postId;
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        var ownerSession = TestSessions.login(mvc, owner + "@video-feed.test", PASSWORD);
        var viewerSession = TestSessions.login(mvc, viewer + "@video-feed.test", PASSWORD);

        mvc.perform(post(path + "/like").cookie(viewerSession)).andExpect(jsonPath("$.liked").value(true));
        mvc.perform(post(path + "/like").cookie(viewerSession)).andExpect(jsonPath("$.liked").value(false));
        mvc.perform(post(path + "/save").cookie(viewerSession)).andExpect(jsonPath("$.saved").value(true));
        mvc.perform(post(path + "/save").cookie(viewerSession)).andExpect(jsonPath("$.saved").value(false));
        mvc.perform(post(path + "/share").cookie(viewerSession)).andExpect(status().isOk());
        mvc.perform(post(path + "/share").cookie(ownerSession)).andExpect(status().isOk());
        var comment = json.readTree(mvc.perform(post(path + "/comments").cookie(viewerSession)
                        .contentType("application/json").content("{\"text\":\"Chào bạn\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());

        mvc.perform(get("/api/notifications").cookie(ownerSession))
                .andExpect(jsonPath("$.items", hasSize(4)))
                .andExpect(jsonPath("$.items[*].title", containsInAnyOrder(
                        "Lượt thích mới", "Lượt lưu mới", "Lượt chia sẻ mới", "Bình luận mới")))
                .andExpect(jsonPath("$.items[*].url", containsInAnyOrder(
                        detail, detail, detail, detail + "?comment=" + comment.path("id").asText())))
                .andExpect(jsonPath("$.items[0].type").value("COMMUNITY"));
        mvc.perform(get("/api/notifications/unread-count").cookie(ownerSession))
                .andExpect(jsonPath("$.unreadCount").value(4));
        mvc.perform(get("/api/notifications").cookie(viewerSession)).andExpect(jsonPath("$.items").isEmpty());

        jdbc.update("INSERT INTO notification_preferences (user_id, community_enabled) VALUES (?, false)", owner);
        mvc.perform(post(path + "/like").cookie(viewerSession)).andExpect(jsonPath("$.liked").value(true));
        mvc.perform(get("/api/notifications/unread-count").cookie(ownerSession))
                .andExpect(jsonPath("$.unreadCount").value(4));
    }

    @Test
    void snapshotChoosesVisibleRepresentativeAndKeepsOrdinalsAcrossPages() {
        UUID viewer = account();
        UUID owner = account();
        UUID key = key();
        UUID visible = insertPost(owner, key, "PUBLIC", 1);
        UUID hidden = insertPost(owner, key, "PRIVATE", 2);
        var expected = new HashSet<UUID>();
        expected.add(visible);
        for (int x = 0; x < 23; x++) expected.add(insertPost(owner, key(), "PUBLIC", 0));
        var first = feed.open(viewer, 10);
        assertThat(first.items()).hasSize(10);
        assertThat(first.expiresAt()).isAfter(java.time.OffsetDateTime.now().plusMinutes(110));
        assertThatThrownBy(() -> feed.next(owner, first.sessionId(), first.nextCursor(), 10))
                .isInstanceOf(ApiException.class).satisfies(error -> assertThat(((ApiException) error).status().value()).isEqualTo(404));
        assertThatThrownBy(() -> feed.next(viewer, first.sessionId(), "X" + first.nextCursor(), 10))
                .isInstanceOf(ApiException.class).satisfies(error -> assertThat(((ApiException) error).status().value()).isEqualTo(400));

        UUID late = insertPost(owner, key(), "PUBLIC", 5);
        var keys = new HashSet<UUID>();
        var ids = new HashSet<UUID>();
        VideoFeedService.Page page = first;
        while (true) {
            for (var item : page.items()) {
                assertThat(keys.add(item.videoKey())).isTrue();
                assertThat(ids.add(item.post().id())).isTrue();
            }
            if (page.nextCursor() == null) break;
            var next = feed.next(viewer, page.sessionId(), page.nextCursor(), 10);
            assertThat(feed.next(viewer, page.sessionId(), page.nextCursor(), 10)).isEqualTo(next);
            page = next;
        }
        assertThat(ids).containsAll(expected).doesNotContain(hidden, late);
        var active = first.items().stream().filter(item -> expected.contains(item.post().id())).findFirst().orElseThrow();
        jdbc.update("UPDATE posts SET visibility='PRIVATE' WHERE id=?", active.post().id());
        assertThat(feed.item(viewer, first.sessionId(), active.ordinal())).isNull();
        jdbc.update("UPDATE posts SET visibility='PUBLIC' WHERE id=?", active.post().id());
        assertThat(feed.item(viewer, first.sessionId(), active.ordinal())).isNull();
        jdbc.update("UPDATE video_feed_session SET as_of=clock_timestamp()-interval '3 hours',"
                + " expires_at=clock_timestamp()-interval '1 hour' WHERE id=?", first.sessionId());
        assertThatThrownBy(() -> feed.item(viewer, first.sessionId(), 1))
                .isInstanceOf(ApiException.class).satisfies(error -> assertThat(((ApiException) error).status().value()).isEqualTo(410));
        assertThatThrownBy(() -> feed.watch(viewer, first.sessionId(), active.ordinal(),
                new VideoFeedService.Watch(2000L, 5000L)))
                .isInstanceOf(ApiException.class).satisfies(error -> assertThat(((ApiException) error).status().value()).isEqualTo(410));
        jdbc.update("DELETE FROM video_feed_session WHERE id=?", first.sessionId());
        assertThatThrownBy(() -> feed.item(viewer, first.sessionId(), active.ordinal()))
                .isInstanceOf(ApiException.class).satisfies(error -> assertThat(((ApiException) error).status().value()).isEqualTo(404));
    }

    @Test
    void interactionsStayOnTheRepresentativePostAcrossEditsAndRevocation() throws Exception {
        UUID viewer = account();
        UUID owner = account();
        UUID clip = key();
        UUID copy = insertPost(owner, clip, "PUBLIC", 1);
        UUID displayed = insertPost(owner, clip, "PUBLIC", 6);
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        var viewerSession = TestSessions.login(mvc, viewer + "@video-feed.test", PASSWORD);
        var ownerSession = TestSessions.login(mvc, owner + "@video-feed.test", PASSWORD);
        var snapshot = feed.open(viewer, 10);
        long ordinal = ordinal(snapshot, displayed);
        String postPath = "/api/posts/" + displayed;
        String itemPath = "/api/video-feed/sessions/" + snapshot.sessionId() + "/items/" + ordinal;

        mvc.perform(post(postPath + "/like").cookie(viewerSession)).andExpect(jsonPath("$.liked").value(true));
        mvc.perform(post(postPath + "/save").cookie(viewerSession)).andExpect(jsonPath("$.saved").value(true));
        mvc.perform(post(postPath + "/share").cookie(viewerSession)).andExpect(jsonPath("$.shares").value(1));
        var comment = json.readTree(mvc.perform(post(postPath + "/comments").cookie(viewerSession)
                .contentType("application/json").content("{\"text\":\"Feed comment\"}"))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsByteArray());
        String commentId = comment.path("id").asString();
        mvc.perform(post(postPath + "/comments").cookie(ownerSession).contentType("application/json")
                .content("{\"text\":\"Feed reply\",\"threadId\":\"%s\"}".formatted(commentId)))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.threadId").value(commentId));
        mvc.perform(post(postPath + "/comments/" + commentId + "/like").cookie(ownerSession))
                .andExpect(jsonPath("$.liked").value(true));
        mvc.perform(post("/api/posts/" + copy + "/comments/" + commentId + "/like").cookie(ownerSession))
                .andExpect(status().isNotFound());
        mvc.perform(get("/api/posts/" + copy).cookie(viewerSession))
                .andExpect(jsonPath("$.liked").value(false)).andExpect(jsonPath("$.saved").value(false))
                .andExpect(jsonPath("$.shares").value(0)).andExpect(jsonPath("$.comments").value(0));
        mvc.perform(post(postPath + "/like").cookie(viewerSession)).andExpect(jsonPath("$.liked").value(false));
        mvc.perform(post(postPath + "/save").cookie(viewerSession)).andExpect(jsonPath("$.saved").value(false));
        mvc.perform(post("/api/reports").cookie(viewerSession).contentType("application/json")
                .content("{\"targetType\":\"POST\",\"targetId\":\"%s\",\"reason\":\"Spam\"}".formatted(displayed)))
                .andExpect(status().isCreated());

        String caption = "feed-fixture-" + displayed;
        mvc.perform(patch(postPath).cookie(ownerSession).contentType("application/json")
                .content("{\"caption\":\"%s\"}".formatted(caption))).andExpect(status().isOk());
        mvc.perform(get(itemPath).cookie(viewerSession))
                .andExpect(jsonPath("$.ordinal").value(ordinal)).andExpect(jsonPath("$.post.caption").value(caption));
        mvc.perform(get("/api/posts/search").param("q", caption)).andExpect(jsonPath("$[*].id", hasItem(displayed.toString())));
        mvc.perform(get("/api/posts/user/" + owner).cookie(viewerSession))
                .andExpect(jsonPath("$[*].id", hasItem(displayed.toString())));

        mvc.perform(patch(postPath).cookie(ownerSession).contentType("application/json")
                .content("{\"visibility\":\"PRIVATE\"}")).andExpect(status().isOk());
        mvc.perform(put(itemPath + "/watch").cookie(viewerSession).contentType("application/json")
                .content("{\"playedMs\":2000,\"durationMs\":5000}")).andExpect(status().isNotFound());
        mvc.perform(get(postPath).cookie(viewerSession)).andExpect(status().isNotFound());
        mvc.perform(get("/api/posts/search").param("q", caption)).andExpect(jsonPath("$").isEmpty());
        mvc.perform(get("/api/posts/user/" + owner).cookie(viewerSession))
                .andExpect(jsonPath("$[*].id", not(hasItem(displayed.toString()))));
        mvc.perform(patch(postPath).cookie(ownerSession).contentType("application/json")
                .content("{\"visibility\":\"PUBLIC\"}")).andExpect(status().isOk());
        mvc.perform(get(itemPath).cookie(viewerSession)).andExpect(status().isNotFound());
        mvc.perform(delete(postPath).cookie(ownerSession)).andExpect(status().isNoContent());
        mvc.perform(get("/api/posts/" + copy).cookie(viewerSession)).andExpect(status().isOk());
    }

    @Test
    void receiptAndHistoryAreIdempotentAcrossDevices() throws Exception {
        UUID viewer = account();
        UUID owner = account();
        UUID key = key();
        UUID post = insertPost(owner, key, "PUBLIC", 6);
        var a = feed.open(viewer, 20);
        var b = feed.open(viewer, 20);
        UUID emptyViewer = account();
        jdbc.update("""
                INSERT INTO user_blocks (blocker_id, blocked_id)
                SELECT DISTINCT ?, user_id FROM posts
                """, emptyViewer);
        assertThat(feed.open(emptyViewer, 10).status()).isEqualTo("EMPTY");
        long ordinalA = ordinal(a, post);
        long ordinalB = ordinal(b, post);
        assertThatThrownBy(() -> feed.watch(viewer, a.sessionId(), ordinalA, new VideoFeedService.Watch(799L, 1000L)))
                .isInstanceOf(ApiException.class).satisfies(error -> assertThat(((ApiException) error).status().value()).isEqualTo(422));
        var sample = new VideoFeedService.Watch(800L, 1000L);
        try (var workers = Executors.newFixedThreadPool(3)) {
            var first = workers.submit(() -> feed.watch(viewer, a.sessionId(), ordinalA, sample));
            var retry = workers.submit(() -> feed.watch(viewer, a.sessionId(), ordinalA, sample));
            var other = workers.submit(() -> feed.watch(viewer, b.sessionId(), ordinalB, sample));
            assertThat(first.get()).isEqualTo(retry.get());
            assertThat(first.get().counted()).isNotEqualTo(other.get().counted());
        }
        assertThat(jdbc.queryForObject("SELECT views FROM posts WHERE id=?", Integer.class, post)).isEqualTo(1);
        assertThat(ordinal(feed.open(owner, 20), post)).isPositive();
        assertThat(feed.open(viewer, 20).items()).noneMatch(item -> item.videoKey().equals(key));
        jdbc.update("""
                UPDATE video_watch_history SET first_watched_at=now()-interval '50 hours',
                    last_watched_at=now()-interval '49 hours', last_counted_at=now()-interval '49 hours'
                WHERE user_id=? AND video_key=?
                """, viewer, key);
        var afterCooldown = feed.open(viewer, 20);
        var replay = afterCooldown;
        while (replay.nextCursor() != null) replay = feed.next(viewer, replay.sessionId(), replay.nextCursor(), 20);
        assertThat(replay.status()).isEqualTo("NEW_EXHAUSTED");
        var replayPage = feed.next(viewer, replay.sessionId(), replay.replayCursor(), 20);
        assertThat(feed.watch(viewer, replay.sessionId(), ordinal(replayPage, post), sample).counted()).isTrue();
        jdbc.update("DELETE FROM video_feed_session WHERE id=?", a.sessionId());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM video_watch_history WHERE user_id=?", Integer.class, viewer)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM video_view_receipt WHERE session_id=?", Integer.class, a.sessionId())).isZero();
        jdbc.update("DELETE FROM users WHERE id=?", viewer);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM video_watch_history WHERE user_id=?", Integer.class, viewer)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM video_feed_session WHERE user_id=?", Integer.class, viewer)).isZero();
    }

    @Test
    void backfillKeepsUrlFallbackStableAndPreservesMeaningfulQueryParameters() {
        UUID owner = account();
        String host = owner + ".example.test";
        UUID original = insertLegacyPost(owner, "https://" + host + "/clip.mp4?v=1");
        UUID alias = insertLegacyPost(owner, "HTTPS://" + host.toUpperCase(java.util.Locale.ROOT) + ":443/clip.mp4?v=1");
        UUID different = insertLegacyPost(owner, "https://" + host + "/clip.mp4?v=2");
        UUID missing = insertLegacyPost(owner, "/uploads/" + UUID.randomUUID() + ".mp4");
        identity.run(null);
        var originalKey = jdbc.queryForObject("SELECT video_key FROM posts WHERE id=?", UUID.class, original);
        assertThat(jdbc.queryForObject("SELECT video_key FROM posts WHERE id=?", UUID.class, alias)).isEqualTo(originalKey);
        assertThat(jdbc.queryForObject("SELECT video_key FROM posts WHERE id=?", UUID.class, different)).isNotEqualTo(originalKey);
        UUID fallback = jdbc.queryForObject("SELECT video_key FROM posts WHERE id=?", UUID.class, missing);
        assertThat(jdbc.queryForObject("SELECT hash_status FROM video_source WHERE video_key=?", String.class, fallback))
                .isEqualTo("url_only");
        identity.run(null);
        assertThat(jdbc.queryForObject("SELECT video_key FROM posts WHERE id=?", UUID.class, missing)).isEqualTo(fallback);
    }

    @Test
    void ranksTheLatestAllowedCopyForFriendsAndBlocks() {
        UUID viewer = account();
        UUID owner = account();
        UUID clip = key();
        UUID publicPost = insertPost(owner, clip, "PUBLIC", 1);
        UUID friendsPost = insertPost(owner, clip, "FRIENDS_ONLY", 2);
        insertPost(owner, clip, "PRIVATE", 3);
        assertThat(feed.open(viewer, 10).items().stream().filter(item -> clip.equals(item.videoKey()))
                .map(item -> item.post().id())).containsExactly(publicPost);
        jdbc.update("INSERT INTO friendships (user_low_id,user_high_id) VALUES (LEAST(?::uuid,?::uuid),GREATEST(?::uuid,?::uuid))",
                viewer, owner, viewer, owner);
        var snapshot = feed.open(viewer, 10);
        assertThat(ordinal(snapshot, friendsPost)).isPositive();
        jdbc.update("INSERT INTO user_blocks (blocker_id,blocked_id) VALUES (?,?)", owner, viewer);
        assertThat(feed.item(viewer, snapshot.sessionId(), ordinal(snapshot, friendsPost))).isNull();
        assertThat(feed.open(viewer, 10).items()).noneMatch(item -> clip.equals(item.videoKey()));
    }

    @Test
    void failedAggregateWriteRollsBackHistoryAndReceipt() {
        UUID viewer = account();
        UUID owner = account();
        UUID video = key();
        UUID post = insertPost(owner, video, "PUBLIC", 8);
        jdbc.update("UPDATE posts SET views=? WHERE id=?", Integer.MAX_VALUE, post);
        var snapshot = feed.open(viewer, 10);
        var sample = new VideoFeedService.Watch(2000L, 8000L);
        assertThatThrownBy(() -> feed.watch(viewer, snapshot.sessionId(), ordinal(snapshot, post), sample))
                .isInstanceOf(org.springframework.dao.DataAccessException.class);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM video_watch_history WHERE user_id=?", Integer.class, viewer)).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM video_view_receipt WHERE session_id=?", Integer.class, snapshot.sessionId())).isZero();
        jdbc.update("UPDATE posts SET views=0 WHERE id=?", post);
        assertThat(feed.watch(viewer, snapshot.sessionId(), ordinal(snapshot, post), sample).viewsAtWrite()).isEqualTo(1);
    }

    @Test
    void protectsUploadedBytesAndDeduplicatesExactCopies() throws Exception {
        UUID viewer = account();
        UUID owner = account();
        var mvc = MockMvcBuilders.webAppContextSetup(context).build();
        var ownerSession = TestSessions.login(mvc, owner + "@video-feed.test", PASSWORD);
        var viewerSession = TestSessions.login(mvc, viewer + "@video-feed.test", PASSWORD);
        mvc.perform(post("/api/video-feed/sessions")).andExpect(status().isUnauthorized());
        java.util.concurrent.Callable<String> upload = () -> {
            var result = mvc.perform(post("/api/posts/upload").cookie(ownerSession).header("X-File-Name", "demo.mp4")
                            .contentType("application/octet-stream").content(new byte[] { 10, 20, 30, 40 }))
                    .andExpect(status().isCreated()).andReturn().getResponse();
            return json.readTree(result.getContentAsString()).path("videoUrl").asString();
        };
        String firstUrl;
        String secondUrl;
        try (var workers = Executors.newFixedThreadPool(2)) {
            var first = workers.submit(upload);
            var second = workers.submit(upload);
            firstUrl = first.get();
            secondUrl = second.get();
        }
        try {
            String body = "{\"caption\":\"media fixture\",\"visibility\":\"PRIVATE\",\"videoUrl\":\"%s\"}";
            mvc.perform(post("/api/posts").cookie(viewerSession).contentType("application/json").content(body.formatted(firstUrl)))
                    .andExpect(status().isBadRequest());
            var a = json.readTree(mvc.perform(post("/api/posts").cookie(ownerSession).contentType("application/json")
                    .content(body.formatted(firstUrl))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
            var b = json.readTree(mvc.perform(post("/api/posts").cookie(ownerSession).contentType("application/json")
                    .content(body.formatted(secondUrl))).andExpect(status().isCreated()).andReturn().getResponse().getContentAsString());
            UUID firstPost = UUID.fromString(a.path("id").asString());
            UUID secondPost = UUID.fromString(b.path("id").asString());
            assertThat(jdbc.queryForObject("SELECT count(DISTINCT video_key) FROM posts WHERE id IN (?,?)",
                    Integer.class, firstPost, secondPost)).isEqualTo(1);
            String source = a.path("videoSrc").asString();
            assertThat(source).isEqualTo("/api/posts/" + firstPost + "/video");
            mvc.perform(get(source).cookie(ownerSession).header("Range", "bytes=1-2"))
                    .andExpect(status().isPartialContent()).andExpect(header().string("Content-Range", "bytes 1-2/4"))
                    .andExpect(content().bytes(new byte[] { 20, 30 }));
            mvc.perform(get(source).cookie(viewerSession)).andExpect(status().isNotFound());
            mvc.perform(get(firstUrl)).andExpect(status().isNotFound());
            jdbc.update("UPDATE posts SET visibility='PUBLIC' WHERE id=?", firstPost);
            mvc.perform(get(source)).andExpect(status().isOk());
            jdbc.update("INSERT INTO user_blocks (blocker_id, blocked_id) VALUES (?,?)", owner, viewer);
            mvc.perform(get(source).cookie(viewerSession).header("Range","bytes=1-2")).andExpect(status().isNotFound());
            jdbc.update("""
                    INSERT INTO content_moderations (target_type,target_id,status,decided_by,decided_at)
                    VALUES ('POST',?,'REMOVE',?,clock_timestamp())
                    """, firstPost, UUID.fromString("00000000-0000-4000-8000-000000000103"));
            mvc.perform(get(source).cookie(ownerSession).header("Range", "bytes=1-2"))
                    .andExpect(status().isNotFound()).andExpect(header().string("Cache-Control", "private, no-store"));
            var admin = TestSessions.demoLogin(mvc, "admin@pawtner.demo");
            mvc.perform(get(source).cookie(admin).header("Range", "bytes=1-2")).andExpect(status().isPartialContent());
            jdbc.update("DELETE FROM content_moderations WHERE target_id=?", firstPost);
            jdbc.update("UPDATE posts SET video_key=NULL WHERE id=?", firstPost);
            identity.run(null);
            identity.run(null);
            assertThat(jdbc.queryForObject("SELECT count(DISTINCT video_key) FROM posts WHERE id IN (?,?)",
                    Integer.class, firstPost, secondPost)).isEqualTo(1);
        } finally {
            if (VideoIdentity.uploadPath(firstUrl) != null) Files.deleteIfExists(VideoIdentity.uploadPath(firstUrl));
            if (VideoIdentity.uploadPath(secondUrl) != null) Files.deleteIfExists(VideoIdentity.uploadPath(secondUrl));
        }
    }

    private static long ordinal(VideoFeedService.Page page, UUID post) {
        return page.items().stream().filter(item -> item.post().id().equals(post)).findFirst().orElseThrow().ordinal();
    }

    private UUID account() {
        UUID id = UUID.randomUUID();
        jdbc.update("INSERT INTO users (id, email, username, full_name, role, password_hash) VALUES (?,?,?,?,?,?)",
                id, id + "@video-feed.test", "vf" + id.toString().replace("-", "").substring(0, 16),
                "Feed QA", "USER", new BCryptPasswordEncoder().encode(PASSWORD));
        accounts.add(id);
        return id;
    }

    private UUID key() {
        return jdbc.queryForObject("INSERT INTO video_identity DEFAULT VALUES RETURNING id", UUID.class);
    }

    private UUID insertPost(UUID owner, UUID key, String visibility, int minutes) {
        return jdbc.queryForObject("""
                INSERT INTO posts (user_id, video_key, media_url, video_url, visibility, created_at)
                VALUES (?,?,'poster','https://example.test/video.mp4',?,clock_timestamp() + ? * interval '1 minute')
                RETURNING id
                """, UUID.class, owner, key, visibility, minutes);
    }

    private UUID insertLegacyPost(UUID owner, String videoUrl) {
        return jdbc.queryForObject("""
                INSERT INTO posts (user_id, media_url, video_url, visibility)
                VALUES (?, 'poster', ?, 'PUBLIC') RETURNING id
                """, UUID.class, owner, videoUrl);
    }
}
