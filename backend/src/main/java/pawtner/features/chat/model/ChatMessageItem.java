package pawtner.features.chat.model;

import java.util.UUID;
import pawtner.shared.http.HttpSupport;
import tools.jackson.databind.JsonNode;

public class ChatMessageItem {
    public String id;
    public String conversationId;
    public UUID senderId;
    public String senderEmail;
    public String senderName;
    public String messageType = "TEXT";
    public UUID appointmentId;
    public JsonNode metadata;
    public String text;
    public String sentAt;
    public boolean removedForEveryone;

    public String toJson() {
        return "{"
                + "\"id\":" + HttpSupport.jsonStr(id) + ","
                + "\"conversationId\":" + HttpSupport.jsonStr(conversationId) + ","
                + "\"senderId\":" + (senderId == null ? "null" : HttpSupport.jsonStr(senderId.toString())) + ","
                + "\"senderEmail\":" + HttpSupport.jsonStr(senderEmail) + ","
                + "\"senderName\":" + HttpSupport.jsonStr(senderName) + ","
                + "\"messageType\":" + HttpSupport.jsonStr(messageType) + ","
                + "\"appointmentId\":" + (appointmentId == null ? "null" : HttpSupport.jsonStr(appointmentId.toString())) + ","
                + "\"metadata\":" + (metadata == null ? "null" : metadata.toString()) + ","
                + "\"text\":" + HttpSupport.jsonStr(text) + ","
                + "\"sentAt\":" + HttpSupport.jsonStr(sentAt) + ","
                + "\"removedForEveryone\":" + removedForEveryone
                + "}";
    }
}
