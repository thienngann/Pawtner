package pawtner.features.feed.model;

import pawtner.shared.http.HttpSupport;

public class CommentItem {
    public String id;
    public String postId;
    public String author;
    public String email;
    public String text;
    public String parentAuthor;
    public String threadId;
    public int likes;
    public boolean liked;
    public boolean hidden;
    public String createdAt;

    public String toJson() {
        return "{"
                + "\"id\":" + HttpSupport.jsonStr(id) + ","
                + "\"postId\":" + HttpSupport.jsonStr(postId) + ","
                + "\"author\":" + HttpSupport.jsonStr(author) + ","
                + "\"email\":" + HttpSupport.jsonStr(email) + ","
                + "\"text\":" + HttpSupport.jsonStr(text) + ","
                + "\"parentAuthor\":" + HttpSupport.jsonStr(parentAuthor) + ","
                + "\"threadId\":" + HttpSupport.jsonStr(threadId) + ","
                + "\"likes\":" + likes + ","
                + "\"liked\":" + liked + ","
                + "\"hidden\":" + hidden + ","
                + "\"createdAt\":" + HttpSupport.jsonStr(createdAt)
                + "}";
    }
}