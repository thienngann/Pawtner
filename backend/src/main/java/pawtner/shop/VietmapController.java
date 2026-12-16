package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.UriUtils;
import pawtner.common.ApiException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@RestController
@RequestMapping("/api/vietmap")
public class VietmapController {
    private final ShopViewer viewer;
    private final ObjectMapper json;
    private final String servicesKey;
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();

    VietmapController(ShopViewer viewer, ObjectMapper json, @Value("${pawtner.vietmap.services-key:}") String servicesKey) {
        this.viewer = viewer;
        this.json = json;
        this.servicesKey = servicesKey.trim();
    }

    @GetMapping("/autocomplete")
    public List<Suggestion> autocomplete(HttpServletRequest request, @RequestParam String text,
            @RequestParam(required = false) Double lat, @RequestParam(required = false) Double lng) {
        viewer.required(request);
        String query = text.trim();
        if (query.length() < 2 || query.length() > 250 || (lat == null) != (lng == null)) throw invalid();
        var uri = url("autocomplete", "text", query);
        if (lat != null && lng != null) {
            double latitude = lat;
            double longitude = lng;
            checkCoordinates(latitude, longitude);
            uri += "&focus=" + encode(latitude + "," + longitude);
        }
        List<Suggestion> suggestions = new ArrayList<>();
        for (var item : fetch(uri)) {
            String refId = item.path("ref_id").asString("");
            String display = item.path("display").asString("");
            if (!refId.isBlank() && !display.isBlank()) suggestions.add(new Suggestion(refId, display));
            if (suggestions.size() == 10) break;
        }
        return suggestions;
    }

    @GetMapping("/place")
    public Location place(HttpServletRequest request, @RequestParam String refId) {
        viewer.required(request);
        if (refId.isBlank() || refId.length() > 512) throw invalid();
        var place = fetch(url("place", "refid", refId));
        double lat = place.path("lat").asDouble(Double.NaN);
        double lng = place.path("lng").asDouble(Double.NaN);
        if (!validCoordinates(lat, lng)) throw unavailable();
        return new Location(address(place), lat, lng);
    }

    @GetMapping("/reverse")
    public Location reverse(HttpServletRequest request, @RequestParam double lat, @RequestParam double lng) {
        viewer.required(request);
        checkCoordinates(lat, lng);
        var places = fetch(url("reverse", "lat", Double.toString(lat)) + "&lng=" + encode(Double.toString(lng)));
        return new Location(address(places.path(0)), lat, lng);
    }

    private static String address(JsonNode place) {
        return place.path("display").asString(place.path("address").asString(""));
    }

    private String url(String endpoint, String name, String value) {
        if (servicesKey.isEmpty()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "MAP_UNAVAILABLE", "Dịch vụ tra cứu địa chỉ chưa được cấu hình.");
        }
        return "https://maps.vietmap.vn/api/" + endpoint + "/v4?apikey=" + encode(servicesKey) + "&" + name + "=" + encode(value);
    }

    private static String encode(String value) {
        return UriUtils.encode(value, StandardCharsets.UTF_8);
    }

    private JsonNode fetch(String uri) {
        try {
            var request = HttpRequest.newBuilder(java.net.URI.create(uri)).timeout(Duration.ofSeconds(7)).GET().build();
            var response = client.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() == 404) {
                throw new ApiException(HttpStatus.NOT_FOUND, "LOCATION_NOT_FOUND", "Không tìm thấy địa chỉ.");
            }
            if (response.statusCode() != 200) throw unavailable();
            return json.readTree(response.body());
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (IOException | IllegalArgumentException | tools.jackson.core.JacksonException exception) {
            throw unavailable();
        }
    }

    static boolean validCoordinates(double lat, double lng) {
        return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
    }

    private static void checkCoordinates(double lat, double lng) {
        if (!validCoordinates(lat, lng)) throw invalid();
    }

    private static ApiException invalid() {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_LOCATION", "Tham số tra cứu địa chỉ không hợp lệ.");
    }

    private static ApiException unavailable() {
        return new ApiException(HttpStatus.BAD_GATEWAY, "MAP_UNAVAILABLE", "Không thể tra cứu địa chỉ lúc này.");
    }

    public record Suggestion(String refId, String display) {}
    public record Location(String address, double lat, double lng) {}
}



