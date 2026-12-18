-- Assign a unique avatar_url to every seeded account
UPDATE users AS u
SET avatar_url = v.avatar_url
FROM (VALUES
    ('00000000-0000-4000-8000-000000000101'::uuid, '/demo/avatars/avatar-01.jpg'),
    ('00000000-0000-4000-8000-000000000102'::uuid, '/demo/avatars/avatar-02.jpg'),
    ('00000000-0000-4000-8000-000000000103'::uuid, '/demo/avatars/avatar-03.jpg'),
    ('00000000-0000-4000-8000-000000000104'::uuid, '/demo/avatars/avatar-04.jpg'),
    ('00000000-0000-4000-8000-000000000105'::uuid, '/demo/avatars/avatar-05.jpg'),
    ('00000000-0000-4000-8000-000000000106'::uuid, '/demo/avatars/avatar-06.jpg'),
    ('00000000-0000-4000-8000-000000000107'::uuid, '/demo/avatars/avatar-07.jpg'),
    ('00000000-0000-4000-8000-000000000108'::uuid, '/demo/avatars/avatar-08.jpg'),
    ('00000000-0000-4000-8000-000000000109'::uuid, '/demo/avatars/avatar-09.jpg'),
    ('00000000-0000-4000-8000-000000000110'::uuid, '/demo/avatars/avatar-10.jpg'),
    ('00000000-0000-4000-8000-000000000111'::uuid, '/demo/avatars/avatar-11.jpg'),
    ('00000000-0000-4000-8000-000000000112'::uuid, '/demo/avatars/avatar-12.jpg'),
    ('00000000-0000-4000-8000-000000000113'::uuid, '/demo/avatars/avatar-13.jpg'),
    ('00000000-0000-4000-8000-000000000114'::uuid, '/demo/avatars/avatar-14.jpg'),
    ('00000000-0000-4000-8000-000000000115'::uuid, '/demo/avatars/avatar-15.jpg'),
    ('00000000-0000-4000-8000-000000000116'::uuid, '/demo/avatars/avatar-16.jpg')
) AS v(id, avatar_url)
WHERE u.id = v.id;
