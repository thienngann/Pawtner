CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('USER', 'SHOP_OWNER', 'ADMIN')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users (id),
    name TEXT NOT NULL,
    UNIQUE (user_id, id)
);

CREATE TABLE shops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES users (id),
    name TEXT NOT NULL
);

CREATE TABLE services (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    shop_id UUID NOT NULL REFERENCES shops (id),
    name TEXT NOT NULL
);

CREATE TABLE appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users (id),
    pet_id UUID NOT NULL,
    service_id UUID NOT NULL REFERENCES services (id),
    status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
    scheduled_at TIMESTAMPTZ NOT NULL,
    FOREIGN KEY (user_id, pet_id) REFERENCES pets (user_id, id)
);

CREATE INDEX shops_owner_id_idx ON shops (owner_id);
CREATE INDEX services_shop_id_idx ON services (shop_id);
CREATE INDEX appointments_user_scheduled_at_idx ON appointments (user_id, scheduled_at);
CREATE INDEX appointments_user_pet_idx ON appointments (user_id, pet_id);
CREATE INDEX appointments_service_scheduled_at_idx ON appointments (service_id, scheduled_at);
