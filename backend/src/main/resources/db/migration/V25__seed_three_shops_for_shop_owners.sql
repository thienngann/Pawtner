-- Real Flyway migration assigning and publishing 3 shops for the 3 dedicated SHOP_OWNER accounts
-- seeded in V16 (114: petpro.owner, 115: pawpaw.owner, 116: happypaws.owner).
INSERT INTO shops (
    id,
    owner_id,
    name,
    address,
    phone,
    contact_email,
    opening_hours,
    image_url,
    category,
    description,
    approved_at,
    activated_at,
    latitude,
    longitude
)
SELECT
    v.id,
    v.owner_id,
    v.name,
    v.address,
    v.phone,
    v.contact_email,
    v.opening_hours,
    v.image_url,
    v.category,
    v.description,
    now(),
    now(),
    v.latitude,
    v.longitude
FROM (VALUES
    (
        '00000000-0000-4000-8000-000000000303'::uuid,
        '00000000-0000-4000-8000-000000000114'::uuid,
        'Bệnh viện thú y PetPro',
        '18, Nguyễn Cơ Thạch, TP. Thủ Đức',
        '0000000001',
        'petpro.owner@pawtner.demo',
        '08:00 - 20:00',
        '/demo/shops/pets.jpg',
        'Thú y',
        'Bệnh viện thú y',
        10.7756::double precision,
        106.7210::double precision
    ),
    (
        '00000000-0000-4000-8000-000000000304'::uuid,
        '00000000-0000-4000-8000-000000000115'::uuid,
        'PetCare PawPaw',
        '35, Nguyễn Thị Thập, Quận 7',
        '0000000002',
        'pawpaw.owner@pawtner.demo',
        '09:00 - 20:30',
        '/demo/shops/window-pets.jpg',
        'Pet shop',
        'Cửa hàng thú cưng',
        10.7410::double precision,
        106.7216::double precision
    ),
    (
        '00000000-0000-4000-8000-000000000307'::uuid,
        '00000000-0000-4000-8000-000000000116'::uuid,
        'Happy Paws Hotel',
        '15, Xuân Thủy, TP. Thủ Đức',
        '0000000005',
        'happypaws.owner@pawtner.demo',
        '07:00 - 22:00',
        '/demo/shops/pets.jpg',
        'Khách sạn thú cưng',
        'Khách sạn thú cưng',
        10.8051::double precision,
        106.7327::double precision
    )
) AS v(id, owner_id, name, address, phone, contact_email, opening_hours, image_url, category, description, latitude, longitude)
WHERE EXISTS (SELECT 1 FROM users u WHERE u.id = v.owner_id)
ON CONFLICT (id) DO UPDATE
SET owner_id = EXCLUDED.owner_id,
    contact_email = COALESCE(shops.contact_email, EXCLUDED.contact_email),
    approved_at = COALESCE(shops.approved_at, EXCLUDED.approved_at),
    activated_at = COALESCE(shops.activated_at, EXCLUDED.activated_at),
    latitude = COALESCE(shops.latitude, EXCLUDED.latitude),
    longitude = COALESCE(shops.longitude, EXCLUDED.longitude);

INSERT INTO shop_weekly_hours (shop_id, iso_day, opens, closes)
SELECT h.shop_id, d.iso_day, h.opens, h.closes
FROM (VALUES
    ('00000000-0000-4000-8000-000000000303'::uuid, '08:00'::time, '20:00'::time),
    ('00000000-0000-4000-8000-000000000304'::uuid, '09:00'::time, '20:30'::time),
    ('00000000-0000-4000-8000-000000000307'::uuid, '07:00'::time, '22:00'::time)
) AS h(shop_id, opens, closes)
CROSS JOIN generate_series(1, 7) AS d(iso_day)
WHERE EXISTS (SELECT 1 FROM shops s WHERE s.id = h.shop_id)
  AND NOT EXISTS (
      SELECT 1 FROM shop_weekly_hours existing
      WHERE existing.shop_id = h.shop_id AND existing.iso_day = d.iso_day
  )
ON CONFLICT (shop_id, iso_day, opens) DO NOTHING;

INSERT INTO services (id, shop_id, name, price, description, duration_minutes)
SELECT v.id, v.shop_id, v.name, v.price, v.description, v.duration_minutes
FROM (VALUES
    ('00000000-0000-4000-8000-000000000406'::uuid, '00000000-0000-4000-8000-000000000303'::uuid, 'Khám sức khỏe tổng quát', 250000, 'Kiểm tra thể trạng và trao đổi với bác sĩ thú y.', 30),
    ('00000000-0000-4000-8000-000000000407'::uuid, '00000000-0000-4000-8000-000000000303'::uuid, 'Tư vấn tiêm chủng', 150000, 'Xem lại hồ sơ tiêm và trao đổi về các mũi tiếp theo.', 20),
    ('00000000-0000-4000-8000-000000000408'::uuid, '00000000-0000-4000-8000-000000000303'::uuid, 'Tái khám', 180000, 'Đánh giá lại tình trạng của bé sau lần khám trước.', 20),
    ('00000000-0000-4000-8000-000000000409'::uuid, '00000000-0000-4000-8000-000000000304'::uuid, 'Tắm & vệ sinh toàn diện', 250000, 'Tắm, sấy và vệ sinh móng, tai cho bé.', 60),
    ('00000000-0000-4000-8000-000000000410'::uuid, '00000000-0000-4000-8000-000000000304'::uuid, 'Cắt tỉa lông', 200000, 'Chải gỡ rối và tỉa gọn lông theo dáng của bé.', 45),
    ('00000000-0000-4000-8000-000000000411'::uuid, '00000000-0000-4000-8000-000000000304'::uuid, 'Cắt móng & vệ sinh tai', 80000, 'Cắt gọn móng và làm sạch vành tai.', 20),
    ('00000000-0000-4000-8000-000000000418'::uuid, '00000000-0000-4000-8000-000000000307'::uuid, 'Lưu trú trong ngày', 250000, 'Trông bé trong ngày và dành thời gian cho bé vận động.', 900),
    ('00000000-0000-4000-8000-000000000419'::uuid, '00000000-0000-4000-8000-000000000307'::uuid, 'Lưu trú qua đêm', 350000, 'Chỗ nghỉ riêng và theo dõi bé trong thời gian lưu trú.', 1440),
    ('00000000-0000-4000-8000-000000000420'::uuid, '00000000-0000-4000-8000-000000000307'::uuid, 'Trông giữ theo giờ', 60000, 'Trông bé trong thời gian ngắn khi bạn bận.', 60)
) AS v(id, shop_id, name, price, description, duration_minutes)
WHERE EXISTS (SELECT 1 FROM shops s WHERE s.id = v.shop_id)
ON CONFLICT (id) DO NOTHING;
