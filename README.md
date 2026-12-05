# Anime Gacha

## Thông tin nhóm và repository

- Mã nhóm: Nhóm 11
- Tên repository: `11_RIPT1306-20261-03_LTW_CuoiKy`
- Link repository Git: https://github.com/nhanndptit-art/11_RIPT1306-20261-03_LTW_CuoiKy
- Link dự án: https://btl-ltw-ck-frontend.onrender.com/ 

## Cấu trúc dự án

- `client/`: giao diện React chạy bằng Vite.
- `server/`: API Express/Socket.IO, script và schema database.

## Yêu cầu

- Node.js 18 trở lên và npm.
- MySQL 8 trở lên.
- Git.

## Cài đặt và chạy

### 1. Khởi tạo database

Schema tự tạo database `anime_cyber_gacha` và các bảng:

```powershell
Get-Content .\server\database\database_structure.sql | mysql -u root -p
```

Trên macOS/Linux:

```bash
mysql -u root -p < server/database/database_structure.sql
```

### 2. Cấu hình và chạy server

Tạo `server\.env` từ mẫu:

```powershell
Copy-Item server\.env.example server\.env
```

Trên macOS/Linux:

```bash
cp server/.env.example server/.env
```

Điền `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` và `DB_NAME` trong
`server/.env`. Không commit file `.env`. Nếu bật upload ảnh Cloudinary, điền
thêm các biến Cloudinary được liệt kê trong file mẫu.

Cài dependency rồi chạy seed ở bước kế tiếp:

```bash
cd server
npm install
```

### 3. Tạo dữ liệu ban đầu

Sau khi đã tạo schema và cấu hình database, chạy seed catalog từ terminal tại
`server/`:

```bash
cd server
npm run seed
```

Seed tạo tối đa 10 tầng boss, một thẻ và một banner; có thể chạy lại an toàn
và không tạo tài khoản demo. Không chạy seed trước khi khởi tạo schema.

### 4. Chạy server

Khởi động API:

```bash
cd server
npm run dev
```

API local mặc định chạy tại `http://localhost:5000`; health check:
`http://localhost:5000/api/health`.

### 5. Cấu hình và chạy client

Tạo `client\.env` từ mẫu:

```powershell
Copy-Item client\.env.example client\.env
```

Trên macOS/Linux:

```bash
cp client/.env.example client/.env
```

Khi chạy local, đặt `VITE_API_BASE_URL=http://localhost:5000/api` trong
`client/.env`. Mở terminal mới:

```bash
cd client
npm install
npm run dev
```

Mở URL Vite hiển thị trong terminal, thường là `http://localhost:5173`.

## Tài khoản demo

### Vai trò user

- Tên đăng nhập: cyber_runner_test_roll
- Email:
- Mật khẩu: Mật khẩu được gửi trong tài liệu gửi riêng cho giảng viên

### Vai trò admin

- Tên đăng nhập: cyber_runner
- Email:
- Mật khẩu: Mật khẩu được gửi trong tài liệu gửi riêng cho giảng viên

## Build và kiểm thử

Build client:

```bash
cd client
npm run build
```

Kiểm thử server:

```bash
cd server
npm test
```
