CREATE TABLE content_moderations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    target_type TEXT NOT NULL CHECK (target_type IN ('POST', 'COMMENT', 'ACCOUNT', 'SHOP')),
    target_id UUID NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'KEEP', 'REMOVE', 'REVISE')),
    decision_note TEXT,
    revise_deadline TIMESTAMPTZ,
    revised_at TIMESTAMPTZ,
    account_locked BOOLEAN NOT NULL DEFAULT FALSE,
    decided_by UUID REFERENCES users(id),
    decided_at TIMESTAMPTZ,
    current_cycle INTEGER NOT NULL DEFAULT 1 CHECK (current_cycle >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (target_type, target_id),
    CHECK (
        (status = 'PENDING' AND decided_by IS NULL AND decided_at IS NULL AND revise_deadline IS NULL AND revised_at IS NULL)
        OR (status IN ('KEEP', 'REMOVE') AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND revise_deadline IS NULL AND revised_at IS NULL)
        OR (status = 'REVISE' AND target_type = 'POST' AND decided_by IS NOT NULL AND decided_at IS NOT NULL AND revise_deadline IS NOT NULL)
    )
);

CREATE INDEX content_moderations_queue_idx
    ON content_moderations (status, target_type, updated_at DESC, id);

CREATE TABLE content_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    moderation_id UUID NOT NULL REFERENCES content_moderations(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('POST', 'COMMENT', 'ACCOUNT', 'SHOP')),
    target_id UUID NOT NULL,
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reason TEXT NOT NULL,
    details TEXT NOT NULL DEFAULT '',
    cycle INTEGER NOT NULL DEFAULT 1 CHECK (cycle >= 1),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX content_reports_moderation_idx
    ON content_reports (moderation_id, created_at DESC, id DESC);
CREATE INDEX content_reports_reporter_idx
    ON content_reports (reporter_id, created_at DESC, id DESC);
CREATE UNIQUE INDEX content_reports_unique_per_cycle
    ON content_reports (target_type, target_id, reporter_id, cycle);

CREATE OR REPLACE VIEW public_shops AS
    SELECT s.id,
           s.owner_id,
           s.name,
           s.address,
           s.phone,
           s.opening_hours,
           s.image_url,
           s.category,
           s.description,
           s.approved_at,
           s.activated_at,
           s.deactivated_at,
           s.bookings_paused,
           s.area,
           s.latitude,
           s.longitude,
           NOT s.bookings_paused AS accepting_bookings,
           EXISTS(SELECT FROM shop_weekly_hours h
                  WHERE h.shop_id=s.id AND (
                      (h.iso_day=extract(isodow FROM t.local_now) AND t.local_now::time>=h.opens
                           AND (h.closes<=h.opens OR t.local_now::time<h.closes))
                      OR (h.iso_day=extract(isodow FROM t.local_now - interval '1 day')
                           AND h.closes<=h.opens AND t.local_now::time<h.closes))) AS open_now,
           round(stats.score,1) AS average_rating,
           stats.score AS rating_exact,
           stats.review_count
    FROM shops s
    CROSS JOIN (SELECT now() AT TIME ZONE 'Asia/Ho_Chi_Minh' AS local_now) t
    CROSS JOIN LATERAL (SELECT avg(rating) score,count(*) review_count
                        FROM verified_shop_reviews WHERE shop_id=s.id) stats
    WHERE s.approved_at IS NOT NULL
      AND s.activated_at <= now()
      AND s.deactivated_at IS NULL
      AND NOT EXISTS (
          SELECT 1 FROM content_moderations m
          WHERE m.target_type = 'SHOP' AND m.target_id = s.id AND m.status = 'REMOVE'
      )
      AND NOT EXISTS (
          SELECT 1 FROM content_moderations m
          WHERE m.target_type = 'ACCOUNT' AND m.target_id = s.owner_id AND m.status = 'REMOVE'
      );
