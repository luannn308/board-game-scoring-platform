# API Board Game Overview

Tài liệu này mô tả API lấy dữ liệu tổng quan của một board game cho màn hình chi tiết trên client.

## Endpoint

- **Method:** `GET`
- **Path:** `/api/v1/board-games/:id/overview`
- **Auth:** Yêu cầu `Authorization: Bearer <token>`
- **Permission:** `BOARDGAME: READ`

## Mục đích

API này gom dữ liệu cần cho màn hình chi tiết board game:

- Thông tin cơ bản của board game.
- Số người chơi tối thiểu/tối đa.
- Thời lượng chơi tối thiểu/tối đa.
- Ảnh thumbnail.
- Thể loại.
- Tổng số ván đã chơi.
- Ngày chơi gần nhất.
- Bảng xếp hạng người thắng nhiều nhất của game đó.

## Path Params

| Tên | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `id` | `string` | Có | ID của board game. |

## Query Params

| Tên | Kiểu | Bắt buộc | Mặc định | Mô tả |
| :--- | :--- | :--- | :--- | :--- |
| `leaderboardLimit` | `number` | Không | `3` | Số người chơi top thắng trả về. Giá trị nhỏ nhất là `1`, lớn nhất là `20`. |

## cURL

```bash
curl -X GET "http://localhost:4000/api/v1/board-games/<BOARD_GAME_ID>/overview" \
  -H "Authorization: Bearer <TOKEN>"
```

Với giới hạn leaderboard:

```bash
curl -X GET "http://localhost:4000/api/v1/board-games/<BOARD_GAME_ID>/overview?leaderboardLimit=3" \
  -H "Authorization: Bearer <TOKEN>"
```

## Response Thành Công

```json
{
  "success": true,
  "data": {
    "_id": "69f1c2a689c3e555cb54892c",
    "name": "Lost Ruins of Arnak",
    "description": "Adventure and strategy board game",
    "min_play_time": 30,
    "max_play_time": 240,
    "min_players": 1,
    "max_players": 4,
    "thumbnail_url": "https://example.com/arnak.webp",
    "category_ids": [
      {
        "_id": "category_id_1",
        "name": "Strategy"
      }
    ],
    "scoring_type": "COLUMN_BASED",
    "score_columns": [
      {
        "id": "point",
        "name": "Điểm",
        "type": "number"
      }
    ],
    "stats": {
      "total_played": 95,
      "last_played_at": "2026-01-20T00:00:00.000Z"
    },
    "leaderboard": [
      {
        "rank": 1,
        "user_id": "user_id_1",
        "name": "Lâm",
        "avatar_url": "https://example.com/avatar.webp",
        "wins": 15
      },
      {
        "rank": 2,
        "user_id": "user_id_2",
        "name": "Ngọc",
        "avatar_url": null,
        "wins": 12
      }
    ],
    "createdAt": "2026-01-01T00:00:00.000Z",
    "updatedAt": "2026-01-20T00:00:00.000Z"
  }
}
```

## Response Lỗi

### Không tìm thấy board game

```json
{
  "success": false,
  "message": "Board Game not found"
}
```

HTTP status: `404`

### Chưa đăng nhập hoặc không đủ quyền

Response phụ thuộc middleware `protect` và `checkPermission`.

HTTP status thường gặp: `401` hoặc `403`.

## Ghi chú triển khai

- `stats.total_played` và `stats.last_played_at` được lấy trực tiếp từ document `BoardGame.stats`, không query lại từ collection `matches`.
- `leaderboard` được tính từ các `MatchPlayer` có `is_winner: true` và đã có `rank`.
- Response được cache theo `board_game_id` và `leaderboardLimit`.
- Cache liên quan đến board game sẽ bị xóa khi tạo, cập nhật, xóa match hoặc board game.
