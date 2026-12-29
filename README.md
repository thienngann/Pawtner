# Pawtner

- `frontend/` chứa ứng dụng React, TypeScript và Vite.
- `backend/` chứa API Spring Boot 4.2.0 dùng Java 21 và Maven Wrapper.

## Cấu trúc mã nguồn

```text
frontend/src/
├── main.tsx         # Khởi động ứng dụng
├── desktop/         # Giao diện máy tính và trang quản trị
├── mobile/
│   ├── MobileApp.tsx # Router cho giao diện mobile
│   ├── user/        # Hồ sơ cá nhân, thú cưng, bản đồ, lịch hẹn của user
│   ├── shop/        # Hồ sơ shop, quản lý lịch hẹn và cài đặt shop
│   └── shared/      # Đăng nhập, bảng tin, chat, tìm kiếm, điều hướng
├── features/        # Kiểu dữ liệu, dữ liệu mẫu và lưu trữ theo nghiệp vụ
├── shared/          # Component và tiện ích dùng lại giữa các giao diện
└── assets/          # Tài nguyên hình ảnh
```

Giao diện desktop và mobile dùng chung các module trong `features/`, `shared/`
và API trong `backend/`.

Backend đặt mã dùng chung trong `backend/src/main/java/pawtner/common`, endpoint
kiểm tra trạng thái trong `pawtner/health` và migration trong
`backend/src/main/resources/db/migration`.

## Yêu cầu cài đặt

- JDK 21, với `JAVA_HOME` trỏ tới JDK. Maven Wrapper tự tải Maven ở lần chạy đầu tiên.
- Docker đang chạy và có Docker Compose v2 trở lên.
- Node.js 22.12 trở lên và npm để chạy frontend.

## Chạy toàn bộ bằng Docker

Từ thư mục gốc, sao chép `.env.example` thành `.env` nếu chưa có, rồi chạy:

```powershell
docker compose up -d --build
```

Mở `http://localhost:3000`. Lệnh này chạy frontend, backend và PostgreSQL, đồng thời
nạp dữ liệu demo còn thiếu. Để không nạp, đặt `SPRING_PROFILES_ACTIVE=default` trong `.env`. Lần đầu
mất vài phút để tải image và thư viện. Nếu dùng bản đồ, điền Tilemap Key vào
`frontend/.env.local` trước khi build. Xem log bằng `docker compose logs -f backend`
và dừng bằng `docker compose down`; dữ liệu vẫn được giữ.

Để sửa code với tải lại nhanh, chỉ chạy PostgreSQL bằng Docker theo hướng dẫn dưới đây.
Nếu backend đang chạy trong Docker, dừng nó trước bằng `docker compose stop backend`
vì cả hai dùng cổng 8080.

## Chạy PostgreSQL và backend

Từ thư mục gốc, sao chép cấu hình dev và khởi động PostgreSQL.

```powershell
Copy-Item .env.example .env
docker compose up -d postgres
docker compose ps
```

Trên macOS hoặc Linux, dùng `cp .env.example .env` để sao chép. Chờ service
`postgres` báo `healthy`. Từ thư mục gốc, chạy backend bằng PowerShell.

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Trên macOS hoặc Linux, chạy `./mvnw spring-boot:run` từ `backend/`.
Backend đọc `DB_URL`, `DB_USERNAME` và `DB_PASSWORD` từ biến môi trường hoặc
`.env` ở thư mục gốc khi chạy lệnh từ `backend/`. Giá trị mặc định khớp với
cấu hình Compose, với PostgreSQL tại `127.0.0.1:55432`. Flyway chạy migration
khi backend khởi động. Hibernate dùng
`ddl-auto=validate` và các thay đổi schema được thực hiện qua migration.

API kiểm tra trạng thái tại `http://127.0.0.1:8080/api/health` trả về `{"status":"ok"}`.

Trên Windows, nếu `spring-boot:run` báo `ClassNotFoundException` khi đường dẫn
repo có ký tự có dấu, chạy các lệnh dưới đây từ thư mục gốc. Dùng một ký tự ổ
đĩa còn trống thay cho `P:` nếu cần.

```powershell
subst P: (Get-Location).Path
cd P:\backend
.\mvnw.cmd spring-boot:run
```

Sau khi dừng backend, rời ổ đĩa tạm rồi chạy `subst P: /D` để gỡ ánh xạ.

