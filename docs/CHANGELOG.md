# Nhật Ký Thay Đổi & Quyết Định Kiến Trúc (Changelog & ADR)

Tài liệu này theo dõi toàn bộ lịch sử thay đổi thiết kế và mã nguồn của dự án **Fullstack Study, Lab IDE & AI Mock Interview Platform** qua từng giai đoạn phát triển.

---

## [v0.12.0] - 2026-12-11 — Tách Cấu Trúc Frontend Theo `pages/`, `components/layout/`, `components/ide/` & Custom Hooks

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #12)
- File `frontend/src/App.tsx` đã tăng lên `1,651` dòng do gộp chung logic điều phối trang, Navbar/Avatar menu, Course Player, Split-Pane Resizer và toàn bộ Web IDE + Terminal.
- Cần phân tách theo mô hình `pages/` (từng màn hình nghiệp vụ), `components/layout/` (Navbar, AccountMenu, SplitWorkspaceLayout), `components/ide/` (tách đúng 5 vùng bố cục cụ thể của IDE) và `hooks/` để mã nguồn dễ đọc, dễ bảo trì và tái sử dụng giữa **Phòng học (`StudyPage`)** và **Phỏng vấn AI (`InterviewPage`)**.

### ✨ Các thành phần thêm mới & tái cấu trúc (Added / Refactored)
1. **Trang màn hình (`frontend/src/pages/`):**
   - Di chuyển [`AuthPage.tsx`](../frontend/src/pages/AuthPage.tsx) và [`OnboardingPage.tsx`](../frontend/src/pages/OnboardingPage.tsx) vào `pages/`.
   - Bổ sung [`CoursesPage.tsx`](../frontend/src/pages/CoursesPage.tsx), [`StudyPage.tsx`](../frontend/src/pages/StudyPage.tsx), [`InterviewPage.tsx`](../frontend/src/pages/InterviewPage.tsx), [`QuestionBankPage.tsx`](../frontend/src/pages/QuestionBankPage.tsx), [`ProgressPage.tsx`](../frontend/src/pages/ProgressPage.tsx) và [`ProfilePage.tsx`](../frontend/src/pages/ProfilePage.tsx).
2. **Phân tách Web IDE theo từng bố cục cụ thể (`frontend/src/components/ide/`):**
   - [`IdeToolbar.tsx`](../frontend/src/components/ide/IdeToolbar.tsx): Thanh công cụ trên cùng (tabs file đang mở, chọn ngôn ngữ Judge0, trạng thái lưu, nút Lưu & Chạy Judge0).
   - [`IdeFileExplorer.tsx`](../frontend/src/components/ide/IdeFileExplorer.tsx): Thanh cây thư mục bên trái (giữ `React.memo` cho `FileTreeItem` và form tạo file mới).
   - [`IdeCodeEditor.tsx`](../frontend/src/components/ide/IdeCodeEditor.tsx): Khung soạn thảo trung tâm (breadcrumb, đánh số dòng, lớp tô màu cú pháp + textarea đồng bộ cuộn, phím `Tab` và `Ctrl/Cmd+S`).
   - [`IdeTerminalPanel.tsx`](../frontend/src/components/ide/IdeTerminalPanel.tsx): Khung Terminal & Output phía dưới (thanh kéo dọc, tabs `Output & Terminal` / `stdin` / `Dịch vụ & Eureka`, dải metric Judge0).
   - [`ExercisePromptPane.tsx`](../frontend/src/components/ide/ExercisePromptPane.tsx): Cột trái đề bài tập & Auto-Grader Checklist trong Phòng học.
   - [`WebIdeWorkspace.tsx`](../frontend/src/components/ide/WebIdeWorkspace.tsx) & [`types.ts`](../frontend/src/components/ide/types.ts): Container ghép 4 vùng IDE + quy tắc `LAB_CHECK_RULES`.
