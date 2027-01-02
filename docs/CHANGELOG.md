# Nhật Ký Thay Đổi & Quyết Định Kiến Trúc (Changelog & ADR)

Tài liệu này theo dõi toàn bộ lịch sử thay đổi thiết kế và mã nguồn của dự án **Fullstack Study, Lab IDE & AI Mock Interview Platform** qua từng giai đoạn phát triển.

---

## [v0.35.0] - 2027-01-02 — Chuyển Phỏng Vấn Giọng Nói Sang Gemini Live Trực Tiếp (Loại Bỏ STT/TTS Cục Bộ), Sửa DDL PostgreSQL & UTF-8 JDK 21 Sandbox

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #41)
- Giải pháp cũ (`Faster-Whisper` STT + `Piper TTS` + `MediaRecorder` VAD + Web Speech fallback) gặp độ trễ chuyển đổi cao, phát âm tiếng Việt thiếu tự nhiên/lệch dấu, xử lý kém từ tiếng Anh chuyên ngành IT và chưa tách biệt rõ giọng Nam/Nữ.
- Chuyển hoàn toàn sang **Gemini Live Direct Native Audio** (`gemini-2.5-flash-native-audio-latest`) qua WebSocket proxy 2 chiều `/ws/interviews/live`, loại bỏ toàn bộ dịch vụ STT/TTS cục bộ để tinh gọn kiến trúc và nâng chất lượng đàm thoại thời gian thực.

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #42)
- Khắc phục 2 lỗi thực tế khi vận hành trên Windows + PostgreSQL đã có dữ liệu:
  1. Hibernate `ddl-auto: update` lỗi `contains null values` khi thêm các cột `NOT NULL` mới (`account_status`, `publish_status`, `review_status`) và lỗi `value too long for type character varying(500)` với cột `avatar_url`.
  2. Trên JDK 21 Windows (JEP 400), `-Dfile.encoding=UTF-8` không áp dụng cho `System.out`/`System.err`, khiến `LOCAL_JDK21_SANDBOX` in tiếng Việt có dấu thành `?` (`In ra t?m th?i`).

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed / Removed)
1. **Gemini Live Direct Native Audio (`interview-service`, `gateway-service`, `auth-service`, Frontend):**
   - Backend: thêm `spring-boot-starter-websocket` tại [`backend/interview-service/build.gradle.kts`](../backend/interview-service/build.gradle.kts), tạo [`InterviewLiveWebSocketConfig.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/websocket/InterviewLiveWebSocketConfig.java) (proxy WebSocket `/ws/interviews/live` hỗ trợ khung Binary & Text, giọng Nữ `Aoede` / Nam `Charon`, prompt tiếng Việt tự nhiên + từ IT tiếng Anh, buffer 512KB an toàn cho MockMvc), thêm `recordLiveTranscriptTurn(...)` tại [`InterviewOrchestrationService.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/InterviewOrchestrationService.java), mở route `interview-service-ws-route` (`lb:ws://INTERVIEW-SERVICE`) tại [`backend/gateway-service/src/main/resources/application.yml`](../backend/gateway-service/src/main/resources/application.yml) và cho phép `/ws/interviews/**` tại [`SecurityConfig.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/config/SecurityConfig.java).
   - Tinh gọn [`InterviewAiProperties.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/config/InterviewAiProperties.java), [`InterviewModels.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/model/InterviewModels.java) (`LocalAiStatusDto` còn `geminiLiveModel`, `geminiLiveReady`), [`InterviewLlmGateway.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/InterviewLlmGateway.java), [`InterviewRestController.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/controller/InterviewRestController.java) (xóa `POST /voice/stt` & `POST /voice/tts`), [`.env.example`](../.env.example), [`docker-compose.yml`](../docker-compose.yml) và cả 2 file `application.yml`.
   - Frontend: thêm [`useGeminiLiveInterview.ts`](../frontend/src/hooks/useGeminiLiveInterview.ts) (stream PCM16 16kHz, phát PCM16 24kHz nối tiếp, *barge-in*, *Hands-free*, *live captions*), cập nhật [`InterviewPanel.tsx`](../frontend/src/components/InterviewPanel.tsx) (giữ phím `Space` Push-to-Talk, chuyển chọn ngôn ngữ phỏng vấn `Tiếng Việt` / `English` sang `segmented-row` đồng bộ với chọn người phỏng vấn), [`interviewStudio.css`](../frontend/src/components/interviewStudio.css), [`ProgressView.tsx`](../frontend/src/components/ProgressView.tsx), [`apiClient.ts`](../frontend/src/services/apiClient.ts) & [`api.ts`](../frontend/src/types/api.ts).
   - Loại bỏ: `docker/piper-tts/`, `scripts/init-local-ai.ps1`, `frontend/src/hooks/useInterviewVoice.ts`.
   - Kiểm thử: cập nhật [`InterviewOrchestrationAndCareerFitTest.java`](../backend/interview-service/src/test/java/com/study/fullstack/interview/InterviewOrchestrationAndCareerFitTest.java).
2. **Sửa DDL PostgreSQL & SQL Seed:**
   - Thêm SQL `DEFAULT` cho các cột `NOT NULL` tại [`UserEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/UserEntity.java) (`account_status` default `'ACTIVE'`, `avatar_url` chuyển sang `TEXT`), [`StudyCourseEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/StudyCourseEntity.java) (`publish_status` default `'PUBLISHED'`, `review_status` default `'APPROVED'`) và [`LessonEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/LessonEntity.java) (`content_source` default `'KB_SYNC'`, `video_status` default `'COMING_SOON'`).
   - Đồng bộ `avatar_url TEXT` trong [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql).
