ALTER TABLE services
    ADD COLUMN price NUMERIC NOT NULL DEFAULT 0 CHECK (price >= 0),
    ADD COLUMN description TEXT;
