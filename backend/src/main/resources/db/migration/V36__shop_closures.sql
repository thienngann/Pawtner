CREATE TABLE shop_closures (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    mode text NOT NULL CHECK (mode IN ('days', 'from-now')),
    start_date date,
    end_date date,
    start_at timestamptz NOT NULL,
    end_at timestamptz NOT NULL,
    reason text,
    created_at timestamptz NOT NULL DEFAULT now(),
    CHECK (end_at > start_at)
);

CREATE INDEX shop_closures_shop_range_idx ON shop_closures (shop_id, start_at, end_at);
