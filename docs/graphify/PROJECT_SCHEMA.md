# Sơ Đồ Trực Quan & Đồ Thị Phụ Thuộc Dự Án (`Project Schema — Graphify`)

Tài liệu này tổng hợp sơ đồ kiến trúc, đồ thị phụ thuộc mã nguồn (trích xuất trực tiếp từ **Graphify Code Graph** của repository `HigaWateru/NguyenManhHung_fullstack_study` tại commit `c183bad`, kèm cập nhật **Phân hệ 5 `FR-11`..`FR-13`** ngay sau đó) và lược đồ cơ sở dữ liệu 6 schemas trên PostgreSQL / Supabase.

| Chỉ số Graphify (`c183bad`) | Giá trị |
| :--- | :--- |
| **Tổng số Node (tệp, lớp, hàm, cấu trúc)** | `2,187` |
| **Tổng số Cạnh phụ thuộc (Edges)** | `5,344` |
| **Cụm cộng đồng mã nguồn (Communities)** | `102` |
| **Thời điểm đồng bộ với `HEAD`** | `c183bad` (`main`) + bổ sung `progress-service` JPA/SM-2 (`FR-11`..`FR-13`) |

---

## 1. Kiến Trúc Toàn Cảnh Hệ Thống

```mermaid
flowchart TB
    subgraph FE["Unified SPA Frontend (:5173 - React 18 + Vite)"]
        AuthUI["AuthPage & AuthContext\n(Email / OAuth2 PKCE + Quick Demo)"]
        LearnerUI["Learner Workspace\n(Courses / Study IDE / AI Interview / Progress)"]
        RecruiterUI["RecruiterPortalApp (Lazy Chunk)\n(Hồ sơ / Tiêu chí / Banks / Invites / Candidates)"]
        AdminUI["AdminConsoleApp (Lazy Chunk)\n(Users / Duyệt Doanh nghiệp & Tiêu chí / CMS / Audit)"]
    end

    subgraph CP["Spring Cloud Control Plane"]
        Eureka["discovery-service (:8761)\nNetflix Eureka Registry"]
        Config["config-server (:8888)\nCentralized Config (@RefreshScope)"]
        Gateway["gateway-service (:8080)\nJWT RS256 + Rate Limiter 4 tầng + RBAC + Prometheus"]
    end

    subgraph MS["Backend Microservices (Java 21 + Spring Boot 3.3)"]
        AuthSvc["auth-service (:8086)\nAuthApplicationService + JwtTokenService + Cloudinary"]
        ContentSvc["content-service (:8081)\nApache POI .docx + Webhook HMAC + Hybrid Search"]
        SandboxSvc["sandbox-service (:8082)\nJDK 21 + Judge0 Batch/Callback + SQL + Sysbox PTY"]
        ProgressSvc["progress-service (:8083)\nJPA progress.* + SM-2 + Skill Radar 7 chuyên đề"]
        MediaSvc["media-service (:8084)\nMediaRestController (ConcurrentHashMap)"]
        InterviewSvc["interview-service (:8085 - Kế hoạch SRS)\nSpring AI + pgvector RAG + Screening"]
    end

    subgraph EXT["External Runtime & Database"]
        PG[("PostgreSQL 17 / Supabase\nSchemas: auth | content | sandbox | progress | media | interview")]
        Judge0["Judge0 CE (:2358)\nDocker isolate (Java / TS / JS / SQL)"]
        Cloudinary["Cloudinary CDN\nAvatar Assets"]
        LLM["OAuth2 Google/GitHub & LLM API"]
    end

    AuthUI --> LearnerUI
    AuthUI -.->|"ROLE_RECRUITER (Skip Onboarding)"| RecruiterUI
    AuthUI -.->|"ROLE_ADMIN (Skip Onboarding)"| AdminUI

    FE -->|"REST / WS + RS256 Bearer / HttpOnly Cookie"| Gateway
    Gateway -.->|"Verify JWKS (/.well-known/jwks.json)"| AuthSvc
    Gateway -->|"lb://AUTH-SERVICE"| AuthSvc
    Gateway -->|"lb://CONTENT-SERVICE"| ContentSvc
    Gateway -->|"lb://SANDBOX-SERVICE"| SandboxSvc
    Gateway -->|"lb://PROGRESS-SERVICE"| ProgressSvc
    Gateway -->|"lb://MEDIA-SERVICE"| MediaSvc
    Gateway -.->|"lb://INTERVIEW-SERVICE"| InterviewSvc

    CP -.-> Eureka
    CP -.-> Config
    SandboxSvc -->|"OpenFeign (ProgressServiceClient)"| ProgressSvc
    AuthSvc --> PG
    ContentSvc --> PG
    SandboxSvc --> PG
    ProgressSvc --> PG
    SandboxSvc --> Judge0
    AuthSvc --> Cloudinary
    AuthSvc <--> LLM
```

