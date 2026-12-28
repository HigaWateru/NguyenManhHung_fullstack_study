# Hướng Dẫn Dữ Liệu Demo & Kịch Bản Kiểm Thử (`Demo Seed & QA Guide`)

Bộ dữ liệu kiểm thử được đồng bộ thống nhất giữa **PostgreSQL/Supabase (`6 Schemas`)** và **Frontend Demo (`http://localhost:5173`)** dựa trên đặc tả [SRS.md](./SRS.md) và 15 chuyên đề trong [`knowledge-base/`](../knowledge-base/).

---

## 1. Danh Sách Tài Khoản & Mã Mời Kiểm Thử

### A. Tài khoản Đăng nhập (`auth.users` & `authService.ts`)

| Vai trò | Email | Mật khẩu | Tình trạng Onboarding / Tổ chức | Mục đích QA |
| :--- | :--- | :--- | :--- | :--- |
| **`ROLE_LEARNER`** | `learner@fullstack.local` | `Study@2026` | Đã cấu hình mục tiêu (`Fullstack Engineer`) trong SQL | Kiểm thử luồng học khóa ôn, Web IDE, Judge0, Phỏng vấn AI & Flashcards |
| **`ROLE_LEARNER`** | `fresh.learner@fullstack.local` | `Study@2026` | Chưa xong Onboarding (`onboarding_completed = false`) | Kiểm thử màn hình Onboarding lần đầu đăng nhập (chọn Vị trí & Ngôn ngữ) |
| **`ROLE_RECRUITER`** | `hr@vietfin.vn` | `Recruiter@2026` | Thuộc `VietFin Tech` (`VERIFIED`) | Kiểm thử Cổng Nhà tuyển dụng, soạn bộ đề mới & cập nhật vòng HR |
| **`ROLE_ADMIN`** | `admin@fullstack.local` | `Admin@2026` | Quản trị hệ thống | Kiểm thử quyền đồng bộ Knowledge Base & duyệt công ty `PENDING` (`NovaCommerce`) |

> **Lưu ý chế độ Frontend Demo (`http://localhost:5173`):** Trên trang đăng nhập [`AuthPage.tsx`](../frontend/src/pages/AuthPage.tsx) có sẵn 3 nút điền nhanh (`Người học`, `Nhà tuyển dụng`, `Quản trị viên`) để chuyển đổi nhanh giữa 3 giao diện ngay trên cổng `5173`. Khi `VITE_USE_BACKEND_AUTH=false` (mặc định), trạng thái Onboarding được lưu theo tài khoản trong `localStorage` (`fs_learner_onboarding_v1_<userId>`). Nếu muốn kiểm thử lại Onboarding cho cùng tài khoản vừa dùng, bạn có thể nhấn **`Đổi mục tiêu`** trên trang `Khóa ôn` hoặc xóa key tương ứng trong `Application -> Local Storage`.

### B. Mã mời Phỏng vấn Riêng tư (`PRIVATE_INVITE`)

| Mã mời (`invite_token`) | Bộ đề | Doanh nghiệp | Trạng thái QA |
| :--- | :--- | :--- | :--- |
| `INV-FINTECH-2026` | Vòng Sàng Lọc Backend Java Senior | ApexPay Securities | **Hợp lệ (Active)** — mở thẳng phòng thi Strict Mode |
| `INV-VIETFIN-SENIOR` | Vòng Sàng Lọc Tech Lead Java & Kafka Outbox | VietFin Tech | **Hợp lệ (Active)** — kiểm thử đề System Design + Outbox |
| `INV-EXPIRED-2025` | Đề mẫu đã hết hạn *(chỉ có trong SQL)* | ApexPay Securities | **Hết hạn (`EXPIRED`)** — kiểm thử negative case khi nối Backend |

---

## 2. Bản Đồ Dữ Liệu Seed Hiện Có

