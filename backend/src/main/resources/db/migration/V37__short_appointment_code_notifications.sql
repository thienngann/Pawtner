CREATE OR REPLACE FUNCTION notify_appointment_update() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    changed_fields text;
    recipient uuid;
    inbox_id uuid;
BEGIN
    IF current_setting('pawtner.skip_appointment_trigger', true) = 'on' THEN
        RETURN NEW;
    END IF;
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
        INSERT INTO notifications(user_id,type,title,body,url,data)
        VALUES (recipient,'BOOKING','Lịch hẹn đã cập nhật',
            'Lịch #' || upper(right(NEW.id::text, 6)) || ' đã cập nhật ' || changed_fields || '.',
            '/booking?appointment=' || NEW.id,
            jsonb_build_object('appointmentId',NEW.id)) RETURNING id INTO inbox_id;
        PERFORM pg_notify('pawtner_appointment_inbox',inbox_id::text);
    END LOOP;
    RETURN NEW;
END $$;

UPDATE notifications
SET body = replace(
    replace(body, '#' || (data->>'appointmentId'), '#' || upper(right(data->>'appointmentId', 6))),
    data->>'appointmentId',
    '#' || upper(right(data->>'appointmentId', 6))
)
WHERE type = 'BOOKING'
  AND coalesce(data->>'appointmentId', '') <> ''
  AND body LIKE '%' || (data->>'appointmentId') || '%';
