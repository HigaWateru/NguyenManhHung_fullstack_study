# Kế Hoạch Dự Án Theo Chức Năng & Đánh Giá Tiến Độ (Functional Plan & Assessment)

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Dự án** | **Fullstack Study, Lab IDE & AI Mock Interview Platform** |
| **Tài liệu đối chiếu** | [`docs/SRS.md`](./SRS.md) (`v2.13.0`) · [`docs/CHANGELOG.md`](./CHANGELOG.md) (`v0.24.0`) · [`AGENTS.md`](../AGENTS.md) |
| **Ngày đánh giá** | 2026-12-23 |
| **Mức hoàn thành tổng thể (Tổng hợp 10 phân hệ)** | **~59%** *(Trong đó **Phân hệ 1 Xác thực/OAuth2/Hồ sơ/Doanh nghiệp đạt 100%**, **MVP Tự học + Lab IDE + Xác thực (`P0`)** đạt **~88%**; phần còn thiếu tập trung ở `interview-service` + RAG thật, Admin CRUD APIs và DB persistence cho `progress`/`media`)* |

---

## 1. Bảng Tổng Hợp Đánh Giá Theo 10 Phân Hệ Chức Năng

> **Quy ước mức độ ưu tiên:**
> - **`P0` (Bắt buộc MVP):** Nền tảng cốt lõi để sản phẩm chạy được và mang lại giá trị học/thực hành ngay.
> - **`P1` (Quan trọng):** Tạo lợi thế khác biệt rõ rệt và đảm bảo vận hành thực tế lâu dài.
> - **`P2` (Mở rộng nâng cao):** Phục vụ doanh nghiệp B2B, tối ưu chuyên sâu khi MVP đã ổn định.
> - **`P3` (Cộng đồng bổ trợ):** Chỉ phát huy tác dụng khi hệ thống đã có lượng người dùng thật đủ lớn.

| # | Phân hệ chức năng | Mã SRS | Ưu tiên | Frontend (`:5173` Unified SPA) | Backend (Java 21 / Spring) | Database / Infra | Tiến độ |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :---: |
| **1** | **Xác thực, OAuth2, Onboarding & Hồ sơ** | `FR-01`..`FR-03` | **`P0`** | Đầy đủ (`AuthPage`, `OnboardingPage`, `ProfilePage` + Đặt mật khẩu OAuth2 + Tab Doanh nghiệp) | Đầy đủ (`auth-service`, `gateway-service`, Cloudinary, `AuthRateLimiterService`, `CompanyEntity`) | Schema `auth.*` đầy đủ (`users`, `companies`, Redis + Fallback) | **100%** |
| **2** | **Khóa ôn, Phòng học & Knowledge Base** | `FR-04`..`FR-06` | **`P0`** | Đầy đủ (Catalog, Sidebar, Markdown Reader, TOC dọc, GitHub Left Drawer) | Đầy đủ API khóa học/bài học/bài tập (`content-service`) | Schema `content.*` + 21 bài tập seed (thiếu `pgvector` search) | **85%** |
| **3** | **Web IDE, Monaco Editor, Judge0 & SQL/Linux Sandbox** | `FR-07`..`FR-10B` | **`P0`** *(DevOps PTY: `P2`)* | Đầy đủ (Monaco Editor + Vite Workers, không nối nét `===`, Terminal kết quả, Web Worker JS/TS) | Đầy đủ (`Judge0ExecutionService`, `SqlSandboxExecutor` H2 PG, `LinuxTerminalService`) | Schema `sandbox.*` đầy đủ (còn thiếu `xterm.js` PTY + Sysbox thật) | **80%** |
| **4** | **Hạ tầng Microservices, Gateway, Seed & CI/CD** | `FR-25` | **`P0`** *(Rate limit/CD: `P1`)* | Đã có cấu hình gọi Gateway `:8080` & fallback service | Eureka (`8761`), Config (`8888`), Gateway (`8080`), Unified `bootRun` | `docker-compose.yml`, SQL seed PostgreSQL/Supabase, GitHub Actions CI/CD | **80%** |
| **5** | **Tiến độ, Quiz, Ghi chú & Flashcards SM-2** | `FR-11`..`FR-13` | **`P1`** | Đầy đủ (`ProgressPage`, Skill Radar SVG, SM-2 UI, Quiz/Notes) | Mới ở mức `ConcurrentHashMap` in-memory (`ProgressRestController`) | Chưa có JPA Entity/Repo nối PostgreSQL `progress.*` | **50%** |
| **6** | **Phỏng vấn Kỹ thuật với AI (`RAG` + `@Tool` + `FR-18B`)** | `FR-14`..`FR-19` | **`P1`** *(Voice: `P2`)* | Giao diện mô phỏng đầy đủ (`InterviewPage`, `InterviewPanel`, Scorecard) | **Chưa tạo** module `interview-service` (`:8085`) & Spring AI | Đã có schema `interview.*` trong SQL seed, chưa gọi LLM/RAG thật | **25%** |
| **7** | **Cổng Quản trị Hệ thống (`frontend/src/admin/`)** | `FR-26`..`FR-28` | **`P1`** | Hợp nhất trên `:5173` via `React.lazy` (6 trang Demo + Duyệt tiêu chí + `.ops-scope` CSS) | Đã có Auth thật; **chưa có** các API `/api/v1/admin/**` & `admin_audit_logs` | Chưa có bảng `auth.admin_audit_logs` & kiểm tra Admin cuối | **50%** |
| **8** | **Video Media & Streaming Metadata** | `FR-24` | **`P2`** | Đầy đủ khung chờ Video / nhúng URL (`LessonReadingView`) | Controller đang lưu `ConcurrentHashMap` (`MediaRestController`) | Chưa nối JPA `media.*` & upload Supabase Storage | **45%** |
| **9** | **Ngân hàng Đề Doanh nghiệp & AI Screening** | `FR-20`..`FR-23` | **`P2`** | Đầy đủ UI 3 kênh (`QuestionBankPage`) + **Cổng Recruiter chuyên biệt** (`frontend/src/recruiter/`: 5 trang Demo) | Chưa có API Backend cho `question_banks`, `invitations`, `applications` | Đã có seed SQL mẫu, chưa nối API chống lộ đề từ DB | **35%** |
| **10** | **Đánh giá Công ty 1–5 sao, Xác minh CV & Bình luận** | `FR-29` | **`P3`** | **Hoàn thành Demo UI** chia sẻ 3 vai trò (`CompanyReviewsView`, `localStorage`, ẩn danh, phản hồi công ty, ẩn kiểm duyệt) | **Chưa làm** (theo yêu cầu chỉ demo Frontend) | Chưa tạo bảng `company_reviews`, `review_comments` | **25%** |

