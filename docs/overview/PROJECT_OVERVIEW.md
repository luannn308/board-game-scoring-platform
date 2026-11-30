# Tổng Quan Dự Án Board Game Scoring (Project Overview)

> **Dự án**: Board Game Scoring Platform  
> **Định vị sản phẩm**: Nền tảng ghi điểm, quản lý trận đấu và mạng xã hội dành cho mọi hội nhóm/câu lạc bộ board game (Multi-tenant Board Game SaaS Platform).  
> **Ngôn ngữ chuẩn mực**: Tiếng Việt (Tuân thủ Google TCREI Framework)

---

## 1. Tầm Nhìn & Mục Tiêu Sản Phẩm (Product Vision & Goals)

### 1.1. Bối cảnh & Mô hình Kiến Trúc 3 Phân Hệ (Three-Pillar Architecture)
Hệ thống sử dụng một **Backend API duy nhất (`BoardGameScoring/backend`)** kết nối MongoDB Atlas & Cloudflare R2, phục vụ 3 phân hệ với vai trò tách biệt rõ ràng:

```mermaid
flowchart TD
    subgraph BackendAPI["BACKEND API DUY NHẤT (BoardGameScoring/backend)"]
        BE["Express.js Multi-Tenant API<br>(MongoDB Atlas + Cloudflare R2)"]
    end

    subgraph ClientHomefun["1. APP CHÍNH HOMEFUN (board-game-scoring)"]
        HF["Ứng Dụng Duy Nhất Cho Mọi Chủ Nhóm & Người Chơi:<br>• Đăng nhập / Đăng ký tài khoản.<br>• Màn hình Onboarding: Nhập mã nhóm để tham gia (Chờ duyệt) HOẶC Tạo nhóm mới.<br>• Tủ game riêng của nhóm (Thêm từ thư viện mẫu hoặc Tạo game nhanh với điểm tổng).<br>• Quản lý nhóm & thành viên: Mã mời, Duyệt thành viên, Phân quyền & Xóa thành viên.<br>• Ghi điểm, tạo trận đấu, xem lịch sử, thành tựu & chỉnh sửa hồ sơ cá nhân."]
    end

    subgraph PublicGameHub["2. WEB TRA CỨU GAME SEO (/games, /games/[slug])"]
        SEO["Thư Viện Game Công Khai (BoardGameScoring/frontend):<br>• Mở công khai, không cần đăng nhập.<br>• Lấy dữ liệu từ Thư viện Game mẫu (Global Catalog) chuẩn SEO.<br>• Tối ưu SEO Googlebot & gắn Google AdSense kiếm doanh thu."]
    end

    subgraph SystemAdmin["3. TRANG SYSTEM ADMIN (/dashboard)"]
        ADM["Trang Quản Trị Hệ Thống (BoardGameScoring/frontend):<br>• Dành riêng cho Quản trị viên hệ thống (Admin).<br>• Quản lý Kho Game mẫu toàn hệ thống (Global Catalog), Thể loại, Users, Audit Logs.<br>• Duyệt & biên tập game do các nhóm tự tạo từ Homefun trước khi đưa lên Thư viện chung."]
    end

    ClientHomefun -->|Gửi kèm X-Group-Id| BE
    PublicGameHub -->|Public API| BE
    SystemAdmin -->|Admin Access| BE
```

* **Phân hệ 1 — App Chính Homefun (`board-game-scoring`)**:
  - Là ứng dụng web/PWA duy nhất dành cho **toàn bộ Chủ nhóm và Người chơi**:
    1. **Đăng nhập & Onboarding**: Đăng nhập/Đăng ký $\rightarrow$ Chọn **Nhập mã nhóm** để xin gia nhập (chờ duyệt) HOẶC bấm **Tạo nhóm mới** để trở thành Chủ nhóm (`OWNER`).
    2. **Tủ Game Nhóm**: Nhóm mới tạo có tủ game trống. Chủ nhóm có 2 lựa chọn: (a) *"Thêm từ thư viện mẫu"* (chọn game chuẩn đã có sẵn trên hệ thống); (b) *"Tạo game mới"* với form đơn giản (tên, ảnh, số người, thời gian chơi — mặc định kiểu tính điểm tổng `TOTAL_SCORE_ONLY`, không cần chọn phe phái/cột phức tạp). Game tạo xong xuất hiện ngay trong Tủ game của nhóm để ghi điểm tức thì.
    3. **Quản lý Nhóm & Thành viên**: Lấy mã mời (`invite_code`), Duyệt thành viên chờ (`PENDING` $\rightarrow$ `ACTIVE`), Phân quyền chi tiết cho thành viên (Xem/Tạo/Sửa/Xóa — mặc định chỉ có quyền Xem), Thêm bạn chơi ảo (`Virtual Player`) và Xóa thành viên (`status = 'REMOVED'`).
    4. **Ghi điểm & Cá nhân hóa**: Tổ chức ván đấu, tính điểm, xem lịch sử trận, BXH thành tích và tự cập nhật Tên/Avatar cá nhân.