3. **Bố cục dùng chung & Custom Hooks (`frontend/src/components/layout/`, `hooks/`):**
   - [`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx), [`AccountMenu.tsx`](../frontend/src/components/layout/AccountMenu.tsx), [`SplitWorkspaceLayout.tsx`](../frontend/src/components/layout/SplitWorkspaceLayout.tsx) và [`CoursePlayerFooter.tsx`](../frontend/src/components/CoursePlayerFooter.tsx).
   - [`useSplitPaneResize.ts`](../frontend/src/hooks/useSplitPaneResize.ts) và [`useIdeWorkspace.ts`](../frontend/src/hooks/useIdeWorkspace.ts).
- [`frontend/src/App.tsx`](../frontend/src/App.tsx) rút gọn từ `1,651` dòng xuống lớp điều phối cấp cao, giữ nguyên toàn bộ giao diện, phím tắt và hành vi nghiệp vụ.
- [`AGENTS.md`](../AGENTS.md): Cập nhật đường dẫn `OnboardingPage.tsx` sang `frontend/src/pages/`.

---

## [v0.11.0] - 2026-12-11 — Chế Độ Chạy Gộp 1 Lệnh `bootRun` Toàn Bộ Backend (Cổng `8080`, Bảo Toàn 8 Module Microservices)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #11)
- Trong quá trình phát triển và demo trên máy cá nhân, việc bật cùng lúc nhiều tiến trình Spring Boot (`eureka`, `config`, `gateway`, `auth`, `content`, `sandbox`, `progress`, `media`) tốn nhiều RAM (~3GB) và mất thời gian thao tác.
- Cần một điểm vào thống nhất cho phép chỉ chạy **`.\backend\gradlew.bat -p .\backend bootRun`** (hoặc `cd backend; .\gradlew.bat bootRun`) là khởi động đầy đủ Backend trên cổng **`8080`**, đồng thời giữ nguyên 8 module Microservices để vẫn có thể build/test/deploy tách service khi lên production.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Unified Backend Entrypoint (`backend/` root):**
   - [`FullstackBackendApplication.java`](../backend/src/main/java/com/study/fullstack/FullstackBackendApplication.java): Tổng hợp 5 business services (`auth`, `content`, `sandbox`, `progress`, `media`) + `common-lib` vào 1 JVM duy nhất, loại trừ `*ServiceApplication` qua `@ComponentScan.Filter` và cung cấp bean `@Primary ProgressServiceClient` gọi nội tuyến `ProgressRestController` (không phụ thuộc Eureka).
   - [`backend/src/main/resources/application.yml`](../backend/src/main/resources/application.yml): Cấu hình hợp nhất trên cổng `8080` (tắt Eureka/Config Server/Flyway mặc định khi chạy gộp, tương thích cả H2 PostgreSQL-mode lẫn PostgreSQL `:5433`/Supabase qua `${SUPABASE_DB_URL}`).
   - [`UnifiedBackendIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/UnifiedBackendIntegrationTest.java): Kiểm thử tích hợp toàn bộ 5 module trong 1 Spring Context (`auth` -> `content` -> `sandbox` -> `progress` -> `media`).
   - [`scripts/start-backend-dev.ps1`](../scripts/start-backend-dev.ps1): Script PowerShell tự phát hiện PostgreSQL `:5433` + `.env` rồi khởi chạy `:bootRun`.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`backend/build.gradle.kts`](../backend/build.gradle.kts): Bật `org.springframework.boot` cho root project, gộp dependencies các service nghiệp vụ, loại `application.yml` cục bộ khỏi plain `jar` của subproject để không đè cấu hình gốc, và thêm guard `gradle.taskGraph.whenReady` để `gradlew bootRun` chỉ chạy `:bootRun` ở root (vẫn chạy riêng được khi chỉ định `:auth-service:bootRun`).
