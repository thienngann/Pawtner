-- The registration workflow publishes approved fields to shops and services.
-- Pending revisions stay in the registration module until they are approved.
ALTER TABLE shops
    ADD COLUMN approved_at timestamptz,
    ADD COLUMN activated_at timestamptz,
    ADD COLUMN deactivated_at timestamptz,
    ADD COLUMN bookings_paused boolean NOT NULL DEFAULT false,
    ADD COLUMN area text,
    ADD COLUMN latitude double precision CHECK(latitude BETWEEN -90 AND 90),
    ADD COLUMN longitude double precision CHECK(longitude BETWEEN -180 AND 180),
    ADD CHECK ((latitude IS NULL) = (longitude IS NULL)),
    ADD CHECK (activated_at IS NULL OR (approved_at IS NOT NULL AND activated_at >= approved_at));
CREATE INDEX shops_public_location ON shops(latitude,longitude)
    WHERE approved_at IS NOT NULL AND activated_at IS NOT NULL AND deactivated_at IS NULL;

CREATE TABLE shop_weekly_hours (
    shop_id uuid NOT NULL REFERENCES shops(id),
    iso_day smallint NOT NULL CHECK (iso_day BETWEEN 1 AND 7),
    opens time NOT NULL,
    closes time NOT NULL,
    PRIMARY KEY(shop_id,iso_day,opens)
);
ALTER TABLE services
    ADD COLUMN active boolean NOT NULL DEFAULT true,
    ADD COLUMN category text,
    ADD COLUMN species text[] NOT NULL DEFAULT '{}',
    ALTER COLUMN price DROP NOT NULL,
    ALTER COLUMN price DROP DEFAULT;
ALTER TABLE reviews ADD COLUMN appointment_id uuid UNIQUE REFERENCES appointments(id);
CREATE VIEW verified_shop_reviews AS
    SELECT r.* FROM reviews r
    JOIN appointments a ON a.id=r.appointment_id AND a.user_id=r.user_id AND a.status='COMPLETED'
    JOIN services v ON v.id=a.service_id AND v.shop_id=r.shop_id;

CREATE TABLE saved_places (
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shop_id uuid NOT NULL REFERENCES shops(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY(user_id,shop_id)
);
CREATE INDEX saved_places_user_order ON saved_places(user_id,created_at DESC,shop_id);

CREATE VIEW public_shops AS
    SELECT s.*, NOT s.bookings_paused AS accepting_bookings,
        EXISTS(SELECT FROM shop_weekly_hours h
               WHERE h.shop_id=s.id AND (
                   (h.iso_day=extract(isodow FROM t.local_now) AND t.local_now::time>=h.opens
                        AND (h.closes<=h.opens OR t.local_now::time<h.closes))
                   OR (h.iso_day=extract(isodow FROM t.local_now - interval '1 day')
                        AND h.closes<=h.opens AND t.local_now::time<h.closes))) AS open_now,
        round(stats.score,1) AS average_rating, stats.score AS rating_exact, stats.review_count
    FROM shops s
    CROSS JOIN (SELECT now() AT TIME ZONE 'Asia/Ho_Chi_Minh' AS local_now) t
    CROSS JOIN LATERAL (SELECT avg(rating) score,count(*) review_count
                        FROM verified_shop_reviews WHERE shop_id=s.id) stats
    WHERE s.approved_at IS NOT NULL AND s.activated_at <= now() AND s.deactivated_at IS NULL;
