# Báo cáo tổng hợp kiến thức và cơ chế dự án NEURAL OVERDRIVE

## 1. Mục đích dự án

NEURAL OVERDRIVE là game web sưu tầm thẻ phong cách cyberpunk. Người chơi đăng ký, đăng nhập, dùng Gems quay Gacha, quản lý bộ sưu tập, nâng sao thẻ, hoàn thành thành tựu, chiến đấu với Boss và tham gia Viễn chinh. Admin quản lý tài khoản, thẻ, banner và theo dõi nhật ký hoạt động.

Báo cáo tập trung giải thích kiến thức được dùng, vị trí áp dụng trong mã nguồn và tác dụng của chúng.

## 2. Kiến trúc tổng thể

```text
Trình duyệt
  React + React Router + Redux Toolkit
       │ HTTP/JSON + Bearer JWT
       ├─────────────────────────────────────┐
       │                                     │ Socket.IO (JWT handshake)
       ▼                                     ▼
  Vite frontend                         Express + Socket.IO
                                             │
                         ┌───────────────────┴────────────────┐
                         ▼                                    ▼
                       MySQL                              Cloudinary
              tài khoản, thẻ, game state                 ảnh thẻ/banner
```

- **Frontend:** ứng dụng SPA React, hiển thị và điều hướng màn hình trong trình duyệt.
- **Backend:** Node.js + Express cung cấp REST API, xác minh quyền và thực thi luật game.
- **Realtime:** Socket.IO gửi sự kiện Gacha Legendary đến các client đang kết nối.
- **Dữ liệu:** MySQL/InnoDB lưu tài khoản, tài nguyên, cấu hình banner, bộ sưu tập và lịch sử.
- **Ảnh:** ảnh đóng gói cùng frontend hoặc được lưu trên Cloudinary; môi trường local có thể dùng thư mục uploads của backend.

## 3. Bản đồ mã nguồn

| Vị trí | Nội dung | Tác dụng |
|---|---|---|
| [frontend/src/App.jsx](../frontend/src/App.jsx) | Định nghĩa route và nhóm trang theo quyền | Chọn màn hình phù hợp với khách, người chơi và admin. |
| [frontend/src/pages/](../frontend/src/pages) | Trang đăng nhập, Gacha, Inventory, Boss, thành tựu và quản trị | Tổ chức giao diện theo nghiệp vụ. |
| [frontend/src/components/](../frontend/src/components) | Component dùng chung như chọn đội, modal, feed và thanh điều hướng | Tái sử dụng UI và tách các phần tương tác. |
| [frontend/src/layouts/](../frontend/src/layouts) | Layout khách, người chơi, admin | Chia cấu trúc điều hướng và vùng hiển thị theo nhóm người dùng. |
| [frontend/src/store/](../frontend/src/store) | Redux slices cho auth, Gacha, Boss, tutorial và achievement | Quản lý state dùng chung và kết quả request. |
| [frontend/src/hooks/](../frontend/src/hooks) | Hook dùng lại, gồm dự đoán chỉ số đội Boss | Gom logic giao diện có trạng thái hoặc tính toán. |
| [frontend/src/utils/](../frontend/src/utils) | API client, ánh xạ ảnh, format và thuật toán đội hình | Chia sẻ tiện ích giữa các màn hình. |
| [backend/server.js](../backend/server.js) | Khởi tạo Express, HTTP, CORS, Socket.IO, static files và cron | Ghép các dịch vụ backend và mở cổng HTTP. |
| [backend/routes/apiRoutes.js](../backend/routes/apiRoutes.js) | Khai báo endpoint và middleware | Nối URL, xác thực/phân quyền và controller. |
| [backend/controllers/](../backend/controllers) | Logic auth, Gacha, Inventory, Boss, thành tựu, tutorial và admin | Thực thi quy tắc nghiệp vụ và truy cập dữ liệu. |
| [backend/middleware/](../backend/middleware) | Xác minh JWT, quyền, quyền sở hữu và upload | Dùng lại các điều kiện bảo vệ trước khi vào controller. |
| [backend/config/db.js](../backend/config/db.js) | MySQL connection pool | Tái sử dụng kết nối tới cơ sở dữ liệu. |
| [backend/utils/](../backend/utils) | Hàm mật khẩu, stamina, thành tựu | Tách các quy tắc dùng chung khỏi controller. |
| [backend/jobs/gachaLogCleanup.js](../backend/jobs/gachaLogCleanup.js) | Lịch dọn log Gacha | Giới hạn tuổi thọ dữ liệu lịch sử. |
| [database/](../database) | Schema snapshot và SQL migration tutorial | Lưu định nghĩa cấu trúc và SQL cần cho migration. |
| [report/RESET_PASSWORD_GUIDE.md](./RESET_PASSWORD_GUIDE.md) | Quy trình thao tác reset mật khẩu cho admin | Hướng dẫn vận hành CLI reset. |
| [report/KIEN_THUC_RESET_PASSWORD.md](./KIEN_THUC_RESET_PASSWORD.md) | Kiến thức bảo mật của luồng reset | Giải thích sâu các quyết định kỹ thuật của tính năng. |

