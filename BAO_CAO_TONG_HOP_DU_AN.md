# Báo cáo tổng hợp dự án NEURAL OVERDRIVE

## 1. Mục đích và phạm vi

Đây là ứng dụng web game sưu tầm thẻ theo phong cách cyberpunk. Người chơi đăng ký/đăng nhập, dùng Gems để quay Gacha lấy thẻ, quản lý bộ sưu tập và lập đội đánh các tầng Boss. Quản trị viên quản lý tài khoản, thẻ và theo dõi hoạt động. Ứng dụng gồm frontend React và backend Express, dữ liệu chính nằm trong MySQL.

Báo cáo dựa trên mã nguồn ứng dụng, tài liệu hướng dẫn/theme và các định nghĩa cơ sở dữ liệu còn đọc được trong phiên bản Git gần nhất. Không phân tích nội dung thư viện trong `node_modules`, ảnh, hay file build `dist`.

> **Lưu ý về trạng thái workspace:** lúc khảo sát, Git báo các file SQL ở thư mục gốc đang bị xóa khỏi working tree, còn `requiment.md` đã được sửa. Không file nào trong số đó bị thay đổi trong quá trình lập báo cáo. Vì vậy, phần schema bên dưới có đối chiếu phiên bản SQL gần nhất trong Git; các định nghĩa đó có thể không phản ánh chính xác database đang chạy. Backend còn có migration banner được tạo bằng script JavaScript.

## 2. Bức tranh kiến trúc

```text
Trình duyệt
  React + React Router + Redux
       │ HTTP/JSON + Bearer JWT
       ├──────────────────────────────────────────┐
       │                                          │ Socket.IO (JWT handshake)
       ▼                                          ▼
  Vite frontend                             Express + Socket.IO
                                                  │
                    ┌─────────────────────────────┴────────────┐
                    ▼                                          ▼
                MySQL                                     Cloudinary
          tài khoản, thẻ, game state                 ảnh thẻ trên production
```

- **Frontend**: ứng dụng SPA (Single-Page Application), hiển thị route mà không tải lại toàn trang. React Router đảm nhiệm định tuyến; Redux Toolkit giữ trạng thái phiên, Gacha và Boss.
- **Backend**: REST API viết bằng Express, xử lý luật chơi và kiểm tra quyền; Socket.IO cung cấp feed Legendary thời gian thực.
- **Database**: MySQL/InnoDB lưu trạng thái lâu dài. Các lượt quay/đánh quan trọng được xử lý trong transaction để các thay đổi liên quan cùng thành công hoặc cùng rollback.
- **Tệp ảnh**: ảnh tĩnh của dự án nằm trong `frontend/src/assets`; ảnh thẻ tải lên được lưu Cloudinary khi cấu hình đủ biến môi trường. Local có thể lưu trong `backend/uploads/cards`.

## 3. Cấu trúc mã nguồn

| Thư mục/tệp | Vai trò |
|---|---|
| `frontend/src/App.jsx` | Khai báo routes và nhóm quyền khách, người chơi, admin. |
| `frontend/src/pages/` | Các màn hình đăng nhập, Gacha, kho thẻ, Boss và quản trị. |
| `frontend/src/components/` | Thành phần giao diện dùng lại như thanh điều hướng, thẻ, chọn đội, hộp thoại và feed realtime. |
| `frontend/src/layouts/` | Khung giao diện riêng cho khách, người chơi và admin. |
| `frontend/src/store/` | Redux slices cho auth, Gacha và Boss; các thunk gọi API. |
| `frontend/src/context/`, `hooks/`, `utils/` | Theme, logic dùng lại, tính toán đội hình, xử lý ảnh và định dạng. |
| `backend/server.js` | Tạo Express/HTTP/Socket.IO server, CORS, static uploads, health check và cron job. |
| `backend/routes/apiRoutes.js` | Khai báo API, controller và middleware bảo vệ endpoint. |
| `backend/controllers/` | Luật nghiệp vụ: auth, Gacha, inventory, Boss, admin. |
| `backend/middleware/` | JWT/role/ownership guard và upload ảnh thẻ. |
| `backend/config/db.js` | Cấu hình connection pool MySQL. |
| `backend/jobs/`, `backend/utils/`, `backend/scripts/` | Dọn log định kỳ, hồi stamina và migration banner/expedition. |
| `GACHA_LIVE_FEED_GUIDE.md` | Tài liệu chi tiết về ticker Legendary qua Socket.IO. |
| `requiment.md` | Hướng dẫn cài đặt, cấu hình, migration và chạy/deploy. |