- [`ContentRestController.java`](../backend/content-service/src/main/java/com/study/fullstack/content/controller/ContentRestController.java), [`SandboxRestController.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/controller/SandboxRestController.java), [`ProgressRestController.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/controller/ProgressRestController.java), [`MediaRestController.java`](../backend/media-service/src/main/java/com/study/fullstack/media/controller/MediaRestController.java): Chuẩn hóa `@CrossOrigin(originPatterns = {"http://localhost:*", "http://127.0.0.1:*"}, allowCredentials = "true")` để tương thích `fetch(..., { credentials: 'include' })` ở cả hai chế độ.
- [`SecurityConfig.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/config/SecurityConfig.java): Mở quyền truy cập catalog, sandbox, media và progress demo trên cổng `8080`, giữ bảo vệ RS256 Bearer JWT cho `/api/v1/auth/me`, `/api/v1/users/me/profile`, `/api/v1/users/me/password`, `/logout-all`, `/password/set`.
- [`AGENTS.md`](../AGENTS.md): Bổ sung hướng dẫn chạy chế độ Unified `:bootRun` song song với lệnh theo từng service.

---

## [v0.10.0] - 2026-12-11 — Kết Nối Frontend với Backend Auth (`auth-service` :8086 & `gateway-service` :8080)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #10)
- Chuyển luồng Đăng nhập, Đăng ký, làm mới phiên ngầm (`HttpOnly` Refresh Cookie Rotation), Đăng xuất và Chỉnh sửa Hồ sơ / Đổi mật khẩu trên Frontend từ chế độ demo cục bộ sang kết nối trực tiếp Backend `auth-service` (trực tiếp cổng `8086` hoặc qua API Gateway `8080`).
- Giải quyết xung đột định tuyến trên API Gateway khi `progress-service-route` trước đây bắt toàn bộ `/api/v1/users/me/**`, khiến `GET/PATCH /api/v1/users/me/profile` và `POST /api/v1/users/me/password` không tới được `auth-service`.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Endpoint Hồ sơ & Đổi mật khẩu trên `auth-service`:**
   - [`UserProfileRestController.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/controller/UserProfileRestController.java): Bổ sung `GET/PATCH /api/v1/users/me/profile` và `POST /api/v1/users/me/password` bảo vệ bằng RS256 Bearer JWT.
   - [`AuthDemoDataInitializer.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/config/AuthDemoDataInitializer.java): Tự động seed idempotent 4 tài khoản QA (`learner@fullstack.local`, `fresh.learner@fullstack.local`, `hr@vietfin.vn`, `admin@fullstack.local`) trong pha `SmartInitializingSingleton` trước khi Tomcat mở cổng.
2. **Cấu hình & Script Khởi chạy Dev:**
   - [`frontend/.env.example`](../frontend/.env.example) & `frontend/.env.local` (ignored by git): Bật `VITE_USE_BACKEND_AUTH=true` trỏ tới `:8080` và fallback `:8086`.
   - [`scripts/start-auth-dev.ps1`](../scripts/start-auth-dev.ps1): Script PowerShell tự phát hiện PostgreSQL `:5433` + `.env` (hoặc chạy H2 PostgreSQL-mode fallback) và Eureka `:8761` để khởi chạy `auth-service` chỉ với một lệnh.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`UserEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/UserEntity.java), [`AuthDtos.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/model/AuthDtos.java), [`AuthApplicationService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AuthApplicationService.java): Mở rộng cột `avatar_url TEXT`, `headline`, `bio`, `github_url`, `linkedin_url`; đồng bộ `AuthUserDto` với `AuthUser` trên Frontend; bổ sung `updateProfile` & `changePassword`.
- [`backend/gateway-service/src/main/resources/application.yml`](../backend/gateway-service/src/main/resources/application.yml): Đưa `/api/v1/users/me/profile` và `/api/v1/users/me/password` vào `auth-service-route` ưu tiên trước `progress-service-route`.
- [`frontend/src/services/authService.ts`](../frontend/src/services/authService.ts) & [`.env.example`](../.env.example): Hợp nhất helper `fetchApiEndpoint` có cache origin khả dụng (`:8080` -> `:8086`) và parse chi tiết lỗi Bean Validation `errors` từ RFC 7807 `ProblemDetail`.
- [`docs/SRS.md`](./SRS.md): Ghi rõ thứ tự định tuyến `auth-service` trên Gateway cho `/api/v1/users/me/profile` và `/password`.

---

## [v0.9.0] - 2026-12-11 — Chuẩn Hóa Menu Avatar Người Dùng & Bổ Sung Trang Chỉnh Sửa Hồ Sơ Cá Nhân (SRS `v2.8.0`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #09)
- Trải nghiệm menu Avatar trên Navbar cần tập trung vào thông tin cá nhân và thao tác tài khoản cho người dùng cuối, loại bỏ các chi tiết kỹ thuật nội bộ về JWT/Refresh Token (`sub`, `jti`, bộ đếm hết hạn, nút xoay vòng token thủ công).
- Cần màn hình chỉnh sửa hồ sơ hoàn chỉnh để người dùng cập nhật ảnh đại diện, chức danh, giới thiệu, liên kết mạng nghề nghiệp và đổi mật khẩu.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Trang Hồ sơ Cá nhân ([`ProfileSettingsView.tsx`](../frontend/src/components/ProfileSettingsView.tsx)):**
   - **Thông tin cá nhân:** Tải ảnh đại diện (`PNG/JPG/WebP <= 1MB`) hoặc nhập URL ảnh, xóa ảnh về chữ cái viết tắt, sửa Họ và tên, Chức danh, Công ty/Tổ chức, Giới thiệu ngắn (`<= 300` ký tự), liên kết GitHub & LinkedIn.
   - **Mục tiêu ôn tập:** Xem nhanh Vị trí, Ngôn ngữ ưu tiên, Cấp độ hiện tại và mở màn hình cập nhật mục tiêu Onboarding.
   - **Bảo mật & mật khẩu:** Hiển thị phương thức đăng nhập đã liên kết (`Email`, `Google`, `GitHub`) và form đổi mật khẩu kèm 4 tiêu chí kiểm tra độ mạnh theo chuẩn SRS.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`frontend/src/App.tsx`](../frontend/src/App.tsx) & [`frontend/src/components/auth.css`](../frontend/src/components/auth.css): Thiết kế lại `.account-popover` cho Avatar góc phải chỉ hiển thị Ảnh đại diện, Họ tên, Email, Vai trò, Chức danh, Đơn vị, Mục tiêu ôn tập và 4 nút thao tác (`Chỉnh sửa hồ sơ`, `Đổi mục tiêu ôn tập`, `Đổi mật khẩu`, `Đăng xuất`), xóa bỏ hoàn toàn UI liên quan đến token.
- [`frontend/src/types/auth.ts`](../frontend/src/types/auth.ts), [`frontend/src/services/authService.ts`](../frontend/src/services/authService.ts), [`frontend/src/context/AuthContext.tsx`](../frontend/src/context/AuthContext.tsx): Mở rộng `AuthUser`, thêm `updateProfile` (lưu `localStorage` ở chế độ demo / `PATCH /api/v1/users/me/profile` khi nối Backend) và `changePassword`.
- [`docs/SRS.md`](./SRS.md): Nâng cấp lên **`v2.8.0`** với yêu cầu **`FR-02C`** (Menu Avatar & Chỉnh sửa Hồ sơ Cá nhân) và cập nhật hợp đồng API/Storage tương ứng.

---

## [v0.8.0] - 2026-12-11 — Chuẩn Hóa Quy Ước Dự Án (`AGENTS.md`) & Bộ Dữ Liệu Seed Demo (`SQL + Frontend`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #08)
- Cần tài liệu quy ước thống nhất tại gốc repo để các phiên làm việc và AI Agent tuân thủ chuẩn bảo mật, code quality, thẩm mỹ UI và quy trình kiểm thử.
- Cần một bộ dữ liệu kiểm thử đầy đủ đồng bộ cả tầng CSDL (`6 Schemas`) lẫn Frontend Demo (`11 bài đọc KB`, `4 tài khoản mẫu`, `7 bộ đề`, `8 flashcards SM-2`) sẵn sàng test ngay.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Quy ước dự án ([`AGENTS.md`](../AGENTS.md)):** Tổng hợp chuẩn Git/Security (cấm commit `.env`, `knowledge-base/`, lộ đề ẩn), Backend Java 21 / Spring Cloud / JPA / RFC 7807, Frontend React / Architectural Mineral / hygiene (`0` `transition: all`, `0` em-dash, `>= 13px`), quy trình kiểm thử và đồng bộ SRS/Changelog.
2. **SQL Seed Idempotent ([`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql)):**
   - Khởi tạo bảng & nạp dữ liệu mẫu cho 6 schemas (`auth`, `content`, `sandbox`, `progress`, `media`, `interview`): 4 tài khoản băm BCrypt (`learner`, `fresh.learner`, `hr@vietfin.vn`, `admin`), 4 công ty, 7 tracks, 10 khóa ôn, đủ 15 bài học KB, `course_lessons`, `lesson_exercises`, 8 flashcards SM-2, 7 bộ đề, 3 lời mời (`INV-FINTECH-2026`, `INV-VIETFIN-SENIOR`, `INV-EXPIRED-2025`) và hồ sơ ứng tuyển mẫu.
   - Mount tự động vào `postgres-pgvector` (`:5433`) qua [`docker-compose.yml`](../docker-compose.yml).
3. **Hướng dẫn Kiểm thử & Seed Demo ([`docs/DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md)):** Bảng tài khoản, mã mời và 8 kịch bản kiểm thử End-to-End.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`frontend/src/services/authService.ts`](../frontend/src/services/authService.ts): Nạp sẵn 4 tài khoản demo đồng bộ với SQL seed.
- [`frontend/src/services/apiClient.ts`](../frontend/src/services/apiClient.ts): Mở rộng `FALLBACK_LESSONS` từ 3 lên **11 bài đọc Knowledge Base** (đủ cấp độ `Beginner -> Expert`) và **8 thẻ Flashcards SM-2**.
- [`frontend/src/data/demoData.ts`](../frontend/src/data/demoData.ts) & [`frontend/src/styles.css`](../frontend/src/styles.css): Bổ sung lựa chọn Onboarding `Docker & CI/CD` (lưới 2x2), khóa ôn `lang-devops-cicd`, 2 bộ đề (`bank-community-devops`, `bank-private-vietfin-senior`) và nối `SKILL_RADAR_STATS` tới đúng từng bài học KB.

---

## [v0.7.0] - 2026-12-10 — Course Player (Sidebar Bài ôn + Tách Trang Đọc / Web IDE), Nền Khoáng Thạch & DevOps PTY Lab trong SRS (`v2.7.0`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #07)
- Tổ chức màn hình học theo trải nghiệm khóa học trực tuyến có **Sidebar danh sách Bài ôn**, tách riêng **trang Bài đọc (có khung chờ Video)** và **trang Bài tập Web IDE độc lập** cho từng bài tập, giúp người học tập trung cao hơn.
- Thay thế nền đơn sắc/lưới vuông cũ bằng bộ nền vật liệu khoáng thạch tự nhiên (`Architectural Mineral`) và làm rõ trong SRS ranh giới giữa **Judge0 Output Console** với **DevOps Interactive PTY Terminal (`xterm.js` + `docker-java`/Sysbox)**.

### ✨ Các tính năng và thành phần thêm mới (Added)
- [`frontend/src/components/CourseCurriculumSidebar.tsx`](../frontend/src/components/CourseCurriculumSidebar.tsx): Sidebar bên phải đóng/mở được với tìm kiếm bài học, accordion theo Bài ôn, tích xanh hoàn thành và nút *Về bài đang học*.
- [`frontend/src/components/LessonReadingView.tsx`](../frontend/src/components/LessonReadingView.tsx): Trang đọc chuyên biệt toàn chiều rộng với khung chờ Video (`COMING_SOON` + form gắn link sau), bộ lọc Markdown `Beginner -> Expert`, Active Recall Quiz, Ghi chú cá nhân và nút *Làm bài tập IDE ->*.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`frontend/src/App.tsx`](../frontend/src/App.tsx), [`frontend/src/components/CourseCatalogView.tsx`](../frontend/src/components/CourseCatalogView.tsx), [`frontend/src/data/demoData.ts`](../frontend/src/data/demoData.ts): Trải phẳng từng Bài ôn qua `flattenCourseSteps` thành `X.1 Bài đọc` + `X.2+ Bài tập Web IDE`, bổ sung thanh điều hướng dính dưới đáy (*Bài trước / Bài tiếp theo*).
- [`frontend/src/styles.css`](../frontend/src/styles.css) & [`frontend/src/components/auth.css`](../frontend/src/components/auth.css): Áp dụng nền khoáng thạch & bản in kỹ thuật (`--bg-mineral-canvas` + SVG topographic contours + matte film grain `feTurbulence`), giữ khung IDE lì sắc nét.
- [`docs/SRS.md`](./SRS.md): Cập nhật `v2.6.0` -> `v2.7.0` bổ sung `FR-04B` (Course Player + `lesson_exercises`) và `FR-10B` (`xterm.js` + Sysbox + `hadolint`/`actionlint`/`nektos/act` + `WS /ws/v1/sandboxes/{id}/terminal`).

---

## [v0.6.0] - 2026-12-10 — Khóa Ôn Theo Vị Trí & Ngôn Ngữ, Onboarding Lần Đầu & Ẩn Khóa Doanh Nghiệp Riêng Tư

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #06)
- Tái cấu trúc trải nghiệm ôn tập thành các **Khóa ôn (`Study Courses`)** có lộ trình rõ ràng, cá nhân hóa ngay từ lần đăng nhập đầu tiên theo Vị trí & Ngôn ngữ.
- Bỏ bộ lọc chung theo Công ty trên danh mục `Khóa ôn`: chỉ hiển thị khóa doanh nghiệp khi công ty chủ động xuất bản công khai (`COMPANY_PUBLIC`), còn khóa nội bộ (`COMPANY_PRIVATE`) ẩn hoàn toàn.

### ✨ Các tính năng và thành phần thêm mới (Added)
- [`frontend/src/components/OnboardingPage.tsx`](../frontend/src/components/OnboardingPage.tsx): Màn hình thiết lập mục tiêu lần đầu đăng nhập (Vị trí mục tiêu, Ngôn ngữ/Công nghệ ưu tiên, Cấp độ hiện tại) kèm bộ đếm khóa ôn khớp trực tiếp và lưu vào `localStorage` theo user.
- [`backend/content-service/src/test/java/com/study/fullstack/content/ContentCatalogServiceTest.java`](../backend/content-service/src/test/java/com/study/fullstack/content/ContentCatalogServiceTest.java): Unit test cho lọc khóa ôn đa trục trên `content-service`.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java), [`ContentRestController.java`](../backend/content-service/src/main/java/com/study/fullstack/content/controller/ContentRestController.java), [`ContentModels.java`](../backend/content-service/src/main/java/com/study/fullstack/content/model/ContentModels.java): Hỗ trợ `Study Courses` Nhiều-Nhiều và tham số lọc `category`, `role`, `language`, `company`, `q`.
- [`frontend/src/components/CourseCatalogView.tsx`](../frontend/src/components/CourseCatalogView.tsx): Tinh gọn còn 4 tab lọc (`Đề xuất cho bạn`, `Tất cả`, `Theo vị trí`, `Theo ngôn ngữ`) và mục điều kiện *"Khóa ôn công khai từ doanh nghiệp"*.
- [`docs/SRS.md`](./SRS.md): Cập nhật `v2.4.0` -> `v2.5.0` bổ sung `FR-02B`, `FR-04` (`visibility`: `CORE` | `COMPANY_PUBLIC` | `COMPANY_PRIVATE`) và `auth.learner_preferences`.

---

## [v0.5.0] - 2026-12-09 — Frontend Demo Độc Lập, Trang Đăng Nhập JWT & Ngân Hàng Đề 3 Kênh

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #05)
- Hoàn thiện giao diện demo toàn diện cho 5 trụ cột trong SRS (Đăng nhập JWT, Khóa học & Web IDE Judge0, Phỏng vấn AI, Ngân hàng Đề 3 Kênh & Recruiter Dashboard, Skill Radar & Flashcards SM-2), cho phép chạy Frontend demo độc lập (`VITE_USE_BACKEND_AUTH=false`) mà không phụ thuộc Backend khi trình diễn UI.

### ✨ Các tính năng và thành phần thêm mới (Added)
- [`frontend/src/components/AuthPage.tsx`](../frontend/src/components/AuthPage.tsx), [`AuthContext.tsx`](../frontend/src/context/AuthContext.tsx), [`frontend/src/types/auth.ts`](../frontend/src/types/auth.ts): Giao diện Đăng nhập/Đăng ký JWT + OAuth2 (Google/GitHub) + Popover theo dõi JWT claims (`sub`, `jti`, `exp`, xoay vòng Refresh Token).
- [`frontend/src/components/InterviewPanel.tsx`](../frontend/src/components/InterviewPanel.tsx), [`QuestionBankView.tsx`](../frontend/src/components/QuestionBankView.tsx), [`ProgressView.tsx`](../frontend/src/components/ProgressView.tsx): Phỏng vấn AI đa lượt (Live Coding chấm qua Judge0 + Rubric Scorecard + đẩy Knowledge Gaps sang SM-2), Ngân hàng Đề 3 kênh (`PUBLIC_CHALLENGE`, `COMMUNITY_PACK`, `PRIVATE_INVITE` + Cổng Nhà tuyển dụng) và Skill Radar 7 chuyên đề.
- `Template_quản_lý_dự_án_cá_nhân.xlsx`: Tùy biến toàn bộ kế hoạch, 16 tính năng và 42 đầu việc theo SRS dự án.

---

## [v0.4.0] - 2026-12-09 — Bảo Mật JWT RS256 + OAuth2, Hạ Tầng Docker Compose (`pgvector` + Judge0 CE) & CI/CD

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #04)
- Hiện thực hóa Module Xác thực JWT RS256 + Refresh Token Rotation + OAuth2 PKCE tại `auth-service` (`8086`) và xác thực JWKS tập trung tại `gateway-service` (`8080`), đồng thời dựng hạ tầng Docker local và CI/CD pipeline để bắt đầu phát triển trên Git.

### ✨ Các tính năng và thành phần thêm mới (Added)
- **Backend Auth & Gateway Security:**
  - Xây dựng `auth-service` (`8086`) với RS256 KeyPair/JWKS (`/.well-known/jwks.json`), đăng ký/đăng nhập (`BCrypt`), chống brute-force khóa 15 phút sau 5 lần sai (`423`), Refresh Token Rotation + phát hiện reuse theo `token_family_id`, Google/GitHub OAuth2 PKCE + Account Linking + One-Time Exchange Code và integration tests [`AuthFlowIntegrationTest.java`](../backend/auth-service/src/test/java/com/study/fullstack/auth/AuthFlowIntegrationTest.java).
  - Bổ sung [`JwtGatewayGlobalFilter.java`](../backend/gateway-service/src/main/java/com/study/fullstack/gateway/security/JwtGatewayGlobalFilter.java) tại `gateway-service` (`8080`) dùng `nimbus-jose-jwt` verify chữ ký JWKS, strip header giả mạo từ client và bơm `X-User-Id`, `X-User-Roles`.
- **Docker Compose Local & Env:** [`docker-compose.yml`](../docker-compose.yml) (`postgres-pgvector:pg17` cổng `5433`, `redis:7.2`, `Judge0 CE 1.13.1` cổng `2358`, optional `minio` & `pgadmin`), [`docker/postgres/init.sql`](../docker/postgres/init.sql) (`6 Schemas`), [`.env.example`](../.env.example).
- **CI/CD & Git Init:** [`.github/workflows/ci.yml`](../.github/workflows/ci.yml), [`.github/workflows/cd.yml`](../.github/workflows/cd.yml), [`backend/Dockerfile`](../backend/Dockerfile), [`frontend/Dockerfile`](../frontend/Dockerfile), Gradle Wrapper `8.14.3` và commit khởi tạo repository.
- [`docs/SRS.md`](./SRS.md): Nâng cấp đặc tả từ v1.x lên `v2.3.0` (bổ sung JWT+OAuth2, Judge0, AI Mock Interview & Ngân hàng Đề 3 kênh).

---

## [v0.3.0] - 2026-11-13 — Tích Hợp Netflix Eureka, Hệ Sinh Thái Spring Cloud & Đồng Bộ Toàn Bộ 7 Chuyên Đề Knowledge Base

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #03)
- Người dùng yêu cầu sử dụng **Netflix Eureka** cho kiến trúc Microservices và xây dựng hệ thống áp dụng trực tiếp các kiến thức đã học trong kho [`HigaWateru/docx-readme-onlyread/Knowledge Base`](https://github.com/HigaWateru/docx-readme-onlyread/tree/main/Knowledge%20Base).

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Đồng bộ toàn bộ dữ liệu gốc từ `Knowledge Base` (`knowledge-base/`):**
   - Tải đầy đủ **7 thư mục chuyên đề** (`1-Frontend`, `2-Backend`, `3-Database`, `4-System-Design`, `5-Agile-Scrum`, `6-DevOps`, `7-AI-Integration`) gồm **14 tài liệu Markdown chuyên sâu** về lưu trữ tại thư mục [`knowledge-base/`](../knowledge-base/).
2. **Netflix Eureka Service Discovery (`backend/discovery-service` - Port `8761`):**
   - Tạo module [`discovery-service`](../backend/discovery-service/src/main/java/com/study/fullstack/discovery/DiscoveryServiceApplication.java) với `@EnableEurekaServer`, cấu hình `enable-self-preservation: false` và `eviction-interval-timer-in-ms: 5000` cho môi trường phát triển.
3. **Spring Cloud Config Server (`backend/config-server` - Port `8888`):**
   - Tạo module [`config-server`](../backend/config-server/src/main/java/com/study/fullstack/configserver/ConfigServerApplication.java) với `@EnableConfigServer` phục vụ cấu hình tập trung từ `classpath:/config-repo`.
4. **Giao tiếp Liên dịch vụ với OpenFeign & Resilience4j Circuit Breaker (`backend/sandbox-service`):**
   - Thêm [`ProgressServiceClient.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/client/ProgressServiceClient.java) sử dụng `@FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressClientFallbackFactory.class)` để tự động lưu điểm sang `progress-service` khi học viên nộp bài thực hành và kích hoạt Fallback an toàn nếu `progress-service` gián đoạn.
5. **Tối ưu hóa JPA & Hibernate (`backend/content-service`):**
   - Thêm [`CourseEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/CourseEntity.java), [`LessonEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/LessonEntity.java) và [`CourseJpaRepository.java`](../backend/content-service/src/main/java/com/study/fullstack/content/repository/CourseJpaRepository.java) áp dụng `@DynamicUpdate`, `FetchType.LAZY`, `@BatchSize(size = 20)`, helper methods `addLesson()`/`removeLesson()` và `LEFT JOIN FETCH` chống lỗi **N+1 Select Problem**.
6. **Áp dụng Kiến trúc Frontend từ `1-Frontend` (`frontend/src/`):**
   - Thêm [`useFetch.ts`](../frontend/src/hooks/useFetch.ts): Custom Hook tích hợp bộ nhớ đệm RAM (`apiCache`), `useRef` và `AbortController` cleanup.
   - Thêm [`BaseRepository.ts`](../frontend/src/utils/BaseRepository.ts): Generic Repository `<T extends BaseEntity>` sử dụng Utility Types `Omit<T, keyof BaseEntity>` và `Partial<T>`.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`backend/gateway-service/src/main/resources/application.yml`](../backend/gateway-service/src/main/resources/application.yml): Chuyển toàn bộ cấu hình route từ URL tĩnh sang định tuyến cân bằng tải động qua Eureka (`lb://CONTENT-SERVICE`, `lb://SANDBOX-SERVICE`, `lb:ws://SANDBOX-SERVICE`, `lb://PROGRESS-SERVICE`, `lb://MEDIA-SERVICE`).
- [`backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java): Tự động quét 7 chuyên đề trong `knowledge-base/`, bóc tách tiêu đề và trích xuất các đoạn mã trong phần `Code Demo` của từng bài đọc để đưa vào File Explorer của Web IDE.
- [`frontend/src/App.tsx`](../frontend/src/App.tsx) & [`frontend/src/styles.css`](../frontend/src/styles.css): Nâng cấp toàn bộ giao diện Web IDE + Integrated Terminal (tích hợp bộ 3 bài tập thực hành có Auto-Grader Checklist đánh dấu `✔`/`✖` trực tiếp, hỗ trợ phím `Tab`/`Ctrl+S` trong Code Editor, dải nút lệnh nhanh `./gradlew test`, `npm test`, `ls -la`, `git status`, `curl eureka` và tab `PORTS & EUREKA (8080, 8761)`).
- [`frontend/ide-demo.html`](../frontend/ide-demo.html): Bổ sung bản HTML độc lập (Zero-build Standalone Web Demo) cho phép mở trực tiếp trên trình duyệt mà không cần chờ cài đặt `node_modules`.

---

## [v0.2.0] - 2026-11-13 — Chuyển Đổi Sang Supabase PostgreSQL & Gradle Multi-Project

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #02)
- Người dùng yêu cầu sử dụng **Supabase** làm cơ sở dữ liệu và sử dụng **Gradle** làm công cụ quản lý build cho phía Backend.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Thiết kế Supabase Schema-per-Service:**
   - Tạo script [`supabase/init_schemas.sql`](../supabase/init_schemas.sql) chia tách 4 schema riêng biệt (`content`, `sandbox`, `progress`, `media`) trên cùng một project Supabase PostgreSQL.
   - Cấu hình HikariCP với `prepareThreshold: 0` để tương thích với Supabase Connection Pooler (Supavisor/PgBouncer).
   - Chuẩn bị cấu hình tích hợp **Supabase Storage** (`bucket: course-videos`) trong `media-service` để lưu trữ video bài giảng sau này.
2. **Khởi tạo Cấu trúc Gradle Multi-Project (Kotlin DSL):**
   - Tạo [`backend/settings.gradle.kts`](../backend/settings.gradle.kts), [`backend/build.gradle.kts`](../backend/build.gradle.kts) và quản lý phiên bản tập trung qua Version Catalog [`backend/gradle/libs.versions.toml`](../backend/gradle/libs.versions.toml).
   - Thiết lập [`backend/gradlew.bat`](../backend/gradlew.bat) liên kết với bản phân phối Gradle `8.14.3`.

---

## [v0.1.0] - 2026-11-13 — Thiết Kế Ý Tưởng Sản Phẩm & Khởi Tạo Khung Kiến Trúc Ban Đầu

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #01)
- Xây dựng ý tưởng và kiến trúc nền tảng tự học, tự ôn code Fullstack gồm 3 trụ cột: **Bài đọc (từ Knowledge Base)**, **Video (bổ sung nguồn sau)** và **Thực hành (Web IDE + Terminal giống VSCode)** đáp ứng chuẩn RESTful API.

### ✨ Các tính năng và thành phần thêm mới (Added)
- Thiết kế giao diện học tập **Split-Workspace (Chia đôi màn hình)**:
  - **Cột trái:** Đọc tài liệu Markdown/Docx, làm câu hỏi trắc nghiệm Active Recall, ghi chú cá nhân, lật thẻ Flashcards ôn tập và tab chờ gắn nguồn Video (`COMING_SOON`).
  - **Cột phải:** Trình soạn thảo đa file giống VSCode kèm File Explorer và Integrated Terminal hỗ trợ chạy lệnh kiểm thử.
- Xây dựng thư viện dùng chung [`common-lib`](../backend/common-lib/build.gradle.kts) chuẩn hóa phản hồi lỗi RESTful API theo **RFC 7807 (`ProblemDetail`)** và bộ chuyển đổi tài liệu Word `.docx` sang Markdown bằng **Apache POI** ([`DocxToMarkdownConverter.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/DocxToMarkdownConverter.java)).