## 4. Kiến thức frontend

### 4.1. SPA, component và vòng đời React

Ứng dụng khởi tạo tại [frontend/src/main.jsx](../frontend/src/main.jsx), dùng `ReactDOM`, `Provider`, `BrowserRouter` và `ThemeProvider`. Các trang được ghép từ component nhỏ; `useState` giữ dữ liệu giao diện, còn `useEffect` tải dữ liệu hoặc mở kết nối khi màn hình được mount. Effect cần cleanup request/timer/socket khi component rời trang để tránh cập nhật trạng thái cũ hoặc giữ kết nối thừa.

**Tác dụng:** tách giao diện thành các phần có thể tái sử dụng, giúp mỗi nghiệp vụ (Gacha, Boss, modal, admin) dễ phát triển và bảo trì hơn so với một trang đơn lớn.

### 4.2. Định tuyến và bảo vệ màn hình

[frontend/src/App.jsx](../frontend/src/App.jsx) định tuyến bằng React Router. [frontend/src/components/ProtectedRoute.jsx](../frontend/src/components/ProtectedRoute.jsx) kiểm tra phiên, role và cờ `must_change_password` trước khi cho hiển thị trang.

- Khách được vào trang landing và đăng nhập.
- Người chơi được vào Gacha, Inventory, thành tựu và Boss.
- Admin được vào dashboard và trang quản lý.
- Phiên đang cần đổi mật khẩu được điều hướng tới `/change-password`.

**Tác dụng:** người dùng được đưa đến đúng khu vực và nhận phản hồi điều hướng nhất quán. Đây chỉ là lớp UX; backend vẫn phải xác thực lại mọi API.

### 4.3. Redux Toolkit và lưu phiên

[frontend/src/store/index.js](../frontend/src/store/index.js) kết hợp các slice `auth`, `gacha`, `boss`, `tutorial`, `achievement`. [frontend/src/store/authSlice.js](../frontend/src/store/authSlice.js) lưu user/token vào Redux và `localStorage`; các slice nghiệp vụ lưu dữ liệu cần dùng giữa nhiều component.

**Tác dụng:** tránh truyền state qua nhiều tầng component, đồng bộ được dữ liệu sau request và khôi phục phiên sau khi tải lại trang. Dữ liệu trong trình duyệt phục vụ hiển thị; server/database mới là nguồn xác thực và dữ liệu có thẩm quyền.

### 4.4. Gọi API và xử lý lỗi

[frontend/src/utils/apiClient.js](../frontend/src/utils/apiClient.js) cung cấp `authFetch`: gắn `Authorization: Bearer ...`, gửi JSON hoặc FormData, đọc JSON response và xử lý mã lỗi. Với phản hồi 401/403, client xóa phiên local và điều hướng về đăng nhập.

**Kiến thức áp dụng:** HTTP method/status, JSON serialization, Bearer token, promise/async-await và xử lý lỗi bất đồng bộ. Nhờ gom vào một client, các trang dùng cùng cách gửi token và phản hồi lỗi.

