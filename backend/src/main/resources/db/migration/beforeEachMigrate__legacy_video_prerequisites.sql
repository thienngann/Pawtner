-- Supply historical seed foreign keys when Flyway reaches V16 or resumes before V19.
-- Reserved accounts can only acquire demo passwords through the dev seeder.
DO $bootstrap$
BEGIN
    IF (EXISTS (SELECT 1 FROM flyway_schema_history WHERE version = '15' AND success)
        AND NOT EXISTS (SELECT 1 FROM flyway_schema_history WHERE version = '16' AND success))
        OR (EXISTS (SELECT 1 FROM flyway_schema_history WHERE version = '18' AND success)
        AND NOT EXISTS (SELECT 1 FROM flyway_schema_history WHERE version = '19' AND success)) THEN
        INSERT INTO users (id, email, username, password_hash, full_name, role) VALUES
            ('00000000-0000-4000-8000-000000000101', 'user@pawtner.demo', 'nguyenminhanh', '!legacy-video-seed-disabled', 'Nguyễn Minh Anh', 'USER'),
            ('00000000-0000-4000-8000-000000000102', 'owner@pawtner.demo', 'tranhoangnam', '!legacy-video-seed-disabled', 'Trần Hoàng Nam', 'SHOP_OWNER'),
            ('00000000-0000-4000-8000-000000000103', 'admin@pawtner.demo', 'lethaovy', '!legacy-video-seed-disabled', 'Lê Thảo Vy', 'ADMIN')
        ON CONFLICT (id) DO NOTHING;
        INSERT INTO users (id, email, username, password_hash, full_name, role) VALUES
            ('00000000-0000-4000-8000-000000000104', 'bao-tram@pawtner.demo', 'phambaotram', '!legacy-video-seed-disabled', 'Phạm Bảo Trâm', 'USER'),
            ('00000000-0000-4000-8000-000000000105', 'minh-khang@pawtner.demo', 'nguyenminhkhang', '!legacy-video-seed-disabled', 'Nguyễn Minh Khang', 'USER'),
            ('00000000-0000-4000-8000-000000000106', 'ngoc-han@pawtner.demo', 'tranngochan', '!legacy-video-seed-disabled', 'Trần Ngọc Hân', 'USER'),
            ('00000000-0000-4000-8000-000000000107', 'thien-ngan@pawtner.demo', 'dothienngan', '!legacy-video-seed-disabled', 'Đỗ Thiên Ngân', 'USER'),
            ('00000000-0000-4000-8000-000000000108', 'mai-chi@pawtner.demo', 'lemaichi', '!legacy-video-seed-disabled', 'Lê Mai Chi', 'USER'),
            ('00000000-0000-4000-8000-000000000109', 'minh-tuan@pawtner.demo', 'vuminhtuan', '!legacy-video-seed-disabled', 'Vũ Minh Tuấn', 'USER')
        ON CONFLICT (id) DO NOTHING;
    END IF;
END
$bootstrap$;
