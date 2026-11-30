# Hướng dẫn Test API (cURL Commands)

Dưới đây là danh sách toàn bộ các lệnh `cURL` dùng để test các tính năng Backend. Mặc định Server đang chạy ở **Port
4000**. Bạn có thể dùng lệnh này dán trực tiếp vào Terminal (hoặc Import dạng Raw Text vào Postman/Thunder Client).

---

## 🔐 0. Xác thực (Authentication)

### Đăng nhập Admin
```bash
curl -X POST http://localhost:4000/api/v1/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email": "admin@boardgame.com", "password": "adminpassword123"}'
```

### Đăng ký tài khoản mới
```bash
curl -X POST http://localhost:4000/api/v1/auth/register \
     -H "Content-Type: application/json" \
     -d '{"name": "Người chơi mới", "email": "user@example.com", "password": "mypassword123", "role": "USER"}'
```

---

## 1. Kiểm tra trạng thái Server (Health Check)

```bash
curl -X GET http://localhost:4000/api/v1/health
```

---

## 2. Phân hệ USER (Người chơi)

### 2.1. Đồng bộ / Tạo mới User (từ NextAuth)

```bash
curl -X POST http://localhost:4000/api/v1/users/sync \
-H "Content-Type: application/json" \
-d '{
  "email": "nguoichoi1@gmail.com",
  "name": "Người chơi 1",
  "avatar_url": "https://drive.google.com/..."
}'
```

### 2.2. Lấy thông tin & Thống kê của User

_(Thay `<USER_ID>` bằng `_id` lấy được từ lệnh trên)_

```bash
curl -X GET http://localhost:4000/api/v1/users/<USER_ID>
```

### 2.3. Lấy danh sách toàn bộ Người chơi (Players)

```bash
curl -X GET http://localhost:4000/api/v1/users
```

---

## 3. Phân hệ CATEGORY (Thể loại)

### 3.1. Tạo mới Thể loại

```bash
curl -X POST http://localhost:4000/api/v1/categories \
-H "Content-Type: application/json" \
-d '{
  "name": "Euro Game",
  "description": "Thể loại game chiến thuật, quản lý tài nguyên"
}'
```

### 3.2. Lấy danh sách Thể loại

```bash
curl -X GET http://localhost:4000/api/v1/categories
```

### 3.3. Cập nhật Thể loại

```bash
curl -X PUT http://localhost:4000/api/v1/categories/<CATEGORY_ID> \
-H "Content-Type: application/json" \
-d '{
  "name": "Euro Game (Updated)",
  "description": "Mô tả mới"
}'
```

### 3.4. Xóa Thể loại

```bash
curl -X DELETE http://localhost:4000/api/v1/categories/<CATEGORY_ID>
```

---

## 4. Phân hệ BOARD GAME

```bash
# 3.1.1. Game Euro (Mặc định - COLUMN_BASED)
curl -X POST http://localhost:4000/api/v1/board-games \
-H "Content-Type: application/json" \
-d '{
  "name": "Puerto Rico",
  "description": "Game quản lý đồn điền",
  "play_time": 90,
  "min_players": 2,
  "max_players": 5,
  "category_ids": ["<CATEGORY_ID_1>", "<CATEGORY_ID_2>"],
  "scoring_type": "COLUMN_BASED",
  "score_columns": [
    { "id": "gold", "name": "Vàng", "icon_url": "https://..." },
    { "id": "vp", "name": "Điểm chiến thắng", "icon_url": "https://..." }
  ]
}'

# 3.1.2. Game Thắng/Thua (WINNER_ONLY)
curl -X POST http://localhost:4000/api/v1/board-games \
-H "Content-Type: application/json" \
-d '{
  "name": "Ma Sói (Werewolf)",
  "min_players": 5,
  "max_players": 20,
  "scoring_type": "WINNER_ONLY"
}'

# 3.1.3. Game Điểm Tổng (TOTAL_SCORE_ONLY)
curl -X POST http://localhost:4000/api/v1/board-games \
-H "Content-Type: application/json" \
-d '{
  "name": "Catan",
  "min_players": 3,
  "max_players": 4,
  "scoring_type": "TOTAL_SCORE_ONLY",
  "score_columns": [
    { "id": "point", "name": "Tổng điểm", "icon_url": "https://..." }
  ]
}'
```

