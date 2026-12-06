package pawtner.features.feed.model;

import java.util.ArrayList;
import java.util.List;
import pawtner.shared.http.HttpSupport;

public class PostItem {
    public String id;
    public String author;
    public String authorEmail;
    public String avatar;
    public String media;
    public String mediaAlt;
    public String videoSrc;
    public String placeId;
    public String placeName;
    public String caption;
    public String hashtags;
    public String extraHashtags;
    public List<String> tags = new ArrayList<>();
    public String visibility = "public"; // "public" | "friends" | "private"
    public String status = "active";     // "active" | "hidden" | "revise"
    public int likes;
    public int comments;
    public int shares;
    public int saves;
    public String createdAt;

    public String toJson(boolean likedByMe, boolean savedByMe) {
        return "{"
                + "\"id\":" + HttpSupport.jsonStr(id) + ","
                + "\"author\":" + HttpSupport.jsonStr(author) + ","
                + "\"authorEmail\":" + HttpSupport.jsonStr(authorEmail) + ","
                + "\"avatar\":" + HttpSupport.jsonStr(avatar) + ","
                + "\"media\":" + HttpSupport.jsonStr(media) + ","
                + "\"mediaAlt\":" + HttpSupport.jsonStr(mediaAlt) + ","
                + "\"videoSrc\":" + HttpSupport.jsonStr(videoSrc) + ","
                + "\"placeId\":" + HttpSupport.jsonStr(placeId) + ","
                + "\"placeName\":" + HttpSupport.jsonStr(placeName) + ","
                + "\"caption\":" + HttpSupport.jsonStr(caption) + ","
                + "\"hashtags\":" + HttpSupport.jsonStr(hashtags) + ","
                + "\"extraHashtags\":" + HttpSupport.jsonStr(extraHashtags) + ","
                + "\"tags\":" + HttpSupport.jsonList(tags) + ","
                + "\"visibility\":" + HttpSupport.jsonStr(visibility) + ","
                + "\"status\":" + HttpSupport.jsonStr(status) + ","
                + "\"likes\":" + likes + ","
                + "\"comments\":" + comments + ","
                + "\"shares\":" + shares + ","
                + "\"saves\":" + saves + ","
                + "\"likedByMe\":" + likedByMe + ","
                + "\"savedByMe\":" + savedByMe + ","
                + "\"createdAt\":" + HttpSupport.jsonStr(createdAt)
                + "}";
    }
}