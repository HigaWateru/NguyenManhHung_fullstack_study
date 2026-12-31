# Hướng Dẫn Dữ Liệu Demo & Kịch Bản Kiểm Thử (`Demo Seed & QA Guide`)

Tài liệu này mô tả đầy đủ 2 chế độ vận hành, danh sách tài khoản QA, bản đồ dữ liệu trên 6 schemas PostgreSQL/Supabase, cách nạp SQL seed và **10 kịch bản kiểm thử đầu-cuối (End-to-End)** cho **Fullstack Study, Lab IDE & AI Mock Interview Platform**.

---

## 1. Hai Chế Độ Vận Hành Frontend (`http://localhost:5173`)

Cấu hình nằm tại `frontend/.env` (tạo từ `frontend/.env.example`):

| Chế độ | Giá trị `VITE_USE_BACKEND_AUTH` | Nơi lưu dữ liệu | Ghi chú khi kiểm thử |
| :--- | :---: | :--- | :--- |
| **Chế độ Kết nối Backend thật** *(khuyên dùng)* | `true` | PostgreSQL `:5433` / Supabase (hoặc H2 khi Docker DB tắt) | Mọi thay đổi ở Cổng Quản trị (Khóa ôn, Bài đọc, Liên kết bài đọc <-> khóa ôn, Tài khoản, Duyệt doanh nghiệp, Audit Logs) lưu bền vững trên DB và hiển thị ngay cho Người học. |
| **Chế độ Demo cục bộ** | `false` | `localStorage` trình duyệt | Không cần bật Backend. Dữ liệu chỉnh sửa Khóa ôn/Bài đọc được lưu tại `fs_admin_cms_courses_v1` & `fs_admin_cms_lessons_v1`, giữ nguyên sau khi đăng xuất/đăng nhập lại và phản ánh sang giao diện Người học trên cùng trình duyệt. |

> **Mẹo kiểm tra nhanh chế độ lưu trong Admin Console:** Nhìn dòng phụ ngay dưới tiêu đề **ADMIN CONSOLE** ở thanh bên trái (`Đồng bộ Backend DB` hoặc `Lưu cục bộ Demo`).

---

## 2. Tài Khoản QA & Mã Mời Phỏng Vấn Mẫu

### A. Tài khoản đăng nhập (`auth.users` & `authService.ts`)

| Vai trò | Email | Mật khẩu | Trạng thái / Doanh nghiệp | Mục đích QA |
| :--- | :--- | :--- | :--- | :--- |
| **Người học** | `learner@fullstack.local` | `Study@2026` | Đã hoàn thành Onboarding (`Fullstack Engineer`) | Học khóa ôn, Web IDE, Judge0/SQL/PTY, Phỏng vấn AI, Flashcards SM-2 |
| **Người học (mới)** | `fresh.learner@fullstack.local` | `Study@2026` | Chưa xong Onboarding (`onboarding_completed = false`) | Kiểm thử chọn Vị trí, Ngôn ngữ & Cấp độ lần đầu đăng nhập |
| **Nhà tuyển dụng** | `hr@vietfin.vn` | `Recruiter@2026` | `VietFin Tech` (`VERIFIED`) | Cổng Nhà tuyển dụng, tạo bộ đề, mã mời & xem kết quả ứng viên |
| **Nhà tuyển dụng (chờ duyệt)** | `talent@cloudscale.io` | `Recruiter@2026` | `CloudScale Labs` (`PENDING` — seed Backend) | Kiểm thử hàng đợi duyệt doanh nghiệp & tiêu chí tuyển dụng trên Cổng Quản trị |
| **Quản trị viên** | `admin@fullstack.local` | `Admin@2026` | Toàn quyền Cổng Quản trị (`:5173`) | Quản lý tài khoản/RBAC, duyệt công ty & tiêu chí, CRUD Khóa ôn & Bài đọc gắn trực tiếp vào khóa |

