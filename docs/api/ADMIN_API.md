# Tài Liệu API Quản Trị Hệ Thống (Super-Admin APIs)

> **Môi trường DEV**: `https://dev-api.homeboard.fun/api/v1/admin`  
> **Môi trường PROD**: `https://api.homeboard.fun/api/v1/admin`  
> **Yêu cầu phân quyền**: Bắt buộc có JWT Token với vai trò `role: "ADMIN"`.

---

## 1. Duyệt Game & Quản Lý Thư Viện Tổng

### 1.1. Lấy danh sách Board Games (hỗ trợ lọc Pending)
- **Endpoint**: `GET /api/v1/admin/board-games`
- **Query Parameters**:
  - `page`: Trang hiện tại (mặc định: `1`)
  - `limit`: Số bản ghi mỗi trang (mặc định: `10`)
  - `search`: Tìm kiếm theo tên game
  - `approvalStatus`: Trạng thái duyệt (`PENDING` | `APPROVED` | `REJECTED`)
  - `categoryIds`: Lọc theo thể loại
  - `playerCount`: Lọc theo số người chơi
  - `playTime`: Lọc theo thời gian chơi
  - `sortBy`: `'name'` hoặc `'recent'`
- **Phản hồi mẫu**:
```json
{
  "success": true,
  "data": {
    "results": [
      {
        "_id": "673f1a2b...",
        "name": "Mèo Nổ Đề Xuất",
        "slug": "meo-no-de-xuat",
        "is_public": false,
        "approval_status": "PENDING",
        "created_by_group": {
          "_id": "673e...",
          "name": "CLB Board Game Sài Gòn",
          "slug": "clb-board-game-sai-gon"
        },
        "min_players": 2,
        "max_players": 5,
        "min_play_time": 15,
        "max_play_time": 30,
        "scoring_type": "TOTAL_SCORE_ONLY"
      }
    ],
    "totalResults": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}
```

### 1.2. Phê duyệt Board Game vào Thư viện tổng
- **Endpoint**: `PATCH /api/v1/admin/board-games/:id/approve`
- **Body (Tùy chọn chuẩn hóa dữ liệu)**:
```json
{
  "name": "Mèo Nổ (Exploding Kittens)",
  "slug": "meo-no-exploding-kittens",
  "min_players": 2,
  "max_players": 5,
  "min_play_time": 15,
  "max_play_time": 30,
  "thumbnail_url": "https://...",
  "category_ids": ["673..."],
  "description": "Board game sinh tồn vui nhộn"
}
```
- **Hành vi hệ thống**:
  - Tự động chuyển `approval_status = "APPROVED"`.
  - Tự động chuyển `is_public = true`.
  - Tự động gán game vào Tủ game của CLB Homefun (`GroupBoardGame`).
  - Xóa cache danh sách `board-games:` và `public-games:`.

### 1.3. Từ chối Board Game kèm lý do
- **Endpoint**: `PATCH /api/v1/admin/board-games/:id/reject`
- **Body**:
```json
{
  "reason": "Hình ảnh đại diện không đạt chuẩn chất lượng hoặc thông tin game bị trùng lặp"
}
```
- **Hành vi hệ thống**:
  - Gán `approval_status = "REJECTED"`.
  - Giữ `is_public = false`.
  - Lưu `rejection_reason` để nhóm đề xuất xem và chỉnh sửa.

---

## 2. Quản Lý Nhóm Toàn Hệ Thống (Groups Management)

### 2.1. Lấy danh sách toàn bộ các nhóm
- **Endpoint**: `GET /api/v1/admin/groups`
- **Query Parameters**:
  - `page`: Trang hiện tại
  - `limit`: Số lượng bản ghi
  - `search`: Tìm theo tên hoặc slug của nhóm
  - `status`: Lọc theo trạng thái (`all`, `ACTIVE`, `SUSPENDED`)
- **Phản hồi mẫu**:
```json
{
  "success": true,
  "data": {
    "results": [
      {
        "_id": "673e48...",
        "name": "CLB Homefun",
        "slug": "homefun",
        "is_default": true,
        "is_public": true,
        "status": "ACTIVE",
        "member_count": 12,
        "match_count": 110,
        "created_by": {
          "_id": "673e...",
          "name": "Quản Trị Viên",
          "email": "admin@homeboard.fun"
        },
        "createdAt": "2026-11-20T08:00:00.000Z"
      }
    ],
    "totalResults": 1,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}
```

### 2.2. Cập nhật trạng thái nhóm (Tạm dừng / Kích hoạt)
- **Endpoint**: `PATCH /api/v1/admin/groups/:id/status`
- **Body**:
```json
{
  "status": "SUSPENDED" // hoặc "ACTIVE"
}
```
- **Hành vi an toàn**:
  - Không cho phép tạm dừng nhóm mặc định (`is_default: true`).
  - Khi nhóm chuyển sang `SUSPENDED`, middleware `requireGroupContext` sẽ chặn tất cả thành viên thông thường truy cập (HTTP 403 `GROUP_SUSPENDED`), chỉ cho phép Super-Admin kiểm tra.
