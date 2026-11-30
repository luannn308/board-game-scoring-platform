# Quy Định Chiến Lược Nhánh & Môi Trường (Environments & Branching Specification)

> **Chuẩn hóa theo Google TCREI Framework**  
> **Cập nhật ngày:** 22/11/2026  
> **Áp dụng cho:** Toàn bộ thành viên phát triển và vận hành hệ thống Board Game Scoring.

---

## 1. Bản Đồ Môi Trường (Environment Topology)

Hệ thống được thiết kế theo mô hình **cô lập hoàn toàn (Zero Coupling)** giữa 2 môi trường **Production (PROD)** và **Development (DEV)** từ tầng Frontend, Backend cho tới Cơ sở dữ liệu.

```
                           [HOSTINGER DNS]
                        *.homeboard.fun CNAME
                                  │
         ┌────────────────────────┴────────────────────────┐
         │                                                 │
   [MÔI TRƯỜNG PROD]                                 [MÔI TRƯỜNG DEV]
   Branch: prod / main                               Branch: dev
   ─────────────────                                 ─────────────────
   CLIENT: homeboard.fun (Vercel)                    CLIENT: dev.homeboard.fun (Vercel)
   ADMIN : admin.homeboard.fun (Vercel)              ADMIN : dev-admin.homeboard.fun (Vercel)
   BE    : api.homeboard.fun (Render)                BE    : dev-api.homeboard.fun (Render)
   DB    : boardgame_prod (Atlas)                    DB    : boardgame_dev (Atlas)
```

### Bảng cấu hình chi tiết từng môi trường

| Hạng mục | Môi trường Production (PROD) | Môi trường Development (DEV) | Ghi chú an toàn |
| :--- | :--- | :--- | :--- |
| **Git Branch** | `prod` (hoặc `main`) | `dev` | Code ổn định vs Code đang thử nghiệm |
| **Client Frontend** | `https://homeboard.fun` | `https://dev.homeboard.fun` | Triển khai trên **Vercel** (`board-game-scoring`) |
| **Admin Frontend** | `https://admin.homeboard.fun` | `https://dev-admin.homeboard.fun` | Triển khai trên **Vercel** (`BoardGameScoring`) |
| **Backend API** | `https://api.homeboard.fun` | `https://dev-api.homeboard.fun` | Web Service trên **Render** |
| **Render Account** | `homeboardvn@gmail.com` | `luannn308@gmail.com` | Tách biệt tài khoản để tối ưu Free Tier |
| **Database (Atlas)** | `boardgame_prod` | `boardgame_dev` | Hoàn toàn độc lập |
| **Đặc điểm dữ liệu** | Giữ nguyên 110 matches gốc, chuẩn hóa pre-Phase 1 | Đầy đủ 13 collections, cấu trúc Multi-Group SaaS | Không đè dữ liệu của nhau |
| **Database Backup** | `boardgame` | — | Bản sao lưu gốc nguyên bản, bất khả xâm phạm |

---

## 2. Quy Định Quản Lý Nhánh (Git Branching Flow)

Áp dụng quy trình Git Flow rút gọn, tập trung vào tính an toàn và tự động hóa CI/CD:

```mermaid
gitGraph
   commit id: "Initial"
   branch dev
   checkout dev
   commit id: "dev-init"
   branch feat/scoring-rule
   checkout feat/scoring-rule
   commit id: "feat-code"
   commit id: "feat-test"
   checkout dev
   merge feat/scoring-rule id: "PR -> dev (Auto Deploy DEV)"
   checkout main
   branch prod
   checkout prod
   merge dev id: "Release PR -> prod (Auto Deploy PROD)"
```

### 2.1. Nhánh `dev` (Tích Hợp & Kiểm Thử)
* **Mục đích**: Nhánh trung tâm cho toàn bộ công việc phát triển, kiểm thử tính năng và thử nghiệm hệ thống Multi-Group.
* **Quy tắc**:
  * Không commit trực tiếp code tính năng lớn lên `dev`.
  * Các subagent/developer tạo nhánh con từ `dev` theo tiền tố:
    * `feat/<ten-tinh-nang>`: Tính năng mới.
    * `fix/<ten-loi>`: Sửa lỗi phát sinh trên dev.
    * `docs/<noi-dung>`: Cập nhật tài liệu kỹ thuật.
  * Hoàn thành code -> Tạo Pull Request (PR) merge vào `dev`.
  * **Hành vi CI/CD**: Khi merge vào `dev`, Vercel và Render sẽ tự động kích hoạt deploy lên `dev-admin.homeboard.fun` và `dev-api.homeboard.fun`.