Hai ứng dụng có `package.json` riêng; cài dependency và chạy lệnh trong từng thư mục. Không có package script ở root.

## 4. Frontend: routes và trải nghiệm

Các route được khai báo tại [`frontend/src/App.jsx`](frontend/src/App.jsx):

| Nhóm | Route | Trang |
|---|---|---|
| Khách | `/`, `/login` | `GuestLandingPage`, `AuthPage` |
| Tài khoản cần đổi mật khẩu | `/change-password` | `ChangePasswordPage`, chỉ dành cho phiên được admin reset |
| Người chơi | `/gacha`, `/inventory`, `/bosses`, `/bosses/:floorNumber` | Gacha, bộ sưu tập, Boss |
| Admin | `/admin`, `/admin/users`, `/admin/cards` | Dashboard, quản lý tài khoản, quản lý thẻ |
| Chung | `*` | `NotFoundPage` |

`ProtectedRoute` kiểm tra trạng thái đăng nhập và role phía giao diện. Người đã đăng nhập bị chuyển khỏi trang khách; người không đủ quyền được đưa về trang phù hợp với role. Đây là bảo vệ trải nghiệm, **không thay thế** kiểm tra quyền ở backend.

### Ngôn ngữ thiết kế và giao diện

[`frontend/THEME_GUIDELINES.md`](frontend/THEME_GUIDELINES.md) mô tả phong cách industrial cyberpunk: nền tối/tương phản cao, góc vát hoặc vuông, đường viền kỹ thuật và màu neon. `ThemeContext` hỗ trợ dark/light, lưu lựa chọn trong `localStorage` (`cyber_theme`) và đặt `data-theme` trên document. Bộ chữ dự kiến gồm Chakra Petch cho tiêu đề, Plus Jakarta Sans cho nội dung và JetBrains Mono cho telemetry/số liệu. Một số component có xử lý accessibility như focus dialog, live region cho feed và tôn trọng reduced-motion.

### Đăng nhập và trạng thái phiên

- [`frontend/src/pages/AuthPage.jsx`](frontend/src/pages/AuthPage.jsx) gửi yêu cầu đăng ký/đăng nhập. Khi tài khoản bị khóa tạm thời, trang hiển thị đồng hồ đếm ngược và kiểm tra trạng thái khóa định kỳ. Giao diện quên mật khẩu hướng dẫn liên hệ admin, không có luồng reset password tự phục vụ.
- [`frontend/src/store/authSlice.js`](frontend/src/store/authSlice.js) khôi phục `cyber_user` và `cyber_token` từ `localStorage`; cập nhật Gems, pity, tầng cao nhất và stamina thông qua `updateUserTelemetry`.
- [`frontend/src/utils/apiClient.js`](frontend/src/utils/apiClient.js) tạo `authFetch`: thêm `Authorization: Bearer ...`, chuyển JSON thành request mặc định và phân tích lỗi API. HTTP 401 **hoặc 403** sẽ xóa phiên local và chuyển trình duyệt về `/login`.
- Store ở [`frontend/src/store/index.js`](frontend/src/store/index.js) gồm ba slice: `auth`, `gacha`, `boss`.
- Khi phiên có `must_change_password`, `ProtectedRoute` đưa người dùng tới `ChangePasswordPage`; trang gửi mật khẩu mới hai lần qua UI để backend xác nhận, sau đó lưu phiên/token mới và điều hướng về trang theo role.

### Gacha và kho thẻ

- `GachaPage` tải banner từ backend, chọn banner còn mở, hiển thị tỷ lệ/pool/pity/tiến độ và cho phép quay x1 hoặc x10. Trạng thái rolling, banner đã đóng hoặc số lượt còn lại không đủ sẽ khóa thao tác. Frontend có thể cảnh báo Gems không đủ, nhưng backend mới là nơi quyết định giao dịch có hợp lệ hay không.
- `BannerPoolModal` hiển thị pool theo rarity; lịch sử Gacha có phân trang và lọc banner. `gachaSlice.js` giữ banner, kết quả gần nhất, kho và history.
- [`frontend/src/components/GachaLiveFeed.jsx`](frontend/src/components/GachaLiveFeed.jsx) lấy tối đa 10 lượt Legendary gần nhất qua HTTP rồi nghe `gacha:legendary-batch` qua Socket.IO. Feed gộp lịch sử với sự kiện mới theo ID lượt quay, giới hạn 10 mục và dọn request/socket khi component bị tháo khỏi trang. Ticker có nút tạm dừng và hỗ trợ reduced-motion.
- `InventoryPage` tải inventory theo người dùng, lọc rarity và hiển thị số thẻ/số bản sao. Bộ lọc Secret chỉ xuất hiện khi inventory thực sự có thẻ Secret.
- [`frontend/src/utils/cardImage.js`](frontend/src/utils/cardImage.js) giải quyết ảnh từ URL tuyệt đối, `/uploads/cards/...` của backend hoặc asset đã đóng gói cùng frontend.

