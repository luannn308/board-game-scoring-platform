# 📑 Tài liệu API - Board Game Score

Tài liệu này cung cấp chi tiết về các Endpoint API cho Frontend kết nối và xử lý dữ liệu.

**Base URL:** `https://boardgame-scorer-backend.onrender.com/api/v1`

---

## 🔐 0. Quản lý Xác thực (Authentication)

Dùng để đăng nhập vào hệ thống Admin. Sau khi đăng nhập thành công, bạn sẽ nhận được một `token`. Hãy gửi token này trong Header của các request yêu cầu bảo mật:
`Authorization: Bearer <token>`

### 🔑 Đăng nhập
- **Endpoint:** `POST /auth/login`
- **Body:**
    ```json
    {
        "email": "admin@boardgame.com",
        "password": "adminpassword123"
    }
    ```
- **Response:**
    ```json
    {
        "success": true,
        "data": {
            "token": "eyJhbGciOiJIUzI1...",
            "user": { "id": "...", "name": "Super Admin", "email": "...", "role": "ADMIN" }
        }
    }
    ```

### 📝 Đăng ký tài khoản mới (Public User Registration)
- **Endpoint:** `POST /auth/register` (được bảo vệ bởi `authLimiter` chống spam)
- **Body:** `{ "name": "Minh Tuấn", "email": "user@example.com", "password": "******" }` (Mật khẩu tối thiểu 6 ký tự; hệ thống luôn gán cứng `role: "USER"`).
- **Response (`201 Created`):**
    ```json
    {
        "success": true,
        "message": "Đăng ký tài khoản thành công",
        "data": {
            "token": "eyJhbGciOiJIUzI1...",
            "user": { "_id": "...", "name": "Minh Tuấn", "email": "user@example.com", "role": "USER" }
        }
    }
    ```

### 👤 Lấy thông tin cá nhân (Profile)
- **Endpoint:** `GET /auth/me`
- **Header:** `Authorization: Bearer <token>`

---

## 🎮 1. Quản lý Trận đấu (Matches)

### 📋 Danh sách trận đấu

- **Endpoint:** `GET /matches`
- **Query Params:**
    - `board_game_id`: (Optional) Lọc theo ID game.
    - `search`: (Optional) Tìm kiếm theo mô tả (hỗ trợ không dấu).
- **Response:**
    ```json
    {
        "success": true,
        "count": 1,
        "data": [
            {
                "match_id": "69f1e143ba1cf6eaa1c74faa",
                "board_game_name": "Puerto Rico",
                "board_game_id": "69f1c2a689c3e555cb54892c",
                "play_date": "2026-04-29T10:45:23.511Z",
                "player_count": 2,
                "description": "Trận đấu kịch tính",
                "image_attachments": [
                    {
                        "fileId": "1a2b3c",
                        "url": "https://lh3.googleusercontent.com/u/0/d/1a2b3c",
                        "fileName": "score-sheet.jpg",
                        "uploadedAt": "2026-05-12T10:00:00.000Z"
                    }
                ],
                "players": [{ "name": "Luan", "total_score": 15, "is_winner": true, "rank": 1, "user_id": "..." }]
            }
        ]
    }
    ```

### ➕ Tạo trận đấu mới

- **Endpoint:** `POST /matches`
- **Body:**
    ```json
    {
        "board_game_id": "69f1c2a689c3e555cb54892c",
        "player_ids": ["user_id_1", "user_id_2"]
    }
```
- **Lưu ý:** Hệ thống sẽ kiểm tra số lượng người chơi dựa trên `min_players` và `max_players` của game.

### 📝 Cập nhật điểm số & Kết thúc trận

- **Endpoint:** `PUT /matches/:match_id/scores`
- **Body:**

    ```json
    {
        "description": "Mô tả trận đấu",
        "image_attachments": [
            {
                "fileId": "1a2b3c",
                "url": "https://lh3.googleusercontent.com/u/0/d/1a2b3c",
                "fileName": "score-sheet.jpg",
                "uploadedAt": "2026-05-12T10:00:00.000Z"
            }
        ],
        "player_scores": [
            {
                "user_id": "user_id_1",
                "scores": {
                    "column_id_1": 10,
                    "column_id_2": 5
                }
            }
        ]
    }
    ```

- **Lưu ý:** `image_attachments` chỉ được lưu tối đa 3 ảnh cho mỗi trận đấu.

