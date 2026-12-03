# Báo cáo tối ưu thời gian roll Gacha

**Ngày:** 03/12/2026  
**Phạm vi:** Tối ưu xử lý roll x10 ở backend.

## Bối cảnh

Ảnh Network do người dùng cung cấp cho thấy request `POST /api/gacha/roll` mất khoảng 7 giây. Khi rà soát luồng xử lý, thuật toán tính kết quả chỉ chạy tối đa 10 lượt; một phần đáng chú ý khác là cập nhật inventory bằng tối đa 10 lệnh SQL `INSERT ... ON DUPLICATE KEY UPDATE` được chờ tuần tự trong cùng transaction.

## Thay đổi

Trong `backend/controllers/gachaController.js`:

- Gộp kết quả roll theo `card_id` và đếm số lần nhận từng nhân vật.
- Thay tối đa 10 lệnh ghi inventory tuần tự bằng một lệnh batch upsert.
- Với nhân vật đã có trong inventory, cộng đúng số lượng nhận thêm; với nhân vật mới, thêm hàng với số lượng tương ứng.

Việc gộp này giảm tối đa 9 lượt gọi DB trong bước cập nhật inventory cho roll x10. Cơ chế transaction, ghi lịch sử, cập nhật Gems/Pity và định dạng response được giữ nguyên.

## Kiểm tra

- `npm test` trong `backend`: đạt, 2/2 bài test.
- `node --check controllers\gachaController.js`: đạt.
- `git diff --check`: đạt.

## Giới hạn và bước tiếp theo

Chưa đo trực tiếp trên môi trường production sau khi triển khai, nên chưa thể khẳng định request đã xuống dưới 5 giây. Endpoint vẫn còn các truy vấn DB tuần tự khác; thời gian thực tế còn phụ thuộc độ trễ kết nối và hiệu năng máy chủ/DB. Sau khi deploy, cần đo lại thời lượng request trong Network và so sánh trước/sau.

## Các file

- `backend/controllers/gachaController.js` — thay đổi cách ghi inventory theo batch.
- `BAO_CAO_TOI_UU_ROLL_GACHA.md` — báo cáo này.
