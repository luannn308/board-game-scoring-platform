# Cấu Trúc Dữ Liệu Toàn Diện (Comprehensive Data Structure)

> **Dự án**: Board Game Scoring Platform  
> **Cơ sở dữ liệu**: MongoDB Atlas (NoSQL) qua Mongoose ODM  
> **Phiên bản kiến trúc**: Multi-Tenant Ready (Hỗ trợ đa nhóm, cô lập dữ liệu và thành viên ảo)

---

## 1. Sơ Đồ Quan Hệ Thực Thể (Entity-Relationship Diagram - ERD)

```mermaid
erDiagram
    Group ||--o{ GroupMember : "has members"
    Group ||--o{ GroupBoardGame : "owns games"
    Group ||--o{ Match : "manages matches"
    
    User ||--o{ Group : "creates (owner)"
    User ||--o{ GroupMember : "acts as"
    User ||--o{ Match : "creates"
    User ||--o{ MatchPlayer : "participates"
    User ||--o{ MatchComment : "writes"
    User ||--o{ AuditLog : "triggers"
    User ||--o{ PushToken : "registers"

    BoardGame ||--o{ GroupBoardGame : "referenced by"
    BoardGame ||--o{ Match : "played in"
    Category ||--o{ BoardGame : "categorizes"

    Match ||--o{ MatchPlayer : "scores players"
    Match ||--o{ MatchComment : "has discussions"
    GroupMember ||--o{ MatchPlayer : "linked to (virtual/real)"

    Job {
        ObjectId _id PK
        string name
        mixed data
        string status
        int attempts
        Date createdAt
        Date updatedAt
    }

    Setting {
        ObjectId _id PK
        string key UK
        mixed value
    }
```

---

## 2. Chi Tiết Các Collections & Trường Dữ Liệu

### 2.1. Nhóm Quản Trị Hệ Thống & Người Dùng (User & Auth)

#### A. Collection `users`
Lưu trữ thông tin tài khoản người dùng, quyền hạn hệ thống và thống kê cá nhân.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mặc định | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Có | Tự sinh | Khóa chính duy nhất của người dùng |
| `role` | `string` | Có | `'USER'` | Quyền hệ thống: `'ADMIN'` (toàn quyền) hoặc `'USER'` |
| `name` | `string` | Có | - | Tên hiển thị của người chơi |
| `email` | `string` | Không | - | Địa chỉ email (duy nhất, sparse index) |
| `password` | `string` | Không | - | Mật khẩu băm (bcrypt) |
| `avatar_url` | `string` | Không | - | Đường dẫn ảnh đại diện trên Cloudflare R2 |
| `permissions` | `object` | Không | Config sẵn | Phân quyền chi tiết theo Resource: `MATCH`, `BOARDGAME`, `USER`, `CATEGORY` |
| `stats` | `object` | Có | Object mặc định | Tổng hợp chỉ số cá nhân toàn hệ thống (Global Stats, xem chi tiết cấu trúc bên dưới) |
| `createdAt` | `Date` | Có | Thời điểm tạo | Thời gian tài khoản được tạo |
| `updatedAt` | `Date` | Có | Thời điểm sửa | Thời gian tài khoản cập nhật lần cuối |

* **Chi tiết cấu trúc `users.stats`**:
  - `total_games_played` (`number`, default `0`): Tổng số ván đã chơi trên toàn hệ thống.
  - `total_board_games_played` (`number`, default `0`): Số lượng tựa board game khác nhau đã chơi.
  - `total_wins` (`number`, default `0`): Tổng số ván về nhất (`is_winner = true`).
  - `total_last_places` (`number`, default `0`): Tổng số ván về chót (`rank = player_count`).
  - `win_rate` (`number`, default `0`): Tỷ lệ thắng (%).
  - `last_place_rate` (`number`, default `0`): Tỷ lệ về chót (%).
  - `most_played_game` (`object`): Tựa game chơi nhiều nhất (`{ board_game_id, name, thumbnail_url, count }`).
  - `most_won_game` (`object`): Tựa game chơi giỏi nhất theo Bayesian Score (`{ board_game_id, name, thumbnail_url, count, win_rate, total_matches, wins }`).
  - `most_lost_game` (`object`): Tựa game về chót nhiều nhất (`{ board_game_id, name, thumbnail_url, count, last_place_rate, win_rate, total_matches, last_places, wins }`).
  - `last_played_at` (`Date`): Thời điểm ván chơi gần nhất.
  - `last_played_game` (`object`): Thông tin game chơi gần nhất (`{ board_game_id, name, thumbnail_url, play_date }`).
  - `least_recently_played_game` (`object`): Tựa game đã lâu nhất chưa chơi lại (`{ board_game_id, match_id, name, thumbnail_url, last_played_at }`).
  - `top_record_games` (`array`): Danh sách các game đang giữ kỷ lục điểm cao nhất (`[{ board_game_id, match_id, name, thumbnail_url, best_score }]`).

