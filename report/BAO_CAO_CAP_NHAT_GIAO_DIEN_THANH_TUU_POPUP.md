# Báo cáo cập nhật giao diện Thành tựu và popup

## Thông tin commit

- Commit: `0dfa915ffe9c89946d458760950e4cbc192c2505`
- Tiêu đề: `update interface`
- Ngày: 03/12/2026
- Phạm vi: 7 tệp Frontend

## Mục tiêu

Đưa lối vào chức năng Thành tựu khỏi thanh điều hướng trên cùng, hiển thị số thành tựu có thể nhận tại Kho thẻ bài và thống nhất trải nghiệm cuộn/đóng popup.

## Nội dung cập nhật

### Thành tựu trong Kho thẻ bài

- Thêm liên kết **THÀNH TỰU** vào hàng tiêu đề Kho thẻ bài, nằm giữa tiêu đề và bộ lọc độ hiếm.
- Tải danh sách thành tựu cùng dữ liệu kho thẻ để xác định số thành tựu có trạng thái `available`.
- Hiển thị huy hiệu đỏ với số lượng thành tựu có thể nhận; ẩn huy hiệu khi số lượng bằng 0.
- Gỡ liên kết Thành tựu khỏi thanh điều hướng trong `UserLayout` và `Navbar`. Trang `/achievements` vẫn được giữ nguyên.

### Popup

- Ẩn thanh cuộn trên các hộp thoại và nội dung bên trong bằng CSS dùng chung; nội dung dài vẫn có thể cuộn.
- Cho phép bấm vùng nền bên ngoài để đóng popup mở thưởng thành tựu và popup nâng sao.
- Popup nâng sao vẫn giữ chặn thao tác đóng khi yêu cầu nâng cấp đang được xử lý.

## Tệp thay đổi trong commit

- [`frontend/src/App.css`](../frontend/src/App.css) — quy tắc ẩn thanh cuộn dùng chung cho hộp thoại.
- [`frontend/src/components/Navbar.jsx`](../frontend/src/components/Navbar.jsx) — gỡ mục Thành tựu khỏi điều hướng.
- [`frontend/src/components/RewardChestModal.jsx`](../frontend/src/components/RewardChestModal.jsx) — đóng popup khi bấm ra ngoài.
- [`frontend/src/components/UpgradeModal.jsx`](../frontend/src/components/UpgradeModal.jsx) — xử lý bấm nền ngoài dialog để đóng.
- [`frontend/src/layouts/UserLayout.jsx`](../frontend/src/layouts/UserLayout.jsx) — gỡ mục Thành tựu khỏi header.
- [`frontend/src/pages/InventoryPage.css`](../frontend/src/pages/InventoryPage.css) — kiểu dáng liên kết và huy hiệu Thành tựu.
- [`frontend/src/pages/InventoryPage.jsx`](../frontend/src/pages/InventoryPage.jsx) — tải dữ liệu, tính số lượng và đặt liên kết Thành tựu.

## Kiểm tra

- `npm run build` tại thư mục `frontend`: thành công.
- Vite có cảnh báo không chặn build về chỉ thị `use client` trong module React Router.
- `git diff --check`: không phát hiện lỗi định dạng.
