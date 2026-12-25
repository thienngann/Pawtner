-- Seeded pets only stored an age label in profile JSON (e.g. "3 tuổi", "1.5 tuổi") and no birth_date,
-- so the edit form showed an empty "Ngày sinh" while the card showed the age.
-- Derive an approximate birth_date from that label so the form and the card agree.
-- Only rows without a birth_date and with a parseable age label are touched.
UPDATE pets
SET birth_date = CURRENT_DATE - make_interval(
        months => ROUND(
            (REPLACE(SPLIT_PART(profile ->> 'age', ' ', 1), ',', '.'))::numeric * 12
        )::int
    )
WHERE birth_date IS NULL
  AND profile ->> 'age' ~ '^[0-9]+([.,][0-9]+)?\s+tuổi$';