> Trên [`AuthPage.tsx`](../frontend/src/pages/AuthPage.tsx) có sẵn 3 nút điền nhanh (`Người học`, `Nhà tuyển dụng`, `Quản trị viên`). Nếu muốn kiểm thử lại Onboarding cho cùng tài khoản, bấm **Đổi mục tiêu** tại trang `Khóa ôn` hoặc xóa key `fs_learner_onboarding_v1_<userId>` trong `Local Storage`.

### B. Mã mời Phỏng vấn Riêng tư (`PRIVATE_INVITE`)

| Mã mời | Bộ đề | Doanh nghiệp | Trạng thái |
| :--- | :--- | :--- | :--- |
| `INV-FINTECH-2026` | Vòng Sàng Lọc Backend Java Senior | ApexPay Securities | Hợp lệ (Active) |
| `INV-VIETFIN-SENIOR` | Vòng Sàng Lọc Tech Lead Java & Kafka Outbox | VietFin Tech | Hợp lệ (Active) |
| `INV-EXPIRED-2025` | Đề mẫu đã hết hạn *(SQL seed)* | ApexPay Securities | Hết hạn (`EXPIRED`) |

---

## 3. Bản Đồ Dữ Liệu Seed (`6 Schemas`)

| Schema | Bảng chính | Dữ liệu seed hiện có |
| :--- | :--- | :--- |
| **`auth`** | `users`, `learner_preferences`, `companies`, `oauth2_accounts`, `refresh_tokens`, `admin_audit_logs` | 5 tài khoản QA, `VietFin Tech` (`VERIFIED`), `CloudScale Labs` (`PENDING`), 2 bản ghi `admin_audit_logs` khởi đầu |
| **`content`** | `tracks`, `courses`, `study_courses`, `lessons`, `lesson_exercises`, `kb_chunks` | 7 chuyên đề, 20 khóa ôn (**16 khóa hệ thống `CORE`**: 12 `ROLE` + 4 `LANGUAGE`; **2 khóa `COMPANY_PUBLIC` đã duyệt**: `VietFin Tech`, `CloudScale Labs`; **1 khóa `COMPANY_PUBLIC` chờ duyệt**: `NovaCommerce` `PENDING_REVIEW`/`DRAFT`; **1 khóa `COMPANY_PRIVATE`**: `ApexPay Securities`), 15 bài học nền, 21 bài tập (Judge0 Java/TS/JS/SQL & DevOps PTY) |
| **`sandbox`** | `sandbox_sessions`, `sandbox_executions` | Tạo động khi người học mở Web IDE hoặc chạy bài tập |
| **`progress`** | `user_lesson_progress`, `study_notes`, `flashcards` | Tự khởi tạo 6 thẻ SM-2 mẫu cho tài khoản mới; SQL seed gồm 8 thẻ mẫu |
| **`media`** | `lesson_videos` | Metadata / URL video bài giảng (`COMING_SOON` / `READY`) |
| **`interview`** | `interview_sessions`, `interview_messages`, `interview_evaluations`, `company_hiring_profiles`, `user_career_readiness` | 7 hồ sơ tiêu chí tuyển dụng (4 `APPROVED` công khai, 1 nội bộ ẩn, 2 `PENDING_REVIEW` chờ Admin duyệt: `hp-cloudscale-fs-pending`, `hp-novapay-be-pending`) |

---

## 4. Hướng Dẫn Nạp SQL Seed

### Cách 1: Docker PostgreSQL Local (`localhost:5433`)
- Khi tạo container **lần đầu**, [`docker-compose.yml`](../docker-compose.yml) tự chạy [`docker/postgres/init.sql`](../docker/postgres/init.sql) và [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql).
- Khi container **đã tồn tại** và muốn cập nhật schema/seed mới nhất (an toàn nhờ `IF NOT EXISTS` và `ON CONFLICT DO NOTHING`):

```powershell
Get-Content .\docker\postgres\init.sql -Raw | docker exec -i fullstack-postgres-pgvector psql -U postgres -d fullstack_study
Get-Content .\docker\postgres\seed_demo.sql -Raw | docker exec -i fullstack-postgres-pgvector psql -U postgres -d fullstack_study
```

