# Luồng Nghiệp Vụ Toàn Diện (Business Flows & System Processes)

> **Dự án**: Board Game Scoring Platform  
> **Phạm vi tài liệu**: Mô tả từng bước các luồng nghiệp vụ thực tế của người dùng và hệ thống từ góc nhìn Business & Technical.

---

## 1. Luồng Xác Thực & Chọn Không Gian Nhóm (Auth & Group Context Flow)

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant Web as Next.js Web App
    participant API as Express API Server
    participant DB as MongoDB Atlas

    User->>Web: Nhập Email/Password hoặc Đăng nhập Google
    Web->>API: POST /api/v1/auth/login
    API->>DB: Kiểm tra tài khoản trong collection `users`
    DB-->>API: Trả về thông tin User
    API->>DB: Tìm các nhóm User đã tham gia (`groupmembers`)
    DB-->>API: Danh sách Groups
    API-->>Web: Trả về JWT Token + Danh sách nhóm (active_group_id)
    Web->>Web: Lưu token & set active_group_id vào GroupContext
    Web-->>User: Điều hướng trực tiếp vào /dashboard của Nhóm đang chọn
```

* **Luồng đăng ký tài khoản công khai (`/login?mode=register`)**:
  - Khách truy cập từ Thư viện Game (`/games`, `/games/[slug]`) có thể chọn **Đăng ký** để mở form tạo tài khoản mới.
  - Endpoint `POST /api/v1/auth/register` kiểm tra định dạng Email, độ dài mật khẩu (`>= 6` ký tự), giới hạn tốc độ (`authLimiter` chống spam), luôn gán cứng quyền `USER`, tự động gửi email chào mừng bất đồng bộ qua Gmail API (không kèm mật khẩu plain-text) và trả về JWT `token` để đăng nhập thẳng vào `/dashboard`.
  - Người dùng mới chưa tham gia nhóm nào sẽ không tự động bị gán vào dữ liệu CLB Homefun (`GET /api/v1/groups/my-groups` trả về `[]` và middleware chặn `403` nếu không phải thành viên); giao diện Dashboard hiển thị màn hình Onboarding hướng dẫn **Tạo nhóm riêng** hoặc **Nhập mã mời tham gia nhóm**.
* **Xử lý khi đổi nhóm (Group Switcher) & Đăng xuất**:
  - Khi người dùng bấm chọn nhóm khác trên thanh Header, `GroupProvider` cập nhật ID nhóm mới vào `localStorage` (`active_group_id`).
  - Mọi request API tiếp theo tự động đính kèm Header `X-Group-Id: <id-nhóm-mới>`.
  - Backend middleware `requireGroupContext` sẽ cô lập hoàn toàn dữ liệu, chỉ trả về matches và stats của đúng nhóm đó.
  - Khi người dùng đăng xuất hoặc phiên hết hạn (`401`), client xóa sạch `token`, `user`, `active_group_id` trong `localStorage` và xóa bộ nhớ đệm React Query (`queryClient.clear()`) để không lưu nhầm ngữ cảnh nhóm cũ cho người dùng tiếp theo.

---

## 2. Luồng Quản Lý Nhóm & Thành Viên Ảo (Virtual Player & Link Account Flow)

```mermaid
flowchart TD
    Start(["Bắt đầu: Buổi chơi Board Game"]) --> CheckMember{"Bạn chơi mới có tài khoản chưa?"}
    
    CheckMember -- "Đã có tài khoản" --> JoinByCode["Nhập mã mời nhóm (Invite Code)<br>hoặc quét QR Code"]
    JoinByCode --> AddRealMember["Hệ thống tạo GroupMember chính thức<br>(role: MEMBER, is_virtual: false)"]
    
    CheckMember -- "Chưa có tài khoản (Chơi ké)" --> CreateVirtual["Admin tạo 'Người chơi ảo'<br>(Chỉ cần gõ tên: 'Huy bạn Nam')"]
    CreateVirtual --> AddVirtualMember["Hệ thống tạo GroupMember ảo<br>(role: MEMBER, is_virtual: true, user_id: null)"]
    
    AddRealMember --> PlayMatch["Tiến hành chơi game & ghi điểm bình thường"]
    AddVirtualMember --> PlayMatch

    PlayMatch --> Later{"Sau này bạn chơi mới tự tạo tài khoản?"}
    Later -- "Có" --> LinkAccount["Admin bấm 'Liên kết tài khoản'<br>chọn User mới gán vào Profile ảo cũ"]
    LinkAccount --> MergeHistory["Toàn bộ lịch sử điểm số & ván đấu cũ<br>tự động chuyển sang tài khoản thật!"]
