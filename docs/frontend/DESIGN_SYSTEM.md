# Design System - Admin Dashboard

Tài liệu này định nghĩa ngôn ngữ thiết kế cho trang Admin, đảm bảo tính nhất quán với Client FE (`https://board-game-scoring.vercel.app/`) nhưng được tối ưu hóa cho các tác vụ quản trị chuyên sâu.

## 1. Triết lý Thiết kế (Design Philosophy)
- **Minimalist & Premium:** Loại bỏ các chi tiết thừa, tập trung vào dữ liệu và chức năng.
- **Board Game Vibe:** Kế thừa tông màu ấm áp, thân thiện của các quán board game cafe.
- **Modern & Clean:** Sử dụng khoảng trắng và phân cấp thị giác rõ ràng.

## 2. Bảng màu (Color Palette)

### Màu nền & Bề mặt (Background & Surfaces)
- **Main Background:** `#F7EFDE` (Beige ấm) - Tạo cảm giác như giấy hoặc gỗ.
- **Surface (Card/Modal):** `#FFFAF7` (Trắng sữa) - Giúp nội dung nổi bật nhưng vẫn hài hòa.
- **Sidebar Background:** `#9A6A42` (Nâu đất) - Tạo điểm nhấn mạnh mẽ, phân tách khu vực điều hướng.

### Màu văn bản (Typography Colors)
- **Primary Text:** `#5D4128` (Nâu chocolate đậm) - Dễ đọc, sang trọng.
- **Secondary Text:** `#8B735B` (Nâu nhạt) - Dùng cho caption, thông tin phụ.

### Màu hành động (Action Colors)
- **Brand/Primary:** `#9A6A42` (Nâu đất) - Dùng cho Button chính, Active state.
- **Success:** `#4A6741` (Xanh rêu) - Dùng cho thông báo thành công.
- **Error:** `#A64B4B` (Đỏ gạch) - Dùng cho cảnh báo/lỗi.

## 3. Typography
- **Font-family:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`.
- **Headings:** Bold, Uppercase (cho các tiêu đề danh mục trong Sidebar).
- **Body:** Regular (14px - 16px) cho dữ liệu bảng và form.

## 4. Các thành phần UI (UI Components Style)

### Cards (Thẻ nội dung)
- **Border Radius:** `22px` (Đặc điểm nhận diện chính từ client).
- **Shadow:** `0 4px 6px -1px rgb(0 0 0 / 0.05)` (Đổ bóng cực nhẹ).
- **Border:** Không dùng border hoặc dùng border rất nhạt `#E5D3B3`.

### Buttons (Nút)
- **Shape:** Full rounded (Pill shape) hoặc `12px` radius.
- **Style:** Nền nâu chữ trắng cho Primary; Viền nâu chữ nâu cho Secondary.

### Tables (Bảng quản trị)
- **Style:** Header bảng dùng font Bold, Uppercase. 
- **Row:** Các hàng có khoảng cách thoáng, hover effect đổi màu nhẹ sang màu be nhạt hơn.

## 5. Bố cục (Layout)
- **Desktop:** Sidebar cố định bên trái (Rộng 260px), Header cố định trên cùng, Content area cuộn độc lập.
- **Mobile:** Sidebar thu gọn thành Hamburger menu hoặc Bottom Navigation (tương tự Client) để tối ưu không gian.

## 6. Hiệu ứng (Animations)
- **Transitions:** `duration-200 ease-in-out` cho tất cả các tương tác hover/active.
- **Sidebar:** Hiệu ứng trượt (slide) mượt mà khi đóng/mở trên mobile.
- **Loading:** Spinner tối giản với màu nâu đất.
