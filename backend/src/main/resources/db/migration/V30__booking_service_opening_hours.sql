ALTER TABLE services ADD COLUMN ignore_opening_hours boolean NOT NULL DEFAULT false;
ALTER TABLE appointment_services ADD COLUMN ignore_opening_hours boolean NOT NULL DEFAULT false;

UPDATE services SET ignore_opening_hours = true
WHERE id IN ('00000000-0000-4000-8000-000000000418', '00000000-0000-4000-8000-000000000419');
UPDATE appointment_services i SET ignore_opening_hours = s.ignore_opening_hours
FROM services s WHERE s.id = i.service_id;