### 4.5. Giao diện theo nghiệp vụ

- [frontend/src/pages/GachaPage.jsx](../frontend/src/pages/GachaPage.jsx): chọn banner, số lượt, hiển thị kết quả và pity.
- [frontend/src/pages/InventoryPage.jsx](../frontend/src/pages/InventoryPage.jsx): lọc và xem thẻ người chơi.
- [frontend/src/pages/BossPage.jsx](../frontend/src/pages/BossPage.jsx): xem tầng, chọn đội và hiển thị kết quả trận.
- [frontend/src/pages/AchievementPage.jsx](../frontend/src/pages/AchievementPage.jsx): tiến độ, nhận và mở hộp thành tựu.
- [frontend/src/pages/AdminBannersPage.jsx](../frontend/src/pages/AdminBannersPage.jsx), `AdminCardsPage.jsx`, `AdminAccountsPage.jsx`: các màn hình quản trị tương ứng.
- [frontend/src/pages/ChangePasswordPage.jsx](../frontend/src/pages/ChangePasswordPage.jsx): bắt người dùng đặt mật khẩu riêng sau khi admin cấp mật khẩu tạm.

`ThemeContext` tại [frontend/src/context/ThemeContext.jsx](../frontend/src/context/ThemeContext.jsx) lưu lựa chọn dark/light trong `localStorage`. `OrientationLock`, modal và các component tương tác áp dụng kiến thức về responsive UI, keyboard/focus và reduced motion khi phù hợp.

## 5. Kiến thức backend và API

### 5.1. REST API và phân lớp

[backend/routes/apiRoutes.js](../backend/routes/apiRoutes.js) phân nhóm endpoint public, player và admin. Route chuyển request tới middleware rồi controller. Controller đọc input, xác thực điều kiện nghiệp vụ, thực hiện truy vấn và trả JSON cùng HTTP status.

**Tác dụng:** URL/method biểu đạt thao tác, middleware dùng lại logic bảo vệ, còn controller tập trung vào nghiệp vụ cụ thể. Không nên coi dữ liệu do frontend gửi là đáng tin cậy.

### 5.2. JWT, middleware và phân quyền

[backend/middleware/authMiddleware.js](../backend/middleware/authMiddleware.js):

- `verifyToken`: kiểm tra JWT, sau đó đọc lại tài khoản, role, status và phiên bản xác thực từ MySQL.
- `authorizeRoles`: giới hạn route theo role, ví dụ admin.
- `verifySelfOrAdmin`: giới hạn thao tác dữ liệu vào chủ tài khoản hoặc admin.
- `requirePasswordChangeComplete`: chặn API thông thường khi người dùng còn mật khẩu tạm.
- `authenticateSocketToken`: xác minh phiên khi mở Socket.IO.

**Tác dụng:** chữ ký JWT xác nhận token hợp lệ, còn truy vấn DB giúp thay đổi quyền/trạng thái tài khoản có hiệu lực mà không cần chờ token cũ hết hạn. Frontend guard không thay thế các middleware này.

### 5.3. Xác thực tài khoản và khóa đăng nhập

[backend/controllers/authController.js](../backend/controllers/authController.js) xử lý `registerUser`, `loginUser`, `getLoginLockStatus` và `changePassword`. Đăng nhập kiểm tra hash, trạng thái active và thời gian khóa. Sai nhiều lần có thể làm tài khoản bị khóa tạm; đăng nhập đúng sẽ xóa bộ đếm khóa.

[backend/utils/password.js](../backend/utils/password.js) cung cấp `hashPassword`, `verifyPassword` và `isValidNewPassword`. Mật khẩu mới cho luồng forced-change phải dài 12–128 ký tự.

**Lưu ý bảo mật:** hiện dự án dùng SHA-256 không salt để tương thích hash cũ. Đây không phải lựa chọn phù hợp cho hệ thống mới vì hash tính quá nhanh; nên có kế hoạch chuyển đổi sang Argon2id, scrypt hoặc bcrypt với thông số phù hợp.

