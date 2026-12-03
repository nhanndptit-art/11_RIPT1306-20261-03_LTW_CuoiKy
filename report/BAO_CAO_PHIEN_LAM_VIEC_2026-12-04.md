# Báo cáo phiên làm việc

**Ngày:** 04/12/2026  
**Phạm vi:** Sửa lỗi hiển thị lịch sử Gacha theo banner và sắp xếp tài liệu dự án.

## Các thay đổi

- Khắc phục trường hợp trình duyệt chặn request lịch sử riêng của banner (`net::ERR_BLOCKED_BY_CLIENT`) bằng cách đổi query param frontend từ `bannerId` sang `filterId`.
- Backend ưu tiên đọc `filterId` và vẫn chấp nhận `bannerId` để tương thích với client cũ.
- Ẩn nhãn “BẢO HIỂM 100%” trong từng mục lịch sử; không thay đổi thông tin bảo hiểm ở kết quả quay hoặc các khu vực khác.
- Gom các báo cáo `BAO_CAO_*.md` vào thư mục `report/`.
- Gom schema và các migration SQL hiện có vào thư mục `database/`; cập nhật các đường dẫn tham chiếu trong tài liệu.

## Tệp mã nguồn liên quan

- [`frontend/src/store/gachaSlice.js`](../frontend/src/store/gachaSlice.js) — dùng query param `filterId` khi lọc lịch sử theo banner.
- [`backend/controllers/gachaController.js`](../backend/controllers/gachaController.js) — hỗ trợ `filterId` và giữ tương thích với `bannerId`.
- [`frontend/src/pages/GachaPage.jsx`](../frontend/src/pages/GachaPage.jsx) — bỏ nhãn bảo hiểm khỏi phần hiển thị lịch sử.

## Kiểm tra

- `npm run build` trong `frontend`: thành công.
- `npm test` trong `backend`: thành công, 2/2 bài test.
- `git diff --check`: thành công.
