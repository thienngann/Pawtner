ALTER TABLE users
    ADD COLUMN profile_visibility TEXT NOT NULL DEFAULT 'PUBLIC'
        CHECK (profile_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE')),
    ADD COLUMN messages_visibility TEXT NOT NULL DEFAULT 'FRIENDS_ONLY'
        CHECK (messages_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE'));