```

---

## 3. Luồng Tạo Trận Đấu & Ghi Điểm Động (Match Creation & Scoring Engine Flow)

Hệ thống hỗ trợ 3 cơ chế tính điểm khác biệt phù hợp với mọi thể loại board game trên thị trường:

```mermaid
flowchart TD
    Step1["1. Chọn Board Game từ Tủ Game của Nhóm"] --> Step2["2. Chọn người tham gia ván đấu (Member hoặc Virtual Player)"]
    Step2 --> Step3["3. Chọn Phe Phái / Nhân Vật / Màu Sắc (Faction - nếu có)"]
    Step3 --> ScoringTypeBranch{"Loại hình tính điểm<br>(Scoring Type)?"}

    ScoringTypeBranch -- "COLUMN_BASED<br>(Catan, 7 Wonders, Wingspan)" --> ColFlow["Giao diện bảng nhiều cột điểm:<br>• Điểm công trình<br>• Điểm tài nguyên<br>• Điểm thẻ thưởng<br>=> Tự động tính tổng = Sum(Cột)"]
    
    ScoringTypeBranch -- "WINNER_ONLY<br>(Avalon, Ma Sói, Bang!)" --> WinFlow["Giao diện chọn Phe Thắng:<br>• Phe Dân Làng / Phe Sói<br>• Checkbox thắng/thua trực tiếp<br>=> Không cần tính điểm số"]

    ScoringTypeBranch -- "TOTAL_SCORE_ONLY<br>(Splendor, Carcassonne)" --> TotalFlow["Giao diện nhập 1 ô điểm tổng:<br>• Gõ trực tiếp điểm số cuối cùng<br>=> Nhanh gọn 5 giây"]

    ColFlow --> FinalizeRank["Hệ thống tự động xếp Hạng (Rank 1..N):<br>• Xử lý đồng hạng (Tie-breaking)<br>• Đánh dấu is_winner cho Quán quân"]
    WinFlow --> FinalizeRank
    TotalFlow --> FinalizeRank

    FinalizeRank --> SaveMatch["Bấm 'Hoàn tất ván đấu'<br>• Lưu vào collection matches & matchplayers<br>• Tải ảnh chụp kỷ niệm lên Cloudflare R2<br>• Đẩy Job tính stats vào hàng đợi chạy ngầm"]
```

---

## 4. Luồng Xử Lý Ngầm & Cập Nhật Thống Kê (Background Worker & Stats Flow)

Để màn hình lưu ván đấu phản hồi tức thì (dưới 300ms), toàn bộ các tác vụ tính toán nặng được ủy thác cho Background Worker xử lý bất đồng bộ:

```mermaid
sequenceDiagram
    autonumber
    actor User as Người chơi
    participant API as API Server
    participant DB as MongoDB Atlas
    participant Worker as Background Worker
    participant Mail as SMTP Email Service

    User->>API: POST /api/v1/matches (Lưu kết quả ván đấu)
    API->>DB: Lưu Match & MatchPlayers
    API->>DB: Tạo Job `UPDATE_MATCH_STATS` và `SEND_MATCH_RESULT_EMAIL`
    API->>Worker: Đánh thức Worker tức thì qua `triggerWorker()`
    API-->>User: Trả về thành công 201 (Phản hồi < 300ms)

    Note over Worker: Worker xử lý ngầm trong Background
    Worker->>DB: Tính toán lại tổng ván chơi, tổng ván thắng, tỷ lệ thắng (Win Rate)
    Worker->>DB: Tính toán Bayesian Win Score = (wins + 1.25) / (total + 5)
    Worker->>DB: Cập nhật game sở trường, game chơi tệ nhất của từng User
    Worker->>DB: Cập nhật kỷ lục điểm số cao nhất của tựa Board Game
    Worker->>Mail: Gửi email bảng điểm đẹp mắt cho từng người chơi có email
    Worker->>DB: Đánh dấu Job status = 'completed'