### 5.4. Reset mật khẩu admin bằng CLI

[backend/scripts/resetUserPassword.js](../backend/scripts/resetUserPassword.js) là công cụ admin chạy bằng terminal:

1. Nhận username admin và username tài khoản đích.
2. Nhập mật khẩu admin trong TTY; chỉ hiện dấu `*`.
3. Yêu cầu gõ chính xác `RESET <username>` để tránh chọn nhầm.
4. Sinh mật khẩu tạm bằng `crypto.randomBytes`, xác thực admin đang active và không bị khóa.
5. Cập nhật trong transaction, tăng `auth_version`, bật `must_change_password`, mở khóa tài khoản đích và ghi `PASSWORD_RESET`.
6. Chỉ hiển thị mật khẩu tạm một lần sau khi transaction commit.

Người dùng đăng nhập bằng mật khẩu tạm sẽ bị middleware chặn khỏi API thông thường. Sau khi đổi mật khẩu, backend tắt cờ bắt buộc đổi, tăng version lần nữa, ghi `PASSWORD_CHANGED` và trả token mới. `auth_version` khiến các JWT cũ không còn khớp giá trị DB nên bị thu hồi.

### 5.5. Socket.IO realtime

[backend/server.js](../backend/server.js) khởi tạo Socket.IO bên cạnh HTTP. Socket gửi JWT trong handshake; server xác minh token trước khi chấp nhận kết nối. Khi một lượt quay tạo Legendary, [backend/controllers/gachaController.js](../backend/controllers/gachaController.js) phát event `gacha:legendary-batch` sau khi dữ liệu đã commit. [frontend/src/components/GachaLiveFeed.jsx](../frontend/src/components/GachaLiveFeed.jsx) lấy lịch sử ban đầu qua HTTP rồi nghe event để cập nhật.

**Tác dụng:** HTTP vẫn đảm nhiệm truy vấn và giao dịch; socket bổ sung thông báo đẩy tức thời mà không cần client liên tục polling.

## 6. Các luồng nghiệp vụ chính

### 6.1. Gacha

Điểm vào chính là `rollGacha` trong [backend/controllers/gachaController.js](../backend/controllers/gachaController.js).

1. Backend chỉ nhận lượt x1 hoặc x10, xác minh banner đang hoạt động và kiểm tra giới hạn lượt.
2. Transaction khóa hàng người dùng, trạng thái pity và tiến độ banner để chống hai request đồng thời tiêu cùng số dư hoặc ghi đè tiến độ.
3. Backend lấy pool thẻ và trọng số từ database; chọn rarity dựa trên tỷ lệ banner, pity Legendary, Epic pity và trạng thái bảo đảm rate-up.
4. Trừ Gems, cập nhật pity/tiến độ, cộng thẻ trùng vào `user_inventory`, ghi kết quả theo batch vào `gacha_logs`.
5. Commit xong mới trả kết quả và phát event realtime nếu có Legendary.

`calcEffectiveLegendaryRate`, `rollNonLegendaryRarity` và `pickCardFromPool` hiện thực xác suất; `getGachaBanners`, `getGachaHistory` và `getRecentLegendaryRolls` phục vụ trang banner, lịch sử và feed.

**Kiến thức áp dụng:** weighted random, cấu hình game trong DB, transaction, row lock, batch insert/upsert, JSON lưu lịch sử và sự kiện realtime. Việc xác suất được tính ở backend tránh để client tự quyết định kết quả hoặc số dư.

### 6.2. Inventory và nâng sao

`getUserInventory` và `upgradeCard` nằm trong [backend/controllers/inventoryController.js](../backend/controllers/inventoryController.js). Inventory biểu diễn số bản sao và cấp sao trên cặp user–card. Nâng sao khóa hàng sở hữu, kiểm tra rarity, số bản sao và cấp sao tối đa, sau đó tiêu hao nguyên liệu trong transaction.

Chi phí bản sao theo rarity: Legendary 1, Epic 2, Rare 3, Common 4; xác suất thành công theo cấp sao hiện tại là 100%, 75%, 50%, 25%. Thất bại vẫn tiêu hao nguyên liệu nhưng không tăng sao. `star_level` được dùng để tính chỉ số và tiến độ thành tựu.

