package pawtner.features.chat.store;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import pawtner.features.chat.model.ChatMessageItem;

public class ChatStore {
    public static class ServiceException extends RuntimeException {
        public final int statusCode;

        public ServiceException(int statusCode, String message) {
            super(message);
            this.statusCode = statusCode;
        }
    }

    private final Map<String, List<ChatMessageItem>> messagesByConv = new ConcurrentHashMap<>();
    private final Map<String, Set<String>> readByUser = new ConcurrentHashMap<>();
    private final Map<String, String> nicknames = new ConcurrentHashMap<>();
    private final Map<String, Set<String>> mutedByUser = new ConcurrentHashMap<>();
    @SuppressWarnings("rawtypes")
    private final List reports = new ArrayList();

    public List<ChatMessageItem> getMessages(String conversationId) {
        if (conversationId == null || conversationId.isBlank()) {
            throw new ServiceException(400, "Thiếu conversationId.");
        }
        List<ChatMessageItem> list = messagesByConv.get(conversationId);
        if (list == null) return List.of();
        synchronized (list) {
            return new ArrayList<>(list);
        }
    }

    public ChatMessageItem sendMessage(String conversationId, String senderEmail, String senderName, String text) {
        if (conversationId == null || conversationId.isBlank()) {
            throw new ServiceException(400, "Thiếu conversationId.");
        }
        String cleanText = text == null ? "" : text.trim();
        if (cleanText.isEmpty()) {
            throw new ServiceException(400, "Nội dung tin nhắn không được để trống.");
        }
        String email = (senderEmail == null || senderEmail.isBlank()) ? "guest@pawtner.local" : senderEmail.trim().toLowerCase();
        String name = (senderName == null || senderName.isBlank()) ? email.split("@")[0] : senderName.trim();

        ChatMessageItem item = new ChatMessageItem();
        item.id = "msg-" + UUID.randomUUID().toString().substring(0, 8);
        item.conversationId = conversationId;
        item.senderEmail = email;
        item.senderName = name;
        item.text = cleanText;
        item.sentAt = Instant.now().toString();

        List<ChatMessageItem> list = messagesByConv.computeIfAbsent(conversationId, k -> new ArrayList<>());
        synchronized (list) {
            list.add(item);
        }
        return item;
    }

    public Map<String, Object> recallMessage(String conversationId, String messageId, String requesterEmail) {
        if (conversationId == null || conversationId.isBlank() || messageId == null || messageId.isBlank()) {
            throw new ServiceException(400, "Thiếu thông tin tin nhắn cần thu hồi.");
        }
        List<ChatMessageItem> list = messagesByConv.get(conversationId);
        if (list != null) {
            synchronized (list) {
                for (ChatMessageItem item : list) {
                    if (messageId.equals(item.id)) {
                        if (requesterEmail != null && !requesterEmail.isBlank()
                                && item.senderEmail != null && !item.senderEmail.equalsIgnoreCase(requesterEmail.trim())) {
                            throw new ServiceException(403, "Bạn chỉ có thể thu hồi tin nhắn của chính mình.");
                        }
                        item.text = "";
                        item.removedForEveryone = true;
                        break;
                    }
                }
            }
        }
        Map<String, Object> out = new HashMap<>();
        out.put("conversationId", conversationId);
        out.put("messageId", messageId);
        out.put("removedForEveryone", true);
        return out;
    }

    public Map<String, Object> markRead(String conversationId, String userEmail) {
        String key = (userEmail == null || userEmail.isBlank()) ? "guest@pawtner.local" : userEmail.trim().toLowerCase();
        readByUser.computeIfAbsent(key, k -> new HashSet<>()).add(conversationId);
        Map<String, Object> out = new HashMap<>();
        out.put("conversationId", conversationId);
        out.put("unread", 0);
        return out;
    }

    public Map<String, Object> updateSettings(String conversationId, String userEmail, String nickname, Boolean muted) {
        String key = (userEmail == null || userEmail.isBlank()) ? "guest@pawtner.local" : userEmail.trim().toLowerCase();
        String nickKey = key + "::" + conversationId;
        if (nickname != null) {
            nicknames.put(nickKey, nickname.trim());
        }
        if (muted != null) {
            Set<String> set = mutedByUser.computeIfAbsent(key, k -> new HashSet<>());
            if (muted) set.add(conversationId);
            else set.remove(conversationId);
        }
        Map<String, Object> out = new HashMap<>();
        out.put("conversationId", conversationId);
        out.put("nickname", nicknames.getOrDefault(nickKey, ""));
        out.put("muted", mutedByUser.getOrDefault(key, Set.of()).contains(conversationId));
        return out;
    }

    @SuppressWarnings({"rawtypes", "unchecked"})
    public Map<String, Object> reportConversation(String conversationId, String targetName, String reason, String note, String reporterEmail) {
        if (conversationId == null || conversationId.isBlank()) {
            throw new ServiceException(400, "Thiếu conversationId.");
        }
        String cleanReason = reason == null ? "" : reason.trim();
        if (cleanReason.isEmpty()) {
            throw new ServiceException(400, "Vui lòng chọn lý do báo cáo.");
        }
        String reportId = "rpt-" + UUID.randomUUID().toString().substring(0, 8);
        Map entry = new HashMap();
        entry.put("id", reportId);
        entry.put("conversationId", conversationId);
        entry.put("targetName", targetName == null ? "" : targetName);
        entry.put("reason", cleanReason);
        entry.put("note", note == null ? "" : note.trim());
        entry.put("reporterEmail", reporterEmail == null ? "guest" : reporterEmail.trim().toLowerCase());
        entry.put("createdAt", Instant.now().toString());
        synchronized (reports) {
            reports.add(entry);
        }
        Map<String, Object> out = new HashMap<>();
        out.put("reportId", reportId);
        out.put("status", "received");
        return out;
    }
}