---

## 2. Đồ Thị Phụ Thuộc Mã Nguồn (Từ Graphify Hubs & Trọng Số Cạnh)

Biểu đồ dưới đây thể hiện các file trung tâm (hubs) và trọng số kết nối (`weight`) mà Graphify đo được từ các quan hệ import, tham chiếu kiểu và lời gọi hàm:

```mermaid
flowchart LR
    AppTsx["frontend/src/App.tsx (7 symbols)"]
    AppTsx -->|"w = 19.0"| DemoData["data/demoData.ts"]
    AppTsx -->|"w = 11.1"| ApiClient["services/apiClient.ts"]
    AppTsx -->|"w = 5.0"| ApiTypes["types/api.ts"]
    AppTsx -->|"w = 4.0"| Navbar["layout/StudioNavbar.tsx"]
    AppTsx -->|"w = 4.0"| AuthSvcFe["services/authService.ts"]
    AppTsx -->|"w = 3.0"| AuthCtx["context/AuthContext.tsx"]
    AppTsx -->|"lazy"| AdminApp["admin/AdminConsoleApp.tsx (4 symbols)"]
    AppTsx -->|"lazy"| RecruiterApp["recruiter/RecruiterPortalApp.tsx (3 symbols)"]

    AdminApp -->|"w = 12.0"| AdminTypes["admin/types/admin.ts"]
    AdminApp -->|"w = 7.0"| AdminData["admin/data/adminDemoData.ts"]
    AdminApp -->|"w = 3.0"| AdminPages["AdminShell + 6 Pages CMS/RBAC/Audit"]

    RecruiterApp -->|"w = 8.0"| RecTypes["recruiter/types/recruiter.ts"]
    RecruiterApp -->|"w = 6.0"| RecData["recruiter/data/recruiterDemoData.ts"]
    RecruiterApp -->|"w = 3.0"| RecPages["RecruiterShell + 5 Pages Screening"]

    AuthService["AuthApplicationService.java (25 symbols)"]
    AuthService -->|"w = 44.1"| UserEntity["entity/UserEntity.java"]
    AuthService -->|"w = 13.55"| RefreshEntity["entity/RefreshTokenEntity.java"]
    AuthService -->|"w = 13.05"| PrefEntity["entity/LearnerPreferenceEntity.java"]
    AuthService -->|"w = 9.8"| AuthCtrl["controller/AuthRestController.java"]
    AuthService -->|"w = 9.65"| JwtSvc["service/JwtTokenService.java"]
    AuthService -->|"w = 8.95"| ProfileCtrl["controller/UserProfileRestController.java"]
    AuthService -->|"w = 5.4"| CloudSvc["service/CloudinaryAvatarService.java"]

    CatalogService["ContentCatalogService.java (38 symbols)"]
    CatalogService -->|"w = 34.45"| ExEntity["entity/LessonExerciseEntity.java"]
    CatalogService -->|"w = 8.1"| ContentCtrl["controller/ContentRestController.java"]
    CatalogService -->|"w = 3.85"| CourseRepo["repository/StudyCourseJpaRepository.java"]
    CatalogService -->|"w = 3.85"| DocxConv["service/DocxToMarkdownConverter.java"]

    SandboxService["SandboxWorkspaceService.java (17 symbols)"]
    SandboxService -->|"w = 19.0"| ExecEntity["entity/SandboxExecutionEntity.java"]
    SandboxService -->|"w = 11.5"| SandboxCtrl["controller/SandboxRestController.java"]
    SandboxService -->|"w = 6.4"| Judge0Svc["service/Judge0ExecutionService.java (26 symbols)"]
    Judge0Svc -->|"w = 6.25"| LinuxSvc["service/LinuxTerminalService.java"]
    Judge0Svc -->|"w = 4.85"| FeignProgress["client/ProgressServiceClient.java"]
    Judge0Svc -->|"w = 4.7"| SqlExec["service/SqlSandboxExecutor.java"]
    SandboxService -->|"w = 5.85"| PtyWs["websocket/TerminalWebSocketConfig.java"]
```