**Tác dụng:** dữ liệu sở hữu và kết quả nâng cấp do backend quyết định; frontend chỉ hiển thị xác suất/kết quả.

### 6.3. Boss

`getBossFloors` và `battleBoss` nằm trong [backend/controllers/bossController.js](../backend/controllers/bossController.js). Người chơi phải chọn 1–4 thẻ khác nhau, sở hữu các thẻ đó và mở khóa tầng theo tiến độ. Backend lấy chỉ số thẻ từ database, không dùng chỉ số đội do client tự khai.

- Cấp sao tăng 20% chỉ số cơ bản mỗi cấp trên cấp 1.
- Quan hệ nguyên tố: khắc chế `1.5x`, bị khắc `0.75x`, trung tính `1.0x`.
- `ELEMENT_SHIELD`: cần ít nhất một thẻ đúng hệ; đạt điều kiện tăng ATK 15%, thiếu thì ATK còn 60%.
- `DUAL_CORE_SHIELD`: cần ít nhất hai thẻ đúng hệ; đạt điều kiện tăng ATK 20%, thiếu thì ATK còn 50% và yêu cầu DEF tăng 20%.
- Để thắng phải đạt cả ATK lẫn DEF yêu cầu. Stamina bị trừ khi đánh, dù thắng hay thua.

`useSquadProjection` hỗ trợ dự đoán chỉ số trên frontend; kết quả chính thức được tính lại tại backend trong transaction.

### 6.4. Viễn chinh và hồi stamina

`startBossExpedition`, `claimBossExpedition` và `cancelBossExpedition` trong `bossController.js` xử lý phiên Viễn chinh. Chỉ tầng đã vượt mới dùng được; mỗi user chỉ có một phiên active, tối đa 100 lượt, mặc định 60 giây/lượt. Khi bắt đầu, backend trừ tổng stamina; khi claim/cancel, backend tính kết quả theo thời gian server.

[backend/utils/stamina.js](../backend/utils/stamina.js) tính hồi 1 stamina mỗi 5 phút, tối đa 100; thời gian đọc từ database. Mức stamina vượt 100 tạm thời được giữ nguyên thay vì tự giảm.

**Kiến thức áp dụng:** thời gian server làm nguồn chuẩn, state machine cho phiên `ACTIVE/CLAIMED/CANCELLED`, kiểm tra trạng thái chuyển tiếp và giao dịch tài nguyên nguyên tử.

### 6.5. Thành tựu và phần thưởng

[backend/utils/achievementRules.js](../backend/utils/achievementRules.js) chứa mốc thành tựu và tỷ lệ hộp thưởng. [backend/controllers/achievementController.js](../backend/controllers/achievementController.js) tính tiến độ dựa trên thẻ hiếm đang sở hữu/cấp sao; hỗ trợ xem, nhận hộp và mở hộp.

Quy trình claim/open kiểm tra điều kiện ở backend, khóa dữ liệu trong transaction và dùng ràng buộc unique của `user_achievements` để ngăn nhận lặp. Thẻ thưởng được chọn trong các thẻ đủ điều kiện; Gems và inventory được cập nhật theo cùng giao dịch.

**Tác dụng:** phần thưởng không thể nhận nhiều lần chỉ bằng cách gửi lại request; client không tự quyết định đủ điều kiện hoặc kết quả.

### 6.6. Tutorial

[backend/controllers/tutorialController.js](../backend/controllers/tutorialController.js) lấy/cập nhật `user_tutorials`. Trạng thái chỉ thuộc `IN_PROGRESS`, `COMPLETED`, `SKIPPED`; bước nằm trong giới hạn 0–14. Khi đã hoàn tất hoặc bỏ qua, API không ghi đè trạng thái do chế độ xem lại.

[frontend/src/data/tutorialSteps.js](../frontend/src/data/tutorialSteps.js) mô tả các bước hướng dẫn; `tutorialSlice.js` đồng bộ trạng thái với API.

