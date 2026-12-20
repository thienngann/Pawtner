ALTER TABLE services
    ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(),
    ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE reviews
    ADD COLUMN updated_at timestamptz,
    ADD COLUMN reply text,
    ADD COLUMN replied_at timestamptz,
    ADD COLUMN reply_updated_at timestamptz,
    ADD CHECK (
        (reply IS NULL AND replied_at IS NULL AND reply_updated_at IS NULL)
        OR (reply IS NOT NULL AND btrim(reply) <> '' AND replied_at IS NOT NULL AND reply_updated_at IS NOT NULL)
    );

ALTER TABLE appointments
    ADD COLUMN contact_name text,
    ADD COLUMN contact_phone text,
    ADD COLUMN cancellation_reason text,
    ADD COLUMN cancellation_message text,
    ADD COLUMN suggested_slot text,
    ADD COLUMN reschedule_reason text;

CREATE TABLE appointment_services (
    appointment_id uuid NOT NULL REFERENCES appointments(id),
    service_id uuid NOT NULL REFERENCES services(id),
    position integer NOT NULL CHECK (position >= 0),
    name text NOT NULL,
    price numeric CHECK (price >= 0),
    duration_minutes integer CHECK (duration_minutes > 0),
    PRIMARY KEY (appointment_id, service_id),
    UNIQUE (appointment_id, position)
);

INSERT INTO appointment_services (appointment_id, service_id, position, name, price, duration_minutes)
SELECT a.id, s.id, 0, s.name, s.price, s.duration_minutes
FROM appointments a JOIN services s ON s.id = a.service_id;
