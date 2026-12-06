package pawtner.features.feed.api;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import pawtner.features.feed.model.CommentItem;
import pawtner.features.feed.model.PostItem;
import pawtner.features.feed.store.FeedStore;
import pawtner.shared.http.HttpSupport;

public class PostApiHandler implements HttpHandler {
    private final FeedStore store;

    public PostApiHandler(FeedStore store) {
        this.store = store;
    }

    @Override
    public void handle(HttpExchange exchange) throws IOException {
        try (exchange) {
            HttpSupport.applyCors(exchange.getResponseHeaders());
            String method = exchange.getRequestMethod();
            if ("OPTIONS".equalsIgnoreCase(method)) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }

            String rawPath = exchange.getRequestURI().getPath();
            String path = rawPath.endsWith("/") && rawPath.length() > 1
                    ? rawPath.substring(0, rawPath.length() - 1)
                    : rawPath;
            Map<String, String> query = HttpSupport.parseQuery(exchange.getRequestURI().getRawQuery());
            String requesterEmail = HttpSupport.firstHeader(exchange.getRequestHeaders(), "X-User-Email");
            boolean isAdmin = "true".equalsIgnoreCase(HttpSupport.firstHeader(exchange.getRequestHeaders(), "X-User-Role-Admin"));

            if ("/api/posts".equals(path)) {
                if ("GET".equalsIgnoreCase(method)) {
                    int page = HttpSupport.parseInt(query.get("page"), 1);
                    int size = HttpSupport.parseInt(query.get("size"), 10);
                    FeedStore.FeedPage feedPage = store.getFeed(page, size, requesterEmail, isAdmin);
                    StringBuilder arr = new StringBuilder("[");
                    for (int i = 0; i < feedPage.items().size(); i++) {
                        if (i > 0) arr.append(",");
                        PostItem p = feedPage.items().get(i);
                        arr.append(p.toJson(store.isLikedBy(p.id, requesterEmail), store.isSavedBy(p.id, requesterEmail)));
                    }
                    arr.append("]");
                    String json = "{"
                            + "\"items\":" + arr + ","
                            + "\"page\":" + feedPage.page() + ","
                            + "\"size\":" + feedPage.size() + ","
                            + "\"totalItems\":" + feedPage.totalItems() + ","
                            + "\"totalPages\":" + feedPage.totalPages()
                            + "}";
                    HttpSupport.sendJson(exchange, 200, json);
                    return;
                }
                if ("POST".equalsIgnoreCase(method)) {
                    Map<String, Object> body = HttpSupport.parseJsonObject(HttpSupport.readBodyString(exchange.getRequestBody()));
                    PostItem created = store.createPost(body, requesterEmail);
                    HttpSupport.sendJson(exchange, 201, created.toJson(
                            store.isLikedBy(created.id, requesterEmail),
                            store.isSavedBy(created.id, requesterEmail)
                    ));
                    return;
                }
                HttpSupport.sendMethodNotAllowed(exchange, "GET, POST, OPTIONS");
                return;
            }

            if ("/api/posts/upload".equals(path)) {
                if (!"POST".equalsIgnoreCase(method)) {
                    HttpSupport.sendMethodNotAllowed(exchange, "POST, OPTIONS");
                    return;
                }
                String fileName = HttpSupport.firstHeader(exchange.getRequestHeaders(), "X-File-Name");
                byte[] fileBytes = exchange.getRequestBody().readAllBytes();
                String videoUrl = store.saveUploadedVideo(fileName, fileBytes);
                String json = "{\"videoUrl\":" + HttpSupport.jsonStr(videoUrl) + ",\"size\":" + fileBytes.length + "}";
                HttpSupport.sendJson(exchange, 201, json);
                return;
            }

            if (path.startsWith("/api/posts/")) {
                String rest = path.substring("/api/posts/".length());
                String[] parts = rest.split("/");
                if (parts.length == 1 && !parts[0].isBlank()) {
                    String postId = parts[0];
                    if ("GET".equalsIgnoreCase(method)) {
                        PostItem post = store.getPostOrThrow(postId, requesterEmail, isAdmin);
                        HttpSupport.sendJson(exchange, 200, post.toJson(
                                store.isLikedBy(post.id, requesterEmail),
                                store.isSavedBy(post.id, requesterEmail)
                        ));
                        return;
                    }
                    if ("PUT".equalsIgnoreCase(method) || "PATCH".equalsIgnoreCase(method)) {
                        handleUpdatePost(exchange, postId, requesterEmail, isAdmin);
                        return;
                    }
                    if ("DELETE".equalsIgnoreCase(method)) {
                        handleDeletePost(exchange, postId, requesterEmail, isAdmin);
                        return;
                    }
                    HttpSupport.sendMethodNotAllowed(exchange, "GET, PUT, PATCH, DELETE, OPTIONS");
                    return;
                }

                if (parts.length == 2 && !parts[0].isBlank()) {
                    String postId = parts[0];
                    String action = parts[1];

                    if ("update".equals(action)) {
                        if (!"POST".equalsIgnoreCase(method) && !"PUT".equalsIgnoreCase(method) && !"PATCH".equalsIgnoreCase(method)) {
                            HttpSupport.sendMethodNotAllowed(exchange, "POST, PUT, PATCH, OPTIONS");
                            return;
                        }
                        handleUpdatePost(exchange, postId, requesterEmail, isAdmin);
                        return;
                    }
                    if ("delete".equals(action)) {
                        if (!"POST".equalsIgnoreCase(method) && !"DELETE".equalsIgnoreCase(method)) {
                            HttpSupport.sendMethodNotAllowed(exchange, "POST, DELETE, OPTIONS");
                            return;
                        }
                        handleDeletePost(exchange, postId, requesterEmail, isAdmin);
                        return;
                    }
                    if ("like".equals(action)) {
                        if (!"POST".equalsIgnoreCase(method)) {
                            HttpSupport.sendMethodNotAllowed(exchange, "POST, OPTIONS");
                            return;
                        }
                        HttpSupport.sendJson(exchange, 200, HttpSupport.toJsonMap(store.toggleLike(postId, requesterEmail, isAdmin)));
                        return;
                    }
                    if ("save".equals(action)) {
                        if (!"POST".equalsIgnoreCase(method)) {
                            HttpSupport.sendMethodNotAllowed(exchange, "POST, OPTIONS");
                            return;
                        }
                        HttpSupport.sendJson(exchange, 200, HttpSupport.toJsonMap(store.toggleSave(postId, requesterEmail, isAdmin)));
                        return;
                    }
                    if ("share".equals(action)) {
                        if (!"POST".equalsIgnoreCase(method)) {
                            HttpSupport.sendMethodNotAllowed(exchange, "POST, OPTIONS");
                            return;
                        }
                        HttpSupport.sendJson(exchange, 200, HttpSupport.toJsonMap(store.sharePost(postId, requesterEmail, isAdmin)));
                        return;
                    }
                    if ("comments".equals(action)) {
                        if ("GET".equalsIgnoreCase(method)) {
                            List<CommentItem> list = store.getComments(postId, requesterEmail, isAdmin);
                            StringBuilder sb = new StringBuilder("[");
                            for (int i = 0; i < list.size(); i++) {
                                if (i > 0) sb.append(",");
                                sb.append(list.get(i).toJson());
                            }
                            sb.append("]");
                            HttpSupport.sendJson(exchange, 200, sb.toString());
                            return;
                        }
                        if ("POST".equalsIgnoreCase(method)) {
                            Map<String, Object> body = HttpSupport.parseJsonObject(HttpSupport.readBodyString(exchange.getRequestBody()));
                            CommentItem created = store.addComment(postId, body, requesterEmail, isAdmin);
                            HttpSupport.sendJson(exchange, 201, created.toJson());
                            return;
                        }
                        HttpSupport.sendMethodNotAllowed(exchange, "GET, POST, OPTIONS");
                        return;
                    }
                }
            }

            HttpSupport.sendJson(exchange, 404, "{\"error\":\"Endpoint không tồn tại.\"}");
        } catch (FeedStore.ServiceException ex) {
            HttpSupport.sendJson(exchange, ex.statusCode, "{\"error\":" + HttpSupport.jsonStr(ex.getMessage()) + "}");
        } catch (Exception ex) {
            ex.printStackTrace(System.err);
            String detail = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
            HttpSupport.sendJson(exchange, 400, "{\"error\":" + HttpSupport.jsonStr("Dữ liệu yêu cầu không hợp lệ: " + detail) + "}");
        }
    }

    private void handleUpdatePost(HttpExchange exchange, String postId, String requesterEmail, boolean isAdmin) throws IOException {
        Map<String, Object> body = HttpSupport.parseJsonObject(HttpSupport.readBodyString(exchange.getRequestBody()));
        PostItem updated = store.updatePost(postId, body, requesterEmail, isAdmin);
        HttpSupport.sendJson(exchange, 200, updated.toJson(
                store.isLikedBy(updated.id, requesterEmail),
                store.isSavedBy(updated.id, requesterEmail)
        ));
    }

    private void handleDeletePost(HttpExchange exchange, String postId, String requesterEmail, boolean isAdmin) throws IOException {
        store.deletePost(postId, requesterEmail, isAdmin);
        HttpSupport.sendJson(exchange, 200, "{\"deleted\":true,\"id\":" + HttpSupport.jsonStr(postId) + "}");
    }
}