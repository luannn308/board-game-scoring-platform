# Đặc Tả Kiến Trúc Multi-Tenant (Multi-Tenant System Specification)

> **Dự án**: Board Game Scoring Platform  
> **Mục tiêu**: Chuyển đổi toàn diện từ Single-Tenant sang Multi-Tenant SaaS Platform  
> **Nguyên tắc**: Additive & Backward-Compatible, Zero Data Loss, Strict Data Isolation  

---

## 1. Mô Hình Cô Lập Dữ Liệu (Data Isolation Model)

* Hệ thống áp dụng mô hình **Shared Database, Shared Schema, Tenant Discriminator**:
  - Toàn bộ dữ liệu của tất cả các nhóm được lưu trữ trong cùng một cơ sở dữ liệu MongoDB Atlas.
  - Mỗi bản ghi thuộc về một nhóm cụ thể được gắn thêm trường khóa ngoại: **`group_id: ObjectId`** (tham chiếu tới collection `groups`).
  - Mọi câu truy vấn dữ liệu nhạy cảm (Matches, MatchPlayers, GroupStats, GroupBoardGames) bắt buộc phải lọc qua điều kiện `{ group_id: currentGroupId }`.

```mermaid
flowchart TD
    subgraph Request["Tầng Request"]
        ClientReq["Client Request<br>(Header: X-Group-Id)"]
    end

    subgraph SecurityGuard["Tầng Bảo Mật Ngữ Cảnh (Middleware)"]
        VerifyAuth["1. Xác thực JWT (req.user)"]
        VerifyMember["2. Kiểm tra quyền thành viên trong GroupMember"]
        InjectContext["3. Gắn req.group và req.groupRole"]
    end

    subgraph IsolatedQuery["Tầng Truy Vấn Cô Lập (Service Layer)"]
        MatchService["Match Service:<br>Match.find({ group_id: req.group._id })"]
        StatsService["Stats Service:<br>Tính điểm & rank chỉ trong phạm vi req.group._id"]
    end

    ClientReq --> VerifyAuth
    VerifyAuth --> VerifyMember
    VerifyMember -->|Hợp lệ| InjectContext
    VerifyMember -->|Không hợp lệ| Forbidden["403 Forbidden: Không có quyền truy cập nhóm này"]
    InjectContext --> MatchService
    InjectContext --> StatsService
```

---

## 2. Vòng Đời Thành Viên & Hệ Thống Phân Quyền Trong Nhóm (Group RBAC Matrix)

### 2.1. Vòng đời trạng thái thành viên (`GroupMember.status` — Luồng 1 chiều trên Homefun)
Hệ thống sử dụng **luồng 1 chiều** (*Người chơi nhập Mã nhóm $\rightarrow$ Chờ Chủ nhóm duyệt*), thao tác trực tiếp trên app Homefun:
* **`PENDING` (Chờ phê duyệt)**: Khi người chơi nhập mã mời (`invite_code`) trên Homefun, hệ thống tạo bản ghi `GroupMember` ở trạng thái `PENDING`. Người chơi chưa được truy cập dữ liệu nhóm cho đến khi Chủ nhóm duyệt trên giao diện Quản lý Thành viên của Homefun.
* **`ACTIVE` (Đang hoạt động)**: Thành viên chính thức đã được duyệt (hoặc `OWNER` khi tạo nhóm / người chơi ảo). Có quyền truy cập dữ liệu trong nhóm theo cấu hình `permissions`.
* **`REMOVED` (Đã rời / Bị xóa khỏi nhóm)**: Khi Chủ nhóm xóa một thành viên **đã có lịch sử trận đấu (`played_count > 0`)**:
  - Giữ nguyên bản ghi `GroupMember` với **`status: 'REMOVED'`** (**không** chuyển sang `is_virtual: true`) để bảo toàn 100% lịch sử các trận đã đấu (`Match`, `MatchPlayer`) và thống kê của nhóm.
  - Tài khoản bị xóa mất ngay lập tức quyền truy cập nhóm trên cả Homefun và Admin; trên danh sách lịch sử có thể hiển thị nhãn *"Đã rời nhóm"*.
  - Nếu thành viên chưa chơi ván nào (`played_count === 0`), bản ghi `GroupMember` có thể được xóa hẳn.

### 2.2. Ma trận phân quyền trong nhóm (Group RBAC Matrix)
* **Nguyên tắc mặc định tối thiểu (Least Privilege)**: Khi thành viên mới được Chủ nhóm duyệt vào nhóm (`MEMBER` + `ACTIVE`), quyền mặc định là **chỉ Xem (`READ`) cho tất cả đối tượng**.
* **Cấp quyền bởi Chủ nhóm**: Chủ nhóm chỉnh sửa quyền chi tiết (`GroupMember.permissions` — gồm `READ`, `CREATE`, `EDIT`, `DELETE` cho Trận đấu, Board Game, Thể loại, Người chơi) thông qua tính năng **Phân quyền** trên app Homefun.