- Nếu muốn xóa dữ liệu cũ để khởi tạo sạch hoàn toàn từ đầu:

```powershell
docker compose down -v
docker compose up -d postgres-pgvector
```

### Cách 2: Supabase Cloud PostgreSQL
1. Mở **Supabase Dashboard -> SQL Editor**.
2. Dán toàn bộ nội dung file [`supabase/seed_demo.sql`](../supabase/seed_demo.sql) rồi bấm **Run**.

---

## 5. Mười Kịch Bản Kiểm Thử Đầu-Cuối (QA Flows)

1. **Đăng nhập, Hồ sơ & Giao diện Sáng/Tối:**
   - Đăng nhập `learner@fullstack.local` / `Study@2026`. Mở popover Avatar (chỉ hiện thông tin hồ sơ, không lộ token), đổi theme `Sáng`/`Tối`, thử tải ảnh đại diện Cloudinary (nếu đã cấu hình `.env`) và tab *Đặt mật khẩu cục bộ* với tài khoản OAuth2.
2. **Onboarding lần đầu:**
   - Đăng nhập `fresh.learner@fullstack.local` / `Study@2026`, chọn Vị trí, Ngôn ngữ & Cấp độ -> kiểm tra số lượng khóa ôn phù hợp cập nhật theo thời gian thực -> bấm lưu để vào `Khóa ôn`.
3. **Danh mục Khóa ôn & Quy tắc ẩn khóa nội bộ:**
   - Kiểm tra chỉ có các bộ lọc `Đề xuất cho bạn`, `Tất cả`, `Theo vị trí`, `Theo ngôn ngữ` (không có bộ lọc chung theo Công ty). Khóa `COMPANY_PUBLIC` hiện trong mục riêng, khóa `COMPANY_PRIVATE` (`ApexPay Securities`) và khóa `DRAFT`/`ARCHIVED` bị ẩn hoàn toàn.
4. **Admin tạo/sửa Bài đọc bằng Monaco IDE, gắn trực tiếp vào Khóa học hệ thống & kiểm chứng Người học thấy ngay:**
   - Đăng nhập `admin@fullstack.local` / `Admin@2026` -> vào **Biên soạn Bài học**.
   - Bấm **+ Tạo mới** (hoặc chọn bài sẵn có), nhập tiêu đề, `slug`, chuyên đề, soạn Markdown bằng **Monaco Editor** (bên phải xem trước bằng `IdeCodeViewer` chuẩn Dark IDE), chuyển sang tab **Bài tập Web IDE** để thử chỉnh `starterFiles` trên chính **Monaco `IdeCodeEditor`** của người học.
   - Tại khung **Gắn bài đọc vào khóa học hệ thống**, tích chọn 1 hoặc nhiều khóa hệ thống (khóa doanh nghiệp không xuất hiện tại đây).
   - Bấm **Lưu bài học** -> xác nhận huy hiệu trên thẻ bài đổi thành `X khóa ôn` và bản ghi mới xuất hiện trong **Nhật ký Hoạt động** (Before/After JSON Snapshot hiển thị chuẩn Dark IDE).
   - **Đăng xuất rồi đăng nhập lại Admin:** xác nhận bài đọc vừa tạo/sửa và các khóa đã gắn **vẫn được lưu nguyên vẹn**.
   - Bấm **Xem giao diện Người học** (hoặc đăng xuất, đăng nhập bằng `learner@fullstack.local`) -> mở khóa ôn đã gắn -> xác nhận bài đọc mới hiển thị trong Sidebar bên phải kèm đúng tiêu đề, Markdown (`IdeCodeViewer`) và Video URL.
   - Vào **Khóa học hệ thống**: xác nhận chỉ quản lý khóa hệ thống (`ROLE`/`LANGUAGE`); nếu có khóa `COMPANY_PUBLIC` đang chờ duyệt sẽ hiện lối tắt **`Mở hàng đợi duyệt`** dẫn sang mục **Kiểm duyệt Doanh nghiệp**.
