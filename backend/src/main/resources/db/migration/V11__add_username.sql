ALTER TABLE users ADD COLUMN username TEXT;

DO $$
DECLARE
    rec RECORD;
    base_name TEXT;
    candidate TEXT;
    suffix INT;
    reserved TEXT[] := ARRAY['me', 'settings', 'friends', 'saved-places', 'pets', 'admin'];
BEGIN
    FOR rec IN SELECT id, email, full_name FROM users ORDER BY created_at, id LOOP
        base_name := translate(
            lower(coalesce(nullif(btrim(rec.full_name), ''), split_part(rec.email, '@', 1))),
            'áàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵđ',
            'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
        );
        base_name := regexp_replace(base_name, '[^a-z0-9._]', '', 'g');
        IF length(base_name) < 3 THEN
            base_name := regexp_replace(lower(split_part(rec.email, '@', 1)), '[^a-z0-9._]', '', 'g');
        END IF;
        IF length(base_name) < 3 THEN
            base_name := 'user' || substr(replace(rec.id::text, '-', ''), 1, 6);
        END IF;
        base_name := left(base_name, 30);

        candidate := base_name;
        suffix := 1;
        WHILE candidate = ANY(reserved)
           OR EXISTS (SELECT 1 FROM users u WHERE lower(u.username) = lower(candidate) AND u.id <> rec.id)
        LOOP
            candidate := left(base_name, 30 - length(suffix::text)) || suffix::text;
            suffix := suffix + 1;
        END LOOP;

        UPDATE users SET username = candidate WHERE id = rec.id;
    END LOOP;
END $$;

ALTER TABLE users ALTER COLUMN username SET NOT NULL;
CREATE UNIQUE INDEX users_username_lower_idx ON users (lower(username));
ALTER TABLE users ADD CONSTRAINT users_username_format CHECK (username ~ '^[a-z0-9._]{3,30}$');
