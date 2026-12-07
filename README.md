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

## Chạy PostgreSQL và backend

Từ thư mục gốc, sao chép cấu hình dev và khởi động PostgreSQL.

```powershell
Copy-Item .env.example .env
docker compose up -d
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

Khởi động PostgreSQL bằng `docker compose up -d --wait` từ thư mục gốc.
Trong `backend/`, bật profile `dev` để thêm dữ liệu demo sau khi Flyway cập nhật schema.

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=dev"
```

Trên macOS hoặc Linux, chạy `./mvnw spring-boot:run -Dspring-boot.run.profiles=dev`.
Mỗi lần khởi động với profile này sẽ bổ sung các bản ghi demo còn thiếu theo UUID
cố định. Lệnh khởi động mặc định không chạy seed.

| UUID (`X-Dev-User-Id`) | Username | Họ tên | Email | Mật khẩu demo | Vai trò |
| --- | --- | --- | --- | --- | --- |
| `00000000-0000-4000-8000-000000000101` | `nguyenminhanh` | Nguyễn Minh Anh | `user@pawtner.demo` | `PawtnerDemo2026!` | `USER` |
| `00000000-0000-4000-8000-000000000102` | `tranhoangnam` | Trần Hoàng Nam | `owner@pawtner.demo` | `PawtnerDemo2026!` | `SHOP_OWNER` |
| `00000000-0000-4000-8000-000000000103` | `lethaovy` | Lê Thảo Vy | `admin@pawtner.demo` | `PawtnerDemo2026!` | `ADMIN` |
| `00000000-0000-4000-8000-000000000104` | `phambaotram` | Phạm Bảo Trâm | `bao-tram@pawtner.demo` | `PawtnerDemo2026!` | `USER` |
| `00000000-0000-4000-8000-000000000105` | `nguyenminhkhang` | Nguyễn Minh Khang | `minh-khang@pawtner.demo` | `PawtnerDemo2026!` | `USER` |
| `00000000-0000-4000-8000-000000000106` | `tranngochan` | Trần Ngọc Hân | `ngoc-han@pawtner.demo` | `PawtnerDemo2026!` | `USER` |
| `00000000-0000-4000-8000-000000000107` | `dothienngan` | Đỗ Thiên Ngân | `thien-ngan@pawtner.demo` | `PawtnerDemo2026!` | `USER` |
| `00000000-0000-4000-8000-000000000108` | `lemaichi` | Lê Mai Chi | `mai-chi@pawtner.demo` | `PawtnerDemo2026!` | `USER` |
| `00000000-0000-4000-8000-000000000109` | `vuminhtuan` | Vũ Minh Tuấn | `minh-tuan@pawtner.demo` | `PawtnerDemo2026!` | `USER` |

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

Seed có 9 tài khoản (gồm 6 tài khoản người đánh giá), 2 thú cưng và 3 lịch hẹn.
API tính điểm trung bình và số lượt từ bảng đánh giá. Ảnh demo được Vite phục vụ
từ `frontend/public/demo/shops/`. Dùng mục **Tìm kiếm** để mở trang chi tiết và đánh giá của từng cửa hàng.

Các tài khoản trên là dữ liệu PostgreSQL dành cho dev. Chỉ dùng mật khẩu này trong môi trường dev.

Để dựng lại DB từ đầu, dừng backend rồi chạy các lệnh sau từ thư mục gốc.
Lệnh `docker compose down -v` xóa toàn bộ dữ liệu trong volume PostgreSQL của dự án.

```powershell
docker compose down -v
docker compose up -d --wait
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
