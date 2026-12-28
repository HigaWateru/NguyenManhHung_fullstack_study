# AGENTS.md — Quy Ước Kỹ Thuật & Vận Hành Dự Án

Tài liệu này định nghĩa các quy ước bắt buộc dành cho lập trình viên và AI Agent khi làm việc trên dự án **Fullstack Study, Lab IDE & AI Mock Interview Platform**.

---

## 1. Tài Liệu Nguồn (Source of Truth)

| Tài liệu | Vai trò |
| :--- | :--- |
| [`docs/SRS.md`](./docs/SRS.md) | Đặc tả yêu cầu phần mềm chuẩn (`v2.15.0`), kiến trúc Microservices, Cổng Quản trị `frontend/src/admin/`, Cổng Tuyển dụng `frontend/src/recruiter/`, `FR-18B` Đánh giá Level & Phù hợp Công ty, `FR-29` Diễn đàn Thảo luận Cộng đồng, bảng ưu tiên `P0`–`P3`, schema DB & API contracts. |
| [`docs/CHANGELOG.md`](./docs/CHANGELOG.md) | Nhật ký thay đổi & Quyết định Kiến trúc (**ADR**). |
| [`docs/DEMO_SEED_GUIDE.md`](./docs/DEMO_SEED_GUIDE.md) | Tài khoản QA, mã mời (`PRIVATE_INVITE`), hướng dẫn nạp SQL Seed & 9 kịch bản kiểm thử. |
| [`docs/CONFIGURATION_KEYS_GUIDE.md`](./docs/CONFIGURATION_KEYS_GUIDE.md) | Biến môi trường `.env`, khóa OAuth2, AI key, Supabase Pooler & RS256. |
| [`docs/ERROR_CATALOG_AND_TROUBLESHOOTING.md`](./docs/ERROR_CATALOG_AND_TROUBLESHOOTING.md) | Danh mục lỗi thực tế đã gặp (Gradle, Supabase Pooler, JPA N+1, React Hooks) & mã lỗi RFC 7807. |

---

## 2. Quy Ước Bảo Mật & Git (Hard Rules)

1. **Không bao giờ commit dữ liệu nhạy cảm hoặc tri thức riêng:**
   - Tuyệt đối không đưa `.env`, `*.pem`, `*.key`, `knowledge-base/`, `backend/**/bin/`, `backend/**/build/`, `frontend/node_modules/`, `frontend/dist/` vào git staging/commit (giữ nguyên trong `.gitignore`).
   - Toàn bộ cấu hình thật chỉ đặt trong `.env`; chỉ cập nhật khóa mẫu vào `.env.example`.
2. **Chống lộ đề, riêng tư đánh giá cá nhân & kiểm soát quyền truy cập (IDOR / Question Bank / `FR-18B`):**
   - Các trường `expected_key_points`, `reference_answer`, `hidden_test_cases` chỉ tồn tại ở Backend, **tuyệt đối không** trả về API của `ROLE_LEARNER`.
   - Đánh giá **`Estimated Level` & `Company Fit` (`FR-18B`)** chỉ trả về cho chính chủ tài khoản (`OWNER_ONLY`, không public và không mở API cho `ROLE_RECRUITER`); mọi dữ liệu từ bộ đề `PRIVATE_INVITE` **tuyệt đối không** đưa vào tập gợi ý công ty chung, và phiên `PRIVATE_INVITE` phải ẩn/tắt mục gợi ý công ty khác.
   - API Gateway phải **strip mọi header `X-User-*`** từ client bên ngoài, chỉ verify JWT RS256 qua JWKS (`/.well-known/jwks.json`) rồi mới bơm `X-User-Id`, `X-User-Roles`, `X-Company-Id` xuống downstream services.