## Dữ liệu demo

Khởi động PostgreSQL bằng `docker compose up -d --wait postgres` từ thư mục gốc.
Trong `backend/`, bật profile `dev` để thêm dữ liệu demo sau khi Flyway cập nhật schema.

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```

Trên macOS hoặc Linux, chạy `./mvnw spring-boot:run -Dspring-boot.run.profiles=dev`.
Mỗi lần khởi động với profile này sẽ bổ sung các bản ghi demo còn thiếu theo UUID
cố định. Lệnh khởi động mặc định không chạy seed.

| UUID (`X-Dev-User-Id`) | Username | Họ tên | Email | Mật khẩu demo | Vai trò | Cửa hàng demo được gán |
| --- | --- | --- | --- | --- | --- | --- |
| `00000000-0000-4000-8000-000000000101` | `nguyenminhanh` | Nguyễn Minh Anh | `user@pawtner.demo` | `PawtnerDemo2026!` | `USER` | — |
| `00000000-0000-4000-8000-000000000102` | `tranhoangnam` | Trần Hoàng Nam | `owner@pawtner.demo` | `PawtnerDemo2026!` | `SHOP_OWNER` | Milu Pet Spa |
| `00000000-0000-4000-8000-000000000103` | `lethaovy` | Lê Thảo Vy | `admin@pawtner.demo` | `PawtnerDemo2026!` | `ADMIN` | — |
| `00000000-0000-4000-8000-000000000104` | `phambaotram` | Phạm Bảo Trâm | `bao-tram@pawtner.demo` | `PawtnerDemo2026!` | `USER` | — |
| `00000000-0000-4000-8000-000000000105` | `nguyenminhkhang` | Nguyễn Minh Khang | `minh-khang@pawtner.demo` | `PawtnerDemo2026!` | `USER` | — |
| `00000000-0000-4000-8000-000000000106` | `tranngochan` | Trần Ngọc Hân | `ngoc-han@pawtner.demo` | `PawtnerDemo2026!` | `USER` | — |
| `00000000-0000-4000-8000-000000000107` | `dothienngan` | Đỗ Thiên Ngân | `thien-ngan@pawtner.demo` | `PawtnerDemo2026!` | `USER` | — |
| `00000000-0000-4000-8000-000000000108` | `lemaichi` | Lê Mai Chi | `mai-chi@pawtner.demo` | `PawtnerDemo2026!` | `USER` | — |
| `00000000-0000-4000-8000-000000000109` | `vuminhtuan` | Vũ Minh Tuấn | `minh-tuan@pawtner.demo` | `PawtnerDemo2026!` | `USER` | — |
| `00000000-0000-4000-8000-000000000110` | `phamlinh` | Phạm Khánh Linh | `linh.pham@pawtner.demo` | `PawtnerDemo2026!` | `SHOP_OWNER` | PetLovers Store |
| `00000000-0000-4000-8000-000000000111` | `hophuc` | Hồ Gia Phúc | `phuc.ho@pawtner.demo` | `PawtnerDemo2026!` | `SHOP_OWNER` | PawCare Clinic |
| `00000000-0000-4000-8000-000000000112` | `vovy` | Võ Thảo Vy | `vy.vo@pawtner.demo` | `PawtnerDemo2026!` | `USER` | — |
| `00000000-0000-4000-8000-000000000113` | `phanlong` | Phan Hoàng Long | `long.phan@pawtner.demo` | `PawtnerDemo2026!` | `SHOP_OWNER` | Nhà Của Cún Mèo |
| `00000000-0000-4000-8000-000000000114` | `petproowner` | Bác sĩ Minh Quân | `petpro.owner@pawtner.demo` | `PawtnerDemo2026!` | `SHOP_OWNER` | Bệnh viện thú y PetPro |
| `00000000-0000-4000-8000-000000000115` | `pawpawowner` | Ngọc Diệp Spa | `pawpaw.owner@pawtner.demo` | `PawtnerDemo2026!` | `SHOP_OWNER` | PetCare PawPaw |
| `00000000-0000-4000-8000-000000000116` | `happypawsowner` | Tuấn Kiệt Hotel | `happypaws.owner@pawtner.demo` | `PawtnerDemo2026!` | `SHOP_OWNER` | Happy Paws Hotel |

Các cửa hàng được tạo thêm trong cơ sở dữ liệu local hiện tại có chủ sở hữu sau.

| Username | Họ tên | Cửa hàng sở hữu |
| --- | --- | --- |
| `nguyenminhanh` | Nguyễn Minh Anh | Thú Y Demo 1 |
| `phambaotram` | Phạm Bảo Trâm | demo |
| `tranngochan` | Trần Ngọc Hân | PET SHOP Demo 2 |
| `ngannguyenthien` | Ngân Nguyễn Thiên | Pet shop |

| Cửa hàng demo | Dịch vụ | Đánh giá |
| --- | ---: | ---: |
| Nhà Của Cún Mèo | 2 | 1 |
| PetLovers Store | 3 | 3 |
| Bệnh viện thú y PetPro | 3 | 1 |
| PetCare PawPaw | 3 | 3 |
| PawCare Clinic | 3 | 1 |
| Milu Pet Spa | 3 | 1 |
| Happy Paws Hotel | 3 | 1 |
| **Tổng** | **20** | **11** |

Tổng cộng có 16 tài khoản demo (8 `USER`, 7 `SHOP_OWNER`, 1 `ADMIN`): 9 tài khoản (`...0101`–`...0109`, gồm 6 tài khoản người đánh giá) được nạp từ `db/demo/seed.sql` khi chạy với profile `dev`, và 7 tài khoản (`...0110`–`...0116`) được thêm sẵn qua Flyway migration `V16__seed_user_shop_accounts_and_20_videos.sql` (cùng thú cưng, bài đăng và lịch hẹn ở các migration `V16`–`V21`).
Mỗi tài khoản demo trong bảng sở hữu tối đa một cửa hàng.
API tính điểm trung bình và số lượt từ bảng đánh giá. Ảnh demo được Vite phục vụ
từ `frontend/public/demo/shops/`. Dùng mục **Tìm kiếm** để mở trang chi tiết và đánh giá của từng cửa hàng.

Các tài khoản trên là dữ liệu PostgreSQL dành cho dev. Chỉ dùng mật khẩu này trong môi trường dev.

Để dựng lại DB từ đầu, dừng backend rồi chạy các lệnh sau từ thư mục gốc.
Lệnh `docker compose down -v` xóa toàn bộ dữ liệu trong volume PostgreSQL của dự án.

```powershell
docker compose down -v
docker compose up -d --wait postgres
```

Sau đó khởi động lại backend với profile `dev`.

## Chạy test backend

Giữ PostgreSQL từ Compose đang chạy. Từ `backend/`, chạy `.\mvnw.cmd test`
trên Windows hoặc `./mvnw test` trên macOS/Linux. Test tích hợp khởi động Spring,
kết nối PostgreSQL, kiểm tra đủ năm bảng và xác nhận lần gọi Flyway tiếp theo
không áp dụng lại migration.

## Định dạng lỗi API

`ApiException` nhận HTTP status, mã lỗi, thông báo và các lỗi theo trường.
Ví dụ, khi một endpoint phát hiện email trùng, nó có thể truyền
`HttpStatus.CONFLICT` cùng các giá trị sau để trả HTTP 409.

```json
{"code":"EMAIL_ALREADY_EXISTS","message":"Email này đã được sử dụng.","fieldErrors":{"email":"Vui lòng dùng email khác."}}
```

## Chạy frontend

Dùng Node.js và npm. Từ thư mục gốc, mở terminal khác và chạy:

```powershell
cd frontend
npm ci
npm run dev
```

Mở địa chỉ Vite in ra trong terminal. Vite chuyển các yêu cầu `/api` đến
backend ở cổng 8080. Nếu Vite dùng cổng mặc định, kiểm tra proxy bằng
`curl.exe http://localhost:5173/api/health` trên Windows hoặc
`curl http://localhost:5173/api/health` trên macOS/Linux.

