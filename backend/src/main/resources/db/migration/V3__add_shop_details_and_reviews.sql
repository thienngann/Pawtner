ALTER TABLE shops
    ADD COLUMN address TEXT,
    ADD COLUMN phone TEXT,
    ADD COLUMN opening_hours TEXT,
    ADD COLUMN image_url TEXT,
    ADD COLUMN category TEXT,
    ADD COLUMN description TEXT;

ALTER TABLE services
    ADD COLUMN duration_minutes INTEGER CHECK (duration_minutes > 0);

CREATE TABLE reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id UUID NOT NULL REFERENCES shops (id),
    user_id UUID NOT NULL REFERENCES users (id),
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX reviews_shop_created_at_idx ON reviews (shop_id, created_at DESC, id);
CREATE INDEX reviews_user_id_idx ON reviews (user_id);