```

---

## 5. Luồng Quản Lý Tủ Game Riêng Của Nhóm & Phê Duyệt Game (Group Collection & Approval Flow)

```mermaid
flowchart TD
    User["Chủ nhóm / Thành viên có quyền (Homefun)"] --> Choice{"Cách thêm game vào Tủ?"}
    
    Choice -- "Cách 1: Từ Thư viện mẫu (Global Catalog)" --> SearchGlobal["Tìm kiếm trong kho chung:<br>(Catan, Splendor, Bang!...)"]
    SearchGlobal --> OneClick["Bấm 'Thêm vào Tủ Game'<br>(Chỉ mất 1 chạm, thừa hưởng ảnh bìa & luật chuẩn)"]
    OneClick --> GroupLibrary["Tủ Game Của Nhóm sẵn sàng sử dụng"]

    Choice -- "Cách 2: Tạo game nhanh cho nhóm" --> QuickGame["Form đơn giản: Tên, Ảnh, Số người, Thời gian<br>Mặc định kiểu tính điểm TOTAL_SCORE_ONLY<br>(Không cần cấu hình cột điểm/phe phái)"]
    QuickGame --> GroupLibrary
    QuickGame --> PendingQueue["Gắn cờ approval_status = 'PENDING'<br>Chưa public lên Global Catalog & SEO"]

    PendingQueue --> AdminReview["System Admin (/dashboard/games):<br>Xem, chuẩn hóa tên/ảnh, gán thể loại & bổ sung luật SEO"]
    AdminReview --> Approve["Admin bấm 'Duyệt vào Thư viện chung'"]
    Approve --> GlobalCatalog["Chính thức lên Global Catalog & Trang SEO /games"]
```

* **Điểm đột phá**: Nhóm không cần chờ Admin duyệt mới được chơi! Nhóm có thể ghi điểm ngay lập tức với kiểu điểm tổng. Sau khi Admin duyệt và bổ sung thông tin chuẩn mực, game sẽ được làm giàu và đưa vào Kho Game mẫu cho toàn bộ cộng đồng sử dụng.

---

## 6. Luồng Khai Thác Lưu Lượng & Kiếm Tiền Bằng Google AdSense (Monetization Flow)

```mermaid
flowchart TD
    Visitor["Người dùng Internet tìm kiếm:<br>'Cách tính điểm Catan', 'Luật chơi Avalon'..."] --> GoogleSearch["Google Search Engine"]
    GoogleSearch --> PublicHub["Trang Public Game Hub<br>(/games, /games/[slug])<br>• SSR / SEO chuẩn Googlebot<br>• Nội dung phong phú, hướng dẫn chi tiết"]
    
    PublicHub --> AdSenseView["Hiển thị Google AdSense Banners<br>=> Tạo doanh thu quảng cáo (Ad Revenue)"]
    PublicHub --> CTA["Nút kêu gọi: 'Tạo nhóm tính điểm cho hội bạn của bạn'"]
    CTA --> RegisterUser["Đăng ký tài khoản mới & Tạo nhóm riêng"]
    RegisterUser --> AppUsage["Sử dụng ứng dụng ghi điểm hàng tuần<br>=> Quảng cáo banner chân trang không làm phiền người dùng"]
```
