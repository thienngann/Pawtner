package pawtner.features.chat.model;

import pawtner.shared.http.HttpSupport;

public class ChatMessageItem {
    public String id;
    public String conversationId;
    public String senderEmail;
    public String senderName;
    public String text;
    public String sentAt;
    public boolean removedForEveryone;

    public String toJson() {
        return "{"
                + "\"id\":" + HttpSupport.jsonStr(id) + ","
                + "\"conversationId\":" + HttpSupport.jsonStr(conversationId) + ","
                + "\"senderEmail\":" + HttpSupport.jsonStr(senderEmail) + ","
                + "\"senderName\":" + HttpSupport.jsonStr(senderName) + ","
                + "\"text\":" + HttpSupport.jsonStr(text) + ","
                + "\"sentAt\":" + HttpSupport.jsonStr(sentAt) + ","
                + "\"removedForEveryone\":" + removedForEveryone
                + "}";
    }
}
