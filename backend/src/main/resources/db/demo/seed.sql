INSERT INTO users (id, email, username, password_hash, full_name, role) VALUES
    ('00000000-0000-4000-8000-000000000101', 'user@pawtner.demo', 'nguyenminhanh', '$2b$12$JpuR4hcd7aZITYdXf4oBruudnwRp359uHi67/f.Y2YRXBU3ZBiTLy', 'Nguyễn Minh Anh', 'USER'),
    ('00000000-0000-4000-8000-000000000102', 'owner@pawtner.demo', 'tranhoangnam', '$2b$12$yEqDrka.ba5BCTpwpcpeF.adp1aigVubqyQaHuWh81IIo57HRN5I.', 'Trần Hoàng Nam', 'SHOP_OWNER'),
    ('00000000-0000-4000-8000-000000000103', 'admin@pawtner.demo', 'lethaovy', '$2b$12$T26HX5nJrPYKpUrEgABqDuUQ92xPbZIHhjb7qJNAp6khQQKlJhoea', 'Lê Thảo Vy', 'ADMIN')
ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash
WHERE users.password_hash = '!legacy-video-seed-disabled' AND users.email = EXCLUDED.email;

INSERT INTO users (id, email, username, password_hash, full_name, role) VALUES
    ('00000000-0000-4000-8000-000000000104', 'bao-tram@pawtner.demo', 'phambaotram', '$2b$12$JpuR4hcd7aZITYdXf4oBruudnwRp359uHi67/f.Y2YRXBU3ZBiTLy', 'Phạm Bảo Trâm', 'USER'),
    ('00000000-0000-4000-8000-000000000105', 'minh-khang@pawtner.demo', 'nguyenminhkhang', '$2b$12$JpuR4hcd7aZITYdXf4oBruudnwRp359uHi67/f.Y2YRXBU3ZBiTLy', 'Nguyễn Minh Khang', 'USER'),
    ('00000000-0000-4000-8000-000000000106', 'ngoc-han@pawtner.demo', 'tranngochan', '$2b$12$JpuR4hcd7aZITYdXf4oBruudnwRp359uHi67/f.Y2YRXBU3ZBiTLy', 'Trần Ngọc Hân', 'USER'),
    ('00000000-0000-4000-8000-000000000107', 'thien-ngan@pawtner.demo', 'dothienngan', '$2b$12$JpuR4hcd7aZITYdXf4oBruudnwRp359uHi67/f.Y2YRXBU3ZBiTLy', 'Đỗ Thiên Ngân', 'USER'),
    ('00000000-0000-4000-8000-000000000108', 'mai-chi@pawtner.demo', 'lemaichi', '$2b$12$JpuR4hcd7aZITYdXf4oBruudnwRp359uHi67/f.Y2YRXBU3ZBiTLy', 'Lê Mai Chi', 'USER'),
    ('00000000-0000-4000-8000-000000000109', 'minh-tuan@pawtner.demo', 'vuminhtuan', '$2b$12$JpuR4hcd7aZITYdXf4oBruudnwRp359uHi67/f.Y2YRXBU3ZBiTLy', 'Vũ Minh Tuấn', 'USER')
ON CONFLICT (id) DO UPDATE SET password_hash = EXCLUDED.password_hash
WHERE users.password_hash = '!legacy-video-seed-disabled' AND users.email = EXCLUDED.email;

INSERT INTO pets (id, user_id, name, profile) VALUES
    ('00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000101', 'Bánh Bao', '{"species":"Chó","breed":"Corgi","sex":"Đực","weightKg":8.5,"age":"2 tuổi"}'),
    ('00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000101', 'Mướp', '{"species":"Mèo","breed":"Mèo mướp","sex":"Cái","weightKg":3.8,"age":"1.5 tuổi"}'),
    ('00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000104', 'Bông', '{"species":"Chó","breed":"Poodle","sex":"Cái","weightKg":4.0,"age":"2 tuổi"}'),
    ('00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000105', 'Milo', '{"species":"Chó","breed":"Corgi","sex":"Đực","weightKg":10.0,"age":"3 tuổi"}'),
    ('00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000106', 'Bắp', '{"species":"Chó","breed":"Phốc sóc","sex":"Đực","weightKg":3.2,"age":"1 tuổi"}'),
    ('00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000107', 'Miu', '{"species":"Mèo","breed":"Mèo Anh lông ngắn","sex":"Cái","weightKg":4.2,"age":"2 tuổi"}'),
    ('00000000-0000-4000-8000-000000000207', '00000000-0000-4000-8000-000000000108', 'Cua', '{"species":"Mèo","breed":"Mèo mướp","sex":"Đực","weightKg":3.5,"age":"1.5 tuổi"}'),
    ('00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000109', 'Bơ', '{"species":"Chó","breed":"Poodle","sex":"Cái","weightKg":4.8,"age":"2.5 tuổi"}')