### 6.7. Quản trị

Các controller quản trị trong `backend/controllers/admin*Controller.js` hỗ trợ dashboard, tài khoản, banner và thẻ:

- `adminUserController.js`: phân trang, xem chi tiết, đổi role/status, chỉnh tài nguyên, gỡ khóa và xem audit log.
- `adminCardController.js`: tạo/sửa thẻ, upload ảnh và bật/tắt trạng thái.
- `adminBannerController.js`: tạo/sửa banner, pool, tỷ lệ, thời gian hoạt động và thông tin thẻ nổi bật.
- `adminController.js`: số liệu dashboard.

Các route được bảo vệ bằng JWT và `authorizeRoles('admin')`. Các ràng buộc tài nguyên, trạng thái và dữ liệu thẻ phải được kiểm tra lại trong backend, không chỉ ở form giao diện. Thao tác nhạy cảm ghi vào `user_audit_logs` để truy dấu admin, đối tượng và hành động.

## 7. Kiến thức cơ sở dữ liệu

### 7.1. Quan hệ và ràng buộc

Schema được mô tả trong [database/database_structure.sql](../database/database_structure.sql). Các bảng quan trọng:

| Bảng | Vai trò | Ràng buộc/quan hệ đáng chú ý |
|---|---|---|
| `users` | Tài khoản, role/status, Gems, stamina, khóa đăng nhập và phiên bản auth | Username/email duy nhất; trạng thái tài khoản và role được giới hạn; có `auth_version`, `must_change_password`. |
| `cards` | Danh mục thẻ và chỉ số | Tên duy nhất, rarity/element và trạng thái phát hành. |
| `user_inventory` | Thẻ người chơi, số bản sao và sao | Unique `(user_id, card_id)`; FK đến user/card. |
| `gacha_banners` | Cấu hình banner | `code` duy nhất; có lịch hoạt động, pity, tỷ lệ và chi phí. |
| `gacha_banner_pool` | Quan hệ banner–thẻ, rate-up và trọng số override | Unique `(banner_id, card_id)`; FK đến banner/card. |
| `user_pity_state` | Pity theo nhóm banner của user | Unique `(user_id, pity_group)`. |
| `user_banner_progress` | Số lượt và Legendary theo banner | Unique `(user_id, banner_id)`. |
| `gacha_logs` | Batch kết quả Gacha | FK user/banner; lưu kết quả JSON và mã batch. |
| `bosses` | Cấu hình tầng và cơ chế Boss | `floor_number` duy nhất. |
| `boss_expeditions` | Phiên Viễn chinh và trạng thái | FK user/Boss; lưu số lượt, phí, thời gian và kết quả. |
| `user_achievements` | Tiến độ nhận/mở thành tựu | Unique `(user_id, achievement_key)` để chống claim trùng. |
| `user_tutorials` | Tiến độ hướng dẫn từng user | `user_id` là khóa chính và FK đến users. |
| `user_audit_logs` | Nhật ký thao tác tài khoản/admin | FK actor/target; cho phép NULL khi user bị xóa. |

Primary key định danh bản ghi; unique key ngăn dữ liệu trùng; foreign key giữ quan hệ; `ON DELETE CASCADE` dọn dữ liệu phụ thuộc khi xóa user/card phù hợp. Các ràng buộc ở DB bổ sung cho validation tại backend.

### 7.2. SQL an toàn, connection pool và transaction

Backend dùng `mysql2/promise` qua pool trong [backend/config/db.js](../backend/config/db.js). Truy vấn nhận dữ liệu qua placeholder `?`, tránh nối input trực tiếp vào SQL. Khi một nghiệp vụ gồm nhiều cập nhật phụ thuộc nhau, controller mở transaction:

1. `beginTransaction`;
2. đọc/khóa hàng bằng `SELECT ... FOR UPDATE`;
3. kiểm tra điều kiện và cập nhật các bảng;
4. `commit` nếu tất cả thành công, hoặc `rollback` khi lỗi;
5. trả kết nối về pool.