1. **Khóa ôn tập (`20 Khóa ôn`):**
   - **16 khóa cốt lõi (`CORE`)** hiện trong `Khóa ôn`:
     - *Theo vị trí (`ROLE` — 12 khóa):* phủ đủ **4 cấp độ (`Fresher`, `Junior`, `Middle`, `Senior`) × 3 vị trí (`Backend Engineer`, `Frontend Engineer`, `Fullstack Engineer`)**.
     - *Theo ngôn ngữ (`LANGUAGE` — 4 khóa):* `lang-java-spring`, `lang-typescript-react`, `lang-postgresql-sql`, `lang-devops-cicd`.
   - **3 khóa Doanh nghiệp chủ động công khai (`COMPANY_PUBLIC`):** *VietFin Tech (Backend Middle)*, *CloudScale Labs (Frontend Junior -> Middle)* và *NovaCommerce (Fullstack Fresher -> Junior)* hiển thị ở mục *"Khóa ôn công khai từ doanh nghiệp"*.
   - **1 khóa Doanh nghiệp nội bộ (`COMPANY_PRIVATE`):** *ApexPay Securities* bị ẩn khỏi danh mục `Khóa ôn` công khai theo đúng đặc tả `FR-04`.
2. **Học liệu Knowledge Base (`11 bài` ở Frontend Fallback / `15 bài` đầy đủ trong SQL `content.lessons`):** Trải rộng đủ 7 chuyên đề (`1-Frontend` đến `7-AI-Integration`), mỗi bài có phân cấp `Beginner`, `Intermediate`, `Advanced`, `Expert`, starter code mẫu, checklist và câu hỏi Active Recall.
3. **Ngân hàng Đề thi (`7 Bộ đề`):**
   - `PUBLIC_CHALLENGE`: VietFin Tech (Java 21), CloudScale Labs (TypeScript/React).
   - `COMMUNITY_PACK`: JPA N+1 Select, PostgreSQL Indexing/MVCC, Docker & CI/CD DevOps.
   - `PRIVATE_INVITE`: ApexPay Securities (`INV-FINTECH-2026`), VietFin Tech Lead (`INV-VIETFIN-SENIOR`).
4. **Ôn tập & Tiến độ (`progress`):** 8 thẻ Flashcard SM-2 phủ đủ Frontend, Backend, Locking, Indexing, Outbox Pattern, Docker Multi-stage và AI Tool Guardrails, cùng dữ liệu lịch sử phỏng vấn & danh sách ứng viên cho Recruiter Dashboard.

---

## 3. Hướng Dẫn Nạp Seed SQL Vào Database

### Cách 1: Nạp tự động trên Docker PostgreSQL Local (`localhost:5433`)
File [`docker-compose.yml`](../docker-compose.yml) đã mount sẵn [`docker/postgres/init.sql`](../docker/postgres/init.sql) và [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) vào `/docker-entrypoint-initdb.d/`.
- Nếu khởi tạo container lần đầu: chỉ cần chạy `docker compose up -d postgres-pgvector`.
- Nếu container đã tồn tại từ trước và muốn nạp thủ công vào DB đang chạy (an toàn nhờ `ON CONFLICT DO NOTHING`):

```powershell
Get-Content .\docker\postgres\seed_demo.sql -Raw | docker exec -i fullstack-postgres-pgvector psql -U postgres -d fullstack_study
```

### Cách 2: Nạp trên Supabase (Cloud PostgreSQL)
Mở **Supabase Dashboard -> SQL Editor**, dán toàn bộ nội dung file [`supabase/seed_demo.sql`](../supabase/seed_demo.sql) rồi nhấn **Run**. Script tự tạo extension `vector`/`pgcrypto`, 6 schemas (`auth`, `content`, `sandbox`, `progress`, `media`, `interview`) và chèn toàn bộ dữ liệu mẫu.

---

## 4. Kịch Bản Kiểm Thử Đầu-Cuối (9 Test Flows)

