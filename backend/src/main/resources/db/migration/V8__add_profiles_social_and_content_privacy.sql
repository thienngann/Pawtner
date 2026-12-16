ALTER TABLE users
    ADD COLUMN avatar_url TEXT,
    ADD COLUMN birthday DATE,
    ADD COLUMN gender TEXT NOT NULL DEFAULT 'Không muốn tiết lộ',
    ADD COLUMN bio VARCHAR(160) NOT NULL DEFAULT '',
    ADD COLUMN phone TEXT,
    ADD COLUMN posts_visibility TEXT NOT NULL DEFAULT 'FRIENDS_ONLY'
        CHECK (posts_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE')),
    ADD COLUMN pets_visibility TEXT NOT NULL DEFAULT 'PRIVATE'
        CHECK (pets_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE'));

ALTER TABLE pets
    ADD COLUMN species TEXT NOT NULL DEFAULT '',
    ADD COLUMN breed TEXT NOT NULL DEFAULT '',
    ADD COLUMN weight NUMERIC(6, 2) CHECK (weight >= 0),
    ADD COLUMN sex TEXT NOT NULL DEFAULT '',
    ADD COLUMN birth_date DATE,
    ADD COLUMN neutered BOOLEAN,
    ADD COLUMN personality TEXT NOT NULL DEFAULT '',
    ADD COLUMN history TEXT NOT NULL DEFAULT '',
    ADD COLUMN photo_url TEXT;

CREATE TABLE friend_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    note TEXT,
    status TEXT NOT NULL DEFAULT 'PENDING'
        CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (requester_id <> recipient_id)
);

CREATE UNIQUE INDEX friend_requests_one_pending_pair_idx
    ON friend_requests (LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id))
    WHERE status = 'PENDING';
CREATE INDEX friend_requests_inbox_idx ON friend_requests (recipient_id, created_at DESC) WHERE status = 'PENDING';
CREATE INDEX friend_requests_outbox_idx ON friend_requests (requester_id, created_at DESC) WHERE status = 'PENDING';

CREATE TABLE friendships (
    user_low_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    user_high_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_low_id, user_high_id),
    CHECK (user_low_id < user_high_id)
);
CREATE INDEX friendships_high_user_idx ON friendships (user_high_id, created_at DESC);

CREATE TABLE user_blocks (
    blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (blocker_id, blocked_id),
    CHECK (blocker_id <> blocked_id)
);
CREATE INDEX user_blocks_blocked_id_idx ON user_blocks (blocked_id);

CREATE TABLE pet_health_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pet_id UUID NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
    category TEXT NOT NULL CHECK (category IN ('Tiêm chủng', 'Tẩy giun', 'Khám bệnh')),
    title TEXT NOT NULL,
    performed_on DATE NOT NULL,
    reminder_on DATE,
    clinic TEXT NOT NULL DEFAULT '',
    doctor TEXT,
    notes TEXT,
    attachment_name TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX pet_health_records_pet_date_idx ON pet_health_records (pet_id, performed_on DESC, id);

CREATE TABLE posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    caption TEXT NOT NULL DEFAULT '',
    media_url TEXT NOT NULL,
    media_alt TEXT NOT NULL DEFAULT '',
    video_url TEXT,
    place_id TEXT,
    place_name TEXT,
    hashtags TEXT NOT NULL DEFAULT '',
    extra_hashtags TEXT,
    likes INTEGER NOT NULL DEFAULT 0 CHECK (likes >= 0),
    comments INTEGER NOT NULL DEFAULT 0 CHECK (comments >= 0),
    shares INTEGER NOT NULL DEFAULT 0 CHECK (shares >= 0),
    saves INTEGER NOT NULL DEFAULT 0 CHECK (saves >= 0),
    visibility TEXT NOT NULL CHECK (visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX posts_user_created_idx ON posts (user_id, created_at DESC, id DESC);
CREATE INDEX posts_public_created_idx ON posts (created_at DESC, id DESC) WHERE visibility = 'PUBLIC';