- **Ví dụ Body cho WINNER_ONLY (Rút gọn):**

    ```json
    {
        "description": "Ai là Ma Sói?",
        "winner_ids": ["user_id_1"]
    }
    ```

- **Ví dụ Body cho TOTAL_SCORE_ONLY:**
    ```json
    {
        "description": "Nhập điểm nhanh Catan",
        "player_scores": [
            { "user_id": "user_id_1", "scores": { "point": 10 } },
            { "user_id": "user_id_2", "scores": { "point": 8 } }
        ]
    }
    ```

### 🗑️ Xóa trận đấu

- **Endpoint:** `DELETE /matches/:id`

---

## 🧩 2. Quản lý Board Game

### 📋 Danh sách Board Game

- **Endpoint:** `GET /board-games`
- **Query Params:**
    - `search`: (Optional) Tìm kiếm theo tên game.
    - `playerCount`: (Optional) Lọc theo số lượng người chơi.
    - `categoryIds`: (Optional) Lọc theo danh sách ID thể loại (cách nhau bởi dấu phẩy).
- **Response:** Trả về danh sách rút gọn cho client. Endpoint này chỉ trả dữ liệu cần cho màn hình danh sách.
    ```json
    {
        "success": true,
        "data": [
            {
                "_id": "69f1c2a689c3e555cb54892c",
                "name": "Lost Ruins of Arnak",
                "min_players": 1,
                "max_players": 4,
                "thumbnail_url": "https://...",
                "categories": [
                    { "_id": "category_id_1", "name": "Strategy" }
                ]
            }
        ]
    }
    ```

- **Lưu ý:** Nếu cần cấu hình đầy đủ như `score_columns`, `scoring_type`, thời lượng chơi hoặc mô tả, dùng `GET /board-games/:id`.

### 📱 Tổng quan Board Game cho màn hình client

- **Endpoint:** `GET /board-games/:id/overview`
- **Query Params:**
    - `leaderboardLimit`: (Optional) Số người chơi top thắng trả về. Mặc định `3`, tối đa `20`.
- **Response:**
    ```json
    {
        "success": true,
        "data": {
            "_id": "69f1c2a689c3e555cb54892c",
            "name": "Lost Ruins of Arnak",
            "min_players": 1,
            "max_players": 4,
            "min_play_time": 30,
            "max_play_time": 240,
            "thumbnail_url": "https://...",
            "category_ids": [{ "_id": "...", "name": "Strategy" }],
            "stats": {
                "total_played": 95,
                "last_played_at": "2026-01-20T00:00:00.000Z"
            },
            "leaderboard": [
                {
                    "rank": 1,
                    "user_id": "user_id_1",
                    "name": "Lâm",
                    "avatar_url": "https://...",
                    "wins": 15
                }
            ]
        }
    }
    ```

### ➕ Thêm Board Game mới

- **Endpoint:** `POST /board-games`
- **Body:**

    ```json
    {
        "name": "Tên Game",
        "min_players": 2,
        "max_players": 4,
        "scoring_type": "COLUMN_BASED",
        "score_columns": [
            { "id": "vong_1", "name": "Vòng 1", "icon_url": "https://..." },
            { "id": "vong_2", "name": "Vòng 2", "icon_url": "https://..." }
        ]
    }
    ```

- **Lưu ý về scoring_type:**
    - `COLUMN_BASED`: (Mặc định) Tính điểm dựa trên nhiều cột điểm.
    - `WINNER_ONLY`: Chỉ xác định thắng/thua.
    - `TOTAL_SCORE_ONLY`: Nhập 1 con số tổng điểm duy nhất.

---

## 👤 3. Quản lý Người chơi (Users)

### 📋 Danh sách người chơi

- **Endpoint:** `GET /users`

### 🔍 Chi tiết người chơi

- **Endpoint:** `GET /users/:id`
- **Response:** Trả về thông tin cá nhân và thống kê (số trận thắng, tỷ lệ thắng).

### 🔄 Đồng bộ/Tạo User (Google Drive Integration)

- **Endpoint:** `POST /users/sync`
- **Body:** `{ "name": "...", "email": "...", "avatar_url": "..." }`

### ✏️ Cập nhật Hồ sơ Cá nhân

- **Endpoint:** `PATCH /users/me` (hoặc `POST /users/me`)
- **Body:** `{ "name": "Tên hiển thị mới", "avatar_url": "https://..." }`
- **Hành vi:** Cập nhật thông tin tài khoản hiện tại và tự động đồng bộ `display_name`, `avatar_url` sang toàn bộ bản ghi `GroupMember` tương ứng.

