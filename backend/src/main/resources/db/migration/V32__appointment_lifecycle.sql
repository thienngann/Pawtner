ALTER TABLE appointments
    ADD COLUMN proposed_at timestamptz,
    ADD COLUMN reschedule_status text CHECK (reschedule_status IN ('PROPOSED','ACCEPTED','DECLINED'));
ALTER TABLE appointment_event_outbox ALTER COLUMN actor_id DROP NOT NULL;
ALTER TABLE appointments ADD CONSTRAINT care_result_size_and_encoding
    CHECK (care_result IS NULL OR (octet_length(care_result::text) <= 262144
        AND lower(care_result::text) NOT LIKE '%;base64,%')) NOT VALID;
