# Kiến thức được sử dụng trong luồng reset mật khẩu

Tài liệu này tổng hợp các kiến thức lập trình và bảo mật được áp dụng để xây dựng chức năng quản trị viên đặt lại mật khẩu bằng CLI. Đây là quy trình reset thủ công ở phía admin, không phải tính năng người dùng tự yêu cầu liên kết reset qua email.

## 1. Luồng hoạt động tổng quát

1. Admin chạy lệnh `npm run admin:reset-password` trong thư mục `backend`.
2. Script đọc username admin và username tài khoản cần reset từ terminal. Mật khẩu admin được nhập trong chế độ TTY và terminal chỉ hiện dấu `*`.
3. Admin xác nhận đúng tài khoản đích bằng cách nhập `RESET <username>`.
4. Script tạo mật khẩu tạm ngẫu nhiên, mở transaction MySQL, xác minh admin, khóa các hàng liên quan và cập nhật tài khoản đích.
5. Script ghi audit log rồi commit transaction. Chỉ sau khi commit thành công, mật khẩu tạm mới được hiển thị một lần.
6. Người dùng đăng nhập bằng mật khẩu tạm. Backend yêu cầu họ đổi sang mật khẩu riêng trước khi sử dụng các chức năng khác.
7. Khi đổi mật khẩu thành công, backend lưu hash mới, ghi audit log và cấp JWT mới. JWT cũ bị từ chối nhờ cơ chế phiên bản xác thực.

## 2. Kiến thức kỹ thuật và bảo mật

### 2.1. Xây dựng CLI tương tác bằng Node.js

Script dùng `node:readline/promises` để hỏi username và nhận câu xác nhận; script yêu cầu terminal có TTY, không nhận mật khẩu qua pipe. Nhập mật khẩu dùng raw mode của terminal và `StringDecoder` để đọc ký tự, hiện dấu `*`, xử lý Backspace và cho phép hủy bằng Ctrl+C.

Điều này giúp tránh hiện mật khẩu admin trên màn hình khi nhập. Dấu `*` chỉ là phản hồi trực quan; giá trị thật vẫn được giữ trong bộ nhớ để xác thực, không được in ra.

Các kiến thức liên quan nằm trong [resetUserPassword.js](./backend/scripts/resetUserPassword.js).

### 2.2. Tạo mật khẩu tạm có entropy cao

Mật khẩu tạm được tạo bằng `crypto.randomBytes(24)` thay vì thời gian, username hoặc chuỗi tự đặt. Đây là nguồn số ngẫu nhiên mật mã của Node.js. Kết quả được mã hóa dạng `base64url` để thuận tiện nhập và không chứa các ký tự `+` hoặc `/`.

Mật khẩu tạm là bí mật dùng một lần trong quy trình bàn giao: chỉ hiển thị sau khi transaction đã commit, không ghi vào audit log. Admin cần chuyển nó cho người dùng qua kênh riêng đã xác minh.

### 2.3. Hash mật khẩu và tương thích dữ liệu cũ

Database không nên lưu mật khẩu dạng plaintext. Script lưu kết quả `hashPassword(temporaryPassword)`; khi đăng nhập, backend băm mật khẩu người dùng nhập và so sánh với giá trị đã lưu. Hàm `verifyPassword` kiểm tra định dạng hash và dùng `crypto.timingSafeEqual` để so sánh hai giá trị cùng độ dài.

Dự án hiện dùng SHA-256 không salt để tương thích các bản ghi mật khẩu hiện có. Đây là thuật toán nhanh, không phải lựa chọn phù hợp để lưu mật khẩu trong hệ thống mới. Nên lập kế hoạch chuyển sang thuật toán chuyên dụng cho mật khẩu như Argon2id, scrypt hoặc bcrypt, đồng thời duy trì khả năng xác minh hash cũ trong giai đoạn chuyển đổi.

Các hàm này nằm trong [password.js](./backend/utils/password.js). Kiểm thử hiện có xác nhận tương thích hash SHA-256 cũ và giới hạn độ dài mật khẩu mới trong [password.test.js](./backend/test/password.test.js).

### 2.4. Xác thực admin và kiểm tra quyền