### 2.2. Nhánh `prod` / `main` (Phát Hành Thực Tế)
* **Mục đích**: Nhánh phục vụ người dùng thật và giải đấu thật tại `homeboard.fun`.
* **Quy tắc**:
  * Chỉ nhận code thông qua Pull Request được review nghiêm ngặt từ nhánh `dev`.
  * Tuyệt đối không commit trực tiếp mã nguồn chưa qua kiểm thử lên `prod`.
  * Trước khi merge vào `prod`, phải đảm bảo migration script (nếu có) tương thích ngược hoặc không làm gián đoạn 110 matches gốc.
  * **Hành vi CI/CD**: Khi merge vào `prod`, Vercel và Render sẽ tự động deploy lên `admin.homeboard.fun` và `api.homeboard.fun`.

---

## 3. Quy Tắc Bảo Mật & Quản Lý Biến Môi Trường (Security Rules)

### 3.1. Nguyên Tắc "Zero Secret Leaks" (Không Lộ Thông Tin Mật)
* **Được phép ghi vào tài liệu / code**:
  * Các domain công khai: `https://api.homeboard.fun`, `https://dev-api.homeboard.fun`, `https://admin.homeboard.fun`.
  * Tên các key cấu hình không mang giá trị bí mật: `NODE_ENV`, `PORT`, `FRONTEND_URL`.
* **Tuyệt đối cấm commit lên Git hoặc ghi vào tài liệu**:
  * Chuỗi kết nối MongoDB Atlas thật (chứa mật khẩu database): `MONGODB_URL=mongodb+srv://...`
  * API Keys của các dịch vụ bên thứ ba: `RESEND_API_KEY`, `R2_SECRET_ACCESS_KEY`, `JWT_SECRET`.
  * GitHub Personal Access Token (`GH_TOKEN`).

### 3.2. Quản Lý File `.env` & `.env.example`
1. Tệp `.env` cục bộ **phải luôn nằm trong `.gitignore`**, không bao giờ được `git add`.
2. Khi thêm bất kỳ biến môi trường mới nào vào dự án:
   * **Bắt buộc** cập nhật biến đó với giá trị mẫu/placeholder vào tệp `.env.example`.
   * Ví dụ:
     ```bash
     # .env.example
     PORT=5000
     NODE_ENV=development
     MONGODB_URL=mongodb+srv://<username>:<password>@cluster.mongodb.net/<dbname>
     RESEND_API_KEY=re_your_api_key_here
     ```
3. Các giá trị thực tế cho PROD và DEV phải được điền trực tiếp trên giao diện quản trị:
   * **Render**: Dashboard > Web Service > Environment > Add Environment Variable.
   * **Vercel**: Dashboard > Project Settings > Environment Variables (chọn đúng scope: Production, Preview, hoặc Development).

---

## 4. Bảng Tra Cứu Biến Môi Trường Mẫu Cho Từng Môi Trường

### 4.1. Backend (Render)

| Tên biến | Môi trường PROD | Môi trường DEV |
| :--- | :--- | :--- |
| `NODE_ENV` | `production` | `production` |
| `PORT` | `10000` | `10000` |
| `MONGODB_URL` | `mongodb+srv://.../boardgame_prod?...` | `mongodb+srv://.../boardgame_dev?...` |
| `FRONTEND_URL` | `https://admin.homeboard.fun` | `https://dev-admin.homeboard.fun` |
| `RESEND_API_KEY` | *(Key Resend thật)* | *(Key Resend thật)* |

### 4.2. Frontend Admin (Vercel)

| Tên biến | Môi trường PROD (`prod` branch) | Môi trường DEV (`dev` branch) |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `https://api.homeboard.fun` | `https://dev-api.homeboard.fun` |
| `NEXT_PUBLIC_APP_ENV` | `production` | `development` |

---

## 5. Checklist Trước Khi Triển Khai Tính Năng (Deployment Checklist)

Mỗi khi phát hành tính năng mới từ `dev` lên `prod`:

- [ ] 1. Toàn bộ unit test và `next build` trên local chạy thành công không có lỗi.
- [ ] 2. Đã kiểm thử tính năng hoạt động trơn tru trên `https://dev-admin.homeboard.fun` kết nối `https://dev-api.homeboard.fun`.
- [ ] 3. Đã đối chiếu các biến môi trường mới và thêm vào Render PROD / Vercel PROD.
- [ ] 4. Không có dữ liệu migration nào làm thay đổi schema của các match lịch sử trên `boardgame_prod`.
- [ ] 5. Tạo PR từ `dev` vào `prod` với mô tả rõ ràng WHAT / HOW.
- [ ] 6. Sau khi merge, kiểm tra `curl -Is https://api.homeboard.fun/health` và `https://admin.homeboard.fun` để xác nhận trạng thái `HTTP 200`.
