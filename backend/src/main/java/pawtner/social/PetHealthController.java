package pawtner.social;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;

@RestController
@RequestMapping("/api/pets/{petId}/health")
public class PetHealthController {
    private final JdbcClient jdbc;
    private final CurrentUserAccess currentUser;
    private final SocialService social;

    public PetHealthController(JdbcClient jdbc, CurrentUserAccess currentUser, SocialService social) {
        this.jdbc = jdbc; this.currentUser = currentUser; this.social = social;
    }

    public record RecordBody(@NotBlank @Pattern(regexp = "Tiêm chủng|Tẩy giun|Khám bệnh") String category,
            @NotBlank @Size(max = 200) String title, @NotNull LocalDate date, LocalDate reminder,
            @Size(max = 200) String clinic, @Size(max = 120) String doctor,
            @Size(max = 4000) String notes, @Size(max = 255) String attachmentName) {}
    public record HealthRecord(UUID id, String category, String title, LocalDate date, LocalDate reminder,
            String clinic, String doctor, String notes, String attachmentName) {}

    @GetMapping
    public List<HealthRecord> list(HttpServletRequest request, @PathVariable UUID petId) {
        requireReadable(currentUser.require(request), petId);
        return jdbc.sql("""
                SELECT id, category, title, performed_on, reminder_on, clinic, doctor, notes, attachment_name
                FROM pet_health_records WHERE pet_id = :pet ORDER BY performed_on DESC, id
                """).param("pet", petId).query(PetHealthController::map).list();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public HealthRecord create(HttpServletRequest request, @PathVariable UUID petId,
            @Valid @RequestBody RecordBody body) {
        UUID user = currentUser.require(request);
        requireOwner(user, petId);
        UUID id = jdbc.sql("""
                INSERT INTO pet_health_records (pet_id, category, title, performed_on, reminder_on, clinic, doctor, notes, attachment_name)
                VALUES (:pet, :category, :title, :date, :reminder, :clinic, :doctor, :notes, :attachment)
                RETURNING id
                """).param("pet", petId).param("category", body.category()).param("title", body.title().trim())
                .param("date", body.date()).param("reminder", body.reminder()).param("clinic", safe(body.clinic()))
                .param("doctor", body.doctor()).param("notes", body.notes()).param("attachment", body.attachmentName())
                .query(UUID.class).single();
        return byId(petId, id);
    }

    @PutMapping("/{recordId}")
    public HealthRecord update(HttpServletRequest request, @PathVariable UUID petId, @PathVariable UUID recordId,
            @Valid @RequestBody RecordBody body) {
        requireOwner(currentUser.require(request), petId);
        int updated = jdbc.sql("""
                UPDATE pet_health_records SET category = :category, title = :title, performed_on = :date,
                    reminder_on = :reminder, clinic = :clinic, doctor = :doctor, notes = :notes,
                    attachment_name = :attachment WHERE id = :id AND pet_id = :pet
                """).param("category", body.category()).param("title", body.title().trim()).param("date", body.date())
                .param("reminder", body.reminder()).param("clinic", safe(body.clinic())).param("doctor", body.doctor())
                .param("notes", body.notes()).param("attachment", body.attachmentName())
                .param("id", recordId).param("pet", petId).update();
        if (updated == 0) throw notFound();
        return byId(petId, recordId);
    }

    @DeleteMapping("/{recordId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(HttpServletRequest request, @PathVariable UUID petId, @PathVariable UUID recordId) {
        requireOwner(currentUser.require(request), petId);
        int deleted = jdbc.sql("DELETE FROM pet_health_records WHERE id = :id AND pet_id = :pet")
                .param("id", recordId).param("pet", petId).update();
        if (deleted == 0) throw notFound();
    }

    private void requireReadable(UUID viewer, UUID petId) {
        UUID owner = ownerId(petId);
        boolean allowed = viewer.equals(owner)
                || social.canView(viewer, owner, social.privacy(owner).pets())
                || (!social.isBlockedBetween(viewer, owner) && social.hasAppointmentAccessForPet(viewer, petId));
        if (!allowed) throw notFound();
    }

    private void requireOwner(UUID userId, UUID petId) {
        if (!ownerId(petId).equals(userId)) throw notFound();
    }

    private UUID ownerId(UUID petId) {
        return jdbc.sql("SELECT user_id FROM pets WHERE id = :id").param("id", petId)
                .query(UUID.class).optional().orElseThrow(PetHealthController::notFound);
    }

    private HealthRecord byId(UUID petId, UUID recordId) {
        return jdbc.sql("""
                SELECT id, category, title, performed_on, reminder_on, clinic, doctor, notes, attachment_name
                FROM pet_health_records WHERE pet_id = :pet AND id = :id
                """).param("pet", petId).param("id", recordId).query(PetHealthController::map).optional()
                .orElseThrow(PetHealthController::notFound);
    }

    private static HealthRecord map(java.sql.ResultSet row, int n) throws java.sql.SQLException {
        return new HealthRecord(row.getObject("id", UUID.class), row.getString("category"), row.getString("title"),
                row.getObject("performed_on", LocalDate.class), row.getObject("reminder_on", LocalDate.class),
                row.getString("clinic"), row.getString("doctor"), row.getString("notes"), row.getString("attachment_name"));
    }
    private static String safe(String value) { return value == null ? "" : value.trim(); }
    private static ApiException notFound() { return new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "Không tìm thấy hồ sơ sức khỏe."); }
}