PostgreSQL lưu bài đăng demo cùng URL video và ảnh bìa. Spring Boot phục vụ
các file demo tại `/assets/feed-videos/`. Vite chuyển tiếp đường dẫn này trong
môi trường dev. Khi triển khai frontend và backend riêng, cấu hình reverse proxy
chuyển `/assets/feed-videos/` đến backend giống như `/api/`.

## Deploy backend lên Railway

Backend được build bằng `backend/Dockerfile`. Database là dịch vụ PostgreSQL của
Railway; Railway không chạy trực tiếp `docker-compose.yml`, mỗi phần là một dịch vụ.

1. Trong project Railway, thêm dịch vụ **PostgreSQL**.
2. Thêm dịch vụ từ repo GitHub và đặt **Root Directory** là `/backend`.
3. Gắn volume vào dịch vụ backend tại `/app/uploads`. Thiếu volume, video người
   dùng tải lên sẽ mất sau mỗi lần deploy.
4. Đặt các biến dưới đây cho dịch vụ backend. Đổi `Postgres` nếu dịch vụ database
   có tên khác. Không dùng thẳng `DATABASE_URL` vì JDBC cần định dạng riêng.
5. Đặt **Healthcheck Path** là `/api/health`.

```text
DB_URL=jdbc:postgresql://${{Postgres.PGHOST}}:${{Postgres.PGPORT}}/${{Postgres.PGDATABASE}}
DB_USERNAME=${{Postgres.PGUSER}}
DB_PASSWORD=${{Postgres.PGPASSWORD}}
AUTH_COOKIE_SECURE=true
PAWTNER_VIDEO_FEED_CURSOR_SECRET=<chuỗi ngẫu nhiên dài>
```

