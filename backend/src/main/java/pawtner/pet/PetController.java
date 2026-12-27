package pawtner.pet;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.Validator;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import pawtner.common.ApiException;
import pawtner.notification.CurrentUserResolver;
import pawtner.shop.AppointmentEventService;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.JsonNode;

/** Handles the signed-in user's pets, medical history, and appointment completion. */
@RestController
@RequestMapping("/api")
@Transactional
public class PetController {
    private final JdbcClient db;
    private final ObjectMapper json;
    private final Validator validator;
    private final ObjectProvider<CurrentUserResolver> resolvers;
    private final AppointmentEventService events;

    public PetController(
            JdbcClient db,
            ObjectMapper json,
            Validator validator,
            ObjectProvider<CurrentUserResolver> resolvers,
            AppointmentEventService events) {
        this.db = db;
        this.json = json;
        this.validator = validator;
        this.resolvers = resolvers;
        this.events = events;
    }

    public record Profile(@NotBlank String name, String species, String breed, String sex,
            @PastOrPresent LocalDate birthDate, @Positive BigDecimal weightKg, Boolean neutered,
            String avatarUrl, String markings, String careNotes, String healthNotes, String allergies,
            Boolean shareBasic, Boolean shareCare, Boolean shareHealth, Boolean shareHistory) {}
    public enum Kind { VACCINATION, PARASITE, CONDITION, ALLERGY, WEIGHT, OBSERVATION, EXTERNAL }
    public record Entry(@NotNull Kind kind, @NotBlank String title, @NotNull @PastOrPresent LocalDate occurredOn,
            LocalDate reminderOn, String dose, @Positive BigDecimal weightKg, String clinic, String clinician,
            String notes, String medication, String instructions, Boolean active) {}
    public record Result(@NotBlank String performed, String findings, String notes, String medication, String instructions,
            String weight, JsonNode health) {}

    private UUID user(HttpServletRequest request) {
        var resolver = resolvers.getIfAvailable();
        if (resolver == null) throw new ApiException(HttpStatus.UNAUTHORIZED,"UNAUTHORIZED","Vui lòng đăng nhập.");
        return resolver.resolve(request, false);
    }

    private static ApiException missing() {
        return new ApiException(HttpStatus.NOT_FOUND,"NOT_FOUND","Không tìm thấy hồ sơ hoặc lịch hẹn.");
    }