### Boss, đội hình và expedition

- `BossPage` tải tầng Boss và inventory. `BossFloorList` chọn tầng; `BossIntelPanel` trình bày hệ, yêu cầu ATK/DEF, chi phí stamina và cơ chế Boss.
- `SquadBuilder` cung cấp bốn ô; `CardPickerModal` không cho chọn trùng thẻ. Đội được lưu theo cặp user/tầng trong localStorage (`cyber_boss_floor_squads_v1`).
- [`frontend/src/hooks/useSquadProjection.js`](frontend/src/hooks/useSquadProjection.js) tính dự đoán chỉ số khi chọn đội; [`frontend/src/utils/squadOptimizer.js`](frontend/src/utils/squadOptimizer.js) tìm đội đề xuất. Khi inventory có hơn 20 ứng viên, optimizer rút gọn pool trước khi duyệt các tổ hợp; đây là tối ưu trải nghiệm, không phải xác nhận kết quả trận đấu từ client.
- Màn hình chiến đấu dùng `BattleLogConsole`, `BattleResultModal`; các thao tác battle vẫn gửi đội lên backend để kiểm tra sở hữu và tính kết quả.
- `ExpeditionModal` cho chọn 1–100 lượt và gửi yêu cầu bắt đầu. Giao diện cập nhật thời gian theo chênh lệch giờ server; có thể claim khi kết thúc hoặc cancel và xem thưởng/hoàn stamina.

### Trang quản trị

- Dashboard và danh sách tài khoản hỗ trợ lọc, phân trang 10/25/50 dòng. `AdminAccountsPage` mở chi tiết, quản lý role/status/resources, gỡ khóa và xem audit log; thao tác nhạy cảm cần xác nhận. Giao diện không cho người dùng tự đổi quyền hoặc tự vô hiệu hóa tài khoản.
- `AdminCardsPage` cho tạo/sửa thẻ, thay ảnh và bật/tắt phát hành; không có giao diện xóa thẻ. Ràng buộc form: tên/title tối đa 100/120 ký tự; weight là số nguyên dương; ATK/DEF không âm; ảnh JPEG/PNG/WebP tối đa 5 MB. Secret chỉ cho phép với trường hợp ID 15–17 như quy tắc trong backend.

## 5. Backend: API và các lớp bảo vệ

API được mount dưới `/api` trong [`backend/routes/apiRoutes.js`](backend/routes/apiRoutes.js). Các endpoint chính:

| Method + path | Middleware / mục đích | Hàm xử lý |
|---|---|---|
| `GET /api/health` | Kiểm tra server | Inline trong `backend/server.js` |
| `POST /api/auth/register` | Public, đăng ký | `registerUser` |
| `POST /api/auth/login` | Public, đăng nhập | `loginUser` |
| `GET /api/auth/login-lock-status` | Public, xem thời gian khóa | `getLoginLockStatus` |
| `POST /api/auth/change-password` | JWT hợp lệ của tài khoản đang bị buộc đổi mật khẩu | `changePassword` |
| `GET /api/gacha/banners/:userId` | JWT + chính chủ/admin | `getGachaBanners` |
| `POST /api/gacha/roll` | JWT + chính chủ/admin | `rollGacha` |
| `GET /api/gacha/history/:userId` | JWT + chính chủ/admin | `getGachaHistory` |
| `GET /api/gacha/legendary-feed` | JWT | `getRecentLegendaryRolls` |
| `GET /api/inventory/:userId` | JWT + chính chủ/admin | `getUserInventory` |
| `GET /api/bosses/:userId` | JWT + chính chủ/admin | `getBossFloors` |
| `POST /api/bosses/:floorNumber/battle` | JWT + chính chủ/admin | `battleBoss` |
| `POST /api/bosses/:floorNumber/expedition/start` | JWT + chính chủ/admin | `startBossExpedition` |
| `POST /api/bosses/expedition/claim` | JWT + chính chủ/admin | `claimBossExpedition` |
| `POST /api/bosses/expedition/cancel` | JWT + chính chủ/admin | `cancelBossExpedition` |
| `GET /api/admin/dashboard` | JWT + role admin | `getAdminDashboard` |
| `GET/POST /api/admin/cards`, `PATCH /api/admin/cards/:cardId` | JWT + admin; POST/PATCH có upload middleware | `getAdminCards`, `createAdminCard`, `updateAdminCard` |
| `PATCH /api/admin/cards/:cardId/status` | JWT + admin | `updateAdminCardStatus` |
| `GET /api/admin/users`, `GET /api/admin/users/:userId` | JWT + admin | `getAdminUsers`, `getAdminUserDetails` |
| `PATCH /api/admin/users/:userId/{role,status,resources}` | JWT + admin | `updateAdminUserRole`, `updateAdminUserStatus`, `updateAdminUserResources` |
| `POST /api/admin/users/:userId/clear-login-lock` | JWT + admin | `clearAdminUserLoginLock` |
| `GET /api/admin/audit-logs` | JWT + admin | `getAdminAuditLogs` |
| `POST /api/admin/grant-gems` | JWT + admin | Handler inline trong `apiRoutes.js` |

