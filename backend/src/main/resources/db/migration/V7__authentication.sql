UPDATE users SET email = lower(btrim(email)) WHERE email <> lower(btrim(email));
ALTER TABLE users ADD CONSTRAINT users_email_normalized CHECK (email = lower(btrim(email)));
ALTER TABLE users ADD COLUMN lock_reason TEXT;

CREATE TABLE auth_sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX auth_sessions_user_id_idx ON auth_sessions (user_id);

CREATE TABLE password_recoveries (
    user_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    otp_hash TEXT NOT NULL,
    requested_at TIMESTAMPTZ NOT NULL,
    otp_expires_at TIMESTAMPTZ NOT NULL,
    attempts_left SMALLINT NOT NULL CHECK (attempts_left BETWEEN 0 AND 5),
    reset_token_hash CHAR(64) UNIQUE,
    reset_expires_at TIMESTAMPTZ
);
