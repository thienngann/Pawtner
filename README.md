# Pawtner

- `frontend/` chứa ứng dụng React, TypeScript và Vite.
- `backend/` chứa API Java dùng HTTP server có sẵn trong JDK.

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

## Chạy backend

Dùng JDK 21 trở lên. Từ thư mục gốc, mở một terminal và chạy:

```powershell
cd backend
java src/main/java/pawtner/PawtnerApplication.java
```

API kiểm tra trạng thái tại `http://127.0.0.1:8080/api/health` trả về `{"status":"ok"}`.

## Chạy frontend

Dùng Node.js và npm. Từ thư mục gốc, mở terminal khác và chạy:

```powershell
cd frontend
npm ci
npm run dev
```

Mở địa chỉ Vite in ra trong terminal. Khi chạy chế độ phát triển, Vite chuyển các yêu cầu `/api` đến backend Java. Ví dụ, mở `/api/health` trên cùng địa chỉ Vite để kiểm tra kết nối.

## Đăng nhập demo

Mở `/login` và dùng email mẫu bên dưới. Mật khẩu demo quyết định luồng đăng nhập.

| Luồng demo | Email mẫu | Mật khẩu | Sau khi đăng nhập |
| --- | --- | --- | --- |
| Đã có cửa hàng | `owner@pawtner.demo` | `1` | Vào bảng tin với giao diện người dùng |
| Chưa có cửa hàng | `user@pawtner.demo` | `2` | Vào bảng tin với giao diện người dùng |
| Quản trị viên | `admin@pawtner.demo` | `3` | Vào trang quản trị |

Để thử luồng cửa hàng, dùng giao diện mobile hoặc bật chế độ mô phỏng điện thoại
trong trình duyệt. Vào **Hồ sơ → Cài đặt → Chuyển sang tài khoản chủ cửa hàng**.
Với mật khẩu `1`, thao tác này mở hồ sơ cửa hàng. Với mật khẩu `2`, thao tác này
mở trang đăng ký cửa hàng hoặc hồ sơ đăng ký đã lưu cho email đó.