### 1.2. Đánh Giá Điểm Hay, Điểm Dở & Lý Do Xếp Mức Độ Ưu Tiên Từng Chức Năng

| Chức năng | Ưu tiên | Điểm hay | Điểm dở / Hạn chế thực tế | Lý do xếp ưu tiên |
| :--- | :---: | :--- | :--- | :--- |
| **1. Xác thực, OAuth2, Onboarding & Hồ sơ** | **`P0`** | Bảo mật chuẩn công nghiệp (JWT `RS256` in-memory + Refresh Rotation `HttpOnly` + PKCE); hỗ trợ đặt mật khẩu cục bộ cho user OAuth2 thuần, đăng ký/nâng cấp hồ sơ doanh nghiệp (`PENDING -> VERIFIED` + `X-Company-Id`), khóa brute-force `423` + `Retry-After` và Rate Limit Redis/fallback `429`. | Cấu hình `.env` OAuth2 redirect URI vẫn đòi hỏi thiết lập chính xác trên Google/GitHub Console; Redis cần bật trong Docker khi chạy multi-instance production. | Mọi API cá nhân hóa, lưu tiến độ và phân quyền 3 vai trò đều phụ thuộc vào nó. |
| **2. Khóa ôn, Phòng học & Knowledge Base** | **`P0`** | Biến kho ghi chú Markdown rời rạc thành lộ trình học rõ ràng kiểu khóa học; trình đọc phân cấp `Beginner -> Expert` + mục lục dọc + Left Drawer gọn không gian cho Web IDE. | Mới có tìm kiếm cơ bản, chưa có Full-text / `pgvector` semantic search; đồng bộ `.docx` tự động chưa hoàn thiện nên khi sửa KB vẫn tốn công đồng bộ thủ công. | Trụ cột giữ giá trị cốt lõi của nền tảng tự học. |
| **3. Web IDE, Monaco, Judge0 & SQL/Linux Sandbox** | **`P0`** *(DevOps PTY: `P2`)* | Tích hợp Monaco Editor thật có IntelliSense & tắt ligatures `===`; SQL chạy trực tiếp trên H2 PostgreSQL-mode thật; JS/TS chạy cục bộ nhanh không tốn server. | Judge0 CE Docker khó chạy ổn trên Windows WSL2 do giới hạn cgroups; DevOps Sysbox PTY tốn nhiều RAM/CPU và phức tạp bảo mật container (nên tách `P2`); fallback chưa thay thế 100% trình biên dịch Java 21 thật. | Thực hành ngay trên trình duyệt là lý do chính giúp người học không rời bỏ nền tảng. |
| **4. Hạ tầng Microservices, Gateway & CI/CD** | **`P0`** *(CD/Rate Limit: `P1`)* | Tách schema rõ ràng theo service, có chế độ chạy gộp 1 JVM `bootRun` rất tiện dev local; Gateway tập trung strip header `X-User-*` chống giả mạo danh tính. | Kiến trúc 6+ microservices quá nặng cho giai đoạn đầu (tốn RAM, tăng độ trễ debug); Redis Rate Limiter và CD deploy cloud tự động chưa kích hoạt thật. | Gateway & cấu trúc module đang là xương sống toàn hệ thống; tối ưu CD/Rate Limit để sau. |
| **5. Tiến độ, Quiz, Ghi chú & Flashcards SM-2** | **`P1`** | Khép kín vòng học tập (Đọc → Lab → Quiz → Ghi chú → Nhắc ôn SM-2); Skill Radar giúp nhìn nhanh lỗ hổng kiến thức. | Backend hiện vẫn lưu `ConcurrentHashMap` (restart là mất dữ liệu và chưa tách theo `X-User-Id`); thuật toán SM-2 chưa chạy phía server. | Không thể giữ chân người học dài hạn nếu mất toàn bộ tiến độ khi khởi động lại server. |
| **6. Phỏng vấn AI (`RAG` + `@Tool`) & `FR-18B`** | **`P1`** *(Voice: `P2`)* | Khác biệt lớn nhất so với web học code thường: AI chấm code thật qua Judge0, hỏi xoáy theo `knowledge-base` kèm trích dẫn, định vị Level thực tế riêng tư (`OWNER_ONLY`). | Chưa có backend `interview-service`; chi phí token LLM & rủi ro ảo giác/prompt injection cao; Voice STT/TTS phức tạp và không thiết yếu cho luyện phỏng vấn code nên đẩy sang `P2`. | Là tính năng tạo giá trị nổi bật nhất sau khi dữ liệu học tập (`P0`/`P1`) đã lưu bền vững. |
| **7. Cổng Quản trị Hệ thống (`frontend/src/admin/`)** | **`P1`** | Gộp chung `:5173` (tải lười `React.lazy`) giúp dev đơn giản; thiết kế nguồn kép `KB_SYNC` vs `ADMIN_MANAGED` chống ghi đè mất chỉnh sửa; tách 2 tab duyệt Doanh nghiệp & Tiêu chí rõ ràng. | 6 trang mới dừng ở state demo, chưa có `/api/v1/admin/**` và bảng `auth.admin_audit_logs` thật; dễ phát sinh lỗi quyền nếu quên kiểm tra `@PreAuthorize` ở mọi endpoint. | Cần sớm để tự quản lý khóa học, bài tập và duyệt doanh nghiệp trên giao diện thay vì sửa SQL seed. |
| **8. Video Media & Streaming Metadata** | **`P2`** | Giao diện đã chuẩn bị sẵn khung chờ Video, dễ gắn link YouTube/HLS để tăng trải nghiệm đa phương tiện mà không phải sửa layout. | Hiện chỉ lưu `ConcurrentHashMap`; tự host video trên Storage tốn băng thông và chi phí cao hơn nhúng YouTube; chưa thực sự cần khi bài đọc Markdown + Web IDE đã đủ học. | Có thì tốt nhưng bài đọc Markdown & IDE thực hành vẫn là trọng tâm chính. |
| **9. Ngân hàng Đề Doanh nghiệp & AI Screening** | **`P2`** | Mô hình 3 kênh (`PRIVATE_INVITE` / `PUBLIC_CHALLENGE` / `COMMUNITY_PACK`) giải quyết đúng nỗi sợ lộ đề của công ty; Recruiter Portal đã có Demo UI đủ 5 trang. | Vận hành B2B khó đạt cold-start (phải có doanh nghiệp thật tham gia mới có đề); yêu cầu bảo mật cực chặt (lọc bỏ `expected_key_points`/`hidden_test_cases`, chống IDOR); mất nhiều công xây luồng mời thi & chống gian lận. | Giá trị cao về thương mại nhưng chỉ có ý nghĩa sau khi nền tảng tự học & AI Interview đã chạy tốt. |
| **10. Đánh giá Công ty 1–5 sao, Xác minh CV & Bình luận** | **`P3`** | Giao diện Demo đồng bộ 3 vai trò (`localStorage`), giúp ứng viên tham khảo quy trình phỏng vấn/mức độ phản hồi HR trước khi nộp CV; có nhãn xác minh, ẩn danh, ưu/nhược điểm và quyền phản hồi của công ty. | Dữ liệu rỗng nếu chưa có cộng đồng thật (*cold-start*); rủi ro review ảo, seeding 5 sao, trả đũa 1 sao hoặc pháp lý bôi nhọ; nguy cơ ứng viên chép đề `PRIVATE_INVITE` vào bình luận; hiện mới là Demo Frontend chưa có kiểm duyệt/xác minh CV thật phía Backend. | Phù hợp làm sau cùng khi đã có lưu lượng người dùng thật, đội ngũ kiểm duyệt và luồng xác minh tuyển dụng. |