3. **Sửa UTF-8 tiếng Việt cho `LOCAL_JDK21_SANDBOX`:**
   - Bổ sung `-Dstdout.encoding=UTF-8`, `-Dstderr.encoding=UTF-8`, `-Dsun.stdout.encoding=UTF-8`, `-Dsun.stderr.encoding=UTF-8`, `-Dstdin.encoding=UTF-8` trong [`LocalJavaSandboxExecutor.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/LocalJavaSandboxExecutor.java).
   - Thêm kiểm thử `preservesVietnameseUtf8OutputInLocalJdk21Sandbox` tại [`SandboxJudge0AndLinuxTerminalTest.java`](../backend/sandbox-service/src/test/java/com/study/fullstack/sandbox/SandboxJudge0AndLinuxTerminalTest.java).

---

## [v0.34.3] - 2026-12-31 — Đồng Bộ UI Code Chuẩn Dark IDE (`IdeCodeViewer` & Monaco), Kiểm Duyệt B2B 3 Tab (`Phương án A`) & Đồng Bộ Tài Liệu

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #40)
- Thống nhất trải nghiệm đọc và soạn thảo mã nguồn toàn hệ thống giống hệt **Web IDE của người học** (nền tối lì `#0b0e14`, breadcrumb, đánh số dòng 1:1, tô màu cú pháp Dark+ gồm JSON keys, không nối nét `===`, thanh trạng thái dưới đáy).
- Theo mô hình vận hành thực tế (**Phương án A**), gom toàn bộ kiểm duyệt B2B vào 1 nơi (`Kiểm duyệt Doanh nghiệp` 3 tab) kèm ngăn xem trước nội dung bài đọc & bài tập IDE; chỉ kiểm duyệt khóa **`COMPANY_PUBLIC`** (khóa **`COMPANY_PRIVATE`** để doanh nghiệp tự chốt và phát hành qua mã mời riêng).

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Đồng bộ hiển thị Code & Monaco IDE:**
   - Mở rộng [`syntaxHighlighter.ts`](../frontend/src/utils/syntaxHighlighter.ts) (JSON property keys + `highlightCodeLines`), thêm [`IdeCodeViewer.tsx`](../frontend/src/components/ide/IdeCodeViewer.tsx) & [`ideCodeViewer.css`](../frontend/src/components/ide/ideCodeViewer.css).
   - Áp dụng `IdeCodeViewer` cho [`MarkdownRenderer.tsx`](../frontend/src/components/reading/MarkdownRenderer.tsx), Before/After JSON Snapshot tại [`AuditLogsPage.tsx`](../frontend/src/admin/pages/AuditLogsPage.tsx) và Code Snapshot ứng viên tại [`RecruiterCandidatesPage.tsx`](../frontend/src/recruiter/pages/RecruiterCandidatesPage.tsx).
   - Nhúng trực tiếp Monaco [`IdeCodeEditor.tsx`](../frontend/src/components/ide/IdeCodeEditor.tsx) (cho `starterFiles`) và Monaco Markdown Editor vào [`ContentStudioPage.tsx`](../frontend/src/admin/pages/ContentStudioPage.tsx).
2. **Kiểm duyệt Doanh nghiệp 3 Tab (`Phương án A` — Demo UI):**
   - Nâng cấp [`CompaniesPage.tsx`](../frontend/src/admin/pages/CompaniesPage.tsx) thành 3 tab (*Xác minh Doanh nghiệp* · *Tiêu chí Tuyển dụng* · *Khóa học Doanh nghiệp* `COMPANY_PUBLIC`), bổ sung **Ngăn Xem trước nội dung** (Bài đọc Markdown + Bài tập IDE `IdeCodeViewer` + Quiz) và hành động **Phê duyệt công khai / Từ chối / Thu hồi & Tạm ẩn**.
   - Tinh gọn [`CoursesPage.tsx`](../frontend/src/admin/pages/CoursesPage.tsx) chỉ quản lý **Khóa học hệ thống** (kèm banner lối tắt sang hàng đợi duyệt), cập nhật nhãn & KPI tại [`AdminShell.tsx`](../frontend/src/admin/components/AdminShell.tsx), [`DashboardPage.tsx`](../frontend/src/admin/pages/DashboardPage.tsx), [`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx) & [`opsConsole.css`](../frontend/src/styles/opsConsole.css).
3. **Đồng bộ SQL Seed & Tài liệu:**
   - Cập nhật [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql) đặt `course-co-novacommerce` sang `PENDING_REVIEW` / `DRAFT` idempotent.
   - Đồng bộ [`PROJECT_PLAN.md`](./PROJECT_PLAN.md), [`SRS.md`](./SRS.md) (`v2.23.0`), [`DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md) và [`README.md`](./README.md).

---

## [v0.34.2] - 2026-12-31 — Tách Biệt Quyền Admin: Chỉ Đẩy Khóa Hệ Thống (`CORE`), Chỉ Phê Duyệt / Từ Chối Khóa Doanh Nghiệp

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #39)
- Đảm bảo đúng ranh giới sở hữu nội dung giữa Nền tảng và Doanh nghiệp: Admin chỉ tạo/chỉnh sửa/gắn bài đọc/xuất bản đối với **Khóa học hệ thống (`CORE`: `ROLE` / `LANGUAGE`)**; đối với **Khóa học doanh nghiệp (`COMPANY`)**, nội dung do doanh nghiệp quyết định và Admin chỉ **Phê duyệt (`APPROVED`)** hoặc **Từ chối (`REJECTED`)**.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Backend (`content-service`):**
   - Bổ sung cột `review_status` (`PENDING_REVIEW` | `APPROVED` | `REJECTED`) & `reviewed_reason` vào [`StudyCourseEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/StudyCourseEntity.java) và DDL tại [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql).
   - Seed `course-co-novacommerce` ở trạng thái `PENDING_REVIEW` / `DRAFT` để kiểm thử hàng đợi duyệt ngay lập tức.
   - Chặn (`400 Bad Request`) khi Admin tạo/sửa/đổi trạng thái xuất bản trực tiếp hoặc gắn bài đọc từ Content Studio vào khóa học doanh nghiệp trong [`ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java); bổ sung `PATCH /api/v1/admin/courses/{courseId}/review` tại [`AdminContentRestController.java`](../backend/content-service/src/main/java/com/study/fullstack/content/controller/AdminContentRestController.java) (ghi audit `COMPANY_COURSE_APPROVED` / `COMPANY_COURSE_REJECTED`).
2. **Frontend Admin Console:**
   - Tách [`CoursesPage.tsx`](../frontend/src/admin/pages/CoursesPage.tsx) thành 2 tab rõ ràng: **Khóa học hệ thống** (CRUD/xuất bản đầy đủ) và **Duyệt khóa Doanh nghiệp** (chỉ xem & **Phê duyệt / Từ chối** kèm lý do).
   - Giới hạn khung gắn bài đọc tại [`ContentStudioPage.tsx`](../frontend/src/admin/pages/ContentStudioPage.tsx) chỉ liệt kê khóa hệ thống (`CORE`); cập nhật [`adminApiClient.ts`](../frontend/src/admin/services/adminApiClient.ts), [`adminDemoData.ts`](../frontend/src/admin/data/adminDemoData.ts), [`cmsLocalStore.ts`](../frontend/src/admin/services/cmsLocalStore.ts), [`DashboardPage.tsx`](../frontend/src/admin/pages/DashboardPage.tsx) và [`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx).
3. **Kiểm thử & Tài liệu:** Mở rộng [`AdminControlPlaneIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/AdminControlPlaneIntegrationTest.java), cập nhật [`DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md) và [`SRS.md`](./SRS.md).

---

## [v0.34.1] - 2026-12-31 — Sửa Lưu Trữ Bài Đọc Admin, Liên Kết 2 Chiều Bài Đọc <-> Khóa Ôn, Bỏ UI Đồng Bộ KB & Viết Lại Demo Seed Guide

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #38)
- Khắc phục 3 lỗi thực tế khi kiểm thử Cổng Quản trị: (1) bài đọc chỉnh sửa chưa hiển thị lại sau khi đăng xuất/đăng nhập lại (do chế độ demo chưa lưu `localStorage` và Backend startup chỉ overlay `ADMIN_MANAGED`), (2) bài đọc chưa gắn trực tiếp vào khóa ôn ngay trong trình biên soạn, và (3) phía Người học vẫn ưu tiên dữ liệu tĩnh `STUDY_COURSES` hơn dữ liệu từ Backend DB / chưa tự làm mới khi chuyển từ Admin sang Người học.
- Loại bỏ hoàn toàn phần UI đồng bộ Knowledge Base khỏi Cổng Quản trị theo yêu cầu vận hành đơn giản hơn.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Backend (`content-service`):**
   - Thêm `linkedCourseIds` vào [`AdminContentModels.java`](../backend/content-service/src/main/java/com/study/fullstack/content/model/AdminContentModels.java) và đồng bộ liên kết 2 chiều (`courses.lessonSlugsJson` <-> `lessons`) trong [`ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java), đổi `overlayAdminManagedLessonsFromDatabase()` thành `overlayPersistedLessonsFromDatabase()` để DB luôn là nguồn chân lý khi khởi động lại.
   - Đổi action kiểm toán cập nhật bài học thành `LESSON_UPDATED_CMS` trong [`AdminContentRestController.java`](../backend/content-service/src/main/java/com/study/fullstack/content/controller/AdminContentRestController.java).
2. **Frontend Admin Console & Learner Sync:**
   - Thêm [`cmsLocalStore.ts`](../frontend/src/admin/services/cmsLocalStore.ts) giúp lưu bền vững Khóa ôn & Bài đọc qua `localStorage` khi chạy chế độ Demo offline và phản ánh thẳng sang giao diện Người học.
   - Cập nhật [`ContentStudioPage.tsx`](../frontend/src/admin/pages/ContentStudioPage.tsx) (bỏ badge/banner KB sync và nút khôi phục KB, thêm khung **Gắn bài đọc vào khóa ôn tập** có tìm kiếm & checkbox, sửa được `slug`/chuyên đề khi tạo bài mới, hiển thị badge số khóa đang gắn), [`AuditLogsPage.tsx`](../frontend/src/admin/pages/AuditLogsPage.tsx), [`DashboardPage.tsx`](../frontend/src/admin/pages/DashboardPage.tsx), [`AdminShell.tsx`](../frontend/src/admin/components/AdminShell.tsx) (hiển thị nhãn `Đồng bộ Backend DB` / `Lưu cục bộ Demo`), [`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx), [`adminApiClient.ts`](../frontend/src/admin/services/adminApiClient.ts) & [`opsConsole.css`](../frontend/src/styles/opsConsole.css).
   - Sửa [`apiClient.ts`](../frontend/src/services/apiClient.ts) (`ls.title || seedLesson?.title` ưu tiên Backend DB + fallback `cmsLocalStore`) và [`App.tsx`](../frontend/src/App.tsx) (tự làm mới khóa ôn & `activeCourse` khi chuyển từ Admin sang Người học).
3. **Kiểm thử & Tài liệu:** Mở rộng [`AdminControlPlaneIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/AdminControlPlaneIntegrationTest.java) kiểm chứng tạo bài đọc mới gắn khóa ôn -> hiện ngay ở `GET /api/v1/courses/{slug}` -> gỡ liên kết biến mất ngay; viết lại [`DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md).

---

## [v0.34.0] - 2026-12-31 — Hoàn Thiện 100% Phân Hệ 7 (`FR-26`..`FR-28` & `FR-18B` Duyệt Tiêu Chí): API `/api/v1/admin/**`, `auth.admin_audit_logs` & Content Studio Dual-Source Thật

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #37)
- Hoàn thiện trọn vẹn **Phân hệ 7 (`FR-26`..`FR-28`)**, nâng tổng tiến độ dự án lên **~84%** (**Phân hệ 1–7 đều đạt 100%**).
- Thiết lập hợp đồng `AdminAuditRecorder` & `AdminRoleGuard` trong `common-lib` để `auth-service`, `content-service` và `interview-service` đều kiểm soát chặt `ROLE_ADMIN` và ghi chung nhật ký kiểm toán append-only vào `auth.admin_audit_logs` mà không tạo vòng lặp phụ thuộc giữa các module Gradle.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Shared RBAC & Audit (`backend/common-lib`):**
   - Thêm [`AdminAuditRecorder.java`](../backend/common-lib/src/main/java/com/study/fullstack/common/audit/AdminAuditRecorder.java), [`AdminAccessDeniedException.java`](../backend/common-lib/src/main/java/com/study/fullstack/common/security/AdminAccessDeniedException.java) và [`AdminRoleGuard.java`](../backend/common-lib/src/main/java/com/study/fullstack/common/security/AdminRoleGuard.java) (`403` RFC 7807 tại `GlobalRestExceptionHandler.java`).
2. **`auth-service` (`FR-26`) & `gateway-service`:**
   - Mở rộng `UserEntity` (`account_status`: `ACTIVE`/`LOCKED`/`DISABLED`, `last_login_at`), `CompanyEntity` (`reviewed_reason`); chặn login (`423`/`403`) và refresh khi tài khoản bị khóa/vô hiệu hóa.
   - Thêm [`AdminAuditLogEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/AdminAuditLogEntity.java) (`auth.admin_audit_logs`), [`AdminAuditService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AdminAuditService.java), [`AdminAuthService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AdminAuthService.java) (chống tự hạ quyền/tự khóa & bảo vệ Admin hoạt động cuối cùng) và [`AdminAuthRestController.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/controller/AdminAuthRestController.java) (`@PreAuthorize("hasRole('ADMIN')")`).
   - Thêm rule `.requestMatchers("/api/v1/admin/**").hasRole("ADMIN")` tại `SecurityConfig.java` và thêm `/api/v1/admin/knowledge-sync/**` tại `gateway-service/src/main/resources/application.yml`.
   - Seed idempotent doanh nghiệp chờ duyệt `CloudScale Labs` (`talent@cloudscale.io`) và 2 bản ghi kiểm toán khởi đầu.
3. **`interview-service` (`FR-18B` Admin Approval):**
   - Bổ sung các cột kiểm duyệt vào `CompanyHiringProfileEntity`, seed 2 hồ sơ `PENDING_REVIEW` (`hp-cloudscale-fs-pending`, `hp-novapay-be-pending`) và thêm [`AdminHiringProfileService.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/AdminHiringProfileService.java) + [`AdminHiringProfileRestController.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/controller/AdminHiringProfileRestController.java).
4. **`content-service` (`FR-27` & `FR-28` Dual-Source CMS):**
   - Mở rộng `StudyCourseEntity` (`publish_status`, `updated_at`), `LessonEntity` (`content_source`, `original_kb_markdown`, `video_status`, `video_url`, `quizzes_json`, `updated_at`) và thêm `LessonJpaRepository`.
   - Lọc chỉ trả khóa `PUBLISHED` trên danh mục người học (`GET /api/v1/courses`), overlay bản `ADMIN_MANAGED` từ DB khi khởi động, tạo [`AdminContentModels.java`](../backend/content-service/src/main/java/com/study/fullstack/content/model/AdminContentModels.java) và [`AdminContentRestController.java`](../backend/content-service/src/main/java/com/study/fullstack/content/controller/AdminContentRestController.java) (CRUD khóa/bài/bài tập/quiz, `reset-from-kb`, `POST /api/v1/admin/knowledge-sync`).
5. **Frontend `frontend/src/admin/`, SQL Seeds & Tests:**
   - Thêm [`adminApiClient.ts`](../frontend/src/admin/services/adminApiClient.ts) và nối thật toàn bộ 6 trang trong [`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx), [`UsersPage.tsx`](../frontend/src/admin/pages/UsersPage.tsx), [`AuditLogsPage.tsx`](../frontend/src/admin/pages/AuditLogsPage.tsx) (fallback êm về demo data khi offline).
   - Cập nhật DDL idempotent tại [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql) và thêm [`AdminControlPlaneIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/AdminControlPlaneIntegrationTest.java).

---

## [v0.33.0] - 2026-12-30 — Chuyển Sang Combo 2 Voice Local (`Faster-Whisper` + `Piper TTS` + `MediaRecorder` VAD) & Google Gemini 2.5 Flash Cho Toàn Bộ AI

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #36)
- Giải quyết triệt để tình trạng chậm và dễ ngắt của Web Speech API bằng bộ thu âm `MediaRecorder` + Web Audio RMS **VAD** kết hợp container Docker **`Faster-Whisper` STT** và **`Piper TTS`** (`--profile ai-local`, không tốn phí).
- Theo yêu cầu tối ưu phần cứng máy cá nhân, toàn bộ tác vụ AI (hội thoại 6 bước, chấm Rubric JSON mode, review code IDE, giải thích `FR-18B` & embeddings ngữ nghĩa) chuyển hẳn sang **Google AI API (`gemini-2.5-flash` + `text-embedding-004`)**, không cần cài hoặc chạy Ollama local.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Docker & Cấu hình (`ai-local`):**
   - Tạo [`docker/piper-tts/Dockerfile`](../docker/piper-tts/Dockerfile), [`docker/piper-tts/server.py`](../docker/piper-tts/server.py) (`vi_VN-vais1000-medium` & `en_US-lessac-medium`, cổng `8002`) và [`scripts/init-local-ai.ps1`](../scripts/init-local-ai.ps1).
   - Cập nhật [`docker-compose.yml`](../docker-compose.yml) (thêm `faster-whisper` `:8000` & `piper-tts` `:8002`, bỏ `ollama`), [`.env.example`](../.env.example), [`backend/build.gradle.kts`](../backend/build.gradle.kts) và `application.yml` (`AI_PROVIDER=gemini`, multipart `10MB/12MB`).
2. **Backend `interview-service`:**
   - Cập nhật [`InterviewAiProperties.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/config/InterviewAiProperties.java), [`InterviewModels.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/model/InterviewModels.java) (`VoiceSttResponseDto`, `LocalAiStatusDto`), [`InterviewLlmGateway.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/InterviewLlmGateway.java) (Gemini 2.5 Flash chat + JSON grading + `text-embedding-004` + Faster-Whisper multipart STT + Piper WAV TTS), [`CareerFitAssessmentEngine.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/CareerFitAssessmentEngine.java), [`InterviewOrchestrationService.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/InterviewOrchestrationService.java) và [`InterviewRestController.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/controller/InterviewRestController.java) (`GET /voice/status`, `POST /voice/stt`, `POST /voice/tts`).
3. **Frontend & Tài liệu:**
   - Nâng cấp [`useInterviewVoice.ts`](../frontend/src/hooks/useInterviewVoice.ts) (`MediaRecorder` + RMS VAD + fallback `SpeechRecognition`), [`InterviewPanel.tsx`](../frontend/src/components/InterviewPanel.tsx) (dải trạng thái Gemini / Faster-Whisper / Piper, thước âm lượng mic, nút chuyển nguồn STT & hiển thị độ trễ `ms`), [`interviewStudio.css`](../frontend/src/components/interviewStudio.css), [`apiClient.ts`](../frontend/src/services/apiClient.ts) & [`api.ts`](../frontend/src/types/api.ts).
   - Cập nhật [`CONFIGURATION_KEYS_GUIDE.md`](./CONFIGURATION_KEYS_GUIDE.md), [`SRS.md`](./SRS.md) (`v2.21.0`), [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) & [`README.md`](./README.md).

---

## [v0.32.0] - 2026-12-30 — Lấp Đầy Các Điểm Còn Thiếu Của Phân Hệ 6 (`FR-14`..`FR-19` & `FR-18B`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #35)
- Hoàn thiện các chi tiết chuyên sâu còn thiếu sau bản v0.31.0 để khớp trọn vẹn đặc tả `FR-14`..`FR-19` và `FR-18B` (gồm chọn ngôn ngữ code đồng bộ IDE, phân tích từng câu, `@Tool` 3 bước có phân tích Big-O tĩnh, `aiExplanation` Hybrid, nút làm thử đề công khai, 1-click `flashcards/sync`, xem lại transcript/scorecard lịch sử và đồng bộ bảng tổng hợp `PROJECT_PLAN.md`).

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Backend `interview-service`:**
   - Thêm `QuestionAnalysisDto`, `FlashcardSyncResponseDto` và trường `scorecard` vào `InterviewSessionDto` tại [`InterviewModels.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/model/InterviewModels.java).
   - Nâng cấp [`DefaultInterviewClientsConfig.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/client/DefaultInterviewClientsConfig.java) gọi HTTP thật sang `:8081`/`:8082`/`:8083` kèm fallback an toàn.
   - Nâng cấp [`InterviewLlmGateway.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/InterviewLlmGateway.java): truyền lịch sử đa lượt (8 lượt gần nhất) vào LLM, phân tích tĩnh Big-O/patterns (`O(n^2)`, `Map/Set`, `FOR UPDATE`, `AbortController`) khi review code IDE, và thêm `generateCareerFitExplanation` (`FR-18B` Hybrid).
   - Nâng cấp [`CareerFitAssessmentEngine.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/CareerFitAssessmentEngine.java), [`InterviewOrchestrationService.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/InterviewOrchestrationService.java) và [`InterviewRestController.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/controller/InterviewRestController.java): sinh `questionAnalyses`, ghi đủ 3 tool (`read_workspace_files`, `execute_code_with_judge0`, `retrieve_kb_context`), trả `scorecard` khi `GET /sessions/{id}` (`FR-19`) và thêm `POST /sessions/{id}/flashcards/sync` (`FR-18`).
2. **Frontend `FR-14`, `FR-18`, `FR-18B`, `FR-19`:**
   - Thêm chọn **Ngôn ngữ lập trình** đồng bộ Web IDE trong [`InterviewPanel.tsx`](../frontend/src/components/InterviewPanel.tsx), hiển thị **Phân tích từng câu trả lời**, nối nút 1-click **Thêm câu yếu vào Flashcards SM-2** gọi `POST /flashcards/sync` và nút **Làm thử đề công khai** (`linkedChallengeBankId`).
   - Nâng cấp [`ProgressView.tsx`](../frontend/src/components/ProgressView.tsx) & [`interviewStudio.css`](../frontend/src/components/interviewStudio.css): nhấn từng dòng lịch sử để **xem lại transcript đầy đủ, phân tích từng câu, citation KB & nút Nghe lại TTS**.
3. **Kiểm thử & Đồng bộ tài liệu:** Mở rộng [`InterviewOrchestrationAndCareerFitTest.java`](../backend/interview-service/src/test/java/com/study/fullstack/interview/InterviewOrchestrationAndCareerFitTest.java) (test chặn tool thứ 6 trả `429`, `questionAnalyses`, replay `scorecard`, `flashcards/sync`) và đồng bộ [`PROJECT_PLAN.md`](./PROJECT_PLAN.md), [`SRS.md`](./SRS.md), [`README.md`](./README.md).

---

## [v0.31.0] - 2026-12-30 — Hoàn Thiện 100% Phân Hệ 6 (`FR-14`..`FR-19` & `FR-18B`): `interview-service`, Quy Trình Phỏng Vấn Tự Nhiên & 2 Chế Độ Đánh Máy / Giọng Nói

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #34)
- Hoàn thiện trọn vẹn **Phân hệ 6 (`FR-14`..`FR-19` & `FR-18B`)**, nâng tổng tiến độ toàn dự án lên **~79%** (Phân hệ 1–6 đều đạt **100%**).
- Tách rõ **2 chế độ giao tiếp phỏng vấn**: **Đánh máy (`TYPING`)** và **Giọng nói (`VOICE`)** kèm **giọng đọc Nhà tuyển dụng AI** (hỗ trợ 2 nhân vật, Tiếng Việt/Anh, optional OpenAI TTS + fallback `SpeechSynthesis`) và micro nhận diện giọng nói trực tiếp cho ứng viên, theo **quy trình phỏng vấn tự nhiên 6 giai đoạn**.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Backend `backend/interview-service` (port `8085` + Unified JVM `:8080`):**
   - Thêm 5 JPA entities & repositories schema `interview.*` (`interview_sessions`, `interview_messages`, `interview_evaluations`, `company_hiring_profiles`, `user_career_readiness`) + DDL idempotent trong [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql).
   - Thêm [`InterviewLlmGateway.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/InterviewLlmGateway.java) (bọc `<candidate_answer>`/`<candidate_code>`, hỗ trợ OpenAI Chat/TTS, Gemini & fallback RAG tự nhiên), [`CareerFitAssessmentEngine.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/CareerFitAssessmentEngine.java) (`FR-18B` `OWNER_ONLY`, cô lập `PRIVATE_INVITE`), [`InterviewOrchestrationService.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/service/InterviewOrchestrationService.java) (SSE Streaming, `maxToolSteps <= 5`) và [`InterviewRestController.java`](../backend/interview-service/src/main/java/com/study/fullstack/interview/controller/InterviewRestController.java).
   - Nối `@Primary` in-process adapters trong [`FullstackBackendApplication.java`](../backend/src/main/java/com/study/fullstack/FullstackBackendApplication.java), mở route trong [`SecurityConfig.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/config/SecurityConfig.java).
2. **Frontend Dual-Mode Interview & `FR-18B` UI:**
   - Thêm [`useInterviewVoice.ts`](../frontend/src/hooks/useInterviewVoice.ts) (TTS Nhà tuyển dụng + STT micro) & [`interviewStudio.css`](../frontend/src/components/interviewStudio.css).
   - Nâng cấp [`InterviewPanel.tsx`](../frontend/src/components/InterviewPanel.tsx), [`InterviewPage.tsx`](../frontend/src/pages/InterviewPage.tsx), [`ProgressView.tsx`](../frontend/src/components/ProgressView.tsx), [`ProgressPage.tsx`](../frontend/src/pages/ProgressPage.tsx), [`apiClient.ts`](../frontend/src/services/apiClient.ts), [`api.ts`](../frontend/src/types/api.ts) và [`App.tsx`](../frontend/src/App.tsx).
3. **Kiểm thử:** Thêm [`InterviewOrchestrationAndCareerFitTest.java`](../backend/interview-service/src/test/java/com/study/fullstack/interview/InterviewOrchestrationAndCareerFitTest.java) & mở rộng [`UnifiedBackendIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/UnifiedBackendIntegrationTest.java).

---

## [v0.30.0] - 2026-12-30 — Tinh Gọn Phòng Học, Kéo Giãn Danh Sách Bài Học, Bình Luận Cá Nhân (`FR-29`) & Trung Tâm Thông Báo Kiểu Facebook (`FR-30` Demo UI)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #33)
- Tối ưu trải nghiệm đọc và thực hành trong Phòng học Course Player: cho phép người học tự kéo giãn độ rộng danh sách bài học ở mức vừa phải (`260px–480px`) và loại bỏ các nút ít dùng (*Về bài đang học*, *Thi thử AI cuối khóa*) để giảm nhiễu thị giác.
- Chuyển cột bên phải Diễn đàn từ *Hoạt động của bạn* sang **Bình luận của cá nhân** giúp người học/nhà tuyển dụng/quản trị viên tra cứu và nhảy nhanh tới chính các bình luận đã viết.
- Bổ sung **Demo UI Trung tâm Thông báo kiểu Facebook (`FR-30`)** thống nhất trên thanh tiêu đề của cả 3 vai trò (`:5173`) mà chưa cần phụ thuộc Backend.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Phòng học Course Player (`FR-04B`):**
   - Thêm thanh kéo dọc `.curriculum-resizer` trong [`CourseCurriculumSidebar.tsx`](../frontend/src/components/CourseCurriculumSidebar.tsx), [`StudyPage.tsx`](../frontend/src/pages/StudyPage.tsx) và [`styles.css`](../frontend/src/styles.css) (giới hạn `260px–480px`, tối đa `45%` khung chứa, mặc định `340px`, nhấp đúp để đặt lại, lưu `localStorage` `fs_curriculum_sidebar_width_v1`, tự ẩn trên mobile `<= 960px`).
   - Gỡ bỏ nút **Về bài đang học** và **Thi thử AI cuối khóa** khỏi [`CourseCurriculumSidebar.tsx`](../frontend/src/components/CourseCurriculumSidebar.tsx), [`CoursePlayerFooter.tsx`](../frontend/src/components/CoursePlayerFooter.tsx), [`CourseCatalogView.tsx`](../frontend/src/components/CourseCatalogView.tsx), [`CoursesPage.tsx`](../frontend/src/pages/CoursesPage.tsx) và [`App.tsx`](../frontend/src/App.tsx) cùng khối CSS `.curriculum-footer` không còn sử dụng.
2. **Diễn đàn Cộng đồng (`FR-29`):**
   - Cập nhật [`CommunityForumView.tsx`](../frontend/src/components/CommunityForumView.tsx) & [`communityForum.css`](../frontend/src/components/communityForum.css): thay khối *Hoạt động của bạn* ở Right Rail thành **Bình luận của cá nhân** (tổng hợp số bình luận đã viết, lượt thích nhận được, trích đoạn `@mention`, bài viết gốc và bấm để tự mở rộng + cuộn/làm nổi bật đúng bình luận).
3. **Trung tâm Thông báo kiểu Facebook (`FR-30` Demo UI):**
   - Thêm [`notificationsDemo.ts`](../frontend/src/data/notificationsDemo.ts), [`NotificationBellMenu.tsx`](../frontend/src/components/layout/NotificationBellMenu.tsx) và [`notificationMenu.css`](../frontend/src/components/layout/notificationMenu.css): badge đỏ chưa đọc, bộ lọc *Tất cả / Chưa đọc*, nhóm *Mới / Trước đó*, avatar tròn kèm icon phân loại, menu `...` (*Đánh dấu tất cả đã đọc*, *Xóa thông báo đã đọc*, *Khôi phục dữ liệu mẫu*), hover quick actions, hỗ trợ Sáng/Tối & `.ops-scope`, lưu `localStorage`.
   - Gắn trực tiếp lên [`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx), [`RecruiterShell.tsx`](../frontend/src/recruiter/components/RecruiterShell.tsx) và [`AdminShell.tsx`](../frontend/src/admin/components/AdminShell.tsx).

---

## [v0.29.0] - 2026-12-30 — Hoàn Thiện 100% Phân Hệ 5 (`FR-11`..`FR-13`), Sửa `clear` Trên `xterm.js` PTY & Đồng Bộ Graphify

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #32)
- Loại bỏ hoàn toàn `ConcurrentHashMap`/`synchronizedList` trong `progress-service`, đưa toàn bộ tiến độ, ghi chú và thẻ SM-2 xuống PostgreSQL/H2 schema `progress.*` tách biệt tuyệt đối theo `userId` (chống IDOR).
- Nâng tổng tiến độ dự án lên **~69%** (Phân hệ 1–5 đều đạt **100%**).
- Đồng bộ lại đồ thị **Graphify** (`docs/graphify/`) lên commit `c183bad` (`2,187` nodes, `5,344` edges, `102` communities) và cập nhật trạng thái xanh cho `progress-service`.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Backend `progress-service` (`FR-11`..`FR-13`):**
   - Thêm 3 JPA Entity ([`UserLessonProgressEntity.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/entity/UserLessonProgressEntity.java), [`StudyNoteEntity.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/entity/StudyNoteEntity.java), [`FlashcardEntity.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/entity/FlashcardEntity.java)) và 3 JPA Repository.
   - Thêm [`Sm2SpacedRepetitionCalculator.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/service/Sm2SpacedRepetitionCalculator.java) và [`ProgressTrackingService.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/service/ProgressTrackingService.java) (auto-seed 6 thẻ SM-2 khởi đầu theo user, CRUD ghi chú, bảo vệ không tụt `COMPLETED`, Skill Radar 7 chuyên đề).
   - Nâng cấp [`ProgressRestController.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/controller/ProgressRestController.java), đăng ký entity/repo vào [`FullstackBackendApplication.java`](../backend/src/main/java/com/study/fullstack/FullstackBackendApplication.java), bổ sung Prometheus exposure và cập nhật DDL idempotent tại [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql).
2. **Frontend Progress, SM-2 & Sửa `xterm.js` `clear`:**
   - Cập nhật [`api.ts`](../frontend/src/types/api.ts), [`apiClient.ts`](../frontend/src/services/apiClient.ts), [`App.tsx`](../frontend/src/App.tsx), [`ProgressPage.tsx`](../frontend/src/pages/ProgressPage.tsx), [`ProgressView.tsx`](../frontend/src/components/ProgressView.tsx) nối thật Skill Radar, số bài đạt chuẩn, số thẻ cần ôn, `EF` và ngày ôn tiếp.
   - Sửa lỗi `clear` / `Ctrl+L` bị 2 dòng prompt trong [`XtermPtyTerminal.tsx`](../frontend/src/components/ide/XtermPtyTerminal.tsx) bằng chuỗi ANSI nguyên tử `\x1b[2J\x1b[3J\x1b[H`.
3. **Graphify & Kiểm thử:**
   - Cập nhật [`docs/graphify/PROJECT_SCHEMA.md`](./graphify/PROJECT_SCHEMA.md) và [`docs/graphify/project_schema.html`](./graphify/project_schema.html).
   - Thêm [`ProgressPersistenceAndSm2Test.java`](../backend/progress-service/src/test/java/com/study/fullstack/progress/ProgressPersistenceAndSm2Test.java) (`:progress-service:test` PASS) và mở rộng [`UnifiedBackendIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/UnifiedBackendIntegrationTest.java) (`BUILD SUCCESSFUL in 1m 32s`); Frontend `tsc --noEmit` + `vite build` đạt (`exit 0`).

---

## [v0.28.0] - 2026-12-29 — Hoàn Thiện 100% Phân Hệ 4 (`FR-25`): Gateway Rate Limiter, RBAC, Prometheus Observability & Production CI/CD

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #31)
- Hoàn thành **100% toàn bộ 4 phân hệ `P0`** (`FR-01`..`FR-10B`, `FR-25`), nâng tổng tiến độ 10 phân hệ lên **~64%**.
- Triển khai Rate Limiter 4 tầng chạy ngay sau `JwtGatewayGlobalFilter` (order `-50`) để ưu tiên khóa hạn mức theo `X-User-Id` đã xác thực (fallback IP thật), bảo vệ hiệu quả Auth, Judge0 và LLM AI mà không phụ thuộc cứng vào Redis khi chạy local/test.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Gateway Rate Limiter, RBAC & Observability (`backend/gateway-service/`):**
   - Thêm [`GatewayRateLimitProperties.java`](../backend/gateway-service/src/main/java/com/study/fullstack/gateway/config/GatewayRateLimitProperties.java) và [`GatewayRateLimiterGlobalFilter.java`](../backend/gateway-service/src/main/java/com/study/fullstack/gateway/security/GatewayRateLimiterGlobalFilter.java) (`AUTH`, `JUDGE0`, `LLM`, `GENERAL`, Redis Lua atomic script + fallback in-memory, `429` RFC 7807 + `Retry-After` + `X-RateLimit-*` + Micrometer Counter).
   - Nâng cấp [`JwtGatewayGlobalFilter.java`](../backend/gateway-service/src/main/java/com/study/fullstack/gateway/security/JwtGatewayGlobalFilter.java): bảo vệ `/api/v1/admin/**`, `/api/v1/recruiter/**`, `/api/v1/interviews/**` và kiểm tra RBAC trả `403 Forbidden` RFC 7807.
   - Thêm [`CorrelationIdGlobalFilter.java`](../backend/gateway-service/src/main/java/com/study/fullstack/gateway/observability/CorrelationIdGlobalFilter.java) (`X-Request-Id` + `gateway.http.requests` Timer), thêm `micrometer-registry-prometheus` vào `libs.versions.toml` / `build.gradle.kts` / `gateway-service/build.gradle.kts`, và expose `/actuator/prometheus`.
2. **Docker Production, Observability & CI/CD:**
   - Thêm [`backend/.dockerignore`](../backend/.dockerignore), sửa [`backend/Dockerfile`](../backend/Dockerfile) copy full multi-module workspace và bổ sung `HEALTHCHECK /actuator/health`.
   - Thêm [`docker/observability/prometheus.yml`](../docker/observability/prometheus.yml) và [`docker-compose.prod.yml`](../docker-compose.prod.yml) (GHCR images + `--profile observability` với Prometheus & Grafana).
   - Cập nhật [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) (kiểm tra `*.pem`/`*.key`, validate 3 file compose, chạy đủ test các module) và [`.github/workflows/cd.yml`](../.github/workflows/cd.yml) (deploy `docker-compose.prod.yml` kèm health smoke check + tùy chọn Render/Railway deploy hook).
   - Cập nhật [`.env.example`](../.env.example) với khóa mẫu `GATEWAY_RATE_LIMIT_*`, `GHCR_OWNER`, `IMAGE_TAG`, `GRAFANA_ADMIN_PASSWORD`, `LANGFUSE_*`.
3. **Kiểm thử tự động:**
   - Thêm [`GatewaySecurityAndRateLimiterTest.java`](../backend/gateway-service/src/test/java/com/study/fullstack/gateway/GatewaySecurityAndRateLimiterTest.java) (`:gateway-service:test` PASS).
   - Mở rộng [`UnifiedBackendIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/UnifiedBackendIntegrationTest.java) xác nhận `/actuator/health` & `/actuator/prometheus` trả `200 OK` (`BUILD SUCCESSFUL in 39s`).
   - Kiểm chứng cả 3 cấu hình `docker compose config --quiet`: `ALL_COMPOSE_CONFIGS_VALID=OK`.

---

## [v0.27.0] - 2026-12-28 — Hoàn Thiện 100% Phân Hệ 3 (`FR-07`..`FR-10B`): JDK 21 Sandbox Thật, Judge0 Batch/Callback, Sysbox DevOps Manager & `xterm.js` WebSocket PTY

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #30)
- Đóng toàn bộ hạng mục tồn đọng của **Phân hệ 3 (`FR-07`..`FR-10B`)** (`85%` -> **`100%`**), nâng mức hoàn thành MVP Tự học (`P0`, Phân hệ 1–4) lên **95%** (~62% toàn hệ thống).
- Khi Judge0 CE (`:2358`) gặp giới hạn cgroups trên Docker Desktop WSL2, bổ sung **`LocalJavaSandboxExecutor`** để biên dịch & chạy **Java 21 thật** cô lập (trong khi vẫn giữ overlay [`docker-compose.judge0-linux.yml`](../docker-compose.judge0-linux.yml) cho host Linux production).
- Tích hợp **`DevOpsContainerManager`** ép buộc `--runtime=sysbox-runc` (cấm tuyệt đối `--privileged`), tự động thu hồi phiên idle sau 20 phút, và gắn **`xterm.js`** WebSocket JSON PTY vào cả `StudyPage` lẫn `InterviewPage`.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Backend `sandbox-service` (`LocalJavaSandboxExecutor`, Judge0 Batch/Callback, `DevOpsContainerManager`):**
   - Thêm [`LocalJavaSandboxExecutor.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/LocalJavaSandboxExecutor.java) biên dịch `javac` / chạy `java -Xmx128m` (timeout `<= 5s`, `stdin`/`stdout`/`stderr`, chặn API nguy hiểm `Runtime.getRuntime`, `ProcessBuilder`, `java.nio.file`, `java.net`, `System.exit`, reflection).
   - Nâng cấp [`Judge0ExecutionService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/Judge0ExecutionService.java) & [`SandboxRestController.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/controller/SandboxRestController.java): thêm `POST /api/v1/sandboxes/{id}/judge0/batch`, `PUT /api/v1/sandboxes/judge0/callback` (kiểm tra `X-Auth-Token`), `POST /api/v1/sandboxes/{id}/verify`, và mở rộng `/runtime-status`.
   - Thêm [`DevOpsContainerManager.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/DevOpsContainerManager.java), `@Scheduled` cleanup idle 20 phút trong [`SandboxWorkspaceService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/SandboxWorkspaceService.java), và lệnh `act` (`nektos/act` dry-run / `--list`) cùng sửa lỗi map aliasing trong [`LinuxTerminalService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/LinuxTerminalService.java).
   - Nâng cấp [`TerminalWebSocketConfig.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/websocket/TerminalWebSocketConfig.java) hỗ trợ giao thức JSON (`?protocol=json`: `command`, `resize`, `ctrl_c`, `ping`) giữ tương thích ngược plain-text.
   - Bổ sung [`docker/devops-sandbox/Dockerfile`](../docker/devops-sandbox/Dockerfile) (non-root `USER learner`, `hadolint`, `actionlint`, `nektos/act`, `nginx`, `docker-cli`) và [`docker-compose.judge0-linux.yml`](../docker-compose.judge0-linux.yml).
2. **Frontend `xterm.js` Interactive WebSocket PTY:**
   - Cài đặt `@xterm/xterm` và `@xterm/addon-fit`; thêm [`XtermPtyTerminal.tsx`](../frontend/src/components/ide/XtermPtyTerminal.tsx) & [`xtermPty.css`](../frontend/src/components/ide/xtermPty.css) theo chuẩn `Architectural Mineral` (`TRANSITION_ALL=0`, `EM_DASH=0`, `TINY_FONT=0`).
   - Cập nhật [`IdeTerminalPanel.tsx`](../frontend/src/components/ide/IdeTerminalPanel.tsx), [`WebIdeWorkspace.tsx`](../frontend/src/components/ide/WebIdeWorkspace.tsx), [`useIdeWorkspace.ts`](../frontend/src/hooks/useIdeWorkspace.ts), [`apiClient.ts`](../frontend/src/services/apiClient.ts), [`StudyPage.tsx`](../frontend/src/pages/StudyPage.tsx), [`InterviewPage.tsx`](../frontend/src/pages/InterviewPage.tsx) và [`App.tsx`](../frontend/src/App.tsx).
3. **Kiểm thử tự động:**
   - Mở rộng [`SandboxJudge0AndLinuxTerminalTest.java`](../backend/sandbox-service/src/test/java/com/study/fullstack/sandbox/SandboxJudge0AndLinuxTerminalTest.java) (9/9 pass) và [`UnifiedBackendIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/UnifiedBackendIntegrationTest.java) (pass); Frontend `tsc --noEmit` & `vite build` đạt (`exit 0`).

---

## [v0.26.0] - 2026-12-28 — Hoàn Thiện 100% Phân Hệ 2 (`FR-04`..`FR-06`): Apache POI `.docx`, SHA-256/Webhook Sync, Hybrid Search & `Ctrl+K` Modal

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #29)
- Đóng toàn bộ các hạng mục tồn đọng của **Phân hệ 2 (`FR-04`..`FR-06`)** (`85%` -> **`100%`**) để kho tri thức `knowledge-base/` tự động đồng bộ gia tăng, hỗ trợ cả `.docx`, và tra cứu nhanh toàn văn/ngữ nghĩa ngay từ trình duyệt (`Ctrl+K`).
- Dùng thiết kế **dual-engine search (`POSTGRES_TSVECTOR_PGVECTOR` + `H2_HYBRID_VECTOR` fallback)** với vector ngữ nghĩa 128 chiều có mở rộng đồng nghĩa Việt–Anh để chạy tốt trên cả Supabase/PostgreSQL 17 `pgvector` lẫn môi trường H2/unit test mà không phụ thuộc API key LLM.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Apache POI `.docx` & Đồng bộ gia tăng (`FR-05`):**
   - Nâng cấp [`DocxToMarkdownConverter.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/DocxToMarkdownConverter.java) duyệt `IBodyElement` giữ đúng thứ tự xen kẽ bảng/đoạn văn, Heading 1–4, bold/italic/inline monospace, khối code và blockquote.
   - Bổ sung 3 entity/repository: `KnowledgeSyncDocumentEntity`, `KnowledgeSyncLogEntity`, `KnowledgeChunkEntity` + cập nhật `V1__init_content_schema.sql`, `docker/postgres/seed_demo.sql`, `supabase/seed_demo.sql`.
   - Nâng cấp [`ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java) & [`ContentRestController.java`](../backend/content-service/src/main/java/com/study/fullstack/content/controller/ContentRestController.java): SHA-256 hash sync tôn trọng `ADMIN_MANAGED`, `POST /api/v1/knowledge-sync/upload-docx`, `GET /api/v1/knowledge-sync/history` và `POST /api/v1/knowledge-sync/github-webhook` (`X-Hub-Signature-256` HMAC-SHA256).
   - Cập nhật route `/api/v1/knowledge/**` tại Gateway (`application.yml`), miễn JWT riêng cho webhook HMAC (`JwtGatewayGlobalFilter.java`), mở permit trong `SecurityConfig.java` và thêm `KB_GITHUB_WEBHOOK_SECRET` vào `.env.example`.
2. **Tìm kiếm Toàn văn & Ngữ nghĩa (`FR-06`) + Modal `Ctrl+K`:**
   - Tạo [`KnowledgeSearchService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/KnowledgeSearchService.java) (chunking H2/H3, hash per chunk, 128-dim embedding, PostgreSQL `tsvector` GIN + `pgvector` `<=>` và H2 hybrid fallback) qua `GET /api/v1/knowledge/search`.
   - Tạo [`KnowledgeSearchModal.tsx`](../frontend/src/components/KnowledgeSearchModal.tsx) & [`knowledgeSearch.css`](../frontend/src/components/knowledgeSearch.css), gắn nút tìm kiếm `Ctrl+K` trên [`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx) và [`App.tsx`](../frontend/src/App.tsx).
3. **Kiểm thử & Tài liệu:** Mở rộng [`ContentCatalogServiceTest.java`](../backend/content-service/src/test/java/com/study/fullstack/content/ContentCatalogServiceTest.java) (+4 test) và [`UnifiedBackendIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/UnifiedBackendIntegrationTest.java); cập nhật [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md) (`100%`), [`docs/SRS.md`](./SRS.md) (`v2.15.0`), và [`AGENTS.md`](../AGENTS.md).

---

## [v0.25.1] - 2026-12-28 — Gợi Ý Từng Bước 3 Cấp Độ Cho Bài Tập Web IDE (`Progressive Hints`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #28)
- Giúp người học tự gỡ vướng ngay trong khung bài tập Web IDE mà không cần xem toàn bộ lời giải ngay từ đầu, thông qua cơ chế mở dần gợi ý 3 cấp độ (*Hướng tiếp cận* → *Cấu trúc & API* → *Khung mã tham khảo*) kết hợp tô màu cú pháp kiểu IDE và thao tác chèn nhanh vào editor.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
- Tạo [`exerciseHintsDemo.ts`](../frontend/src/data/exerciseHintsDemo.ts) chứa bộ gợi ý 3 cấp độ cho 12 chuyên đề cốt lõi (`spring-boot-microservices`, `spring-data-jpa-hibernate`, `transactions-isolation-locking`, `index-query-optimization`, `java-core-deep-dive`, `react-core`, `javascript-typescript`, `docker-containerization`, `ci-cd-aws-deployment`, `microservices-master-guide`, `message-broker-kafka-rabbitmq`, `ai-integration-foundation`) kèm bộ sinh gợi ý động theo `activeChecks`.
- Tạo [`ExerciseHintsPanel.tsx`](../frontend/src/components/ide/ExerciseHintsPanel.tsx) và [`exerciseHints.css`](../frontend/src/components/ide/exerciseHints.css) tái sử dụng `highlightCodeToHtml` (Dark+ syntax highlight, số dòng, nút **Sao chép**, nút **Chèn vào IDE**, tự reset khi đổi bài tập và nhắc tiêu chí đầu tiên chưa đạt).
- Tích hợp vào [`ExercisePromptPane.tsx`](../frontend/src/components/ide/ExercisePromptPane.tsx) và [`StudyPage.tsx`](../frontend/src/pages/StudyPage.tsx).
- Đồng bộ [`docs/SRS.md`](./SRS.md) (`FR-07`) và [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md) (Phân hệ 3).

---

## [v0.25.0] - 2026-12-28 — Chuyển Hướng `FR-29` Sang Diễn Đàn Thảo Luận Cộng Đồng (Social Forum Demo UI)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #27)
- Sau khi đánh giá thực tế, phần **Đánh giá Công ty 1–5 sao** không phù hợp đặt chung ở giai đoạn hiện tại (rủi ro review ảo/pháp lý và cần tách hướng thiết kế riêng sau này).
- Chuyển hướng **`FR-29`** sang **Diễn đàn Thảo luận & Chia sẻ Cộng đồng** theo mô hình bảng tin mạng xã hội (bài đăng, code snippet, `#hashtag`, thích, lưu bài, bình luận/trả lời 2 cấp, ẩn danh, ghim và ẩn kiểm duyệt) để phục vụ trực tiếp nhu cầu hỏi đáp kỹ thuật giữa Người học, Nhà tuyển dụng và Quản trị viên.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Frontend Demo Diễn đàn Cộng đồng (`FR-29` — `P3`, không gọi API Backend):**
   - Tạo [`communityForumDemo.ts`](../frontend/src/data/communityForumDemo.ts) (6 bài đăng mẫu bám sát chủ đề dự án, hàm tính thẻ thịnh hành, định dạng thời gian tương đối và lưu đồng bộ qua `localStorage` `fs_community_forum_demo_v1`).
   - Tạo [`CommunityForumView.tsx`](../frontend/src/components/CommunityForumView.tsx), [`ForumPage.tsx`](../frontend/src/pages/ForumPage.tsx) và [`communityForum.css`](../frontend/src/components/communityForum.css) hỗ trợ Sáng/Tối, trình soạn bài kèm code snippet & ẩn danh, lọc chủ đề/thẻ `#hashtag`/đã lưu, sắp xếp, thích, lưu bài, bình luận 2 cấp và quyền *Ghim bài* / *Ẩn kiểm duyệt* cho `ROLE_ADMIN`.
   - Đấu nối vào cả 3 cổng trên `:5173`: Người học ([`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx), [`LeftNavDrawer.tsx`](../frontend/src/components/layout/LeftNavDrawer.tsx), [`App.tsx`](../frontend/src/App.tsx)), Nhà tuyển dụng ([`RecruiterShell.tsx`](../frontend/src/recruiter/components/RecruiterShell.tsx), [`RecruiterPortalApp.tsx`](../frontend/src/recruiter/RecruiterPortalApp.tsx)), và Quản trị viên ([`AdminShell.tsx`](../frontend/src/admin/components/AdminShell.tsx), [`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx)).
2. **Đồng bộ Tài liệu:** Cập nhật [`docs/SRS.md`](./SRS.md) (`v2.14.0`), [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md), [`docs/DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md) (Kịch bản #9), [`docs/README.md`](./README.md) và [`AGENTS.md`](../AGENTS.md).

---

## [v0.24.0] - 2026-12-23 — Hoàn Thiện 100% Phân Hệ 1 (`FR-01`..`FR-03`): OAuth2 Set Password, Doanh Nghiệp `PENDING -> VERIFIED`, Lockout Reset & Redis Rate Limit

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #26)
- Đóng toàn bộ các hạng mục tồn đọng của **Phân hệ 1 (Xác thực, OAuth2, Onboarding & Hồ sơ)** trong [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md) (`90%` -> **`100%`**) để nền tảng `P0` vận hành an toàn và khép kín trên cả Backend lẫn Frontend.
- Thiết kế **Redis + automatic in-memory fallback** (`AuthRateLimiterService`) với Lua script atomic (`INCR` + `EXPIRE` + `TTL`) và `management.health.redis.enabled=false` để đảm bảo dev local/H2 vẫn chạy mượt khi Redis chưa bật, đồng thời kích hoạt khóa phân tán ngay khi Redis sẵn sàng.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Đặt mật khẩu cục bộ cho tài khoản OAuth2 thuần (`POST /api/v1/auth/password/set`):**
   - Cập nhật [`AuthApplicationService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AuthApplicationService.java) và [`AuthRestController.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/controller/AuthRestController.java): chặn `409 Conflict` (`password-already-set`) nếu tài khoản đã có mật khẩu `LOCAL`, trả `AuthUserDto` đã bổ sung `"LOCAL"` vào `providers`.
   - Đấu nối Frontend (`setPassword` trong [`authService.ts`](../frontend/src/services/authService.ts), [`AuthContext.tsx`](../frontend/src/context/AuthContext.tsx), tab *Bảo mật & mật khẩu* của [`ProfileSettingsView.tsx`](../frontend/src/components/ProfileSettingsView.tsx) hiển thị form *"Đặt mật khẩu cục bộ"* khi `!providers.includes('LOCAL')`).
2. **Luồng Đăng ký, Nâng cấp & Xác minh Doanh nghiệp (`auth.companies`):**
   - Thêm [`CompanyEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/CompanyEntity.java) & [`CompanyJpaRepository.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/repository/CompanyJpaRepository.java), seed tự động `VietFin Tech` (`VERIFIED`) trong [`AuthDemoDataInitializer.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/config/AuthDemoDataInitializer.java).
   - Tự tạo bản ghi `PENDING` khi đăng ký `ROLE_RECRUITER`; bổ sung `GET/POST /api/v1/users/me/company` (nâng cấp `ROLE_LEARNER` -> `ROLE_RECRUITER`, cấp lại JWT mang claims `companyId`/`companyStatus`) và `PATCH /api/v1/auth/companies/{companyId}/verification` (`@PreAuthorize("hasRole('ADMIN')")` + RFC 7807 `403`).
   - Cập nhật [`JwtGatewayGlobalFilter.java`](../backend/gateway-service/src/main/java/com/study/fullstack/gateway/security/JwtGatewayGlobalFilter.java) strip & bơm `X-Company-Id`, `X-Company-Status`; thêm route `/api/v1/users/me/company` về `auth-service` trong [`gateway-service/application.yml`](../backend/gateway-service/src/main/resources/application.yml).
   - Bổ sung input *Tên miền doanh nghiệp* trong [`AuthPage.tsx`](../frontend/src/pages/AuthPage.tsx) và tab **Doanh nghiệp** trong [`ProfileSettingsView.tsx`](../frontend/src/components/ProfileSettingsView.tsx).
3. **Brute-Force Lockout (`423`) & Redis/Fallback Rate Limit (`429`):**
   - Bổ sung `retryAfterSeconds` + `extraProperties` vào [`AuthProblemException.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/exception/AuthProblemException.java) và header `Retry-After` trong [`AuthExceptionHandler.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/exception/AuthExceptionHandler.java).
   - Sửa lỗi reset bộ đếm sau khi `locked_until` hết hạn trong `AuthApplicationService.login`, trả `remainingAttempts` khi sai `< 5` lần và `423 Locked` + `Retry-After` + `lockedUntil` khi khóa.
   - Tạo [`AuthRateLimiterService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AuthRateLimiterService.java) bảo vệ `/login` & `/register`; thêm cấu hình mẫu vào [`.env.example`](../.env.example), [`libs.versions.toml`](../backend/gradle/libs.versions.toml) và các `application.yml`.
4. **Kiểm thử & Tài liệu:**
   - Mở rộng [`AuthFlowIntegrationTest.java`](../backend/auth-service/src/test/java/com/study/fullstack/auth/AuthFlowIntegrationTest.java) thêm 4 bài test tích hợp (OAuth2 setPassword, Recruiter/Learner company upgrade & Admin verify, brute-force expiry reset, rate limit `429` + `Retry-After`); cập nhật [`UnifiedBackendIntegrationTest.java`](../backend/src/test/java/com/study/fullstack/UnifiedBackendIntegrationTest.java).
   - Cập nhật [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md) (`Phân hệ 1 -> 100%`) và [`docs/SRS.md`](./SRS.md) (`v2.13.0`).

---

## [v0.23.0] - 2026-12-23 — Demo UI Đánh Giá Công Ty (`FR-29`) & Bổ Sung Điểm Hay/Dở + Ưu Tiên (`P0`–`P3`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #25)
- Bổ sung góc nhìn minh bạch về quy trình phỏng vấn, chất lượng kỹ thuật, văn hóa và tốc độ phản hồi HR trước khi người học nộp CV thông qua tính năng **Đánh giá Công ty 1–5 sao, xác minh CV/phỏng vấn & bình luận** (`FR-29`).
- Theo yêu cầu, hiện tại chỉ triển khai **bản Frontend Demo thuần** (không gọi API / Backend, dùng chung `localStorage` `fs_company_reviews_demo_v1` trên cổng `5173`) để kiểm thử trải nghiệm trên cả 3 vai trò trước khi quyết định đầu tư Backend.
- Rà soát và xếp hạng **mức độ ưu tiên (`P0` -> `P3`)** kèm **Điểm hay / Điểm dở (Trade-offs)** cho toàn bộ 10 phân hệ chức năng để tránh đầu tư dàn trải vào các tính năng phụ thuộc cộng đồng (*cold-start*) trước khi hoàn thiện MVP lõi.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
1. **Frontend Demo Đánh giá Công ty (`FR-29` — `P3`):**
   - Tạo [`companyReviewsDemo.ts`](../frontend/src/data/companyReviewsDemo.ts) (4 công ty, 8 đánh giá 2–5 sao, hàm tính điểm trung bình, phân bổ sao, `% khuyên ứng tuyển` và đồng bộ `localStorage`).
   - Tạo [`CompanyReviewsView.tsx`](../frontend/src/components/CompanyReviewsView.tsx), [`CompanyReviewsPage.tsx`](../frontend/src/pages/CompanyReviewsPage.tsx) và [`companyReviews.css`](../frontend/src/components/companyReviews.css) hỗ trợ Sáng/Tối, lọc sao/nguồn xác minh, đăng ẩn danh, bình luận thảo luận, nút *Hữu ích*, *Phản hồi đại diện công ty* (`ROLE_RECRUITER`) và *Ẩn kiểm duyệt / Hiển thị lại* (`ROLE_ADMIN`).
   - Đấu nối vào cả 3 cổng trên `:5173`: [`LeftNavDrawer.tsx`](../frontend/src/components/layout/LeftNavDrawer.tsx) / [`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx) / [`App.tsx`](../frontend/src/App.tsx), [`RecruiterShell.tsx`](../frontend/src/recruiter/components/RecruiterShell.tsx) / [`RecruiterPortalApp.tsx`](../frontend/src/recruiter/RecruiterPortalApp.tsx), và [`AdminShell.tsx`](../frontend/src/admin/components/AdminShell.tsx) / [`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx).
2. **Đồng bộ Tài liệu, Đánh giá Điểm hay/Dở & Ưu tiên (`P0`–`P3`):**
   - Cập nhật [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md) (10 phân hệ, thêm cột ưu tiên `P0`–`P3`, bảng Điểm hay/Điểm dở & lý do ưu tiên, Phân hệ 10 và Giai đoạn 6).
   - Cập nhật [`docs/SRS.md`](./SRS.md) (`v2.11.0` -> **`v2.12.0`**, thêm Module I `FR-29`, Phase 5 và mục `6.2`).
   - Cập nhật [`docs/DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md) (Kịch bản kiểm thử số 9), [`docs/README.md`](./README.md) và [`AGENTS.md`](../AGENTS.md).

---

## [v0.22.0] - 2026-12-15 — Hợp Nhất Cổng Admin Về Port `5173` & Demo UI Vai Trò Nhà Tuyển Dụng (`ROLE_RECRUITER`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #24)
- Việc chạy hai máy chủ Vite tách rời (`frontend/` `:5173` và `admin-frontend/` `:5174`) làm phức tạp trải nghiệm dev local và kịch bản demo.
- Hợp nhất toàn bộ 3 vai trò (`ROLE_LEARNER`, `ROLE_RECRUITER`, `ROLE_ADMIN`) vào **một SPA duy nhất tại `frontend/` (`:5173`)**, dùng `React.lazy` + `Suspense` để tách chunk và giữ giao diện Operations Control Plane tách biệt hoàn toàn với không gian học tập mà không cần cross-origin cookie handoff.
- Đồng thời xây dựng **Cổng Nhà tuyển dụng tương tác (`frontend/src/recruiter/`)** chuyên biệt cho `ROLE_RECRUITER` kèm luồng tạo tiêu chí `FR-18B` gửi Admin duyệt, tuân thủ nghiêm ranh giới riêng tư `OWNER_ONLY` và cô lập dữ liệu `PRIVATE_INVITE`.

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed / Removed)
1. **Hợp nhất Cổng Quản trị về `:5173` (`frontend/src/admin/`) & Dọn `:5174`:**
   - Di dời toàn bộ Cổng Quản trị vào [`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx), [`AdminShell.tsx`](../frontend/src/admin/components/AdminShell.tsx) và 6 trang (`DashboardPage`, `UsersPage`, `CompaniesPage` tách riêng **2 tab nút bấm trên header** gồm *Xác minh Doanh nghiệp* và *Tiêu chí Tuyển dụng*, `CoursesPage`, `ContentStudioPage` tái sử dụng [`MarkdownRenderer.tsx`](../frontend/src/components/reading/MarkdownRenderer.tsx), `AuditLogsPage`).
   - Cô lập toàn bộ CSS control-plane trong [`opsConsole.css`](../frontend/src/styles/opsConsole.css) dưới selector `.ops-scope` để tránh xung đột với Workspace của Người học.
   - Làm sạch toàn bộ văn bản hiển thị trên Admin, Recruiter và `AuthPage.tsx`: loại bỏ mã nội bộ (`ROLE_*`, `FR-*`, `RBAC`, tên bảng/enum thô) và rút gọn mô tả súc tích.
   - Xóa `AdminHandoffView.tsx`, loại bỏ `VITE_ADMIN_CONSOLE_URL` khỏi [`.env.example`](../.env.example) / [`frontend/.env.example`](../frontend/.env.example) và gỡ thư mục mã nguồn `admin-frontend/`.
2. **Demo UI Cổng Nhà tuyển dụng ([`RecruiterPortalApp.tsx`](../frontend/src/recruiter/RecruiterPortalApp.tsx)):**
   - Tạo 5 trang tương tác cho `ROLE_RECRUITER` tại `frontend/src/recruiter/`: `RecruiterDashboardPage`, `CompanyProfileHiringPage` (cấu hình 5 trọng số `FR-18B` tổng `100%` gửi Admin duyệt `PENDING_REVIEW`), `RecruiterBanksPage` (ẩn `expectedKeyPoints` & `hiddenTestCases`), `RecruiterInvitesPage` (phát hành/thu hồi `INV-*`) và `RecruiterCandidatesPage` (Rubric 5 trục, Judge0 stats, Code Snapshot, Integrity Signals phi trừng phạt, Transcript & đánh giá HR).
3. **Điều hướng Vai trò & Điền nhanh Demo trên `:5173`:**
   - Cập nhật [`App.tsx`](../frontend/src/App.tsx) phân tuyến theo `ROLE_ADMIN` / `ROLE_RECRUITER` (bỏ qua Onboarding, hỗ trợ chuyển qua lại chế độ *Xem giao diện Người học* qua [`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx) & [`LeftNavDrawer.tsx`](../frontend/src/components/layout/LeftNavDrawer.tsx)).
   - Bổ sung 3 nút điền nhanh tài khoản Demo (`Người học`, `Nhà tuyển dụng`, `Quản trị viên`) ở chế độ đăng nhập trong [`AuthPage.tsx`](../frontend/src/pages/AuthPage.tsx).
4. **Đồng bộ Tài liệu:** Cập nhật [`AGENTS.md`](../AGENTS.md), [`docs/SRS.md`](./SRS.md) (`v2.11.0`), [`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md), [`docs/DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md) và [`docs/README.md`](./README.md).

---

## [v0.21.1] - 2026-12-15 — Đặc Tả Chức Năng Đánh Giá Level Thực Tế & Mức Độ Phù Hợp Công Ty (`FR-18B` / SRS `v2.10.0`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #23)
- Bổ sung năng lực định vị bản thân sau phỏng vấn AI cho người học: trả lời trực tiếp 2 câu hỏi *"Trình độ thực tế của tôi đang ở Level nào so với mục tiêu?"* và *"Tôi phù hợp với mô hình / công ty nào nhất và cần học bù gì?"*.
- Định vị rõ đây là công cụ **tự rèn luyện & đánh giá cá nhân (`OWNER_ONLY`)** — không phải nền tảng công khai hay tìm kiếm ứng viên cho doanh nghiệp.

### ✨ Nội dung bổ sung vào tài liệu đặc tả & quy ước
1. **[`docs/SRS.md`](./SRS.md) (`v2.10.0`) — Thêm mục `FR-18B` & Mở rộng Schema/API:**
   - **Hai tầng dữ liệu (`1c`) & Ước lượng thực tế (`2b`):** Đánh giá tức thời trên Scorecard ngay sau phiên phỏng vấn + tổng hợp tích lũy (`user_career_readiness`) theo thời gian tại `ProgressPage`, ước lượng `estimated_level` (`Fresher`..`Senior`), `level_confidence` và `level_gaps`.
   - **So khớp 2 tầng (`3c`) + Chấm Hybrid (`4a`):** Tính `% Fit` định lượng phía Backend qua trọng số 5 trục Rubric × Judge0 × Tech Stack/Level cho cả **4 nhóm mô hình công ty** và **Hồ sơ Tiêu chí Công ty (`company_hiring_profiles`)**; LLM chỉ sinh lời giải thích bám chứng cứ thực tế.
   - **Riêng tư & Cô lập `PRIVATE_INVITE`:** Chỉ hiển thị cho chính chủ tài khoản (`GET /api/v1/users/me/career-fit`); không public cho Recruiter; loại trừ toàn bộ bộ đề `PRIVATE_INVITE` khỏi tập gợi ý và tắt phần gợi ý công ty khác khi đang làm đề `PRIVATE_INVITE`.
   - **Quy trình Duyệt (`Recruiter` tạo → `Admin` duyệt) & 3 Điểm hiển thị UI (`6b`):** `POST/PUT /api/v1/recruiter/hiring-profiles` → `PATCH /api/v1/admin/hiring-profiles/{id}/review` (ghi `admin_audit_logs`); hiển thị trên Scorecard, `ProgressPage` và gợi ý Khóa ôn bù lỗ hổng.
2. **[`docs/PROJECT_PLAN.md`](./PROJECT_PLAN.md), [`docs/README.md`](./README.md), [`AGENTS.md`](../AGENTS.md):**
   - Cập nhật quy ước bảo mật/cô lập dữ liệu `FR-18B`, bổ sung checklist công việc vào Phân hệ 5, 6, 8 và lộ trình Giai đoạn 3–4.

---

## [v0.21.0] - 2026-12-15 — Chuyển Điều Hướng Header Sang Left Overlay Drawer Kiểu GitHub

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #22)
- Thanh điều hướng giữa header (`.studio-nav-tabs`) chiếm bề ngang khi dùng chung với phòng học Web IDE / chế độ responsive.
- Chuyển toàn bộ mục điều hướng sang ngăn kéo trái dạng **overlay slide-over** theo phong cách GitHub (`LeftNavDrawer.tsx`), mặc định ẩn, chỉ mở khi bấm nút menu góc trên trái, không đẩy bố cục trang và làm mờ nền phía sau (`backdrop-filter: blur(4px)`).

### ✨ Các thành phần thêm mới & cập nhật (Added / Changed)
- Tạo [`LeftNavDrawer.tsx`](../frontend/src/components/layout/LeftNavDrawer.tsx) render qua `createPortal(..., document.body)`, hỗ trợ đóng bằng nút `×`, phím `Esc`, click vùng nền mờ và khóa cuộn trang khi mở.
- Cập nhật [`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx) thay dải tab giữa header bằng nút trigger ☰ góc trên trái + tên trang hiện tại; giữ bộ chuyển Sáng/Tối và menu tài khoản ở góc phải.
- Bổ sung CSS overlay & responsive trong [`styles.css`](../frontend/src/styles.css) đảm bảo `0` `transition: all` và tôn trọng `prefers-reduced-motion`.

---

## [v0.20.1] - 2026-12-14 — Thực Thi Thật Truy Vấn SQL Trong Bộ Nhớ Cô Lập (`SQL_SANDBOX_PG`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #21)
- Trước đây, khi chưa có Judge0 CE (`:2358`), nhánh fallback cho ngôn ngữ SQL (`languageId = 82`) trong `Judge0ExecutionService` chỉ kiểm tra từ khóa rồi trả về chuỗi mẫu cố định (`expectedOutput`), khiến các thao tác thực tế như `INSERT` nhiều bản ghi hoặc thay đổi dữ liệu trong bảng tạm không phản ánh đúng kết quả truy vấn `SELECT`.

### ✨ Các thành phần thêm mới & nâng cấp (Added / Changed)
1. **Isolated Ephemeral In-Memory SQL Executor ([`SqlSandboxExecutor.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/SqlSandboxExecutor.java)):**
   - Mở database H2 `MODE=PostgreSQL` riêng biệt theo từng lượt chạy (`DB_CLOSE_DELAY=0`), tách chuỗi câu lệnh theo dấu `;` an toàn với chuỗi/comment, hỗ trợ `BEGIN` / `COMMIT` / `ROLLBACK`, `CREATE TEMP TABLE`, `INSERT` nhiều dòng, `SELECT ... FOR UPDATE`, `CREATE INDEX` và `EXPLAIN`.
   - Trả về bảng kết quả thực tế định dạng chuẩn `psql` (`col | ...`, `(N rows)`), đồng thời chặn các hàm đọc/ghi tệp hoặc escape Java (`FILE_READ`, `CSVREAD`, `CREATE ALIAS`, `CALL`), giới hạn `queryTimeout <= 3s`, `maxRows <= 200`, tối đa `50` câu lệnh.
2. **Tích hợp & Kiểm thử (`Judge0ExecutionService.java`, `SandboxJudge0AndLinuxTerminalTest.java`):**
   - Đấu nối [`Judge0ExecutionService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/Judge0ExecutionService.java) sử dụng `SqlSandboxExecutor` (`SQL_SANDBOX_PG`) cho `languageId = 82` khi chạy cục bộ/fallback.
   - Bổ sung unit test xác nhận multi-row `INSERT`, transaction `BEGIN ... FOR UPDATE ... COMMIT`, `ROLLBACK`, `EXPLAIN`, lỗi SQL thực và guardrail bảo mật.

---

## [v0.20.0] - 2026-12-14 — Nâng Cấp Trình Soạn Thảo Web IDE Lên Monaco Editor Chuẩn Thư Viện

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #20)
- Trình gợi ý mã nguồn tự viết trước đây (`codeSuggestions.ts` trên `<textarea>`) còn thiếu từ khóa/method chuẩn thư viện, không phân tích AST/type thực tế cho TypeScript/JavaScript/React và dễ gây khó chịu khi gõ nhanh hoặc nhấn `Enter`.
- Tích hợp **Monaco Editor** (`@monaco-editor/react` + `monaco-editor`) đóng gói nội bộ qua Vite 5 Web Workers (không phụ thuộc CDN ngoài), mang lại trải nghiệm IntelliSense chuẩn VS Code kèm bảng gợi ý chuyên biệt cho hệ sinh thái bài ôn của dự án.

### ✨ Các thành phần thêm mới & nâng cấp (Added / Changed)
1. **Cấu hình Monaco Local Workers & TypeScript/React Language Service (`frontend/src/utils/monacoSetup.ts`):**
   - Nạp trực tiếp `editor.worker`, `ts.worker`, `json.worker`, `css.worker`, `html.worker` qua Vite `?worker`; định nghĩa theme `'mineral-dark'` đồng nhất bảng màu `#131722` / Cobalt `#2563eb`.
   - Khai báo `addExtraLib` định nghĩa kiểu cốt lõi của `react` (`useState`, `useEffect`, `useMemo`, `useCallback`, `useRef`, `useTransition`, `memo`, event types) để các bài ôn React/TypeScript có đầy đủ gợi ý & signature help.
2. **Completion Providers Theo Thư Viện (`frontend/src/utils/monacoProviders.ts`):**
   - Đăng ký `CompletionItemProvider` chuẩn snippet cho **Java 21 / Spring Boot / OpenFeign / JPA / Resilience4j** (`System.out.`, `Collectors.`, `Optional.`, `Executors.`, `CompletableFuture.`, annotations `@RestController`, `@FeignClient`, `@BatchSize`, `@DynamicUpdate`, `@CircuitBreaker`...), **PostgreSQL SQL** (`FOR UPDATE`, `EXPLAIN (ANALYZE, BUFFERS)`, `CREATE INDEX`, Window functions), **Dockerfile**, **YAML** (GitHub Actions + Docker Compose), **Nginx** và **Gradle Kotlin DSL**.
3. **Thay thế `IdeCodeEditor.tsx` (`@monaco-editor/react`):**
   - Đặt `fontLigatures: false` giữ tách nét `===`, `!==`, `=>`; bật `acceptSuggestionOnCommitCharacter: false`, `acceptSuggestionOnEnter: 'smart'`, `fixedOverflowWidgets: true` và đồng bộ các file trong workspace qua Monaco Model URI.
   - Giữ phím tắt `Ctrl+S` (Lưu), `Ctrl+Enter` (Chạy kiểm thử) và thanh trạng thái `Ln, Col`.

---

## [v0.19.0] - 2026-12-14 — Tối Ưu Web IDE: Gợi Ý Code Thông Minh, Kết Quả Terminal & Tắt Ligatures (`===`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #19)
- Trình soạn thảo Web IDE (`IdeCodeEditor`) trước đây chỉ là `<textarea>` thuần chưa có gợi ý cú pháp (`suggest code`), font `JetBrains Mono` bật mặc định OpenType ligatures khiến chuỗi `===`, `!==`, `=>`, `<=`, `>=` bị nối nét gây khó phân biệt, và khi chạy bài tập hoặc gõ lệnh trong lúc sandbox đang khởi tạo/offline, Terminal dễ bị đẩy thấp hoặc im lặng không hiển thị đầy đủ stdout/stderr.

### ✨ Các cải tiến (Changed / Added)
1. **Engine Gợi Ý Mã Nguồn & Trải Nghiệm Soạn Thảo (`frontend/src/utils/codeSuggestions.ts`, `IdeCodeEditor.tsx`):**
   - Bổ sung hệ thống gợi ý theo ngữ cảnh (`.` member completion, `@` Spring annotation, từ khóa/snippet Java 21, TypeScript/React, PostgreSQL SQL, Dockerfile, YAML, Nginx, Gradle Kotlin DSL và dynamic identifiers ngay trong tệp/workspace).
   - Hỗ trợ phím tắt `Ctrl+Space` mở gợi ý, `ArrowUp`/`ArrowDown` + `Tab`/`Enter` để chèn, `Ctrl+Enter` chạy kiểm thử, tự động thụt lề (`Tab` / `Enter`), auto-close ngoặc/nháy kép và thanh trạng thái `Ln, Col`.
2. **Tắt Font Ligatures Trên Toàn Bộ Code & Terminal (`styles.css`, `admin.css`):**
   - Áp dụng `font-variant-ligatures: none; font-feature-settings: 'liga' 0, 'calt' 0;` cho trình soạn thảo, syntax highlight overlay, Terminal, khối code Markdown và Admin Console để `===` luôn tách 3 dấu `=` rõ ràng và giữ thẳng hàng con trỏ `<textarea>` với `<pre>`.
3. **Hiển Thị Rõ Kết Quả Thực Thi & Cải Thiện Sandbox Fallback (`useIdeWorkspace.ts`, `localJsRunner.ts`, `IdeTerminalPanel.tsx`, `useSplitPaneResize.ts`, `Judge0ExecutionService.java`):**
   - Bổ sung Web Worker sandbox cục bộ ([`localJsRunner.ts`](../frontend/src/utils/localJsRunner.ts)) để chạy thật mã JS/TS thuần không import ngoài khi chưa kết nối Judge0 Live.
   - Sửa `executeTerminalCommand` không bỏ qua khi `sandbox` chưa sẵn sàng, nâng chiều cao mặc định Terminal (`240px`), sửa công thức kéo theo mép dưới khung làm việc, bổ sung nút `Mở rộng`/`Thu gọn` và luôn in rõ `[STDOUT]`/`[STDERR]`/`[COMPILE ERROR]` + PASS/FAIL checklist.
   - Nâng cấp [`Judge0ExecutionService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/Judge0ExecutionService.java) trích xuất `System.out.println(...)` / `console.log(...)` cả với biểu thức nối chuỗi & biến.

---

## [v0.18.0] - 2026-12-14 — Chuyển Lưu Trữ Ảnh Đại Diện (Avatar) Từ Base64 Sang Cloudinary CDN

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #18)
- Việc mã hóa ảnh thành Base64 Data URL (`data:image/...`) lưu trực tiếp vào PostgreSQL gây phình kích thước bảng `auth.users` và payload JSON của `/api/v1/auth/login` và `/api/v1/users/me/profile`.
- Chuyển sang tải tệp ảnh trực tiếp lên **Cloudinary CDN** từ `auth-service` (`Signed Upload` SHA-1 hoặc `Upload Preset`) và chỉ lưu `avatar_url VARCHAR(500)` (`https://res.cloudinary.com/...`) kèm `avatar_public_id VARCHAR(255)` trong DB để hỗ trợ dọn dẹp ảnh cũ khi người dùng đổi/xóa ảnh.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Backend Cloudinary Upload & Cleanup (`auth-service` + `gateway-service`):**
   - [`CloudinaryAvatarService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/CloudinaryAvatarService.java) & [`CloudinaryAvatarServiceTest.java`](../backend/auth-service/src/test/java/com/study/fullstack/auth/CloudinaryAvatarServiceTest.java): Validate PNG/JPG/WebP `<= 2MB`, ký SHA-1 tải ảnh lên `https://api.cloudinary.com/v1_1/{cloudName}/image/upload` (hoặc Unsigned Preset) và xóa ảnh cũ qua `/image/destroy`.
   - [`UserProfileRestController.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/controller/UserProfileRestController.java): Bổ sung `POST /api/v1/users/me/avatar` (`multipart/form-data`) và `DELETE /api/v1/users/me/avatar`; cập nhật định tuyến tại Gateway [`application.yml`](../backend/gateway-service/src/main/resources/application.yml).
2. **Database Schema & Environment:**
   - [`UserEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/UserEntity.java), [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql), [`supabase/seed_demo.sql`](../supabase/seed_demo.sql): Giới hạn `avatar_url VARCHAR(500)`, thêm cột `avatar_public_id VARCHAR(255)` và từ chối chuỗi Base64 `data:image/` ở [`AuthApplicationService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AuthApplicationService.java).
   - [`.env.example`](../.env.example), [`scripts/start-backend-dev.ps1`](../scripts/start-backend-dev.ps1), [`docs/CONFIGURATION_KEYS_GUIDE.md`](./CONFIGURATION_KEYS_GUIDE.md): Bổ sung các biến `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_PRESET`, `CLOUDINARY_AVATAR_FOLDER`.
3. **Frontend Upload UI (`frontend/`):**
   - [`authService.ts`](../frontend/src/services/authService.ts), [`AuthContext.tsx`](../frontend/src/context/AuthContext.tsx), [`ProfileSettingsView.tsx`](../frontend/src/components/ProfileSettingsView.tsx): Loại bỏ `FileReader.readAsDataURL`, gửi `FormData` trực tiếp lên `/api/v1/users/me/avatar` và hỗ trợ `DELETE /api/v1/users/me/avatar`.

---

## [v0.17.0] - 2026-12-13 — Kết Hợp Judge0 CE + Linux Terminal Theo Bài Ôn & Làm Giàu Database Bài Tập

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #17)
- Cần thống nhất trải nghiệm thực hành cho từng bài ôn: bài lập trình (Java 21, TypeScript, JS, SQL) chạy được biên dịch Judge0 CE lẫn thao tác dòng lệnh Linux trên cùng workspace; bài DevOps (`6-DevOps`) chạy trực tiếp Linux Terminal kèm kiểm tra cú pháp (`hadolint`, `nginx -t`, `actionlint`, `docker compose config`) và tự chấm checklist.
- Đồng bộ đầy đủ 21 bài tập cho tất cả 15 tài liệu `knowledge-base/` vào bảng PostgreSQL `content.lesson_exercises` và lưu lịch sử phiên thực thi trong `sandbox.sandbox_sessions` & `sandbox.judge0_executions`.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Backend Content Exercises (`content-service` + PostgreSQL):**
   - [`LessonExerciseEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/LessonExerciseEntity.java), [`LessonExerciseJpaRepository.java`](../backend/content-service/src/main/java/com/study/fullstack/content/repository/LessonExerciseJpaRepository.java) & [`LessonExerciseCatalogSeeder.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/LessonExerciseCatalogSeeder.java): Bổ sung 21 bài tập chuẩn phủ đủ 15 bài KB (Java 21, TypeScript, JS, SQL, Nginx, Docker, CI/CD, AI Guardrails) và API `GET /api/v1/lessons/{lessonSlug}/exercises`.
   - [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql): Nâng cấp idempotent cho `content.lesson_exercises`, `sandbox.sandbox_sessions` và `sandbox.judge0_executions`.
2. **Judge0 CE Adapter & Stateful Linux Terminal (`sandbox-service`):**
   - [`Judge0ExecutionService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/Judge0ExecutionService.java): Tích hợp Judge0 CE (`POST /submissions?base64_encoded=true&wait=true`, tắt mạng, giới hạn CPU/RAM) kèm fallback evaluator khi Docker Judge0 chưa bật và lưu lịch sử DB.
   - [`LinuxTerminalService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/LinuxTerminalService.java): Shell Linux có trạng thái theo từng sandbox, đồng bộ file 2 chiều với Web IDE (`touch`, `rm`, `mv`, `cp`, `echo >`), tích hợp `hadolint`, `nginx -t`, `actionlint`, `verify` và `judge0 run`.
   - [`SandboxRestController.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/controller/SandboxRestController.java): Bổ sung `POST /api/v1/sandboxes/{id}/judge0/run`, `GET /api/v1/sandboxes/{id}/executions` và `GET /api/v1/sandboxes/runtime-status`.
3. **Giao diện Web IDE + Judge0 + Linux Terminal (`frontend/`):**
   - [`useIdeWorkspace.ts`](../frontend/src/hooks/useIdeWorkspace.ts), [`IdeTerminalPanel.tsx`](../frontend/src/components/ide/IdeTerminalPanel.tsx), [`ExercisePromptPane.tsx`](../frontend/src/components/ide/ExercisePromptPane.tsx), [`IdeToolbar.tsx`](../frontend/src/components/ide/IdeToolbar.tsx), [`apiClient.ts`](../frontend/src/services/apiClient.ts): Kết hợp 4 tab (`Linux Terminal` với lịch sử lệnh mũi tên lên/xuống + nút lệnh nhanh theo bài, `Kết quả Judge0` + lịch sử chạy, `Input (stdin)` + Expected Output, `Dịch vụ & Runtime`) và tự động đồng bộ hoàn thành bài ôn.

---

## [v0.16.0] - 2026-12-12 — Đăng Nhập Dùng Chung (`:5173`) → Điều Hướng `ROLE_ADMIN` & Demo Cổng Quản Trị `admin-frontend/` (`:5174`)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #16)
- Người dùng yêu cầu giữ **một trang đăng nhập dùng chung duy nhất** cho tất cả vai trò, nhưng khi đăng nhập tài khoản `ROLE_ADMIN` phải tự động chuyển sang một ứng dụng có giao diện quản trị khác biệt hoàn toàn (`admin-frontend/` `:5174`) và tránh truyền JWT trên URL.
- Cho phép bản demo `admin-frontend/` chạy độc lập trên `:5174`, **kết nối thật với Backend ở luồng Xác thực (`refresh` / `login` / `logout`)** và mô phỏng đầy đủ 6 phân hệ quản trị bằng Interactive Demo State trước khi triển khai các endpoint `/api/v1/admin/**` ở Backend.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Cổng Quản trị Độc lập (`admin-frontend/`) — Operations Control Plane (Port `5174`):**
   - Bố cục thanh điều hướng trái cố định (`Left Rail` 248px) + Top Bar hỗ trợ Sáng/Tối (`Architectural Mineral`), hoàn toàn tách biệt với giao diện học tập của Learner (`frontend/`).
   - **Real Auth Client & Strict Guard (`adminAuthService.ts`, `AdminAccessGuard.tsx`):** Khởi tạo phiên bằng `POST /api/v1/auth/refresh` (`HttpOnly` Cookie từ `:5173`), chặn truy cập ngoài `ROLE_ADMIN` bằng màn hình `403`, và đăng xuất qua `POST /api/v1/auth/logout` quay lại `:5173`.
   - **6 Phân hệ Demo tương tác đầy đủ:** Tổng quan KPI, Tài khoản & Phân quyền RBAC (chống tự hạ quyền / khóa Admin cuối + lý do bắt buộc), Duyệt Doanh nghiệp, CMS Khóa ôn & Giáo trình, Trình Biên soạn Nội dung Hybrid `KB_SYNC` / `ADMIN_MANAGED` (Split Markdown Live Preview, Video URL, Web IDE `starterFiles` + Checklist Builder, Quiz Builder), và Nhật ký Kiểm toán (`before_snapshot` / `after_snapshot` + mô phỏng KB Sync).
2. **Màn hình Chuyển hướng Admin tại Learner SPA (`AdminHandoffView.tsx`):**
   - Khi `ROLE_ADMIN` đăng nhập tại `:5173`, `frontend/` bỏ qua Onboarding và kiểm tra cổng `:5174`; nếu `:5174` đang chạy sẽ tự động redirect, nếu chưa bật sẽ hiển thị hướng dẫn khởi chạy kèm tùy chọn thử lại hoặc vào tạm giao diện Người học.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`docs/SRS.md`](./SRS.md): Nâng cấp phiên bản `v2.9.0` -> **`v2.9.1`**, cập nhật luồng Đăng nhập Dùng chung (`:5173`) -> Silent Refresh Cookie Handoff (`:5174`) vào Sơ đồ Kiến trúc & `Module H`.
- [`frontend/src/App.tsx`](../frontend/src/App.tsx), [`frontend/.env.example`](../frontend/.env.example), [`.env.example`](../.env.example): Thêm `VITE_ADMIN_CONSOLE_URL=http://localhost:5174` và logic chuyển hướng `ROLE_ADMIN`.
- [`.gitignore`](../.gitignore): Chặn `admin-frontend/node_modules/` và `admin-frontend/dist/`.

---

## [v0.15.0] - 2026-12-12 — Chốt Kiến Trúc Cổng Quản Trị Độc Lập (`admin-frontend/`) Trong `SRS.md` (`v2.9.0`) & `AGENTS.md`

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #15)
- Cần bổ sung phân hệ quản trị chuyên sâu cho `ROLE_ADMIN` (quản lý Tài khoản/RBAC/Doanh nghiệp, Audit Log, CMS Khóa học/Bài đọc/Bài tập Web IDE/Quiz) nhưng tách biệt hoàn toàn không gian vận hành khỏi ứng dụng học tập của `ROLE_LEARNER`.
- Đã chốt **4 lựa chọn kiến trúc cốt lõi**:
  1. **Tách ứng dụng độc lập `admin-frontend/` (`:5174`)** thay vì nhúng tab vào `frontend/` (`:5173`), giao tiếp qua chung API Gateway (`:8080`).
  2. **Quản lý Tài khoản & RBAC đầy đủ + Audit Log (`auth.admin_audit_logs`):** Hỗ trợ đổi vai trò (chặn tự hạ quyền/khóa Admin cuối), khóa/mở khóa/ép đăng xuất và truy vết `before_snapshot` / `after_snapshot` / `reason`.
  3. **CMS Khóa học & Nội dung Nguồn Kép Hybrid (`KB_SYNC` vs `ADMIN_MANAGED`) + Trạng thái xuất bản (`DRAFT | PUBLISHED | ARCHIVED`):** Admin sửa trực tiếp trên web không bị `knowledge-sync` ghi đè, vẫn giữ luồng đồng bộ tự động từ `knowledge-base/`.
  4. **Trình biên soạn trực quan:** Split Markdown Live Preview, trình soạn thảo đa file `starterFiles`, Checklist Builder, Quiz Builder, gắn Video URL và chọn chế độ Judge0 vs DevOps PTY.

### 🔄 Các thành phần được cập nhật (Changed)
- [`docs/SRS.md`](./SRS.md): Nâng cấp phiên bản `v2.8.0` -> **`v2.9.0`**, bổ sung `AdminClient` vào sơ đồ kiến trúc tổng thể, thêm **`Module H`** (`FR-26`, `FR-27`, `FR-28`), cập nhật bảng DB Schemas (`admin_audit_logs`, `publish_status`, `content_source`), bảng API Contracts (`/api/v1/admin/**`), yêu cầu bảo mật Admin và Phase 2B trong Lộ trình triển khai.
- [`AGENTS.md`](../AGENTS.md): Bổ sung quy ước 2 ứng dụng Frontend (`frontend/` & `admin-frontend/`), quy tắc bảo vệ `/api/v1/admin/**` + chống tự hạ quyền Admin cuối, quy tắc `KB_SYNC` vs `ADMIN_MANAGED`, và quy ước kiểm thử build cho `admin-frontend/`.

---

## [v0.14.0] - 2026-12-11 — Nâng Cấp Trình Đọc Bài Học Markdown (Phân Tách Mục Lục, Callouts, Sơ Đồ & Code Demo Highlight)

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #14)
- Các file `knowledge-base/*.md` trên Windows sử dụng xuống dòng CRLF (`\r\n`), khiến cách tách cũ `.split('\n\n')` trong `LessonReadingView.tsx` gom toàn bộ bài học thành một đoạn chữ dày liền nhau và không render danh sách, bảng, callout hay chữ in đậm/inline code.
- Cần bộ parser Markdown theo dòng + trình hiển thị biên tập kỹ thuật đầy đủ cấu trúc (mục lục nhảy nhanh, thẻ Code Demo tô màu cú pháp kèm nút Sao chép, khung sơ đồ kiến trúc, lọc đúng phạm vi cấp độ `Beginner -> Expert`).

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Bộ Parser Markdown theo dòng ([`markdownParser.ts`](../frontend/src/utils/markdownParser.ts)):**
   - Chuẩn hóa `\r\n` -> `\n` ở cả Backend lẫn Frontend; phân tách chính xác headings `H1–H4` (kèm anchor `id`), callout blockquotes (`goal`, `tip`, `warning`, `note`), danh sách lồng nhau (`ul`/`ol`), bảng GFM, thanh phân cách `---`, sơ đồ ASCII kiến trúc và fenced code blocks.
   - `filterMarkdownByLevel` giữ phần giới thiệu đầu bài và cắt đúng phạm vi mục cấp độ đang chọn (`Beginner`, `Intermediate`, `Advanced`, `Expert`).
2. **Trình hiển thị Markdown biên tập ([`MarkdownRenderer.tsx`](../frontend/src/components/reading/MarkdownRenderer.tsx)):**
   - Render an toàn inline formatting (`**bold**`, `*italic*`, `` `inline code` ``, links).
   - Hiển thị **Code Demo Card** kèm nhãn ngôn ngữ (`Java 21`, `TypeScript`, `PostgreSQL SQL`, `YAML Config`, `Dockerfile`), số dòng, nút **Sao chép** và tô màu cú pháp; tách riêng khung **Sơ đồ kiến trúc**.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java): Chuẩn hóa `.replace("\r\n", "\n").replace("\r", "\n")` khi đọc Markdown từ `knowledge-base/`.
- [`syntaxHighlighter.ts`](../frontend/src/utils/syntaxHighlighter.ts): Mở rộng nhận diện từ khóa SQL, Dockerfile/Shell và comment `--` để tô màu đầy đủ các khối Code Demo trong bài đọc.
- [`LessonReadingView.tsx`](../frontend/src/components/LessonReadingView.tsx) & [`styles.css`](../frontend/src/styles.css): Bổ sung thanh metadata (*phút đọc · số ví dụ code demo · số sơ đồ*), **Mục lục bài học** cuộn mượt tới từng mục, và hệ thống style biên tập hỗ trợ cả Dark & Light mode.

---

## [v0.13.0] - 2026-12-11 — Kết Nối Chọn Cấp Độ & Danh Sách Khóa Học Với Backend, Làm Giàu DB & Chế Độ Sáng / Tối

### 🎯 Lý do thay đổi (Architecture Decision Record - ADR #13)
- Kết nối thật tính năng chọn Vị trí/Ngôn ngữ/Cấp độ (`OnboardingPage`) và danh mục Khóa ôn (`CourseCatalogView`) giữa Frontend với PostgreSQL/Backend qua `GET/PUT /api/v1/users/me/preferences` và `GET /api/v1/courses`.
- Làm giàu dữ liệu khóa ôn để mỗi cặp **Cấp độ (`Fresher`, `Junior`, `Middle`, `Senior`) × Vị trí (`Backend`, `Frontend`, `Fullstack`)** đều có lộ trình và bài tập tương ứng.
- Bổ sung chế độ giao diện **Sáng / Tối (`Light / Dark Mode`)** toàn ứng dụng theo bảng màu Architectural Mineral Light & Dark, đồng thời giữ vùng Web IDE/Terminal tối sắc nét cho tô màu cú pháp.

### ✨ Các tính năng và thành phần thêm mới (Added)
1. **Lưu trữ & Đồng bộ Mục tiêu Ôn tập (`auth-service` + `gateway-service`):**
   - [`LearnerPreferenceEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/LearnerPreferenceEntity.java) & [`LearnerPreferenceJpaRepository.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/repository/LearnerPreferenceJpaRepository.java): Lưu `auth.learner_preferences` (`target_role`, `preferred_languages JSON`, `target_level`, `onboarding_completed`).
   - [`UserProfileRestController.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/controller/UserProfileRestController.java): Bổ sung `GET /api/v1/users/me/preferences` và `PUT /api/v1/users/me/preferences`; đồng bộ đường dẫn trên Gateway [`application.yml`](../backend/gateway-service/src/main/resources/application.yml) và [`AuthDemoDataInitializer.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/config/AuthDemoDataInitializer.java).
2. **Làm giàu CSDL Khóa ôn & Lọc theo Cấp độ (`content-service` + SQL Seed):**
   - [`StudyCourseEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/StudyCourseEntity.java) & [`StudyCourseJpaRepository.java`](../backend/content-service/src/main/java/com/study/fullstack/content/repository/StudyCourseJpaRepository.java): Đồng bộ bảng `content.study_courses` với **20 khóa ôn** (12 khóa `ROLE` phủ đủ 4 cấp độ `Fresher/Junior/Middle/Senior` × 3 vị trí, 4 khóa `LANGUAGE`, 3 khóa `COMPANY_PUBLIC` gồm thêm `NovaCommerce`, và 1 khóa `COMPANY_PRIVATE` ẩn hoàn toàn khỏi danh mục công khai).
   - [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) & [`supabase/seed_demo.sql`](../supabase/seed_demo.sql): Mở rộng `study_courses`, `course_lessons` và `lesson_exercises` (`ON CONFLICT DO NOTHING`).
3. **Chế độ Sáng / Tối (`Light / Dark Theme`):**
   - [`useTheme.ts`](../frontend/src/hooks/useTheme.ts) & [`ThemeToggleButton.tsx`](../frontend/src/components/layout/ThemeToggleButton.tsx): Chuyển đổi `data-theme="light" | "dark"` lưu trong `localStorage` (`fs_theme_mode`), hiển thị trên `StudioNavbar`, `AuthPage` và `OnboardingPage`.

### 🔄 Các thành phần được sửa đổi (Changed)
- [`ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java), [`ContentRestController.java`](../backend/content-service/src/main/java/com/study/fullstack/content/controller/ContentRestController.java), [`ContentModels.java`](../backend/content-service/src/main/java/com/study/fullstack/content/model/ContentModels.java): Hỗ trợ lọc `?level=Fresher|Junior|Middle|Senior`, trả `visibility`, `outcomes`, `lessons` trong `/api/v1/courses` và luôn loại bỏ `COMPANY_PRIVATE`.
- [`authService.ts`](../frontend/src/services/authService.ts), [`apiClient.ts`](../frontend/src/services/apiClient.ts), [`demoData.ts`](../frontend/src/data/demoData.ts), [`CourseCatalogView.tsx`](../frontend/src/components/CourseCatalogView.tsx), [`App.tsx`](../frontend/src/App.tsx): Đồng bộ `getPreferences`/`savePreferences`, `fetchStudyCourses` và khớp cấp độ `courseMatchesLevel`.
- [`styles.css`](../frontend/src/styles.css) & [`auth.css`](../frontend/src/components/auth.css): Bổ sung bảng màu `:root[data-theme='light']` (giữ `.right-ide-pane` tối để tô màu cú pháp chuẩn xác).
- [`docs/DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md): Cập nhật thống kê 20 khóa ôn và kịch bản QA.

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

