# Kế Hoạch Dự Án Theo Chức Năng & Đánh Giá Tiến Độ (Functional Plan & Assessment)

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Dự án** | **Fullstack Study, Lab IDE & AI Mock Interview Platform** |
| **Tài liệu đối chiếu** | [`docs/SRS.md`](./SRS.md) (`v2.11.0`) · [`docs/CHANGELOG.md`](./CHANGELOG.md) (`v0.22.0`) · [`AGENTS.md`](../AGENTS.md) |
| **Ngày đánh giá** | 2026-12-15 |
| **Mức hoàn thành tổng thể (Tổng hợp 9 phân hệ)** | **~61%** *(Trong đó **MVP Tự học + Lab IDE + Xác thực** đạt **~85%**, UI Demo 3 vai trò Learner/Recruiter/Admin hợp nhất trên `:5173`, phần còn thiếu tập trung ở `interview-service` + RAG thật, Admin CRUD APIs và DB persistence cho `progress`/`media`)* |

---

## 1. Bảng Tổng Hợp Đánh Giá Theo 9 Phân Hệ Chức Năng

| # | Phân hệ chức năng | Mã SRS | Frontend (`:5173` Unified SPA) | Backend (Java 21 / Spring) | Database / Infra | Tiến độ |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **1** | **Xác thực, OAuth2, Onboarding & Hồ sơ** | `FR-01`..`FR-03` | Đầy đủ (`AuthPage`, `OnboardingPage`, `ProfilePage`) | Đầy đủ (`auth-service`, `gateway-service`, Cloudinary) | Schema `auth.*` đầy đủ | **90%** |
| **2** | **Khóa ôn, Phòng học & Knowledge Base** | `FR-04`..`FR-06` | Đầy đủ (Catalog, Sidebar, Markdown Reader, TOC dọc, GitHub Left Drawer) | Đầy đủ API khóa học/bài học/bài tập (`content-service`) | Schema `content.*` + 21 bài tập seed (thiếu `pgvector` search) | **85%** |
| **3** | **Web IDE, Monaco Editor, Judge0 & SQL/Linux Sandbox** | `FR-07`..`FR-10B` | Đầy đủ (Monaco Editor + Vite Workers, không nối nét `===`, Terminal kết quả, Web Worker JS/TS) | Đầy đủ (`Judge0ExecutionService`, `SqlSandboxExecutor` H2 PG, `LinuxTerminalService`) | Schema `sandbox.*` đầy đủ (còn thiếu `xterm.js` PTY + Sysbox thật) | **80%** |
| **4** | **Tiến độ, Quiz, Ghi chú & Flashcards SM-2** | `FR-11`..`FR-13` | Đầy đủ (`ProgressPage`, Skill Radar SVG, SM-2 UI, Quiz/Notes) | Mới ở mức `ConcurrentHashMap` in-memory (`ProgressRestController`) | Chưa có JPA Entity/Repo nối PostgreSQL `progress.*` | **50%** |
| **5** | **Phỏng vấn Kỹ thuật với AI (`RAG` + `@Tool`)** | `FR-14`..`FR-19` | Giao diện mô phỏng đầy đủ (`InterviewPage`, `InterviewPanel`, Scorecard) | **Chưa tạo** module `interview-service` (`:8085`) & Spring AI | Đã có schema `interview.*` trong SQL seed, chưa gọi LLM/RAG thật | **25%** |
| **6** | **Ngân hàng Đề Doanh nghiệp & AI Screening** | `FR-20`..`FR-23` | Đầy đủ UI 3 kênh (`QuestionBankPage`) + **Cổng Recruiter chuyên biệt** (`frontend/src/recruiter/`: 5 trang Demo + `FR-18B`) | Chưa có API Backend cho `question_banks`, `invitations`, `applications` | Đã có seed SQL mẫu, chưa nối API chống lộ đề từ DB | **35%** |
| **7** | **Video Media & Streaming Metadata** | `FR-24` | Đầy đủ khung chờ Video / nhúng URL (`LessonReadingView`) | Controller đang lưu `ConcurrentHashMap` (`MediaRestController`) | Chưa nối JPA `media.*` & upload Supabase Storage | **45%** |
| **8** | **Cổng Quản trị Hệ thống (`frontend/src/admin/`)** | `FR-26`..`FR-28` | Hợp nhất trên `:5173` via `React.lazy` (6 trang Demo + Duyệt `FR-18B` + `.ops-scope` CSS) | Đã có Auth thật; **chưa có** các API `/api/v1/admin/**` & `admin_audit_logs` | Chưa có bảng `auth.admin_audit_logs` & kiểm tra Admin cuối | **50%** |
| **9** | **Hạ tầng Microservices, Gateway, Seed & CI/CD** | `FR-25` | Đã có cấu hình gọi Gateway `:8080` & fallback service | Eureka (`8761`), Config (`8888`), Gateway (`8080`), Unified `bootRun` | `docker-compose.yml`, SQL seed PostgreSQL/Supabase, GitHub Actions CI/CD | **80%** |

