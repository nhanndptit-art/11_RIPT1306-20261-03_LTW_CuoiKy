
# BÁO CÁO CẬP NHẬT – COLLECTION ACHIEVEMENT

## 1. Thông tin cập nhật

- Người thực hiện: Trần Tuấn Anh
- Ngày thực hiện: 03/12/2026
- Branch: TuanAnh_achievement
- Commit: 6577b28
- Tổng cộng: 15 file thay đổi, 2.573 dòng code bổ sung.

## 2. Tổng quan tính năng

Bổ sung hệ thống thành tựu sưu tầm và nâng sao nhân vật.
Người chơi khi đạt các mốc thành tựu sẽ nhận được hộp quà
chứa Gems và thẻ nhân vật ngẫu nhiên.

Tính năng được tích hợp với hệ thống Gacha, Inventory
và Character Star Upgrade hiện có.

## 3. Các mốc thành tựu và phần thưởng

| Điều kiện | Hộp quà | Số thẻ | Gems |
| --- | --- | ---: | ---: |
| Sở hữu 3 nhân vật hiếm | Đồng | 1 | 100 |
| Sở hữu 5 nhân vật hiếm | Bạc | 2 | 200 |
| 3 nhân vật hiếm đạt ít nhất 2 sao | Vàng | 3 | 350 |
| 3 nhân vật hiếm đạt ít nhất 3 sao | Sử Thi | 4 | 500 |
| 3 nhân vật hiếm đạt ít nhất 4 sao | Huyền Thoại | 5 | 750 |
| 3 nhân vật hiếm đạt 5 sao | Thần Thoại | 10 | 1500 |

- Chỉ tính nhân vật khác nhau thuộc Epic, Legendary và Secret.
- Mỗi mốc chỉ được nhận thưởng một lần.
- Hộp cấp cao có tỷ lệ nhận thẻ hiếm cao hơn.
- Không phát thẻ Secret hoặc thẻ bị vô hiệu hóa.

## 4. Cập nhật Database

Bổ sung bảng user_achievements gồm:

- id
- user_id
- achievement_key
- claimed_at
- opened_at
- reward_results

Sử dụng UNIQUE KEY để ngăn nhận thưởng nhiều lần
và FOREIGN KEY liên kết với bảng users.

Các file cập nhật:
- ../database/database_structure.sql
- ../database/database-migration-achievement.sql
- backend/scripts/migrateAchievement.js

## 5. Cập nhật Backend

- achievementRules.js: Cấu hình thành tựu và tỷ lệ phần thưởng.
- achievementController.js: Xử lý tiến độ, nhận và mở hộp quà.
- apiRoutes.js: Tích hợp các API mới.

### API mới

| Method | Endpoint | Chức năng |
| --- | --- | --- |
| GET | /api/achievements | Lấy danh sách thành tựu |
| POST | /api/achievements/:key/claim | Nhận hộp quà |
| POST | /api/achievements/:key/open | Mở hộp quà |

### Bảo mật

- Xác thực JWT và phân quyền người chơi.
- Sử dụng Transaction và SELECT FOR UPDATE.
- Kiểm tra điều kiện nhận thưởng tại Backend.
- Ngăn nhận và mở hộp nhiều lần.
- Không làm thay đổi cấp sao của thẻ đã sở hữu.

## 6. Cập nhật Frontend

- AchievementPage.jsx: Giao diện và tiến độ thành tựu.
- AchievementPage.css: Thiết kế Cyberpunk, responsive.
- RewardChestModal.jsx: Hiển thị phần thưởng.
- RewardChestModal.css: Hiệu ứng mở hộp và xuất hiện thẻ.
- achievementSlice.js: Quản lý trạng thái bằng Redux.
- index.js: Tích hợp achievementReducer.
- App.jsx: Bổ sung route /achievements.
- Navbar.jsx và UserLayout.jsx: Thêm mục THÀNH TỰU.

Gems và Inventory được đồng bộ sau khi mở hộp thành công.

## 7. Kiểm thử

- Kiểm tra cú pháp Backend thành công.
- Frontend build thành công.
- Đã kiểm thử thủ công trên localhost theo xác nhận
  của người thực hiện.
- Chưa bổ sung kiểm thử tự động riêng cho Achievement.

## 8. Hướng dẫn triển khai

Sau khi merge code, nếu Database chưa có bảng
user_achievements, chạy tại thư mục backend:

    node scripts/migrateAchievement.js

Sau đó khởi động lại Backend và build Frontend.
Không cần import lại toàn bộ Database.

## 9. Kết luận

Đã hoàn thành hệ thống thành tựu gồm 6 mốc,
6 cấp hộp quà, 3 API và hiệu ứng mở thưởng.

Toàn bộ code đã được commit và push lên
nhánh TuanAnh_achievement.

Trạng thái: Chờ review và tích hợp vào main.
