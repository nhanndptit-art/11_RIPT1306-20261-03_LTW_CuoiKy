# Báo cáo cập nhật chức năng lịch sử Gacha

## 1. Mục tiêu

Đối chiếu chức năng hiển thị lịch sử với schema trong `../database/database_structure.sql`, bảo đảm backend đọc đúng bảng `gacha_logs` hiện tại và tránh tải toàn bộ lịch sử mỗi lần mở một trang.

## 2. Cấu trúc dữ liệu đã đối chiếu

Trong schema, bảng `gacha_logs` có các cột:

- `id`: khóa chính của bản ghi.
- `user_id`: người chơi sở hữu lịch sử.
- `banner_id`: banner liên quan; có thể `NULL` với dữ liệu cũ.
- `roll_batch_id`: mã lượt quay dạng UUID; có thể `NULL` với dữ liệu cũ.
- `roll_results`: JSON bắt buộc, được ràng buộc là mảng từ 1 đến 10 phần tử.
- `pulled_at`: thời điểm quay.

Các bản ghi lịch sử cũ trong dump có thể không có `banner_id`/`roll_batch_id`, nhưng `roll_results` vẫn chứa mảng kết quả với `item_id`, `rarity` và `pity_at_pull`. Backend tiếp tục hỗ trợ các bản ghi này bằng banner dự phòng và ID `legacy-<id>`.

## 3. Hành động đã thực hiện

### Backend — `backend/controllers/gachaController.js`

- Giữ nguyên hợp đồng API hiện có: `GET /api/gacha/history/:userId`, bộ lọc `bannerId`, cấu trúc `history` và `pagination`.
- Kiểm tra `userId`; trả lỗi `400` nếu ID không phải số nguyên dương hợp lệ.
- Kiểm tra `bannerId` khi có bộ lọc; trả lỗi `400` nếu giá trị không hợp lệ thay vì âm thầm hiển thị lịch sử tất cả banner.
- Đếm tổng số lượt quay phù hợp bộ lọc bằng `COUNT(*)`.
- Đưa phân trang xuống MySQL bằng `LIMIT`/`OFFSET`, giới hạn 10 lượt mỗi trang. Trang yêu cầu vượt tổng số trang được đưa về trang cuối cùng.
- Chỉ truy vấn thông tin thẻ của các `item_id` xuất hiện trong trang hiện tại, thay vì tải toàn bộ bảng `cards` ở mỗi lần đọc lịch sử.
- Giữ fallback cho thẻ không còn tồn tại trong `cards`, banner đã bị xóa hoặc dữ liệu lịch sử cũ thiếu `banner_id`/`roll_batch_id`.
- Không thay đổi cách ghi log, thuật toán quay, schema hoặc response hiển thị hiện tại.

### Báo cáo

- Tạo file này để ghi lại schema đã đối chiếu, các thay đổi và kết quả kiểm thử.

## 4. File không chỉnh sửa

- `../database/database_structure.sql` được dùng làm nguồn tham chiếu và không bị chỉnh sửa trong tác vụ này. File này đã có thay đổi trong worktree trước khi bắt đầu tác vụ; thay đổi đó được giữ nguyên.
- Không chạy migration và không kết nối/xóa/sửa dữ liệu MySQL.
- Không chỉnh sửa giao diện frontend hoặc endpoint/route.

## 5. Kiểm tra

- `node --check backend/controllers/gachaController.js`: đạt.
- `npm --prefix backend test`: đạt, 2/2 tests.
- `npm --prefix frontend run build`: đạt.
- `git diff --check`: đạt.

Build frontend có cảnh báo hiện hữu từ `react-router` về chỉ thị module `"use client"` bị bỏ qua khi bundle; build vẫn hoàn tất thành công.

## 6. Phạm vi chưa kiểm chứng

Không có kiểm thử tích hợp với MySQL đang chạy, nên truy vấn phân trang cần được xác nhận trên đúng phiên bản/database môi trường triển khai. Schema trong dump xác nhận bảng và tên cột tương thích với truy vấn mới.

## 7. Cập nhật tiếp theo: chuyển tab lịch sử theo banner

### Nguyên nhân

- Giao diện trước đây bỏ qua thao tác chọn tab mới khi request lịch sử hiện tại còn đang tải, khiến thao tác chuyển banner có vẻ không phản hồi.
- Redux chưa kiểm tra request ID khi nhận response; nếu nhiều request được gửi liên tiếp, response cũ có thể ghi đè lịch sử của banner vừa chọn.

### Xử lý

- Cho phép chọn banner khác ngay cả khi lịch sử đang tải.
- Gắn trạng thái request mới nhất vào `gachaSlice`; chỉ response tương ứng với request mới nhất được phép cập nhật danh sách và lỗi.
- Thêm `aria-busy` cho nhóm tab để thông báo trạng thái tải.

### Dữ liệu lịch sử cũ

Trong dump được kiểm tra có 370 bản ghi: 73 bản ghi gắn với banner (15, 31, 2 và 25 bản ghi theo các banner ID 1–4) và 297 bản ghi có `banner_id = NULL`. Những bản ghi NULL vẫn xuất hiện ở tab “TẤT CẢ”, nhưng không thể phân chia chính xác theo banner nếu không có dữ liệu gốc xác định banner. Không tự gán các log này vào banner vì sẽ làm sai thống kê.
