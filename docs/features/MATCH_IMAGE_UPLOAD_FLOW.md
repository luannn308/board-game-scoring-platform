# Luồng Upload Hình Ảnh Trận Đấu (Match Image Upload Flow)

Tài liệu này mô tả chi tiết quy trình tải lên hình ảnh đính kèm cho một trận đấu trong hệ thống Board Game Scoring.

## 1. Tổng quan (Overview)
Hệ thống sử dụng **Google Drive** làm kho lưu trữ hình ảnh chính để tránh giới hạn bộ nhớ của server (đặc biệt là trên các nền tảng như Render). Quy trình được chia làm 2 giai đoạn: Upload file vật lý và Lưu trữ thông tin vào database.

---

## 2. Quy trình chi tiết (Step-by-Step Flow)

### Bước 1: Chọn và Upload file từ Frontend
1. Người dùng chọn file ảnh từ giao diện (MatchForm).
2. Frontend gọi `uploadService.uploadImage(file)` gửi request `POST /api/upload`.
3. Dữ liệu gửi đi dưới dạng `multipart/form-data`.

### Bước 2: Xử lý tại Backend (Upload Controller)
1. **Multer Middleware**: Tiếp nhận file và lưu vào `MemoryStorage` (RAM) dưới dạng Buffer.
2. **GoogleDrive Service**:
   - Nhận buffer từ controller.
   - Upload lên thư mục chỉ định trên Google Drive.
   - Thiết lập quyền truy cập công khai (`anyone with link can read`).
   - Trả về `fileId` từ Google API.
3. **Phản hồi**: Backend trả về JSON chứa `fileId` và `url` (đã được format dạng xem trực tiếp).

### Bước 3: Đính kèm vào Trận đấu (Match Association)
1. Frontend nhận được thông tin ảnh, lưu vào mảng tạm thời trong state của form.
2. Khi người dùng nhấn "Lưu" trận đấu:
   - Frontend gửi mảng `image_attachments` (chứa các object `{fileId, url, fileName}`) trong body của request tạo hoặc cập nhật trận đấu.
3. **Match Service**: Lưu mảng này vào field `image_attachments` của document Match trong MongoDB.

---

## 3. Sơ đồ Luồng (Sequence Diagram)

```mermaid
sequenceDiagram
    participant U as User (Frontend)
    participant B as Backend (API)
    participant G as Google Drive
    participant DB as MongoDB

    U->>B: POST /api/upload (Multipart/form-data)
    Note over B: Multer xử lý Buffer trong RAM
    B->>G: uploadFile(buffer)
    G-->>B: Trả về fileId
    B->>G: setFilePublic(fileId)
    B-->>U: Trả về { fileId, url, fileName }

    U->>B: PUT /api/matches/:id/scores (JSON)
    Note over B: Gửi kèm mảng image_attachments
    B->>DB: Cập nhật Match document
    DB-->>B: Success
    B-->>U: Trả về Match Data (đã có ảnh)
```

---

## 4. Cấu trúc dữ liệu (Data Structure)

### Interface tại Frontend/Backend
```typescript
interface IMatchImageAttachment {
    fileId: string;    // ID định danh trên Google Drive
    url: string;       // Link public để hiển thị ảnh
    fileName: string;  // Tên file gốc
    uploadedAt: Date;  // Thời điểm upload
}
```

### Dữ liệu lưu trong MongoDB (Match Model)
```json
{
    "_id": "64f...",
    "board_game_id": "...",
    "image_attachments": [
        {
            "fileId": "1a2b3c...",
            "url": "https://lh3.googleusercontent.com/u/0/d/1a2b3c...",
            "fileName": "match_photo.jpg",
            "uploadedAt": "2024-05-12T07:00:00Z"
        }
    ]
}
```

---

## 5. Lưu ý quan trọng (Important Notes)
1. **Dung lượng file**: Hiện tại đang giới hạn tối đa **5MB** mỗi file (cấu hình tại `upload.route.ts`).
2. **Định dạng**: Chỉ chấp nhận các file có mimetype `image/*`.
3. **Bảo mật**: Các ảnh được set public để dễ dàng hiển thị trên web/mobile mà không cần token phức tạp mỗi lần xem.
4. **Xử lý lỗi**: Nếu upload lên Drive thất bại, Match vẫn có thể được tạo nhưng không có ảnh đính kèm.