* **Indexes**:
  - `{ email: 1 }` (unique, sparse)
  - `{ name: 1 }`
  - `{ role: 1 }`
  - `{ "stats.win_rate": -1 }`

---

### 2.2. Nhóm Đa Khách Thuê (Multi-Tenant Workspace)

#### B. Collection `groups`
Đại diện cho một hội nhóm, câu lạc bộ hoặc nhóm bạn chơi board game độc lập.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mặc định | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Có | Tự sinh | Khóa chính của nhóm |
| `name` | `string` | Có | - | Tên câu lạc bộ / hội nhóm (ví dụ: "CLB Boardgame Sài Gòn") |
| `slug` | `string` | Có | - | Tên định danh URL duy nhất (ví dụ: `clb-boardgame-sai-gon`) |
| `description` | `string` | Không | - | Giới thiệu ngắn về nhóm |
| `avatar_url` | `string` | Không | - | Logo / ảnh đại diện của nhóm trên Cloudflare R2 |
| `created_by` | `ObjectId` | Có | - | Tham chiếu `User` người sáng lập / Chủ nhóm |
| `invite_code` | `string` | Có | - | Mã mời nhanh viết hoa (duy nhất, ví dụ: `BG-8832`) |
| `is_default` | `boolean` | Có | `false` | Đánh dấu nhóm mặc định (chứa dữ liệu lịch sử ban đầu) |
| `is_public` | `boolean` | Có | `false` | Nhóm công khai (cho phép xin vào) hay Riêng tư (chỉ dùng mã mời) |
| `status` | `string` | Có | `'ACTIVE'` | Trạng thái nhóm: `'ACTIVE'` (hoạt động), `'SUSPENDED'` (tạm dừng bởi Super-Admin) |
| `member_count`| `number` | Có | `1` | Số lượng thành viên hiện tại |
| `match_count` | `number` | Có | `0` | Tổng số ván đã chơi trong nhóm |
| `createdAt` / `updatedAt` | `Date` | Có | Tự sinh | Thời gian tạo và cập nhật |

* **Indexes**:
  - `{ slug: 1 }` (unique)
  - `{ invite_code: 1 }` (unique)
  - `{ created_by: 1 }`
  - `{ is_default: 1 }`
  - `{ status: 1 }`

#### C. Collection `groupmembers`
Bảng trung gian quản lý thành viên và phân quyền RBAC nội bộ từng nhóm.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mặc định | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Có | Tự sinh | Khóa chính bản ghi thành viên |
| `group_id` | `ObjectId` | Có | - | Tham chiếu `Group` |
| `user_id` | `ObjectId` | Không | `null` | Tham chiếu `User`. Null nếu đây là "Người chơi ảo" |
| `display_name`| `string` | Có | - | Tên hiển thị của người chơi trong nhóm |
| `avatar_url` | `string` | Không | - | Ảnh đại diện trong nhóm |
| `role` | `string` | Có | `'MEMBER'` | Vai trò trong nhóm: `'OWNER'`, `'ADMIN'`, `'MEMBER'` |
| `status` | `string` | Có | `'ACTIVE'` | Trạng thái thành viên: `'PENDING'` (chờ duyệt), `'ACTIVE'` (hoạt động), `'REMOVED'` (đã rời nhóm, giữ lịch sử) |
| `permissions` | `object` | Không | Chỉ `['READ']` | Phân quyền cấp nhóm theo Resource (`MATCH`, `BOARDGAME`, `USER`, `CATEGORY`) với các action `'READ' \| 'CREATE' \| 'EDIT' \| 'DELETE'` |
| `is_virtual` | `boolean` | Có | `false` | `true` nếu là người chơi ảo (chưa có tài khoản hệ thống) |
| `joined_at` | `Date` | Có | Thời điểm tạo | Ngày tham gia nhóm |
| `stats` | `object` | Có | Object mặc định | Thống kê thành tích cục bộ trong phạm vi nhóm (xem chi tiết cấu trúc bên dưới) |
| `createdAt` / `updatedAt` | `Date` | Có | Tự sinh | Thời gian tạo và cập nhật bản ghi thành viên |

