-- 1. Seed pet profiles for remaining accounts (SHOP_OWNER and ADMIN) and any account still lacking an active pet.
INSERT INTO pets (id, user_id, name, profile)
SELECT v.id, v.user_id, v.name, v.profile
FROM (VALUES
    ('00000000-0000-4000-8000-000000000213'::uuid, '00000000-0000-4000-8000-000000000102'::uuid, 'Cà Phê', '{"species":"Chó","breed":"Corgi","sex":"Đực","weightKg":9.4,"age":"2.5 tuổi","shareBasic":true,"shareCare":true,"shareHealth":true,"shareHistory":true}'::jsonb),
    ('00000000-0000-4000-8000-000000000214'::uuid, '00000000-0000-4000-8000-000000000102'::uuid, 'Kem', '{"species":"Mèo","breed":"Mèo Anh lông ngắn","sex":"Cái","weightKg":3.6,"age":"1.5 tuổi","shareBasic":true,"shareCare":true}'::jsonb),
    ('00000000-0000-4000-8000-000000000215'::uuid, '00000000-0000-4000-8000-000000000103'::uuid, 'Gạo', '{"species":"Chó","breed":"Poodle","sex":"Cái","weightKg":4.2,"age":"2 tuổi","shareBasic":true,"shareCare":true}'::jsonb),
    ('00000000-0000-4000-8000-000000000216'::uuid, '00000000-0000-4000-8000-000000000114'::uuid, 'Đậu', '{"species":"Chó","breed":"Golden Retriever","sex":"Đực","weightKg":24.5,"age":"3 tuổi","shareBasic":true,"shareHealth":true}'::jsonb),
    ('00000000-0000-4000-8000-000000000217'::uuid, '00000000-0000-4000-8000-000000000115'::uuid, 'Trà Sữa', '{"species":"Mèo","breed":"Mèo Ba Tư","sex":"Cái","weightKg":4.1,"age":"2 tuổi","shareBasic":true,"shareCare":true}'::jsonb),
    ('00000000-0000-4000-8000-000000000218'::uuid, '00000000-0000-4000-8000-000000000116'::uuid, 'Lu', '{"species":"Chó","breed":"Pug","sex":"Đực","weightKg":8.0,"age":"2.5 tuổi","shareBasic":true,"shareCare":true}'::jsonb)
) AS v(id, user_id, name, profile)
WHERE EXISTS (SELECT 1 FROM users u WHERE u.id = v.user_id)
  AND NOT EXISTS (
      SELECT 1 FROM pets p WHERE p.id = v.id
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO pets (user_id, name, profile)
SELECT
    u.id,
    'Bánh Mì',
    '{"species":"Mèo","breed":"Mèo Anh lông ngắn","sex":"Đực","weightKg":3.8,"age":"1.5 tuổi","shareBasic":true}'::jsonb
FROM users u
WHERE NOT EXISTS (
    SELECT 1
    FROM pets p
    WHERE p.user_id = u.id
      AND p.archived_at IS NULL
);

-- 2. Seed multi-status appointments linked to real users, their own real active pets, and real active shops/services.
INSERT INTO appointments (
    id,
    user_id,
    pet_id,
    service_id,
    status,
    scheduled_at,
    contact_name,
    contact_phone,
    booking_notes,
    care_result,
    cancellation_reason,
    cancellation_message,
    suggested_slot
)
SELECT
    v.id,
    v.user_id,
    v.pet_id,
    v.service_id,
    v.status,
    v.scheduled_at,
    v.contact_name,
    v.contact_phone,
    v.booking_notes,
    v.care_result,
    v.cancellation_reason,
    v.cancellation_message,
    v.suggested_slot
FROM (VALUES
    -- 101: Nguyễn Minh Anh
    ('00000000-0000-4000-8000-000000000515'::uuid, '00000000-0000-4000-8000-000000000101'::uuid, '00000000-0000-4000-8000-000000000202'::uuid, '00000000-0000-4000-8000-000000000407'::uuid, 'PENDING', '2026-12-18 09:00:00+07'::timestamptz, 'Nguyễn Minh Anh', '0901234101', 'Nhờ bác sĩ xem lại lịch tiêm nhắc lại cho Mướp.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000516'::uuid, '00000000-0000-4000-8000-000000000101'::uuid, '00000000-0000-4000-8000-000000000201'::uuid, '00000000-0000-4000-8000-000000000409'::uuid, 'IN_PROGRESS', '2026-12-16 15:00:00+07'::timestamptz, 'Nguyễn Minh Anh', '0901234101', 'Bé hơi nhạy cảm vùng tai, nhờ sấy nhẹ tay.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000517'::uuid, '00000000-0000-4000-8000-000000000101'::uuid, '00000000-0000-4000-8000-000000000202'::uuid, '00000000-0000-4000-8000-000000000415'::uuid, 'CANCELLED_BY_CUSTOMER', '2026-12-14 10:00:00+07'::timestamptz, 'Nguyễn Minh Anh', '0901234101', NULL, NULL::jsonb, 'Thay đổi lịch cá nhân', 'Mình có việc đột xuất nên xin phép đổi sang cuối tuần.', NULL),

    -- 102: Trần Hoàng Nam (SHOP_OWNER - personal bookings)
    ('00000000-0000-4000-8000-000000000518'::uuid, '00000000-0000-4000-8000-000000000102'::uuid, '00000000-0000-4000-8000-000000000213'::uuid, '00000000-0000-4000-8000-000000000401'::uuid, 'PENDING', '2026-12-19 10:00:00+07'::timestamptz, 'Trần Hoàng Nam', '0901234102', 'Tắm sấy và tỉa gọn lông bàn chân cho Cà Phê.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000519'::uuid, '00000000-0000-4000-8000-000000000102'::uuid, '00000000-0000-4000-8000-000000000214'::uuid, '00000000-0000-4000-8000-000000000406'::uuid, 'CONFIRMED', '2026-12-18 14:00:00+07'::timestamptz, 'Trần Hoàng Nam', '0901234102', 'Khám sức khỏe định kỳ cho bé Kem.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000520'::uuid, '00000000-0000-4000-8000-000000000102'::uuid, '00000000-0000-4000-8000-000000000213'::uuid, '00000000-0000-4000-8000-000000000415'::uuid, 'IN_PROGRESS', '2026-12-16 16:00:00+07'::timestamptz, 'Trần Hoàng Nam', '0901234102', 'Bé hiếu động, thích chơi với bóng nhỏ.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000521'::uuid, '00000000-0000-4000-8000-000000000102'::uuid, '00000000-0000-4000-8000-000000000214'::uuid, '00000000-0000-4000-8000-000000000410'::uuid, 'COMPLETED', '2026-12-08 09:30:00+07'::timestamptz, 'Trần Hoàng Nam', '0901234102', 'Tỉa gọn lông vùng mắt và cổ.', '{"performed":"Chải gỡ rối và cắt tỉa lông toàn thân","findings":"Da sạch, lông dày khỏe","notes":"Kem ngoan trong suốt quá trình làm","weight":"3.6 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000522'::uuid, '00000000-0000-4000-8000-000000000102'::uuid, '00000000-0000-4000-8000-000000000213'::uuid, '00000000-0000-4000-8000-000000000418'::uuid, 'CANCELLED_BY_SHOP', '2026-12-13 08:30:00+07'::timestamptz, 'Trần Hoàng Nam', '0901234102', NULL, NULL::jsonb, 'Hết chỗ lưu trú khung giờ này', 'Khách sạn tạm kín phòng vào sáng Chủ Nhật.', '2026-12-14 08:30'),

    -- 103: Lê Thảo Vy (ADMIN)
    ('00000000-0000-4000-8000-000000000523'::uuid, '00000000-0000-4000-8000-000000000103'::uuid, '00000000-0000-4000-8000-000000000215'::uuid, '00000000-0000-4000-8000-000000000406'::uuid, 'PENDING', '2026-12-19 09:00:00+07'::timestamptz, 'Lê Thảo Vy', '0901234103', 'Kiểm tra răng miệng định kỳ cho Gạo.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000524'::uuid, '00000000-0000-4000-8000-000000000103'::uuid, '00000000-0000-4000-8000-000000000215'::uuid, '00000000-0000-4000-8000-000000000415'::uuid, 'CONFIRMED', '2026-12-18 10:30:00+07'::timestamptz, 'Lê Thảo Vy', '0901234103', 'Combo tắm tỉa và vệ sinh tai.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000525'::uuid, '00000000-0000-4000-8000-000000000103'::uuid, '00000000-0000-4000-8000-000000000215'::uuid, '00000000-0000-4000-8000-000000000401'::uuid, 'COMPLETED', '2026-12-06 14:00:00+07'::timestamptz, 'Lê Thảo Vy', '0901234103', 'Dùng dầu gội dịu nhẹ cho da nhạy cảm.', '{"performed":"Tắm dưỡng ẩm và sấy khô","findings":"Da ổn định, không kích ứng","notes":"Nên chải lông 2 lần/tuần","weight":"4.2 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000526'::uuid, '00000000-0000-4000-8000-000000000103'::uuid, '00000000-0000-4000-8000-000000000215'::uuid, '00000000-0000-4000-8000-000000000411'::uuid, 'CANCELLED_BY_CUSTOMER', '2026-12-11 16:00:00+07'::timestamptz, 'Lê Thảo Vy', '0901234103', NULL, NULL::jsonb, 'Bận công tác đột xuất', 'Xin phép đặt lại vào tuần sau.', NULL),

    -- 104: Phạm Bảo Trâm
    ('00000000-0000-4000-8000-000000000527'::uuid, '00000000-0000-4000-8000-000000000104'::uuid, '00000000-0000-4000-8000-000000000203'::uuid, '00000000-0000-4000-8000-000000000407'::uuid, 'CONFIRMED', '2026-12-18 15:00:00+07'::timestamptz, 'Phạm Bảo Trâm', '0901234104', 'Tư vấn mũi tiêm nhắc lại cho Bông.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000528'::uuid, '00000000-0000-4000-8000-000000000104'::uuid, '00000000-0000-4000-8000-000000000203'::uuid, '00000000-0000-4000-8000-000000000402'::uuid, 'IN_PROGRESS', '2026-12-16 14:00:00+07'::timestamptz, 'Phạm Bảo Trâm', '0901234104', 'Giữ độ dài lông khoảng 3cm.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000529'::uuid, '00000000-0000-4000-8000-000000000104'::uuid, '00000000-0000-4000-8000-000000000203'::uuid, '00000000-0000-4000-8000-000000000420'::uuid, 'CANCELLED_BY_CUSTOMER', '2026-12-10 13:00:00+07'::timestamptz, 'Phạm Bảo Trâm', '0901234104', NULL, NULL::jsonb, 'Có người nhà trông giúp', 'Đã nhờ được em gái chăm Bông nên mình hủy lịch nhé.', NULL),

    -- 105: Nguyễn Minh Khang
    ('00000000-0000-4000-8000-000000000530'::uuid, '00000000-0000-4000-8000-000000000105'::uuid, '00000000-0000-4000-8000-000000000204'::uuid, '00000000-0000-4000-8000-000000000408'::uuid, 'PENDING', '2026-12-19 11:00:00+07'::timestamptz, 'Nguyễn Minh Khang', '0901234105', 'Tái khám kiểm tra tiêu hóa cho Milo.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000531'::uuid, '00000000-0000-4000-8000-000000000105'::uuid, '00000000-0000-4000-8000-000000000204'::uuid, '00000000-0000-4000-8000-000000000416'::uuid, 'COMPLETED', '2026-12-03 10:00:00+07'::timestamptz, 'Nguyễn Minh Khang', '0901234105', 'Cắt tỉa gọn phần bụng và đuôi.', '{"performed":"Tỉa gọn lông và vệ sinh chân","findings":"Lông dày, sạch ve rận","notes":"Bé ăn vặt thưởng rất hào hứng","weight":"10.0 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000532'::uuid, '00000000-0000-4000-8000-000000000105'::uuid, '00000000-0000-4000-8000-000000000204'::uuid, '00000000-0000-4000-8000-000000000401'::uuid, 'CANCELLED_BY_SHOP', '2026-12-12 16:00:00+07'::timestamptz, 'Nguyễn Minh Khang', '0901234105', NULL, NULL::jsonb, 'Kỹ thuật viên bảo trì thiết bị sấy', 'Shop xin lỗi vì sự cố kỹ thuật khung giờ chiều.', '2026-12-13 10:00'),

    -- 106: Trần Ngọc Hân
    ('00000000-0000-4000-8000-000000000533'::uuid, '00000000-0000-4000-8000-000000000106'::uuid, '00000000-0000-4000-8000-000000000205'::uuid, '00000000-0000-4000-8000-000000000401'::uuid, 'CONFIRMED', '2026-12-18 16:00:00+07'::timestamptz, 'Trần Ngọc Hân', '0901234106', 'Tắm nước ấm vừa cho Bắp.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000534'::uuid, '00000000-0000-4000-8000-000000000106'::uuid, '00000000-0000-4000-8000-000000000205'::uuid, '00000000-0000-4000-8000-000000000406'::uuid, 'COMPLETED', '2026-12-04 09:00:00+07'::timestamptz, 'Trần Ngọc Hân', '0901234106', 'Khám tổng quát trước khi đổi hạt.', '{"performed":"Khám tổng quát tim phổi và tai","findings":"Sức khỏe tốt, nhịp tim đều","notes":"Đổi hạt từ từ trong 7 ngày","weight":"3.2 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000535'::uuid, '00000000-0000-4000-8000-000000000106'::uuid, '00000000-0000-4000-8000-000000000205'::uuid, '00000000-0000-4000-8000-000000000417'::uuid, 'CANCELLED_BY_CUSTOMER', '2026-12-09 15:00:00+07'::timestamptz, 'Trần Ngọc Hân', '0901234106', NULL, NULL::jsonb, 'Trời mưa lớn không di chuyển được', 'Mưa ngập đường nên mình dời sang hôm khác.', NULL),

    -- 107: Đỗ Thiên Ngân
    ('00000000-0000-4000-8000-000000000536'::uuid, '00000000-0000-4000-8000-000000000107'::uuid, '00000000-0000-4000-8000-000000000206'::uuid, '00000000-0000-4000-8000-000000000409'::uuid, 'PENDING', '2026-12-19 14:00:00+07'::timestamptz, 'Đỗ Thiên Ngân', '0901234107', 'Miu khá hiền nhưng không thích nước vào mặt.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000537'::uuid, '00000000-0000-4000-8000-000000000107'::uuid, '00000000-0000-4000-8000-000000000206'::uuid, '00000000-0000-4000-8000-000000000407'::uuid, 'CANCELLED_BY_SHOP', '2026-12-11 10:00:00+07'::timestamptz, 'Đỗ Thiên Ngân', '0901234107', NULL, NULL::jsonb, 'Bác sĩ phụ trách có lịch cấp cứu', 'Phòng khám xin dời lịch tư vấn sang đầu giờ chiều.', '2026-12-11 14:00'),

    -- 108: Lê Mai Chi
    ('00000000-0000-4000-8000-000000000538'::uuid, '00000000-0000-4000-8000-000000000108'::uuid, '00000000-0000-4000-8000-000000000207'::uuid, '00000000-0000-4000-8000-000000000415'::uuid, 'PENDING', '2026-12-20 09:30:00+07'::timestamptz, 'Lê Mai Chi', '0901234108', 'Tắm và chải rụng lông cho bé Cua.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000539'::uuid, '00000000-0000-4000-8000-000000000108'::uuid, '00000000-0000-4000-8000-000000000207'::uuid, '00000000-0000-4000-8000-000000000406'::uuid, 'IN_PROGRESS', '2026-12-16 17:00:00+07'::timestamptz, 'Lê Mai Chi', '0901234108', 'Kiểm tra cân nặng và tẩy giun định kỳ.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000540'::uuid, '00000000-0000-4000-8000-000000000108'::uuid, '00000000-0000-4000-8000-000000000207'::uuid, '00000000-0000-4000-8000-000000000411'::uuid, 'COMPLETED', '2026-12-02 15:30:00+07'::timestamptz, 'Lê Mai Chi', '0901234108', NULL, '{"performed":"Cắt móng và vệ sinh tai ngoài","findings":"Tai sạch, móng cắt gọn","notes":"Bé nằm yên hợp tác","weight":"3.5 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000541'::uuid, '00000000-0000-4000-8000-000000000108'::uuid, '00000000-0000-4000-8000-000000000207'::uuid, '00000000-0000-4000-8000-000000000402'::uuid, 'CANCELLED_BY_CUSTOMER', '2026-12-08 11:00:00+07'::timestamptz, 'Lê Mai Chi', '0901234108', NULL, NULL::jsonb, 'Đổi ý chỉ tắm tại nhà', 'Tuần này mình tự chăm bé tại nhà rồi.', NULL),

    -- 109: Vũ Minh Tuấn
    ('00000000-0000-4000-8000-000000000542'::uuid, '00000000-0000-4000-8000-000000000109'::uuid, '00000000-0000-4000-8000-000000000208'::uuid, '00000000-0000-4000-8000-000000000408'::uuid, 'CONFIRMED', '2026-12-19 16:30:00+07'::timestamptz, 'Vũ Minh Tuấn', '0901234109', 'Tái khám da vùng tai cho Bơ.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000543'::uuid, '00000000-0000-4000-8000-000000000109'::uuid, '00000000-0000-4000-8000-000000000208'::uuid, '00000000-0000-4000-8000-000000000410'::uuid, 'CANCELLED_BY_SHOP', '2026-12-10 17:00:00+07'::timestamptz, 'Vũ Minh Tuấn', '0901234109', NULL, NULL::jsonb, 'Trùng lịch chăm sóc dài', 'Shop đề xuất dời sang sáng hôm sau.', '2026-12-11 09:30'),

    -- 110: Phạm Khánh Linh
    ('00000000-0000-4000-8000-000000000544'::uuid, '00000000-0000-4000-8000-000000000110'::uuid, '00000000-0000-4000-8000-000000000209'::uuid, '00000000-0000-4000-8000-000000000401'::uuid, 'PENDING', '2026-12-19 15:00:00+07'::timestamptz, 'Phạm Khánh Linh', '0901234110', 'Sữa rất thích được chải lông sau khi tắm.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000545'::uuid, '00000000-0000-4000-8000-000000000110'::uuid, '00000000-0000-4000-8000-000000000209'::uuid, '00000000-0000-4000-8000-000000000406'::uuid, 'CONFIRMED', '2026-12-18 09:00:00+07'::timestamptz, 'Phạm Khánh Linh', '0901234110', 'Kiểm tra khớp gối định kỳ cho Corgi.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000546'::uuid, '00000000-0000-4000-8000-000000000110'::uuid, '00000000-0000-4000-8000-000000000209'::uuid, '00000000-0000-4000-8000-000000000415'::uuid, 'COMPLETED', '2026-12-05 11:00:00+07'::timestamptz, 'Phạm Khánh Linh', '0901234110', 'Combo tắm tỉa và cắt móng.', '{"performed":"Tắm sấy, cắt tỉa lông và cắt móng","findings":"Cân nặng ổn định","notes":"Sữa ngoan, thích được vuốt ve","weight":"9.2 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000547'::uuid, '00000000-0000-4000-8000-000000000110'::uuid, '00000000-0000-4000-8000-000000000209'::uuid, '00000000-0000-4000-8000-000000000418'::uuid, 'CANCELLED_BY_CUSTOMER', '2026-12-07 08:30:00+07'::timestamptz, 'Phạm Khánh Linh', '0901234110', NULL, NULL::jsonb, 'Hủy chuyến đi', 'Chuyến công tác bị hoãn nên mình không cần gửi lưu trú nữa.', NULL),

    -- 111: Hồ Gia Phúc
    ('00000000-0000-4000-8000-000000000548'::uuid, '00000000-0000-4000-8000-000000000111'::uuid, '00000000-0000-4000-8000-000000000210'::uuid, '00000000-0000-4000-8000-000000000409'::uuid, 'PENDING', '2026-12-20 10:00:00+07'::timestamptz, 'Hồ Gia Phúc', '0901234111', 'Mochi lần đầu đi spa, nhờ shop dỗ bé nhẹ nhàng.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000549'::uuid, '00000000-0000-4000-8000-000000000111'::uuid, '00000000-0000-4000-8000-000000000210'::uuid, '00000000-0000-4000-8000-000000000407'::uuid, 'IN_PROGRESS', '2026-12-16 18:00:00+07'::timestamptz, 'Hồ Gia Phúc', '0901234111', 'Tư vấn lịch tẩy giun và tiêm dại.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000550'::uuid, '00000000-0000-4000-8000-000000000111'::uuid, '00000000-0000-4000-8000-000000000210'::uuid, '00000000-0000-4000-8000-000000000402'::uuid, 'COMPLETED', '2026-12-03 16:00:00+07'::timestamptz, 'Hồ Gia Phúc', '0901234111', NULL, '{"performed":"Tỉa gọn lông bàn chân và bụng","findings":"Da sạch sẽ","notes":"Mochi hợp tác tốt","weight":"3.4 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000551'::uuid, '00000000-0000-4000-8000-000000000111'::uuid, '00000000-0000-4000-8000-000000000210'::uuid, '00000000-0000-4000-8000-000000000420'::uuid, 'CANCELLED_BY_SHOP', '2026-12-11 15:00:00+07'::timestamptz, 'Hồ Gia Phúc', '0901234111', NULL, NULL::jsonb, 'Phòng mèo tạm hết chỗ', 'Khu vực trông giữ riêng cho mèo vừa đủ lượt nhận.', '2026-12-12 09:00'),

    -- 112: Võ Thảo Vy
    ('00000000-0000-4000-8000-000000000552'::uuid, '00000000-0000-4000-8000-000000000112'::uuid, '00000000-0000-4000-8000-000000000211'::uuid, '00000000-0000-4000-8000-000000000416'::uuid, 'PENDING', '2026-12-20 14:00:00+07'::timestamptz, 'Võ Thảo Vy', '0901234112', 'Lau kỹ nếp nhăn mặt cho Béo.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000553'::uuid, '00000000-0000-4000-8000-000000000112'::uuid, '00000000-0000-4000-8000-000000000211'::uuid, '00000000-0000-4000-8000-000000000419'::uuid, 'CONFIRMED', '2026-12-19 18:00:00+07'::timestamptz, 'Võ Thảo Vy', '0901234112', 'Lưu trú qua đêm phòng điều hòa.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000554'::uuid, '00000000-0000-4000-8000-000000000112'::uuid, '00000000-0000-4000-8000-000000000211'::uuid, '00000000-0000-4000-8000-000000000406'::uuid, 'COMPLETED', '2026-12-04 14:30:00+07'::timestamptz, 'Võ Thảo Vy', '0901234112', 'Khám định kỳ hô hấp cho Pug.', '{"performed":"Nghe tim phổi và kiểm tra đường thở","findings":"Hô hấp ổn định","notes":"Tránh vận động ngoài trời nắng gắt","weight":"7.8 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000555'::uuid, '00000000-0000-4000-8000-000000000112'::uuid, '00000000-0000-4000-8000-000000000211'::uuid, '00000000-0000-4000-8000-000000000401'::uuid, 'REJECTED_BY_SHOP', '2026-12-09 17:00:00+07'::timestamptz, 'Võ Thảo Vy', '0901234112', NULL, NULL::jsonb, 'Khung giờ cận giờ đóng cửa', 'Tắm sấy cần ít nhất 60 phút trước giờ đóng cửa.', '2026-12-10 15:00'),

    -- 113: Phan Hoàng Long
    ('00000000-0000-4000-8000-000000000556'::uuid, '00000000-0000-4000-8000-000000000113'::uuid, '00000000-0000-4000-8000-000000000212'::uuid, '00000000-0000-4000-8000-000000000407'::uuid, 'PENDING', '2026-12-20 15:30:00+07'::timestamptz, 'Phan Hoàng Long', '0901234113', 'Hỏi thêm về mũi tiêm 7 bệnh năm nay.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000557'::uuid, '00000000-0000-4000-8000-000000000113'::uuid, '00000000-0000-4000-8000-000000000212'::uuid, '00000000-0000-4000-8000-000000000410'::uuid, 'CONFIRMED', '2026-12-18 11:00:00+07'::timestamptz, 'Phan Hoàng Long', '0901234113', 'Tạo dáng đầu tròn kiểu Teddy cho Cà Chua.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000558'::uuid, '00000000-0000-4000-8000-000000000113'::uuid, '00000000-0000-4000-8000-000000000212'::uuid, '00000000-0000-4000-8000-000000000418'::uuid, 'COMPLETED', '2026-12-01 08:30:00+07'::timestamptz, 'Phan Hoàng Long', '0901234113', 'Gửi bé trong ngày do sửa nhà.', '{"performed":"Trông giữ ban ngày và cho ăn 2 bữa","findings":"Bé ăn ngon, ngủ trưa ngoan","notes":"Chủ đón đúng giờ lúc 17:30","weight":"4.5 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000559'::uuid, '00000000-0000-4000-8000-000000000113'::uuid, '00000000-0000-4000-8000-000000000212'::uuid, '00000000-0000-4000-8000-000000000417'::uuid, 'CANCELLED_BY_CUSTOMER', '2026-12-06 16:00:00+07'::timestamptz, 'Phan Hoàng Long', '0901234113', NULL, NULL::jsonb, 'Thay đổi kế hoạch cuối tuần', 'Mình xin hủy để tuần tới dẫn bé đi tắm kèm cắt móng luôn.', NULL),

    -- 114: Bác sĩ Minh Quân (SHOP_OWNER)
    ('00000000-0000-4000-8000-000000000560'::uuid, '00000000-0000-4000-8000-000000000114'::uuid, '00000000-0000-4000-8000-000000000216'::uuid, '00000000-0000-4000-8000-000000000402'::uuid, 'PENDING', '2026-12-21 09:00:00+07'::timestamptz, 'Bác sĩ Minh Quân', '0901234114', 'Tỉa gọn lông bàn chân và bụng cho Đậu.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000561'::uuid, '00000000-0000-4000-8000-000000000114'::uuid, '00000000-0000-4000-8000-000000000216'::uuid, '00000000-0000-4000-8000-000000000409'::uuid, 'CONFIRMED', '2026-12-19 09:30:00+07'::timestamptz, 'Bác sĩ Minh Quân', '0901234114', 'Combo tắm vệ sinh toàn diện và cắt móng.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000562'::uuid, '00000000-0000-4000-8000-000000000114'::uuid, '00000000-0000-4000-8000-000000000216'::uuid, '00000000-0000-4000-8000-000000000415'::uuid, 'COMPLETED', '2026-12-02 10:00:00+07'::timestamptz, 'Bác sĩ Minh Quân', '0901234114', NULL, '{"performed":"Tắm khử mùi và sấy phồng lông","findings":"Lông bóng mượt, không rụng nhiều","notes":"Bé rất thân thiện với nhân viên","weight":"24.5 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000563'::uuid, '00000000-0000-4000-8000-000000000114'::uuid, '00000000-0000-4000-8000-000000000216'::uuid, '00000000-0000-4000-8000-000000000419'::uuid, 'CANCELLED_BY_SHOP', '2026-12-12 18:00:00+07'::timestamptz, 'Bác sĩ Minh Quân', '0901234114', NULL, NULL::jsonb, 'Phòng cỡ lớn đã kín lịch', 'Phòng dành cho giống chó lớn tạm hết chỗ cuối tuần.', '2026-12-13 18:00'),

    -- 115: Ngọc Diệp Spa (SHOP_OWNER)
    ('00000000-0000-4000-8000-000000000564'::uuid, '00000000-0000-4000-8000-000000000115'::uuid, '00000000-0000-4000-8000-000000000217'::uuid, '00000000-0000-4000-8000-000000000406'::uuid, 'PENDING', '2026-12-21 10:30:00+07'::timestamptz, 'Ngọc Diệp Spa', '0901234115', 'Kiểm tra tuyến lệ cho Trà Sữa.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000565'::uuid, '00000000-0000-4000-8000-000000000115'::uuid, '00000000-0000-4000-8000-000000000217'::uuid, '00000000-0000-4000-8000-000000000401'::uuid, 'IN_PROGRESS', '2026-12-16 14:30:00+07'::timestamptz, 'Ngọc Diệp Spa', '0901234115', 'Chải kỹ phần lông dưới cổ cho bé.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000566'::uuid, '00000000-0000-4000-8000-000000000115'::uuid, '00000000-0000-4000-8000-000000000217'::uuid, '00000000-0000-4000-8000-000000000420'::uuid, 'COMPLETED', '2026-12-07 13:00:00+07'::timestamptz, 'Ngọc Diệp Spa', '0901234115', 'Gửi bé 2 tiếng buổi chiều.', '{"performed":"Trông giữ khu vực yên tĩnh riêng cho mèo","findings":"Bé ngủ ngoan, uống nước đầy đủ","notes":"Không có dấu hiệu căng thẳng","weight":"4.1 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000567'::uuid, '00000000-0000-4000-8000-000000000115'::uuid, '00000000-0000-4000-8000-000000000217'::uuid, '00000000-0000-4000-8000-000000000408'::uuid, 'CANCELLED_BY_CUSTOMER', '2026-12-11 09:00:00+07'::timestamptz, 'Ngọc Diệp Spa', '0901234115', NULL, NULL::jsonb, 'Bé đã khỏi hoàn toàn', 'Mắt bé đã hết chảy nước mắt nên mình xin hủy lịch tái khám.', NULL),

    -- 116: Tuấn Kiệt Hotel (SHOP_OWNER)
    ('00000000-0000-4000-8000-000000000568'::uuid, '00000000-0000-4000-8000-000000000116'::uuid, '00000000-0000-4000-8000-000000000218'::uuid, '00000000-0000-4000-8000-000000000411'::uuid, 'PENDING', '2026-12-21 14:00:00+07'::timestamptz, 'Tuấn Kiệt Hotel', '0901234116', 'Cắt móng và làm sạch tai cho Lu.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000569'::uuid, '00000000-0000-4000-8000-000000000116'::uuid, '00000000-0000-4000-8000-000000000218'::uuid, '00000000-0000-4000-8000-000000000416'::uuid, 'CONFIRMED', '2026-12-19 11:30:00+07'::timestamptz, 'Tuấn Kiệt Hotel', '0901234116', 'Tỉa gọn lông vùng chân và mông.', NULL::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000570'::uuid, '00000000-0000-4000-8000-000000000116'::uuid, '00000000-0000-4000-8000-000000000218'::uuid, '00000000-0000-4000-8000-000000000407'::uuid, 'COMPLETED', '2026-12-04 16:00:00+07'::timestamptz, 'Tuấn Kiệt Hotel', '0901234116', NULL, '{"performed":"Tư vấn tiêm phòng và kiểm tra sổ tiêm","findings":"Đủ điều kiện tiêm mũi tiếp theo vào tháng 1/2027","notes":"Tiếp tục theo dõi cân nặng","weight":"8.0 kg"}'::jsonb, NULL, NULL, NULL),
    ('00000000-0000-4000-8000-000000000571'::uuid, '00000000-0000-4000-8000-000000000116'::uuid, '00000000-0000-4000-8000-000000000218'::uuid, '00000000-0000-4000-8000-000000000402'::uuid, 'CANCELLED_BY_SHOP', '2026-12-10 14:00:00+07'::timestamptz, 'Tuấn Kiệt Hotel', '0901234116', NULL, NULL::jsonb, 'Nhân viên grooming nghỉ phép đột xuất', 'Shop xin hẹn lại vào sáng ngày hôm sau.', '2026-12-11 10:00')
) AS v(id, user_id, pet_id, service_id, status, scheduled_at, contact_name, contact_phone, booking_notes, care_result, cancellation_reason, cancellation_message, suggested_slot)
WHERE EXISTS (SELECT 1 FROM users u WHERE u.id = v.user_id)
  AND EXISTS (SELECT 1 FROM pets p WHERE p.id = v.pet_id AND p.user_id = v.user_id)
  AND EXISTS (SELECT 1 FROM services s WHERE s.id = v.service_id)
ON CONFLICT (id) DO NOTHING;

-- 3. Populate primary service lines in appointment_services for all seeded appointments.
INSERT INTO appointment_services (appointment_id, service_id, position, name, price, duration_minutes)
SELECT a.id, s.id, 0, s.name, s.price, s.duration_minutes
FROM appointments a
JOIN services s ON s.id = a.service_id
ON CONFLICT (appointment_id, service_id) DO NOTHING;

-- 4. Add secondary service lines for multi-service appointments (within the same shop).
INSERT INTO appointment_services (appointment_id, service_id, position, name, price, duration_minutes)
SELECT extra.appointment_id, s.id, 1, s.name, s.price, s.duration_minutes
FROM (VALUES
    ('00000000-0000-4000-8000-000000000518'::uuid, '00000000-0000-4000-8000-000000000402'::uuid),
    ('00000000-0000-4000-8000-000000000524'::uuid, '00000000-0000-4000-8000-000000000417'::uuid),
    ('00000000-0000-4000-8000-000000000546'::uuid, '00000000-0000-4000-8000-000000000417'::uuid),
    ('00000000-0000-4000-8000-000000000561'::uuid, '00000000-0000-4000-8000-000000000411'::uuid)
) AS extra(appointment_id, service_id)
JOIN appointments a ON a.id = extra.appointment_id
JOIN services base_s ON base_s.id = a.service_id
JOIN services s ON s.id = extra.service_id AND s.shop_id = base_s.shop_id
ON CONFLICT (appointment_id, service_id) DO NOTHING;