| Tính năng / Hành động nghiệp vụ | OWNER (Chủ nhóm) | ADMIN (Quản trị nhóm) | MEMBER mới duyệt (Mặc định) | MEMBER (Sau khi Chủ nhóm cấp quyền) | VIRTUAL (Người chơi ảo) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Xem danh sách game, lịch sử đấu & BXH** | ✅ | ✅ | ✅ | ✅ | ❌ (Không có login) |
| **Tạo ván đấu mới (`MATCH: CREATE`)** | ✅ | ✅ | ❌ | ⚙️ Theo quyền được cấp | ❌ |
| **Nhập / Sửa điểm trận đấu (`MATCH: EDIT`)** | ✅ | ✅ | ❌ | ⚙️ Theo quyền được cấp | ❌ |
| **Xóa trận đấu (`MATCH: DELETE`)** | ✅ | ✅ | ❌ | ⚙️ Theo quyền được cấp | ❌ |
| **Bình luận vào trận đấu** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Thêm game từ Thư viện mẫu vào Tủ nhóm** | ✅ | ✅ | ❌ | ⚙️ Theo quyền được cấp | ❌ |
| **Tạo game nhanh (Điểm tổng) cho nhóm** | ✅ | ✅ | ❌ | ⚙️ Theo quyền được cấp | ❌ |
| **Duyệt thành viên (`PENDING -> ACTIVE`)** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Chỉnh sửa quyền thành viên** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Xóa thành viên (`status: REMOVED`)** | ✅ | ✅ *(trừ OWNER)* | ❌ | ❌ | ❌ |
| **Tạo / Liên kết người chơi ảo** | ✅ | ✅ | ❌ | ❌ | ❌ |
| **Đổi tên nhóm / Giải tán nhóm** | ✅ | ❌ | ❌ | ❌ | ❌ |

---

## 3. Kiến Trúc Tủ Game Nhóm & Luồng Duyệt Game Lên Thư Viện Chung

```mermaid
flowchart TD
    subgraph HomefunTugame["Tủ Game Của Nhóm (Homefun)"]
        G0["Nhóm mới tạo -> Tủ game trống"]
        G0 --> Choice{"Hành động của Nhóm"}
        Choice -- "Cách 1" --> G1["Thêm từ Thư viện mẫu:<br/>• Chọn 1 chạm từ Global Catalog<br/>• Game có sẵn ảnh & luật chuẩn"]
        Choice -- "Cách 2" --> G2["Tạo game nhanh:<br/>• Tên, Ảnh bìa, Số người, Thời gian<br/>• Mặc định TOTAL_SCORE_ONLY (điểm tổng)<br/>• Nhóm chơi & ghi điểm ngay lập tức!"]
    end

    subgraph Approval["Hàng Đợi Duyệt (System Level)"]
        G2 --> P1["Lưu vào BoardGame với approval_status = 'PENDING'<br/>Chưa public lên Global Catalog & SEO"]
    end

    subgraph SystemAdmin["System Admin (/dashboard/games)"]
        P1 --> SA1["Admin xem danh sách Game chờ duyệt"]
        SA1 --> SA2["Admin chỉnh sửa hoàn thiện:<br/>• Chuẩn hóa tên, ảnh nét<br/>• Thể loại, luật chơi chuẩn SEO"]
        SA2 --> SA3["Bấm 'Duyệt vào Thư viện chung'<br/>(approval_status = 'APPROVED')"]
        SA3 --> PublicCatalog["Lên Trang Tra cứu SEO /games & Thư viện mẫu toàn quốc"]
    end
```

---

## 4. Quản Lý "Người Chơi Ảo" (Virtual Player Architecture)

### 4.1. Vấn đề thực tế
Khi một nhóm tổ chức chơi board game, thường xuyên có bạn bè hoặc người thân tham gia chơi cùng nhưng họ không có nhu cầu hoặc chưa kịp tạo tài khoản trên web. Nếu bắt buộc 100% phải có tài khoản mới được ghi điểm thì nhóm sẽ bỏ dùng app.

### 4.2. Giải pháp kỹ thuật
* Trong collection `groupmembers`:
  - `is_virtual: true`
  - `user_id: null`
  - `display_name: "Tên bạn chơi vãng lai"`
