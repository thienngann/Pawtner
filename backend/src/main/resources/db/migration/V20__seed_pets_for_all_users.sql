-- Ensure every USER account has at least one active pet profile.
INSERT INTO pets (id, user_id, name, profile)
SELECT v.id, v.user_id, v.name, v.profile
FROM (VALUES
    ('00000000-0000-4000-8000-000000000209'::uuid, '00000000-0000-4000-8000-000000000110'::uuid, 'Sữa', '{"species":"Chó","breed":"Corgi","sex":"Cái","weightKg":9.2,"age":"2 tuổi"}'::jsonb),
    ('00000000-0000-4000-8000-000000000210'::uuid, '00000000-0000-4000-8000-000000000111'::uuid, 'Mochi', '{"species":"Mèo","breed":"Mèo mướp","sex":"Đực","weightKg":3.4,"age":"1 tuổi"}'::jsonb),
    ('00000000-0000-4000-8000-000000000211'::uuid, '00000000-0000-4000-8000-000000000112'::uuid, 'Béo', '{"species":"Chó","breed":"Pug","sex":"Đực","weightKg":7.8,"age":"3 tuổi"}'::jsonb),
    ('00000000-0000-4000-8000-000000000212'::uuid, '00000000-0000-4000-8000-000000000113'::uuid, 'Cà Chua', '{"species":"Chó","breed":"Poodle","sex":"Cái","weightKg":4.5,"age":"2 tuổi"}'::jsonb)
) AS v(id, user_id, name, profile)
WHERE EXISTS (SELECT 1 FROM users u WHERE u.id = v.user_id AND u.role = 'USER')
  AND NOT EXISTS (
      SELECT 1 FROM pets p WHERE p.user_id = v.user_id AND p.archived_at IS NULL
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO pets (user_id, name, profile)
SELECT
    u.id,
    'Bánh Mì',
    '{"species":"Mèo","breed":"Mèo Anh lông ngắn","sex":"Đực","weightKg":3.8,"age":"1.5 tuổi"}'::jsonb
FROM users u
WHERE u.role = 'USER'
  AND NOT EXISTS (
      SELECT 1
      FROM pets p
      WHERE p.user_id = u.id
        AND p.archived_at IS NULL
  );
