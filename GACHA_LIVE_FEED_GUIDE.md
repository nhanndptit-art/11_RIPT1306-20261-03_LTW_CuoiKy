# Thông báo Gacha Legendary theo thời gian thực

Tài liệu này giải thích cách thanh thông báo trong trang Gacha hoạt động và những kiến thức được dùng để triển khai.

## Luồng hoạt động

1. Khi mở trang Gacha, React gọi `GET /api/gacha/legendary-feed` để lấy tối đa 10 lượt gacha gần nhất có ít nhất một thẻ Legendary. API dùng thông tin đăng nhập hiện có và trả dữ liệu theo thứ tự cũ đến mới.
2. Trang đồng thời tạo kết nối Socket.IO, gửi JWT qua handshake. Server kiểm tra chữ ký JWT và trạng thái tài khoản trong database trước khi chấp nhận kết nối.
3. Khi người chơi quay x1 hoặc x10, backend lưu kết quả và commit transaction trước. Nếu lượt quay có một hay nhiều thẻ rarity `Legendary`, server phát đúng một sự kiện `gacha:legendary-batch` cho lượt đó. Payload chứa username, thời gian roll và danh sách thẻ Legendary kèm pity riêng của mỗi thẻ.
4. Component chỉ được render trong `GachaPage`; khi rời trang, component hủy request đang tải và đóng socket để không tạo kết nối ở các trang khác.
5. Giao diện gộp dữ liệu cũ và mới theo ID lượt gacha, sắp xếp theo thời gian phát sinh và giữ tối đa 10 lượt. Không nhóm hoặc loại trùng theo username, vì vậy cùng tài khoản có thể xuất hiện liên tiếp hoặc lặp lại theo thứ tự như A → B → A.

## Kiến thức chính

### Socket.IO và sự kiện realtime

Socket.IO duy trì kết nối hai chiều giữa trình duyệt và Node.js. Server phát sự kiện `gacha:legendary-batch` cùng payload JSON; client đang ở trang Gacha lắng nghe và cập nhật giao diện mà không cần tải lại trang. Socket.IO cũng có cơ chế reconnect và có thể dùng HTTP long-polling nếu WebSocket không khả dụng.

Sự kiện chỉ được phát từ backend sau khi transaction đã commit. Điều này tránh thông báo một lượt quay mà database chưa lưu thành công. Nếu broadcast gặp lỗi, backend ghi log lỗi; kết quả quay đã commit vẫn được trả về bình thường.

Ví dụ payload:

```json
{
  "id": "123",
  "username": "A",
  "rolledAt": "2026-11-29T13:27:55.046Z",
  "legendaryCards": [
    { "cardName": "Card One", "pityAtPull": 74 },
    { "cardName": "Card Two", "pityAtPull": 8 }
  ]
}
```

Mỗi lượt x1/x10 có Legendary là một mục timeline. Nếu cùng lượt x10 có nhiều thẻ Legendary, chúng được nhóm trong mục đó nhưng từng thẻ vẫn giữ pity riêng. Một lượt gacha tiếp theo của cùng username vẫn tạo mục mới với ID riêng.

### Xác thực kết nối Socket

Token được gửi trong `socket.handshake.auth`, không đặt trong URL. Middleware server xác minh JWT và kiểm tra tài khoản còn hoạt động. Chỉ server tạo sự kiện thông báo; client không thể tự gửi một thông báo Legendary hợp lệ bằng cách sửa tên user hay tên thẻ ở trình duyệt.

### Timeline, dữ liệu gần nhất và thứ tự

Socket chỉ nhận sự kiện mới sau khi kết nối. Vì vậy, API lịch sử cung cấp 10 lượt có Legendary gần nhất để người mở trang muộn vẫn có nội dung xem. ID mục là ID bản ghi lượt gacha, dùng để gộp lịch sử với sự kiện socket mà không hiện trùng nếu cả hai nguồn cùng trả một lượt. Danh sách sắp xếp cũ đến mới, nên thông báo mới được thêm theo sau các lượt đã có; ID dùng để giữ thứ tự ổn định khi thời gian trùng nhau.

Thông báo có dạng `username: đã roll ra thẻ legend: tên thẻ (pity N) • HH:mm:ss`. Thời gian chỉ hiển thị giờ, phút, giây theo múi giờ trên trình duyệt; ngày không được đưa vào dòng ticker. Pity lấy từ `pity_at_pull`, tức bộ đếm tại đúng thời điểm nhận được thẻ. Với log cũ không lưu pity, giao diện hiển thị `pity —` thay vì bịa ra một con số; các lượt mới có số pity chính xác.

### React effect và vòng đời kết nối

`useEffect` tạo request và socket khi component được gắn vào trang. Hàm cleanup abort request còn chạy và gọi `disconnect()`. Việc dọn dẹp rất quan trọng khi điều hướng trang, đồng thời tránh để React Strict Mode tạo các socket tồn đọng trong môi trường phát triển.

### CSS marquee và khả năng truy cập

Hai nhóm timeline giống nhau được đặt nối tiếp để animation dịch chuyển liên tục rồi lặp lại. Nút tạm dừng cho phép người dùng chủ động kiểm soát chuyển động; hover/focus cũng tạm dừng. Với `prefers-reduced-motion: reduce`, phần chạy chuyển thành một dòng tĩnh. Nội dung cuộn bị ẩn khỏi cây accessibility và một live region riêng chỉ thông báo lượt mới nhất cho trình đọc màn hình.

## Cấu hình và chạy

- Backend cần `FRONTEND_URL` trỏ tới origin của frontend; có thể khai báo nhiều origin cách nhau bằng dấu phẩy. Cấu hình này áp dụng cho cả Express và Socket.IO.
- Frontend dùng `VITE_API_BASE_URL`; URL Socket.IO được suy ra bằng cách bỏ hậu tố `/api`. Mặc định khi build production là `https://btl-ltw-ck-backend.onrender.com/api`; khi chạy Vite dev sẽ là `http://localhost:5000/api`. Có thể override bằng biến môi trường.
- Cài dependency trong từng thư mục: `npm install` tại `backend` và `frontend`.
- Chạy server bằng `npm run dev` trong `backend`, sau đó chạy `npm run dev` trong `frontend`.

## Kiểm tra thủ công

1. Mở trang Gacha ở hai trình duyệt hoặc hai phiên đăng nhập.
2. Xác nhận các lượt Legendary gần nhất hiển thị theo thứ tự thời gian cũ đến mới.
3. Lần lượt để tài khoản A, B rồi A quay ra Legendary; xác nhận timeline giữ đủ thứ tự A → B → A.
4. Quay x10 có nhiều Legendary; xác nhận chỉ có một mục cho lượt quay đó và mỗi thẻ hiển thị đúng pity riêng.
5. Xác nhận mỗi mục có giờ `HH:mm:ss` nhưng không có ngày; lượt không có Legendary không phát sinh mục mới.
6. Rời trang Gacha rồi quay lại trang khác; không còn kết nối socket của ticker.
7. Bật `prefers-reduced-motion` hoặc dùng nút tạm dừng để kiểm tra ticker không tự chạy.
