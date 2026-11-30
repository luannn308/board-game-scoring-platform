# Các Phương Thức Tính Điểm & Xếp Hạng (Scoring Engine & Ranking Rules)

> **Dự án**: Board Game Scoring Platform  
> **Tài liệu**: Quy chuẩn cơ chế tính điểm, phe phái (Factions), xếp hạng và thuật toán thống kê.

---

## 1. Tổng Quan 3 Phương Thức Tính Điểm (Scoring Types)

Hệ thống phân loại các phương thức tính điểm thông qua trường `scoring_type` trong model `BoardGame`:

| Loại (ScoringType) | Tên tiếng Việt | Đặc điểm chính | Game tiêu biểu |
| :--- | :--- | :--- | :--- |
| `COLUMN_BASED` | **Theo cột điểm** | Chia nhỏ điểm thành nhiều hạng mục (Vàng, Đất, VP...). Hệ thống tự cộng tổng = Sum(Cột). | *7 Wonders, Wingspan, Terraforming Mars, Agricola* |
| `WINNER_ONLY` | **Chỉ chọn người thắng** | Không có điểm số chi tiết, chỉ xác định ai thắng/thua theo phe. Thắng rank 1, thua rank 2. | *Avalon, Ma Sói, Bang!, Exploding Kittens* |
| `TOTAL_SCORE_ONLY` | **Điểm tổng duy nhất** | Nhập nhanh 1 con số tổng kết quả cuối cùng. Tên cột duy nhất làm đơn vị hiển thị. | *Catan, Splendor, Carcassonne, Poker* |

---

## 2. Chi Tiết Logic Tính Toán Từng Phương Thức

### 2.1. Theo Cột Điểm (`COLUMN_BASED`)
* **Cấu hình**: Mảng `score_columns: [{ id: "vp", name: "Điểm Thẻ" }, { id: "gold", name: "Tiền Vàng" }]`.
* **Thuật toán tính điểm**:
  $$\text{total\_score} = \sum_{k} \text{scores}[k]$$
* **Quy tắc xếp hạng (Ranking)**:
  - Sắp xếp người chơi giảm dần theo `total_score`.
  - Người có tổng điểm cao nhất được xếp `rank = 1` và đánh dấu `is_winner = true`.
  - **Xử lý đồng hạng (Tie-breaking)**: Những người có cùng tổng điểm sẽ nhận cùng thứ hạng (ví dụ: cùng rank 1 nếu bằng điểm nhất).

### 2.2. Chỉ Chọn Người Thắng (`WINNER_ONLY`)
* **Đặc thù**: Phục vụ các game ẩn danh tính, game chia phe (Phe Dân làng vs Phe Sói, Phe Ác vs Phe Thiện).
* **Cách nhập**: Frontend gửi danh sách `winner_ids: string[]`.
* **Logic hệ thống**:
  - Người chơi trong `winner_ids`: `is_winner = true`, `rank = 1`, `total_score = 1`.
  - Người chơi không có trong danh sách: `is_winner = false`, `rank = 2`, `total_score = 0`.

### 2.3. Điểm Tổng Duy Nhất (`TOTAL_SCORE_ONLY`)
* **Đặc thù**: Dành cho các trận đấu cần nhập nhanh điểm số cuối cùng mà không cần phân rã chi tiết.
* **Cấu hình**: Yêu cầu định nghĩa đúng 1 cột điểm làm nhãn (ví dụ: "Điểm Chiến Thắng" hoặc "Vàng").
* **Thuật toán**: `total_score = scores[column_id]`. Xếp hạng theo điểm số cao nhất.

---

## 3. Quản Lý Phe Phái, Nhân Vật & Màu Sắc (Factions Feature)

Mỗi Board Game có thể cấu hình danh sách các phe phái/nhân vật/màu quân cờ trong trường `factions`:

```typescript
interface Faction {
  id: string;        // Định danh (ví dụ: 'mordred', 'merlin', 'red_player')
  name: string;      // Tên hiển thị (ví dụ: 'Mordred - Tà ác', 'Merlin - Tiên tri', 'Quân Đỏ')
  color?: string;    // Mã màu HEX (ví dụ: '#EF4444')
  icon_url?: string; // URL icon biểu trưng
}
```

* **Hiển thị trên giao diện**:
  - Khi tạo trận đấu, người chơi có thể chọn Phe phái tương ứng cho từng người ngồi quanh bàn.
  - Tên phe và huy hiệu màu (Faction Badge) được hiển thị nổi bật trên danh sách trận đấu và trang chi tiết ván chơi.

---

## 4. Thuật Toán Thống Kê & Đánh Giá Phong Độ Chuyên Sâu

### 4.1. Tỷ Lệ Thắng (Win Rate)
$$\text{Win Rate} = \frac{\text{Tổng số ván thắng}}{\text{Tổng số ván đã chơi}} \times 100\%$$

### 4.2. Điểm Xếp Hạng Bayesian (Bayesian Win Score)
Khi số lượng ván chơi còn ít (ví dụ: một người mới chơi 1 ván và thắng 1 ván thì tỷ lệ thắng là 100%), nếu xếp họ đứng đầu thì sẽ không công bằng với người chơi 50 ván thắng 30 ván. Hệ thống sử dụng công thức **Bayesian Smoothing** để xếp hạng chính xác:

$$\text{Bayesian Score} = \frac{\text{wins} + 1.25}{\text{total\_matches} + 5}$$

*Công thức này giả định trước 5 ván đấu nền tảng với tỷ lệ thắng trung bình 25%, giúp bảng xếp hạng không bị "thao túng" bởi những người chỉ chơi 1-2 ván rồi nghỉ.*

### 4.3. Tỷ Lệ Về Bét (Last Place Rate)
$$\text{Last Place Rate} = \frac{\text{Số ván xếp hạng chót}}{\text{Tổng số ván đã chơi}} \times 100\%$$
*Giúp tìm ra "Vua về bét" hoặc danh hiệu hài hước trong nhóm.*