ON CONFLICT (id) DO NOTHING;

INSERT INTO shops (id, owner_id, name, address, phone, opening_hours, image_url, category, description) VALUES
    ('00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000113', 'Nhà Của Cún Mèo', '123 Nguyễn Đình Chiểu, Phường Xuân Hòa, TP. Hồ Chí Minh', '028 3822 4567', '08:00 - 20:00', '/demo/shops/shorthair.jpg', 'Pet shop', 'Cửa hàng thú cưng và dịch vụ chăm sóc lông cho chó, mèo.'),
    ('00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000110', 'PetLovers Store', '111, Tố Hữu, Quận 1', '0123456789', '08:00 - 21:00', '/demo/shops/shorthair.jpg', 'Pet shop', 'Cửa hàng thú cưng'),
    ('00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000114', 'Bệnh viện thú y PetPro', '18, Nguyễn Cơ Thạch, TP. Thủ Đức', '0000000001', '08:00 - 20:00', '/demo/shops/pets.jpg', 'Thú y', 'Bệnh viện thú y'),
    ('00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000115', 'PetCare PawPaw', '35, Nguyễn Thị Thập, Quận 7', '0000000002', '09:00 - 20:30', '/demo/shops/window-pets.jpg', 'Pet shop', 'Cửa hàng thú cưng'),
    ('00000000-0000-4000-8000-000000000305', '00000000-0000-4000-8000-000000000111', 'PawCare Clinic', '42, Nguyễn Duy Trinh, TP. Thủ Đức', '0000000003', '08:00 - 20:00', '/demo/shops/shorthair.jpg', 'Thú y', 'Phòng khám thú y'),
    ('00000000-0000-4000-8000-000000000306', '00000000-0000-4000-8000-000000000102', 'Milu Pet Spa', '27, Nguyễn Gia Trí, Bình Thạnh', '0000000004', '09:00 - 20:00', '/demo/shops/window-pets.jpg', 'Pet shop', 'Spa thú cưng'),
    ('00000000-0000-4000-8000-000000000307', '00000000-0000-4000-8000-000000000116', 'Happy Paws Hotel', '15, Xuân Thủy, TP. Thủ Đức', '0000000005', '07:00 - 22:00', '/demo/shops/pets.jpg', 'Khách sạn thú cưng', 'Khách sạn thú cưng')
ON CONFLICT (id) DO NOTHING;

UPDATE users AS demo_owner
SET role = 'SHOP_OWNER'
FROM (VALUES
    ('00000000-0000-4000-8000-000000000113'::uuid, '00000000-0000-4000-8000-000000000301'::uuid),
    ('00000000-0000-4000-8000-000000000110'::uuid, '00000000-0000-4000-8000-000000000302'::uuid),
    ('00000000-0000-4000-8000-000000000111'::uuid, '00000000-0000-4000-8000-000000000305'::uuid)
) AS demo(owner_id, shop_id)
JOIN shops AS shop ON shop.id = demo.shop_id AND shop.owner_id = demo.owner_id
WHERE demo_owner.id = demo.owner_id AND demo_owner.role = 'USER';

-- Publish five demo shops and fill missing map coordinates on existing demo databases.
-- The coordinates are sample positions near the listed neighborhoods.
UPDATE shops AS shop
SET approved_at = COALESCE(shop.approved_at, now()),
    activated_at = COALESCE(shop.activated_at, GREATEST(shop.approved_at, now())),
    latitude = COALESCE(shop.latitude, demo.latitude),
    longitude = COALESCE(shop.longitude, demo.longitude)
