package pawtner.social;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.DecimalMin;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;

@RestController("socialPetController")
@RequestMapping("/api/pets")
public class PetController {
    private final JdbcClient jdbc;
    private final CurrentUserAccess currentUser;
    private final SocialService social;

    public PetController(JdbcClient jdbc, CurrentUserAccess currentUser, SocialService social) {
        this.jdbc = jdbc; this.currentUser = currentUser; this.social = social;
    }

    public record PetBody(@NotBlank @Size(max = 100) String name, @Size(max = 60) String species,
            @Size(max = 100) String breed, @DecimalMin("0.0") BigDecimal weight, @Size(max = 30) String sex,
            LocalDate birthDate, Boolean neutered, @Size(max = 4000) String personality,
            @Size(max = 4000) String history, @Size(max = 3_000_000) String photoUrl) {}
    public record Pet(UUID id, UUID ownerId, String name, String species, String breed, BigDecimal weight,
            String sex, LocalDate birthDate, Boolean neutered, String personality, String history, String photoUrl) {}

    @GetMapping
    public List<Pet> mine(HttpServletRequest request) {
        return list(currentUser.require(request));
    }

    @GetMapping("/{id}")
    public Pet detail(HttpServletRequest request, @PathVariable UUID id) {
        UUID viewer = currentUser.require(request);
        Pet pet = byId(id);
        boolean allowed = pet.ownerId().equals(viewer)
                || social.canView(viewer, pet.ownerId(), social.privacy(pet.ownerId()).pets())
                || (!social.isBlockedBetween(viewer, pet.ownerId()) && social.hasAppointmentAccessForPet(viewer, id));
        if (!allowed) throw notFound();
        return pet;
    }

    @GetMapping("/owner/{ownerId}")
    public List<Pet> ownerPets(HttpServletRequest request, @PathVariable UUID ownerId) {
        UUID viewer = currentUser.require(request);
        social.ensureAccount(ownerId);
        if (social.canView(viewer, ownerId, social.privacy(ownerId).pets())) return list(ownerId);
        if (social.isBlockedBetween(viewer, ownerId)) return List.of();
        var bookedIds = social.bookedPetIdsForShopOwner(viewer, ownerId);
        if (bookedIds.isEmpty()) return List.of();
        return list(ownerId).stream().filter(p -> bookedIds.contains(p.id())).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Pet create(HttpServletRequest request, @Valid @RequestBody PetBody body) {
        UUID owner = currentUser.require(request);
        return jdbc.sql("""
                INSERT INTO pets (user_id, name, species, breed, weight, sex, birth_date, neutered, personality, history, photo_url)
                VALUES (:owner, :name, :species, :breed, :weight, :sex, :birth, :neutered, :personality, :history, :photo)
                RETURNING id, user_id, name, species, breed, weight, sex, birth_date, neutered, personality, history, photo_url
                """).param("owner", owner).param("name", body.name().trim()).param("species", safe(body.species()))
                .param("breed", safe(body.breed())).param("weight", body.weight()).param("sex", safe(body.sex()))
                .param("birth", body.birthDate()).param("neutered", body.neutered())
                .param("personality", safe(body.personality())).param("history", safe(body.history()))
                .param("photo", body.photoUrl()).query(PetController::map).single();
    }

    @PutMapping("/{id}")
    public Pet update(HttpServletRequest request, @PathVariable UUID id, @Valid @RequestBody PetBody body) {
        UUID owner = currentUser.require(request);
        return jdbc.sql("""
                UPDATE pets SET name = :name, species = :species, breed = :breed, weight = :weight, sex = :sex,
                    birth_date = :birth, neutered = :neutered, personality = :personality, history = :history, photo_url = :photo
                WHERE id = :id AND user_id = :owner
                RETURNING id, user_id, name, species, breed, weight, sex, birth_date, neutered, personality, history, photo_url
                """).param("name", body.name().trim()).param("species", safe(body.species())).param("breed", safe(body.breed()))
                .param("weight", body.weight()).param("sex", safe(body.sex())).param("birth", body.birthDate())
                .param("neutered", body.neutered()).param("personality", safe(body.personality()))
                .param("history", safe(body.history())).param("photo", body.photoUrl()).param("id", id).param("owner", owner)
                .query(PetController::map).optional().orElseThrow(PetController::notFound);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(HttpServletRequest request, @PathVariable UUID id) {
        int deleted = jdbc.sql("DELETE FROM pets WHERE id = :id AND user_id = :owner")
                .param("id", id).param("owner", currentUser.require(request)).update();
        if (deleted == 0) throw notFound();
    }

    private List<Pet> list(UUID owner) {
        return jdbc.sql("SELECT id, user_id, name, species, breed, weight, sex, birth_date, neutered, personality, history, photo_url FROM pets WHERE user_id = :owner ORDER BY name, id")
                .param("owner", owner).query(PetController::map).list();
    }

    private Pet byId(UUID id) {
        return jdbc.sql("SELECT id, user_id, name, species, breed, weight, sex, birth_date, neutered, personality, history, photo_url FROM pets WHERE id = :id")
                .param("id", id).query(PetController::map).optional()
                .orElseThrow(PetController::notFound);
    }

    private static Pet map(java.sql.ResultSet row, int n) throws java.sql.SQLException {
        return new Pet(row.getObject("id", UUID.class), row.getObject("user_id", UUID.class), row.getString("name"),
                row.getString("species"), row.getString("breed"), row.getBigDecimal("weight"), row.getString("sex"),
                row.getObject("birth_date", LocalDate.class), (Boolean) row.getObject("neutered"),
                row.getString("personality"), row.getString("history"), row.getString("photo_url"));
    }
    private static String safe(String value) { return value == null ? "" : value.trim(); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy hồ sơ thú cưng."); }
}
