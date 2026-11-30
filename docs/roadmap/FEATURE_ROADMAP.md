# Lộ Trình Phát Triển Tính Năng (Feature Roadmap & Phase Guide)

> **Dự án**: Board Game Scoring Platform  
> **Định hướng chiến lược**: Chuyển đổi thành Nền tảng SaaS Đa Nhóm (Multi-tenant Platform) & Kiếm tiền bằng Google AdSense.  
> **Quy chuẩn thực thi**: Mỗi Phase được khuyến nghị triển khai ở một **Conversation riêng biệt** để đảm bảo Context Window sạch, tốc độ cao và bám sát phạm vi.

---

## 🗺️ Tổng Quan Lộ Trình 5 Phase

```mermaid
flowchart LR
    P0["Phase 0: Tối ưu & Chống quá tải<br>(ĐÃ HOÀN TẤT 100% ✅)"] --> P1["Phase 1: Lõi dữ liệu Multi-tenant<br>(Kế tiếp)"]
    P1 --> P2["Phase 2: Quản lý nhóm & UI Switcher"]
    P2 --> P3["Phase 3: Bảng xếp hạng & Stats nhóm"]
    P3 --> P4["Phase 4: Public Game Hub & SEO"]
    P4 --> P5["Phase 5: Gắn Google Ads & Ra mắt"]
```

---

## Chi Tiết Từng Phase & Hướng Dẫn Prompt Cho Conversation Mới

