ALTER TABLE appointments ADD COLUMN completed_at timestamptz;
UPDATE appointments SET completed_at = scheduled_at WHERE status = 'COMPLETED' AND completed_at IS NULL;
ALTER TABLE shops ADD COLUMN tax_rate numeric(5,2) NOT NULL DEFAULT 0 CHECK (tax_rate BETWEEN 0 AND 100);

CREATE FUNCTION set_appointment_completed_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.status = 'COMPLETED' AND NEW.completed_at IS NULL THEN
        IF TG_OP = 'INSERT' THEN
            NEW.completed_at := NEW.scheduled_at;
        ELSE
            NEW.completed_at := clock_timestamp();
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
CREATE TRIGGER appointment_completed_at BEFORE INSERT OR UPDATE OF status ON appointments
FOR EACH ROW EXECUTE FUNCTION set_appointment_completed_at();