> [!NOTE]
> Nếu xét mục tiêu **phiên bản học & luyện tập cá nhân (Self-Study MVP: Học lý thuyết + Web IDE + SQL/JS/DevOps Sandbox + Đăng nhập cá nhân)**, dự án đã hoàn thành **~85%** và chạy được thực tế cả giao diện lẫn backend. Khoảng **~41%** còn lại nằm ở việc đưa dữ liệu `progress`/`media`/`admin` xuống PostgreSQL và triển khai module **AI Interview + Question Bank** bằng Spring AI thật ở Backend.

---

## 2. Kế Hoạch Chi Tiết & Hiện Trạng Từng Phân Hệ

### Phân hệ 1: Xác thực, OAuth2, Onboarding & Hồ sơ (`FR-01`..`FR-03`) — **90%**
- **Đã hoàn thành:**
  - [x] Đăng ký/đăng nhập JWT `RS256` (`TTL 15m`) lưu in-memory, Refresh Token Rotation lưu hash SHA-256 trong DB và trả về qua `HttpOnly` Cookie ([`AuthApplicationService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AuthApplicationService.java), [`JwtTokenService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/JwtTokenService.java)).
  - [x] OAuth2 Google & GitHub qua Authorization Code + One-Time Exchange Code (`OAuth2SuccessHandler`), tự động nạp key từ `.env` qua [`build.gradle.kts`](../backend/build.gradle.kts) & [`start-backend-dev.ps1`](../scripts/start-backend-dev.ps1), kèm failure handler trong [`SecurityConfig.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/config/SecurityConfig.java).
  - [x] API Gateway JWKS filter xác thực tập trung, strip header `X-User-*` từ client và bơm `X-User-Id` xuống downstream ([`JwtGatewayGlobalFilter.java`](../backend/gateway-service/src/main/java/com/study/fullstack/gateway/security/JwtGatewayGlobalFilter.java)).
  - [x] Onboarding lần đầu chọn Vị trí, Ngôn ngữ, Cấp độ lưu bền vững xuống DB ([`LearnerPreferenceEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/LearnerPreferenceEntity.java), [`OnboardingPage.tsx`](../frontend/src/pages/OnboardingPage.tsx)).
  - [x] Hồ sơ cá nhân & tải ảnh đại diện trực tiếp lên Cloudinary CDN + dọn ảnh cũ ([`CloudinaryAvatarService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/CloudinaryAvatarService.java), [`ProfileSettingsView.tsx`](../frontend/src/components/ProfileSettingsView.tsx)), có unit/integration test (`AuthFlowIntegrationTest`, `CloudinaryAvatarServiceTest`).
- **Còn phải làm:**
  - [ ] Endpoint `POST /api/v1/auth/password/set` cho tài khoản OAuth2 thuần đặt thêm mật khẩu cục bộ.
  - [ ] Luồng đăng ký/nâng cấp hồ sơ doanh nghiệp (`companies` table + trạng thái `PENDING` → `VERIFIED` cho `ROLE_RECRUITER`).
  - [ ] Kích hoạt cơ chế khóa brute-force tài khoản sau 5 lần sai liên tiếp với `locked_until` và Rate Limit đăng nhập qua Redis.

### Phân hệ 2: Khóa ôn, Phòng học & Knowledge Base (`FR-04`..`FR-06`) — **85%**
- **Đã hoàn thành:**
  - [x] Mô hình `StudyCourse` đa trục (`ROLE` / `LANGUAGE` / `COMPANY_PUBLIC`), ánh xạ khóa ôn – bài học (`StudyCourseEntity`, [`ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java)) và 21 bài tập phủ đủ 15 tài liệu KB ([`LessonExerciseCatalogSeeder.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/LessonExerciseCatalogSeeder.java)).
  - [x] Phòng học Course Player chia đôi Bài đọc (`READING`) và các trang Bài tập Web IDE (`EXERCISE`), sidebar nội dung khóa ôn, thanh điều hướng đáy ([`StudyPage.tsx`](../frontend/src/pages/StudyPage.tsx), [`CourseCatalogView.tsx`](../frontend/src/components/CourseCatalogView.tsx)).
  - [x] Trình đọc Markdown phân cấp có khối code highlight, sơ đồ, lọc cấp độ `Beginner → Expert` và Mục lục cây dọc đóng/mở ([`LessonReadingView.tsx`](../frontend/src/components/LessonReadingView.tsx), [`MarkdownRenderer.tsx`](../frontend/src/components/reading/MarkdownRenderer.tsx)).
  - [x] Chuyển đổi theme Sáng/Tối ([`ThemeToggleButton.tsx`](../frontend/src/components/layout/ThemeToggleButton.tsx)) và điều hướng chính bằng Left Overlay Drawer kiểu GitHub ([`LeftNavDrawer.tsx`](../frontend/src/components/layout/LeftNavDrawer.tsx), [`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx)).