    private static ApiException invalid(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST,"VALIDATION_ERROR",message);
    }

    private static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT,"CONFLICT",message);
    }

    private static final String PET = "profile || jsonb_build_object('id',id,'name',name)";
    private JsonNode owned(UUID uid, UUID id) {
        return db.sql("SELECT (" + PET + ")::text FROM pets WHERE user_id=? AND id=? FOR UPDATE")
            .params(uid,id).query(String.class).optional().map(json::readTree).orElseThrow(PetController::missing);
    }

    @GetMapping("/me/pets")
    public List<JsonNode> pets(HttpServletRequest request) {
        return db.sql("SELECT (" + PET + ")::text FROM pets WHERE user_id=? AND archived_at IS NULL ORDER BY name,id")
            .param(user(request)).query(String.class).list().stream().map(json::readTree).toList();
    }

    @GetMapping("/me/pets/{id}")
    public JsonNode pet(HttpServletRequest request,@PathVariable UUID id) {
        return owned(user(request),id);
    }

    @PostMapping("/me/pets")
    @ResponseStatus(HttpStatus.CREATED)
    public JsonNode create(HttpServletRequest request,@Valid @RequestBody Profile profile) {
        UUID uid=user(request);
        if (profile.species()==null || profile.species().isBlank()) throw invalid("Vui lòng nhập loài thú cưng.");
        UUID id=db.sql("INSERT INTO pets(user_id,name,profile) VALUES (?,?,CAST(? AS jsonb) - 'name') RETURNING id")
            .params(uid,profile.name(),json.writeValueAsString(profile)).query(UUID.class).single();
        return owned(uid,id);
    }

    private <T> T patch(JsonNode existing, Map<String,Object> changes, Class<T> type) {
        var fields=new LinkedHashMap<String,Object>();
        existing.properties().forEach(e -> fields.put(e.getKey(),e.getValue()));
        fields.remove("id");
        var allowed=Arrays.stream(type.getRecordComponents()).map(c -> c.getName()).toList();
        if (!allowed.containsAll(changes.keySet())) throw invalid("Trường cập nhật không hợp lệ.");
        fields.putAll(changes);
        T value;
        try { value=json.convertValue(fields,type); }
        catch (RuntimeException e) { throw invalid("Giá trị cập nhật không hợp lệ."); }
        if (!validator.validate(value).isEmpty()) throw invalid("Thông tin cập nhật không hợp lệ.");
        return value;
    }

    @PatchMapping("/me/pets/{id}")
    public JsonNode edit(HttpServletRequest request,@PathVariable UUID id,@RequestBody Map<String,Object> changes) {
        UUID uid=user(request);
        Profile profile=patch(owned(uid,id),changes,Profile.class);
        if (changes.containsKey("species") && (profile.species()==null || profile.species().isBlank()))
            throw invalid("Vui lòng nhập loài thú cưng.");
        db.sql("UPDATE pets SET name=?,profile=CAST(? AS jsonb) - 'name' WHERE id=?")
            .params(profile.name(),json.writeValueAsString(profile),id).update();
        return owned(uid,id);
    }

    @DeleteMapping("/me/pets/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void archive(HttpServletRequest request,@PathVariable UUID id) {
        owned(user(request),id);
        if (db.sql("SELECT EXISTS(SELECT FROM appointments WHERE pet_id=? AND status IN ('PENDING','CONFIRMED','RECEIVED','IN_PROGRESS'))")
                .param(id).query(Boolean.class).single()) throw conflict("Bé còn lịch hẹn đang mở.");
        db.sql("UPDATE pets SET archived_at=coalesce(archived_at,now()) WHERE id=?").param(id).update();
    }

    private static final String RECORD = "(details || jsonb_build_object('id',id))::text";

    @GetMapping("/me/pets/{id}/health-records")
    public List<JsonNode> records(HttpServletRequest request,@PathVariable UUID id) {
        owned(user(request),id);
        return db.sql("SELECT "+RECORD+" FROM pet_records WHERE pet_id=? AND kind <> 'EXTERNAL' ORDER BY occurred_on DESC,id")
            .param(id).query(String.class).list().stream().map(json::readTree).toList();
    }

    private void checkEntry(Entry entry,String collection) {
        if ((entry.kind()==Kind.EXTERNAL) != collection.equals("external-visits")) throw invalid("Sai loại bản ghi.");
        if (entry.kind()==Kind.WEIGHT && entry.weightKg()==null) throw invalid("Vui lòng nhập cân nặng.");
        if (entry.kind()==Kind.VACCINATION && (entry.dose()==null || entry.dose().isBlank())) throw invalid("Vui lòng nhập mũi tiêm.");
        if (entry.reminderOn()!=null && entry.reminderOn().isBefore(entry.occurredOn())) throw invalid("Ngày nhắc phải sau ngày thực hiện.");
    }

    @PostMapping("/me/pets/{id}/{collection:health-records|external-visits}")
    @ResponseStatus(HttpStatus.CREATED)
    public JsonNode addEntry(HttpServletRequest request,@PathVariable UUID id,@PathVariable String collection,@Valid @RequestBody Entry entry) {
        owned(user(request),id);
        checkEntry(entry,collection);
        return json.readTree(db.sql("INSERT INTO pet_records(pet_id,kind,occurred_on,details) VALUES(?,?,?,CAST(? AS jsonb)) RETURNING "+RECORD)
            .params(id,entry.kind().name(),entry.occurredOn(),json.writeValueAsString(entry)).query(String.class).single());
    }

    private JsonNode entry(UUID pet,UUID record,String collection) {
        return db.sql("SELECT "+RECORD+" FROM pet_records WHERE pet_id=? AND id=? AND (kind='EXTERNAL')=?")
            .params(pet,record,collection.equals("external-visits")).query(String.class).optional().map(json::readTree).orElseThrow(PetController::missing);
    }

    @PatchMapping("/me/pets/{id}/{collection:health-records|external-visits}/{record}")
    public JsonNode updateEntry(HttpServletRequest request,@PathVariable UUID id,@PathVariable String collection,
            @PathVariable UUID record,@RequestBody Map<String,Object> changes) {
        owned(user(request),id);
        Entry value=patch(entry(id,record,collection),changes,Entry.class);
        checkEntry(value,collection);
        return json.readTree(db.sql("UPDATE pet_records SET kind=?,occurred_on=?,details=CAST(? AS jsonb) WHERE id=? RETURNING "+RECORD)
            .params(value.kind().name(),value.occurredOn(),json.writeValueAsString(value),record).query(String.class).single());
    }

    @DeleteMapping("/me/pets/{id}/{collection:health-records|external-visits}/{record}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteEntry(HttpServletRequest request,@PathVariable UUID id,@PathVariable String collection,@PathVariable UUID record) {
        owned(user(request),id);
        entry(id,record,collection);
        db.sql("DELETE FROM pet_records WHERE id=?").param(record).update();
    }

    private List<JsonNode> history(UUID pet) {
        return db.sql("""
            SELECT item::text FROM (
                SELECT occurred_on AS day,id,details || jsonb_build_object('id',id,'source','EXTERNAL') AS item
                FROM pet_records WHERE pet_id=? AND kind='EXTERNAL'
                UNION ALL
                SELECT (a.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,a.id,
                    a.care_result || jsonb_build_object('source','APPOINTMENT','appointmentId',a.id,
                        'shopId',s.shop_id,'shopName',shop.name,'occurredOn',(a.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,
                        'service',coalesce((SELECT string_agg(i.name, ' · ' ORDER BY i.position)
                            FROM appointment_services i WHERE i.appointment_id=a.id), s.name))
                FROM appointments a JOIN services s ON s.id=a.service_id JOIN shops shop ON shop.id=s.shop_id
                WHERE a.pet_id=? AND a.status IN ('COMPLETED','RETURNED') AND a.care_result IS NOT NULL
            ) timeline ORDER BY day DESC,id
            """).params(pet,pet).query(String.class).list().stream().map(json::readTree).toList();
    }

    @GetMapping("/me/pets/{id}/history")
    public List<JsonNode> timeline(HttpServletRequest request,@PathVariable UUID id) {
        owned(user(request),id);
        return history(id);
    }

    private static final String VISIT = """
        FROM appointments a JOIN services v ON v.id=a.service_id JOIN shops s ON s.id=v.shop_id
        JOIN pets p ON p.id=a.pet_id WHERE a.id=? AND s.owner_id=?
        """;

    @GetMapping("/shop/appointments/{id}/pet")
    public Map<String,Object> shared(HttpServletRequest request,@PathVariable UUID id) {
        var row=db.sql("SELECT p.id,p.name,p.profile::text,a.booking_notes "+VISIT+" FOR SHARE OF p")
            .params(id,user(request)).query().listOfRows().stream().findFirst().orElseThrow(PetController::missing);
        var profile=json.readTree((String)row.get("profile"));
        var view=new LinkedHashMap<String,Object>();
        view.put("bookingNotes",row.get("booking_notes"));
        if (profile.path("shareBasic").asBoolean(false)) {
            view.put("name",row.get("name"));
            for (String key:List.of("species","breed","sex","birthDate","weightKg","neutered","avatarUrl","markings")) view.put(key,profile.get(key));
        }
        if (profile.path("shareCare").asBoolean(false)) view.put("careNotes",profile.get("careNotes"));
        if (profile.path("shareHealth").asBoolean(false)) {
            view.put("healthNotes",profile.get("healthNotes"));
            view.put("allergies",profile.get("allergies"));
            view.put("conditions",db.sql("SELECT details::text FROM pet_records WHERE pet_id=? AND kind IN ('CONDITION','ALLERGY') AND coalesce((details->>'active')::boolean,true) ORDER BY occurred_on DESC,id")
                .param(row.get("id")).query(String.class).list().stream().map(json::readTree).toList());
        }
        if (profile.path("shareHistory").asBoolean(false)) view.put("history",history((UUID)row.get("id")));
        return view;
    }

    private String validatedCareResult(JsonNode result) {
        if (result == null || result.isNull() || result.isEmpty()) {
            throw conflict("Kết quả chăm sóc không được để trống.");
        }
        String value = json.writeValueAsString(result);
        if (value == null || value.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 262144
                || value.toLowerCase(java.util.Locale.ROOT).contains(";base64,")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "BAD_REQUEST",
                    "Kết quả chăm sóc tối đa 256 KB và không được chứa tệp base64.");
        }
        return value;
    }

    @PutMapping("/shop/appointments/{id}/result")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void saveResult(HttpServletRequest request,@PathVariable UUID id,@RequestBody JsonNode result) {
        String status=db.sql("SELECT a.status "+VISIT+" FOR UPDATE OF a").params(id,user(request)).query(String.class).optional().orElseThrow(PetController::missing);
        if (!status.equals("IN_PROGRESS")) throw conflict("Chỉ nhập kết quả khi lịch đang thực hiện.");
        String payload = validatedCareResult(result);
        events.suppressDbTrigger();
        db.sql("UPDATE appointments SET care_result=CAST(? AS jsonb) WHERE id=?").params(payload,id).update();
    }

    /** Results store the weight as typed ("4", "4,2", "4.2 kg"); blank or unreadable values leave the profile alone. */
    private void copyWeightToProfile(UUID appointment) {
        db.sql("""
            UPDATE pets p SET weight=r.kg, profile=p.profile || jsonb_build_object('weightKg',r.kg)
            FROM (SELECT a.pet_id, round(replace(substring(a.care_result->>'weight'
                    FROM '^[[:space:]]*([0-9]{1,3}([.,][0-9]+){0,1})[[:space:]]*(kg){0,1}[[:space:]]*$'),',','.')::numeric,2) AS kg
                FROM appointments a WHERE a.id=?) r
            WHERE p.id=r.pet_id AND r.kg>0
            """).param(appointment).update();
    }

    @PostMapping("/shop/appointments/{id}/complete")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void complete(HttpServletRequest request, @PathVariable UUID id, @RequestBody(required = false) JsonNode result) {
        UUID ownerId = user(request);
        var row = db.sql("""
                SELECT a.status, a.care_result IS NOT NULL AS ready, p.name AS pet_name
                """ + VISIT + " FOR UPDATE OF a")
                .params(id, ownerId).query().listOfRows().stream().findFirst().orElseThrow(PetController::missing);
        String status = (String) row.get("status");
        String eventKey = "appointment:" + id + ":COMPLETED";
        if ("COMPLETED".equals(status) || "RETURNED".equals(status)) {
            events.deliverIfPending(eventKey);
            return;
        }
        if (!"IN_PROGRESS".equals(status)) {
            throw conflict("Cần hoàn tất kết quả chăm sóc trước khi kết thúc lịch.");
        }
        boolean hasResultPayload = result != null && !result.isNull();
        if (hasResultPayload) {
            String payload = validatedCareResult(result);
            events.suppressDbTrigger();
            db.sql("UPDATE appointments SET care_result=CAST(? AS jsonb), status='COMPLETED', completed_at=clock_timestamp() WHERE id=?")
                    .params(payload, id).update();
        } else {
            if (!Boolean.TRUE.equals(row.get("ready"))) {
                throw conflict("Cần hoàn tất kết quả chăm sóc trước khi kết thúc lịch.");
            }
            events.suppressDbTrigger();
            db.sql("UPDATE appointments SET status='COMPLETED', completed_at=clock_timestamp() WHERE id=?").param(id).update();
        }
        copyWeightToProfile(id);
        String petName = (String) row.get("pet_name");
        String message = "Lịch " + AppointmentEventService.shortCode(id) + " cho " + petName + " đã hoàn tất (IN_PROGRESS → COMPLETED).";
        events.recordAndDeliver(
                id,
                eventKey,
                "COMPLETED",
                ownerId,
                "Lịch hẹn đã hoàn tất",
                message,
                message,
                Map.of("fromStatus", "IN_PROGRESS", "toStatus", "COMPLETED"));
    }
}
