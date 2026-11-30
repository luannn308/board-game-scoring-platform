# Đặc tả API (API Specification) - Board Game Score

Tài liệu này định nghĩa các API Endpoints cốt lõi giữa Frontend và Backend. Cấu trúc RESTful JSON API.

## 1. Xác thực & Người dùng (Auth & Users)

### 1.1. Đăng nhập / Lấy thông tin phiên
*(Do sử dụng NextAuth, việc đăng nhập qua Google sẽ được xử lý ở tầng Next.js API Routes nội bộ `/api/auth/*`. Tuy nhiên Backend Node.js cần API để Sync dữ liệu user).*

**`POST /api/v1/users/sync`**
- **Mô tả:** Frontend (Next.js) gọi sau khi NextAuth đăng nhập Google thành công để đảm bảo User tồn tại trong DB MongoDB.
- **Body:** `{ "email": "...", "name": "...", "avatar_url": "..." }`
- **Response (200 OK):** Trả về đối tượng `User` từ Database (có chứa `_id` để Frontend lưu trữ).

**`GET /api/v1/users/:id`**
- **Mô tả:** Lấy thông tin chi tiết một user và thống kê (`stats`).

## 2. Quản lý Board Game (Board Games)

**`GET /api/v1/board-games`**
- **Mô tả:** Lấy danh sách các board game (có hỗ trợ query `?search=...&limit=20`).
- **Response:** Danh sách các `BoardGame`.

**`POST /api/v1/board-games`**
- **Mô tả:** Tạo mới một board game.
- **Body:**
  ```json
  {
    "name": "Mèo Nổ",
    "description": "Game thẻ bài vui nhộn",
    "min_players": 2,
    "max_players": 5,
    "score_columns": [
      { "id": "vp", "name": "Điểm", "type": "number" }
    ]
  }
  ```

## 3. Quản lý Ván chơi (Matches)

**`POST /api/v1/matches`**
- **Mô tả:** Khởi tạo một ván chơi mới.
- **Body:**
  ```json
  {
    "board_game_id": "...",
    "player_ids": ["user_id_1", "user_id_2"]
  }
  ```
- **Response (201 Created):** Trả về thông tin `Match` và danh sách lưới `MatchPlayer` (bảng điểm gốc mang giá trị 0).

**`GET /api/v1/matches/:id`**
- **Mô tả:** Lấy toàn bộ thông tin chi tiết của một ván chơi (Bao gồm Game Info, Match Info, và danh sách MatchPlayers kèm điểm số hiện tại).

**`PUT /api/v1/matches/:match_id/scores`**
- **Mô tả:** Cập nhật điểm của nhiều/tất cả người chơi trong ván cùng một lúc.
- **Body:**
  ```json
  {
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
        "match_player_id": "...",
        "scores": { "gold": 10, "vp": 15 }
      },
      {
        "match_player_id": "...",
        "scores": { "gold": 5, "vp": 20 }
      }
    ]
  }
  ```

**`PUT /api/v1/matches/:match_id/scores`**
- **Mô tả:** Cập nhật điểm, tính tổng điểm, xếp hạng và cập nhật chỉ số thắng/thua.

## 4. Tích hợp AI (AI OCR)

**`POST /api/v1/ocr/parse-scorecard`**
- **Mô tả:** Upload ảnh bảng điểm vật lý để AI nhận dạng.
- **Body:** Form-data `image` (file) và `board_game_id`.
- **Response:** Trả về JSON Draft dạng `MatchPlayer` nháp để Frontend hiển thị và cho User xác nhận trước khi lưu thật.
