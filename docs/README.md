# Bộ Tài Liệu Kỹ Thuật & Vận Hành (Board Game Scoring Documentation)

Chào mừng bạn đến với trung tâm tài liệu chính thức của dự án **Board Game Scoring Platform**. Toàn bộ tài liệu được chuẩn hóa theo chuẩn **Google TCREI Framework**, phản ánh chính xác kiến trúc kỹ thuật thực tế và định hướng mở rộng thành nền tảng **Multi-tenant SaaS**.

---

## 📚 Mục Lục Tài Liệu Cốt Lõi

### 1. Tổng Quan & Định Hướng Sản Phẩm
- 📖 [**Tổng quan Dự án (Project Overview)**](overview/PROJECT_OVERVIEW.md): Tầm nhìn sản phẩm SaaS cho mọi nhóm chơi, đối tượng sử dụng, mô hình monorepo và chiến lược kiếm tiền bằng Google AdSense.
- 🗺️ [**Lộ trình Phát triển Tính năng (Feature Roadmap)**](roadmap/FEATURE_ROADMAP.md): Kế hoạch 5 Phase chuyển đổi hệ thống kèm **Prompt mẫu cho từng Conversation riêng biệt**.

### 2. Kiến Trúc Hệ Thống & Cơ Sở Dữ Liệu
- 🌿 [**Quy Định Chiến Lược Nhánh & Môi Trường (Environments & Branches)**](architecture/ENVIRONMENTS_AND_BRANCHES.md): Bản đồ phân tách độc lập giữa DEV và PROD (Vercel, Render, MongoDB Atlas), quy trình Git Flow chuẩn và nguyên tắc bảo mật biến môi trường.
- 🏛️ [**Công nghệ & Kiến trúc Hệ thống (Tech Stack)**](architecture/TECH_STACK.md): Next.js 14, Express TypeScript, MongoDB Atlas, Cloudflare R2, Caching TTL/LRU, Rate Limiting chống DDoS và triệt tiêu N+1 queries.
- 🗄️ [**Cấu trúc Dữ liệu Toàn diện (Data Structure)**](architecture/DATA_STRUCTURE.md): Toàn bộ 13 Collections, sơ đồ quan hệ ERD Mermaid, chi tiết từng trường dữ liệu và danh mục Database Indexes tối ưu.
- 🔄 [**Luồng Nghiệp vụ Toàn diện (Business Flows)**](architecture/BUSINESS_FLOWS.md): Sơ đồ Sequence/Flowchart cho đăng nhập, chuyển nhóm, mời thành viên, tạo người chơi ảo, tính điểm động và background worker.
- 🏢 [**Đặc tả Kiến trúc Multi-Tenant (Multi-Tenant Spec)**](architecture/MULTI_TENANT_SPEC.md): Cơ chế cô lập dữ liệu (Data Isolation), phân quyền RBAC nội bộ nhóm, quản lý Người chơi ảo và thuật toán Migration bảo toàn dữ liệu (Zero Data Loss).

### 3. Nghiệp Vụ Chuyên Sâu & Tính Năng
- 🎲 [**Các Phương thức Tính điểm & Xếp hạng (Scoring Methods)**](features/SCORING_METHODS.md): 3 loại hình tính điểm (`COLUMN_BASED`, `WINNER_ONLY`, `TOTAL_SCORE_ONLY`), tính năng Phe phái (Factions), công thức Win Rate và điểm số Bayesian Win Score.
- 📸 [**Quy trình Tải & Xử lý Ảnh (Match Image Upload Flow)**](features/MATCH_IMAGE_UPLOAD_FLOW.md): Kiến trúc tải ảnh chụp bảng điểm lên Cloudflare R2.

### 4. Giao Diện & Quy Chuẩn Phát Triển
- 🎨 [**Hệ thống Thiết kế (Design System)**](frontend/DESIGN_SYSTEM.md): Bảng màu, typography, glassmorphism và nguyên tắc tái sử dụng `AppHeader`, `EmptyState`.
- 🛠️ [**Hướng dẫn Refactoring (Refactoring Guidelines)**](frontend/REFACTORING_GUIDELINES.md): Tiêu chuẩn viết code sạch, CSS encapsulation và module hóa component.

---

## 💡 Hướng Dẫn Vận Hành AI (Best Practice Cho Antigravity)

* **Một Phase = Một Conversation**: Khuyến nghị mở một Conversation mới cho mỗi Phase.
* **Cú pháp đánh thức**: Ở conversation mới, chỉ cần dẫn đường dẫn file docs tương ứng (ví dụ: `docs/architecture/MULTI_TENANT_SPEC.md`), AI sẽ tự động đọc tài liệu và nắm bắt 100% ngữ cảnh mà không cần giải thích lại.