* **Chi tiết cấu trúc `groupmembers.stats`**:
  - `played_count` (`number`, default `0`): Tổng số ván đã chơi trong nhóm.
  - `win_count` (`number`, default `0`): Tổng số ván thắng trong nhóm.
  - `win_rate` (`number`, default `0`): Tỷ lệ thắng trong nhóm (%, làm tròn 2 chữ số thập phân).
  - `last_place_count` (`number`, default `0`): Số lần về chót trong nhóm.
  - `last_place_rate` (`number`, default `0`): Tỷ lệ về chót trong nhóm (%).
  - `average_rank` (`number`, default `0`): Thứ hạng trung bình trong nhóm.
  - `average_score` (`number`, default `0`): Điểm số trung bình mỗi ván trong nhóm.
  - `best_score` (`number`, default `0`): Điểm số cao nhất từng đạt được trong nhóm.
  - `total_score` (`number`, default `0`): Tổng tích lũy điểm số các ván trong nhóm.
  - `board_games_count` (`number`, default `0`): Số lượng tựa board game khác nhau đã chơi trong nhóm.
  - `last_played_at` (`Date | null`, default `null`): Thời điểm gần nhất chơi ván trong nhóm.

* **Indexes**:
  - `{ group_id: 1, user_id: 1 }` (unique với điều kiện `user_id` là `objectId`)
  - `{ group_id: 1, role: 1 }`
  - `{ group_id: 1, status: 1 }`
  - `{ user_id: 1 }`
  - `{ group_id: 1, "stats.win_count": -1 }`
  - `{ group_id: 1, "stats.win_rate": -1 }`
  - `{ group_id: 1, "stats.played_count": -1 }`

#### D. Collection `groupboardgames`
Quản lý "Tủ game" của riêng từng nhóm.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mặc định | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Có | Tự sinh | Khóa chính của game trong tủ |
| `group_id` | `ObjectId` | Có | - | Tham chiếu `Group` |
| `board_game_id`| `ObjectId`| Không | - | Tham chiếu `BoardGame` gốc (nếu lấy từ thư viện chung) |
| `custom_name` | `string` | Không | - | Tên tùy biến nhóm đặt riêng cho game |
| `is_custom` | `boolean` | Có | `false` | `true` nếu là game độc quyền do nhóm tự tạo bảng điểm riêng |
| `added_by` | `ObjectId` | Có | - | Tham chiếu `User` người đã thêm game vào tủ nhóm |
| `stats` | `object` | Có | Object mặc định | Thống kê (Materialized Stats) của tựa game trong phạm vi nhóm (xem chi tiết bên dưới) |
| `createdAt` / `updatedAt` | `Date` | Có | Tự sinh | Thời gian thêm vào tủ game và cập nhật |

* **Chi tiết cấu trúc `groupboardgames.stats`**:
  - `total_played` (`number`, default `0`): Tổng số ván game này đã chơi trong nhóm.
  - `highest_score` (`number`, default `0`): Điểm số cao nhất từng ghi nhận trong nhóm.
  - `highest_score_player` (`object | null`, default `null`): Thông tin người giữ kỷ lục điểm cao nhất (`{ user_id, name, avatar_url, score }`).
  - `average_score` (`number`, default `0`): Điểm số trung bình của game trong nhóm.
  - `last_played_at` (`Date | null`, default `null`): Thời điểm chơi gần nhất trong nhóm.

* **Indexes**:
  - `{ group_id: 1, board_game_id: 1 }` (unique với điều kiện `board_game_id` là `objectId`)
  - `{ group_id: 1 }`
  - `{ group_id: 1, "stats.total_played": -1 }`

---

### 2.3. Nhóm Thư Viện Trò Chơi (Board Game Catalog)

