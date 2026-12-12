UPDATE reviews SET updated_at = created_at WHERE updated_at IS NULL;
ALTER TABLE reviews ALTER COLUMN updated_at SET DEFAULT now(), ALTER COLUMN updated_at SET NOT NULL;

CREATE OR REPLACE VIEW verified_shop_reviews AS
    SELECT r.* FROM reviews r
    JOIN appointments a ON a.id=r.appointment_id AND a.user_id=r.user_id AND a.status='COMPLETED'
    JOIN services v ON v.id=a.service_id AND v.shop_id=r.shop_id;

CREATE INDEX appointment_services_service_idx ON appointment_services(service_id);
