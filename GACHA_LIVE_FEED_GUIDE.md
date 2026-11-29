# Thông báo Gacha Legendary theo thời gian thực

Tài liệu này giải thích cách thanh thông báo trong trang Gacha hoạt động và những kiến thức được dùng để triển khai.

## Luồng hoạt động

1. Khi mở trang Gacha, React gọi `GET /api/gacha/legendary-feed` để lấy tối đa 10 lượt Legendary gần nhất. API này dùng thông tin đăng nhập hiện có.
2. Trang đồng thời tạo kết nối Socket.IO, gửi JWT qua handshake. Server kiểm tra chữ ký JWT và trạng thái tài khoản trong database trước khi chấp nhận kết nối.
3. Khi người chơi quay x1 hoặc x10, backend lưu kết quả và commit transaction trước. Sau đó, với từng thẻ có rarity đúng bằng `Legendary`, server phát sự kiện `gacha:legendary-roll` cho những client đang kết nối.
4. Component chỉ được render trong `GachaPage`; khi rời trang, component hủy request đang tải và đóng socket để không tạo kết nối ở các trang khác.
5. Giao diện gộp thông báo cũ và mới theo ID, loại trùng, giữ tối đa 10 mục và chạy ticker lặp. Có nút tạm dừng, tự dừng khi hover/focus và hiển thị tĩnh khi hệ điều hành bật giảm chuyển động.

## Kiến thức chính

### Socket.IO và sự kiện realtime

Socket.IO duy trì kết nối hai chiều giữa trình duyệt và Node.js. Server phát sự kiện có tên `gacha:legendary-roll` cùng payload JSON; các client đã kết nối lắng nghe sự kiện đó và cập nhật giao diện mà không cần tải lại trang. Socket.IO cũng có cơ chế reconnect và có thể dùng HTTP long-polling nếu WebSocket không khả dụng.

Sự kiện chỉ được phát từ backend sau khi transaction đã commit. Điều này tránh thông báo một lượt quay mà database chưa lưu thành công. Nếu broadcast gặp lỗi, backend ghi log lỗi; kết quả quay đã commit vẫn được trả về bình thường.

### Xác thực kết nối Socket

Token được gửi trong `socket.handshake.auth`, không đặt trong URL. Middleware server xác minh JWT và kiểm tra tài khoản còn hoạt động. Chỉ server tạo sự kiện thông báo; client không thể tự gửi một thông báo Legendary hợp lệ bằng cách sửa tên user hay tên thẻ ở trình duyệt.

### Tải lịch sử và chống thông báo trùng

Socket chỉ nhận sự kiện mới sau khi kết nối. Vì vậy, API lịch sử cung cấp các lượt gần nhất để người mở trang muộn vẫn có nội dung xem. Mỗi mục dùng ID ghép từ ID bản ghi roll và vị trí thẻ trong lượt quay. Frontend dùng ID đó để gộp kết quả API với sự kiện socket mà không hiển thị trùng khi cả hai nguồn cùng trả về một lượt.

### React effect và vòng đời kết nối

`useEffect` tạo request và socket khi component được gắn vào trang. Hàm cleanup abort request còn chạy và gọi `disconnect()`. Việc dọn dẹp rất quan trọng khi điều hướng trang, đồng thời tránh để React Strict Mode tạo các socket tồn đọng trong môi trường phát triển.

### CSS marquee và khả năng truy cập

Hai nhóm thông báo giống nhau được đặt nối tiếp để animation dịch chuyển liên tục rồi lặp lại. Nút tạm dừng cho phép người dùng chủ động kiểm soát chuyển động; hover/focus cũng tạm dừng. Với `prefers-reduced-motion: reduce`, phần chạy chuyển thành một dòng tĩnh. Nội dung cuộn bị ẩn khỏi cây accessibility và một live region riêng chỉ thông báo mục mới nhất cho trình đọc màn hình.

## Cấu hình và chạy

- Backend cần `FRONTEND_URL` trỏ tới origin của frontend (mặc định `http://localhost:5173`).
- Frontend dùng `VITE_API_BASE_URL` hiện có; URL Socket.IO được suy ra bằng cách bỏ hậu tố `/api` (mặc định API là `http://localhost:5000/api`).
- Cài dependency trong từng thư mục: `npm install` tại `backend` và `frontend`.
- Chạy server bằng `npm run dev` trong `backend`, sau đó chạy `npm run dev` trong `frontend`.

## Kiểm tra thủ công

1. Mở trang Gacha ở hai trình duyệt hoặc hai phiên đăng nhập.
2. Xác nhận cả hai tải được các thông báo Legendary gần nhất.
3. Thực hiện lượt quay tạo ra Legendary ở một phiên; phiên còn lại sẽ nhận dòng thông báo mới mà không tải lại trang.
4. Quay lượt không có Legendary và xác nhận không phát sinh thông báo.
5. Rời trang Gacha rồi quay lại trang khác; không còn kết nối socket của ticker.
6. Bật `prefers-reduced-motion` hoặc dùng nút tạm dừng để kiểm tra ticker không tự chạy.
