package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
class ShopApplicationsController {
    private final ShopViewer viewer;
    private final ShopApplications applications;
    private final ShopMedia media;

    ShopApplicationsController(ShopViewer viewer, ShopApplications applications, ShopMedia media) {
        this.viewer = viewer;
        this.applications = applications;
        this.media = media;
    }

    @GetMapping("/api/shop-applications/me")
    List<ShopApplications.Application> history(HttpServletRequest request) {
        return applications.history(viewer.required(request));
    }

    @PostMapping(value = "/api/shop-applications", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    ShopApplications.Application submit(HttpServletRequest request, @RequestPart @Valid ShopReviewData.Details details,
            @RequestPart MultipartFile license, @RequestPart(required = false) List<MultipartFile> photos) {
        UUID user = viewer.required(request);
        return applications.submit(user, details, ShopMedia.read(license, true), ShopMedia.photos(photos));
    }

    @PutMapping(value = "/api/shop-applications/pending", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    ShopApplications.Application updatePending(HttpServletRequest request, @RequestPart @Valid ShopReviewData.Details details,
            @RequestPart(required = false) MultipartFile license, @RequestPart(required = false) List<MultipartFile> photos) {
        UUID user = viewer.required(request);
        ShopMedia.Upload licenseUpload = license != null && !license.isEmpty() ? ShopMedia.read(license, true) : null;
        return applications.updatePending(user, details, licenseUpload, ShopMedia.photos(photos));
    }

    @GetMapping("/api/admin/shop-applications")
    List<ShopApplications.Application> list(HttpServletRequest request) {
        return applications.adminList(viewer.required(request));
    }

    @PostMapping("/api/admin/shop-applications/{id}/decision")
    ShopApplications.Application decide(HttpServletRequest request, @PathVariable UUID id,
            @RequestBody @Valid ShopReviewData.Decision decision) {
        return applications.decide(viewer.required(request), id, decision);
    }

    @GetMapping("/api/shop-media/{id}")
    ResponseEntity<byte[]> download(HttpServletRequest request, @PathVariable UUID id) {
        return media.download(id, viewer.optional(request));
    }
}
