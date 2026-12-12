package pawtner.features.chat.api;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpHandler;
import java.io.IOException;
import java.util.List;
import java.util.Map;
import pawtner.features.chat.model.ChatMessageItem;
import pawtner.features.chat.store.ChatStore;
import pawtner.shared.http.HttpSupport;

public class ChatApiHandler implements HttpHandler {
    private final ChatStore store;

    public ChatApiHandler(ChatStore store) {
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
            String requesterEmail = HttpSupport.firstHeader(exchange.getRequestHeaders(), "X-User-Email");

            if ("/api/chat/messages".equals(path)) {
                Map<String, String> query = HttpSupport.parseQuery(exchange.getRequestURI().getRawQuery());
                String convId = query.get("conversationId");
                if ("GET".equalsIgnoreCase(method)) {
                    List<ChatMessageItem> list = store.getMessages(convId);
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
                    String targetConvId = convId != null && !convId.isBlank()
                            ? convId
                            : String.valueOf(body.getOrDefault("conversationId", ""));
                    String text = String.valueOf(body.getOrDefault("text", ""));
                    String senderName = body.get("senderName") instanceof String s ? s : null;
                    ChatMessageItem created = store.sendMessage(targetConvId, requesterEmail, senderName, text);
                    HttpSupport.sendJson(exchange, 201, created.toJson());
                    return;
                }
                HttpSupport.sendMethodNotAllowed(exchange, "GET, POST, OPTIONS");
                return;
            }

            if ("/api/chat/messages/recall".equals(path)) {
                if (!"POST".equalsIgnoreCase(method)) {
                    HttpSupport.sendMethodNotAllowed(exchange, "POST, OPTIONS");
                    return;
                }
                Map<String, Object> body = HttpSupport.parseJsonObject(HttpSupport.readBodyString(exchange.getRequestBody()));
                String convId = String.valueOf(body.getOrDefault("conversationId", ""));
                String messageId = String.valueOf(body.getOrDefault("messageId", ""));
                HttpSupport.sendJson(exchange, 200, HttpSupport.toJsonMap(store.recallMessage(convId, messageId, requesterEmail)));
                return;
            }

            if ("/api/chat/read".equals(path)) {
                if (!"POST".equalsIgnoreCase(method)) {
                    HttpSupport.sendMethodNotAllowed(exchange, "POST, OPTIONS");
                    return;
                }
                Map<String, Object> body = HttpSupport.parseJsonObject(HttpSupport.readBodyString(exchange.getRequestBody()));
                String convId = String.valueOf(body.getOrDefault("conversationId", ""));
                HttpSupport.sendJson(exchange, 200, HttpSupport.toJsonMap(store.markRead(convId, requesterEmail)));
                return;
            }

            if ("/api/chat/settings".equals(path)) {
                if (!"POST".equalsIgnoreCase(method)) {
                    HttpSupport.sendMethodNotAllowed(exchange, "POST, OPTIONS");
                    return;
                }
                Map<String, Object> body = HttpSupport.parseJsonObject(HttpSupport.readBodyString(exchange.getRequestBody()));
                String convId = String.valueOf(body.getOrDefault("conversationId", ""));
                String nickname = body.get("nickname") instanceof String s ? s : null;
                Boolean muted = body.get("muted") instanceof Boolean b ? b : null;
                HttpSupport.sendJson(exchange, 200, HttpSupport.toJsonMap(store.updateSettings(convId, requesterEmail, nickname, muted)));
                return;
            }

            if ("/api/chat/report".equals(path)) {
                if (!"POST".equalsIgnoreCase(method)) {
                    HttpSupport.sendMethodNotAllowed(exchange, "POST, OPTIONS");
                    return;
                }
                Map<String, Object> body = HttpSupport.parseJsonObject(HttpSupport.readBodyString(exchange.getRequestBody()));
                String convId = String.valueOf(body.getOrDefault("conversationId", ""));
                String targetName = String.valueOf(body.getOrDefault("targetName", ""));
                String reason = String.valueOf(body.getOrDefault("reason", ""));
                String note = body.get("note") instanceof String s ? s : "";
                HttpSupport.sendJson(exchange, 201, HttpSupport.toJsonMap(store.reportConversation(convId, targetName, reason, note, requesterEmail)));
                return;
            }

            HttpSupport.sendJson(exchange, 404, "{\"error\":\"Endpoint chat không tồn tại.\"}");
        } catch (ChatStore.ServiceException ex) {
            HttpSupport.sendJson(exchange, ex.statusCode, "{\"error\":" + HttpSupport.jsonStr(ex.getMessage()) + "}");
        } catch (Exception ex) {
            ex.printStackTrace(System.err);
            HttpSupport.sendJson(exchange, 400, "{\"error\":" + HttpSupport.jsonStr("Yêu cầu chat không hợp lệ.") + "}");
        }
    }
}