FROM (VALUES
    ('00000000-0000-4000-8000-000000000301'::uuid, 10.7830, 106.6915),
    ('00000000-0000-4000-8000-000000000303'::uuid, 10.7756, 106.7210),
    ('00000000-0000-4000-8000-000000000304'::uuid, 10.7410, 106.7216),
    ('00000000-0000-4000-8000-000000000306'::uuid, 10.8023, 106.7142),
    ('00000000-0000-4000-8000-000000000307'::uuid, 10.8051, 106.7327)
) AS demo(id, latitude, longitude)
WHERE shop.id = demo.id
  AND shop.owner_id IN (
      '00000000-0000-4000-8000-000000000102',
      '00000000-0000-4000-8000-000000000113',
      '00000000-0000-4000-8000-000000000114',
      '00000000-0000-4000-8000-000000000115',
      '00000000-0000-4000-8000-000000000116'
  )
  AND (shop.approved_at IS NULL OR shop.activated_at IS NULL OR shop.latitude IS NULL);

INSERT INTO services (id, shop_id, name, price, description, duration_minutes) VALUES
    ('00000000-0000-4000-8000-000000000401', '00000000-0000-4000-8000-000000000301', 'Tắm và sấy lông', 150000, 'Tắm bằng dầu gội dịu nhẹ, sấy khô và chải lông.', 60),
    ('00000000-0000-4000-8000-000000000402', '00000000-0000-4000-8000-000000000301', 'Cắt tỉa lông', 250000, 'Cắt tỉa lông theo giống và vệ sinh vùng bàn chân.', 45),
    ('00000000-0000-4000-8000-000000000403', '00000000-0000-4000-8000-000000000302', 'Tắm vệ sinh', 250000, 'Tắm, sấy khô và chải lông cho bé.', 60),
    ('00000000-0000-4000-8000-000000000404', '00000000-0000-4000-8000-000000000302', 'Cắt tỉa lông', 200000, 'Chải gỡ rối và tỉa gọn lông theo dáng của bé.', 45),
    ('00000000-0000-4000-8000-000000000405', '00000000-0000-4000-8000-000000000302', 'Cắt móng & vệ sinh tai', 80000, 'Cắt gọn móng và làm sạch vành tai.', 20),
    ('00000000-0000-4000-8000-000000000406', '00000000-0000-4000-8000-000000000303', 'Khám sức khỏe tổng quát', 250000, 'Kiểm tra thể trạng và trao đổi với bác sĩ thú y.', 30),
    ('00000000-0000-4000-8000-000000000407', '00000000-0000-4000-8000-000000000303', 'Tư vấn tiêm chủng', 150000, 'Xem lại hồ sơ tiêm và trao đổi về các mũi tiếp theo.', 20),
    ('00000000-0000-4000-8000-000000000408', '00000000-0000-4000-8000-000000000303', 'Tái khám', 180000, 'Đánh giá lại tình trạng của bé sau lần khám trước.', 20),
    ('00000000-0000-4000-8000-000000000409', '00000000-0000-4000-8000-000000000304', 'Tắm & vệ sinh toàn diện', 250000, 'Tắm, sấy và vệ sinh móng, tai cho bé.', 60),
    ('00000000-0000-4000-8000-000000000410', '00000000-0000-4000-8000-000000000304', 'Cắt tỉa lông', 200000, 'Chải gỡ rối và tỉa gọn lông theo dáng của bé.', 45),
    ('00000000-0000-4000-8000-000000000411', '00000000-0000-4000-8000-000000000304', 'Cắt móng & vệ sinh tai', 80000, 'Cắt gọn móng và làm sạch vành tai.', 20),
    ('00000000-0000-4000-8000-000000000412', '00000000-0000-4000-8000-000000000305', 'Khám sức khỏe tổng quát', 250000, 'Kiểm tra thể trạng và trao đổi với bác sĩ thú y.', 30),
    ('00000000-0000-4000-8000-000000000413', '00000000-0000-4000-8000-000000000305', 'Tư vấn tiêm chủng', 150000, 'Xem lại hồ sơ tiêm và trao đổi về các mũi tiếp theo.', 20),
    ('00000000-0000-4000-8000-000000000414', '00000000-0000-4000-8000-000000000305', 'Tái khám', 180000, 'Đánh giá lại tình trạng của bé sau lần khám trước.', 20),
    ('00000000-0000-4000-8000-000000000415', '00000000-0000-4000-8000-000000000306', 'Tắm và cắt tỉa', 250000, 'Tắm, sấy và cắt tỉa lông theo dáng của bé.', 90),
    ('00000000-0000-4000-8000-000000000416', '00000000-0000-4000-8000-000000000306', 'Cắt tỉa lông', 200000, 'Chải gỡ rối và tỉa gọn lông theo dáng của bé.', 45),
    ('00000000-0000-4000-8000-000000000417', '00000000-0000-4000-8000-000000000306', 'Cắt móng & vệ sinh tai', 80000, 'Cắt gọn móng và làm sạch vành tai.', 20),
    ('00000000-0000-4000-8000-000000000418', '00000000-0000-4000-8000-000000000307', 'Lưu trú trong ngày', 250000, 'Trông bé trong ngày và dành thời gian cho bé vận động.', 900),
    ('00000000-0000-4000-8000-000000000419', '00000000-0000-4000-8000-000000000307', 'Lưu trú qua đêm', 350000, 'Chỗ nghỉ riêng và theo dõi bé trong thời gian lưu trú.', 1440),
    ('00000000-0000-4000-8000-000000000420', '00000000-0000-4000-8000-000000000307', 'Trông giữ theo giờ', 60000, 'Trông bé trong thời gian ngắn khi bạn bận.', 60)
