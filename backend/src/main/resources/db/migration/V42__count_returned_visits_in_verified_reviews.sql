-- A returned pet's visit is still a completed service, so its review stays verified.
CREATE OR REPLACE VIEW verified_shop_reviews AS
    SELECT r.* FROM reviews r
    JOIN appointments a ON a.id=r.appointment_id AND a.user_id=r.user_id AND a.status IN ('COMPLETED','RETURNED')
    JOIN services v ON v.id=a.service_id AND v.shop_id=r.shop_id;