**Tác dụng:** duy trì tính nguyên tử và ngăn race condition, ví dụ hai lượt Gacha đồng thời cùng tiêu Gems hoặc hai request cùng claim một phần thưởng.

### 7.3. Migration và schema snapshot

- [database/database_structure.sql](../database/database_structure.sql) là schema snapshot có các lệnh tạo bảng và `DROP TABLE`; không dùng như migration an toàn để nhập đè database đang có dữ liệu.
- [backend/scripts/migratePasswordReset.js](../backend/scripts/migratePasswordReset.js) bổ sung idempotent `auth_version` và `must_change_password`; được gọi qua `npm run migrate:password-reset`.
- [backend/scripts/migrateAchievement.js](../backend/scripts/migrateAchievement.js) tạo bảng thành tựu nếu chưa có.
- [backend/scripts/migrateGachaBanners.js](../backend/scripts/migrateGachaBanners.js) kiểm tra cột/index/constraint và chuẩn bị schema banner/pity.
- [backend/scripts/migrateTutorial.js](../backend/scripts/migrateTutorial.js) đọc [database/database-migration-tutorial.sql](../database/database-migration-tutorial.sql), tạo bảng tutorial và đánh dấu tutorial đã hoàn thành cho tài khoản cũ.

Migration cập nhật schema theo từng thay đổi; cần chạy trên đúng database và theo yêu cầu của tính năng. Không chạy schema snapshot có lệnh `DROP TABLE` lên database production đang có dữ liệu.

## 8. Realtime, media và tác vụ nền

### 8.1. Socket.IO

`server.js` cấu hình CORS cho Express và Socket.IO dựa trên frontend origins. Socket xác thực JWT khi handshake. Feed Legendary phát sau commit nên client không nhận thông báo cho giao dịch chưa hoàn tất. Client tải lịch sử qua HTTP để có dữ liệu ban đầu, sau đó nghe event mới.

### 8.2. Upload ảnh

[backend/middleware/cardUpload.js](../backend/middleware/cardUpload.js) dùng Multer memory storage, giới hạn một file và 5 MB, chỉ nhận JPEG/PNG/WebP. Ảnh lưu Cloudinary khi đủ cấu hình; production từ chối upload nếu thiếu Cloudinary để không lưu file vào filesystem tạm. Local có thể lưu dưới `backend/uploads/cards` hoặc `backend/uploads/banners`, được Express phục vụ static.

**Kiến thức áp dụng:** kiểm tra MIME/size, xử lý multipart, UUID cho tên file, lưu object storage bền vững và dọn ảnh cũ khi thay thế.

### 8.3. Cron job

[backend/jobs/gachaLogCleanup.js](../backend/jobs/gachaLogCleanup.js) dùng `node-cron` xóa log Gacha quá thời hạn theo lịch múi giờ Việt Nam. Đây là background job chạy cùng process backend, tách khỏi request của người dùng.

## 9. Bản đồ hàm và cơ chế cần tra cứu