* **Phân hệ 2 — Trang Tra cứu Game Công khai chuẩn SEO (`/games`, `/games/[slug]` trên `BoardGameScoring/frontend`)**:
  - Mở công khai **không cần đăng nhập**. Hiển thị các Board Game chính thức trong Thư viện mẫu đã duyệt.
  - Tối ưu hóa SEO Googlebot, cung cấp thông tin luật chơi và chèn quảng cáo **Google AdSense** tạo doanh thu.
* **Phân hệ 3 — Trang Quản trị System Admin (`/dashboard` trên `BoardGameScoring/frontend`)**:
  - Dành riêng cho Quản trị viên hệ thống (Admin):
    1. Quản lý Kho Game mẫu chuẩn (`Global Catalog`), Thể loại (`Categories`), Nhật ký (`Audit Logs`).
    2. **Duyệt & Hoàn thiện Game đề xuất từ các nhóm**: Xem danh sách các game do các nhóm tự tạo từ Homefun, chỉnh sửa lại thông tin chỉn chu (chuẩn hóa tên, ảnh nét, viết luật chơi chuẩn SEO, bổ sung thể loại/cột điểm nếu cần) và bấm *"Duyệt vào Thư viện chung"* để đưa lên trang SEO `/games` và chia sẻ cho các nhóm khác.

### 1.2. Mục tiêu Kinh doanh & Kiếm tiền (Monetization Strategy)
* **Gắn Google AdSense**: Xây dựng kho dữ liệu game công khai (**Public Game Hub**: luật chơi, công thức tính điểm chuẩn, mẹo chơi) để kéo lượng lớn lượt tìm kiếm tự nhiên (Organic Traffic) từ Google Search. Lưu lượng này giúp website được Google AdSense duyệt nhanh chóng và tạo nguồn doanh thu quảng cáo (Ad Revenue) thụ động bền vững.
* **Trải nghiệm Non-Intrusive**: Trong không gian ghi điểm nội bộ của nhóm, banner quảng cáo được đặt khéo léo (dưới chân bảng xếp hạng, footer sau khi lưu ván đấu) để không cản trở thao tác của người chơi.

---

## 2. Các Trụ Cột Tính Năng Cốt Lõi (Core Feature Pillars)

```mermaid
flowchart TD
    Platform["Board Game Scoring Platform"]
    
    subgraph MultiTenant["1. Không Gian Đa Nhóm (Multi-Tenant)"]
        G1["Tạo & Quản lý CLB / Nhóm"]
        G2["Mã mời tham gia nhanh (Invite Code)"]
        G3["Group Switcher (Chuyển nhóm linh hoạt)"]
        G4["Hỗ trợ Người chơi ảo (Virtual Player)"]
    end

    subgraph ScoringCore["2. Bộ Máy Tính Điểm Động (Scoring Engine)"]
        S1["Column-based (Nhiều cột điểm)"]
        S2["Winner-only (Phe phái / Ma sói / Avalon)"]
        S3["Total-score-only (Điểm tổng đơn giản)"]
        S4["Factions / Vai trò / Màu sắc linh hoạt"]
    end

    subgraph StorageCloud["3. Lưu Trữ & Kỷ Niệm (Media Cloud)"]
        R1["Lưu ảnh trận đấu lên Cloudflare R2"]
        R2["Bình luận & Thảo luận trận đấu"]
        R3["Gửi email kết quả tự động"]
    end

    subgraph Analytics["4. Thống Kê & Bảng Xếp Hạng (Stats & Leaderboard)"]
        A1["Win Rate & Bayesian Win Score"]
        A2["Vua về bét (Last Place Rate)"]
        A3["Kỷ lục điểm số theo từng game"]
        A4["Bảng phong độ tháng"]
    end

    Platform --> MultiTenant
    Platform --> ScoringCore
    Platform --> StorageCloud
    Platform --> Analytics
```

---

## 3. Đối Tượng Sử Dụng (Target Audience & Personas)

1. **Chủ nhóm / Trưởng câu lạc bộ (Group Owner / Admin — thao tác hoàn toàn trên app Homefun `board-game-scoring`)**:
   - Đăng ký/đăng nhập, tạo nhóm chơi mới hoặc quản lý nhóm hiện tại.
   - Quản lý Tủ game của nhóm: Thêm từ kho mẫu hoặc tạo game nhanh (mặc định điểm tổng).
   - Duyệt thành viên xin gia nhập bằng mã mời (`PENDING` $\rightarrow$ `ACTIVE`), phân quyền (Xem/Tạo/Sửa/Xóa) và xóa thành viên (`REMOVED`).