`verifyToken` xác minh Bearer JWT rồi đọc lại role và status từ DB, nên role/status mới có hiệu lực mà không chỉ dựa vào claim cũ trong token. `verifySelfOrAdmin` giới hạn người chơi vào dữ liệu chính mình; `authorizeRoles('admin')` chặn route quản trị. Lớp socket cũng xác minh JWT và tài khoản active trước khi kết nối.

## 6. Luồng nghiệp vụ và luật chính

### 6.1 Tài khoản

1. Người dùng gửi username/password (và email tùy chọn khi đăng ký).
2. Backend tạo tài khoản hoặc xác minh thông tin đăng nhập, trả JWT cùng dữ liệu người dùng.
3. Frontend lưu phiên trong Redux và localStorage; các API sau gửi token qua Bearer header.
4. Nhiều lần nhập sai có thể gây khóa tạm; admin có thể xem/gỡ khóa. Tài khoản bị disable sẽ không qua được middleware xác thực, kể cả khi JWT chưa hết hạn.

Backend yêu cầu username sau khi trim có ít nhất 3 ký tự, password không rỗng; email không bắt buộc nhưng nếu nhập phải đúng định dạng cơ bản. Email và username được kiểm tra trùng. Khóa đăng nhập áp dụng theo số lần sai tích lũy: từ lần 5 khóa 5 phút, từ lần 10 khóa 30 phút, từ lần 15 khóa 1 ngày; đăng nhập thành công reset bộ đếm và khóa.

**Admin reset thủ công:** `backend/scripts/resetUserPassword.js` là CLI one-off, không nhận password qua command-line arguments. Script xác minh admin bằng username và prompt mật khẩu ẩn, yêu cầu xác nhận chính xác tên user, tạo mật khẩu tạm ngẫu nhiên, cập nhật trong transaction và ghi `PASSWORD_RESET` vào audit log. Người dùng đăng nhập bằng mật khẩu tạm sẽ bị chặn khỏi các API khác cho đến khi đổi mật khẩu mới (12–128 ký tự). Sau đó backend phát token mới.

`backend/utils/password.js` gom hàm băm/xác minh. Để không khóa các tài khoản hiện hữu, hiện vẫn dùng SHA-256 tương thích với hash đang lưu; đây là hash không salt và nhanh, nên chưa phải thiết kế password storage phù hợp lâu dài.

### 6.2 Gacha

1. Client tải banner và dữ liệu pity/progress; lựa chọn số lượt x1 hoặc x10.
2. `rollGacha` mở transaction, khóa dòng user/bản ghi pity cần thiết (`FOR UPDATE`), xác minh Gems, banner, pool và giới hạn lượt.
3. Backend chọn thẻ theo trọng số pool, áp dụng các quy tắc pity (Epic/Legendary, soft/hard pity, rate-up/guarantee), trừ Gems, cập nhật tiến độ/pity, cộng bản sao vào inventory và ghi batch vào lịch sử.
4. Sau commit mới trả kết quả; nếu có Legendary, phát một sự kiện realtime cho cả batch. Roll nhiều Legendary trong một x10 vẫn là một batch với pity tại thời điểm nhận mỗi thẻ.

Các thông tin banner/pool/pity không nên được xem là hằng số chỉ vì có giá trị mẫu trong theme/landing page; backend và database là nguồn thực thi chính. [`GACHA_LIVE_FEED_GUIDE.md`](GACHA_LIVE_FEED_GUIDE.md) mô tả thêm việc gộp lịch sử và socket, thứ tự timeline, cleanup effect và khả năng truy cập.

### 6.3 Inventory

