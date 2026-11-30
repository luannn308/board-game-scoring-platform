# API Board Game List

Tài liệu này mô tả API lấy danh sách board game rút gọn cho màn hình danh sách trên client.

## Endpoint

- **Method:** `GET`
- **Path:** `/api/v1/board-games`
- **Auth:** Yêu cầu `Authorization: Bearer <token>`
- **Permission:** `BOARDGAME: READ`

## Mục đích

API này trả về danh sách board game với payload tối giản để client hiển thị màn hình chọn game.

Các trường trả về:

- ID board game.
- Tên board game.
- Số người chơi tối thiểu/tối đa.
- Ảnh thumbnail.
- Tên thể loại.

API này không trả các field nặng hoặc không cần cho màn hình list như `description`, `score_columns`, `scoring_type`, `min_play_time`, `max_play_time`, timestamps và thống kê đầy đủ.

## Query Params

| Tên | Kiểu | Bắt buộc | Mô tả |
| :--- | :--- | :--- | :--- |
| `search` | `string` | Không | Tìm kiếm theo tên board game, không phân biệt hoa thường. |
| `playerCount` | `number` | Không | Lọc các game có thể chơi với đúng số người này. |
| `categoryIds` | `string` | Không | Lọc theo một hoặc nhiều category ID, cách nhau bằng dấu phẩy. Nếu là `all` thì không lọc category. |
| `playTime` | `number` | Không | Lọc các game có khoảng thời lượng chứa giá trị này. |
| `sortBy` | `string` | Không | Nếu là `recent`, sắp xếp theo `stats.last_played_at` giảm dần. Mặc định là `recent`. Giá trị khác sẽ sắp xếp theo tên tăng dần. |
| `limit` | `number` | Không | Giới hạn số lượng board game trả về. |

## cURL

Lấy toàn bộ danh sách:

```bash
curl -X GET "http://localhost:4000/api/v1/board-games" \
  -H "Authorization: Bearer <TOKEN>"
```

Tìm kiếm theo tên:

```bash
curl -X GET "http://localhost:4000/api/v1/board-games?search=arnak" \
  -H "Authorization: Bearer <TOKEN>"
```

Lọc theo số người chơi:

```bash
curl -X GET "http://localhost:4000/api/v1/board-games?playerCount=4" \
  -H "Authorization: Bearer <TOKEN>"
```

Lọc theo category và giới hạn kết quả:

```bash
curl -X GET "http://localhost:4000/api/v1/board-games?categoryIds=<CATEGORY_ID_1>,<CATEGORY_ID_2>&limit=20" \
  -H "Authorization: Bearer <TOKEN>"
```

Kết hợp search, số người chơi và sort:

```bash
curl -X GET "http://localhost:4000/api/v1/board-games?search=ruins&playerCount=4&sortBy=recent&limit=20" \
  -H "Authorization: Bearer <TOKEN>"
```

## Response Thành Công

```json
{
  "success": true,
  "data": [
    {
      "_id": "69f1c2a689c3e555cb54892c",
      "name": "Lost Ruins of Arnak",
      "min_players": 1,
      "max_players": 4,
      "thumbnail_url": "https://example.com/arnak.webp",
      "categories": [
        {
          "_id": "category_id_1",
          "name": "Strategy"
        },
        {
          "_id": "category_id_2",
          "name": "Family"
        }
      ]
    }
  ]
}
```

## Response Rỗng

Khi không có board game phù hợp filter:

```json
{
  "success": true,
  "data": []
}
```

## Response Lỗi

### Chưa đăng nhập hoặc không đủ quyền

Response phụ thuộc middleware `protect` và `checkPermission`.

HTTP status thường gặp: `401` hoặc `403`.

### Lỗi server

```json
{
  "success": false,
  "message": "Error message"
}
```

HTTP status: `500`

## Ghi chú triển khai

- API dùng projection để chỉ lấy các field cần thiết:
  - `name`
  - `min_players`
  - `max_players`
  - `thumbnail_url`
  - `category_ids`
  - `stats.last_played_at`
- `stats.last_played_at` chỉ được lấy để phục vụ sort `recent`, không được trả về response.
- Category được populate chỉ với field `name`.
- Response được map sang field `categories` để client không cần xử lý `category_ids` dạng document MongoDB.
- Response được cache theo query params.
- Nếu cần cấu hình đầy đủ của game để tạo bảng điểm, dùng `GET /api/v1/board-games/:id`.

