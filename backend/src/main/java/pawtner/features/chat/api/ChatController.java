package pawtner.features.chat.api;

import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import pawtner.common.ApiException;
import pawtner.features.chat.model.ChatMessageItem;
import pawtner.features.chat.service.ChatService;
import pawtner.notification.CurrentUserResolver;

@RestController
@RequestMapping("/api/chat")
public class ChatController {
    private final ChatService chat;
    private final ObjectProvider<CurrentUserResolver> resolvers;

    public ChatController(ChatService chat, ObjectProvider<CurrentUserResolver> resolvers) {
        this.chat = chat;
        this.resolvers = resolvers;
    }

    @GetMapping("/conversations")
    public List<ChatService.ConversationSummary> listConversations(
            HttpServletRequest request,
            @RequestParam(defaultValue = "ALL") String scope,
            @RequestParam(required = false) UUID shopId) {
        return chat.listConversations(requireUser(request), scope, shopId);
    }

    @GetMapping("/messages")
    public List<ChatMessageItem> getMessages(HttpServletRequest request, @RequestParam String conversationId) {
        return chat.getMessages(requireUser(request), conversationId);
    }

    @PostMapping(path = "/messages", consumes = MediaType.APPLICATION_JSON_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageItem sendMessage(
            HttpServletRequest request,
            @RequestParam(required = false) String conversationId,
            @RequestBody Map<String, Object> body) {
        String targetConvId = conversationId != null && !conversationId.isBlank()
                ? conversationId
                : String.valueOf(body.getOrDefault("conversationId", ""));
        String text = String.valueOf(body.getOrDefault("text", ""));
        return chat.sendMessage(requireUser(request), targetConvId, text);
    }

    @PostMapping(path = "/messages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public ChatMessageItem sendMessageWithAttachments(
            HttpServletRequest request,
            @RequestParam String conversationId,
            @RequestParam(defaultValue = "") String text,
            @RequestParam("attachments") List<MultipartFile> attachments) {
        return chat.sendMessage(requireUser(request), conversationId, text, attachments);
    }

    @GetMapping("/attachments/{id}")
    public ResponseEntity<byte[]> downloadAttachment(HttpServletRequest request, @PathVariable UUID id) {
        var asset = chat.getAttachment(requireUser(request), id);
        var disposition = asset.contentType().startsWith("image/") || asset.contentType().startsWith("audio/")
                ? ContentDisposition.inline() : ContentDisposition.attachment();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header("Content-Security-Policy", "sandbox")
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.filename(asset.filename(), StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.parseMediaType(asset.contentType()))
                .body(asset.content());
    }

    @PostMapping("/messages/recall")
    public Map<String, Object> recallMessage(HttpServletRequest request, @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        String messageId = String.valueOf(body.getOrDefault("messageId", ""));
        return chat.recallMessage(requireUser(request), convId, messageId);
    }

    @PostMapping("/read")
    public Map<String, Object> markRead(HttpServletRequest request, @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        return chat.markRead(requireUser(request), convId);
    }

    @PostMapping("/unread")
    public Map<String, Object> markUnread(HttpServletRequest request, @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        return chat.markUnread(requireUser(request), convId);
    }

    @PostMapping("/settings")
    public Map<String, Object> updateSettings(HttpServletRequest request, @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        String nickname = body.get("nickname") instanceof String s ? s : null;
        Boolean muted = body.get("muted") instanceof Boolean b ? b : null;
        return chat.updateSettings(requireUser(request), convId, nickname, muted);
    }

    @PostMapping("/report")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> report(HttpServletRequest request, @RequestBody Map<String, Object> body) {
        String convId = String.valueOf(body.getOrDefault("conversationId", ""));
        String targetName = String.valueOf(body.getOrDefault("targetName", ""));
        String reason = String.valueOf(body.getOrDefault("reason", ""));
        String note = body.get("note") instanceof String s ? s : "";
        return chat.reportConversation(requireUser(request), convId, targetName, reason, note);
    }

    private UUID requireUser(HttpServletRequest request) {
        var resolver = resolvers.getIfAvailable();
        if (resolver == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Vui lòng đăng nhập.");
        }
        return resolver.resolve(request, false);
    }
}
