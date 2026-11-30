# Hướng dẫn Refactor & Cấu trúc Component

Tài liệu này quy định các tiêu chuẩn về việc tổ chức mã nguồn và tách nhỏ component cho dự án Board Game Score (Frontend).

## 1. Nguyên tắc chung
- **Tái sử dụng (Reusability)**: Bất kỳ thành phần giao diện nào xuất hiện ở 2 nơi trở lên nên được tách thành component dùng chung.
- **Trách nhiệm duy nhất (Single Responsibility)**: Một component chỉ nên làm một việc. Nếu một component vượt quá 200 dòng code, hãy xem xét tách nhỏ.
- **Phân tách Logic và Giao diện**: Hạn chế viết quá nhiều logic xử lý dữ liệu phức tạp ngay trong file JSX. Hãy đưa logic vào các `services`, `hooks` hoặc `utils`.

## 2. Cấu trúc thư mục Component
Thư mục `src/components` được chia thành các cấp độ:

- **`components/ui/`**: Các component nguyên tử (Atom), không chứa logic nghiệp vụ.
  - Ví dụ: `Button`, `Input`, `Modal`, `ConfirmDialog`, `StatCard`.
- **`components/layout/`**: Các component định hình khung của ứng dụng.
  - Ví dụ: `Sidebar`, `Navbar`, `Footer`.
- **`components/[feature]/`**: Các component gắn liền với một tính năng cụ thể (Feature-based).
  - Ví dụ: `components/players/PlayerCard.tsx`, `components/games/GameList.tsx`.

## 3. Quy tắc tách nhỏ file
Khi một trang (Page) trở nên quá lớn, hãy thực hiện theo các bước sau:

### Bước 1: Tách Shared UI
Xác định các phần giao diện có thể dùng chung cho các trang khác (ví dụ: Search Bar, View Switcher) và đưa vào `components/ui/`.

### Bước 2: Tách Feature Components
Tách các khối giao diện lớn của trang đó thành các file riêng trong thư mục của feature đó.
- `PageHeader.tsx`: Tiêu đề và các nút hành động đầu trang.
- `FilterSection.tsx`: Các bộ lọc và tìm kiếm.
- `DataList.tsx`: Logic render danh sách và xử lý trạng thái loading/empty.
- `DataItemCard.tsx`: Hiển thị chi tiết một item trong danh sách.

### Bước 3: Tách Logic (Hooks)
Nếu trang có quá nhiều state và hàm xử lý, hãy tách chúng thành một Custom Hook.
- Ví dụ: `usePlayers.ts` để quản lý việc fetch, filter và delete người chơi.

## 4. Quy tắc đặt tên
- **Component**: Sử dụng PascalCase (ví dụ: `PlayerCard.tsx`).
- **Props Interface**: `[ComponentName]Props` (ví dụ: `interface PlayerCardProps`).
- **Events**: Sử dụng tiền tố `on` cho các function truyền qua props (ví dụ: `onDelete`, `onEdit`).

## 5. Tiêu chuẩn TCREI
Mọi component mới được tạo ra cần đảm bảo:
- **T (Target)**: Mục tiêu rõ ràng.
- **C (Context)**: Phù hợp với ngữ cảnh sử dụng.
- **R (Role)**: Vai trò của các thành phần bên trong được xác định rõ.
- **E (Evidence/Example)**: Có ví dụ hoặc dữ liệu mẫu để test.
- **I (Iteration)**: Khả năng mở rộng và cải tiến dễ dàng.