2. **Người chơi trong nhóm (Group Member — thao tác trên app Homefun `board-game-scoring`)**:
   - Đăng ký/đăng nhập, nhập mã nhóm xin gia nhập và chờ Chủ nhóm duyệt.
   - Mặc định khi mới vào nhóm chỉ có quyền **Xem**; khi được cấp quyền thì có thể tạo trận, nhập điểm và tải ảnh kỷ niệm. Tự đổi tên hiển thị và avatar cá nhân.
3. **Người chơi vãng lai / Người chơi ảo (Virtual Player)**:
   - Bạn bè mới đến chơi 1-2 ván chưa có tài khoản. Chủ nhóm tạo "Profile ảo" ngay trên Homefun để ghi điểm. Sau này có thể liên kết (link) vào tài khoản thật.
4. **Khách vãng lai từ Google (Public Visitor — truy cập `/games` & `/games/[slug]`)**:
   - Tìm kiếm thông tin, luật chơi và cách tính điểm board game trên Google mà **không cần đăng nhập**, tạo nguồn traffic tự nhiên phục vụ Google AdSense.
5. **Quản trị viên hệ thống (System Admin — thao tác trên `/dashboard` của `BoardGameScoring`)**:
   - Quản lý toàn bộ Kho Game mẫu toàn hệ thống (Global Catalog), Thể loại, Users, Audit Logs.
   - Duyệt và hoàn thiện nội dung các game do các nhóm tự tạo từ Homefun trước khi đưa vào Thư viện chung và trang SEO.

---

## 4. Cấu Trúc Mã Nguồn (Repository Layout)

Hệ thống được tổ chức theo mô hình Monorepo rõ ràng:

```text
BoardGameScoring/
├── backend/                  # RESTful API Server (Node.js + Express + TypeScript)
│   ├── src/
│   │   ├── config/           # Cấu hình DB MongoDB, môi trường
│   │   ├── controllers/      # Tiếp nhận HTTP request & format response
│   │   ├── services/         # Toàn bộ Business Logic & Database operations
│   │   ├── models/           # Mongoose Data Schemas & Indexes
│   │   ├── middlewares/      # Auth JWT, Role, Rate Limiter, Group Context
│   │   ├── jobs/             # Định nghĩa background job handlers
│   │   ├── routes/           # Khai báo endpoints API v1
│   │   └── utils/            # CacheService, Pagination, Audit Logger, String
│   └── tests/                # Unit & Integration test suites
│
├── frontend/                 # Web Application (Next.js 14 App Router + TypeScript)
│   ├── src/
│   │   ├── app/              # Next.js App Router (Dashboard, Matches, Games, Players)
│   │   ├── components/       # UI Components tái sử dụng (AppHeader, EmptyState, Icon)
│   │   ├── hooks/            # Custom React hooks
│   │   ├── providers/        # ThemeProvider, QueryClientProvider, GroupProvider
│   │   ├── services/         # API Client (Axios) giao tiếp với Backend
│   │   └── types/            # TypeScript interfaces dùng chung cho Frontend
│
└── docs/                     # Toàn bộ tài liệu chuẩn hóa của dự án
    ├── overview/             # Tổng quan sản phẩm và nguyên tắc vận hành
    ├── architecture/         # Data Structure, Business Flows, Tech Stack, Multi-tenant
    ├── features/             # Chi tiết thể thức tính điểm, upload ảnh
    ├── api/                  # Đặc tả API và hướng dẫn tích hợp
    ├── frontend/             # Design System & coding guidelines
    └── roadmap/              # Lộ trình triển khai các Phase
```

---

## 5. Quy Chuẩn Vận Hành Kỹ Thuật (Engineering Standards)

* **Phân tách Controller và Service**: Controller chỉ đọc request, validate param và trả JSON. Toàn bộ tính toán, nghiệp vụ và truy vấn MongoDB nằm 100% trong Service.
* **Tối ưu hóa Database (Không N+1 Query)**: Mọi API lấy danh sách nhiều ván đấu/người chơi bắt buộc gom truy vấn bằng toán tử `$in` và nhóm dữ liệu bằng `Map` trong RAM O(N).
* **An Toàn Bộ Nhớ (Memory Safe)**: Cache in-memory phải luôn có TTL (mặc định 10 phút) và giới hạn trần `maxKeys: 5000` với cơ chế LRU tự động dọn rác chống tràn RAM (OOM).
* **Phân Tách Pull Request Nhỏ Gọn**: Mỗi PR chỉ giải quyết 1 hành vi nghiệp vụ rõ ràng, tuân thủ nguyên tắc Minimal Diff và Strict Scope.