### 3.2. Lấy danh sách toàn bộ Board Games

```bash
curl -X GET http://localhost:4000/api/v1/board-games
```

---

## 5. Phân hệ MATCH (Ván chơi)

### 4.1. Tạo ván mới (Khởi tạo trận)

_(Thay `<BOARD_GAME_ID>` và mảng `<USER_ID>` bằng dữ liệu thật)_

```bash
curl -X POST http://localhost:4000/api/v1/matches \
-H "Content-Type: application/json" \
-d '{
  "board_game_id": "<BOARD_GAME_ID>",
  "player_ids": ["<USER_ID_1>", "<USER_ID_2>"]
}'
```

### 4.2. Lấy danh sách toàn bộ Ván chơi (Có filter theo Game)

```bash
# Lấy toàn bộ
curl -X GET http://localhost:4000/api/v1/matches

# Lọc theo Board Game cụ thể
curl -X GET "http://localhost:4000/api/v1/matches?board_game_id=<BOARD_GAME_ID>"
```

### 4.3. Lấy chi tiết Ván chơi (Kèm thông tin người chơi)

_(Dùng lệnh này để lấy ra ID của từng MatchPlayer)_

```bash
curl -X GET http://localhost:4000/api/v1/matches/<MATCH_ID>
```

# 4.4.1. Nhập điểm theo cột (COLUMN_BASED)

curl -X PUT http://localhost:4000/api/v1/matches/<MATCH_ID>/scores \
-H "Content-Type: application/json" \
-d '{ "description": "Trận đấu kịch tính", "player_scores": [ { "user_id": "<USER_ID_1>", "scores": { "vp": 10, "gold":
5 } }, { "user_id": "<USER_ID_2>", "scores": { "vp": 8, "gold": 20 } } ] }'

# 4.4.2. Nhập người thắng (WINNER_ONLY)

curl -X PUT http://localhost:4000/api/v1/matches/<MATCH_ID>/scores \
-H "Content-Type: application/json" \
-d '{ "description": "Phe dân làng thắng", "winner_ids": ["<USER_ID_1>"] }'

# 4.4.3. Nhập điểm tổng (TOTAL_SCORE_ONLY)

curl -X PUT http://localhost:4000/api/v1/matches/<MATCH_ID>/scores \
-H "Content-Type: application/json" \
-d '{ "description": "Catan kết thúc nhanh", "player_scores": [ { "user_id": "<USER_ID_1>", "scores": { "point": 10 } },
{ "user_id": "<USER_ID_2>", "scores": { "point": 7 } } ] }'

````

### 4.5. Xóa ván đấu (Delete Match)

_(Thay `<MATCH_ID>` bằng ID của trận đấu cần xóa)_

```bash
curl -X DELETE http://localhost:4000/api/v1/matches/<MATCH_ID>
````

---

## 6. Phân hệ AI OCR (Nhận diện ảnh)

### 5.1. Mô phỏng (Mock) kết quả trả về từ AI quét ảnh

```bash
curl -X POST http://localhost:4000/api/v1/ocr/parse-scorecard \
-H "Content-Type: application/json"
```

---

## 7. Phân hệ UPLOAD (Google Drive)

### 5.1. Upload hình ảnh (Avatar/Icon)

Lệnh này giả định bạn có một file ảnh tên `test.jpg` trong thư mục hiện tại.

```bash
curl -X POST http://localhost:4000/api/v1/upload \
  -F "file=@./test.jpg"
```