- **Còn phải làm:**
  - [ ] Bộ đồng bộ `.docx` thật bằng Apache POI và đồng bộ GitHub Webhook/Hash kiểm tra thay đổi từ `knowledge-base/`.
  - [ ] Tìm kiếm toàn văn (Full-text PostgreSQL `tsvector`) và Tìm kiếm ngữ nghĩa (`pgvector`) cho `FR-06`.

### Phân hệ 3: Web IDE, Monaco Editor, Judge0 & SQL/Linux Sandbox (`FR-07`..`FR-10B`) — **80%**
- **Đã hoàn thành:**
  - [x] Split-Workspace kéo giãn ngang/dọc ghi nhớ `localStorage` ([`useSplitPaneResize.ts`](../frontend/src/hooks/useSplitPaneResize.ts)), File Explorer đa file ([`WebIdeWorkspace.tsx`](../frontend/src/components/ide/WebIdeWorkspace.tsx)).
  - [x] Nâng cấp trình soạn thảo lên **Monaco Editor** đóng gói nội bộ qua Vite 5 Web Workers ([`monacoSetup.ts`](../frontend/src/utils/monacoSetup.ts)), IntelliSense thư viện cho TypeScript/React, Java 21/Spring Boot, PostgreSQL SQL, Dockerfile, YAML, Nginx, Gradle ([`monacoProviders.ts`](../frontend/src/utils/monacoProviders.ts)), tắt font ligatures `===` ([`IdeCodeEditor.tsx`](../frontend/src/components/ide/IdeCodeEditor.tsx)).
  - [x] `sandbox-service` hỗ trợ Judge0 CE HTTP adapter, tự fallback an toàn khi container Judge0 trả lỗi `statusId >= 13`, lưu lịch sử phiên & lượt chạy xuống DB ([`Judge0ExecutionService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/Judge0ExecutionService.java), [`SandboxRestController.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/controller/SandboxRestController.java)).
  - [x] Thực thi **SQL thật** trong database H2 `MODE=PostgreSQL` cô lập ([`SqlSandboxExecutor.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/SqlSandboxExecutor.java)) và chạy **JS/TS cục bộ** trong Web Worker tắt mạng ([`localJsRunner.ts`](../frontend/src/utils/localJsRunner.ts)).
  - [x] Shell Linux có trạng thái đồng bộ file 2 chiều với Web IDE + giả lập linter DevOps `hadolint`, `nginx -t`, `actionlint`, `docker compose config`, `verify` ([`LinuxTerminalService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/LinuxTerminalService.java), [`IdeTerminalPanel.tsx`](../frontend/src/components/ide/IdeTerminalPanel.tsx)).