---

## 3. Lược Đồ Cơ Sở Dữ Liệu 6 Schemas (PostgreSQL / Supabase)

Mỗi microservice sở hữu riêng schema của mình (`Schema-per-Service`), không dùng khóa ngoại cứng xuyên schema mà liên kết logic qua `user_id`, `lesson_slug` hoặc `question_bank_id`:

```mermaid
erDiagram
    AUTH_USERS {
        uuid id PK
        varchar email
        varchar full_name
        varchar roles
        varchar avatar_url
        varchar avatar_public_id
        varchar status
    }
    AUTH_COMPANIES {
        uuid id PK
        varchar name
        varchar domain
        varchar verification_status
        uuid owner_user_id FK
    }
    AUTH_OAUTH2_ACCOUNTS {
        uuid id PK
        uuid user_id FK
        varchar provider
        varchar provider_user_id
    }
    AUTH_REFRESH_TOKENS {
        uuid id PK
        uuid user_id FK
        varchar token_hash
        uuid token_family_id
        boolean revoked
    }
    AUTH_LEARNER_PREFERENCES {
        uuid user_id PK
        varchar target_role
        jsonb preferred_languages
        varchar target_level
        boolean onboarding_completed
    }
    AUTH_USERS ||--o{ AUTH_OAUTH2_ACCOUNTS : has
    AUTH_USERS ||--o{ AUTH_REFRESH_TOKENS : owns
    AUTH_USERS ||--o| AUTH_LEARNER_PREFERENCES : configures
    AUTH_USERS ||--o{ AUTH_COMPANIES : manages

    CONTENT_TRACKS {
        uuid id PK
        varchar slug
        varchar title
        int order_index
    }
    CONTENT_STUDY_COURSES {
        uuid id PK
        varchar slug
        varchar category
        varchar visibility
        varchar level
        varchar publish_status
    }
    CONTENT_LESSONS {
        uuid id PK
        uuid track_id FK
        varchar slug
        varchar title
        varchar content_source
    }
    CONTENT_COURSE_LESSONS {
        uuid course_id PK
        uuid lesson_id PK
        int sort_order
    }
    CONTENT_LESSON_EXERCISES {
        uuid id PK
        uuid lesson_id FK
        varchar execution_mode
        int judge0_language_id
    }
    CONTENT_TRACKS ||--o{ CONTENT_LESSONS : groups
    CONTENT_STUDY_COURSES ||--o{ CONTENT_COURSE_LESSONS : maps
    CONTENT_LESSONS ||--o{ CONTENT_COURSE_LESSONS : included_in
    CONTENT_LESSONS ||--o{ CONTENT_LESSON_EXERCISES : contains

    SANDBOX_SESSIONS {
        varchar id PK
        uuid user_id
        varchar lesson_slug
        varchar status
    }
    SANDBOX_JUDGE0_EXECUTIONS {
        uuid id PK
        varchar sandbox_id FK
        int language_id
        varchar status_label
        int passed_tests
    }
    SANDBOX_SESSIONS ||--o{ SANDBOX_JUDGE0_EXECUTIONS : records

    PROGRESS_USER_LESSON_PROGRESS {
        varchar id PK
        uuid user_id
        varchar lesson_slug
        varchar status
        int best_score
        int quiz_score
    }
    PROGRESS_STUDY_NOTES {
        varchar id PK
        uuid user_id
        varchar lesson_slug
        text content
        timestamptz updated_at
    }
    PROGRESS_FLASHCARDS {
        varchar id PK
        uuid user_id
        varchar lesson_slug
        int interval_days
        double easiness_factor
        int repetitions
        date next_review_date
    }

    MEDIA_VIDEO_ASSETS {
        uuid id PK
        varchar lesson_slug
        varchar status
        varchar video_url
    }

    INTERVIEW_QUESTION_BANKS {
        uuid id PK
        uuid company_id
        varchar visibility
        varchar target_role
        varchar status
    }
    INTERVIEW_BANK_QUESTIONS {
        uuid id PK
        uuid bank_id FK
        varchar topic
        text hidden_test_cases
    }
    INTERVIEW_INVITATIONS {
        uuid id PK
        uuid bank_id FK
        varchar invite_token
        varchar status
    }
    INTERVIEW_SESSIONS {
        uuid id PK
        uuid user_id
        uuid bank_id FK
        int overall_score
    }
    INTERVIEW_CANDIDATE_APPLICATIONS {
        uuid id PK
        uuid session_id FK
        varchar hr_stage
    }
    INTERVIEW_QUESTION_BANKS ||--o{ INTERVIEW_BANK_QUESTIONS : holds
    INTERVIEW_QUESTION_BANKS ||--o{ INTERVIEW_INVITATIONS : issues
    INTERVIEW_QUESTION_BANKS ||--o{ INTERVIEW_SESSIONS : evaluates
    INTERVIEW_SESSIONS ||--o| INTERVIEW_CANDIDATE_APPLICATIONS : submits
```