1. **Đăng nhập, Hồ sơ & Giao diện Sáng/Tối:** Đăng nhập bằng `learner@fullstack.local` / `Study@2026` -> kiểm tra Avatar góc phải mở popover hiển thị thông tin người dùng (không hiển thị token), thử đổi giao diện `Sáng` / `Tối` trên thanh Navbar và chọn *Đổi mục tiêu ôn tập* (`Fresher`/`Junior`/`Middle`/`Senior`).
2. **Onboarding Lần Đầu:** Chọn *Vị trí (`Backend Engineer`)* + *Ngôn ngữ (`Java 21`, `Docker & CI/CD`)* + *Cấp độ (`Middle`)* -> xác nhận bộ đếm *"Có X khóa ôn cốt lõi khớp với lựa chọn"* cập nhật đúng rồi bấm *Lưu mục tiêu và vào học*.
3. **Lọc Khóa ôn & Quy tắc Ẩn Khóa Riêng tư:** Tại tab `Khóa ôn`, kiểm tra tab `Đề xuất cho bạn`, `Theo vị trí`, `Theo ngôn ngữ`; xác nhận **không** có tab `Theo công ty`, mục công khai chỉ hiện VietFin Tech & CloudScale Labs, còn ApexPay Securities bị ẩn.
4. **Course Player & Sidebar Bài ôn:** Mở *Ôn tập Backend Java Engineer* -> kiểm tra Sidebar bên phải gõ tìm kiếm `"OpenFeign"`, đóng/mở chương, chuyển từ `1.1 Bài đọc` (có khung Video chờ thêm + Markdown filter `Beginner -> Expert`) sang `1.2 Bài tập 1` và `1.3 Bài tập 2`.
5. **Chạy Code & Auto-Grader trên Web IDE:** Tại bài tập Web IDE, bấm **`Chạy Judge0 và chấm bài`** -> kiểm tra log Console `Accepted (4/4 test cases)`, Checklist đổi dấu xanh và Sidebar tự động đánh dấu `✓` cho bài tập đó.
6. **Điều hướng Bottom Bar:** Dùng nút `← Bài trước` / `Bài tiếp theo →` dưới đáy màn hình và nút `Ẩn/Mở danh sách bài` để kiểm tra phản hồi bố cục.
7. **Phỏng vấn AI Live Coding & Đẩy Scorecard:** Vào `Ngân hàng đề`, nhập mã `INV-FINTECH-2026` hoặc `INV-VIETFIN-SENIOR` -> bấm **`Nhờ AI chấm code IDE`** -> bấm **`Kết thúc và chấm điểm`** -> kiểm tra Structured Scorecard, mở bài học KB từ mục Knowledge Gaps và bấm **`Đẩy câu yếu sang Flashcards SM-2`**.
8. **Recruiter Portal & Admin Console trên cổng `:5173`:**
   - Đăng nhập bằng `hr@vietfin.vn` / `Recruiter@2026` (hoặc bấm nút **Nhà tuyển dụng**) -> kiểm tra **Recruiter Portal (`frontend/src/recruiter/`)**: điều chỉnh trọng số 5 trục `FR-18B` (tổng 100%) gửi duyệt Admin, tạo bộ đề `PRIVATE_INVITE`, phát hành mã mời `INV-*`, xem Rubric/Code Snapshot ứng viên và lưu trạng thái HR (`INTERVIEW_NEXT`).
   - Đăng nhập bằng `admin@fullstack.local` / `Admin@2026` (hoặc bấm nút **Quản trị viên**) -> kiểm tra **Admin Console (`frontend/src/admin/`)**: phân quyền/khóa user, duyệt doanh nghiệp & duyệt tiêu chí `FR-18B` tại trang `Duyệt Doanh nghiệp & FR-18B`, chỉnh sửa khóa ôn/bài học và kiểm tra `AuditLogsPage`. Cả 2 vai trò đều có nút **`Xem giao diện Người học`** dưới rail trái và mục quay lại trong `LeftNavDrawer`.
9. **Diễn đàn Thảo luận Cộng đồng trên cả 3 vai trò (`FR-29`, Demo cục bộ `localStorage`):**
   - *Người học:* Mở menu trái -> **`Diễn đàn cộng đồng`** -> lọc theo chủ đề / thẻ `#hashtag`, mở khung đăng bài mới (thử đính kèm đoạn mã nguồn và chọn *Đăng ẩn danh*), bấm *Thích*, *Lưu bài* và gửi bình luận / trả lời lồng nhau.
   - *Nhà tuyển dụng:* Chuyển sang tài khoản `hr@vietfin.vn` -> vào mục **`Diễn đàn thảo luận`** -> kiểm tra bài viết vừa đăng đã đồng bộ qua `localStorage`, gửi bình luận phản hồi kèm nhãn công ty *VietFin Tech*.
   - *Quản trị viên:* Chuyển sang tài khoản `admin@fullstack.local` -> vào mục **`Kiểm duyệt Diễn đàn`** -> thử bấm **`Ghim bài`** hoặc **`Ẩn kiểm duyệt`**, sau đó quay lại giao diện Người học xác nhận bài đã được ghim lên đầu hoặc ẩn khỏi bảng tin công khai.