3. **Bảo vệ Cổng Quản trị (`/api/v1/admin/**` & `frontend/src/admin/`) & Cổng Tuyển dụng (`/api/v1/recruiter/**` & `frontend/src/recruiter/`):**
   - Toàn bộ endpoint `/api/v1/admin/**` bắt buộc kiểm tra vai trò **`ROLE_ADMIN`** ở cả API Gateway lẫn tầng Controller/Service (`@PreAuthorize("hasRole('ADMIN')")` hoặc rule riêng trên `SecurityConfig`).
   - **Cấm tự hạ quyền / tự khóa Admin cuối cùng:** Backend phải từ chối (`400`/`403` RFC 7807) nếu Admin tự đổi vai trò chính mình xuống thấp hơn `ROLE_ADMIN` hoặc khóa/hạ quyền tài khoản `ROLE_ADMIN` hoạt động cuối cùng.
   - **Nhật ký kiểm toán (`auth.admin_audit_logs`):** Mọi thao tác thay đổi vai trò, khóa/mở khóa tài khoản, ép đăng xuất, duyệt doanh nghiệp hoặc xuất bản khóa học phải ghi append-only kèm `before_snapshot`, `after_snapshot` và `reason`.
4. **AI Prompt Injection & Judge0 / DevOps Guardrails:**
   - Luôn bọc dữ liệu người dùng gửi cho LLM trong thẻ cách ly `<candidate_answer>` / `<candidate_code>`; giới hạn `@Tool` tối đa `maxToolSteps <= 5` và `30,000 tokens/phiên`.
   - **Judge0 CE:** chạy Linux `isolate`, `enable_network: false`, `cpu <= 5s`, `mem <= 256MB`.
   - **DevOps PTY Sandbox:** bắt buộc chạy qua runtime **Sysbox** (cấm tuyệt đối `--privileged`), giới hạn `<= 1 vCPU`, `<= 512MB-1GB RAM`, tự hủy sau 20 phút idle.

---

## 3. Quy Ước Backend (Java 21 + Spring Boot 3.3 + Gradle + PostgreSQL)

1. **Cấu trúc Gradle Multi-Project (`backend/`):**
   - Sử dụng Kotlin DSL (`build.gradle.kts`, `settings.gradle.kts`) và Version Catalog tại `backend/gradle/libs.versions.toml`.
   - **Chế độ chạy gộp 1 JVM (khuyên dùng khi dev local trên cổng `:8080`):**
     ```powershell
     .\backend\gradlew.bat -p .\backend bootRun --no-daemon
     ```
     *(Hoặc chạy `.\scripts\start-backend-dev.ps1` để tự nạp `.env` khi PostgreSQL `:5433` đang bật. Chế độ này gom 5 service nghiệp vụ vào 1 JVM nhưng vẫn giữ nguyên toàn bộ module Microservices.)*
   - Chạy build/test tách từng service bằng wrapper chính thức `backend/gradlew.bat`:
     ```powershell
     .\backend\gradlew.bat -p .\backend :test :auth-service:test :content-service:test --no-daemon
     ```
   - *(Lưu ý Windows sandbox: chạy lệnh Gradle bên ngoài sandbox nếu gặp lỗi `Failed to load native library 'native-platform.dll'`.)*
2. **Database Schema-per-Service (`6 Schemas` + `pgvector`):**
   - Mỗi microservice chỉ sở hữu schema của mình: `auth`, `content`, `sandbox`, `progress`, `media`, `interview`. Không join chéo bảng giữa các schema bằng FK cứng.
   - Local Docker PostgreSQL (`docker-compose.yml`) chạy ở cổng **`5433`** (tránh xung đột PostgreSQL native ở cổng `5432`).
   - Seed mẫu idempotent đặt tại [`docker/postgres/seed_demo.sql`](./docker/postgres/seed_demo.sql) và [`supabase/seed_demo.sql`](./supabase/seed_demo.sql) (`ON CONFLICT DO NOTHING`).
3. **Chuẩn API & Persistence:**
   - RESTful API tuân thủ Richardson Level 2 và trả lỗi thống nhất theo **RFC 7807 (`ProblemDetail`)**.
   - **Auth:** Access Token JWT `RS256` lưu **in-memory** ở Frontend; Refresh Token Rotation lưu hash SHA-256 trong DB và trả về qua `HttpOnly; Secure; SameSite=Lax` Cookie.
   - **JPA / Hibernate:** bắt buộc `spring.jpa.open-in-view: false`, `FetchType.LAZY`, `@DynamicUpdate`, `@BatchSize(size = 20)`, `LEFT JOIN FETCH` (tránh kết hợp `JOIN FETCH` trên `@OneToMany` với `Pageable`), và `prepareThreshold=0` khi kết nối Supabase Pooler.
   - **Microservices Resilience:** Bật `eureka.instance.prefer-ip-address: true`; gọi liên dịch vụ qua OpenFeign kết hợp **Resilience4j Circuit Breaker (`FallbackFactory`)**.