---

## 4. Luồng Xác Thực RS256 & Thực Thi Bài Tập Web IDE

```mermaid
sequenceDiagram
    participant FE as Frontend SPA (:5173)
    participant GW as Gateway (:8080)
    participant AUTH as auth-service (:8086)
    participant SB as sandbox-service (:8082)
    participant PG as PostgreSQL / H2 PG / Judge0
    participant PR as progress-service (:8083)

    FE->>GW: POST /api/v1/auth/login
    GW->>AUTH: Forward Auth Request
    AUTH-->>FE: Access Token RS256 (in-memory) + HttpOnly fs_refresh_token Cookie
    Note over FE: App.tsx phân tuyến theo roles: Learner / Recruiter / Admin

    FE->>GW: POST /api/v1/sandboxes/{id}/judge0/run (Bearer JWT)
    GW->>AUTH: Fetch & cache JWKS (/.well-known/jwks.json)
    GW->>GW: Strip X-User-* client headers & inject verified X-User-Id, X-User-Roles
    GW->>SB: Forward Sandbox Execution
    SB->>PG: Run Judge0 CE hoặc SqlSandboxExecutor (PostgreSQL-mode in-memory)
    PG-->>SB: stdout, passedTests/totalTests, latencyMs
    SB->>PR: OpenFeign POST /api/v1/users/me/progress/lessons/{slug}/record
    SB-->>FE: Structured Execution Result + Checklist Verification
```

---

## 5. Ma Trận Trạng Thái Triển Khai

