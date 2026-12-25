package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import java.math.BigDecimal;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;
import pawtner.common.TextSearch;
import pawtner.social.SocialService;

@RestController
@RequestMapping("/api")
public class PlaceDiscoveryController {
    private final JdbcClient jdbc;
    private final ShopViewer viewer;
    private final SocialService social;

    public PlaceDiscoveryController(JdbcClient jdbc, ShopViewer viewer, SocialService social) {
        this.jdbc = jdbc;
        this.viewer = viewer;
        this.social = social;
    }

    public record Filters(String q, String name, String shopType, String category, String species, BigDecimal minPrice, BigDecimal maxPrice,
            BigDecimal minRating, Boolean openNow, Boolean acceptingBookings, String sort,
            Double lat, Double lng, Double radiusKm, Double neLat, Double neLng, Double swLat, Double swLng) {}
    public record Place(UUID id, String name, String imageUrl, String address, Double latitude, Double longitude,
            Double distanceKm, BigDecimal averageRating, long reviewCount, boolean openNow, boolean acceptingBookings,
            boolean isSaved, BigDecimal minPrice, List<String> featuredServices) {}
    public record Page<T>(List<T> items, int page, boolean hasMore) {}
    public record Saved(UUID shopId, boolean available, String name, String imageUrl, Boolean openNow,
            Boolean acceptingBookings, BigDecimal averageRating, Long reviewCount,
            String description, String address, String openingHours, String phone, String category) {}

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", message);
    }

    private static void coordinate(Double value, int bound) {
        if (value != null && (!Double.isFinite(value) || Math.abs(value) > bound)) throw invalid("Tọa độ không hợp lệ.");
    }

    private static void validate(Filters f, boolean map) {
        coordinate(f.lat(),90); coordinate(f.lng(),180);
        coordinate(f.neLat(),90); coordinate(f.neLng(),180); coordinate(f.swLat(),90); coordinate(f.swLng(),180);
        if ((f.lat()==null) != (f.lng()==null)) throw invalid("Cần đủ lat và lng.");
        boolean box = f.neLat()!=null || f.neLng()!=null || f.swLat()!=null || f.swLng()!=null;
        if (box && (f.neLat()==null || f.neLng()==null || f.swLat()==null || f.swLng()==null ||
                f.swLat()>f.neLat() || f.radiusKm()!=null)) throw invalid("Khung bản đồ không hợp lệ.");
        if (f.radiusKm()!=null && (f.lat()==null || !Double.isFinite(f.radiusKm()) || f.radiusKm()<=0 || f.radiusKm()>500))
            throw invalid("Cần tọa độ và bán kính lớn hơn 0, tối đa 500 km.");
        if (map && !box && f.radiusKm()==null) throw invalid("Cần khung bản đồ hoặc tâm và bán kính.");
        if ("nearest".equals(f.sort()) && f.lat()==null) throw invalid("Cần vị trí để sắp theo khoảng cách.");
        if ((f.minPrice()!=null && f.minPrice().signum()<0) || (f.maxPrice()!=null && f.maxPrice().signum()<0) ||
            (f.minPrice()!=null && f.maxPrice()!=null && f.minPrice().compareTo(f.maxPrice())>0))
            throw invalid("Khoảng giá không hợp lệ.");
        if (f.minRating()!=null && (f.minRating().signum()<0 || f.minRating().compareTo(BigDecimal.valueOf(5))>0))
            throw invalid("Điểm đánh giá phải nằm trong khoảng 0–5.");
    }

    private static String order(String sort) {
        return switch (sort == null ? "relevance" : sort) {
            case "relevance" -> "relevance DESC, name";
            case "nearest" -> "distance_km NULLS LAST";
            case "rating" -> "rating_exact DESC NULLS LAST, review_count DESC";
            case "price", "priceAsc" -> "min_price NULLS LAST";
            case "priceDesc" -> "min_price DESC NULLS LAST";
            default -> throw invalid("Kiểu sắp xếp không hợp lệ.");
        };
    }

    private static void pageBounds(int page, int size) {
        if (page < 0 || size < 1 || size > 100) throw invalid("page phải từ 0, size từ 1 đến 100.");
    }

    private static <T> Page<T> page(List<T> rows,int page,int size) {
        return new Page<>(rows.subList(0, Math.min(size, rows.size())), page, rows.size()>size);
    }

    public record SearchOptions(List<String> shopTypes, List<String> species) {}

    @GetMapping("/shops/search/options")
    public SearchOptions options() {
        var types = jdbc.sql("SELECT DISTINCT category FROM public_shops WHERE trim(category) <> '' ORDER BY category")
            .query(String.class).list();
        var species = jdbc.sql("""
            SELECT DISTINCT pet FROM services v JOIN public_shops s ON s.id=v.shop_id
            CROSS JOIN LATERAL unnest(v.species) pet WHERE v.active AND trim(pet) <> '' ORDER BY pet
            """).query(String.class).list();
        return new SearchOptions(types, species);
    }

    @GetMapping("/shops/search")
    public Page<Place> search(HttpServletRequest request, @ModelAttribute Filters filters,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        return find(viewer.optional(request),filters,false,page,size);
    }

    @GetMapping("/shops/map")
    public Page<Place> map(HttpServletRequest request, @ModelAttribute Filters filters,
            @RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="100") int size) {
        return find(viewer.optional(request),filters,true,page,size);
    }

    private Page<Place> find(UUID user, Filters f, boolean map, int page, int size) {
        pageBounds(page,size);
        validate(f,map);
        String sort=order(f.sort());
        var args=new HashMap<String,Object>();
        args.put("viewer",user);
        args.put("q",TextSearch.normalize(f.q()));
        args.put("limit",size+1);
        args.put("offset",(long)page*size);
        var services=new StringBuilder(" WHERE v.shop_id=s.id AND v.active");
        if (f.category()!=null) { services.append(" AND lower(v.category)=lower(:category)"); args.put("category",f.category()); }
        if ("other".equalsIgnoreCase(f.species())) {
            // "Khác": dịch vụ có ít nhất một loài ngoài chó và mèo.
            services.append(" AND EXISTS(SELECT FROM unnest(v.species) x WHERE lower(x) NOT IN ('cat','dog'))");
        } else if (f.species()!=null) { services.append(" AND EXISTS(SELECT FROM unnest(v.species) x WHERE lower(x)=lower(:species))"); args.put("species",f.species()); }
        if (f.minPrice()!=null) { services.append(" AND v.price>=:min"); args.put("min",f.minPrice()); }
        if (f.maxPrice()!=null) { services.append(" AND v.price<=:max"); args.put("max",f.maxPrice()); }

        var where=new StringBuilder(" WHERE true");
        if (f.name()!=null && !f.name().isBlank()) {
            where.append(" AND strpos(" + TextSearch.sqlNormalized("s.name") + ",:shopName)>0");
            args.put("shopName",TextSearch.normalize(f.name()));
        }
        if (f.shopType()!=null && !f.shopType().isBlank()) {
            where.append(" AND lower(s.category)=lower(:shopType)");
            args.put("shopType",f.shopType().strip());
        }
        if (f.category()!=null || f.species()!=null || f.minPrice()!=null || f.maxPrice()!=null) where.append(" AND matches.amount>0");
        if (map) where.append(" AND s.latitude IS NOT NULL");
        if (f.openNow()!=null) { where.append(" AND s.open_now=:open"); args.put("open",f.openNow()); }
        if (f.acceptingBookings()!=null) { where.append(" AND s.accepting_bookings=:accept"); args.put("accept",f.acceptingBookings()); }
        if (f.minRating()!=null) { where.append(" AND s.rating_exact>=:rating"); args.put("rating",f.minRating()); }
        if (f.neLat()!=null) {
            where.append(" AND s.latitude BETWEEN :south AND :north");
            where.append(f.swLng()<=f.neLng() ? " AND s.longitude BETWEEN :west AND :east" : " AND (s.longitude>=:west OR s.longitude<=:east)");
            args.put("south",f.swLat()); args.put("north",f.neLat()); args.put("west",f.swLng()); args.put("east",f.neLng());
        }
        String distance="NULL::float8";
        if (f.lat()!=null) {
            args.put("lat",f.lat()); args.put("lng",f.lng());
            distance="""
                    CASE WHEN s.latitude IS NOT NULL THEN 12742*asin(sqrt(least(1.0,
                    power(sin(radians(s.latitude-:lat)/2),2) + cos(radians(:lat))*cos(radians(s.latitude))*
                    power(sin(radians(s.longitude-:lng)/2),2)))) END
                    """;
        }
        if (f.radiusKm()!=null) {
            where.append(" AND s.latitude BETWEEN :lat - :radius / 110.0 AND :lat + :radius / 110.0");
            args.put("radius",f.radiusKm());
        }
        String sql="""
                SELECT * FROM (SELECT s.*, %s AS distance_km, matches.min_price,matches.featured,
                    CASE WHEN :q='' THEN 0 WHEN strpos(%s,:q)>0 THEN 3
                    WHEN matches.service_hit THEN 2 WHEN strpos(%s,:q)>0 THEN 1 ELSE 0 END AS relevance,
                    EXISTS(SELECT FROM saved_places sp WHERE sp.shop_id=s.id AND sp.user_id=CAST(:viewer AS uuid)) AS is_saved
                FROM public_shops s CROSS JOIN LATERAL (
                    SELECT count(*) amount,min(v.price) min_price,(array_agg(v.name ORDER BY v.name,v.id))[1\\:3] featured,
                    bool_or(strpos(%s,:q)>0) service_hit FROM services v %s
                ) matches %s) places WHERE (:q='' OR relevance>0)
                """.formatted(
                        distance,
                        TextSearch.sqlNormalized("s.name"),
                        TextSearch.sqlNormalized("concat_ws(' ',s.address,s.area)"),
                        TextSearch.sqlNormalized("v.name"),
                        services,
                        where)
                + (f.radiusKm()!=null ? " AND distance_km<=:radius" : "")
                + " ORDER BY "+sort+", id LIMIT :limit OFFSET :offset";
        var rows=jdbc.sql(sql).params(args).query((rs,n) -> {
            var names=rs.getArray("featured");
            return new Place(rs.getObject("id",UUID.class),rs.getString("name"),rs.getString("image_url"),rs.getString("address"),
                rs.getObject("latitude",Double.class),rs.getObject("longitude",Double.class),rs.getObject("distance_km",Double.class),
                rs.getBigDecimal("average_rating"),rs.getLong("review_count"),rs.getBoolean("open_now"),rs.getBoolean("accepting_bookings"),
                rs.getBoolean("is_saved"),rs.getBigDecimal("min_price"),names==null ? List.of() : Arrays.asList((String[])names.getArray()));
        }).list();
        return page(rows,page,size);
    }

    @PutMapping("/me/saved-places/{shopId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void save(HttpServletRequest request,@PathVariable UUID shopId) {
        UUID user=viewer.required(request);
        boolean visible=jdbc.sql("""
                WITH visible AS (SELECT id FROM public_shops WHERE id=?),
                saved AS (INSERT INTO saved_places(user_id,shop_id) SELECT ?,id FROM visible ON CONFLICT DO NOTHING)
                SELECT EXISTS(SELECT FROM visible)
                """).params(shopId,user).query(Boolean.class).single();
        if (!visible) throw new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Không tìm thấy cửa hàng.");
    }

    @DeleteMapping("/me/saved-places/{shopId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(HttpServletRequest request,@PathVariable UUID shopId) {
        jdbc.sql("DELETE FROM saved_places WHERE user_id=? AND shop_id=?").params(viewer.required(request),shopId).update();
    }

    @GetMapping("/me/saved-places")
    public Page<Saved> saved(HttpServletRequest request,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) {
        return saved(viewer.required(request), page, size, true);
    }

    @GetMapping("/users/{accountId}/saved-places")
    public Page<Saved> sharedSaved(HttpServletRequest request, @PathVariable String accountId,
            @RequestParam(defaultValue="0") int page, @RequestParam(defaultValue="20") int size) {
        UUID user = viewer.required(request);
        var profile = social.publicProfile(user, accountId);
        if (!profile.canViewSavedPlaces()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Người dùng này chưa chia sẻ địa điểm đã lưu.");
        }
        return saved(profile.id(), page, size, user.equals(profile.id()));
    }

    private Page<Saved> saved(UUID user, int page, int size, boolean includeUnavailable) {
        pageBounds(page,size);
        var rows=jdbc.sql("""
                SELECT sp.shop_id, s.id IS NOT NULL AS available,s.name,s.image_url,s.open_now,
                       s.accepting_bookings,s.average_rating,s.review_count,s.description,s.address,s.opening_hours,s.phone,s.category
                FROM saved_places sp LEFT JOIN public_shops s ON s.id=sp.shop_id
                WHERE sp.user_id=? AND (? OR s.id IS NOT NULL)
                ORDER BY sp.created_at DESC,sp.shop_id LIMIT ? OFFSET ?
                """).params(user,includeUnavailable,size+1,(long)page*size).query(Saved.class).list();
        return page(rows,page,size);
    }
}