Script không cho phép chỉ cần biết username để reset. Nó truy vấn một tài khoản có đồng thời:

- username đúng với admin nhập;
- `role = 'admin'`;
- `status = 'active'`;
- không bị khóa tại thời điểm thao tác;
- mật khẩu khớp với hash trong database.

Đây là xác thực danh tính kết hợp kiểm tra quyền. Tài khoản admin không hoạt động, bị khóa hoặc nhập sai mật khẩu sẽ không được tiếp tục. Tài khoản đích được tìm riêng bằng username chính xác; reset mật khẩu không tự đổi trạng thái tài khoản đang bị vô hiệu hóa.

### 2.5. Truy vấn tham số hóa và chống SQL injection

Các giá trị do người dùng nhập được truyền qua placeholder `?` và mảng tham số của `mysql2`, thay vì nối trực tiếp vào chuỗi SQL. Nhờ vậy, username và các giá trị dữ liệu không bị diễn giải thành cú pháp SQL.

Tên cột trong migration được lấy từ danh sách cố định trong mã, không phải đầu vào tùy ý. Đây là điểm cần lưu ý vì placeholder SQL dùng cho giá trị, không dùng để thay tên bảng hoặc tên cột.

### 2.6. Transaction, khóa hàng và rollback

Các thao tác xác minh admin, tìm tài khoản đích, cập nhật mật khẩu và ghi audit log chạy trong một transaction. `SELECT ... FOR UPDATE` khóa các hàng liên quan trong thời gian transaction để tránh hai thao tác đồng thời thay đổi cùng tài khoản ngoài dự kiến.

Nếu một bước lỗi trước khi commit, script rollback để tránh trạng thái cập nhật dở dang, chẳng hạn đổi mật khẩu nhưng thiếu audit log. Mật khẩu tạm chỉ được in sau khi commit thành công.

### 2.7. Audit log

Mỗi lần reset thành công tạo bản ghi `PASSWORD_RESET` trong `user_audit_logs`, lưu admin thực hiện, tài khoản bị reset và thông tin phương thức. Mật khẩu tạm và mật khẩu admin không được đưa vào log.

Khi người dùng tự đổi mật khẩu tạm, backend tạo sự kiện `PASSWORD_CHANGED` riêng. Audit log giúp truy vết hoạt động mà không lưu bí mật xác thực.

### 2.8. Thu hồi JWT bằng `auth_version`

JWT thường không tự mất hiệu lực ngay khi mật khẩu đổi. Luồng này dùng số phiên bản lưu trong database:

1. JWT chứa `auth_version` của tài khoản tại thời điểm đăng nhập.
2. Khi reset, backend tăng `users.auth_version`.
3. Middleware so sánh phiên bản trong token với giá trị hiện tại trong database.
4. Nếu khác nhau, request bị từ chối vì token đã cũ.

Đây là cơ chế thu hồi phiên chủ động; nó không thay thế việc kiểm tra chữ ký và thời hạn JWT. Middleware HTTP và xác thực Socket.IO đều kiểm tra phiên bản để phiên cũ không tiếp tục được dùng.

### 2.9. Bắt buộc đổi mật khẩu tạm

Khi reset, `must_change_password` được đặt thành `1`. Backend đưa trạng thái này vào thông tin phiên; middleware từ chối các route thông thường cho tới khi người dùng đổi mật khẩu. Route đổi mật khẩu vẫn cho phép xác thực token nhưng kiểm tra lại trạng thái tài khoản và phiên bản trong transaction.

Mật khẩu mới phải dài từ 12 đến 128 ký tự và khác mật khẩu tạm. Khi cập nhật thành công, backend:

- lưu hash mật khẩu mới;
- đặt `must_change_password = 0`;
- tăng `auth_version` lần nữa;
- xóa số lần đăng nhập sai và trạng thái khóa;
- ghi audit log;
- trả JWT mới để người dùng tiếp tục phiên hiện tại.

Frontend dùng [ProtectedRoute.jsx](./frontend/src/components/ProtectedRoute.jsx) để chuyển người dùng đến [ChangePasswordPage.jsx](./frontend/src/pages/ChangePasswordPage.jsx). Đây là giao diện đổi mật khẩu bắt buộc cho người dùng, không phải trang admin reset tài khoản. Việc chặn ở frontend cải thiện trải nghiệm; backend vẫn phải tự thực thi quy tắc bảo mật.

