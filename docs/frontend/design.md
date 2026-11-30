# Hướng Dẫn Thiết Kế UI/UX (Design System Guidelines)
## Dự Án Board Games Scoring

Tài liệu này định nghĩa ngôn ngữ thiết kế **Gaming / Sci-Fi Modern** và hệ thống **Light/Dark Mode** mới của dự án. Hướng dẫn này giúp các nhà phát triển duy trì tính đồng bộ tuyệt đối khi xây dựng và cập nhật giao diện (UI) của ứng dụng quản trị (Admin Dashboard).

---

## 1. Triết Lý Thiết Kế (Design Philosophy)

*   **Minimalist & Premium:** Tập trung hiển thị dữ liệu rõ ràng, loại bỏ các chi tiết thừa, cấu trúc bố cục thoáng đãng và có chiều sâu.
*   **Gaming & Sci-Fi Vibe:** Sử dụng viền phát sáng nhẹ, các hiệu ứng kính mờ (Glassmorphism) và màu cam cháy thương hiệu làm điểm nhấn chuyển động (Neon Glow).
*   **Adaptability (Đa chế độ):** Giao diện thích ứng linh hoạt theo thời gian thực giữa hai chế độ Sáng (Light Mode) và Tối (Dark Mode), tự động lưu tùy chọn của người dùng vào `localStorage`.

---

## 2. Bảng Màu & Các Biến CSS (Color System)

Tất cả màu nền, màu chữ và màu viền cốt lõi được cấu hình động thông qua CSS Variables để thích nghi theo Theme:

### A. Cấu Hình Theme
Các biến CSS được định nghĩa trong [globals.css](file:///Users/luannguyen/BoardGameScoring/frontend/src/app/globals.css):

| Biến CSS | Chế độ Sáng (`:root`) | Chế độ Tối (`.dark`) | Mô tả ứng dụng |
| :--- | :--- | :--- | :--- |
| `--background` | `#F8FAFC` (Slate-50) | `#0B0F19` (Slate-950) | Nền chính của toàn bộ trang |
| `--surface` | `#FFFFFF` (Trắng) | `#161B26` (Slate-900) | Nền của Card, Modal, Sidebar, Table |
| `--text-primary` | `#0F172A` (Slate-900) | `#F8FAFC` (Slate-50) | Tiêu đề chính, văn bản quan trọng |
| `--text-secondary`| `#64748B` (Slate-500) | `#94A3B8` (Slate-400) | Văn bản phụ, nhãn trục, chú thích |
| `--border-color` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.05)`| Viền của ô nhập liệu, phân cách bảng |
| `--glass-bg` | `rgba(255, 255, 255, 0.4)`| `rgba(22, 27, 38, 0.3)` | Nền bán trong suốt của Glassmorphic Card |
| `--shadow-glass` | `0 8px 32px 0 rgba(0, 0, 0, 0.05)`| `0 8px 32px 0 rgba(0, 0, 0, 0.37)`| Đổ bóng cho hiệu ứng kính mờ |

### B. Màu Điểm Nhấn Thương Hiệu (Tailwind extended)
Được cấu hình trong [tailwind.config.ts](file:///Users/luannguyen/BoardGameScoring/frontend/tailwind.config.ts):

*   **Primary (Màu chính):** `#FF5E00` (Cam BGG) - Đại diện cho thương hiệu BoardGameGeek, dùng cho các nút bấm chính, active states, và nét vẽ biểu đồ quan trọng.
*   **Secondary (Màu phụ):** `#3F8CFF` (Xanh Neon) - Dùng làm điểm nhấn Sci-Fi phụ trợ.
*   **Success (Thành công):** `#10B981` (Emerald-500).
*   **Error (Thất bại/Cảnh báo):** `#EF4444` (Red-500).
*   **Accent (Viền sáng):** `#FF5E00` (Cam viền sáng).

---

## 3. Các Lớp Tiện Ích & Cấu Trúc UI (Common UI Utility Classes)

