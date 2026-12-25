ALTER TABLE chat_user_state
    ADD COLUMN IF NOT EXISTS marked_unread boolean NOT NULL DEFAULT false;
