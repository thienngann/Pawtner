package pawtner.shop;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;
import pawtner.common.Role;

@RestController
@RequestMapping("/api/owner/shops/{shopId}")
@Transactional
public class ShopCatalogController {
    private static final String COLUMNS = """
            id, shop_id, name, description, price, duration_minutes, category,
            array_to_string(species, ', ') AS pets, active, ignore_opening_hours, created_at, updated_at
            """;

    private final JdbcClient db;
    private final ShopViewer viewer;
    private final ShopApplications applications;

    ShopCatalogController(JdbcClient db, ShopViewer viewer, ShopApplications applications) {
        this.db = db;
        this.viewer = viewer;
        this.applications = applications;
    }

    UUID owned(HttpServletRequest request, UUID shopId, boolean lock) {
        UUID owner = viewer.required(request);
        applications.requireRole(owner, Role.SHOP_OWNER, false);
        return db.sql("SELECT id FROM shops WHERE id=:shop AND owner_id=:owner" + (lock ? " FOR UPDATE" : ""))
                .param("shop", shopId).param("owner", owner).query(UUID.class).optional()
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy cửa hàng của bạn."));
    }

    record Service(UUID id, UUID shopId, String name, String description, BigDecimal price,
            Integer durationMinutes, String category, String pets, boolean active, boolean ignoreOpeningHours,
            OffsetDateTime createdAt, OffsetDateTime updatedAt) {}

    record ServiceInput(@NotBlank @Size(max=200) String name, @Size(max=4000) String description,
            @PositiveOrZero @Digits(integer=15, fraction=0) BigDecimal price,
            @NotNull @Positive @Digits(integer=10, fraction=0) BigDecimal durationMinutes,
            @Size(max=120) String category, @Size(max=250) String pets, Boolean ignoreOpeningHours) {
        int minutes() {
            try {
                return durationMinutes.intValueExact();
            } catch (ArithmeticException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST", "Thời lượng phải là số nguyên dương hợp lệ.");
            }
        }
    }

    record TaxRate(@NotNull @DecimalMin("0") @DecimalMax("100") @Digits(integer=3, fraction=2) BigDecimal taxRate) {}

    @GetMapping("/tax-rate")
    public TaxRate taxRate(HttpServletRequest request, @PathVariable UUID shopId) {
        owned(request, shopId, false);
        return new TaxRate(db.sql("SELECT tax_rate FROM shops WHERE id=:shop").param("shop", shopId)
                .query(BigDecimal.class).single());
    }

    @PatchMapping("/tax-rate")
    public TaxRate updateTaxRate(HttpServletRequest request, @PathVariable UUID shopId, @Valid @RequestBody TaxRate input) {
        owned(request, shopId, true);
        return new TaxRate(db.sql("UPDATE shops SET tax_rate=:rate WHERE id=:shop RETURNING tax_rate")
                .param("shop", shopId).param("rate", input.taxRate()).query(BigDecimal.class).single());
    }

    @GetMapping("/services")
    public List<Service> services(HttpServletRequest request, @PathVariable UUID shopId) {
        owned(request, shopId, false);
        return db.sql("SELECT " + COLUMNS + " FROM services WHERE shop_id=:shop ORDER BY created_at, id")
                .param("shop", shopId).query(Service.class).list();
    }

    @PostMapping("/services")
    @ResponseStatus(HttpStatus.CREATED)
    public Service create(HttpServletRequest request, @PathVariable UUID shopId, @Valid @RequestBody ServiceInput input) {
        owned(request, shopId, true);
        return bind(db.sql("""
                INSERT INTO services (shop_id,name,description,price,duration_minutes,category,species,ignore_opening_hours)
                VALUES (:shop,:name,:description,:price,:duration,:category,string_to_array(:pets, ', '),:ignoreHours)
                RETURNING
                """ + COLUMNS), shopId, input).query(Service.class).single();
    }

    @PatchMapping("/services/{serviceId}")
    public Service update(HttpServletRequest request, @PathVariable UUID shopId, @PathVariable UUID serviceId,
            @Valid @RequestBody ServiceInput input) {
        owned(request, shopId, true);
        return bind(db.sql("""
                UPDATE services SET name=:name, description=:description, price=:price, duration_minutes=:duration,
                    category=:category, species=string_to_array(:pets, ', '), ignore_opening_hours=:ignoreHours, updated_at=clock_timestamp()
                WHERE id=:service AND shop_id=:shop RETURNING
                """ + COLUMNS), shopId, input).param("service", serviceId).query(Service.class).optional()
                .orElseThrow(ShopCatalogController::missingService);
    }

    @PatchMapping("/services/{serviceId}/deactivate")
    public Service deactivate(HttpServletRequest request, @PathVariable UUID shopId, @PathVariable UUID serviceId) {
        return setAvailability(request, shopId, serviceId, false);
    }

    @PatchMapping("/services/{serviceId}/reactivate")
    public Service reactivate(HttpServletRequest request, @PathVariable UUID shopId, @PathVariable UUID serviceId) {
        return setAvailability(request, shopId, serviceId, true);
    }

    private Service setAvailability(HttpServletRequest request, UUID shopId, UUID serviceId, boolean active) {
        owned(request, shopId, true);
        return db.sql("""
                UPDATE services SET active=:active,
                    updated_at=CASE WHEN active <> :active THEN clock_timestamp() ELSE updated_at END
                WHERE id=:service AND shop_id=:shop RETURNING
                """ + COLUMNS).param("shop", shopId).param("service", serviceId).param("active", active)
                .query(Service.class).optional()
                .orElseThrow(ShopCatalogController::missingService);
    }

    private JdbcClient.StatementSpec bind(JdbcClient.StatementSpec statement, UUID shopId, ServiceInput input) {
        return statement.param("shop", shopId).param("name", input.name().strip())
                .param("description", input.description() == null ? null : input.description().strip())
                .param("price", input.price()).param("duration", input.minutes())
                .param("ignoreHours", Boolean.TRUE.equals(input.ignoreOpeningHours())).param("category", input.category()).param("pets", input.pets() == null ? "" : input.pets().strip());
    }

    private static ApiException missingService() {
        return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy dịch vụ của cửa hàng.");
    }
}