Mỗi dòng inventory biểu diễn một cặp người dùng–thẻ, có `quantity`, `star_level` và mốc thời gian nhận đầu tiên/cập nhật. Nếu quay trùng, số lượng tăng trên dòng hiện có thay vì tạo bản sao dòng mới. Endpoint inventory nối dữ liệu sở hữu với danh mục thẻ.

### 6.4 Chiến đấu Boss

Backend lấy chỉ số thẻ từ database, không tin số liệu dự đoán gửi từ trình duyệt. Đội gồm **1–4 thẻ khác nhau**, phải thuộc sở hữu người chơi; đội hình và tài nguyên được kiểm tra trong transaction.

- Mỗi cấp sao cộng 20% chỉ số cơ bản.
- Quan hệ nguyên tố tạo hệ số ATK: khắc chế `1.5x`, bị khắc `0.75x`; DEF được cộng theo chỉ số và sao.
- `ELEMENT_SHIELD`: cần ít nhất một thẻ đúng hệ cơ chế; nếu thiếu, ATK bị giảm còn 60%. Đủ điều kiện được thưởng hệ số ATK.
- `DUAL_CORE_SHIELD`: cần ít nhất hai thẻ đúng hệ; nếu thiếu, ATK còn 50% và DEF yêu cầu tăng 20%. Đủ điều kiện nhận hệ số ATK tương ứng.
- Cần đạt **cả ATK yêu cầu lẫn DEF yêu cầu** để thắng. Stamina bị tiêu hao khi đánh, dù thắng hay thua. Thắng nhận Gems theo lần clear đầu hay đánh lại và cập nhật tầng cao nhất.

Các quy tắc dự đoán phía client nằm ở `useSquadProjection`; luật có thẩm quyền nằm ở `backend/controllers/bossController.js`.

### 6.5 Stamina và expedition

- [`backend/utils/stamina.js`](backend/utils/stamina.js) hồi **1 stamina mỗi 5 phút**, tối đa 100; phép tính dựa thời gian database. Nếu đang vượt 100 tạm thời thì không tự hạ mức đó.
- Chỉ tầng đã clear mới mở expedition; mỗi user tối đa một phiên active, tối đa 100 lượt, thời gian mặc định 60 giây/lượt.
- Toàn bộ stamina của expedition bị trừ khi bắt đầu. Claim chỉ hợp lệ sau thời gian hoàn thành.
- Cancel tính lượt đã hoàn tất theo thời gian thực tế: lượt hoàn tất được tính Gems; các lượt chưa chạy được hoàn stamina. Stamina hoàn lại có thể đưa người chơi vượt mức 100.
- Đây là mô hình “tính khi yêu cầu” (start/claim/cancel), không phải backend chạy một job riêng cho từng lượt expedition.

### 6.6 Quản trị

- Admin có thể xem dashboard, danh sách/chi tiết user, đổi role/status, chỉnh Gems/stamina, gỡ khóa login và đọc audit log.
- API quản lý tài nguyên kiểm tra biên Gems (0 đến 2,147,483,647) và stamina (0–100); backend cũng ngăn một số thao tác khiến không còn admin active cuối cùng.
- Quản lý thẻ hỗ trợ tạo/sửa/đổi trạng thái; tên thẻ không trùng. Backend giữ lại tối thiểu một thẻ đang hoạt động cho mỗi rarity thông thường và giới hạn rarity Secret theo các ID đặc biệt.
- Thay đổi tài khoản được ghi vào `user_audit_logs` để truy dấu actor, target, hành động và dữ liệu liên quan.

## 7. Mô hình dữ liệu

Các bảng dưới đây có trong schema SQL phiên bản Git gần nhất hoặc được backend/migration sử dụng:

| Bảng | Dữ liệu/vai trò | Ràng buộc tiêu biểu |
|---|---|---|
| `users` | Username, thông tin đăng nhập, Gems, pity legacy, tiến độ Boss, stamina, role/status, trạng thái khóa, `auth_version`, `must_change_password`. | Username duy nhất; email duy nhất nếu có; role/status là enum. `auth_version` đổi để thu hồi JWT cũ; `must_change_password` đánh dấu phiên reset. |
| `cards` | Danh mục thẻ: rarity, element, trọng số, ATK/DEF, ảnh, trạng thái phát hành. | Tên duy nhất; rarity có Common/Rare/Epic/Legendary/Secret. |
| `user_inventory` | Thẻ người chơi, quantity, sao và thời điểm nhận. | Unique `(user_id, card_id)`; FK tới users/cards với cascade. |
| `gacha_logs` | Batch quay, kết quả JSON, thời điểm và user. | Kết quả là JSON array 1–10 theo schema dump; FK user cascade; batch UUID dùng để gộp lượt. |
| `bosses` | Cấu hình từng tầng: stage, element, ATK/DEF yêu cầu, cơ chế, thưởng, stamina, ảnh. | `floor_number` duy nhất; cơ chế gồm NONE/ELEMENT_SHIELD/DUAL_CORE_SHIELD. |
| `user_audit_logs` | Nhật ký thao tác tài khoản/quyền admin. | FK actor/target chuyển NULL khi user bị xóa. |
| `boss_expeditions` | Phiên expedition, số lượt, phí, thời gian, trạng thái, kết quả/hoàn phí. | FK user cascade; FK tầng Boss restrict; trạng thái ACTIVE/CLAIMED/CANCELLED. |
| Các bảng banner/pool/pity/progress | Cấu hình banner, card pool và pity riêng theo nhóm banner/người dùng. | Được tạo/cập nhật bởi `backend/scripts/migrateGachaBanners.js`; có unique/FK để không nhân đôi pool hoặc pity. |

Quan hệ chính:

```text
users 1 ── * user_inventory * ── 1 cards
users 1 ── * gacha_logs
users 1 ── * user_audit_logs (actor / target)
users 1 ── * boss_expeditions * ── 1 bosses.floor_number
users 1 ── * pity/progress theo banner
cards 1 ── * banner pool
```

Schema dump là snapshot, không đảm bảo tương đương database production hiện tại. Các file SQL gốc/migration đang không có trong working tree tại thời điểm khảo sát; nếu cần dựng database mới, trước hết cần xác nhận/khôi phục đúng các migration tương ứng. `backend/scripts/migrateExpedition.js` đọc `database-migration-expedition.sql` ở root; migration banner và migration password-reset được script JS xử lý. Nên chạy migration theo đúng thứ tự trong hướng dẫn triển khai, không chạy lại thao tác `DROP TABLE` của schema dump trên database có dữ liệu thật.

## 8. Realtime, ảnh và tác vụ định kỳ

### Socket.IO

- `server.js` tạo Socket.IO bên cạnh HTTP server, dùng danh sách `FRONTEND_URL` cho CORS.
- Client gửi JWT qua `socket.handshake.auth.token`, không nhét token vào URL.
- Sau khi một batch có Legendary đã commit, backend phát `gacha:legendary-batch`; feed chỉ được gắn trong trang Gacha và ngắt kết nối khi rời trang.
- API lịch sử cung cấp nội dung ban đầu; socket bổ sung sự kiện mới để tránh mất dữ liệu khi người xem mở trang muộn.

### Ảnh thẻ

`cardUpload.js` nhận một file, tối đa 5 MB, MIME JPEG/PNG/WebP; controller còn kiểm tra chữ ký nội dung để loại file giả MIME. Khi đủ cả ba biến Cloudinary, ảnh được đẩy lên Cloudinary và database lưu HTTPS URL. Production thiếu Cloudinary thì upload bị từ chối để tránh lưu file tạm sẽ mất khi deploy/restart. Local có thể lưu file trong `backend/uploads/cards`; backend phục vụ thư mục này dưới `/uploads/cards`.

### Dọn lịch sử

[`backend/jobs/gachaLogCleanup.js`](backend/jobs/gachaLogCleanup.js) dùng `node-cron` xóa log cũ hơn 31 ngày lúc 04:00 theo `Asia/Ho_Chi_Minh`. Job được khởi động cùng mỗi process backend; nếu deploy nhiều instance, mỗi instance có thể chạy cùng lịch.

## 9. Ràng buộc và điểm cần lưu ý