Thêm `VIETMAP_SERVICES_KEY` và các biến `SMTP_*` như trong `.env.example`.
Railway tự cấp `PORT`. Flyway tạo schema ở lần khởi động đầu tiên.

Migration đã tạo sẵn một phần dữ liệu demo. Để nạp đủ, đặt thêm
`SPRING_PROFILES_ACTIVE=dev`. Chỉ dùng cho bản demo: mật khẩu của các tài khoản demo,
gồm cả tài khoản admin, được ghi công khai trong README này.

Để deploy frontend, thêm một dịch vụ nữa từ cùng repo với **Root Directory** là
`/frontend`, rồi đặt `BACKEND_URL` và `VITE_VIETMAP_TILEMAP_KEY`. Đặt `PORT=8080` cho
dịch vụ backend để địa chỉ nội bộ cố định, và đổi `backend` nếu dịch vụ có tên khác.

```text
BACKEND_URL=http://${{backend.RAILWAY_PRIVATE_DOMAIN}}:8080
```

Chỉ cần tạo tên miền công khai cho frontend. Nginx chuyển tiếp `/api`, `/uploads` và
`/assets/feed-videos/` đến backend trên cùng tên miền, vì cookie đăng nhập dùng
`SameSite=Strict`.

## Chuẩn bị VIETMAP cho Issue #15

| Khóa | File cục bộ | Biến môi trường |
| --- | --- | --- |
| Services Key | `.env` ở thư mục gốc | `VIETMAP_SERVICES_KEY` |
| Tilemap Key | `frontend/.env.local` | `VITE_VIETMAP_TILEMAP_KEY` |

Thêm `VIETMAP_SERVICES_KEY=<Services Key>` vào `.env` hiện có. Khi backend chạy
từ `backend/`, Spring nạp file này và ánh xạ khóa vào `pawtner.vietmap.services-key`.
Nếu chưa có `frontend/.env.local`, sao chép `frontend/.env.example` sang đó rồi
điền giá trị Tilemap Key vào dòng `VITE_VIETMAP_TILEMAP_KEY=`. Giữ khóa thật trong
hai file cục bộ đã được Git bỏ qua và để trống giá trị trong các file `.env.example`.