- **Còn phải làm:**
  - [ ] Chạy **Judge0 CE thật ổn định** trên Linux/VM hỗ trợ cgroups v1/v2 đầy đủ (khắc phục lỗi `isolate` trên Docker Desktop WSL2) để biên dịch Java 21 thực tế.
  - [ ] Tích hợp **`xterm.js` qua WebSocket PTY + `docker-java` + runtime Sysbox** chạy container Linux thật (`hadolint`, `actionlint`, `nektos/act`, `docker build`) với auto-cleanup sau 20 phút idle.

### Phân hệ 4: Tiến độ, Quiz, Ghi chú & Flashcards SM-2 (`FR-11`..`FR-13`) — **50%**
- **Đã hoàn thành:**
  - [x] Giao diện Active Recall Quiz + Ghi chú trong bài đọc ([`LessonReadingView.tsx`](../frontend/src/components/LessonReadingView.tsx)), trang Progress & Skill Radar SVG + SM-2 rating UI ([`ProgressPage.tsx`](../frontend/src/pages/ProgressPage.tsx)).
  - [x] API REST tại [`ProgressRestController.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/controller/ProgressRestController.java) và nhận đồng bộ từ `sandbox-service` qua OpenFeign `POST /api/v1/users/me/progress/lessons/{lessonSlug}/record`.
- **Còn phải làm:**
  - [ ] Tạo `@Entity` và `JpaRepository` cho schema `progress.*` (`user_lesson_progress`, `study_notes`, `flashcards`) thay cho `ConcurrentHashMap`.
  - [ ] Tách dữ liệu tiến độ, ghi chú và thẻ SM-2 theo `X-User-Id` thực của từng người dùng thay vì dùng chung một map toàn cục.
  - [ ] Cài đặt thuật toán SM-2 (`easiness_factor`, `interval_days`, `next_review_date`) phía Backend và tính tổng hợp Skill Radar 7 chuyên đề từ dữ liệu DB thật.

### Phân hệ 5: Phỏng vấn Kỹ thuật với AI (`FR-14`..`FR-19`) — **25%**
- **Đã hoàn thành:**
  - [x] Giao diện Phỏng vấn chia đôi kèm Web IDE ([`InterviewPage.tsx`](../frontend/src/pages/InterviewPage.tsx), [`InterviewPanel.tsx`](../frontend/src/components/InterviewPanel.tsx)): cấu hình vị trí/cấp độ/ngôn ngữ/chế độ, chat hội thoại, nút gợi ý/nhờ AI chấm code IDE, hiển thị Scorecard Rubric 5 tiêu chí, Knowledge Gaps và tạo Flashcards.
  - [x] Thiết kế bảng `interview.*` trong SQL seed và đặc tả luồng `@Tool` / RAG / guardrails / **`FR-18B` Đánh giá Level thực tế & Phù hợp công ty cá nhân** trong `SRS.md`.
- **Còn phải làm:**
  - [ ] Khởi tạo Gradle subproject `backend/interview-service` (cổng `8085`) và đấu nối vào [`settings.gradle.kts`](../backend/settings.gradle.kts) + [`gateway-service`](../backend/gateway-service/src/main/resources/application.yml).
  - [ ] Tích hợp Spring AI (OpenAI / Gemini Chat + Embeddings), RAG từ bảng `pgvector` kèm Citation nguồn tài liệu.
  - [ ] Triển khai **SSE Streaming** hội thoại đa lượt, bọc `<candidate_answer>` / `<candidate_code>` chống Prompt Injection, và server-side `@Tool` (`maxToolSteps <= 5`, gọi `sandbox-service` & `progress-service` qua OpenFeign).
  - [ ] Cài đặt **Động cơ Chấm Hybrid `FR-18B`** (công thức định lượng `estimated_level`, `level_confidence`, `level_gaps`, `% Fit` theo 4 mô hình + `company_hiring_profiles` đã `APPROVED` kèm AI giải thích bám chứng cứ) và bảng tích lũy `user_career_readiness` (`GET /api/v1/users/me/career-fit`, **riêng tư `OWNER_ONLY`, không public cho Recruiter, tắt gợi ý công ty khác khi làm đề `PRIVATE_INVITE`**).
  - [ ] Bổ sung 3 điểm hiển thị UI `FR-18B`: trên Scorecard (`InterviewPanel`), khối Career Readiness tại [`ProgressPage.tsx`](../frontend/src/pages/ProgressPage.tsx) và nút gợi ý Khóa ôn bù lỗ hổng.
  - [ ] Structured Output JSON Schema (`InterviewSessionEntity`, `interview_evaluations` persistent) và (tùy chọn P2) Voice Mode STT/TTS.

### Phân hệ 6: Ngân hàng Đề Doanh nghiệp & AI Screening (`FR-20`..`FR-23`) — **35%**
- **Đã hoàn thành:**
  - [x] Giao diện 3 kênh (`PRIVATE_INVITE`, `PUBLIC_CHALLENGE`, `COMMUNITY_PACK`) cho Người học ở [`QuestionBankPage.tsx`](../frontend/src/pages/QuestionBankPage.tsx) + [`demoData.ts`](../frontend/src/data/demoData.ts).
  - [x] **Cổng Nhà tuyển dụng tương tác (`frontend/src/recruiter/`)** tải lười trên `:5173` khi đăng nhập `ROLE_RECRUITER`: 5 trang (`RecruiterDashboardPage`, `CompanyProfileHiringPage` với cấu hình trọng số `FR-18B` tổng 100%, `RecruiterBanksPage` ẩn `expectedKeyPoints` & `hiddenTestCases`, `RecruiterInvitesPage` cấp/thu hồi `INV-*`, `RecruiterCandidatesPage` xem Rubric 5 trục, Judge0 metrics, Code Snapshot, Integrity Signal & lưu giai đoạn HR).
  - [x] Khởi tạo schema & dữ liệu mẫu `question_banks` trong [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) và [`supabase/seed_demo.sql`](../supabase/seed_demo.sql).
- **Còn phải làm:**
  - [ ] REST API CRUD Bộ đề, Câu hỏi, Hidden Test Cases & Custom Rubric Weights trong `interview-service` cho `ROLE_RECRUITER`.
  - [ ] REST API `POST/PUT /api/v1/recruiter/hiring-profiles` cho phép Nhà tuyển dụng khai báo **Hồ sơ Tiêu chí Tuyển dụng công ty** gửi Admin duyệt (`PENDING_REVIEW`), bảo đảm bộ đề `PRIVATE_INVITE` **tuyệt đối không** đưa vào dữ liệu gợi ý công ty chung.
  - [ ] DTO projection phía Backend lọc bỏ hoàn toàn `expected_key_points`, `reference_answer`, `hidden_test_cases` khỏi mọi response của `ROLE_LEARNER` (chống lộ đề/IDOR).
  - [ ] Luồng sinh & xác thực `invite_token` dùng 1 lần, ghi nhận Integrity Signals (`tab_switch_count`, `large_paste_events`), Opt-in Apply cho `PUBLIC_CHALLENGE` và cập nhật stage HR (`SHORTLISTED`, `NEXT_ROUND`, `REJECTED`).

### Phân hệ 7: Video Media (`FR-24`) — **45%**
- **Đã hoàn thành:**
  - [x] UI khung chờ Video + form gắn URL YouTube/HLS trong [`LessonReadingView.tsx`](../frontend/src/components/LessonReadingView.tsx).
  - [x] Endpoints `GET/PUT /api/v1/media/lessons/{lessonSlug}/video` trong [`MediaRestController.java`](../backend/media-service/src/main/java/com/study/fullstack/media/controller/MediaRestController.java).
- **Còn phải làm:**
  - [ ] Lưu bền vững metadata video xuống PostgreSQL schema `media.*` thay cho `ConcurrentHashMap`.
  - [ ] Upload trực tiếp video hoặc tạo Signed Upload/Stream URL cho Supabase Storage bucket `course-videos` (giới hạn `ROLE_ADMIN`).

### Phân hệ 8: Cổng Quản trị Hệ thống `frontend/src/admin/` (`FR-26`..`FR-28`) — **50%**
- **Đã hoàn thành:**
  - [x] Hợp nhất vào cổng `5173` qua `React.lazy` ([`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx)), đăng nhập dùng chung từ [`AuthPage.tsx`](../frontend/src/pages/AuthPage.tsx) (bỏ qua Onboarding, không truyền JWT trên URL), dùng chung bảng màu `Architectural Mineral` cô lập trong `.ops-scope` ([`opsConsole.css`](./../frontend/src/styles/opsConsole.css)).
  - [x] Đầy đủ 6 trang tương tác Demo: `DashboardPage`, `UsersPage`, `CompaniesPage` (**chia 2 tab nút bấm trên header** gồm *Xác minh Doanh nghiệp* & *Tiêu chí Tuyển dụng* `FR-18B`), `CoursesPage`, `ContentStudioPage` (dùng chung `MarkdownRenderer` của `frontend/`), `AuditLogsPage`; chuẩn hóa nhãn tiếng Việt gọn gàng không hiển thị mã nội bộ (`ROLE_*`/`FR-*`).