#### E. Collection `boardgames`
Kho tựa game chuẩn (Global Catalog), chứa thông tin luật chơi và cấu trúc bảng điểm.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mặc định | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Có | Tự sinh | Khóa chính tựa game |
| `name` | `string` | Có | - | Tên board game (ví dụ: "Catan", "Splendor") |
| `slug` | `string` | Không | - | Slug chuẩn SEO duy nhất |
| `is_public` | `boolean` | Có | `true` | Hiển thị trên Thư viện công khai (`/games`) |
| `approval_status` | `string` | Không | `'APPROVED'` | Trạng thái duyệt: `'PENDING'` (nhóm tự tạo chờ duyệt), `'APPROVED'`, `'REJECTED'` |
| `rejection_reason` | `string` | Không | - | Lý do từ chối khi Super-Admin reject game đề xuất |
| `created_by_group_id` | `ObjectId` | Không | `null` | Tham chiếu `Group` đã tạo nhanh tựa game này |
| `description` | `string` | Không | - | Giới thiệu tóm tắt nội dung trò chơi |
| `play_time` | `number` | Không | - | Thời lượng chơi ước tính (phút) |
| `min_players` | `number` | Có | `1` | Số lượng người chơi tối thiểu |
| `max_players` | `number` | Có | `10` | Số lượng người chơi tối đa |
| `thumbnail_url`| `string` | Không | - | URL ảnh bìa game lưu trên Cloudflare R2 |
| `category_ids`| `ObjectId[]` | Không | `[]` | Danh sách thể loại (tham chiếu `Category`) |
| `scoring_type`| `string` | Có | `'COLUMN_BASED'` | Thể thức tính điểm: `'COLUMN_BASED'`, `'WINNER_ONLY'`, `'TOTAL_SCORE_ONLY'` |
| `score_columns`| `array` | Không | `[]` | Cấu trúc các cột điểm (dành cho `COLUMN_BASED`): `{ id, name, type, icon_url }` |
| `factions` | `array` | Không | `[]` | Danh sách phe phái/nhân vật/màu cờ: `{ id, name, icon_url, color }` |
| `stats` | `object` | Có | `{ total_played: 0 }` | Thống kê số ván game này đã được chơi trên toàn hệ thống |

* **Indexes**:
  - `{ name: 1 }`
  - `{ "stats.total_played": -1 }`

#### F. Collection `categories`
Thể loại board game (Strategy, Euro, Social Deduction, Family, Party...).

| Tên trường | Kiểu dữ liệu | Bắt buộc | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính thể loại |
| `name` | `string` | Có | Tên thể loại |
| `description` | `string` | Không | Mô tả đặc trưng của thể loại |

---

### 2.4. Nhóm Trận Đấu & Điểm Số (Matches & Scoring)

#### G. Collection `matches`
Đại diện cho một ván chơi cụ thể diễn ra trong một nhóm.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mặc định | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Có | Tự sinh | Khóa chính của ván đấu |
| `group_id` | `ObjectId` | Có | - | **Tham chiếu `Group` (Đảm bảo cô lập dữ liệu theo nhóm)** |
| `board_game_id`| `ObjectId`| Có | - | Tham chiếu `BoardGame` được chơi trong ván |
| `created_by` | `ObjectId` | Không | - | Tham chiếu `User` người khởi tạo ván đấu |
| `play_date` | `Date` | Có | `Date.now` | Thời điểm ván chơi diễn ra |
| `player_count`| `number` | Có | `0` | Số lượng người chơi tham gia |
| `description` | `string` | Không | - | Ghi chú / cảm nghĩ về ván đấu |
| `description_search`| `string`| Không | - | Mô tả đã loại bỏ dấu tiếng Việt để tìm kiếm full-text |
| `image_attachments`| `array` | Có | `[]` | Danh sách tối đa 3 ảnh kỷ niệm/bảng điểm lưu trên Cloudflare R2 |

* **Indexes**:
  - `{ group_id: 1, play_date: -1 }` (Hỗ trợ tải trang History nhanh theo nhóm)
  - `{ board_game_id: 1 }`
  - `{ created_by: 1 }`
  - `{ play_date: -1 }`

#### H. Collection `matchplayers`
Lưu kết quả điểm số, xếp hạng và phe phái của từng người chơi trong ván.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mặc định | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Có | Tự sinh | Khóa chính kết quả người chơi |
| `match_id` | `ObjectId` | Có | - | Tham chiếu `Match` |
| `user_id` | `ObjectId` | Có | - | Tham chiếu `User` (hoặc profile người chơi ảo) |
| `group_member_id`| `ObjectId`| Không | - | Tham chiếu trực tiếp đến `GroupMember` |
| `scores` | `Map<string, number>` | Có | `{}` | Điểm chi tiết từng cột (ví dụ: `gold: 15, vp: 20`) |
| `total_score` | `number` | Có | `0` | Tổng điểm cuối cùng sau tính toán |
| `rank` | `number` | Không | - | Thứ hạng trong ván đấu (1: Nhất, 2: Nhì, max: Bét) |
| `is_winner` | `boolean` | Có | `false` | `true` nếu là người thắng trận |
| `seat_order` | `number` | Có | `0` | Thứ tự vị trí ngồi quanh bàn chơi |
| `faction_id` | `string` | Không | - | ID phe phái/nhân vật/màu sắc mà người chơi chọn |

