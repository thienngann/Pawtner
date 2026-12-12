ALTER TABLE users
    ADD COLUMN saved_videos_visibility TEXT NOT NULL DEFAULT 'PRIVATE'
        CHECK (saved_videos_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE')),
    ADD COLUMN liked_videos_visibility TEXT NOT NULL DEFAULT 'PRIVATE'
        CHECK (liked_videos_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE')),
    ADD COLUMN saved_places_visibility TEXT NOT NULL DEFAULT 'PRIVATE'
        CHECK (saved_places_visibility IN ('PUBLIC', 'FRIENDS_ONLY', 'PRIVATE'));