> [!NOTE]
> Nếu xét mục tiêu **phiên bản học & luyện tập cá nhân (Self-Study MVP: Học lý thuyết + Web IDE + SQL/JS/DevOps Sandbox + Đăng nhập cá nhân)**, dự án đã hoàn thành **~85%** và chạy được thực tế cả giao diện lẫn backend. Khoảng **~41%** còn lại nằm ở việc đưa dữ liệu `progress`/`media`/`admin` xuống PostgreSQL và triển khai module **AI Interview + Question Bank** bằng Spring AI thật ở Backend.

---

## 2. Kế Hoạch Chi Tiết & Hiện Trạng Từng Phân Hệ

### Phân hệ 1: Xác thực, OAuth2, Onboarding & Hồ sơ (`FR-01`..`FR-03`) — **100%** · **`P0`**
- **Điểm hay / Điểm dở:** Bảo mật chuẩn `RS256` + Rotation + Cloudinary CDN + `setPassword` OAuth2 + `auth.companies` (`PENDING -> VERIFIED`) + Brute-force `423` + Redis/Fallback Rate Limit `429`; *lưu ý:* `.env` OAuth2 redirect URI vẫn cần khớp Google/GitHub Console, và nên bật Redis thật khi chạy multi-instance.
- **Đã hoàn thành:**
  - [x] Đăng ký/đăng nhập JWT `RS256` (`TTL 15m`) lưu in-memory, Refresh Token Rotation lưu hash SHA-256 trong DB và trả về qua `HttpOnly` Cookie ([`AuthApplicationService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AuthApplicationService.java), [`JwtTokenService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/JwtTokenService.java)).
  - [x] OAuth2 Google & GitHub qua Authorization Code + One-Time Exchange Code (`OAuth2SuccessHandler`), tự động nạp key từ `.env` qua [`build.gradle.kts`](../backend/build.gradle.kts) & [`start-backend-dev.ps1`](../scripts/start-backend-dev.ps1), kèm failure handler trong [`SecurityConfig.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/config/SecurityConfig.java).
  - [x] API Gateway JWKS filter xác thực tập trung, strip header `X-User-*` & `X-Company-*` từ client và bơm `X-User-Id`, `X-User-Roles`, `X-Company-Id`, `X-Company-Status` xuống downstream ([`JwtGatewayGlobalFilter.java`](../backend/gateway-service/src/main/java/com/study/fullstack/gateway/security/JwtGatewayGlobalFilter.java)).
  - [x] Onboarding lần đầu chọn Vị trí, Ngôn ngữ, Cấp độ lưu bền vững xuống DB ([`LearnerPreferenceEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/LearnerPreferenceEntity.java), [`OnboardingPage.tsx`](../frontend/src/pages/OnboardingPage.tsx)).
  - [x] Hồ sơ cá nhân & tải ảnh đại diện trực tiếp lên Cloudinary CDN + dọn ảnh cũ ([`CloudinaryAvatarService.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/service/CloudinaryAvatarService.java), [`ProfileSettingsView.tsx`](../frontend/src/components/ProfileSettingsView.tsx)), có unit/integration test (`AuthFlowIntegrationTest`, `CloudinaryAvatarServiceTest`).
  - [x] Endpoint `POST /api/v1/auth/password/set` cho tài khoản OAuth2 thuần đặt thêm mật khẩu cục bộ (chặn `409 Conflict` nếu đã có mật khẩu `LOCAL`) kèm form **"Đặt mật khẩu cục bộ"** trong [`ProfileSettingsView.tsx`](../frontend/src/components/ProfileSettingsView.tsx).
  - [x] Luồng đăng ký/nâng cấp hồ sơ doanh nghiệp (`CompanyEntity` / `auth.companies` trạng thái `PENDING` -> `VERIFIED` / `REJECTED`), `GET/POST /api/v1/users/me/company`, `PATCH /api/v1/auth/companies/{companyId}/verification` (`@PreAuthorize("hasRole('ADMIN')")` + RFC 7807 `403`), kèm tab **Doanh nghiệp** trong [`ProfileSettingsView.tsx`](../frontend/src/components/ProfileSettingsView.tsx) và trường Tên miền trên [`AuthPage.tsx`](../frontend/src/pages/AuthPage.tsx).
  - [x] Cơ chế khóa brute-force sau 5 lần sai liên tiếp (`423 Locked` + header `Retry-After` + `lockedUntil`, tự động reset khi hết hạn khóa) và `AuthRateLimiterService` (Redis Lua script atomic + fallback in-memory tự động trả `429 Too Many Requests` + `Retry-After`).
- **Còn phải làm:** *(Không còn hạng mục tồn đọng — đã hoàn thành `100%` Phân hệ 1.)*

### Phân hệ 2: Khóa ôn, Phòng học & Knowledge Base (`FR-04`..`FR-06`) — **85%** · **`P0`**
- **Điểm hay / Điểm dở:** Cá nhân hóa theo Onboarding, Course Player + Markdown phân cấp + Left Drawer tối ưu diện tích code; *hạn chế:* chưa có Full-text/`pgvector` search và đồng bộ `.docx` tự động.
- **Đã hoàn thành:**
  - [x] Mô hình `StudyCourse` đa trục (`ROLE` / `LANGUAGE` / `COMPANY_PUBLIC`), ánh xạ khóa ôn – bài học (`StudyCourseEntity`, [`ContentCatalogService.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java)) và 21 bài tập phủ đủ 15 tài liệu KB ([`LessonExerciseCatalogSeeder.java`](../backend/content-service/src/main/java/com/study/fullstack/content/service/LessonExerciseCatalogSeeder.java)).
  - [x] Phòng học Course Player chia đôi Bài đọc (`READING`) và các trang Bài tập Web IDE (`EXERCISE`), sidebar nội dung khóa ôn, thanh điều hướng đáy ([`StudyPage.tsx`](../frontend/src/pages/StudyPage.tsx), [`CourseCatalogView.tsx`](../frontend/src/components/CourseCatalogView.tsx)).
  - [x] Trình đọc Markdown phân cấp có khối code highlight, sơ đồ, lọc cấp độ `Beginner → Expert` và Mục lục cây dọc đóng/mở ([`LessonReadingView.tsx`](../frontend/src/components/LessonReadingView.tsx), [`MarkdownRenderer.tsx`](../frontend/src/components/reading/MarkdownRenderer.tsx)).
  - [x] Chuyển đổi theme Sáng/Tối ([`ThemeToggleButton.tsx`](../frontend/src/components/layout/ThemeToggleButton.tsx)) và điều hướng chính bằng Left Overlay Drawer kiểu GitHub ([`LeftNavDrawer.tsx`](../frontend/src/components/layout/LeftNavDrawer.tsx), [`StudioNavbar.tsx`](../frontend/src/components/layout/StudioNavbar.tsx)).