ON CONFLICT (id) DO NOTHING;

-- Fill fields introduced by V3 on installations that already ran the original seed.
UPDATE shops
SET address = COALESCE(address, '123 Nguyễn Đình Chiểu, Phường Xuân Hòa, TP. Hồ Chí Minh'),
    phone = COALESCE(phone, '028 3822 4567'),
    opening_hours = COALESCE(opening_hours, '08:00 - 20:00'),
    image_url = COALESCE(image_url, '/demo/shops/shorthair.jpg'),
    category = COALESCE(category, 'Pet shop'),
    description = COALESCE(description, 'Cửa hàng thú cưng và dịch vụ chăm sóc lông cho chó, mèo.')
WHERE id = '00000000-0000-4000-8000-000000000301'
  AND (address IS NULL OR phone IS NULL OR opening_hours IS NULL OR image_url IS NULL OR category IS NULL OR description IS NULL);
UPDATE services AS service
SET duration_minutes = demo.minutes
FROM (VALUES ('00000000-0000-4000-8000-000000000401'::UUID, 60), ('00000000-0000-4000-8000-000000000402'::UUID, 45)) AS demo(id, minutes)
WHERE service.id = demo.id AND service.duration_minutes IS NULL;

INSERT INTO appointments (id, user_id, pet_id, service_id, status, scheduled_at, contact_name, booking_notes) VALUES
    ('00000000-0000-4000-8000-000000000501', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000401', 'COMPLETED', '2026-11-28 09:00:00+07', 'Nguyễn Minh Anh', 'Bé ngoan, hợp tác khi tắm.'),
    ('00000000-0000-4000-8000-000000000502', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000202', '00000000-0000-4000-8000-000000000402', 'CONFIRMED', '2026-12-10 14:00:00+07', 'Nguyễn Minh Anh', 'Tỉa gọn phần lông quanh mắt.'),
    ('00000000-0000-4000-8000-000000000503', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000402', 'PENDING', '2026-12-12 10:30:00+07', 'Nguyễn Minh Anh', NULL),
    ('00000000-0000-4000-8000-000000000504', '00000000-0000-4000-8000-000000000101', '00000000-0000-4000-8000-000000000201', '00000000-0000-4000-8000-000000000406', 'CONFIRMED', '2026-12-16 09:30:00+07', 'Nguyễn Minh Anh', 'Khám sức khỏe định kỳ.'),
    ('00000000-0000-4000-8000-000000000505', '00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000409', 'PENDING', '2026-12-16 14:00:00+07', 'Phạm Bảo Trâm', 'Bé hơi nhát máy sấy.'),
    ('00000000-0000-4000-8000-000000000506', '00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000203', '00000000-0000-4000-8000-000000000415', 'COMPLETED', '2026-12-01 09:00:00+07', 'Phạm Bảo Trâm', NULL),
    ('00000000-0000-4000-8000-000000000507', '00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000412', 'CONFIRMED', '2026-12-16 10:00:00+07', 'Nguyễn Minh Khang', 'Kiểm tra lịch tiêm nhắc lại.'),
    ('00000000-0000-4000-8000-000000000508', '00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-000000000204', '00000000-0000-4000-8000-000000000403', 'IN_PROGRESS', '2026-12-15 15:00:00+07', 'Nguyễn Minh Khang', NULL),
    ('00000000-0000-4000-8000-000000000509', '00000000-0000-4000-8000-000000000106', '00000000-0000-4000-8000-000000000205', '00000000-0000-4000-8000-000000000410', 'PENDING', '2026-12-17 09:00:00+07', 'Trần Ngọc Hân', 'Tỉa lông kiểu tròn.'),
    ('00000000-0000-4000-8000-000000000510', '00000000-0000-4000-8000-000000000107', '00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000404', 'CONFIRMED', '2026-12-17 11:00:00+07', 'Đỗ Thiên Ngân', NULL),
    ('00000000-0000-4000-8000-000000000511', '00000000-0000-4000-8000-000000000107', '00000000-0000-4000-8000-000000000206', '00000000-0000-4000-8000-000000000418', 'COMPLETED', '2026-11-29 08:30:00+07', 'Đỗ Thiên Ngân', 'Lưu trú ban ngày.'),
    ('00000000-0000-4000-8000-000000000512', '00000000-0000-4000-8000-000000000108', '00000000-0000-4000-8000-000000000207', '00000000-0000-4000-8000-000000000405', 'CONFIRMED', '2026-12-18 14:30:00+07', 'Lê Mai Chi', NULL),
    ('00000000-0000-4000-8000-000000000513', '00000000-0000-4000-8000-000000000109', '00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000416', 'PENDING', '2026-12-18 16:00:00+07', 'Vũ Minh Tuấn', 'Nhờ shop kiểm tra da vùng tai.'),
    ('00000000-0000-4000-8000-000000000514', '00000000-0000-4000-8000-000000000109', '00000000-0000-4000-8000-000000000208', '00000000-0000-4000-8000-000000000419', 'COMPLETED', '2026-11-25 18:00:00+07', 'Vũ Minh Tuấn', 'Lưu trú qua đêm cuối tuần.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO appointment_services (appointment_id, service_id, position, name, price, duration_minutes)
SELECT a.id, s.id, 0, s.name, s.price, s.duration_minutes
FROM appointments a
JOIN services s ON s.id = a.service_id
ON CONFLICT (appointment_id, service_id) DO NOTHING;

INSERT INTO reviews (id, shop_id, user_id, rating, comment, created_at) VALUES
    ('00000000-0000-4000-8000-000000000601', '00000000-0000-4000-8000-000000000301', '00000000-0000-4000-8000-000000000101', 5, 'Tắm xong bé thơm tho, lông mềm. Nhân viên dặn kỹ cách chải lông tại nhà.', '2026-11-28 11:00:00+07'),
    ('00000000-0000-4000-8000-000000000602', '00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000107', 5, 'Miu lần đầu đi spa mà rất hợp tác. Các bạn nhẹ nhàng, vệ sinh sạch sẽ, còn gửi ảnh cho mình trong lúc chờ. Chắc chắn sẽ quay lại!', '2026-11-05 09:00:00+07'),
    ('00000000-0000-4000-8000-000000000603', '00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000108', 5, 'Bé Cua về thơm tho, lông mềm và không bị sợ. Mình rất thích cách shop hỏi kỹ thói quen của bé trước khi làm.', '2026-11-07 16:40:00+07'),
    ('00000000-0000-4000-8000-000000000604', '00000000-0000-4000-8000-000000000302', '00000000-0000-4000-8000-000000000109', 4, 'Cắt tỉa đẹp, nhân viên thân thiện. Mình phải chờ thêm khoảng 15 phút lúc đón bé, mong shop chủ động báo giờ hơn nhé.', '2026-11-06 15:20:00+07'),
    ('00000000-0000-4000-8000-000000000605', '00000000-0000-4000-8000-000000000303', '00000000-0000-4000-8000-000000000101', 4, 'Bác sĩ giải thích rõ lịch tiêm và cách theo dõi bé sau khi về.', '2026-11-27 15:00:00+07'),
    ('00000000-0000-4000-8000-000000000606', '00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000104', 5, 'Bé Bông tắm xong thơm và lông rất mềm. Bạn nhân viên có nhắn mình trước khi bé sẵn sàng để đón.', '2026-12-01 11:20:00+07'),
    ('00000000-0000-4000-8000-000000000607', '00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000105', 4, 'Cắt tỉa đúng kiểu mình dặn. Hôm đó đông nên mình chờ thêm một chút, nhưng các bạn báo trước giờ đón.', '2026-11-26 10:05:00+07'),
    ('00000000-0000-4000-8000-000000000608', '00000000-0000-4000-8000-000000000304', '00000000-0000-4000-8000-000000000106', 5, 'Bé nhà mình hay sợ lúc cắt móng, nhưng lần này được làm từ từ nên khá hợp tác. Mình sẽ quay lại.', '2026-11-24 09:45:00+07'),
    ('00000000-0000-4000-8000-000000000609', '00000000-0000-4000-8000-000000000305', '00000000-0000-4000-8000-000000000101', 5, 'Bác sĩ khám nhẹ nhàng và giải thích kết quả cho mình dễ hiểu.', '2026-11-25 14:00:00+07'),
    ('00000000-0000-4000-8000-000000000610', '00000000-0000-4000-8000-000000000306', '00000000-0000-4000-8000-000000000104', 5, 'Tắm và cắt tỉa kỹ, bé về nhà vẫn thoải mái.', '2026-11-29 17:00:00+07'),
    ('00000000-0000-4000-8000-000000000611', '00000000-0000-4000-8000-000000000307', '00000000-0000-4000-8000-000000000105', 5, 'Có chỗ nghỉ riêng, nhân viên cập nhật tình hình của bé trong ngày.', '2026-11-30 13:00:00+07')
ON CONFLICT (id) DO NOTHING;

INSERT INTO posts (id, user_id, caption, media_url, media_alt, video_url, place_id, place_name, hashtags, extra_hashtags, likes, views, comments, shares, saves, visibility, created_at) VALUES
    ('00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000104', 'Chơi cùng bé mèo đen trắng hôm nay.', '/assets/feed-videos/cat-plays.jpg', 'Mèo lông đen trắng đang chơi', '/assets/feed-videos/cat-plays.webm', 'petcare-pawpaw', 'PetCare Store · Thủ Đức', '#Meo #Cho #xh #xuhuong', '#MeoMienTay', 711, 2400, 36, 44, 69, 'PUBLIC', '2026-12-01 09:00:00+07'),
    ('00000000-0000-4000-8000-000000000702', '00000000-0000-4000-8000-000000000105', 'Một khoảnh khắc của bé Corgi.', '/assets/feed-videos/corgi.jpg', 'Chó Pembroke Welsh Corgi', '/assets/feed-videos/corgi.webm', 'pawcare-clinic', 'PawCare Clinic · Thủ Đức', '#Corgi #TiemPhong #NhatKyThuCung #Pawtner', '#ThuYQuan1', 1240, 4800, 89, 112, 205, 'PUBLIC', '2026-11-30 14:00:00+07'),
    ('00000000-0000-4000-8000-000000000703', '00000000-0000-4000-8000-000000000106', 'Bé mèo giơ chân ra chơi cùng sen.', '/assets/feed-videos/cat-claws.jpg', 'Mèo đưa chân ra chơi', '/assets/feed-videos/cat-claws.webm', 'milu-pet-spa', 'Milu Pet Spa · Bình Thạnh', '#MeoAnhLongNgan #ChamSocMeo #MeoVatThuCung', '#GroomingMeo', 854, 3100, 52, 93, 410, 'PUBLIC', '2026-11-29 16:00:00+07'),
    ('00000000-0000-4000-8000-000000000704', '00000000-0000-4000-8000-000000000107', 'Chào buổi sáng cùng hội Pug!', '/assets/feed-videos/pugs.jpg', 'Những chú chó Pug', '/assets/feed-videos/pugs.webm', NULL, NULL, '#CuuTroDongVat #TimChuMoi #Pug #ThuDuc', '#NhanNuoiThuCung', 2310, 8500, 164, 530, 318, 'PUBLIC', '2026-11-28 08:30:00+07'),
    ('00000000-0000-4000-8000-000000000705', '00000000-0000-4000-8000-000000000108', 'Bé mèo con tìm trò chơi mới.', '/assets/feed-videos/cat-plays.jpg', 'Mèo con đang chơi', '/assets/feed-videos/cat-plays.webm', NULL, NULL, '#MeoCon #NhatKyThuCung', NULL, 936, 2900, 24, 14, 38, 'PUBLIC', '2026-11-27 11:15:00+07'),
    ('00000000-0000-4000-8000-000000000706', '00000000-0000-4000-8000-000000000109', 'Trời mưa vẫn có chỗ cho một vòng chạy chơi.', '/assets/feed-videos/corgi.jpg', 'Chó chạy chơi dưới mưa', '/assets/feed-videos/corgi.webm', NULL, NULL, '#Cho #NgayMua', NULL, 682, 2100, 32, 19, 50, 'PUBLIC', '2026-11-26 17:45:00+07'),
    ('00000000-0000-4000-8000-000000000707', '00000000-0000-4000-8000-000000000101', 'Nhìn dáng bé mèo đoán tâm trạng thử nhé.', '/assets/feed-videos/cat-claws.jpg', 'Mèo thể hiện ngôn ngữ cơ thể', '/assets/feed-videos/cat-claws.webm', NULL, NULL, '#Meo #ChamSocMeo', NULL, 510, 1800, 40, 24, 62, 'PUBLIC', '2026-11-25 10:00:00+07'),
    ('00000000-0000-4000-8000-000000000708', '00000000-0000-4000-8000-000000000102', 'Đôi bạn cún con rủ nhau chơi.', '/assets/feed-videos/pugs.jpg', 'Hai chú cún con chơi với nhau', '/assets/feed-videos/pugs.webm', NULL, NULL, '#CunCon #ThuCung', NULL, 788, 2600, 48, 29, 74, 'PUBLIC', '2026-11-24 15:20:00+07'),
    ('00000000-0000-4000-8000-000000000709', '00000000-0000-4000-8000-000000000104', 'Bé mèo mướp tắm nắng buổi sáng.', '/assets/feed-videos/kitten.jpg', 'Mèo con nằm phơi nắng', '/assets/feed-videos/kitten.webm', NULL, NULL, '#MeoCon #NhatKyThuCung', NULL, 420, 1500, 18, 12, 35, 'PUBLIC', '2026-12-02 08:15:00+07'),
    ('00000000-0000-4000-8000-000000000710', '00000000-0000-4000-8000-000000000105', 'Cún con chạy nhảy ngoài công viên.', '/assets/feed-videos/dog-rain.jpg', 'Chó chạy chơi ngoài trời', '/assets/feed-videos/dog-rain.webm', NULL, NULL, '#CunCon #CongVien #Pawtner', NULL, 615, 2200, 29, 21, 48, 'PUBLIC', '2026-12-02 10:30:00+07'),
    ('00000000-0000-4000-8000-000000000711', '00000000-0000-4000-8000-000000000106', 'Đàn cún con quấn quýt bên nhau.', '/assets/feed-videos/puppies.jpg', 'Đàn cún con dễ thương', '/assets/feed-videos/puppies.webm', NULL, NULL, '#CunCon #ThuCung', NULL, 890, 3200, 41, 33, 92, 'PUBLIC', '2026-12-02 14:45:00+07'),
    ('00000000-0000-4000-8000-000000000712', '00000000-0000-4000-8000-000000000107', 'Ngôn ngữ cơ thể đáng yêu của mèo.', '/assets/feed-videos/cat-body.jpg', 'Mèo thư giãn tại nhà', '/assets/feed-videos/cat-body.webm', NULL, NULL, '#Meo #ChamSocMeo', NULL, 540, 1900, 22, 15, 61, 'PUBLIC', '2026-12-02 16:00:00+07')
ON CONFLICT (id) DO UPDATE SET media_url = EXCLUDED.media_url, media_alt = EXCLUDED.media_alt, video_url = EXCLUDED.video_url, views = GREATEST(posts.views, posts.likes);

INSERT INTO post_comments (id, post_id, user_id, parent_author_id, thread_id, text, likes, created_at) VALUES
    ('00000000-0000-4000-8000-000000000801', '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000105', NULL, NULL, 'Bé mèo nhìn cưng quá, lông mượt ghê!', 36, '2026-12-01 10:00:00+07'),
    ('00000000-0000-4000-8000-000000000802', '00000000-0000-4000-8000-000000000701', '00000000-0000-4000-8000-000000000104', '00000000-0000-4000-8000-000000000105', '00000000-0000-4000-8000-000000000801', 'Cảm ơn Khang nhiều nha!', 4, '2026-12-01 10:15:00+07'),
    ('00000000-0000-4000-8000-000000000803', '00000000-0000-4000-8000-000000000702', '00000000-0000-4000-8000-000000000106', NULL, NULL, 'Chân ngắn chạy lon ton dễ thương xỉu.', 12, '2026-11-30 15:00:00+07')
ON CONFLICT (id) DO NOTHING;