---

## 4. Quy Ước Frontend (`frontend/` `:5173` — React 18 + TypeScript + Vite)

1. **Kiến trúc 1 SPA Duy nhất Phân tách Shell Theo Vai trò (`:5173`):**
   - Toàn bộ 3 vai trò cùng đăng nhập tại [`AuthPage.tsx`](./frontend/src/pages/AuthPage.tsx) trên cổng `5173`, sau đó [`App.tsx`](./frontend/src/App.tsx) điều hướng thẳng vào không gian tương ứng:
     - `ROLE_LEARNER` (mặc định): Onboarding + Không gian học tập & Phỏng vấn AI.
     - `ROLE_RECRUITER`: Tải lười (`React.lazy`) `RecruiterPortalApp` trong `frontend/src/recruiter/` (Quản lý Công ty & Tiêu chí `FR-18B`, Ngân hàng Đề, Mã mời `PRIVATE_INVITE`, Kết quả Ứng viên).
     - `ROLE_ADMIN`: Tải lười (`React.lazy`) `AdminConsoleApp` trong `frontend/src/admin/` (Operations Control Plane quản trị Tài khoản/RBAC, Doanh nghiệp & duyệt `FR-18B`, Khóa học CMS, Content Studio & Audit Logs).
   - Quyền truy cập vẫn bắt buộc được kiểm tra ở API Gateway (`:8080`) và tầng Controller/Service (`@PreAuthorize`); CSS control-plane đặt trong [`opsConsole.css`](./frontend/src/styles/opsConsole.css) cô lập dưới selector `.ops-scope` và dùng chung chuẩn `Architectural Mineral` + `UI Hygiene`.
2. **Tách Auth linh hoạt cho Demo & Production:**
   - Giữ cờ `VITE_USE_BACKEND_AUTH=false` mặc định cho bản UI demo độc lập (tài khoản seed sẵn trong `frontend/src/services/authService.ts`); đặt `true` khi tích hợp trực tiếp với Gateway `:8080` / `auth-service` `:8086`.
3. **Thẩm mỹ Giao diện (`Architectural Mineral` Dark Craft):**
   - Nền chính: Architectural Mineral canvas (`--bg-mineral-canvas` `#0f1115`, `--bg-surface` `#14171e`, điểm nhấn Cobalt `#2563eb`, trạng thái đạt `#10b981`). Giữ khu vực Web IDE/Terminal lì, sắc nét cho tô màu cú pháp.
   - Font chữ: tối đa 2 họ font (**Plus Jakarta Sans** + **JetBrains Mono**), thang 3 cỡ chữ thân trang (`--text-heading`, `--text-body`, `--text-sm`), `font-variant-numeric: tabular-nums` cho số liệu, viết HOA đầu câu (Sentence case).
   - **Kiểm tra vệ sinh UI bắt buộc (`0` vi phạm trước khi hoàn thành):**
     - Không dùng `transition: all` trong CSS (`TRANSITION_ALL = 0`); luôn chỉ định thuộc tính chuyển động cụ thể và tôn trọng `@media (prefers-reduced-motion: reduce)`.
     - Không dùng dấu gạch ngang dài (`—`) hoặc ` – ` trong chuỗi hiển thị `.tsx` (`EM_DASH = 0`).
     - Không dùng cỡ chữ nhỏ hơn `13px` / `0.8125rem` (`TINY_FONT = 0`).
     - Không thêm badge/pill trang trí vô nghĩa hoặc thẻ lồng thẻ (nested cards).