* **Indexes**:
  - `{ match_id: 1, user_id: 1 }` (unique - Mỗi người chơi chỉ xuất hiện 1 lần trong 1 ván)
  - `{ match_id: 1, rank: 1 }` (Tối ưu hóa sắp xếp thứ hạng cực nhanh)
  - `{ user_id: 1, is_winner: 1 }`
  - `{ user_id: 1, rank: 1 }`
  - `{ match_id: 1, seat_order: 1 }`
  - `{ faction_id: 1 }`

#### I. Collection `matchcomments`
Khu vực bình luận, trao đổi kỷ niệm về từng ván đấu.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính bình luận |
| `match_id` | `ObjectId` | Có | Tham chiếu `Match` |
| `user_id` | `ObjectId` | Có | Tham chiếu `User` người viết bình luận |
| `content` | `string` | Có | Nội dung bình luận (tối đa 1.000 ký tự) |
| `mentions` | `ObjectId[]` | Không | Danh sách `User` được tag (@mention) |

* **Indexes**:
  - `{ match_id: 1, createdAt: 1 }`
  - `{ mentions: 1 }`

---

### 2.5. Nhóm Tiến Trình Chạy Ngầm & Vận Hành (Jobs & Operations)

#### J. Collection `jobs`
Hàng đợi công việc chạy ngầm (tính stats, xếp hạng, gửi mail kết quả).

| Tên trường | Kiểu dữ liệu | Bắt buộc | Mặc định | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- | :--- |
| `_id` | `ObjectId` | Có | Tự sinh | Khóa chính của Job |
| `name` | `string` | Có | - | Loại job (`UPDATE_MATCH_STATS`, `SEND_MATCH_RESULT_EMAIL`...) |
| `data` | `Mixed` | Có | - | Payload dữ liệu truyền vào job |
| `status` | `string` | Có | `'pending'` | Trạng thái: `'pending'`, `'processing'`, `'completed'`, `'failed'` |
| `attempts` | `number` | Có | `0` | Số lần đã thử thực hiện |
| `maxAttempts` | `number` | Có | `3` | Số lần thử tối đa trước khi đánh dấu thất bại |
| `error` | `string` | Không | - | Thông báo lỗi nếu thất bại |
| `createdAt` / `updatedAt` | `Date` | Có | Tự sinh | Thời gian tạo và cập nhật |

* **Indexes**:
  - `{ status: 1, createdAt: 1 }` (Worker lấy job pending nhanh nhất)
  - `{ updatedAt: 1 }` với `{ expireAfterSeconds: 604800, partialFilterExpression: { status: 'completed' } }` (TTL Index tự động xóa job đã xong sau 7 ngày)

#### K. Collection `auditlogs`
Ghi lại nhật ký mọi hành động quan trọng (tạo ván, sửa điểm, xóa trận, thay đổi quyền) để phục vụ kiểm toán và bảo mật.

| Tên trường | Kiểu dữ liệu | Bắt buộc | Ý nghĩa & Mô tả |
| :--- | :--- | :---: | :--- |
| `_id` | `ObjectId` | Có | Khóa chính Audit Log |
| `action` | `string` | Có | Hành động: `CREATE_MATCH`, `UPDATE_SCORE`, `DELETE_MATCH`, `FLUSH_CACHE`... |
| `resource` | `string` | Có | Tài nguyên bị tác động: `MATCH`, `BOARDGAME`, `USER`, `SYSTEM` |
| `actor_id` | `ObjectId` | Không | Người thực hiện hành động |
| `actor_name`| `string` | Có | Tên người thực hiện tại thời điểm đó |
| `summary` | `string` | Có | Mô tả tóm tắt hành động |
| `before` | `Mixed` | Không | Trạng thái dữ liệu trước khi thay đổi |
| `after` | `Mixed` | Không | Trạng thái dữ liệu sau khi thay đổi |
| `ip_address`| `string` | Không | Địa chỉ IP của client gọi API |

* **Indexes**:
  - `{ createdAt: -1 }`
  - `{ action: 1, resource: 1 }`
  - `{ actor_name: "text", summary: "text" }`
