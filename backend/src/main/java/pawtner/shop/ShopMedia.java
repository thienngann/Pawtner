package pawtner.shop;

import static pawtner.shop.ShopReviewData.error;
import static pawtner.shop.ShopReviewData.missing;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

@Component
class ShopMedia {
    static final int MAX_PHOTOS = 8;
    private static final long MAX_BYTES = 5 * 1024 * 1024;
    private final JdbcClient jdbc;

    ShopMedia(JdbcClient jdbc) { this.jdbc = jdbc; }

    record Upload(String filename, String type, byte[] bytes) {}
    record Reference(UUID id, String filename, String url) {}
    private record Content(String filename, String contentType, boolean license, byte[] content) {}

    static Upload read(MultipartFile file, boolean license) {
        if (file == null || file.isEmpty() || file.getSize() > MAX_BYTES) throw invalid();
        try {
            byte[] bytes = file.getBytes();
            String signature = HexFormat.of().formatHex(bytes, 0, Math.min(12, bytes.length));
            String type;
            if (signature.startsWith("255044462d") && license) type = "application/pdf";
            else if (signature.startsWith("ffd8ff")) type = "image/jpeg";
            else if (signature.startsWith("89504e470d0a1a0a")) type = "image/png";
            else if (signature.startsWith("52494646") && signature.endsWith("57454250") && !license) type = "image/webp";
            else throw invalid();
            String name = file.getOriginalFilename();
            name = name == null ? "" : name.replace('\\', '/');
            name = name.substring(name.lastIndexOf('/') + 1).replaceAll("[\\p{Cntrl}]", "").strip();
            if (name.length() > 160) name = name.substring(0, 160);
            return new Upload(name.isEmpty() ? "tep-dinh-kem" : name, type, bytes);
        } catch (IOException exception) {
            throw invalid();
        }
    }

    static List<Upload> photos(List<MultipartFile> files) {
        if (files == null) return List.of();
        if (files.size() > MAX_PHOTOS) throw invalid();
        return files.stream().map(file -> read(file, false)).toList();
    }

    Reference save(UUID application, UUID shop, boolean license, Upload upload, int position) {
        return save(application, null, shop, license, upload, position);
    }

    Reference save(UUID application, UUID change, UUID shop, boolean license, Upload upload, int position) {
        UUID id = jdbc.sql("""
                INSERT INTO shop_media(application_id, update_request_id, shop_id, kind, filename, content_type, content, position)
                VALUES (:application, :change, :shop, :kind, :name, :type, :content, :position) RETURNING id
                """).param("application", application).param("change", change).param("shop", shop).param("kind", license ? "LICENSE" : "PHOTO")
                .param("name", upload.filename()).param("type", upload.type()).param("content", upload.bytes())
                .param("position", position).query(UUID.class).single();
        return new Reference(id, upload.filename(), url(id));
    }

    List<Reference> application(UUID application, boolean license) {
        return jdbc.sql("""
                SELECT id, filename FROM shop_media WHERE application_id=:id AND kind=:kind ORDER BY position
                """).param("id", application).param("kind", license ? "LICENSE" : "PHOTO")
                .query(ShopMedia::reference).list();
    }

    List<Reference> change(UUID request) {
        return jdbc.sql("SELECT id, filename FROM shop_media WHERE update_request_id=:id")
                .param("id", request).query(ShopMedia::reference).list();
    }

    List<Reference> shop(UUID id) {
        return jdbc.sql("""
                SELECT m.id, m.filename FROM shop_media m LEFT JOIN shop_applications a ON a.id=m.application_id
                WHERE m.kind='PHOTO' AND (m.shop_id=:id OR (a.shop_id=:id AND
                    NOT EXISTS(SELECT 1 FROM shops s WHERE s.id=:id AND s.photos_replaced)))
                ORDER BY m.position
                """).param("id", id).query(ShopMedia::reference).list();
    }

    private static Reference reference(java.sql.ResultSet row, int number) throws java.sql.SQLException {
        UUID id = row.getObject("id", UUID.class);
        return new Reference(id, row.getString("filename"), url(id));
    }

    ResponseEntity<byte[]> download(UUID id, UUID viewer) {
        var asset = jdbc.sql("""
                SELECT m.filename, m.content_type, m.kind='LICENSE' AS license, m.content
                FROM shop_media m LEFT JOIN shop_applications a ON a.id=m.application_id
                LEFT JOIN shop_update_requests r ON r.id=m.update_request_id
                LEFT JOIN public_shops s ON s.id=coalesce(m.shop_id, a.shop_id)
                WHERE m.id=:id AND (
                    (m.kind='PHOTO' AND s.id IS NOT NULL AND (m.application_id IS NULL OR
                        NOT EXISTS(SELECT 1 FROM shops current_shop WHERE current_shop.id=s.id AND current_shop.photos_replaced)))
                    OR a.applicant_id=CAST(:viewer AS uuid)
                    OR r.submitted_by=CAST(:viewer AS uuid)
                    OR EXISTS(SELECT 1 FROM shops own WHERE own.id=m.shop_id AND own.owner_id=CAST(:viewer AS uuid))
                    OR EXISTS(SELECT 1 FROM users u WHERE u.id=CAST(:viewer AS uuid) AND u.role='ADMIN'))
                """).param("id", id).param("viewer", viewer).query(Content.class).optional().orElseThrow(ShopReviewData::missing);
        var disposition = asset.license() ? ContentDisposition.attachment() : ContentDisposition.inline();
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.filename(asset.filename(), StandardCharsets.UTF_8).build().toString())
                .contentType(MediaType.parseMediaType(asset.contentType())).body(asset.content());
    }

    private static String url(UUID id) { return "/api/shop-media/" + id; }

    private static RuntimeException invalid() {
        return error(HttpStatus.BAD_REQUEST, "INVALID_SHOP_FILE", "Ảnh hoặc giấy phép không đúng định dạng hoặc vượt giới hạn dung lượng.");
    }
}
