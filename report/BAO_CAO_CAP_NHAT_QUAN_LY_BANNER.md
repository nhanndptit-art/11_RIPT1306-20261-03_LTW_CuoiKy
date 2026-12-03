# Báo cáo cập nhật tính năng quản lí banner

**Ngày cập nhật:** 04/12/2026

## Mục tiêu

Thêm trang quản lí banner trong khu vực admin, dựa trên các bảng `gacha_banners` và `gacha_banner_pool` hiện có. Phạm vi được xác nhận gồm danh sách/lọc, tạo và sửa banner, trạng thái/lịch phát hành, cấu hình pool thẻ và upload ảnh. Banner được lưu trữ thay vì xóa cứng.

## Các tệp đã thay đổi

- [`adminBannerController.js`](../backend/controllers/adminBannerController.js) — API danh sách, chi tiết, tùy chọn thẻ, tạo và cập nhật banner; kiểm tra dữ liệu, ảnh, quan hệ thẻ và lưu thay đổi banner/pool trong transaction.
- [`apiRoutes.js`](../backend/routes/apiRoutes.js) — đăng ký các endpoint quản lí banner và bảo vệ bằng quyền admin.
- [`cardUpload.js`](../backend/middleware/cardUpload.js) — mở rộng cơ chế upload đang dùng cho thẻ để hỗ trợ ảnh banner; lưu theo thư mục riêng hoặc Cloudinary.
- [`server.js`](../backend/server.js) — phục vụ ảnh banner đã upload ở `/uploads/banners`.
- [`gachaController.js`](../backend/controllers/gachaController.js) — giữ nguyên các giá trị cấu hình bằng `0` cho tỉ lệ và Epic pity thay vì thay bằng giá trị mặc định.
- [`AdminBannersPage.jsx`](../frontend/src/pages/AdminBannersPage.jsx) — trang quản lí banner, bộ lọc, biểu mẫu và chỉnh sửa pool.
- [`AdminBannersPage.css`](../frontend/src/pages/AdminBannersPage.css) — giao diện responsive cho trang và biểu mẫu quản lí.
- [`bannerImage.js`](../frontend/src/utils/bannerImage.js) — xử lí URL ảnh banner và tương thích với ảnh banner cũ lấy từ danh mục thẻ.
- [`App.jsx`](../frontend/src/App.jsx) — đăng ký đường dẫn `/admin/banners`.
- [`AdminLayout.jsx`](../frontend/src/layouts/AdminLayout.jsx) — thêm mục điều hướng **BANNER** trong admin.

## Chức năng

- Tìm kiếm banner theo mã, tên, phụ đề; lọc theo loại và trạng thái.
- Tạo mới và chỉnh sửa thông tin: mã/tên, mô tả, loại banner, nhóm pity, thẻ nổi bật, giảm giá, thứ tự hiển thị và lịch bắt đầu/kết thúc.
- Khi tạo banner, có thể cấu hình giá, giới hạn lượt, tỉ lệ rarity/rate-up và pity. Khi chỉnh sửa, các giá trị cấu hình này được giữ nguyên và không hiển thị thành trường chỉnh sửa.
- Quản lí trạng thái `DRAFT`, `ACTIVE`, `ARCHIVED` cùng cờ hiển thị `is_active`.
- Chọn pool thẻ và đánh dấu RATE-UP cho Legendary. Trọng số pool hiện không có điều khiển trên giao diện; giá trị đã lưu được giữ nguyên khi sửa banner.
- Upload ảnh JPEG, PNG hoặc WebP, giới hạn 5 MB.
- Không cung cấp thao tác xóa cứng; banner có thể chuyển sang `ARCHIVED`.

## Điều chỉnh giao diện trong phiên này

- Ẩn các trường giá mỗi lượt, soft/hard/Epic pity, giới hạn lượt, tỉ lệ rate-up và tỉ lệ rarity trong biểu mẫu chỉnh sửa; các trường này vẫn xuất hiện khi tạo banner.
- Bỏ điều khiển WEIGHT khỏi từng thẻ trong pool.
- Thêm mô tả RATE-UP: đánh dấu Legendary thuộc nhóm thẻ nổi bật; nhóm này được xét theo tỉ lệ rate-up của banner và có cơ chế bảo đảm rate-up cho lần Legendary kế tiếp sau khi trượt.

## Kiểm tra

- `npm run build` trong `frontend`: **thành công**. Vite có in cảnh báo không chặn build về chỉ thị `use client` trong các module React Router.
- `npm test` trong `backend`: **2/2 test hiện có thành công**.
- `node --check` trên các file backend đã sửa: **thành công**.
- Chưa kiểm thử tích hợp với database hoặc môi trường deploy thực tế.
