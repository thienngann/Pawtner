ALTER TABLE shops ADD COLUMN contact_email text,
    ADD COLUMN photos_replaced boolean NOT NULL DEFAULT false;

CREATE TABLE shop_applications (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    applicant_id uuid NOT NULL REFERENCES users(id),
    details jsonb NOT NULL CHECK (jsonb_typeof(details) = 'object'),
    status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    shop_id uuid UNIQUE REFERENCES shops(id),
    submitted_at timestamptz NOT NULL DEFAULT now(),
    reviewed_by uuid REFERENCES users(id),
    reviewed_at timestamptz,
    review_note text,
    CHECK ((status = 'APPROVED') = (shop_id IS NOT NULL)),
    CHECK ((status = 'PENDING' AND reviewed_at IS NULL AND reviewed_by IS NULL)
        OR (status <> 'PENDING' AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL))
);

CREATE UNIQUE INDEX shop_applications_one_active ON shop_applications(applicant_id)
    WHERE status IN ('PENDING', 'APPROVED');
CREATE INDEX shop_applications_history ON shop_applications(applicant_id, submitted_at DESC, id);

CREATE TABLE shop_update_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id uuid NOT NULL REFERENCES shops(id),
    submitted_by uuid NOT NULL REFERENCES users(id),
    previous jsonb NOT NULL CHECK (jsonb_typeof(previous) = 'object'),
    proposed jsonb NOT NULL CHECK (jsonb_typeof(proposed) = 'object'),
    status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'SUPERSEDED')),
    submitted_at timestamptz NOT NULL DEFAULT now(),
    reviewed_by uuid REFERENCES users(id),
    reviewed_at timestamptz,
    review_note text,
    CHECK ((status = 'PENDING' AND reviewed_at IS NULL AND reviewed_by IS NULL)
        OR (status = 'SUPERSEDED' AND reviewed_at IS NOT NULL AND reviewed_by IS NULL)
        OR (status IN ('APPROVED', 'REJECTED') AND reviewed_at IS NOT NULL AND reviewed_by IS NOT NULL))
);

CREATE UNIQUE INDEX shop_update_requests_one_pending ON shop_update_requests(shop_id) WHERE status = 'PENDING';
CREATE INDEX shop_update_requests_history ON shop_update_requests(shop_id, submitted_at DESC, id);

CREATE TABLE shop_media (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    application_id uuid REFERENCES shop_applications(id),
    update_request_id uuid REFERENCES shop_update_requests(id),
    shop_id uuid REFERENCES shops(id),
    kind text NOT NULL CHECK (kind IN ('LICENSE', 'PHOTO')),
    filename text NOT NULL,
    content_type text NOT NULL CHECK (content_type IN ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')),
    content bytea NOT NULL CHECK (octet_length(content) BETWEEN 1 AND 5242880),
    position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
    CHECK (num_nonnulls(application_id, update_request_id, shop_id) = 1),
    CHECK (kind <> 'LICENSE' OR shop_id IS NULL),
    CHECK (update_request_id IS NULL OR kind = 'LICENSE'),
    CHECK (kind <> 'PHOTO' OR content_type <> 'application/pdf'),
    UNIQUE (application_id, kind, position),
    UNIQUE (shop_id, kind, position),
    UNIQUE (update_request_id, kind, position)
);

CREATE UNIQUE INDEX shop_media_one_license ON shop_media(application_id) WHERE kind = 'LICENSE';