1. **Backend mới là nguồn chân lý** cho xác thực, số dư, roll, sở hữu thẻ, stamina và kết quả chiến đấu. Không dựa vào disable button hay phép tính UI để bảo vệ nghiệp vụ.
2. **Secret cấu hình**: `JWT_SECRET` có giá trị fallback trong mã nếu thiếu cấu hình; production cần đặt secret riêng mạnh và không commit `.env`. Mã auth hiện băm mật khẩu bằng SHA-256 không salt; nếu triển khai cho người dùng thực, nên chuyển sang hàm băm mật khẩu chuyên dụng có salt/cost (ví dụ bcrypt/Argon2) và kế hoạch migrate.
3. **Socket feed**: các client đã xác thực nhận broadcast Legendary toàn cục; payload có username và kết quả thẻ. Đây là thiết kế phù hợp feed công khai trong game nhưng cần cân nhắc quyền riêng tư nếu thay đổi tính chất dữ liệu.
4. **Cấp Gems**: handler `/admin/grant-gems` là handler inline, không có cùng mức kiểm tra kiểu/phạm vi như endpoint cập nhật resources. Nên ưu tiên endpoint đã kiểm tra và audit, hoặc bổ sung validate/audit nếu còn sử dụng đường dẫn này.
5. **DB và vận hành**: pool giới hạn 10 kết nối; nếu kết nối DB ban đầu lỗi, server hiện log lỗi nhưng vẫn có thể mở cổng HTTP. Health endpoint chỉ phản ánh server trả lời, không nên coi là kiểm tra sâu DB.
6. **Ảnh production**: thư mục local không phải persistent storage; ảnh `/uploads/...` cũ cần migrate lên Cloudinary và cập nhật URL DB khi chuyển host.
7. **Cấu hình giao diện**: `GuestLandingPage` và `ThemeContext` có một số nội dung/tỷ lệ mẫu tĩnh. Tỷ lệ banner đang hoạt động nên lấy từ API để tránh khác với dữ liệu backend.
8. **Test**: backend hiện có test đơn vị cho hash tương thích và chính sách độ dài mật khẩu (`backend/test/password.test.js`); chưa thấy test tự động cho API/DB, pity, transaction, stamina hoặc cơ chế Boss.
9. **Lịch sử Gacha**: cần xem xét hiệu năng với dữ liệu lớn; log được dọn sau 31 ngày nhưng API phân trang ở tầng ứng dụng có thể phải đọc nhiều dòng trước khi tạo trang kết quả.

## 10. Cấu hình và chạy local/deploy

Yêu cầu: Node.js 18+, npm, MySQL 8+.

1. Tạo database và chạy schema/migration theo hướng dẫn trong [`requiment.md`](requiment.md). Lưu ý các file SQL đang bị xóa khỏi working tree hiện tại như đã nêu ở đầu báo cáo.
2. Sao chép `backend/.env.example` thành `backend/.env`; điền `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`. Production đặt `JWT_SECRET`, `FRONTEND_URL` (origin frontend, không có slash cuối) và đủ ba biến Cloudinary.
3. Tại `backend`: `npm install`, sau đó `npm run dev`. Server mặc định là `http://localhost:5000`; health check là `/api/health`. Dùng `npm start` để chạy không watch.
4. Sao chép `frontend/.env.example` thành `frontend/.env`; local đặt `VITE_API_BASE_URL=http://localhost:5000/api`.
5. Tại `frontend`: `npm install`, `npm run dev`; Vite thường mở ở `http://localhost:5173`.
6. Production frontend cần build với `VITE_API_BASE_URL` trỏ đến API backend, ví dụ `https://btl-ltw-ck-backend.onrender.com/api`; Socket.IO host được suy ra từ URL này.
7. Build frontend: `npm run build`; xem thử build bằng `npm run preview`. Backend chạy bằng `npm start`.

Để bật luồng reset mật khẩu, chạy `npm run migrate:password-reset` trong `backend` trước khi deploy phiên bản backend mới. Admin dùng `npm run admin:reset-password` trong terminal tương tác để xác minh admin, chọn tài khoản và nhận mật khẩu tạm; hướng dẫn đầy đủ nằm ở `requiment.md`.

Không commit `.env`, mật khẩu DB, JWT secret hay thông tin Cloudinary. CORS được áp dụng cho Express và Socket.IO; `FRONTEND_URL` có thể chứa nhiều origin phân cách bằng dấu phẩy.

## 11. Kiến thức lập trình thể hiện trong dự án

