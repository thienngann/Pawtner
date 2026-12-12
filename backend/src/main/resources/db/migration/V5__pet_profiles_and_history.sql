ALTER TABLE pets
    ADD COLUMN profile jsonb NOT NULL DEFAULT '{}',
    ADD COLUMN archived_at timestamptz;
CREATE INDEX pets_owner_active ON pets(user_id, name, id) WHERE archived_at IS NULL;

CREATE TABLE pet_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    pet_id uuid NOT NULL REFERENCES pets(id),
    kind text NOT NULL CHECK (kind IN ('VACCINATION','PARASITE','CONDITION','ALLERGY','WEIGHT','OBSERVATION','EXTERNAL')),
    occurred_on date NOT NULL,
    details jsonb NOT NULL
);
CREATE INDEX pet_records_timeline ON pet_records(pet_id, occurred_on DESC, id);

ALTER TABLE appointments
    DROP CONSTRAINT appointments_status_check,
    ADD CHECK (status IN ('PENDING','CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED',
        'REJECTED_BY_SHOP','CANCELLED_BY_CUSTOMER','CANCELLED_BY_SHOP','NO_SHOW','EXPIRED')),
    ADD COLUMN care_result jsonb,
    ADD COLUMN booking_notes text;

-- A database-level hook also covers changes made by the booking module and expiry jobs.
CREATE FUNCTION notify_appointment_update() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    changed_fields text;
    recipient uuid;
    inbox_id uuid;
BEGIN
    IF NEW IS NOT DISTINCT FROM OLD THEN RETURN NEW; END IF;
    SELECT string_agg(CASE field.key
        WHEN 'status' THEN 'trạng thái (' || OLD.status || ' → ' || NEW.status || ')'
        WHEN 'scheduled_at' THEN 'giờ hẹn (' || to_char(OLD.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM HH24:MI')
            || ' → ' || to_char(NEW.scheduled_at AT TIME ZONE 'Asia/Ho_Chi_Minh','DD/MM HH24:MI') || ')'
        WHEN 'care_result' THEN 'kết quả chăm sóc'
        WHEN 'booking_notes' THEN 'ghi chú'
        WHEN 'service_id' THEN 'dịch vụ'
        WHEN 'pet_id' THEN 'thú cưng'
        ELSE field.key END, ', ' ORDER BY field.key)
    INTO changed_fields FROM jsonb_each(to_jsonb(NEW)) field
    WHERE field.value IS DISTINCT FROM (to_jsonb(OLD) -> field.key);
    FOR recipient IN
        SELECT NEW.user_id UNION SELECT OLD.user_id UNION
        SELECT s.owner_id FROM shops s JOIN services v ON v.shop_id=s.id
        WHERE v.id IN (OLD.service_id, NEW.service_id)
    LOOP
        INSERT INTO notifications(user_id,type,title,body,data)
        VALUES (recipient,'BOOKING','Lịch hẹn đã cập nhật',
            'Lịch ' || NEW.id || ' đã cập nhật ' || changed_fields || '.',
            jsonb_build_object('appointmentId',NEW.id)) RETURNING id INTO inbox_id;
        PERFORM pg_notify('pawtner_appointment_inbox',inbox_id::text);
    END LOOP;
    RETURN NEW;
END $$;
CREATE TRIGGER appointment_update_inbox AFTER UPDATE ON appointments
FOR EACH ROW EXECUTE FUNCTION notify_appointment_update();
