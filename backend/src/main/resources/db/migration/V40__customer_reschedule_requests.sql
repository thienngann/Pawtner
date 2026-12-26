ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS requested_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS customer_reschedule_reason TEXT,
    ADD COLUMN IF NOT EXISTS customer_reschedule_status VARCHAR(32);