Các route liên quan được khai báo trong [apiRoutes.js](./backend/routes/apiRoutes.js), còn logic đăng nhập và đổi mật khẩu nằm trong [authController.js](./backend/controllers/authController.js).

### 2.10. Migration và tương thích schema

Luồng reset cần hai cột mới trong `users`:

- `auth_version INT UNSIGNED NOT NULL DEFAULT 0`;
- `must_change_password TINYINT(1) NOT NULL DEFAULT 0`.

Giá trị mặc định `0` giúp tài khoản hiện hữu tiếp tục hoạt động bình thường: không bị buộc đổi mật khẩu và token cũ mặc định có phiên bản `0`. Migration kiểm tra `INFORMATION_SCHEMA` trước khi thêm cột; vì vậy có thể chạy lại nếu cột đã tồn tại.

Migration được gọi riêng bằng `npm run migrate:password-reset`; lệnh reset không tự chạy migration. Mã migration nằm trong [migratePasswordReset.js](./backend/scripts/migratePasswordReset.js), và có bản SQL tại [database-migration-password-reset.sql](./database/database-migration-password-reset.sql). Cần chạy migration trên đúng database trước khi dùng luồng reset.

## 3. Các file chính và trách nhiệm

| Thành phần | Vai trò |
|---|---|
| [backend/scripts/resetUserPassword.js](./backend/scripts/resetUserPassword.js) | CLI: nhập thông tin, xác thực admin, tạo mật khẩu tạm, cập nhật DB, audit và hiển thị kết quả. |
| [backend/utils/password.js](./backend/utils/password.js) | Hash, xác minh hash và kiểm tra độ dài mật khẩu mới. |
| [backend/config/db.js](./backend/config/db.js) | Tạo MySQL connection pool dùng bởi backend và CLI. |
| [backend/controllers/authController.js](./backend/controllers/authController.js) | Đăng nhập và xử lý đổi mật khẩu bắt buộc. |
| [backend/middleware/authMiddleware.js](./backend/middleware/authMiddleware.js) | Xác minh JWT, trạng thái tài khoản, `auth_version` và yêu cầu đổi mật khẩu. |
| [backend/routes/apiRoutes.js](./backend/routes/apiRoutes.js) | Kết nối middleware với các API, cho phép route đổi mật khẩu hoạt động trong khi các route khác bị chặn. |
| [frontend/src/pages/ChangePasswordPage.jsx](./frontend/src/pages/ChangePasswordPage.jsx) | Giao diện để người dùng đặt mật khẩu riêng sau khi đăng nhập bằng mật khẩu tạm. |
| [backend/scripts/migratePasswordReset.js](./backend/scripts/migratePasswordReset.js) | Bổ sung các cột schema cần thiết. |

Hai lệnh có trong [backend/package.json](./backend/package.json):

```powershell
npm run migrate:password-reset
npm run admin:reset-password
```

Lệnh migration chuẩn bị schema; lệnh admin CLI mới thực hiện reset. Cả hai dùng cấu hình kết nối trong `backend/.env`, nên phải xác minh database đích trước khi chạy.

## 4. Giới hạn và lưu ý vận hành

- Đây là quy trình admin thực hiện thủ công; chưa có luồng email hoặc nút reset mật khẩu trên giao diện admin.
- Không chạy CLI để thử trên production nếu chưa có yêu cầu reset thật: nhập đúng câu xác nhận sẽ cập nhật mật khẩu tài khoản đích.
- Không ghi mật khẩu tạm vào source code, shell history, screenshot, ticket công khai hoặc log.
- Mật khẩu tạm chỉ được hiển thị một lần. Nếu bị mất, cần tạo lần reset mới thay vì tìm cách đọc lại từ hash.
- SHA-256 không salt là hạn chế bảo mật hiện tại của dự án, dù cách dùng trên giữ tương thích với dữ liệu cũ.
- Test hiện có kiểm tra helper mật khẩu; chúng chưa thay thế kiểm thử tích hợp với database cho toàn bộ quy trình CLI.