- **Còn phải làm:**
  - [ ] Xây dựng toàn bộ API `/api/v1/admin/**` (Users RBAC, Lock/Unlock, Force Logout All, Verify Companies, **Duyệt `company_hiring_profiles` `PENDING_REVIEW -> APPROVED | REJECTED`**, Courses/Curriculum CMS, Lesson/Exercise CRUD) kèm `@PreAuthorize("hasRole('ADMIN')")` ở cả Gateway & Backend.
  - [ ] Tạo bảng & service ghi nhật ký kiểm toán append-only `auth.admin_audit_logs` kèm `before_snapshot`, `after_snapshot`, `reason`, IP.
  - [ ] Quy tắc Backend chặn tự hạ quyền / khóa tài khoản `ROLE_ADMIN` cuối cùng, và cơ chế Nguồn kép Hybrid (`KB_SYNC` vs `ADMIN_MANAGED` + `reset-from-kb`).
  - [ ] Nối 6 trang `frontend/src/admin/` sang gọi API `/api/v1/admin/**` thật thay cho state demo.

### Phân hệ 9: Hạ tầng Microservices, Gateway, Seed & CI/CD (`FR-25`) — **80%**
- **Đã hoàn thành:**
  - [x] Đầy đủ [`config-server`](../backend/config-server/), [`discovery-service`](../backend/discovery-service/), [`gateway-service`](../backend/gateway-service/), 5 service nghiệp vụ đang hoạt động và chế độ chạy gộp 1 JVM (`bootRun`).
  - [x] [`docker-compose.yml`](../docker-compose.yml) (PostgreSQL 17 + `pgvector` cổng `5433`, Redis, Judge0 CE, tùy chọn pgAdmin & MinIO) và file seed idempotent cho cả Docker local lẫn Supabase.
  - [x] Pipeline GitHub Actions [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) và [`.github/workflows/cd.yml`](../.github/workflows/cd.yml).
