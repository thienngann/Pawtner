# Pawtner

- `frontend/` chứa ứng dụng React, TypeScript và Vite.
- `backend/` chứa API Java dùng HTTP server có sẵn trong JDK.

## Cấu trúc mã nguồn

```text
frontend/src/
├── main.tsx         # Khởi động ứng dụng
├── mobile/
│   ├── MobileApp.tsx # Router cho giao diện mobile
│   ├── user/        # Hồ sơ cá nhân, thú cưng, bản đồ, lịch hẹn của user
│   ├── shop/        # Hồ sơ shop, quản lý lịch hẹn và cài đặt shop
│   └── shared/      # Đăng nhập, bảng tin, chat, tìm kiếm, điều hướng
├── features/        # Kiểu dữ liệu, dữ liệu mẫu và lưu trữ theo nghiệp vụ
├── shared/          # Component và tiện ích dùng lại giữa các giao diện
└── assets/          # Tài nguyên hình ảnh
```

Khi triển khai desktop, thêm `frontend/src/desktop/` theo cùng cấu trúc
`user/`, `shop/`, `shared/`. Desktop có thể dùng lại các module trong
`features/` và `shared/`. API trong `backend/` phục vụ chung các giao diện.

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