| Nghiệp vụ | Hàm/điểm vào | Vị trí |
|---|---|---|
| Khởi tạo HTTP, CORS, Socket.IO và health check | `app`, `httpServer`, `authenticateSocketToken` | [backend/server.js](../backend/server.js) |
| Định tuyến API | `router.get/post/patch` | [backend/routes/apiRoutes.js](../backend/routes/apiRoutes.js) |
| Kiểm tra JWT, role, chủ tài khoản | `verifyToken`, `authorizeRoles`, `verifySelfOrAdmin` | [authMiddleware.js](../backend/middleware/authMiddleware.js) |
| Đăng ký, đăng nhập, đổi mật khẩu | `registerUser`, `loginUser`, `changePassword` | [authController.js](../backend/controllers/authController.js) |
| Hash và kiểm tra mật khẩu | `hashPassword`, `verifyPassword`, `isValidNewPassword` | [password.js](../backend/utils/password.js) |
| Reset mật khẩu admin | `resetPassword` | [resetUserPassword.js](../backend/scripts/resetUserPassword.js) |
| Gacha và lịch sử | `getGachaBanners`, `rollGacha`, `getGachaHistory`, `getRecentLegendaryRolls` | [gachaController.js](../backend/controllers/gachaController.js) |
| Inventory và nâng sao | `getUserInventory`, `upgradeCard` | [inventoryController.js](../backend/controllers/inventoryController.js) |
| Boss và Viễn chinh | `getBossFloors`, `battleBoss`, `startBossExpedition`, `claimBossExpedition`, `cancelBossExpedition` | [bossController.js](../backend/controllers/bossController.js) |
| Tính stamina | `recoverStamina` | [stamina.js](../backend/utils/stamina.js) |
| Thành tựu | `getUserAchievements`, `claimAchievement`, `openAchievementChest` | [achievementController.js](../backend/controllers/achievementController.js) |
| Tutorial | `getTutorialState`, `updateTutorialState` | [tutorialController.js](../backend/controllers/tutorialController.js) |
| Quản lý tài khoản/card/banner | Các hàm `get/create/update` trong admin controllers | [backend/controllers/](../backend/controllers) |
| Upload và lưu ảnh | `uploadCardImage`, `uploadBannerImage`, `storeCardImage`, `storeBannerImage` | [cardUpload.js](../backend/middleware/cardUpload.js) |
| Client gọi API | `authFetch` | [apiClient.js](../frontend/src/utils/apiClient.js) |
| Lưu/khôi phục phiên | `setUserSession`, `logoutUser` | [authSlice.js](../frontend/src/store/authSlice.js) |
| Dự đoán đội Boss | `useSquadProjection`, `findBestSquad` | [useSquadProjection.js](../frontend/src/hooks/useSquadProjection.js), [squadOptimizer.js](../frontend/src/utils/squadOptimizer.js) |

## 10. Các nguyên tắc cần ghi nhớ khi phát triển

1. **Backend là nguồn quyết định nghiệp vụ:** không tin số Gems, kết quả quay, quyền sở hữu thẻ hay chỉ số trận do client gửi.
2. **Kiểm tra quyền theo từng API:** route frontend bị ẩn không có nghĩa API tự được bảo vệ.
3. **Dùng transaction cho tài nguyên và phần thưởng:** mọi cập nhật liên quan phải commit/rollback như một đơn vị.
4. **Dùng parameterized query:** không nối trực tiếp username, ID hay dữ liệu người dùng vào SQL.
5. **Đồng bộ schema với code:** controller truy cập cột/bảng nào thì database đích phải có cấu trúc tương ứng.
6. **Bảo vệ bí mật cấu hình:** không commit `.env`; production cần `JWT_SECRET` riêng mạnh. Mã hiện có giá trị fallback cho JWT secret nên không nên dựa vào fallback ở production.
7. **Bảo vệ mật khẩu tạm:** chỉ hiển thị sau commit, không ghi vào log; bàn giao qua kênh riêng đã xác minh.
8. **Phân biệt thời gian client/server:** stamina và Viễn chinh dựa vào thời gian database/server để tránh sửa đồng hồ trình duyệt.
9. **Dùng storage bền vững cho ảnh production:** filesystem container có thể mất file khi deploy/restart; cấu hình Cloudinary cho ảnh tải lên.
10. **Kiểm thử luật nghiệp vụ:** test hiện có trong `backend/test/` tập trung helper hash và giới hạn độ dài mật khẩu; các luồng database/Gacha/Boss cần test tích hợp riêng khi mở rộng.

## 11. Tài liệu liên quan

- [Hướng dẫn reset mật khẩu](./RESET_PASSWORD_GUIDE.md): các bước admin chạy migration và CLI.
- [Kiến thức luồng reset mật khẩu](./KIEN_THUC_RESET_PASSWORD.md): giải thích chi tiết xác thực admin, transaction, audit log và thu hồi JWT.
- [Hướng dẫn Gacha Live Feed](./GACHA_LIVE_FEED_GUIDE.md): cơ chế feed Legendary qua HTTP/Socket.IO và hành vi giao diện.
- [requiment.md](../requiment.md): hướng dẫn cấu hình, cài đặt và chạy dự án.
