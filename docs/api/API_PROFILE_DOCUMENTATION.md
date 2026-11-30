# Tài liệu API - Hệ thống Board Game Score

Tài liệu này cung cấp chi tiết về các API liên quan đến Xác thực (Auth) và Thông tin người dùng (Profile).

---

## I. Xác thực (Authentication)

### 1. Đăng nhập (Login)
Dùng để lấy Access Token truy cập hệ thống.

- **Endpoint:** `/v1/auth/login`
- **Method:** `POST`
- **Auth required:** NO

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "yourpassword"
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Đăng nhập thành công",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": "645a1b...",
      "name": "Luan Nguyen",
      "email": "luan@example.com",
      "role": "USER",
      "avatar": "drive_id_123"
    }
  }
}
```

---

### 2. Quên mật khẩu (Forgot Password)
Hệ thống sẽ tạo mật khẩu ngẫu nhiên mới và gửi về email của người dùng.

- **Endpoint:** `/v1/auth/forgot-password`
- **Method:** `POST`
- **Auth required:** NO

**Request Body:**
```json
{
  "email": "user@example.com"
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Mật khẩu mới đã được gửi vào email của bạn"
}
```

---

## II. Thông tin cá nhân (Profile)

### 1. Lấy thông tin cá nhân (Get Profile)
Lấy thông tin chi tiết của user hiện tại kèm các chỉ số thống kê.

- **Endpoint:** `/v1/users/me`
- **Method:** `GET`
- **Auth required:** YES (Bearer Token)

**Request Header:**
| Key | Value | Description |
| :--- | :--- | :--- |
| Authorization | `Bearer <your_access_token>` | Token nhận được sau khi đăng nhập |

**Success Response (200 OK):**
```json
{
  "success": true,
  "data": {
    "_id": "645a1b...",
    "name": "Luan Nguyen",
    "email": "luan@example.com",
    "role": "USER",
    "avatar_url": "https://drive.google.com/...",
    "stats": {
      "total_games_played": 15,
      "total_wins": 8,
      "win_rate": 53.33,
      "last_played_at": "2024-05-08T14:10:29.000Z"
    }
  }
}
```

---

## III. Quản lý tài khoản (Account Management)

### 1. Đổi mật khẩu (Change Password)
Yêu cầu người dùng phải đang đăng nhập.

- **Endpoint:** `/v1/auth/change-password`
- **Method:** `POST`
- **Auth required:** YES (Bearer Token)

**Request Body:**
```json
{
  "oldPassword": "currentPassword123",
  "newPassword": "newSecretPassword456"
}
```

**Success Response (200 OK):**
```json
{
  "success": true,
  "message": "Đổi mật khẩu thành công"
}
```

---

## Mã lỗi thường gặp
- **401 Unauthorized:** Token không hợp lệ hoặc hết hạn.
- **400 Bad Request:** Thiếu thông tin yêu cầu hoặc mật khẩu cũ không đúng.
- **404 Not Found:** Không tìm thấy người dùng.

## Ghi chú cho FE:
- Trường `stats.win_rate` được Backend tính sẵn theo đơn vị %.
- Mọi yêu cầu cần Auth phải đính kèm Header `Authorization: Bearer <token>`.