### A. Bo Góc (Border Radius)
*   `rounded-xl` (`12px` hoặc `0.75rem`): Sử dụng cho các Card thông thường, Modal, và Form Input. Đây là góc bo tiêu chuẩn để tạo cảm giác hiện đại nhưng gọn gàng.
*   `rounded-lg` (`8px` hoặc `0.5rem`): Sử dụng cho các Button hành động, thanh phân trang, ô lọc nhỏ hơn.
*   `rounded-2xl` / `rounded-3xl`: Hạn chế sử dụng, chỉ dùng cho các thẻ Hero giới thiệu đặc biệt ngoài trang chủ.

### B. Bóng Đổ (Box Shadows)
*   `shadow-sm` (Mặc định): Sử dụng cho các hộp lọc dữ liệu, bảng quản trị thông thường để giữ giao diện phẳng nhẹ, sạch sẽ và tránh làm giao diện bị tối/nặng nề (đã được đồng bộ hóa trên trang Audit Logs).
*   `shadow-neon`: `0 0 15px rgba(255, 94, 0, 0.35)` - Dùng cho các thành phần cần sự chú ý lớn như nút bấm chính (Primary Button), Sidebar item active.
*   `shadow-neon-strong`: `0 0 25px rgba(255, 94, 0, 0.6)` - Kích hoạt khi hover vào các nút bấm có bóng đổ neon.
*   `shadow-glass`: Sử dụng `var(--shadow-glass)` tích hợp trong Glassmorphic component.

### C. Hiệu Ứng Kính Mờ (Glassmorphism)
Sử dụng class `.glass-card` đã được cấu hình toàn cục:
```css
.glass-card {
  backdrop-filter: blur(12px);
  background: var(--glass-bg);
  border: 1px solid var(--border-color);
  box-shadow: var(--shadow-glass);
}
```
*Ứng dụng:* Form Đăng nhập lơ lửng, Tooltip biểu đồ Recharts, Thẻ tính năng trang chủ.

---

## 4. Nguyên Tắc Đồng Bộ Khi Viết Mã UI (Implementation Guidelines)

1.  **Sử Dụng Lớp Màu Tailwind Động:**
    Tuyệt đối không viết cứng mã màu nền hoặc màu chữ dạng hex/RGB trong className (ví dụ: tránh dùng `bg-[#0B0F19]` hay `text-white` cho nội dung thường). Thay vào đó, hãy sử dụng:
    *   `bg-background` / `bg-surface`
    *   `text-text-primary` / `text-text-secondary`
    *   `border-border`
2.  **Khắc Phục Lỗi Hydration Mismatch:**
    Đối với các thành phần phụ thuộc vào trạng thái theme client-side (như icon hiển thị Sun/Moon của `ThemeToggle`), phải sử dụng kiểm tra trạng thái `mounted` trước khi render HTML động:
    ```tsx
    const [mounted, setMounted] = React.useState(false);
    React.useEffect(() => setMounted(true), []);
    if (!mounted) return <div className="placeholder" />; // Hoặc render icon tĩnh mờ
    ```
3.  **Tương Thích Biểu Đồ (Recharts):**
    Sử dụng hook `useTheme` từ `next-themes` để lấy theme hoạt động và gán màu sắc trực tiếp cho các nhãn tọa độ (`XAxis`, `YAxis`):
    ```tsx
    const { resolvedTheme } = useTheme();
    const isDark = resolvedTheme === "dark";
    const tickColor = isDark ? "#94A3B8" : "#64748B";
    ```
4.  **Cấu Trúc HTML chuẩn SEO & A11y:**
    *   **Thẻ H1:** Mỗi trang con chỉ được chứa tối đa duy nhất một thẻ `<h1>` đóng vai trò là tiêu đề trang chính. Logo ở Sidebar chỉ được dùng thẻ `<span>`.
    *   **Semantic Elements:** Luôn dùng `<aside>` cho thanh bên, `<main>` cho khu vực chính, `<header>` cho thanh đầu trang di động, và `<nav>` cho danh sách liên kết điều hướng.
