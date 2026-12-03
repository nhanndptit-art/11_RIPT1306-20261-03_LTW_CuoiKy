# Báo cáo cập nhật hoạt cảnh Gacha

**Ngày cập nhật:** 03/12/2026

## Mục tiêu

Tích hợp hoạt cảnh triệu hồi hai pha vào trang Roll: hiển thị hiệu ứng chờ trong khi gọi API, sau đó hé lộ độ hiếm cao nhất và mở modal kết quả.

## Các tệp đã thay đổi

- [`GachaAnimationOverlay.jsx`](../frontend/src/components/GachaAnimationOverlay.jsx) — component overlay, điều khiển thời gian reveal, nút Skip và phím Escape.
- [`GachaAnimationOverlay.css`](../frontend/src/components/GachaAnimationOverlay.css) — giao diện cổng triệu hồi, hiệu ứng theo rarity, responsive và hỗ trợ `prefers-reduced-motion`.
- [`GachaPage.jsx`](../frontend/src/pages/GachaPage.jsx) — kết nối overlay với kết quả API, tính rarity cao nhất và hiển thị modal kết quả.
- [`GachaPage.css`](../frontend/src/pages/GachaPage.css) — kiểu dáng modal kết quả.

## Luồng hoạt động

1. Khi người chơi chọn Roll x1 hoặc x10, overlay lập tức vào pha `charging`.
2. Khi API trả kết quả, trang xác định rarity cao nhất trong lượt (`Common`, `Rare`, `Epic` hoặc `Legendary`) và chuyển sang pha `reveal`.
3. Pha reveal kết thúc sau 2,2 giây; người chơi cũng có thể bỏ qua bằng nút **SKIP** hoặc phím **Escape**.
4. Khi overlay đóng, modal kết quả hiển thị các thẻ vừa nhận. Renderer thẻ được dùng chung với lưới kết quả hiện có.
5. Nếu API thất bại, overlay đóng và thông báo lỗi hiện có trên trang được giữ nguyên.

## Ánh xạ rarity

| Rarity trong dữ liệu | Rarity dùng cho animation |
| --- | --- |
| Common | Common |
| Rare | Rare |
| Epic | Epic |
| Legendary | Legendary |
| Secret | Legendary |

Màu overlay và modal kết quả lấy theo rarity cao nhất của lượt. `Legendary` có hiệu ứng cao trào; các cấp còn lại dùng màu rarity tương ứng.

## Hiển thị kết quả

- Kết quả và lịch sử ẩn nhãn Rate Up/Lệch Rate. Nhãn Soft Pity/Hard Pity được ẩn, trong khi bộ đếm pity, thông tin bảo hiểm và các thông tin khác vẫn được giữ lại.
- Thanh cuộn của modal kết quả được ẩn; nội dung vẫn có thể cuộn trên màn hình nhỏ.

## Socket.io

Feed Socket.io của trang nằm phía sau overlay toàn màn hình trong thời gian hoạt cảnh. Dự án hiện không có toast riêng cho kết quả roll của chính người chơi.

## Kiểm tra

- `npm run build` trong thư mục `frontend`: **thành công**.
- Vite in cảnh báo không chặn build về chỉ thị `use client` trong các module của React Router.