- **SPA, component, props/state/effect**: React chia giao diện thành trang và component; `useEffect` tải dữ liệu hoặc mở socket, cleanup khi component rời màn hình.
- **Routing và RBAC**: React Router điều hướng theo role; backend thực hiện Role-Based Access Control bằng middleware.
- **REST/JSON và HTTP status**: client gọi API bằng method/path/body; server trả JSON và mã lỗi để UI hiển thị thông báo.
- **JWT/Bearer authentication**: token chứng minh phiên đăng nhập; backend vẫn đọc trạng thái/role hiện tại từ DB.
- **JWT versioning**: claim `auth_version` được đối chiếu với database để thu hồi tất cả phiên phát hành trước lúc reset/đổi mật khẩu.
- **Redux Toolkit/thunk**: slice giữ state; thunk gom request bất đồng bộ và đồng bộ dữ liệu giữa auth/Gacha/Boss.
- **SQL parameterization và connection pool**: pool tái sử dụng kết nối; placeholder `?` truyền giá trị query để tránh ghép dữ liệu trực tiếp vào SQL.
- **Transaction, row lock, ACID**: khóa dòng khi trừ Gems/pity/stamina giúp hai request đồng thời không tiêu cùng một số dư hoặc ghi đè tiến độ.
- **Quan hệ dữ liệu**: primary/foreign key, unique key, enum, JSON, cascade và check constraint duy trì tính hợp lệ giữa các bảng.
- **Weighted random và pity system**: pool có trọng số; soft/hard pity và rate-up thay đổi xác suất/đảm bảo kết quả theo tiến độ.
- **Socket.IO**: giao tiếp event hai chiều thời gian thực, bổ sung cho HTTP request/response.
- **Cron job**: tác vụ nền chạy theo lịch để xóa dữ liệu lịch sử hết hạn.
- **Persistent object storage**: Cloudinary giữ ảnh bền vững hơn filesystem của container/hosting.
- **Mô hình hóa thời gian**: server/database là nguồn thời gian cho hồi stamina và expedition, tránh phụ thuộc hoàn toàn vào đồng hồ client.
- **Tối ưu tổ hợp**: tìm đội hình Boss là bài toán duyệt tổ hợp với pool ứng viên giới hạn, đánh đổi độ bao phủ và chi phí tính toán.

## 12. Bản đồ hàm cần tra cứu

| Nghiệp vụ | Hàm/điểm vào | File |
|---|---|---|
| Khởi động API, CORS, Socket.IO, health | `app`, `httpServer`, `authenticateSocketToken` middleware | `backend/server.js` |
| Định tuyến và phân quyền | các `router.get/post/patch` | `backend/routes/apiRoutes.js` |
| DB pool | `pool` | `backend/config/db.js` |
| JWT/role/chính chủ | `verifyToken`, `authorizeRoles`, `verifySelfOrAdmin`, `authenticateSocketToken` | `backend/middleware/authMiddleware.js` |
| Đăng ký/đăng nhập/khóa | `registerUser`, `loginUser`, `getLoginLockStatus` | `backend/controllers/authController.js` |
| Đổi mật khẩu bắt buộc | `changePassword`, `isValidNewPassword` | `backend/controllers/authController.js`, `backend/utils/password.js` |
| Reset mật khẩu admin CLI | `resetPassword` | `backend/scripts/resetUserPassword.js` |
| Migration cho reset/thu hồi token | `migrate` | `backend/scripts/migratePasswordReset.js` |
| Banner/roll/history/feed | `getGachaBanners`, `rollGacha`, `getGachaHistory`, `getRecentLegendaryRolls` | `backend/controllers/gachaController.js` |
| Inventory | `getUserInventory` | `backend/controllers/inventoryController.js` |
| Boss và expedition | `getBossFloors`, `battleBoss`, `startBossExpedition`, `claimBossExpedition`, `cancelBossExpedition` | `backend/controllers/bossController.js` |
| Admin cards/users/dashboard | `getAdminDashboard`, `createAdminCard`, `updateAdminCardStatus`, `updateAdminUserRole`, ... | `backend/controllers/admin*Controller.js` |
| Hồi stamina | `recoverStamina` | `backend/utils/stamina.js` |
| Upload/xóa ảnh | `uploadCardImage`, `storeCardImage`, `removeCardImage` | `backend/middleware/cardUpload.js` |
| Dọn log | `deleteExpiredGachaLogs`, `startGachaLogCleanupJob` | `backend/jobs/gachaLogCleanup.js` |
| Gọi API | `authFetch` | `frontend/src/utils/apiClient.js` |
| Đồng bộ phiên | `setUserSession`, `updateUserTelemetry`, `logoutUser` | `frontend/src/store/authSlice.js` |
| Tính đội hình | `useSquadProjection`, `findBestSquad`, `loadSavedSquad`, `saveFloorSquad` | `frontend/src/hooks/useSquadProjection.js`, `frontend/src/utils/squadOptimizer.js` |

## 13. Kết luận

Dự án là một game web full-stack có luồng nghiệp vụ tương đối đầy đủ: tài khoản, Gacha có pity và lịch sử, kho thẻ, chiến đấu theo đội hình, expedition, admin và thông báo realtime. Backend tập trung luật quan trọng và dùng MySQL transaction cho thao tác nhạy cảm; frontend cung cấp UI dự đoán và phản hồi nhanh.

Trước khi phát triển tiếp hoặc dựng môi trường mới, việc ưu tiên là xác nhận lại các file SQL/migration đang bị thiếu trong working tree, bảo đảm schema thực tế tương thích với các controller hiện tại, cấu hình secret/storage production, và bổ sung test tự động cho các luật kinh tế trong game.
