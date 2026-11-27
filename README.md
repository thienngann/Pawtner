# Pawtner

- `frontend/` chứa ứng dụng React, TypeScript và Vite.
- `backend/` chứa API Java dùng HTTP server có sẵn trong JDK.

## Chạy backend

Dùng JDK 21 trở lên. Từ thư mục gốc, mở một terminal và chạy:

```powershell
cd be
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