4. **Hiệu năng React:**
   - Sử dụng `React.memo` cho danh sách nhiều dòng (File Tree), `useTransition` khi nạp bài học mới, và luôn cleanup `AbortController` trong `useEffect`.

---

## 5. Quy Ước Nghiệp Vụ & Trải Nghiệm Người Dùng

1. **Onboarding Lần Đầu Đăng Nhập:** Sau khi đăng nhập lần đầu (`onboardingCompleted = false`), điều hướng qua [`OnboardingPage.tsx`](./frontend/src/pages/OnboardingPage.tsx) để chọn Vị trí, Ngôn ngữ ưu tiên & Cấp độ.
2. **Danh mục Khóa ôn (`CourseCatalogView.tsx`):**
   - Chỉ lọc theo **`Đề xuất cho bạn`**, **`Tất cả`**, **`Theo vị trí`**, **`Theo ngôn ngữ`**. **Không** tạo bộ lọc chung theo Công ty.
   - Khóa ôn của Doanh nghiệp chỉ xuất hiện trong mục *"Khóa ôn công khai từ doanh nghiệp"* khi `visibility === 'COMPANY_PUBLIC'` **và** `publish_status === 'PUBLISHED'`; các khóa `COMPANY_PRIVATE`, `DRAFT` hoặc `ARCHIVED` ẩn hoàn toàn khỏi danh mục người học.
3. **Cơ chế Nguồn Kép Hybrid Nội dung (`KB_SYNC` vs `ADMIN_MANAGED`):**
   - Bài đọc/bài tập đồng bộ từ `knowledge-base/` mặc định mang `content_source = 'KB_SYNC'`.
   - Khi Admin tạo mới hoặc chỉnh sửa qua Cổng Quản trị (`frontend/src/admin/`), bản ghi chuyển sang `ADMIN_MANAGED` và **không bị ghi đè** bởi `POST /api/v1/knowledge-sync` trừ khi Admin chủ động gọi `reset-from-kb`.
4. **Phòng học Course Player (`App.tsx`):**
   - Sidebar bên phải (`CourseCurriculumSidebar`) gom nhóm theo từng **Bài ôn** (`Study Unit`); mỗi Bài ôn tách riêng **trang Bài đọc + khung chờ Video (`LessonReadingView`)** và **các trang Bài tập Web IDE độc lập**, điều hướng qua thanh dưới đáy (`Bài trước` / `Bài tiếp theo`).
5. **Ranh giới Thực thi Bài tập:**
   - **Java / TypeScript / JavaScript / SQL:** biên dịch & chấm bài theo lượt trên **Judge0 CE** + Output Console (không dùng Judge0 làm shell tương tác).
   - **DevOps (`6-DevOps`):** dùng **Interactive PTY Terminal (`xterm.js` over WebSocket + `docker-java`/Sysbox + `hadolint` / `actionlint` / `nektos/act`)** chấm điểm bằng verification scripts qua `docker exec`.

---

## 6. Môi Trường Shell, Lệnh Kiểm Thử & Quy Trình Cập Nhật Tài Liệu

- **Shell Windows PowerShell 5.1:** Không dùng `&&` hoặc `||`; luôn tách lệnh bằng `;` và kiểm tra `$LASTEXITCODE`.
- **Kiểm tra bắt buộc sau mỗi lần sửa Frontend (`frontend/` `:5173`):**
  ```powershell
  .\frontend\node_modules\.bin\tsc.cmd -p .\frontend\tsconfig.json --noEmit
  npm --prefix ".\frontend" run build
  ```
- **Đồng bộ Tài liệu khi Thay đổi Nghiệp vụ / Kiến trúc:**
  - Mọi thay đổi về API, Schema, luồng nghiệp vụ hoặc kiến trúc phải được cập nhật đồng thời vào [`docs/SRS.md`](./docs/SRS.md) và ghi thêm mục ADR mới lên đầu [`docs/CHANGELOG.md`](./docs/CHANGELOG.md).
  - Nếu có thay đổi tài khoản hoặc luồng kiểm thử mẫu, cập nhật [`docs/DEMO_SEED_GUIDE.md`](./docs/DEMO_SEED_GUIDE.md) và script SQL tương ứng.
