package pawtner;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.Executors;
import pawtner.features.chat.api.ChatApiHandler;
import pawtner.features.chat.store.ChatStore;
import pawtner.features.feed.api.PostApiHandler;
import pawtner.features.feed.store.FeedStore;
import pawtner.shared.http.HttpSupport;

public class PawtnerApplication {
    public static void main(String[] args) throws IOException {
        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 8080), 0);
        server.setExecutor(Executors.newCachedThreadPool());
        FeedStore feedStore = new FeedStore();
        ChatStore chatStore = new ChatStore();
        server.createContext("/api/health", PawtnerApplication::handleHealth);
        server.createContext("/api/posts", new PostApiHandler(feedStore));
        server.createContext("/api/chat", new ChatApiHandler(chatStore));
        server.createContext("/uploads", PawtnerApplication::handleUploads);
        server.start();
        System.out.println("Pawtner API is running at http://127.0.0.1:8080");
    }

    private static Path resolveUploadBaseDir() {
        Path direct = Paths.get("uploads").toAbsolutePath().normalize();
        if (Files.isDirectory(direct)) return direct;
        Path nested = Paths.get("backend", "uploads").toAbsolutePath().normalize();
        if (Files.isDirectory(nested)) return nested;
        return direct;
    }

    private static void handleUploads(HttpExchange exchange) throws IOException {
        try (exchange) {
            HttpSupport.applyCors(exchange.getResponseHeaders());
            exchange.getResponseHeaders().set("Cross-Origin-Resource-Policy", "cross-origin");
            exchange.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            String method = exchange.getRequestMethod();
            if ("OPTIONS".equalsIgnoreCase(method)) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }
            if (!"GET".equalsIgnoreCase(method) && !"HEAD".equalsIgnoreCase(method)) {
                exchange.sendResponseHeaders(405, -1);
                return;
            }

            String rawPath = exchange.getRequestURI().getRawPath();
            String reqPath = rawPath != null ? URLDecoder.decode(rawPath, StandardCharsets.UTF_8) : "";
            if (!reqPath.startsWith("/uploads/")) {
                exchange.sendResponseHeaders(404, -1);
                return;
            }

            Path baseDir = resolveUploadBaseDir();
            String relative = reqPath.substring("/uploads/".length());
            Path filePath = baseDir.resolve(relative).normalize();
            if (!filePath.startsWith(baseDir) || !Files.isRegularFile(filePath)) {
                System.err.println("[404 Upload] Không tìm thấy file: " + filePath);
                exchange.sendResponseHeaders(404, -1);
                return;
            }

            String lower = filePath.getFileName().toString().toLowerCase();
            String contentType = lower.endsWith(".webm")
                    ? "video/webm"
                    : lower.endsWith(".ogg") || lower.endsWith(".ogv")
                            ? "video/ogg"
                            : "video/mp4";

            long totalLen = Files.size(filePath);
            exchange.getResponseHeaders().set("Content-Type", contentType);
            exchange.getResponseHeaders().set("Accept-Ranges", "bytes");

            long start = 0;
            long end = totalLen - 1;
            boolean isRange = false;

            String rangeHeader = HttpSupport.firstHeader(exchange.getRequestHeaders(), "Range");
            if (rangeHeader != null && rangeHeader.startsWith("bytes=") && totalLen > 0) {
                isRange = true;
                String spec = rangeHeader.substring("bytes=".length()).trim();
                String[] parts = spec.split("-", 2);
                if (parts[0].isEmpty() && parts.length > 1 && !parts[1].isEmpty()) {
                    long suffixLen = Long.parseLong(parts[1]);
                    start = Math.max(0, totalLen - suffixLen);
                    end = totalLen - 1;
                } else {
                    start = parts[0].isEmpty() ? 0 : Long.parseLong(parts[0]);
                    end = (parts.length > 1 && !parts[1].isEmpty())
                            ? Math.min(Long.parseLong(parts[1]), totalLen - 1)
                            : totalLen - 1;
                }
                if (start > end || start >= totalLen) {
                    exchange.getResponseHeaders().set("Content-Range", "bytes */" + totalLen);
                    exchange.sendResponseHeaders(416, -1);
                    return;
                }
                exchange.getResponseHeaders().set("Content-Range", "bytes " + start + "-" + end + "/" + totalLen);
            }

            long sliceLen = totalLen == 0 ? 0 : (end - start + 1);
            if ("HEAD".equalsIgnoreCase(method)) {
                exchange.sendResponseHeaders(isRange ? 206 : 200, -1);
                return;
            }

            exchange.sendResponseHeaders(isRange ? 206 : 200, sliceLen);
            try (var in = Files.newInputStream(filePath);
                 OutputStream os = exchange.getResponseBody()) {
                long skipped = 0;
                while (skipped < start) {
                    long s = in.skip(start - skipped);
                    if (s <= 0) break;
                    skipped += s;
                }
                byte[] buf = new byte[8192];
                long remaining = sliceLen;
                while (remaining > 0) {
                    int toRead = (int) Math.min(buf.length, remaining);
                    int read = in.read(buf, 0, toRead);
                    if (read == -1) break;
                    os.write(buf, 0, read);
                    remaining -= read;
                }
                os.flush();
            }
        } catch (IOException ex) {
            // Trình duyệt đóng kết nối sớm khi tua/chuyển video
        } catch (Exception ex) {
            ex.printStackTrace(System.err);
        }
    }

    private static void handleHealth(HttpExchange exchange) throws IOException {
        try (exchange) {
            HttpSupport.applyCors(exchange.getResponseHeaders());
            if ("OPTIONS".equalsIgnoreCase(exchange.getRequestMethod())) {
                exchange.sendResponseHeaders(204, -1);
                return;
            }
            if (!"/api/health".equals(exchange.getRequestURI().getPath())) {
                exchange.sendResponseHeaders(404, -1);
                return;
            }
            if (!"GET".equals(exchange.getRequestMethod())) {
                exchange.getResponseHeaders().set("Allow", "GET, OPTIONS");
                exchange.sendResponseHeaders(405, -1);
                return;
            }

            byte[] body = "{\"status\":\"ok\"}".getBytes(StandardCharsets.UTF_8);
            exchange.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
            exchange.sendResponseHeaders(200, body.length);
            exchange.getResponseBody().write(body);
        }
    }
}