Vite cung cấp Tilemap Key qua `import.meta.env.VITE_VIETMAP_TILEMAP_KEY` khi mã
frontend sử dụng biến này. Khóa sẽ xuất hiện trong yêu cầu tải bản đồ của trình
duyệt. Cấu hình HTTP referer được phép trên VIETMAP Console cho tên miền triển
khai và địa chỉ dev dùng để kiểm thử. Backend gửi Services Key qua tham số
`apikey` trong các yêu cầu tra cứu đến VIETMAP. [Quản lý khóa VIETMAP](https://maps.vietmap.vn/docs/map-api/console/manage-api-key/)

| Nhu cầu | SDK hoặc API dự kiến |
| --- | --- |
| Bản đồ nền web | Dùng `@vietmap/vietmap-gl-js` và style `https://maps.vietmap.vn/maps/styles/tm/style.json?apikey=<Tilemap Key>`. [Web GL SDK](https://maps.vietmap.vn/docs/sdk-web-gl/overview/) |
| Gợi ý khi nhập | Backend gọi `GET /api/autocomplete/v4` với `text` từ 2 ký tự, có thể thêm `focus=lat,lng` để ưu tiên kết quả gần vị trí người dùng. Hiển thị `display`, giữ `ref_id` của từng gợi ý và chờ khoảng 300 ms sau lần gõ cuối trước khi gửi. [Autocomplete v4](https://maps.vietmap.vn/docs/map-api/autocomplete-version/autocomplete-v4/) · [Hướng dẫn tích hợp ô địa chỉ](https://maps.vietmap.vn/docs/map-api/use-cases/checkout-address-guide/) |
| Lấy tọa độ khi chọn gợi ý | Backend gọi `GET /api/place/v4` với `refid` là `ref_id` nguyên vẹn, gồm cả tiền tố. Dùng `lat` và `lng` trả về để đặt ghim. [Place v4](https://maps.vietmap.vn/docs/map-api/place-v4/) |
| Kéo ghim và cập nhật địa chỉ | Bật `draggable` cho ghim chỉnh vị trí. Khi có `dragend`, đọc `getLngLat()` và gửi tọa độ về Pawtner để backend gọi `GET /api/reverse/v4` với `lat` và `lng`. Dùng địa chỉ gần nhất làm gợi ý và giữ tọa độ người dùng đã thả ghim. [Marker](https://maps.vietmap.vn/docs/sdk-web-gl/docs/classes/Marker/) · [Reverse v4](https://maps.vietmap.vn/docs/map-api/reverse-version/reverse-v4/) |
| Ghim cửa hàng | Frontend gọi `GET /api/shops/map` của Pawtner với `neLat`, `neLng`, `swLat`, `swLng` từ khung nhìn hoặc `lat`, `lng`, `radiusKm`. Đặt ghim từ `items` theo `[longitude, latitude]`, cập nhật sau khi di chuyển hoặc thu phóng bản đồ và dùng `hasMore` để kiểm tra trang tiếp theo. |

### Kiểm tra kết nối và chất lượng địa chỉ

1. **Services Key.** Dùng HTTP client cục bộ với khóa lưu trong biến riêng để
   thử `Autocomplete → Place → Reverse` trên `https://maps.vietmap.vn`. Bắt đầu
   với `197 Trần Phú, TP.HCM`. Xác nhận HTTP `200`, có `ref_id`, có cặp `lat`/`lng`
   và Reverse trả về địa chỉ gần điểm đã gửi. Nếu nhận `401`, kiểm tra khóa.
   Nếu nhận `423`, kiểm tra quyền dùng API và hạn mức. Che `apikey` khi chia sẻ
   request hoặc log. [VIETMAP Quickstart](https://maps.vietmap.vn/docs/map-api/quickstart/)
2. **Tilemap Key.** Chạy ví dụ Web GL trong Quickstart bằng trang thử cục bộ
   bên ngoài mã nguồn ứng dụng, phục vụ qua địa chỉ dev đã cho phép trên Console.
   Kiểm tra style và các tile tải thành công trong Network, rồi thử phóng to và
   thu nhỏ để xác nhận bản đồ nền hiển thị. [Ví dụ hiển thị bản đồ](https://maps.vietmap.vn/docs/map-api/quickstart/#4-show-it-on-a-map)
3. **Ghim cửa hàng.** Khi backend chạy, thử
   `GET /api/shops/map?neLat=11&neLng=107&swLat=10&swLng=106`. Kiểm tra `items`
   với một cửa hàng công khai có tọa độ đã biết trong khung. Đối chiếu tọa độ
   cửa hàng với vị trí ghim trên bản đồ thử.
4. **Địa chỉ Việt Nam.** Chọn địa chỉ đã biết tọa độ ở cả thành phố và nông thôn.
   Thử bản có dấu, không dấu, địa chỉ có hẻm, tên đường trùng ở nhiều tỉnh và
   địa chỉ theo đơn vị hành chính cũ/mới. Dùng `display_type=5` ở Autocomplete và
   Reverse để đối chiếu địa chỉ mới với `data_old` khi có. Ghi thứ hạng của gợi ý
   đúng, độ lệch giữa ghim và vị trí thực, rồi kéo ghim sang số nhà lân cận để
   kiểm tra địa chỉ Reverse. [Định dạng địa chỉ v4](https://maps.vietmap.vn/docs/map-api/autocomplete-version/autocomplete-v4/#display-type-options)