* Khi lưu ván đấu: Trong `MatchPlayer`, trường `user_id` có thể trỏ tới một ObjectId đại diện của member ảo này.
* **Quy trình Liên kết tài khoản (Account Linking)**:
  - Khi người chơi ảo đó sau này tự tạo tài khoản thật trên web:
  - Admin nhóm mở danh sách thành viên, bấm nút **"Liên kết tài khoản"** trên profile ảo đó.
  - Chọn tài khoản thật mới đăng ký.
  - Hệ thống cập nhật: `GroupMember.updateOne({ _id: virtualMemberId }, { $set: { user_id: realUser._id, is_virtual: false } })`.
  - Toàn bộ lịch sử ván đấu, điểm số và rank cũ của người đó được giữ nguyên vẹn 100%!

---

## 5. Kịch Bản Di Chuyển Dữ Liệu An Toàn Cho Nhóm Homefun (Zero Data Loss Migration)

Script `backend/src/scripts/migrate-to-multi-tenant.ts` thực hiện 5 bước tuần tự:

1. **Bước 1**: Tìm tài khoản Admin đầu tiên của hệ thống (`User.findOne({ role: 'ADMIN' })`).
2. **Bước 2**: Khởi tạo **"CLB Homefun"** (`name: "CLB Homefun"`, `is_default: true`, `slug: "homefun"`, `invite_code: "HOMEFUN"`) do Admin sở hữu.
3. **Bước 3**: Tạo bản ghi `GroupMember` cho toàn bộ các `User` hiện tại trong DB với vai trò `MEMBER` (riêng Admin là `OWNER`).
4. **Bước 4**: Thêm toàn bộ các `BoardGame` hiện có vào `GroupBoardGame` của CLB Homefun.
5. **Bước 5**: Chạy `Match.updateMany({ group_id: { $exists: false } }, { $set: { group_id: homefunGroup._id } })`. Gán toàn bộ 105 matches hiện tại vào CLB Homefun.
6. **Kiểm tra đối chiếu**: Xác nhận 105/105 matches đã có `group_id = homefunGroup._id`, không có bản ghi nào bị mồ côi.
7. **Cơ chế Default Fallback**: Khi Client Homefun cũ (`board-game-scoring`) gọi bất kỳ API nào mà không truyền `X-Group-Id`, middleware sẽ tự động gán ngầm `req.group = homefunGroup` để trả về đúng 105 ván đấu của nhóm Homefun.

---

## 6. Lộ Trình 5 Phase Mở Rộng Hệ Thống

```mermaid
flowchart LR
    P0["Phase 0: Tối ưu & Chống quá tải (XONG)"] --> P1["Phase 1: Lõi dữ liệu Multi-tenant"]
    P1 --> P2["Phase 2: Quản lý nhóm & UI Switcher"]
    P2 --> P3["Phase 3: Bảng xếp hạng & Stats nhóm"]
    P3 --> P4["Phase 4: Public Game Hub & SEO"]
    P4 --> P5["Phase 5: Gắn Google Ads & Ra mắt"]
```

* **Phase 0 (Đã hoàn thành 100%)**: Dọn sạch deadcode, N+1 query batching, TTL/LRU Cache, Background worker adaptive backoff, Rate limiting chống DDoS.
* **Phase 1 (Đang triển khai)**: Khởi tạo Schema `Group`, `GroupMember`, `GroupBoardGame`, cập nhật `Match`, chạy migration script bảo toàn dữ liệu và tạo middleware `requireGroupContext`.
* **Phase 2**: Xây dựng UI Group Switcher trên thanh Header, màn hình Tạo nhóm, Quản lý thành viên, Tủ game riêng của nhóm.
* **Phase 3**: Thống kê phong độ và Bảng xếp hạng phân tách độc lập theo từng nhóm.
* **Phase 4**: Xây dựng các trang Public Game Directory phục vụ SEO kéo traffic Googlebot.
* **Phase 5**: Tích hợp Google AdSense banner và kiểm thử bảo mật cô lập dữ liệu:
  - Toàn bộ route group-scoped sử dụng thứ tự middleware `protect` trước `requireGroupContext` (đồng thời `requireGroupContext` tự giải mã Bearer token nếu `req.user` chưa được gán), và luôn chặn `403` nếu người dùng thường không nằm trong `GroupMember` của nhóm mục tiêu (bất kể `group.is_public` là `true` hay `false`).
  - Các route `/groups/:id/*` kiểm tra tư cách thành viên (và quyền `OWNER`/`ADMIN` cho thao tác ghi).
  - Các thao tác đọc/cập nhật điểm/bình luận trận đấu (`getMatchLogic`, `bulkUpdateScoresLogic`, `deleteMatchLogic`, `getMatchCommentsLogic`, `createMatchCommentLogic`, `deleteMatchCommentLogic`) đều đối chiếu `match.group_id === req.group._id`.