- **Còn phải làm:**
  - [ ] Bộ đồng bộ `.docx` thật bằng Apache POI và đồng bộ GitHub Webhook/Hash kiểm tra thay đổi từ `knowledge-base/`.
  - [ ] Tìm kiếm toàn văn (Full-text PostgreSQL `tsvector`) và Tìm kiếm ngữ nghĩa (`pgvector`) cho `FR-06`.

### Phân hệ 3: Web IDE, Monaco Editor, Judge0 & SQL/Linux Sandbox (`FR-07`..`FR-10B`) — **80%** · **`P0`** *(DevOps PTY: `P2`)*
- **Điểm hay / Điểm dở:** Monaco IntelliSense nội bộ, SQL chạy H2 PG thật, JS/TS Worker nhanh; *hạn chế:* Judge0 WSL2 vướng cgroups, Sysbox PTY nặng hạ tầng nên tách `P2`.
- **Đã hoàn thành:**
  - [x] Split-Workspace kéo giãn ngang/dọc ghi nhớ `localStorage` ([`useSplitPaneResize.ts`](../frontend/src/hooks/useSplitPaneResize.ts)), File Explorer đa file ([`WebIdeWorkspace.tsx`](../frontend/src/components/ide/WebIdeWorkspace.tsx)).
  - [x] Nâng cấp trình soạn thảo lên **Monaco Editor** đóng gói nội bộ qua Vite 5 Web Workers ([`monacoSetup.ts`](../frontend/src/utils/monacoSetup.ts)), IntelliSense thư viện cho TypeScript/React, Java 21/Spring Boot, PostgreSQL SQL, Dockerfile, YAML, Nginx, Gradle ([`monacoProviders.ts`](../frontend/src/utils/monacoProviders.ts)), tắt font ligatures `===` ([`IdeCodeEditor.tsx`](../frontend/src/components/ide/IdeCodeEditor.tsx)).
  - [x] `sandbox-service` hỗ trợ Judge0 CE HTTP adapter, tự fallback an toàn khi container Judge0 trả lỗi `statusId >= 13`, lưu lịch sử phiên & lượt chạy xuống DB ([`Judge0ExecutionService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/Judge0ExecutionService.java), [`SandboxRestController.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/controller/SandboxRestController.java)).
  - [x] Thực thi **SQL thật** trong database H2 `MODE=PostgreSQL` cô lập ([`SqlSandboxExecutor.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/SqlSandboxExecutor.java)) và chạy **JS/TS cục bộ** trong Web Worker tắt mạng ([`localJsRunner.ts`](../frontend/src/utils/localJsRunner.ts)).
  - [x] Shell Linux có trạng thái đồng bộ file 2 chiều với Web IDE + giả lập linter DevOps `hadolint`, `nginx -t`, `actionlint`, `docker compose config`, `verify` ([`LinuxTerminalService.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/LinuxTerminalService.java), [`IdeTerminalPanel.tsx`](../frontend/src/components/ide/IdeTerminalPanel.tsx)).
