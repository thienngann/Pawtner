package pawtner.features.chat.api;

import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import pawtner.features.chat.model.ChatMessageItem;
import pawtner.features.chat.store.ChatStore;

@RestController
@RequestMapping("/api/chat")
public class ChatController {
    private final ChatStore store = new ChatStore();

    @ExceptionHandler(ChatStore.ServiceException.class)
    public ResponseEntity<Map<String, String>> handleServiceError(ChatStore.ServiceException ex) {
        return ResponseEntity.status(ex.statusCode).body(Map.of("error", ex.getMessage()));
    }

    @GetMapping("/messages")
    public List<ChatMessageItem> getMessages(@RequestParam String conversationId) {
        return store.getMessages(conversationId);
    }

    @PostMapping("/messages")
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageItem sendMessage(
            @RequestParam(required = false) String conversationId,
            @RequestHeader(value = "X-User-Email", required = false) String requesterEmail,
            @RequestBody Map<String, Object> body) {
        String targetConvId = conversationId != null && !conversationId.isBlank()
                ? conversationId
                : String.valueOf(body.getOrDefault("conversationId", ""));
        String text = String.valueOf(body.getOrDefault("text", ""));
        String senderName = body.get("senderName") instanceof String s ? s : null;
        return store.sendMessage(targetConvId, requesterEmail, senderName, text);
    }

    @PostMapping("/messages/recall")
    public Map<String, Object> recallMessage(
            @RequestHeader(value = "X-User-Email", required = false) String requesterEmail,
            @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        String messageId = String.valueOf(body.getOrDefault("messageId", ""));
        return store.recallMessage(convId, messageId, requesterEmail);
    }

    @PostMapping("/read")
    public Map<String, Object> markRead(
            @RequestHeader(value = "X-User-Email", required = false) String requesterEmail,
            @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        return store.markRead(convId, requesterEmail);
    }

    @PostMapping("/settings")
    public Map<String, Object> updateSettings(
            @RequestHeader(value = "X-User-Email", required = false) String requesterEmail,
            @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        String nickname = body.get("nickname") instanceof String s ? s : null;
        Boolean muted = body.get("muted") instanceof Boolean b ? b : null;
        return store.updateSettings(convId, requesterEmail, nickname, muted);
    }

    @PostMapping("/report")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> report(
            @RequestHeader(value = "X-User-Email", required = false) String requesterEmail,
            @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        String targetName = String.valueOf(body.getOrDefault("targetName", ""));
        String reason = String.valueOf(body.getOrDefault("reason", ""));
        String note = body.get("note") instanceof String s ? s : "";
        return store.reportConversation(convId, targetName, reason, note, requesterEmail);
    }
}