---

## 👥 3.1. Quản lý Nhóm & Phân quyền Thành viên (Multi-Group & Group RBAC)

- **`GET /groups/my-groups`**: Trả về danh sách các nhóm của người dùng hiện tại kèm `my_role`, `my_status` (`ACTIVE` | `PENDING`), và `my_permissions`.
- **`POST /groups`**: Tạo nhóm mới (người tạo mặc định là `OWNER`, `status = 'ACTIVE'`, Tủ game nhóm khởi tạo trống).
- **`POST /groups/join`**: Nhập mã mời (`{ "invite_code": "BG-XXXXXX" }`) để gửi yêu cầu gia nhập nhóm với `status = 'PENDING'` chờ Chủ nhóm duyệt.
- **`PATCH /groups/:id/members/:memberId/approve`**: Chủ nhóm / Admin nhóm duyệt yêu cầu tham gia (`PENDING` $\rightarrow$ `ACTIVE`, khởi tạo quyền mặc định chỉ Xem `['READ']`, tăng `member_count`).
- **`PATCH /groups/:id/members/:memberId/reject`**: Chủ nhóm / Admin nhóm từ chối yêu cầu tham gia đang ở trạng thái `PENDING`.
- **`PATCH /groups/:id/members/:memberId/permissions`**: Chủ nhóm / Admin nhóm cập nhật quyền chi tiết (`MATCH`, `BOARDGAME`, `USER`, `CATEGORY` với các action `'READ' | 'CREATE' | 'EDIT' | 'DELETE'`) cho thành viên.
- **`DELETE /groups/:id/members/:memberId`**: Xóa thành viên khỏi nhóm. Nếu thành viên đã có lịch sử chơi (`played_count > 0`), giữ nguyên bản ghi và chuyển `status = 'REMOVED'` (không bật `is_virtual = true`).
- **`POST /groups/:id/board-games/quick-create`**: Tạo game nhanh cho Tủ game nhóm (`scoring_type = 'TOTAL_SCORE_ONLY'`, `approval_status = 'PENDING'`, `is_public = false`) để chơi và ghi điểm tức thì.

---

## 🤖 4. AI & OCR (Mở rộng)

### 📸 Nhận diện bảng điểm từ ảnh

- **Endpoint:** `POST /ocr/parse-scorecard`
- **Body:** `{ "image_url": "..." }`
- **Status:** Hiện tại đang là Mockup trả về dữ liệu mẫu.

---

## 📤 5. Quản lý File (Upload)

### 🖼️ Upload hình ảnh lên Google Drive

Sử dụng để upload Avatar người chơi hoặc ảnh bảng điểm. File sẽ được lưu trữ trên Google Drive với quyền truy cập công
khai.

- **Endpoint:** `POST /upload`
- **Method:** `POST`
- **Content-Type:** `multipart/form-data`
- **Body:**
    - `file`: (File) Dữ liệu hình ảnh (Chấp nhận: .jpg, .jpeg, .png, .gif; tối đa 5MB).
- **Xử lý Backend:** Ảnh được tự động xoay theo EXIF, resize tối đa `1600x1600` và convert sang WebP quality `78` trước khi upload lên Google Drive.
- **Response:**
    ```json
    {
        "success": true,
        "message": "Upload thành công",
        "data": {
            "fileId": "1a2b3c4d5e6f7g8h9i0j",
            "url": "https://lh3.googleusercontent.com/u/0/d/1a2b3c4d5e6f7g8h9i0j",
            "fileName": "ten-file.webp",
            "originalSize": 3145728,
            "optimizedSize": 524288
        }
    }
    ```
- **Lưu ý:** `url` trả về là link xem trực tiếp, có thể dán trực tiếp vào thuộc tính `src` của thẻ `<img>`.

---

## ⚠️ Quy tắc chung về Lỗi (Errors)

- **400 Bad Request:** Lỗi do dữ liệu đầu vào không hợp lệ (ví dụ: thiếu người chơi, sai ID).
- **404 Not Found:** Không tìm thấy tài nguyên.
- **500 Internal Server Error:** Lỗi hệ thống phía Backend.
- **Response format:**
    ```json
    { "success": false, "message": "Nội dung thông báo lỗi bằng tiếng Việt" }
    ```
