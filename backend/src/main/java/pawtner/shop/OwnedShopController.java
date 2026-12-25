package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
class OwnedShopController {
    private final ShopViewer viewer;
    private final OwnedShopService shops;

    OwnedShopController(ShopViewer viewer, OwnedShopService shops) {
        this.viewer = viewer;
        this.shops = shops;
    }

    @GetMapping("/api/owner/shops")
    List<OwnedShopService.Profile> mine(HttpServletRequest request) {
        return shops.mine(viewer.required(request));
    }

    @PatchMapping(value = "/api/owner/shops/{id}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    OwnedShopService.Profile save(HttpServletRequest request, @PathVariable UUID id,
            @RequestPart @Valid OwnedShopService.Edit edit, @RequestPart(required = false) MultipartFile license,
            @RequestPart(required = false) List<MultipartFile> photos) {
        return shops.save(viewer.required(request), id, edit, license == null ? null : ShopMedia.read(license, true), ShopMedia.photos(photos));
    }

    @PostMapping("/api/owner/shops/{id}/closures")
    @ResponseStatus(HttpStatus.CREATED)
    OwnedShopService.Closure addClosure(HttpServletRequest request, @PathVariable UUID id,
            @RequestBody @Valid OwnedShopService.ClosureRequest body) {
        return shops.addClosure(viewer.required(request), id, body);
    }

    @DeleteMapping("/api/owner/shops/{id}/closures/{closureId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteClosure(HttpServletRequest request, @PathVariable UUID id, @PathVariable UUID closureId) {
        shops.deleteClosure(viewer.required(request), id, closureId);
    }

    @GetMapping("/api/admin/shop-update-requests")
    List<OwnedShopService.Change> updates(HttpServletRequest request) {
        return shops.adminList(viewer.required(request));
    }

    @PostMapping("/api/admin/shop-update-requests/{id}/decision")
    OwnedShopService.Change decide(HttpServletRequest request, @PathVariable UUID id,
            @RequestBody @Valid ShopReviewData.Decision decision) {
        return shops.decide(viewer.required(request), id, decision);
    }
}
