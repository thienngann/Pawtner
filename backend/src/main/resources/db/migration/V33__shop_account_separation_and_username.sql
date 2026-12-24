ALTER TABLE shops ADD COLUMN username TEXT;

DO $$
DECLARE
    rec RECORD;
    base_name TEXT;
    candidate TEXT;
    suffix INT;
    reserved TEXT[] := ARRAY['me', 'settings', 'friends', 'saved-places', 'pets', 'admin', 'shops'];
BEGIN
    FOR rec IN SELECT id, name FROM shops ORDER BY id LOOP
        base_name := translate(
            lower(coalesce(nullif(btrim(rec.name), ''), 'shop')),
            'áàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵđ',
            'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
        );
        base_name := regexp_replace(base_name, '[^a-z0-9._]', '', 'g');
        IF length(base_name) < 3 THEN
            base_name := 'shop' || substr(replace(rec.id::text, '-', ''), 1, 6);
        END IF;
        base_name := left(base_name, 30);

        candidate := base_name;
        suffix := 1;
        WHILE candidate = ANY(reserved)
           OR EXISTS (SELECT 1 FROM shops s WHERE lower(s.username) = lower(candidate) AND s.id <> rec.id)
        LOOP
            candidate := left(base_name, 30 - length(suffix::text)) || suffix::text;
            suffix := suffix + 1;
        END LOOP;

        UPDATE shops SET username = candidate WHERE id = rec.id;
    END LOOP;
END $$;

ALTER TABLE shops ALTER COLUMN username SET NOT NULL;
CREATE UNIQUE INDEX shops_username_lower_idx ON shops (lower(username));
ALTER TABLE shops ADD CONSTRAINT shops_username_format CHECK (username ~ '^[a-z0-9._]{3,30}$');

CREATE FUNCTION assign_shop_username() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    base_name TEXT;
    candidate TEXT;
    suffix INT := 1;
    reserved TEXT[] := ARRAY['me', 'settings', 'friends', 'saved-places', 'pets', 'admin', 'shops'];
BEGIN
    IF NEW.username IS NOT NULL AND btrim(NEW.username) <> '' THEN
        RETURN NEW;
    END IF;
    base_name := translate(
        lower(coalesce(nullif(btrim(NEW.name), ''), 'shop')),
        'áàảãạăắằẳẵặâấầẩẫậéèẻẽẹêếềểễệíìỉĩịóòỏõọôốồổỗộơớờởỡợúùủũụưứừửữựýỳỷỹỵđ',
        'aaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'
    );
    base_name := regexp_replace(base_name, '[^a-z0-9._]', '', 'g');
    IF length(base_name) < 3 THEN
        base_name := 'shop' || substr(replace(coalesce(NEW.id, gen_random_uuid())::text, '-', ''), 1, 6);
    END IF;
    base_name := left(base_name, 30);
    candidate := base_name;
    WHILE candidate = ANY(reserved)
       OR EXISTS (SELECT 1 FROM shops s WHERE lower(s.username) = lower(candidate))
    LOOP
        candidate := left(base_name, 30 - length(suffix::text)) || suffix::text;
        suffix := suffix + 1;
    END LOOP;
    NEW.username := candidate;
    RETURN NEW;
END;
$$;

CREATE TRIGGER shops_assign_username BEFORE INSERT ON shops
FOR EACH ROW EXECUTE FUNCTION assign_shop_username();

CREATE TABLE shop_followers (
    shop_id uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (shop_id, user_id)
);
CREATE INDEX shop_followers_user_idx ON shop_followers (user_id, created_at DESC);

ALTER TABLE posts ADD COLUMN shop_id uuid REFERENCES shops(id) ON DELETE CASCADE;
CREATE INDEX posts_shop_created_idx ON posts (shop_id, created_at DESC, id DESC) WHERE shop_id IS NOT NULL;