### 🏁 PHASE 0: RÀ SOÁT HỆ THỐNG, CLEAN CODE & CHỐNG QUÁ TẢI (ĐÃ HOÀN THÀNH 100% ✅)
* **Kết quả đã nghiệm thu**:
  - [x] Dọn dẹp hơn 5.400 dòng mã chết & file backup json tạm thời (PR #49).
  - [x] Khắc phục triệt để N+1 query: Giảm 95.1% số queries vào database, tăng tốc độ trang History gấp 3.15 lần (PR #50).
  - [x] Cấu hình Cache an toàn chống tràn RAM (`stdTTL: 600`, `maxKeys: 5000` LRU) và worker adaptive idle backoff 10s (PR #51).
  - [x] Tích hợp `express-rate-limit` chống DDoS Layer 7 và giới hạn payload 2MB (PR #52).

---

### 🚀 PHASE 1: LÕI DỮ LIỆU MULTI-TENANT & MIGRATION AN TOÀN (BƯỚC KẾ TIẾP)
* **Mục tiêu**: Thiết lập nền móng dữ liệu đa nhóm, cô lập dữ liệu theo `group_id` và di chuyển an toàn toàn bộ 105 matches hiện tại vào Nhóm Mặc Định.
* **Các đầu việc cụ thể (4 PRs nhỏ)**:
  - **PR 1.1**: Tạo Schema `Group`, `GroupMember`, `GroupBoardGame`. Thêm `group_id` vào `Match` & `MatchPlayer`.
  - **PR 1.2**: Script migration gom 105 matches và users cũ vào Nhóm Mặc Định (Zero Data Loss).
  - **PR 1.3**: Middleware `requireGroupContext` nhận diện Header `X-Group-Id` và Service quản lý nhóm.
  - **PR 1.4**: Cập nhật `match.service.ts` để lọc dữ liệu nghiêm ngặt theo `group_id`.
* **Prompt mở Conversation mới cho Phase 1**:
  > *"Tôi muốn tiếp tục dự án BoardGameScoring - Bắt đầu **Phase 1: Multi-tenant Data Core**. Hãy đọc tài liệu tại `docs/architecture/MULTI_TENANT_SPEC.md` và bắt đầu triển khai **PR 1.1: Tạo các Schema mới**."*

---

### 🎨 PHASE 2: QUẢN LÝ NHÓM & TRẢI NGHIỆM NGƯỜI DÙNG TRÊN FRONTEND
* **Mục tiêu**: Xây dựng giao diện chuyển đổi nhóm, tạo nhóm mới và quản lý thành viên trên giao diện Next.js.
* **Các đầu việc cụ thể**:
  - `GroupProvider` trong React context quản lý active group.
  - Component `GroupSwitcherDropdown` tích hợp trên thanh Header (`AppHeader`).
  - Màn hình Quản lý nhóm (`/groups/manage`): Tạo nhóm, xem mã mời, chia sẻ link mời / mã QR.
  - Màn hình Tủ game của nhóm: Chọn game từ kho chuẩn hoặc tự tạo game riêng.
  - Quản lý "Người chơi ảo" và nút "Liên kết tài khoản".
* **Prompt mở Conversation mới cho Phase 2**:
  > *"Tôi muốn tiếp tục dự án BoardGameScoring - Bắt đầu **Phase 2: Group Management & UI Switcher**. Hãy đọc `docs/architecture/BUSINESS_FLOWS.md` và `docs/architecture/MULTI_TENANT_SPEC.md` để triển khai GroupProvider và GroupSwitcher trên Header."*

---

### 📈 PHASE 3: BẢNG XẾP HẠNG & THỐNG KÊ ĐỘC LẬP THEO NHÓM (HOÀN THÀNH ✅)
* **Mục tiêu**: Thống kê thành tích, win rate và bảng xếp hạng phong độ tách biệt 100% cho từng nhóm.
* **Các đầu việc cụ thể đã hoàn thành**:
  - **PR 3.1 (Merged)**: Cô lập Leaderboard theo Nhóm, hỗ trợ Virtual Players với GroupMember lookup kép.
  - **PR 3.2 (Merged)**: Cô lập Chi tiết Game (`/dashboard/games/[id]`) & Chi tiết Người chơi (`/dashboard/players/[id]`), xây dựng kiến trúc Materialized Stats $O(1)$ lưu trực tiếp vào `GroupMember.stats` và `GroupBoardGame.stats`, event-driven update khi ghi match, backup DB an toàn.

---

### 🌐 PHASE 4: XÂY DỰNG PUBLIC GAME HUB & TỐI ƯU HÓA SEO (HOÀN THÀNH ✅)
* **Mục tiêu**: Tạo kho nội dung tra cứu luật chơi và bảng điểm công khai để kéo traffic tự nhiên (Organic Traffic) từ Google Search.
* **Các đầu việc cụ thể đã hoàn thành**:
  - **PR 4.1 (Merged #67)**: Bổ sung `slug` & `is_public` vào `BoardGame`, script `backfill:game-slugs`, Public API `/api/v1/public/games`, `/games/:slug`, `/games/sitemap`, `/categories` (cô lập hoàn toàn dữ liệu nội bộ).
  - **PR 4.2 (Merged)**: Xây dựng SSR Public Game Hub (`/games`, `/games/[slug]`), bộ lọc danh mục/kiểu tính điểm, `generateMetadata` (OpenGraph/Twitter/Canonical), JSON-LD Schema `Game`, `sitemap.xml` và `robots.txt`.

---

### 💰 PHASE 5: TÍCH HỢP GOOGLE ADSENSE & KIỂM THỬ BẢO MẬT
* **Mục tiêu**: Đăng ký Google AdSense, gắn banner quảng cáo thông minh và kiểm thử an ninh cô lập dữ liệu.
* **Các đầu việc cụ thể**:
  - Đăng ký tên miền riêng và xác thực tài khoản Google AdSense.
  - Component `AdBanner` bọc script Google AdSense (hỗ trợ tự động ẩn/tắt khi cần).
  - Vị trí đặt quảng cáo: Banner trang tra cứu game công khai, footer sau khi lưu ván đấu.
  - Security Penetration Test: Đảm bảo User nhóm A không thể đọc/ghi dữ liệu của nhóm B.
* **Prompt mở Conversation mới cho Phase 5**:
  > *"Tôi muốn tiếp tục dự án BoardGameScoring - Bắt đầu **Phase 5: Google AdSense Integration & Security Audit**. Hãy hỗ trợ gắn script Google Ads và kiểm thử bảo mật cô lập dữ liệu giữa các nhóm."*
