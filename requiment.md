# Hướng dẫn chạy dự án

Dự án gồm:

- `backend`: API Express.js và kết nối MySQL.
- `frontend`: giao diện React chạy bằng Vite.

## Yêu cầu môi trường

- Node.js 18 trở lên và npm.
- MySQL 8 trở lên (hoặc một máy chủ MySQL tương thích).
- Git.

Kiểm tra phiên bản:

```bash
node --version
npm --version
mysql --version
```

## 1. Clone dự án

```bash
git clone <https://github.com/nhanndptit-art/btl_ltw_CK>
cd webCK
```
<!-- tạm bỏ qua, được hướng dẫn trực tiếp bởi Nhân
## 2. Cài đặt và khởi tạo database

Tạo database, bảng và dữ liệu mẫu bằng file `database.sql`:

```bash
mysql -u root -p < database.sql
```

Nếu dùng Windows PowerShell và lệnh chuyển hướng ở trên không hoạt động, chạy:

```powershell
Get-Content .\database.sql | mysql -u root -p
```
-->

## Migration cho trang quản lý tài khoản

Sau khi đã cập nhật schema tài khoản, tạo bảng nhật ký quản trị bằng migration:

```powershell
Get-Content .\database-migration-admin-users.sql | mysql -u root -p
```

## Migration cho trang quản lý thẻ bài

Sau khi cập nhật schema, chạy migration để giữ trạng thái phát hành cho các thẻ cũ và
đảm bảo tên thẻ không bị trùng:

```powershell
Get-Content .\database-migration-admin-cards.sql | mysql -u root -p
```

Ảnh thẻ tải lên ở môi trường local được lưu trong `backend/uploads/cards` và được phục vụ qua
backend. Trên production, cấu hình Cloudinary để ảnh không mất khi Render khởi động lại hoặc deploy
bản mới; nếu chưa cấu hình Cloudinary, API sẽ từ chối upload ảnh thay vì lưu tạm rồi làm mất ảnh.
Các ảnh tĩnh đã commit trong Git vẫn có thể tiếp tục dùng từ `frontend/src/assets`.

## Đặt lại mật khẩu thủ công bằng CLI admin

Luồng này không yêu cầu đăng nhập MySQL client hay nhập câu SQL. Script backend dùng cấu hình
`backend/.env`, tạo mật khẩu tạm ngẫu nhiên, xóa trạng thái khóa đăng nhập, ghi audit log và yêu
cầu tài khoản đổi mật khẩu sau lần đăng nhập kế tiếp. Mật khẩu tạm chỉ được in một lần sau khi
giao dịch thành công; gửi cho người dùng qua kênh riêng đã xác minh.
Script vẫn kết nối tới MySQL bằng connection pool của backend để cập nhật dữ liệu; không cần thao
tác SQL thủ công.

Trước khi cập nhật backend lần đầu, chạy migration một lần trên đúng database mà backend sẽ dùng.
Lệnh có thể chạy lại an toàn:

```powershell
cd backend
npm run migrate:password-reset
```

Migration này chỉ thêm `auth_version` và `must_change_password`; các schema tài khoản và
`user_audit_logs` phải được khởi tạo từ trước. Chạy migration thành công trước khi khởi động phiên
bản backend mới.

Sau khi migration thành công, admin chạy:

```powershell
npm run admin:reset-password
```

Nhập username admin đang hoạt động, username chính xác của tài khoản cần đặt lại, mật khẩu admin (nhập
ẩn) rồi xác nhận bằng `RESET <username>`. Script hiển thị mật khẩu tạm; người dùng đăng nhập bằng
mật khẩu đó và được chuyển thẳng đến trang đặt mật khẩu mới (12–128 ký tự). Không bật PowerShell
transcription hoặc lưu output terminal khi thực hiện. Script không kích hoạt lại tài khoản đã bị
vô hiệu hóa.

Migration thêm `auth_version` và `must_change_password` vào `users`. Mật khẩu tạm được băm tương
thích với cơ chế đăng nhập hiện tại; version token tăng để thu hồi các phiên JWT cũ. Sau khi đổi
mật khẩu thành công, người dùng nhận phiên mới và có thể tiếp tục sử dụng ứng dụng.

## 3. Cấu hình backend

Mở terminal tại thư mục gốc:

```bash
copy backend\.env.example backend\.env
```

Trong macOS/Linux, dùng:

```bash
cp backend/.env.example backend/.env
```

Điền thông tin MySQL thật vào `backend/.env`. Không đưa file này lên Git.

Đặt `FRONTEND_URL` thành origin chính xác của frontend đã deploy (không có dấu `/` cuối), ví dụ
`https://btl-ltw-ck-frontend.onrender.com`. Có thể cho phép nhiều origin, phân cách bằng dấu phẩy.
CORS được áp dụng cho cả Express API và Socket.IO; origin Render production này cũng được bật mặc
định trong backend.

Để lưu ảnh upload bền vững, tạo tài khoản Cloudinary rồi điền cả ba giá trị
`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` và `CLOUDINARY_API_SECRET` vào `backend/.env`.
Không commit các giá trị này. Khi đủ cấu hình, ảnh mới sẽ được upload lên Cloudinary và URL HTTPS
được lưu vào database. Nếu không cấu hình, local dùng `backend/uploads/cards`; production sẽ báo
lỗi rõ ràng khi admin upload.

Cài thư viện và chạy backend:

```bash
cd backend
npm install
npm run dev
```

Backend chạy mặc định tại `http://localhost:5000`. Kiểm tra nhanh bằng:

```bash
curl http://localhost:5000/api/health
```

Có thể dùng `npm start` thay cho `npm run dev` để chạy không bật chế độ tự khởi động lại.

## 4. Cấu hình và chạy frontend

Mở terminal thứ hai tại thư mục gốc:

```bash
copy frontend\.env.example frontend\.env
```

Trong macOS/Linux, dùng:

```bash
cp frontend/.env.example frontend/.env
```

Khi chạy frontend local với backend local, đặt `VITE_API_BASE_URL=http://localhost:5000/api`
trong `frontend/.env`. Khi deploy frontend, đặt biến này thành
`https://btl-ltw-ck-backend.onrender.com/api` trong cấu hình build của hosting.

Cài thư viện và chạy frontend:

```bash
cd frontend
npm install
npm run dev
```

Mở địa chỉ Vite hiển thị trong terminal, thường là `http://localhost:5173`.

## Cấu hình khi deploy

- Backend Render: đặt các biến kết nối database, `FRONTEND_URL` (origin frontend, không có path),
  và ba biến Cloudinary. Không đặt `PORT` thủ công nếu Render đã cấp biến này.
- Frontend hosting: đặt `VITE_API_BASE_URL=https://btl-ltw-ck-backend.onrender.com/api` trước khi
  build. URL API này cũng được dùng để hiển thị ảnh cũ có đường dẫn `/uploads/...` và xác định
  địa chỉ Socket.IO.
- Nếu database đang lưu đường dẫn `/uploads/cards/...` của các ảnh upload trước đó, các file cũ
  cần được đưa lên Cloudinary và cập nhật URL trong database; bật storage Cloudinary chỉ bảo toàn
  các ảnh upload mới sau khi cấu hình.

## Lệnh build production

Frontend:

```bash
cd frontend
npm run build
npm run preview
```

Backend:

```bash
cd backend
npm start
```

