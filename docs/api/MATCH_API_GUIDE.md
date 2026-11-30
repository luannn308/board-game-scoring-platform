# Hướng dẫn tích hợp API Match (Frontend)

Tài liệu này hướng dẫn cách cập nhật điểm số cho một trận đấu. `Match` hiện không còn trường trạng thái; kết quả được xác định bằng dữ liệu điểm, `rank` và `is_winner` trên `MatchPlayer`.

## API: Cập nhật điểm số hàng loạt (Bulk Update Scores)

- **Endpoint:** `PUT /api/v1/matches/:match_id/scores`
- **Mô tả:** Cập nhật điểm số, mô tả, ảnh đính kèm và kết quả cho một trận đấu.

### Request Body

| Trường | Kiểu dữ liệu | Mô tả |
| :--- | :--- | :--- |
| `player_scores` | `Array` | Danh sách điểm số chi tiết của từng người chơi. |
| `description` | `string` | Ghi chú hoặc mô tả cho trận đấu. |
| `winner_ids` | `Array` | ID của những người thắng, dùng cho game `WINNER_ONLY`. |
| `image_attachments` | `Array` | Danh sách ảnh đính kèm của trận đấu. |
| `send_email` | `boolean` | Gửi email kết quả hay không. Mặc định: `true`. |

### Logic xử lý

1. Backend cập nhật `scores` hoặc `winner_ids`.
2. Backend tính lại `total_score`, `rank` và `is_winner`.
3. Backend lưu thay đổi của `Match` và `MatchPlayer`.
4. Backend tạo job cập nhật thống kê cho board game và người chơi liên quan.
5. Nếu `send_email = true`, backend tạo job gửi email kết quả.

### Ghi chú cho Frontend

- Không gửi `is_complete`; field này đã bị loại bỏ.
- Không đọc hoặc hiển thị trạng thái trên `Match`.
- Các bảng thống kê/leaderboard chỉ nên dựa vào match player đã có `rank`.

---
*Tài liệu được cập nhật ngày: 19/05/2026*