5. **Admin Quản lý Tài khoản & Bảo vệ Quản trị viên cuối cùng:**
   - Vào **Tài khoản & Phân quyền**: thử tự hạ quyền hoặc tự khóa chính tài khoản `admin@fullstack.local` -> hệ thống từ chối (`403`).
   - Tạm khóa `learner@fullstack.local` (nhập lý do >= 5 ký tự) -> đăng nhập thử bằng tài khoản đó báo `423 Locked`; mở khóa lại -> đăng nhập bình thường. Thử **Ép đăng xuất** và kiểm tra `Nhật ký Hoạt động` có đầy đủ Before/After Snapshot.
6. **Admin Kiểm duyệt Doanh nghiệp (3 Tab B2B tập trung — Phương án A):**
   - Vào **Kiểm duyệt Doanh nghiệp**, kiểm tra đủ 3 tab:
     - **Tab 1 — Xác minh Doanh nghiệp:** duyệt `CloudScale Labs` / `NovaCommerce` (`PENDING` -> `VERIFIED`).
     - **Tab 2 — Tiêu chí Tuyển dụng:** duyệt `hp-cloudscale-fs-pending` / `hp-novapay-be-pending` (`PENDING_REVIEW` -> `APPROVED`).
     - **Tab 3 — Khóa học Doanh nghiệp:** chỉ hiện khóa **`COMPANY_PUBLIC`** (khóa nội bộ `COMPANY_PRIVATE` do doanh nghiệp tự chốt). Bấm **`Xem trước nội dung`** để đọc trước **Bài đọc Markdown** + **Bài tập IDE (`IdeCodeViewer`) & Quiz** của từng bài, sau đó thử **`Phê duyệt công khai`** (khóa `NovaCommerce` hiện ngay cho người học) hoặc **`Thu hồi / Tạm ẩn`** / **`Từ chối`** (khóa bị ẩn ngay).
7. **Phòng học Course Player & Thực hành Web IDE:**
   - Mở khóa *Ôn tập Backend Java Engineer*, thử kéo giãn độ rộng Sidebar bài học (`260px–480px`), lọc cấp độ `Beginner -> Expert` ở bài đọc, chuyển sang bài tập IDE và chạy **Judge0 / Java 21 / SQL** hoặc **DevOps PTY Terminal (`xterm.js`)**; kiểm tra chấm checklist và tự đánh dấu `✓`.
8. **Phỏng vấn AI 2 Chế độ (`Đánh máy` & `Giọng nói`):**
   - Vào `Phỏng vấn AI`, chọn chế độ Đánh máy hoặc Giọng nói (khi đã bật `.\scripts\init-local-ai.ps1` cho Faster-Whisper `:8000` & Piper TTS `:8002` và cấu hình `GEMINI_API_KEY` trong `.env`), hoàn thành phiên để xem Scorecard, đánh giá mức độ phù hợp cá nhân (`OWNER_ONLY`), đẩy câu yếu sang Flashcards SM-2 và xem lại lịch sử tại `Tiến độ`.
9. **Cổng Nhà tuyển dụng (`frontend/src/recruiter/`):**
   - Đăng nhập `hr@vietfin.vn` / `Recruiter@2026` -> kiểm tra 6 tab: chỉnh tiêu chí tuyển dụng (tổng 5 trọng số = `100%`), tạo bộ đề `PRIVATE_INVITE`, phát hành mã mời `INV-*`, xem báo cáo ứng viên (không lộ dữ liệu tự luyện cá nhân).
10. **Diễn đàn Thảo luận Cộng đồng & Trung tâm Thông báo:**
    - Mở **Diễn đàn cộng đồng**, đăng bài có code snippet & `#hashtag`, trả lời bình luận lồng nhau `@mention`, kiểm tra cột phải *Bình luận của cá nhân*. Dùng tài khoản Admin thử *Ghim bài / Ẩn kiểm duyệt*, và kiểm tra icon Chuông thông báo (lọc *Tất cả / Chưa đọc*, *Đánh dấu tất cả đã đọc*).
