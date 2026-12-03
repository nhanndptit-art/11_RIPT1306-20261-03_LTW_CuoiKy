// File: frontend/src/data/tutorialSteps.js
export const TUTORIAL_STEPS = [
  {
    step: 0,
    route: '/gacha',
    selector: '[data-tutorial="navbar-telemetry"]',
    kicker: 'BƯỚC 01 // TÀI NGUYÊN HỆ THỐNG',
    title: 'CHÀO MỪNG ĐẾN VỚI X_GACHA',
    description:
      'Đây là thanh theo dõi tài nguyên: GEMS dùng để triệu hồi nhân vật (tân thủ được cấp sẵn 4,800 Gems). Ô bên trái hiển thị mốc bảo hiểm PITY tại Trạm Triệu Hồi và tự chuyển sang STA (Thể lực) khi bạn vào Tháp Boss.',
    interactive: false,
  },
  {
    step: 1,
    route: '/gacha',
    selector: '[data-tutorial="banner-selector"]',
    kicker: 'BƯỚC 02 // CHỌN CỔNG TRIỆU HỒI',
    title: 'CỔNG TÂN THỦ & CỔNG TIÊU ĐIỂM',
    description:
      'Cổng Khởi Nguyên (Tân thủ) đang được chọn sẵn với ưu đãi giảm 20% chi phí (128 Gems/lượt) và chắc chắn ra 1 thẻ Huyền Thoại trong tối đa 30 lượt. Các cổng bên cạnh là Cổng Tiêu Điểm Rate-up 50/50 dùng chung Pity.',
    interactive: false,
  },
  {
    step: 2,
    route: '/gacha',
    selector: '[data-tutorial="roll-x10"]',
    kicker: 'BƯỚC 03 // TRIỆU HỒI NHÂN VẬT',
    title: 'THỰC HIỆN TRIỆU HỒI x10',
    description:
      'Mỗi lượt quay sẽ cộng dồn vào bộ đếm Pity ngay phía trên. Hãy bấm nút TRIỆU HỒI x10 để chiêu mộ đội hình đầu tiên của bạn!',
    replayDescription:
      'Nút TRIỆU HỒI x1 và x10 dùng để quay thẻ bài bằng Gems. Mỗi lượt quay sẽ tích lũy Pity (bảo hiểm Epic mỗi 10 lượt, Legendary theo mốc của từng cổng).',
    actionHint: 'Bấm trực tiếp nút TRIỆU HỒI x10 đang sáng để tiếp tục',
    interactive: true,
  },
  {
    step: 3,
    route: '/gacha',
    selector: '[data-tutorial="gacha-results"]',
    kicker: 'BƯỚC 04 // KẾT QUẢ TRIỆU HỒI',
    title: 'XEM CÁC THẺ BÀI VỪA NHẬN',
    description:
      'Toàn bộ thẻ bài vừa triệu hồi được hiển thị tại đây cùng độ hiếm, hệ nguyên tố và chỉ số ATK/DEF. Bạn cũng có thể xem lại nhật ký các lần quay qua nút [LỊCH SỬ].',
    interactive: false,
  },
  {
    step: 4,
    route: '/gacha',
    selector: '[data-tutorial="nav-inventory"]',
    kicker: 'BƯỚC 05 // ĐIỀU HƯỚNG',
    title: 'MỞ KHO THẺ BÀI',
    description:
      'Tất cả thẻ bài bạn chiêu mộ đều được lưu tự động trong Kho Thẻ Bài. Hãy bấm vào mục KHO THẺ BÀI trên thanh điều hướng.',
    replayDescription:
      'Bấm Tiếp theo để di chuyển sang khu vực Kho Thẻ Bài và xem cách quản lý nhân vật.',
    actionHint: 'Bấm vào mục KHO THẺ BÀI trên thanh điều hướng',
    interactive: true,
  },
  {
    step: 5,
    route: '/inventory',
    selector: '[data-tutorial="inventory-filters"]',
    kicker: 'BƯỚC 06 // QUẢN LÝ KHO THẺ',
    title: 'LỌC ĐỘ HIẾM & THEO DÕI CHỈ SỐ',
    description:
      'Tại đây bạn có thể lọc nhanh nhân vật theo độ hiếm (Legendary, Epic, Rare, Common), kiểm tra số bản sao trùng (xN) và đối chiếu chỉ số ATK/DEF trước khi xây dựng đội hình.',
    interactive: false,
  },
  {
    step: 6,
    route: '/inventory',
    selector: '[data-tutorial="nav-bosses"]',
    kicker: 'BƯỚC 07 // ĐIỀU HƯỚNG',
    title: 'TIẾN VÀO THÁP BOSS',
    description:
      'Đã có đội hình trong tay — hãy bấm vào mục THÁP BOSS trên thanh điều hướng để bắt đầu khiêu chiến và kiếm thêm Gems.',
    replayDescription:
      'Bấm Tiếp theo để di chuyển sang Tháp Boss và xem cách xếp đội hình chiến đấu.',
    actionHint: 'Bấm vào mục THÁP BOSS trên thanh điều hướng',
    interactive: true,
  },
  {
    step: 7,
    route: '/bosses',
    selector: '[data-tutorial="boss-floor-1"]',
    kicker: 'BƯỚC 08 // CHỌN MỤC TIÊU',
    title: 'CHỌN TẦNG 01 ĐỂ KHIÊU CHIẾN',
    description:
      'Tháp Boss gồm 10 tầng mở khóa tuần tự với phần thưởng Gems vượt đầu rất lớn. Hãy bấm chọn Tầng 01 ở cột bên trái để xem hồ sơ kẻ địch.',
    replayDescription:
      'Cột bên trái hiển thị 10 tầng Boss cùng trạng thái ĐÃ QUA / SẴN SÀNG / ĐÃ KHÓA. Bấm Tiếp theo để mở chi tiết Tầng 01.',
    actionHint: 'Bấm chọn Tầng 01 đang sáng ở danh sách bên trái',
    interactive: true,
  },
  {
    step: 8,
    route: '/bosses/1',
    selector: '[data-tutorial="squad-slot-0"]',
    kicker: 'BƯỚC 09 // XẾP ĐỘI HÌNH THỦ CÔNG',
    title: 'LẮP NHÂN VẬT VÀO Ô 01',
    description:
      'Đội hình xuất trận gồm tối đa 4 thẻ bài không trùng lặp. Hãy bấm vào Ô 01 để mở Kho Nhân Vật và tự tay chọn chủ lực đầu tiên.',
    replayDescription:
      'Bạn có thể bấm trực tiếp vào bất kỳ ô trống nào trong 4 ô đội hình để mở Kho Nhân Vật và tùy chọn thẻ khắc hệ hoặc phá khiên Boss.',
    actionHint: 'Bấm vào Ô 01 đang sáng để mở kho chọn thẻ',
    interactive: true,
  },
  {
    step: 9,
    route: '/bosses/1',
    selector: '[data-tutorial="picker-first-card"], .card-picker-modal .picker-card',
    kicker: 'BƯỚC 10 // CHỌN CHỦ LỰC',
    title: 'CHỌN THẺ ĐỘ HIẾM CAO NHẤT',
    description:
      'Kho nhân vật tự động sắp xếp thẻ mạnh và hiếm nhất lên đầu. Hãy bấm chọn thẻ bài đầu tiên này để đưa vào Ô 01.',
    actionHint: 'Bấm vào thẻ đầu tiên đang sáng để lắp vào đội hình',
    interactive: true,
    skipInReplay: true,
  },
  {
    step: 10,
    route: '/bosses/1',
    selector: '[data-tutorial="auto-squad-btn"]',
    kicker: 'BƯỚC 11 // TỐI ƯU NHANH',
    title: 'TỰ ĐỘNG XẾP ĐỘI HÌNH MẠNH NHẤT',
    description:
      'Thay vì chọn lẻ từng ô, bạn có thể bấm nút TỰ ĐỘNG XẾP để hệ thống tự tính khắc hệ, phá khiên và lấp đầy đội hình tối ưu nhất cho tầng hiện tại.',
    replayDescription:
      'Nút TỰ ĐỘNG XẾP sẽ tự động tính toán khắc hệ, cơ chế phá khiên và chọn ra tối đa 4 thẻ mạnh nhất hiện có trong kho của bạn.',
    actionHint: 'Bấm nút TỰ ĐỘNG XẾP để hoàn thiện đội hình',
    interactive: true,
  },
  {
    step: 11,
    route: '/bosses/1',
    selector: '[data-tutorial="battle-btn"]',
    kicker: 'BƯỚC 12 // XUẤT TRẬN',
    title: 'KHIÊU CHIẾN BOSS TẦNG 01',
    description:
      'Kiểm tra bảng Dự toán ATK/DEF phía bên trái rồi bấm KHIÊU CHIẾN để bắt đầu trận đánh đầu tiên! Sau khi vượt tầng, bạn còn mở khóa thêm chế độ Treo Viễn Chinh tự động farm Gems.',
    replayDescription:
      'Khi dự toán ATK và DEF đạt ngưỡng yêu cầu của Boss, bấm KHIÊU CHIẾN để xuất trận. Các tầng đã vượt qua có thể bật Treo Viễn Chinh để farm Gems tự động.',
    actionHint: 'Bấm nút KHIÊU CHIẾN để thực chiến với Boss Tầng 01',
    interactive: true,
  },
 {
    step: 12,
    route: '/inventory',
    selector: '[data-tutorial="card-upgrade-ready"], [data-tutorial="card-upgrade-btn"], .inventory-grid',
    kicker: 'BƯỚC 13 // NÂNG SAO NHÂN VẬT',
    title: 'GHÉP THẺ ĐỘT PHÁ CẤP SAO',
    description:
      'Khi sở hữu thẻ trùng lặp trong Kho Thẻ Bài, hãy bấm nút NÂNG CẤP để ghép thẻ từ 1★ lên tối đa 5★, gia tăng mạnh chỉ số ATK và DEF. Lưu ý: nâng cấp thất bại vẫn tiêu hao nguyên liệu nhưng không làm tụt cấp sao.',
    interactive: false,
  },
  {
    step: 13,
    route: '/achievements',
    selector: '.achievement-summary, .achievement-page',
    kicker: 'BƯỚC 14 // HỒ SƠ THÀNH TỰU',
    title: 'SƯU TẦM MỐC & MỞ HỘP TIẾP TẾ',
    description:
      'Vào mục THÀNH TỰU trên thanh điều hướng để theo dõi tiến độ sưu tầm và nâng sao nhân vật hiếm (Epic, Legendary, Secret). Hoàn thành các mốc để nhận và mở Hộp Quà (từ Hộp Đồng đến Hộp Thần Thoại) chứa lượng lớn Gems và thẻ nhân vật.',
    interactive: false,
  },
  {
    step: 14,
    route: null,
    selector: '[data-tutorial="tutorial-replay-btn"]',
    kicker: 'HOÀN TẤT // SẴN SÀNG TÁC CHIẾN',
    title: 'HOÀN THÀNH HƯỚNG DẪN TÂN THỦ',
    description:
      'Tuyệt vời! Bạn đã nắm trọn vòng lặp Triệu Hồi → Kho Thẻ & Nâng Sao → Tháp Boss & Viễn Chinh → Thành Tựu. Bất cứ lúc nào cần xem lại hướng dẫn, chỉ cần bấm nút [?] trên thanh điều hướng này.',
    interactive: false,
    isFinal: true,
  },
];