| Lớp / Thành phần | Nguồn mã chính | Trạng thái hiện tại |
| :--- | :--- | :--- |
| **Frontend Unified SPA (`:5173`)** | [`App.tsx`](../../frontend/src/App.tsx), [`AdminConsoleApp.tsx`](../../frontend/src/admin/AdminConsoleApp.tsx), [`RecruiterPortalApp.tsx`](../../frontend/src/recruiter/RecruiterPortalApp.tsx) | Đã hợp nhất 3 vai trò (`React.lazy`), Admin & Recruiter dùng Interactive Demo State |
| **Gateway & Eureka & Config (`FR-25`)** | [`JwtGatewayGlobalFilter.java`](../../backend/gateway-service/src/main/java/com/study/fullstack/gateway/security/JwtGatewayGlobalFilter.java), [`GatewayRateLimiterGlobalFilter.java`](../../backend/gateway-service/src/main/java/com/study/fullstack/gateway/security/GatewayRateLimiterGlobalFilter.java), [`CorrelationIdGlobalFilter.java`](../../backend/gateway-service/src/main/java/com/study/fullstack/gateway/observability/CorrelationIdGlobalFilter.java) | **100%** (Rate Limiter 4 tầng Redis Lua/Fallback, RBAC `403`, Prometheus, `docker-compose.prod.yml` & CI/CD) |
| **Auth & Profile (`auth` schema — `FR-01`..`FR-03`)** | [`AuthApplicationService.java`](../../backend/auth-service/src/main/java/com/study/fullstack/auth/service/AuthApplicationService.java), [`CloudinaryAvatarService.java`](../../backend/auth-service/src/main/java/com/study/fullstack/auth/service/CloudinaryAvatarService.java) | **100%** (`users`, `companies`, `oauth2_accounts`, `refresh_tokens`, `learner_preferences`, Rate Limit `429`/Lockout `423`) |
| **Content CMS (`content` schema — `FR-04`..`FR-06`)** | [`ContentCatalogService.java`](../../backend/content-service/src/main/java/com/study/fullstack/content/service/ContentCatalogService.java), [`DocxToMarkdownConverter.java`](../../backend/content-service/src/main/java/com/study/fullstack/content/service/DocxToMarkdownConverter.java), [`KnowledgeSearchService.java`](../../backend/content-service/src/main/java/com/study/fullstack/content/service/KnowledgeSearchService.java) | **100%** (Apache POI `.docx`, SHA-256/Webhook HMAC, Hybrid Search `tsvector` + `pgvector` 128 chiều + `Ctrl+K`) |
| **Sandbox & Judge0 (`sandbox` schema — `FR-07`..`FR-10B`)** | [`SandboxWorkspaceService.java`](../../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/SandboxWorkspaceService.java), [`LocalJavaSandboxExecutor.java`](../../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/LocalJavaSandboxExecutor.java), [`DevOpsContainerManager.java`](../../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/DevOpsContainerManager.java) | **100%** (JDK 21 thật, Judge0 batch/callback, SQL H2 PG, `xterm.js` WebSocket PTY, Sysbox non-privileged, dọn idle 20m, delete file & `X-User-Id`) |
| **Progress & SM-2 (`progress` schema — `FR-11`..`FR-13`)** | [`ProgressTrackingService.java`](../../backend/progress-service/src/main/java/com/study/fullstack/progress/service/ProgressTrackingService.java), [`Sm2SpacedRepetitionCalculator.java`](../../backend/progress-service/src/main/java/com/study/fullstack/progress/service/Sm2SpacedRepetitionCalculator.java) | **100%** (JPA thật trên `progress.*`, tách `userId` chống IDOR, CRUD ghi chú, SM-2 server-side & Skill Radar 7 chuyên đề) |
| **Media (`media` schema — `FR-24`)** | `MediaRestController.java` | Đang chạy `ConcurrentHashMap` in-memory; schema SQL đã có trong `seed_demo.sql` |
| **AI Interview & Hiring (`interview` schema)** | Schema SQL trong [`seed_demo.sql`](../../docker/postgres/seed_demo.sql) | Kế hoạch Phase 3 (`interview-service` `:8085`, Spring AI, `FR-18B`) |
