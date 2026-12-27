package pawtner.social;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import pawtner.common.ApiException;

@RestController
public class SocialController {
    private static final long MAX_AVATAR_BYTES = 2 * 1024 * 1024;
    private static final Path AVATAR_UPLOAD_DIR = Path.of("uploads", "avatars").toAbsolutePath().normalize();

    private final CurrentUserAccess currentUser;
    private final SocialService social;

    public SocialController(CurrentUserAccess currentUser, SocialService social) {
        this.currentUser = currentUser; this.social = social;
    }

    public record AvatarUploadResult(String avatarUrl) {}
    public record ProfileBody(@NotBlank @Size(max = 120) String fullName, String username,
            @Size(max = 3_000_000) String avatarUrl, @PastOrPresent LocalDate birthday,
            @NotBlank @Size(max = 40) String gender, @Size(max = 160) String bio, @Size(max = 40) String phone) {}
    public record PrivacyBody(@NotBlank @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String profile,
            @NotBlank @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String posts,
            @NotBlank @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String messages,
            @NotBlank @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String pets,
            @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String savedVideos,
            @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String likedVideos,
            @Pattern(regexp = "PUBLIC|FRIENDS_ONLY|PRIVATE") String savedPlaces) {}
    public record SendRequestBody(@NotBlank String recipientId, @Size(max = 500) String note) {}
    public record RequestAction(@NotBlank @Pattern(regexp = "ACCEPTED|DECLINED") String action) {}

    @GetMapping("/api/profile/me")
    public SocialService.Profile ownProfile(HttpServletRequest request) {
        return social.ownProfile(currentUser.require(request));
    }

    @PutMapping("/api/profile/me")
    public SocialService.Profile updateProfile(HttpServletRequest request, @Valid @RequestBody ProfileBody body) {
        return social.updateProfile(currentUser.require(request), new SocialService.ProfileUpdate(
                body.fullName(), body.username(), body.avatarUrl(), body.birthday(), body.gender(),
                body.bio() == null ? "" : body.bio(), body.phone()));
    }

    @PostMapping("/api/profile/me/avatar")
    public AvatarUploadResult uploadAvatar(HttpServletRequest request, @RequestParam("file") MultipartFile file) {
        currentUser.require(request);
        if (file == null || file.isEmpty() || file.getSize() > MAX_AVATAR_BYTES) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR", "Chọn ảnh JPG hoặc PNG tối đa 2 MB.");
        }
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR", "Không thể đọc tệp ảnh.");
        }
        String signature = HexFormat.of().formatHex(bytes, 0, Math.min(8, bytes.length));
        String ext;
        if (signature.startsWith("ffd8ff")) ext = ".jpg";
        else if (signature.startsWith("89504e470d0a1a0a")) ext = ".png";
        else throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_AVATAR", "Chỉ hỗ trợ ảnh JPG hoặc PNG.");

        String filename = UUID.randomUUID() + ext;
        try {
            Files.createDirectories(AVATAR_UPLOAD_DIR);
            Files.write(AVATAR_UPLOAD_DIR.resolve(filename), bytes);
        } catch (IOException exception) {
            throw new ApiException(HttpStatus.INTERNAL_SERVER_ERROR, "UPLOAD_FAILED", "Không thể lưu ảnh đại diện.");
        }
        return new AvatarUploadResult("/uploads/avatars/" + filename);
    }

    @GetMapping("/api/profile/me/privacy")
    public SocialService.Privacy privacy(HttpServletRequest request) {
        return social.privacy(currentUser.require(request));
    }

    @PutMapping("/api/profile/me/privacy")
    public SocialService.Privacy updatePrivacy(HttpServletRequest request, @Valid @RequestBody PrivacyBody body) {
        return social.updatePrivacy(currentUser.require(request), new SocialService.Privacy(
                body.profile(), body.posts(), body.messages(), body.pets(),
                body.savedVideos() == null ? "PRIVATE" : body.savedVideos(),
                body.likedVideos() == null ? "PRIVATE" : body.likedVideos(),
                body.savedPlaces() == null ? "PRIVATE" : body.savedPlaces()));
    }

    @GetMapping("/api/users/{idOrUsername}/profile")
    public SocialService.PublicProfile publicProfile(HttpServletRequest request, @PathVariable String idOrUsername) {
        return social.publicProfile(currentUser.require(request), idOrUsername);
    }

    @GetMapping("/api/users/{userId}/profile/stats")
    public SocialService.ProfileStats profileStats(HttpServletRequest request, @PathVariable UUID userId) {
        return social.profileStats(currentUser.require(request), userId);
    }

    @GetMapping("/api/users/search")
    public List<SocialService.UserSearchResult> searchUsers(HttpServletRequest request,
            @RequestParam(defaultValue = "") String q) {
        return social.searchUsers(currentUser.optional(request), q);
    }

    @PostMapping("/api/friend-requests")
    @ResponseStatus(HttpStatus.CREATED)
    public SocialService.FriendRequest send(HttpServletRequest request, @Valid @RequestBody SendRequestBody body) {
        UUID target = parseUuid(body.recipientId(), "ID tài khoản");
        return social.sendRequest(currentUser.require(request), target, body.note());
    }

    @GetMapping("/api/friend-requests")
    public List<SocialService.FriendRequest> requests(HttpServletRequest request,
            @RequestParam(defaultValue = "incoming") String direction) {
        return social.requests(currentUser.require(request), direction);
    }

    @PatchMapping("/api/friend-requests/{id}")
    public SocialService.FriendRequest resolve(HttpServletRequest request, @PathVariable String id,
            @Valid @RequestBody RequestAction body) {
        return social.resolveRequest(currentUser.require(request), parseUuid(id, "ID lời mời"), body.action());
    }

    @DeleteMapping("/api/friend-requests/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(HttpServletRequest request, @PathVariable String id) {
        social.resolveRequest(currentUser.require(request), parseUuid(id, "ID lời mời"), "CANCELED");
    }

    @GetMapping("/api/friends")
    public List<SocialService.Account> friends(HttpServletRequest request) {
        return social.friends(currentUser.require(request));
    }

    @GetMapping("/api/users/{idOrUsername}/friends")
    public List<SocialService.Account> publicFriends(HttpServletRequest request, @PathVariable String idOrUsername) {
        return social.publicFriends(currentUser.require(request), idOrUsername);
    }

    @DeleteMapping("/api/friends/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unfriend(HttpServletRequest request, @PathVariable String userId) {
        social.unfriend(currentUser.require(request), parseUuid(userId, "ID tài khoản"));
    }

    @GetMapping("/api/blocks")
    public List<SocialService.BlockedAccount> blocks(HttpServletRequest request) {
        return social.blocks(currentUser.require(request));
    }

    @PutMapping("/api/blocks/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void block(HttpServletRequest request, @PathVariable String userId) {
        social.block(currentUser.require(request), parseUuid(userId, "ID tài khoản"));
    }

    @DeleteMapping("/api/blocks/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unblock(HttpServletRequest request, @PathVariable String userId) {
        social.unblock(currentUser.require(request), parseUuid(userId, "ID tài khoản"));
    }

    private static UUID parseUuid(String value, String label) {
        try {
            UUID id = UUID.fromString(value);
            if (!id.toString().equalsIgnoreCase(value)) throw new IllegalArgumentException();
            return id;
        } catch (IllegalArgumentException exception) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", label + " phải là UUID hợp lệ.");
        }
    }
}