- **Còn phải làm:**
  - [ ] Chạy **Judge0 CE thật ổn định** trên Linux/VM hỗ trợ cgroups v1/v2 đầy đủ (khắc phục lỗi `isolate` trên Docker Desktop WSL2) để biên dịch Java 21 thực tế.
  - [ ] Tích hợp **`xterm.js` qua WebSocket PTY + `docker-java` + runtime Sysbox** chạy container Linux thật (`hadolint`, `actionlint`, `nektos/act`, `docker build`) với auto-cleanup sau 20 phút idle.

### Phân hệ 4: Tiến độ, Quiz, Ghi chú & Flashcards SM-2 (`FR-11`..`FR-13`) — **50%** · **`P1`**
- **Điểm hay / Điểm dở:** Khép kín chu trình học và nhắc ôn dài hạn; *hạn chế:* Backend vẫn dùng `ConcurrentHashMap` RAM, chưa tách theo `X-User-Id` thực.
- **Đã hoàn thành:**
  - [x] Giao diện Active Recall Quiz + Ghi chú trong bài đọc ([`LessonReadingView.tsx`](../frontend/src/components/LessonReadingView.tsx)), trang Progress & Skill Radar SVG + SM-2 rating UI ([`ProgressPage.tsx`](../frontend/src/pages/ProgressPage.tsx)).
  - [x] API REST tại [`ProgressRestController.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/controller/ProgressRestController.java) và nhận đồng bộ từ `sandbox-service` qua OpenFeign `POST /api/v1/users/me/progress/lessons/{lessonSlug}/record`.
- **Còn phải làm:**
  - [ ] Tạo `@Entity` và `JpaRepository` cho schema `progress.*` (`user_lesson_progress`, `study_notes`, `flashcards`) thay cho `ConcurrentHashMap`.
  - [ ] Tách dữ liệu tiến độ, ghi chú và thẻ SM-2 theo `X-User-Id` thực của từng người dùng thay vì dùng chung một map toàn cục.
  - [ ] Cài đặt thuật toán SM-2 (`easiness_factor`, `interval_days`, `next_review_date`) phía Backend và tính tổng hợp Skill Radar 7 chuyên đề từ dữ liệu DB thật.

### Phân hệ 5: Phỏng vấn Kỹ thuật với AI (`FR-14`..`FR-19`) — **25%** · **`P1`** *(Voice: `P2`)*
- **Điểm hay / Điểm dở:** Tạo khác biệt lớn (RAG KB + Judge0 `@Tool` + định vị Level riêng tư); *hạn chế:* chưa dựng `interview-service`, chi phí token LLM và rủi ro prompt injection cao.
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

### Phân hệ 6: Ngân hàng Đề Doanh nghiệp & AI Screening (`FR-20`..`FR-23`) — **35%** · **`P2`**
- **Điểm hay / Điểm dở:** Mô hình 3 kênh bảo vệ đề riêng tư, Recruiter Portal đã có Demo 5 trang; *hạn chế:* phụ thuộc doanh nghiệp thật (*cold-start*), đòi hỏi lọc DTO chống lộ đề cực chặt.
- **Đã hoàn thành:**
  - [x] Giao diện 3 kênh (`PRIVATE_INVITE`, `PUBLIC_CHALLENGE`, `COMMUNITY_PACK`) cho Người học ở [`QuestionBankPage.tsx`](../frontend/src/pages/QuestionBankPage.tsx) + [`demoData.ts`](../frontend/src/data/demoData.ts).
  - [x] **Cổng Nhà tuyển dụng tương tác (`frontend/src/recruiter/`)** tải lười trên `:5173` khi đăng nhập `ROLE_RECRUITER`: 5 trang (`RecruiterDashboardPage`, `CompanyProfileHiringPage` với cấu hình trọng số `FR-18B` tổng 100%, `RecruiterBanksPage` ẩn `expectedKeyPoints` & `hiddenTestCases`, `RecruiterInvitesPage` cấp/thu hồi `INV-*`, `RecruiterCandidatesPage` xem Rubric 5 trục, Judge0 metrics, Code Snapshot, Integrity Signal & lưu giai đoạn HR).
  - [x] Khởi tạo schema & dữ liệu mẫu `question_banks` trong [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) và [`supabase/seed_demo.sql`](../supabase/seed_demo.sql).
- **Còn phải làm:**
  - [ ] REST API CRUD Bộ đề, Câu hỏi, Hidden Test Cases & Custom Rubric Weights trong `interview-service` cho `ROLE_RECRUITER`.
  - [ ] REST API `POST/PUT /api/v1/recruiter/hiring-profiles` cho phép Nhà tuyển dụng khai báo **Hồ sơ Tiêu chí Tuyển dụng công ty** gửi Admin duyệt (`PENDING_REVIEW`), bảo đảm bộ đề `PRIVATE_INVITE` **tuyệt đối không** đưa vào dữ liệu gợi ý công ty chung.
  - [ ] DTO projection phía Backend lọc bỏ hoàn toàn `expected_key_points`, `reference_answer`, `hidden_test_cases` khỏi mọi response của `ROLE_LEARNER` (chống lộ đề/IDOR).
  - [ ] Luồng sinh & xác thực `invite_token` dùng 1 lần, ghi nhận Integrity Signals (`tab_switch_count`, `large_paste_events`), Opt-in Apply cho `PUBLIC_CHALLENGE` và cập nhật stage HR (`SHORTLISTED`, `NEXT_ROUND`, `REJECTED`).

### Phân hệ 7: Video Media (`FR-24`) — **45%** · **`P2`**
- **Điểm hay / Điểm dở:** Có sẵn khung chờ Video nhúng YouTube/HLS linh hoạt; *hạn chế:* đang dùng `ConcurrentHashMap`, tự lưu video tốn băng thông lớn.
- **Đã hoàn thành:**
  - [x] UI khung chờ Video + form gắn URL YouTube/HLS trong [`LessonReadingView.tsx`](../frontend/src/components/LessonReadingView.tsx).
  - [x] Endpoints `GET/PUT /api/v1/media/lessons/{lessonSlug}/video` trong [`MediaRestController.java`](../backend/media-service/src/main/java/com/study/fullstack/media/controller/MediaRestController.java).
- **Còn phải làm:**
  - [ ] Lưu bền vững metadata video xuống PostgreSQL schema `media.*` thay cho `ConcurrentHashMap`.
  - [ ] Upload trực tiếp video hoặc tạo Signed Upload/Stream URL cho Supabase Storage bucket `course-videos` (giới hạn `ROLE_ADMIN`).

### Phân hệ 8: Cổng Quản trị Hệ thống `frontend/src/admin/` (`FR-26`..`FR-28`) — **50%** · **`P1`**
- **Điểm hay / Điểm dở:** Hợp nhất `:5173` lazy-load, thiết kế nguồn kép `KB_SYNC`/`ADMIN_MANAGED` an toàn; *hạn chế:* chưa nối `/api/v1/admin/**` và bảng `auth.admin_audit_logs` thật.
- **Đã hoàn thành:**
  - [x] Hợp nhất vào cổng `5173` qua `React.lazy` ([`AdminConsoleApp.tsx`](../frontend/src/admin/AdminConsoleApp.tsx)), đăng nhập dùng chung từ [`AuthPage.tsx`](../frontend/src/pages/AuthPage.tsx) (bỏ qua Onboarding, không truyền JWT trên URL), dùng chung bảng màu `Architectural Mineral` cô lập trong `.ops-scope` ([`opsConsole.css`](../frontend/src/styles/opsConsole.css)).
  - [x] Đầy đủ 6 trang tương tác Demo: `DashboardPage`, `UsersPage`, `CompaniesPage` (**chia 2 tab nút bấm trên header** gồm *Xác minh Doanh nghiệp* & *Tiêu chí Tuyển dụng* `FR-18B`), `CoursesPage`, `ContentStudioPage` (dùng chung `MarkdownRenderer` của `frontend/`), `AuditLogsPage`; chuẩn hóa nhãn tiếng Việt gọn gàng không hiển thị mã nội bộ (`ROLE_*`/`FR-*`).
- **Còn phải làm:**
  - [ ] Xây dựng toàn bộ API `/api/v1/admin/**` (Users RBAC, Lock/Unlock, Force Logout All, Verify Companies, **Duyệt `company_hiring_profiles` `PENDING_REVIEW -> APPROVED | REJECTED`**, Courses/Curriculum CMS, Lesson/Exercise CRUD) kèm `@PreAuthorize("hasRole('ADMIN')")` ở cả Gateway & Backend.
  - [ ] Tạo bảng & service ghi nhật ký kiểm toán append-only `auth.admin_audit_logs` kèm `before_snapshot`, `after_snapshot`, `reason`, IP.
  - [ ] Quy tắc Backend chặn tự hạ quyền / khóa tài khoản `ROLE_ADMIN` cuối cùng, và cơ chế Nguồn kép Hybrid (`KB_SYNC` vs `ADMIN_MANAGED` + `reset-from-kb`).
  - [ ] Nối 6 trang `frontend/src/admin/` sang gọi API `/api/v1/admin/**` thật thay cho state demo.

### Phân hệ 9: Hạ tầng Microservices, Gateway, Seed & CI/CD (`FR-25`) — **80%** · **`P0`** *(Rate Limit / CD: `P1`)*
- **Điểm hay / Điểm dở:** Chuẩn hóa Schema-per-Service, Gateway strip header an toàn và hỗ trợ chạy gộp `bootRun`; *hạn chế:* nhiều module gây nặng RAM khi dev local, chưa bật Rate Limit Redis & CD cloud.
- **Đã hoàn thành:**
  - [x] Đầy đủ [`config-server`](../backend/config-server/), [`discovery-service`](../backend/discovery-service/), [`gateway-service`](../backend/gateway-service/), 5 service nghiệp vụ đang hoạt động và chế độ chạy gộp 1 JVM (`bootRun`).
  - [x] [`docker-compose.yml`](../docker-compose.yml) (PostgreSQL 17 + `pgvector` cổng `5433`, Redis, Judge0 CE, tùy chọn pgAdmin & MinIO) và file seed idempotent cho cả Docker local lẫn Supabase.
  - [x] Pipeline GitHub Actions [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) và [`.github/workflows/cd.yml`](../.github/workflows/cd.yml).
- **Còn phải làm:**
  - [ ] Cấu hình Spring Cloud Gateway Redis RateLimiter bảo vệ endpoint Auth, Judge0 và LLM AI.
  - [ ] Hoàn thiện CD deploy thực tế (Docker registry, ECS/EC2/Render/Railway) và Giám sát Observability (Langfuse / Actuator Metrics).

### Phân hệ 10: Đánh giá Công ty 1–5 sao, Xác minh CV & Bình luận (`FR-29`) — **25%** · **`P3`**
- **Điểm hay / Điểm dở:** Tăng minh bạch thông tin tuyển dụng (điểm 4 tiêu chí con, nhãn xác minh CV/phỏng vấn, ẩn danh, phản hồi đại diện công ty, ẩn kiểm duyệt Admin); *hạn chế:* cần lượng người dùng thật để tránh trống dữ liệu, rủi ro review ảo/seeding/pháp lý và nguy cơ lộ câu hỏi `PRIVATE_INVITE` trong bình luận.
- **Đã hoàn thành (Frontend Demo độc lập, không gọi API):**
  - [x] Dữ liệu mẫu & hàm tính thống kê điểm trung bình, phân bổ 5→1 sao, `% khuyên ứng tuyển` lưu tạm qua `localStorage` (`fs_company_reviews_demo_v1`) trong [`companyReviewsDemo.ts`](../frontend/src/data/companyReviewsDemo.ts).
  - [x] Giao diện đầy đủ [`CompanyReviewsView.tsx`](../frontend/src/components/CompanyReviewsView.tsx), [`CompanyReviewsPage.tsx`](../frontend/src/pages/CompanyReviewsPage.tsx), [`companyReviews.css`](../frontend/src/components/companyReviews.css) hỗ trợ Sáng/Tối, lọc sao/nguồn xác minh, sắp xếp, viết đánh giá, bấm *Hữu ích* và bình luận lồng nhau.
  - [x] Tích hợp vào cả 3 vai trò trên `:5173`: Người học ([`LeftNavDrawer.tsx`](../frontend/src/components/layout/LeftNavDrawer.tsx), [`App.tsx`](../frontend/src/App.tsx)), Nhà tuyển dụng ([`RecruiterShell.tsx`](../frontend/src/recruiter/components/RecruiterShell.tsx) — thêm nút *Phản hồi đại diện công ty*), Quản trị viên ([`AdminShell.tsx`](../frontend/src/admin/components/AdminShell.tsx) — thêm nút *Ẩn kiểm duyệt / Hiển thị lại*).
- **Còn phải làm (khi chuyển sang sản phẩm thật):**
  - [ ] Thiết kế bảng PostgreSQL `company_reviews`, `review_comments`, `review_helpful_votes` và API CRUD + Rate Limit chống spam.
  - [ ] Luồng xác minh thực tế (gắn cờ *Đã tham gia phỏng vấn* từ lịch sử mời thi, xác minh CV/email công ty ẩn danh không lưu thông tin nhạy cảm).
  - [ ] Quy trình kiểm duyệt nội dung (báo cáo vi phạm, lọc từ khóa nhạy cảm và ngăn chép nguyên đề `PRIVATE_INVITE`).

---

## 3. Lộ Trình Hành Động Đề Xuất Theo Thứ Tự Ưu Tiên (`P0` -> `P3`)

```mermaid
flowchart LR
    G1["Giai đoạn 1 (P1)\nPersistence Progress & Media\n(Schema DB thay Map RAM)"] --> G2["Giai đoạn 2 (P1)\nAdmin Backend APIs & Audit Log\n(Nối Admin CMS :5173 với DB)"]
    G2 --> G3["Giai đoạn 3 (P1)\nModule interview-service\n(Spring AI + pgvector RAG + @Tool)"]
    G3 --> G4["Giai đoạn 4 (P2)\nQuestion Bank B2B & Screening\n(Private Invite + Hidden Tests)"]
    G4 --> G5["Giai đoạn 5 (P2)\nProduction Runtime & Cloud\n(Judge0 Linux + Sysbox PTY + Rate Limit)"]
    G5 --> G6["Giai đoạn 6 (P3)\nCompany Reviews Backend\n(Xác minh CV + Kiểm duyệt cộng đồng)"]
```

| Giai đoạn | Ưu tiên | Mục tiêu cụ thể | Tại sao ưu tiên thứ tự này |
| :--- | :---: | :--- | :--- |
| **Giai đoạn 1** | **`P1`** | Chuyển `progress-service` và `media-service` từ `ConcurrentHashMap` sang PostgreSQL JPA theo `X-User-Id` | Hoàn thiện 100% luồng tự học lưu dữ liệu thật khi khởi động lại backend; khối lượng nhỏ, ít rủi ro. |
| **Giai đoạn 2** | **`P1`** | Cài đặt `/api/v1/admin/**`, `admin_audit_logs`, cơ chế `ADMIN_MANAGED` và nối API thật vào `frontend/src/admin/` | Giúp bạn tự thêm/sửa khóa ôn, bài đọc, bài tập và duyệt doanh nghiệp trực tiếp trên Web CMS thay vì sửa file seed. |
| **Giai đoạn 3** | **`P1`** | Khởi tạo `interview-service` (`:8085`), nạp embedding `knowledge-base/` vào `pgvector`, SSE Streaming, `@Tool` gọi `sandbox-service` & **Hybrid `FR-18B` Level/Company Fit (`OWNER_ONLY`)** | Biến tab Phỏng vấn AI từ mô phỏng rule-based thành AI Interviewer thật dựa trên tri thức KB và giúp người học tự định vị Level thực tế + gợi ý lộ trình ôn tập. |
| **Giai đoạn 4** | **`P2`** | API Ngân hàng Đề 3 kênh (`PRIVATE_INVITE`, `PUBLIC_CHALLENGE`, `COMMUNITY_PACK`), ẩn Hidden Test Cases, **duyệt `company_hiring_profiles` (Recruiter -> Admin)** & chấm Rubric tùy chỉnh | Hoàn thiện trụ cột Tuyển dụng B2B, tách bạch dữ liệu gợi ý công khai khỏi `PRIVATE_INVITE` và nối thẳng đề thi cuối khóa từ Question Bank. |
| **Giai đoạn 5** | **`P2`** | Triển khai Judge0 CE trên Linux host (tránh lỗi cgroup WSL2), Sysbox PTY WebSocket (`xterm.js`), Gateway Redis Rate Limit & Langfuse | Đưa hệ thống đạt chuẩn vận hành thực tế cho cả Java/JS/SQL lẫn DevOps container sandbox. |
| **Giai đoạn 6** | **`P3`** | Triển khai Backend **Đánh giá Công ty (`FR-29`)**: DB `company_reviews`, xác minh phỏng vấn/CV ẩn danh, anti-spam & hàng đợi kiểm duyệt vi phạm | Chỉ nên đầu tư Backend khi nền tảng đã có lượng ứng viên và doanh nghiệp thực tế tham gia đủ lớn. |