- **Còn phải làm:**
  - [ ] Cấu hình Spring Cloud Gateway Redis RateLimiter bảo vệ endpoint Auth, Judge0 và LLM AI.
  - [ ] Hoàn thiện CD deploy thực tế (Docker registry, ECS/EC2/Render/Railway) và Giám sát Observability (Langfuse / Actuator Metrics).

---

## 3. Lộ Trình Hành Động Đề Xuất Cho Các Bước Tiếp Theo

```mermaid
flowchart LR
    G1["Giai đoạn 1\nPersistence Progress & Media\n(Schema DB thay Map RAM)"] --> G2["Giai đoạn 2\nAdmin Backend APIs & Audit Log\n(Nối Admin CMS :5173 với DB)"]
    G2 --> G3["Giai đoạn 3\nModule interview-service\n(Spring AI + pgvector RAG + @Tool)"]
    G3 --> G4["Giai đoạn 4\nQuestion Bank B2B & Screening\n(Private Invite + Hidden Tests)"]
    G4 --> G5["Giai đoạn 5\nProduction Runtime & Cloud\n(Judge0 Linux + Sysbox PTY + Rate Limit)"]
```

| Giai đoạn | Mục tiêu cụ thể | Tại sao ưu tiên thứ tự này |
| :--- | :--- | :--- |
| **Giai đoạn 1** | Chuyển `progress-service` và `media-service` từ `ConcurrentHashMap` sang PostgreSQL JPA theo `X-User-Id` | Hoàn thiện 100% luồng tự học lưu dữ liệu thật khi khởi động lại backend; khối lượng nhỏ, ít rủi ro. |
| **Giai đoạn 2** | Cài đặt `/api/v1/admin/**`, `admin_audit_logs`, cơ chế `ADMIN_MANAGED` và nối API thật vào `frontend/src/admin/` | Giúp bạn tự thêm/sửa khóa ôn, bài đọc, bài tập và duyệt doanh nghiệp trực tiếp trên Web CMS thay vì sửa file seed. |
| **Giai đoạn 3** | Khởi tạo `interview-service` (`:8085`), nạp embedding `knowledge-base/` vào `pgvector`, SSE Streaming, `@Tool` gọi `sandbox-service` & **Hybrid `FR-18B` Level/Company Fit (`OWNER_ONLY`)** | Biến tab Phỏng vấn AI từ mô phỏng rule-based thành AI Interviewer thật dựa trên tri thức KB và giúp người học tự định vị Level thực tế + gợi ý lộ trình ôn tập. |
| **Giai đoạn 4** | API Ngân hàng Đề 3 kênh (`PRIVATE_INVITE`, `PUBLIC_CHALLENGE`, `COMMUNITY_PACK`), ẩn Hidden Test Cases, **duyệt `company_hiring_profiles` (Recruiter → Admin)** & chấm Rubric tùy chỉnh | Hoàn thiện trụ cột Tuyển dụng B2B, tách bạch dữ liệu gợi ý công khai khỏi `PRIVATE_INVITE` và nối thẳng đề thi cuối khóa từ Question Bank. |
| **Giai đoạn 5** | Triển khai Judge0 CE trên Linux host (tránh lỗi cgroup WSL2), Sysbox PTY WebSocket (`xterm.js`), Gateway Redis Rate Limit & Langfuse | Đưa hệ thống đạt chuẩn vận hành thực tế cho cả Java/JS/SQL lẫn DevOps container sandbox. |
