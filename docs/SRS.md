# Đặc Tả Yêu Cầu Phần Mềm (Software Requirements Specification - SRS)

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Tên dự án** | **Fullstack Study, Lab IDE & AI Mock Interview Platform** |
| **Phiên bản tài liệu** | `2.24.0` (Chuyển **Phỏng vấn giọng nói (`VOICE`)** sang **Gemini Live Native Audio WebSocket `/ws/interviews/live`** trực tiếp — loại bỏ STT/TTS cục bộ; bổ sung SQL `DEFAULT` cho các cột `NOT NULL` + mở rộng `avatar_url TEXT`; sửa lỗi UTF-8 tiếng Việt trên **`LOCAL_JDK21_SANDBOX`** Windows JDK 21) |
| **Ngày cập nhật** | 2027-01-02 |
| **Mục tiêu cốt lõi** | Nền tảng toàn diện phục vụ **Ôn tập lý thuyết (`knowledge-base/`)**, **Biên dịch & Thực hành Code trên Web IDE (Judge0)**, **Lab DevOps Terminal tương tác (`xterm.js` + Docker/Sysbox)**, **Phỏng vấn kỹ thuật với AI**, **Ngân hàng Đề Phỏng vấn / AI Screening (`ROLE_RECRUITER`)**, và **Cổng Quản trị Hệ thống (`ROLE_ADMIN`)** trên cùng cổng `5173`, bảo mật bằng **JWT + OAuth2 (Google / GitHub)**. |
| **Kiến trúc & Công nghệ** | `frontend/` (`:5173`, Unified SPA cho 3 vai trò `ROLE_LEARNER` / `ROLE_RECRUITER` / `ROLE_ADMIN` với `React.lazy` & CSS `.ops-scope`): React 18 + TypeScript + Vite + **`xterm.js`** · Backend: Java 21 + Spring Boot 3.3 + Spring Security 6 (JWT RS256 + OAuth2) + Spring Cloud (Eureka, Config, Gateway, OpenFeign, Resilience4j) + Spring AI + Gradle Multi-Project · **Judge0 CE (Docker `isolate`)** + **DevOps PTY Runner (`docker-java` / `Sysbox` / `hadolint` / `actionlint` / `act`)** · Supabase PostgreSQL (`6 Schemas` + `pgvector`) & Supabase Storage. |
| **Nguồn tri thức gốc** | Thư mục nội bộ [`knowledge-base/`](../knowledge-base/) (đồng bộ từ [`HigaWateru/docx-readme-onlyread/Knowledge Base`](https://github.com/HigaWateru/docx-readme-onlyread/tree/main/Knowledge%20Base)). |

---

## 1. Giới Thiệu (Introduction)

### 1.1. Mục đích (Purpose)
Tài liệu Đặc tả Yêu cầu Phần Mềm (SRS) này mô tả đầy đủ các yêu cầu chức năng (Functional Requirements), mô hình vận hành thực tế (Operational Model), yêu cầu phi chức năng (Non-Functional Requirements), kiến trúc hệ thống, mô hình dữ liệu và luồng nghiệp vụ cho dự án **Fullstack Study, Lab IDE & AI Mock Interview Platform**.

### 1.2. Tầm nhìn & 5 Trụ cột Sản phẩm (Product Vision & Scope)
Hệ thống hợp nhất trọn vẹn hành trình từ **Tự học → Thực hành Code → Luyện Phỏng vấn AI → Sàng lọc Tuyển dụng Thực tế** qua **5 Trụ cột Chức năng**:

| Trụ cột | Mô tả giá trị cốt lõi |
| :--- | :--- |
| **1. Xác thực, Hồ sơ Cá nhân & Onboarding (`JWT + OAuth2 + User Profile`)** | Đăng ký/đăng nhập Email + Mật khẩu (**JWT RS256 + Refresh Token Rotation** trong `HttpOnly` Cookie) kết hợp **OAuth2 (Google, GitHub)** tự động liên kết tài khoản; **Onboarding lần đầu đăng nhập** chọn Vị trí, Ngôn ngữ & Cấp độ; **Quản lý Hồ sơ Cá nhân (`FR-02C`)** qua menu Avatar (chỉnh sửa họ tên, ảnh đại diện, chức danh, giới thiệu, GitHub/LinkedIn, đổi mật khẩu — không hiển thị token kỹ thuật ra UI); phân quyền RBAC 3 vai trò (`ROLE_LEARNER`, `ROLE_RECRUITER`, `ROLE_ADMIN`). |
| **2. Khóa ôn tập Cá nhân hóa, Phòng học Syllabus & Tri thức (`Study Courses & Knowledge Base`)** | Tổ chức học liệu từ `knowledge-base/` (Single Source of Truth, 15 tài liệu gốc / 7 chuyên đề) thành các **Khóa ôn (`Study Courses`)** lọc theo **2 trục cốt lõi (`ROLE` & `LANGUAGE`)** cá nhân hóa theo Onboarding; khóa ôn Doanh nghiệp chỉ xuất hiện khi công ty chủ động công khai (`COMPANY_PUBLIC`). Giao diện học áp dụng mô hình **Course Player**: Sidebar danh sách Bài ôn có thể đóng/mở và **kéo giãn độ rộng trái/phải (`260px–480px`, lưu `localStorage`)**; mỗi Bài ôn gồm **trang Bài đọc + đầu chờ Video** và **các trang Bài tập Web IDE + Judge0** độc lập, kèm thanh điều hướng dính dưới đáy (`Bài trước` / `Bài tiếp theo`). |
| **3. Web IDE (Judge0) & Lab DevOps Terminal (`Lab IDE, Judge0 & DevOps PTY`)** | Không gian làm việc chia đôi kéo giãn lề (`Draggable Splitters`), File Explorer đa file, Code Editor tô màu Dark+ và **2 engine thực thi tách biệt theo bài học**: **(a) Judge0 Engine** (biên dịch theo lượt, chấm test thật, đo `ms`/`KB` + Output Console cho **Java, TypeScript, JS, SQL** — *không* phải shell tương tác) và **(b) DevOps Interactive PTY Terminal** (`xterm.js` over WebSocket + container Linux/`Sysbox` + `hadolint`/`actionlint`/`act`) cho bài **Linux, Docker, Nginx, CI/CD**. |
| **4. Phỏng vấn Kỹ thuật với AI (`AI Mock Interview + Live Coding + Level/Company Fit`)** | **AI Interviewer** ứng dụng RAG (`pgvector`) trên `knowledge-base/`: hỗ trợ phỏng vấn Lý thuyết, System Design, Behavioral/Agile và **Live Coding Interview** — AI đọc code Web IDE, gọi **Judge0** chạy test thật qua `@Tool`, xuất Rubric Scorecard, **ước lượng Level thực tế (`Estimated Level`) & mức độ phù hợp mô hình/công ty (chỉ hiển thị riêng cho cá nhân người học tự rèn luyện, không public)**, và đẩy câu yếu sang Flashcards. |
| **5. Ngân hàng Đề Phỏng vấn & AI Screening (`Question Bank`)** | Hệ sinh thái bộ đề phỏng vấn vận hành theo **3 kênh thực tế** (*Private Invite B2B Screening*, *Public Hiring Challenge*, *Community Curated Packs*): doanh nghiệp/cộng đồng tạo bộ đề kèm Rubric & Hidden Test Cases riêng, AI tự động phỏng vấn + chấm điểm và trả báo cáo sàng lọc ứng viên về Dashboard của Nhà tuyển dụng. |

### 1.3. Đối tượng Sử dụng & Phân quyền (User Personas & Roles)
- **Người học / Ứng viên (`ROLE_LEARNER`):** Đăng ký/đăng nhập bằng Email hoặc Google/GitHub; học lý thuyết KB, thực hành Web IDE/Judge0, lưu ghi chú, ôn Flashcards, luyện phỏng vấn AI tự do, làm đề `PUBLIC_CHALLENGE` / `COMMUNITY_PACK`, hoặc làm bài sàng lọc `PRIVATE_INVITE` khi nhận link mời từ doanh nghiệp.
- **Nhà tuyển dụng / Doanh nghiệp (`ROLE_RECRUITER`):** Đăng ký tài khoản doanh nghiệp (cần `ROLE_ADMIN` xác minh để chống giả mạo); đăng nhập tại **trang Đăng nhập dùng chung (`frontend/`, Port `5173`)** để vào thẳng **Recruiter Portal (`frontend/src/recruiter/`)** quản lý hồ sơ công ty & tiêu chí `FR-18B` (gửi Admin duyệt), tạo Ngân hàng Đề (`PRIVATE_INVITE` / `PUBLIC_CHALLENGE`), phát hành mã mời và xem báo cáo sàng lọc ứng viên (Rubric + Transcript + Code Snapshot + Judge0 + Integrity Log). Hỗ trợ nút chuyển xem giao diện Người học khi cần.
- **Quản trị Hệ thống (`ROLE_ADMIN`):** Đăng nhập qua **trang Đăng nhập dùng chung (`frontend/`, Port `5173`)**; sau khi xác thực JWT `RS256`, hệ thống bỏ qua Onboarding người học và tải lười (`React.lazy`) **Cổng Quản trị (`frontend/src/admin/`)** ngay trên cổng `5173` để quản lý danh sách tài khoản, phân quyền RBAC (`LEARNER`/`RECRUITER`/`ADMIN`), khóa/mở khóa/ép đăng xuất và tra cứu `admin_audit_logs`; tạo/sửa/xuất bản Khóa ôn tập, giáo trình (`course_lessons`), Bài đọc Markdown + Video + Bài tập Web IDE + Quiz; xác minh doanh nghiệp (`PENDING → VERIFIED`), **duyệt tiêu chí `FR-18B` (`PENDING_REVIEW → APPROVED`)**, kiểm duyệt đề cộng đồng và điều phối đồng bộ `knowledge-base/` / `pgvector`.

### 1.4. Định nghĩa & Thuật ngữ (Glossary)
| Thuật ngữ | Giải thích |
| :--- | :--- |
| **Knowledge Base (KB)** | Thư mục `knowledge-base/` chứa toàn bộ tài liệu kỹ thuật do người dùng tự tổng hợp (15 file chính thuộc 7 chuyên đề). |
| **Study Course (`Khóa ôn`)** | Khóa học ôn tập có giáo trình thứ tự (Syllabus), gom các bài học từ `knowledge-base/` theo quan hệ Nhiều-Nhiều (`course_lessons`) phục vụ **Vị trí (`ROLE`)** hoặc **Ngôn ngữ (`LANGUAGE`)**; kèm hỗ trợ có điều kiện cho khóa ôn Doanh nghiệp khi Công ty chủ động đặt `visibility = COMPANY_PUBLIC`. |
| **JWT (`RS256` / JWKS)** | JSON Web Token dùng làm Access Token stateless (ký bằng RS256 tại `auth-service`, xác thực tại Gateway qua JWKS). |
| **Refresh Token Rotation** | Cấp Refresh Token mới mỗi lần gia hạn và thu hồi bản cũ; phát hiện dùng lại bản cũ sẽ thu hồi toàn bộ `token_family_id`. |
| **Judge0 Engine** | Bộ biên dịch & thực thi mã nguồn theo từng lượt (one-shot / batch, Docker + Linux `isolate`) cho **Java**, **TypeScript**, **JavaScript**, **SQL** — không giữ trạng thái shell tương tác liên tục như terminal. |
| **DevOps PTY Lab (`xterm.js` + Sysbox)** | Môi trường terminal Linux tương tác thật qua WebSocket (`xterm.js` ↔ `docker-java` / `ttyd`) chạy trong container cô lập dùng runtime **Sysbox** (không `--privileged`), hỗ trợ gõ `docker build`, `docker compose`, `nginx`, `hadolint`, `actionlint` và `nektos/act`. |
| **RAG (`pgvector`)** | Truy xuất ngữ nghĩa từ `knowledge-base/` (lưu vector trong Supabase `pgvector`) đưa vào ngữ cảnh LLM kèm trích dẫn (`Citation`). |
| **Question Bank / Interview Pack** | Một bộ đề phỏng vấn hoàn chỉnh gồm tập câu hỏi (Lý thuyết / Live Coding / System Design), đáp án chuẩn ẩn, bộ test Judge0 và bảng Rubric chấm điểm riêng. |
| **AI Screening** | Quy trình dùng AI Interviewer + Judge0 phỏng vấn và chấm điểm vòng sơ loại thay cho buổi phỏng vấn đầu tiên của HR/Tech Lead. |
| **RFC 7807 (`ProblemDetail`)** | Chuẩn định dạng JSON thống nhất cho mọi phản hồi lỗi từ RESTful API. |
| **Admin Console & Recruiter Portal (`frontend/src/admin/` & `frontend/src/recruiter/`)** | Hai giao diện Operations Control Plane tải lười (`React.lazy`) bên trong SPA `frontend/` (`:5173`), cô lập CSS qua `.ops-scope`, bắt buộc JWT mang `ROLE_ADMIN` hoặc `ROLE_RECRUITER` ở cả API Gateway lẫn tầng Controller/Service. |
| **Hybrid Content Source (`KB_SYNC` \| `ADMIN_MANAGED`)** | Cơ chế nguồn kép cho Bài học & Bài tập: bản ghi do Admin chỉnh sửa trực tiếp trên Web CMS tự chuyển sang `ADMIN_MANAGED` để `POST /api/v1/knowledge-sync` không ghi đè mất nội dung cho đến khi Admin bấm Reset về KB. |
| **Admin Audit Log (`admin_audit_logs`)** | Bảng nhật ký chỉ ghi thêm (append-only) lưu toàn bộ thao tác nhạy cảm của Admin (đổi vai trò, khóa tài khoản, duyệt doanh nghiệp, xuất bản khóa học, duyệt tiêu chí tuyển dụng công ty) kèm `before_snapshot`, `after_snapshot`, `reason` và IP. |
| **Estimated Level & Readiness** | Cấp độ thực tế ước lượng của ứng viên (`Fresher` \| `Junior` \| `Middle` \| `Senior`) kèm độ tin cậy (`0–100%`) và khoảng cách kỹ năng (`Level Gap`) so với mục tiêu, phục vụ tự rèn luyện cá nhân. |
| **Company Hiring Profile** | Hồ sơ tiêu chí tuyển dụng công khai do Doanh nghiệp (`ROLE_RECRUITER`) khai báo (mô hình công ty, tech stack, trọng số 5 trục Rubric, ngưỡng điểm theo từng level) và bắt buộc qua `ROLE_ADMIN` phê duyệt trước khi đưa vào thuật toán gợi ý cho người học. |
| **Hybrid Fit Scoring** | Cơ chế tính `% Fit` minh bạch bằng công thức định lượng phía Backend (`Deterministic Formula`) kết hợp AI (`LLM`) sinh lời giải thích bám chứng cứ thực tế trong phiên phỏng vấn. |

---

## 2. Mô Tả Tổng Quan Hệ Thống (Overall Description)

### 2.1. Kiến trúc Tổng thể (System Architecture)
Hệ thống áp dụng kiến trúc **Microservices với Spring Cloud + Netflix Eureka**, gồm **6 Core Microservices** tách biệt dữ liệu theo mô hình **Schema-per-Service** trên **Supabase PostgreSQL** (`pgvector`):

```mermaid
flowchart TB
    subgraph Client["Unified Frontend SPA (frontend/ - React 18 + TypeScript + Vite - Port 5173)"]
        AuthUI["Shared Auth Entry (Login / Register + OAuth2)\nPhân tuyến theo Role & Bỏ qua Onboarding cho Staff"]
        Reader["Learner Workspace\n(Courses + Course Player + Web IDE/PTY + AI Interview + Banks)"]
        RecruiterClient["Recruiter Portal (Lazy: frontend/src/recruiter/)\n(Company + FR-18B Criteria + Question Banks + Invites + Candidates)"]
        AdminClient["Admin Console (Lazy: frontend/src/admin/)\n(Users/RBAC + Company/FR-18B Verify + Hybrid CMS + Audit Logs)"]
    end

    subgraph CloudInfra["Spring Cloud Control Plane"]
        Config["config-server (Port 8888)\nCentralized Config + @RefreshScope"]
        Eureka["discovery-service (Port 8761)\nNetflix Eureka Server"]
        Gateway["gateway-service (Port 8080)\nJWT Validator (JWKS) + Strip/Inject X-User-Id + Rate Limit"]
    end

    subgraph Microservices["Core Microservices (Java 21 + Spring Boot 3.3 + Gradle)"]
        Auth["auth-service (Port 8086)\nJWT RS256 + Refresh Rotation + OAuth2 + Company Verify"]
        Content["content-service (Port 8081)\nKB Parser (.md/.docx) + Multi-Axis Courses"]
        Sandbox["sandbox-service (Port 8082)\nIDE Workspace + Judge0 Adapter + DevOps PTY WS"]
        Progress["progress-service (Port 8083)\nProgress + Notes + SM-2 Flashcards"]
        Media["media-service (Port 8084)\nVideo Metadata + Supabase Storage"]
        Interview["interview-service (Port 8085)\nSpring AI + RAG + Question Bank + AI Screening"]
    end

    subgraph ExternalProviders["External IdP, Compiler & AI Layer"]
        OAuthIdP["OAuth2 Identity Providers\n(Google / GitHub)"]
        Judge0["Judge0 CE Engine (Port 2358)\nDocker + isolate Sandbox\n(One-shot Java, TS, JS, SQL)"]
        DevOpsLab["DevOps PTY Runner (Docker + Sysbox)\nhadolint | actionlint | nektos/act | nginx"]
        LLM["LLM & Embedding Provider\n(OpenAI / Gemini API)"]
        Obs["Observability\n(Langfuse / Actuator Traces)"]
    end

    subgraph Supabase["Supabase Platform"]
        PG[("Supabase PostgreSQL\nSchemas: auth | content | sandbox | progress | media | interview\n+ pgvector Extension")]
        Storage["Supabase Storage\nBucket: course-videos"]
    end

    Client <-->|"HTTP REST / SSE / WebSocket (PTY) + JWT RS256 / HttpOnly Cookie"| Gateway
    AuthUI -->|"ROLE_LEARNER"| Reader
    AuthUI -.->|"ROLE_RECRUITER (Skip Onboarding)"| RecruiterClient
    AuthUI -.->|"ROLE_ADMIN (Skip Onboarding)"| AdminClient
    Gateway -->|"lb://AUTH-SERVICE"| Auth
    Gateway -->|"lb://CONTENT-SERVICE"| Content
    Gateway -->|"lb://SANDBOX-SERVICE"| Sandbox
    Gateway -->|"lb://PROGRESS-SERVICE"| Progress
    Gateway -->|"lb://MEDIA-SERVICE"| Media
    Gateway -->|"lb://INTERVIEW-SERVICE"| Interview
    Gateway -.->|"Fetch Public Key (JWKS)"| Auth

    Auth <-->|"OAuth2 Code + PKCE"| OAuthIdP
    Sandbox -->|"HTTP REST + Webhook Callback"| Judge0
    Sandbox <-->|"docker-java / WebSocket PTY Stream"| DevOpsLab
    Sandbox -->|"OpenFeign + Resilience4j CB"| Progress
    Interview -->|"OpenFeign (@Tool read files & run Judge0)"| Sandbox
    Interview -->|"OpenFeign (push weak flashcards)"| Progress
    Interview -->|"OpenFeign (fetch KB metadata)"| Content

    Interview -->|"Chat & Embeddings API"| LLM
    Interview -.->|"Token, Cost & Eval Traces"| Obs

    Auth -.-> Eureka
    Content -.-> Eureka
    Sandbox -.-> Eureka
    Progress -.-> Eureka
    Media -.-> Eureka
    Interview -.-> Eureka
    Gateway -.-> Eureka

    Auth --> PG
    Content --> PG
    Sandbox --> PG
    Progress --> PG
    Media --> PG
    Interview --> PG
    Media --> Storage
```

### 2.2. Bản đồ Tri thức từ Thư mục `knowledge-base/`
Hệ thống sử dụng trực tiếp 7 chuyên đề (15 tài liệu chuyên sâu) hiện có trong thư mục [`knowledge-base/`](../knowledge-base/) làm nguồn dữ liệu gốc (**Single Source of Truth**):

| # | Chuyên đề (Track) | Tài liệu hiện có trong `knowledge-base/` | Trọng tâm Thực hành IDE (Judge0) & AI Phỏng vấn |
| :--- | :--- | :--- | :--- |
| 1 | `1-Frontend` | `JavaScript-TypeScript.md`, `React-Core.md` | Event Loop, Closures, TypeScript Generics (`BaseRepository<T>`), Async/Promise, React Fiber, `useFetch<T>` + `AbortController`, tối ưu re-render. |
| 2 | `2-Backend` | `Java-Core-Deep-Dive.md`, `Spring-Boot-Microservices.md`, `Spring-Data-JPA-Hibernate.md`, `Message-Broker-Kafka-RabbitMQ.md` | JVM Memory/GC, Concurrency/Multithreading (chạy thật trên Judge0 Java), Spring Cloud (Eureka, Gateway, OpenFeign, Resilience4j), xử lý lỗi N+1 JPA (`JOIN FETCH`, `@BatchSize`), Kafka vs RabbitMQ. |
| 3 | `3-Database` | `Transactions-Isolation-Locking.md`, `Index-Query-Optimization.md` | ACID, Isolation Levels, Optimistic/Pessimistic Locking, B-Tree Index, truy vấn SQL & đọc `EXPLAIN ANALYZE`. |
| 4 | `4-System-Design` | `Monolith-vs-Microservices.md`, `Microservices-Master-Guide.md` | Saga, Outbox Pattern, Caching, Rate Limiting, Load Balancing, phân tích trade-offs kiến trúc. |
| 5 | `5-Agile-Scrum` | `Agile-Scrum-Framework.md` | Quy trình Sprint, User Story/Gherkin, Definition of Done, xử lý tình huống phỏng vấn Behavioral/Scrum. |
| 6 | `6-DevOps` | `VM-Server-Deployment.md`, `Docker-Containerization.md`, `CI-CD-AWS-Deployment.md` | Viết `Dockerfile` multi-stage, Docker Compose, Reverse Proxy Nginx, GitHub Actions CI/CD, triển khai AWS. |
| 7 | `7-AI-Integration` | `AI-Integration-Foundation.md` | Structured Output, Tool Calling an toàn, Embeddings & Vector DB, RAG có citation, Guardrails, Langfuse & MCP. |

### 2.3. Chiến lược Thực thi Mã nguồn Lai (Judge0 + DevOps PTY Sandbox + Fallback)
Vì **Judge0 CE chỉ chạy biên dịch theo từng lượt (`one-shot/batch`) và không giữ phiên Bash/shell tương tác**, hệ thống tách rõ **3 chế độ thực thi** theo loại bài tập:
1. **Biên dịch & Chấm bài Code qua Judge0 (`JUDGE0_EXECUTION`):** Áp dụng cho **Java (OpenJDK 17/21)**, **TypeScript (`tsc` + Node.js)**, **JavaScript (Node.js)** và **SQL** (cả 1 file và đa file qua `additional_files`); hiển thị kết quả vào **Output Console**.
2. **Terminal Tương tác Thực tế cho DevOps & CI/CD (`DEVOPS_PTY_SANDBOX`):** Áp dụng cho chuyên đề `6-DevOps` (Linux VM, Nginx, Dockerfile, Docker Compose, GitHub Actions). Frontend dùng **`xterm.js`** kết nối **WebSocket PTY** về `sandbox-service` (`docker-java` / `ttyd`) gắn vào container riêng sử dụng runtime **Sysbox** (không bật `--privileged`), cài sẵn `git`, `nginx`, `hadolint`, `actionlint` và **`nektos/act`** để chạy thử pipeline CI/CD cục bộ.
3. **Chế độ Dự phòng & Mở rộng (`RULE_BASED_FALLBACK`):** Fallback sang **Rule-based Auto-Grader + AI Code Review** khi Judge0 hoặc DevOps container chưa bật ở môi trường local; Phase 3 bổ sung thêm **Sandpack / WebContainers** cho Live Preview React trực tiếp trên trình duyệt.

---

## 3. Yêu Cầu Chức Năng (Functional Requirements)

> **Quy ước độ ưu tiên (MoSCoW):** **P0 (Must-Have)** · **P1 (Should-Have)** · **P2 (Could-Have)**

---

### Module A: Xác thực, Đăng ký & Phân quyền — JWT + OAuth2 (`auth-service` — Port `8086`)

#### `FR-01` — Đăng ký & Đăng nhập Tài khoản Cục bộ bằng JWT *(P0)*
- **Đăng ký (`POST /api/v1/auth/register`):** Validate email duy nhất (`409 Conflict` RFC 7807), mật khẩu mạnh (`≥ 8` ký tự, chữ hoa/thường/số), băm bằng **BCrypt (cost ≥ 10)** hoặc **Argon2id**; mặc định cấp `ROLE_LEARNER` (hỗ trợ gửi yêu cầu nâng cấp thành `ROLE_RECRUITER` kèm thông tin doanh nghiệp để Admin duyệt).
- **Đăng nhập (`POST /api/v1/auth/login`):** Chống brute-force (khóa tạm 15 phút sau 5 lần sai liên tiếp, trả `423 Locked` RFC 7807 kèm header `Retry-After` & `lockedUntil`, tự reset bộ đếm khi hết hạn khóa hoặc đăng nhập thành công; trả `remainingAttempts` khi sai `< 5` lần) kết hợp **Rate Limiting (`AuthRateLimiterService`)** ưu tiên Redis Lua atomic script và tự fallback in-memory (trả `429 Too Many Requests` kèm `Retry-After`). Phát hành **JWT Access Token (`RS256`, TTL 15 phút)** lưu in-memory trên Frontend (kèm claims `companyId`/`companyStatus` nếu sở hữu công ty) và **Refresh Token (256-bit, TTL 7–30 ngày)** lưu hash `SHA-256` trong DB, trả về qua **`HttpOnly; Secure; SameSite=Lax` Cookie**.
- **Refresh Token Rotation & Reuse Detection (`POST /api/v1/auth/refresh`):** Xoay vòng Refresh Token mỗi lần làm mới; nếu phát hiện token cũ bị dùng lại, lập tức thu hồi toàn bộ `token_family_id`. Hỗ trợ `logout` và `logout-all`.

#### `FR-02` — Đăng ký & Đăng nhập Kết hợp OAuth2 (Google & GitHub) *(P0)*
- Dùng **OAuth2 Authorization Code Flow + PKCE + `state`** qua `/oauth2/authorization/{google|github}`.
- **Account Linking thông minh:** Tự đăng nhập nếu đã liên kết; tự **liên kết vào user hiện tại** nếu trùng email và IdP xác nhận `email_verified = true`; tự **tạo tài khoản mới** nếu email chưa tồn tại.
- **One-Time Exchange Code:** Đặt Refresh Token trong `HttpOnly` Cookie và redirect về Frontend kèm mã đổi 1 lần (`TTL 60s`) để đổi lấy JWT Access Token qua `POST /api/v1/auth/oauth2/exchange` (không gắn JWT lên URL). Cho phép user OAuth2 thuần đặt thêm mật khẩu cục bộ qua `POST /api/v1/auth/password/set` (trả `AuthUserDto` đã bổ sung `LOCAL` vào `providers`, trả `409 Conflict` `password-already-set` nếu tài khoản đã có mật khẩu cục bộ).

#### `FR-02B` — Onboarding Lần Đầu Đăng Nhập (Chọn Vị trí & Ngôn ngữ Ôn tập) *(P0)*
- **Kích hoạt tự động:** Ngay sau lần đăng nhập đầu tiên thành công (Email/Password, Google/GitHub OAuth2 hoặc chế độ Khách/Demo) khi trạng thái `onboarding_completed = false`, hệ thống hiển thị màn hình **Thiết lập mục tiêu ôn tập**.
- **Lựa chọn cốt lõi:** Người học chọn **Vị trí mục tiêu** (`Backend Engineer`, `Frontend Engineer`, `Fullstack Engineer`), **Ngôn ngữ/Công nghệ ưu tiên** (chọn 1 hoặc nhiều: `Java 21`, `TypeScript`, `PostgreSQL SQL`), và **Cấp độ hiện tại** (`Fresher` → `Senior`).
- **Lưu trữ & Cá nhân hóa:** Lưu qua `PUT /api/v1/users/me/preferences` (hỗ trợ nút *Bỏ qua, tự chọn sau* với cấu hình mặc định). Hoàn tất Onboarding sẽ lọc tab **`Đề xuất cho bạn`** trên trang `Khóa ôn` và chọn khóa phù hợp làm ngữ cảnh mặc định; người dùng có thể cập nhật lại bất kỳ lúc nào qua nút **`Đổi mục tiêu`**.

#### `FR-02C` — Menu Avatar Người dùng & Chỉnh sửa Hồ sơ Cá nhân *(P0)*
- **Nguyên tắc thiết kế Menu Avatar trên Navbar:** Khi nhấn vào Avatar góc phải, popover chỉ hiển thị **thông tin hồ sơ thân thiện với người dùng** (Ảnh đại diện/chữ viết tắt, Họ tên, Email, Vai trò, Chức danh, Công ty, Mục tiêu ôn tập) và các hành động trực tiếp (**`Chỉnh sửa hồ sơ`**, **`Đổi mục tiêu ôn tập`**, **`Đổi mật khẩu`**, **`Đăng xuất`**). **Không** hiển thị thông tin kỹ thuật nội bộ của token (`sub`, `jti`, thời gian hết hạn token, bộ đếm xoay vòng hay nút refresh token thủ công) ra giao diện người dùng cuối.
- **Chỉnh sửa thông tin cá nhân (`GET/PATCH /api/v1/users/me/profile`):** Cho phép người dùng cập nhật `full_name` (`2–150` ký tự), `headline` (chức danh), `company_name`, `bio` (`≤ 300` ký tự), `github_url`, `linkedin_url` (validate định dạng `http(s)://`); khóa trường `email` và không cho phép tự thay đổi `role` ở API này để tránh leo thang đặc quyền.
- **Ảnh đại diện (`POST /api/v1/users/me/avatar` & `DELETE /api/v1/users/me/avatar`):** Hỗ trợ tải tệp ảnh `PNG/JPG/WebP` (`≤ 2MB`, `multipart/form-data`) từ Backend lên **Cloudinary CDN** (thư mục `fullstack-study/avatars`, ký SHA-1 hoặc Upload Preset), chỉ lưu đường dẫn `secure_url` (`VARCHAR(500)`) cùng `avatar_public_id` vào `auth.users`, tự động xóa ảnh Cloudinary cũ khi đổi/xóa ảnh, và **từ chối lưu chuỗi Base64 `data:image/`** vào DB. Hỗ trợ dán URL HTTPS trực tiếp hoặc xóa ảnh để trở về chữ cái viết tắt mặc định.
- **Đổi mật khẩu (`POST /api/v1/users/me/password`):** Hiển thị trạng thái liên kết đăng nhập (`LOCAL`, `GOOGLE`, `GITHUB`), yêu cầu xác thực mật khẩu hiện tại, kiểm tra 4 tiêu chí mật khẩu mạnh (`≥ 8` ký tự, chữ hoa/thường/số), băm lại bằng BCrypt/Argon2id và thu hồi các Refresh Token cũ trên thiết bị khác.

#### `FR-03` — Xác thực Tập trung tại Gateway, RBAC 3 Vai trò & Chống IDOR *(P0)*
- API Gateway strip mọi header `X-User-*` và `X-Company-*` từ ngoài vào, verify JWT bằng **JWKS** (`/.well-known/jwks.json`), rồi bơm `X-User-Id`, `X-User-Email`, `X-User-Roles`, `X-Company-Id`, `X-Company-Status` xuống downstream services.
- **Đăng ký & Xác minh Doanh nghiệp (`auth.companies`):** Đăng ký `ROLE_RECRUITER` tự khởi tạo bản ghi công ty `PENDING`; `ROLE_LEARNER` có thể gửi/cập nhật hồ sơ doanh nghiệp qua `POST /api/v1/users/me/company` (tự nâng lên `ROLE_RECRUITER` + trả JWT mới chứa `companyId`), tra cứu qua `GET /api/v1/users/me/company`, và chỉ `ROLE_ADMIN` mới được duyệt `VERIFIED`/`REJECTED` qua `PATCH /api/v1/auth/companies/{companyId}/verification` (`@PreAuthorize("hasRole('ADMIN')")`, RFC 7807 `403`).
- Phân quyền chặt giữa `ROLE_LEARNER`, `ROLE_RECRUITER` (chỉ quản lý bộ đề & ứng viên thuộc `company_id` của mình), và `ROLE_ADMIN`; kiểm tra quyền sở hữu ở mọi truy vấn để chống IDOR.

---

### Module B: Quản lý Khóa ôn & Học liệu (`content-service` — Port `8081`)

- **`FR-04` — Danh mục & Giáo trình Khóa ôn Theo Vị trí, Ngôn ngữ & Khóa Công khai Doanh nghiệp *(P0)*:**
  - Tổ chức trải nghiệm ôn tập thành các **Khóa ôn (`study_courses`)** thay vì danh sách file phẳng, với **2 trục lọc cốt lõi** kết hợp đề xuất Onboarding:
    1. **Đề xuất cho bạn (từ Onboarding):** Khớp tự động với `target_role` và `preferred_languages` người học đã chọn khi đăng nhập lần đầu.
    2. **Theo Vị trí (`ROLE`):** VD *Backend Java Engineer (Spring Cloud & JPA)*, *Frontend React & TypeScript Engineer*, *Fullstack Engineer & System Design*.
    3. **Theo Ngôn ngữ / Công nghệ (`LANGUAGE`):** VD *Java 21, JVM & Spring Boot Microservices*, *TypeScript 5 & React 18 Fiber*, *PostgreSQL Transactions, Locking & Indexing*.
  - **Quy tắc hiển thị Khóa ôn Doanh nghiệp (Loại bỏ bộ lọc theo Công ty):** Trang danh mục **không** cung cấp tab/bộ lọc tìm theo Công ty. Các lộ trình ôn tập của Doanh nghiệp có trường `visibility` (`CORE` | `COMPANY_PUBLIC` | `COMPANY_PRIVATE`):
    - **`COMPANY_PUBLIC`:** Chỉ hiển thị trong khu vực *"Khóa ôn công khai từ doanh nghiệp"* nếu doanh nghiệp đã xác minh (`ROLE_RECRUITER`) chủ động xuất bản công khai. Nếu chưa có công ty nào công khai khóa ôn, khu vực này tự động ẩn hoàn toàn.
    - **`COMPANY_PRIVATE`:** Khóa ôn nội bộ theo link mời, **tuyệt đối không** xuất hiện trong danh mục công khai.
  - Hỗ trợ tìm kiếm & lọc qua `GET /api/v1/courses?category=ROLE|LANGUAGE&role=&language=&level=&q=&includePublicCompanies=true`.
  - Áp dụng **ánh xạ Nhiều-Nhiều (`study_courses` ↔ `course_lessons` ↔ `lessons`)**: 1 tài liệu trong `knowledge-base/` có thể tái sử dụng trong nhiều khóa ôn khác nhau với tiêu đề chương (`chapter_title`), thứ tự (`sort_order`) và bộ Starter Files tùy chỉnh riêng cho khóa đó mà không nhân bản file gốc.
- **`FR-04B` — Giao diện Phòng học (`Course Player`), Sidebar Bài ôn & Tách Trang Đọc / Trang Bài tập IDE *(P0)*:**
  - Khi vào học một khóa ôn, hệ thống mở không gian **Course Player** gồm **Vùng nội dung chính** bên trái, **Sidebar Danh sách Bài ôn (`Nội dung khóa ôn`)** đóng/mở bên phải, và **Thanh điều hướng dính dưới đáy (`Sticky Bottom Learning Bar`)**:
    1. **Sidebar Danh sách Bài ôn:** Có ô tìm kiếm theo tên bài học (`Tìm theo tên bài học`), **thanh kéo dọc (resizer) bên cạnh trái cho phép kéo giãn độ rộng vừa phải (`260px–480px`, mặc định `340px`, nhấp đúp để đặt lại, lưu `localStorage`)** trên desktop, danh sách accordion theo từng **Bài ôn (`Study Unit`)** hiển thị tỷ lệ hoàn thành (`done/total`) & thời lượng, và nút `Thu gọn`. Mở từng Bài ôn sẽ liệt kê tuần tự **`X.1 Bài đọc`** *(kèm trạng thái Video chờ thêm)* và **`X.2+ Bài tập thực hành`** *(mỗi bài tập là một mục riêng)*. Đã lược bỏ nút `Về bài đang học` và `Thi thử AI cuối khóa` để giữ giao diện gọn gàng.
    2. **Trang Bài đọc (`READING`):** Bố cục đọc toàn chiều rộng với **Khung Video Placeholder** ở trên cùng *(hiển thị trạng thái chờ thêm video & nút gắn link YouTube/Supabase Storage sau)*, nội dung Markdown từ `knowledge-base/` kèm bộ lọc cấp độ `Beginner → Expert`, Active Recall Quiz, Ghi chú cá nhân, nút đánh dấu đã đọc và nút **`Làm bài tập IDE →`** chuyển thẳng sang bài tập kế tiếp.
    3. **Trang Bài tập IDE Độc lập (`EXERCISE`):** Mỗi bài tập trong Bài ôn mở ra **một trang Web IDE chia đôi riêng** (`Split-Workspace` kéo lề: bên trái là đề bài + checklist chấm tự động + kết quả Judge0; bên phải là Web IDE đa file + Terminal + Judge0 Compiler), hoàn thành bài tập tự động tích xanh `✓` trên Sidebar.
    4. **Thanh điều hướng dưới đáy:** Chứa nút `← Lộ trình khóa ôn`, `← Bài trước` / `Bài tiếp theo →` đi tuần tự qua mọi bước (`1.1 Bài đọc → 1.2 Bài tập → 2.1 Bài đọc → ...`), tên bài ôn hiện tại và nút ẩn/hiện Sidebar (đã lược bỏ nút `Thi thử AI cuối khóa` ở cả thanh đáy và header chi tiết khóa ôn).
- **`FR-04C` — Đọc tài liệu Knowledge Base đa cấp độ *(P0)*:** Duyệt 7 chuyên đề / 15 tài liệu từ `knowledge-base/` với Markdown chuẩn (TOC, bảng, Highlight code, Mermaid) và lọc theo cấp độ `Beginner → Expert`.
- **`FR-05` *(P0)*:** Đồng bộ tự động `.md` & `.docx` qua Apache POI (`DocxToMarkdownConverter` giữ đúng thứ tự xen kẽ bảng/đoạn văn, bold/italic/inline code, khối code, danh sách), kiểm tra thay đổi bằng **SHA-256 hash** (`content.kb_sync_documents`, bỏ qua file không đổi và bảo vệ `ADMIN_MANAGED`), lưu lịch sử `content.sync_logs`, hỗ trợ **`POST /api/v1/knowledge-sync/upload-docx`**, **`GET /api/v1/knowledge-sync/history`** và **GitHub Webhook HMAC-SHA256** (`POST /api/v1/knowledge-sync/github-webhook`).
- **`FR-06` *(P1)*:** Tìm kiếm toàn văn (`tsvector` + GIN) & Tìm kiếm ngữ nghĩa (`pgvector` `vector(128)` / cosine similarity, kèm H2 hybrid fallback đa ngôn ngữ Việt/Anh) trên toàn bộ `content.kb_chunks` qua `GET /api/v1/knowledge/search?q=&mode=hybrid|fulltext|semantic&trackSlug=&limit=`, kết hợp **Modal tìm kiếm nhanh `Ctrl+K`** trên Navbar Frontend (`KnowledgeSearchModal.tsx`).

---

### Module C: Web IDE, Judge0 Compiler & Terminal (`sandbox-service` — Port `8082`)

- **`FR-07` *(P0)*:** Giao diện Split-Workspace kéo giãn lề Trái ↔ Phải (`20%–75%`) và Trên ↕ Dưới cho Terminal (`120px–60vh`), ghi nhớ tỷ lệ trong `localStorage`.
  - **Gợi ý từng bước 3 cấp độ (`Progressive Hints`):** Khung bài tập bên trái tích hợp `ExerciseHintsPanel` (hiện là bản Frontend demo từ `exerciseHintsDemo.ts`) mở dần từ *Cấp 1: Hướng tiếp cận* → *Cấp 2: Cấu trúc & API* → *Cấp 3: Khung mã mẫu* có tô màu cú pháp IDE Dark+, số dòng, nút **Sao chép**, nút **Chèn vào IDE**, và cảnh báo tiêu chí đầu tiên chưa đạt khi chấm lỗi.
- **`FR-08` *(P0)*:** Web IDE đa file chuẩn VSCode (File Explorer, tạo/xóa/reset starter code, số dòng đồng bộ cuộn, tô màu Dark+ cho Java/TS/JS/SQL/YAML, `Tab`, `Ctrl+S`). *(P1: nâng cấp Monaco Editor)*.
- **`FR-09` *(P0)*:** Phân tách rõ 2 chế độ khung dưới bên phải:
  - **Output Console (cho bài Code Judge0):** Hiển thị `stdout`, `stderr`, `compile_output`, `time (ms)`, `memory (KB)`, `Custom Input (stdin)` cùng tab `PORTS & EUREKA` theo dõi **Judge0 (`2358`)**.
  - **Interactive PTY Terminal (`xterm.js` over WebSocket cho bài DevOps/CLI):** Hỗ trợ gõ lệnh shell thật giữ nguyên trạng thái thư mục, biến môi trường, Ctrl+C và tiến trình chạy trong container.
- **`FR-10` — Biên dịch & Chạy Code Thực tế qua Judge0 Engine *(P0)*:**
  - Gửi submission đơn (`POST /api/v1/sandboxes/{id}/judge0/run` / Judge0 `POST /submissions?base64_encoded=true`) hoặc hàng loạt (`POST /api/v1/sandboxes/{id}/judge0/batch`) kèm `language_id`, `stdin`, `expected_output`, `cpu_time_limit ≤ 5s`, `memory_limit ≤ 256MB`.
  - Nhận kết quả qua Callback Webhook (`PUT /api/v1/sandboxes/judge0/callback`, kiểm tra `X-Auth-Token`) hoặc polling có timeout; chuẩn hóa trạng thái **Accepted (`3`)**, **Wrong Answer (`4`)**, **TLE (`5`)**, **Compilation Error (`6`)**, **Runtime Error (`7–12`)**.
  - Khi Judge0 CE (`:2358`) ngoại tuyến hoặc lỗi cgroups WSL2 (`statusId >= 13`), tự động chuyển sang **`LocalJavaSandboxExecutor` (`LOCAL_JDK21_SANDBOX`)** biên dịch & chạy **Java 21 thật** cô lập (`-Xmx128m`, timeout `<= 5s`, chặn API nguy hiểm `Runtime.getRuntime`/`ProcessBuilder`/`java.nio.file`/`java.net`) hoặc **`SqlSandboxExecutor` (H2 PostgreSQL Mode)** / Web Worker JS/TS. Hỗ trợ overlay Linux production tại [`docker-compose.judge0-linux.yml`](../docker-compose.judge0-linux.yml).
  - Hỗ trợ `Custom Input (stdin)` chạy thử tự do; đồng bộ điểm sang `progress-service` qua OpenFeign + Resilience4j Circuit Breaker; fallback Rule-based cho framework snippet Spring/JPA.
- **`FR-10B` — Lab Terminal Tương tác cho DevOps, Docker & CI/CD (`xterm.js` + Sysbox) *(P1)*:**
  - Frontend tích hợp **`xterm.js` + `@xterm/addon-fit`** kết nối **WebSocket JSON PTY** (`/ws/sandboxes/{id}/terminal?protocol=json`, hỗ trợ `resize`, `ctrl_c`, `ping`, đồng bộ `updatedFiles`/`submission`/`judge0Report` và REST fallback).
  - `sandbox-service` quản lý vòng đời container tạm thời qua **`DevOpsContainerManager`** trên runtime **Sysbox (`--runtime=sysbox-runc`, tuyệt đối cấm `--privileged`, `--cpus<=1`, `--memory<=1024m`, `--pids-limit`, `--user=1000:1000`)**, tự động dọn dẹp (`@Scheduled`) sau **20 phút idle**.
  - Image non-root [`docker/devops-sandbox/Dockerfile`](../docker/devops-sandbox/Dockerfile) tích hợp sẵn **`hadolint`**, **`actionlint`**, **`nektos/act`**, `nginx`, `git`, `docker-cli` (kèm fallback mô phỏng `act -n` / `act --list` / linter trên máy chưa cài Sysbox).
  - **Chấm bài DevOps tự động (`POST /api/v1/sandboxes/{id}/verify`):** Chạy tập Verification Script qua `docker exec` (nếu Sysbox sẵn sàng) hoặc rule evaluator và ánh xạ kết quả Pass/Fail trực tiếp lên **Auto-Grader Checklist** giống bài IDE.

---

### Module D: Ôn tập Chủ động & Tiến độ (`progress-service` — Port `8083`)

- **`FR-11` *(P0)*:** Active Recall Quiz cuối bài (`POST /api/v1/users/me/progress/lessons/{slug}/quiz`), lưu bền vững tiến độ `progress.user_lesson_progress` (giữ `best_score`, không tụt `COMPLETED` khi lab retry thất bại) & CRUD Ghi chú Markdown (`GET/POST/PUT/DELETE /api/v1/users/me/notes`) trong `progress.study_notes`, tách biệt theo `X-User-Id` / JWT `sub` chống IDOR.
- **`FR-12` *(P0)*:** Thẻ ghi nhớ Spaced Repetition **SM-2 Flashcards** lưu bền vững tại `progress.flashcards` (`easiness_factor >= 1.3`, `repetitions`, `interval_days`, `next_review_date`, `last_reviewed_at`) qua `GET /api/v1/users/me/review-queue?dueOnly=...`, `POST /api/v1/users/me/review-queue` và `POST /api/v1/users/me/review-queue/{cardId}/review` (`again`/`hard`/`good`/`easy`).
- **`FR-13` *(P1)*:** Dashboard tiến độ & **Skill Radar 7 chuyên đề** tính động từ DB thật qua `GET /api/v1/users/me/progress/skill-radar` (trả `completedLessons`, `totalLessons`, `passedExercisesCount`, `dueFlashcardsCount`, `totalFlashcardsCount`, `tracks[]`).

---

### Module E: AI Phỏng vấn Kỹ thuật (`interview-service` — Port `8085`)

- **`FR-14` *(P0)*:** Cấu hình phiên Phỏng vấn AI tự do theo `knowledge-base/` (chọn chủ đề, cấp độ `Fresher`–`Senior`, ngôn ngữ code `Java`/`TS`/`JS`, ngôn ngữ giao tiếp `Việt`/`Anh`, chế độ `THEORY_QA` / `LIVE_CODING` / `SYSTEM_DESIGN` / `BEHAVIORAL_AGILE` / `MIXED_FULL_LOOP`).
- **`FR-15` *(P0)*:** Pipeline RAG có **Citation** từ `knowledge-base/` (`Markdown → Chunk H2/H3 → Embedding → Supabase pgvector`).
- **`FR-16` *(P0)*:** Hội thoại đa lượt **SSE Streaming**, **Follow-up Probing** (hỏi xoáy sâu) và **Adaptive Difficulty** (độ khó động), kèm nút `💡 Hint`, `🔍 Nhờ AI Review Code`, `⏭️ Câu tiếp`, `🛑 Kết thúc & Chấm điểm`.
- **`FR-17` *(P0)*:** AI Live Coding Interviewer tích hợp Web IDE & Judge0 qua Server-side `@Tool` (`read_workspace_files`, `execute_code_with_judge0`, `retrieve_kb_context`, giới hạn `maxToolSteps = 5`), đánh giá kết quả biên dịch/test thật (Public + Hidden Tests), gợi ý debug hoặc chất vấn Big-O.
- **`FR-18` *(P0)*:** **Structured Rubric Scorecard** (JSON Schema → Java `record` + validation): điểm tổng `0–100`, xếp loại (`Strong Hire` / `Hire` / `Lean Hire` / `Needs Improvement`), điểm 5 tiêu chí Rubric, phân tích từng câu, danh sách **Knowledge Gaps** trỏ thẳng về bài đọc KB và nút **1-Click tạo Flashcards SM-2**.
- **`FR-18B` — Đánh giá Level Thực tế & Mức độ Phù hợp Công ty (`Personal Level & Company Fit Assessment`) *(P1)*:**
  - **Định vị & Mục tiêu:** Đây là công cụ **luyện tập và tự đánh giá năng lực dành riêng cho cá nhân người học** dựa trên kết quả phỏng vấn thực tế — **không** phải công cụ sàng lọc hay bảng xếp hạng công khai cho doanh nghiệp tìm ứng viên.
  - **Hai tầng dữ liệu đầu vào (`1c` — Tức thời + Tích lũy):**
    1. *Đánh giá tức thời theo phiên:* Tính ngay khi kết thúc phiên phỏng vấn (`POST /api/v1/interviews/sessions/{id}/finish`) từ transcript hội thoại, điểm 5 trục Rubric, kết quả chạy Public/Hidden Test trên Judge0 và độ khó thực tế của các câu follow-up.
    2. *Hồ sơ năng lực tích lũy cá nhân (`user_career_readiness`):* Tổng hợp có trọng số thời gian (ưu tiên các phiên phỏng vấn gần nhất) kết hợp điểm thực hành Web IDE & Skill Radar 7 chuyên đề tại `progress-service` để duy trì bức tranh năng lực ổn định theo thời gian.
  - **Ước lượng Level Thực tế (`2b` — `Estimated Level` + `Confidence` + `Level Gaps`):**
    - Dù ứng viên chọn đầu vào là level nào (VD: `Middle`), hệ thống luôn ước lượng lại **`estimated_level`** trên thang 4 bậc (`Fresher` | `Junior` | `Middle` | `Senior`), kèm **`level_confidence` (`0–100%`)** và trạng thái so với mục tiêu (*Vượt mức*, *Đạt chuẩn*, *Cận chuẩn*, *Cần bổ sung*).
    - Chỉ rõ **`level_gaps`** trên từng trục kỹ năng (VD: *"Coding đạt chuẩn Middle (82%), nhưng System Design & Concurrency mới ở mức Junior (58%)"*) và các điểm cần hoàn thiện để lên được level mục tiêu.
  - **So khớp Công ty Hai tầng (`3c` — Nhóm Mô hình + Công ty Đã Duyệt):**
    1. *Tầng 1 — Nhóm mô hình công ty (Archetype Fit):* Luôn tính độ khớp với 4 nhóm tiêu chuẩn kỹ thuật: **Fintech / High-Concurrency Product**, **Enterprise / Microservices**, **Startup / Fullstack Agile**, **Outsourcing / Fast Delivery** (hoạt động ngay cả khi chưa có doanh nghiệp ngoài đăng ký).
    2. *Tầng 2 — Hồ sơ Tiêu chí Công ty Công khai (`company_hiring_profiles`):* Khớp với các doanh nghiệp thật có hồ sơ tiêu chí thỏa đồng thời **`approval_status = 'APPROVED'`** và **`is_public = true`**, gợi ý Top vị trí/công ty phù hợp nhất kèm điểm `% Fit` và liên kết làm thử đề `PUBLIC_CHALLENGE` (nếu có).
  - **Cơ chế Chấm điểm Hybrid (`4a` — Công thức Định lượng + AI Giải thích):**
    - *Tầng Định lượng Backend (Deterministic):* Tính điểm `% Fit` (`0–100`) và phân tầng (`Strong Fit` >= 80% | `Potential Fit` 65–79% | `Need Preparation` < 65%) hoàn toàn trên Java Backend bằng tổng trọng số giữa 5 trục Rubric, tỷ lệ pass Judge0, độ khớp Tech Stack (Java/TS/SQL/DevOps) và ngưỡng điểm yêu cầu của từng Level; **không** giao cho LLM tự bịa con số `% Fit`.
    - *Tầng Giải thích AI (Evidence-based Explanation):* LLM nhận kết quả điểm định lượng + các dẫn chứng trong phiên phỏng vấn để sinh phần giải thích cụ thể: *Vì sao đạt Level này*, *Điểm khớp nổi bật với mô hình/công ty*, *Rủi ro phỏng vấn thật*, và *Bước ôn tập tiếp theo*.
  - **Quy tắc Quyền riêng tư & Cô lập Bộ đề Riêng tư (Bắt buộc):**
    1. **Riêng tư tuyệt đối (`OWNER_ONLY`):** Kết quả `estimated_level`, `level_confidence`, `archetype_fits` và `company_fits` **chỉ thuộc về chủ sở hữu tài khoản** (`X-User-Id == user_id`), **tuyệt đối không** public lên hồ sơ công khai và **không** có API nào để Nhà tuyển dụng (`ROLE_RECRUITER`) tìm kiếm hoặc xem đánh giá cá nhân của ứng viên trong Talent Pool.
    2. **Cấm gợi ý & cách ly `PRIVATE_INVITE`:** Mọi bộ đề riêng tư (`visibility = 'PRIVATE_INVITE'`) và khóa ôn nội bộ (`COMPANY_PRIVATE`) **bị loại trừ hoàn toàn** khỏi dữ liệu đầu vào để gợi ý công ty cho ứng viên khác. Đặc biệt, khi ứng viên đang thực hiện hoặc xem kết quả của một phiên **`PRIVATE_INVITE`**, tính năng *"Gợi ý công ty phù hợp"* sẽ bị tắt/ẩn hoàn toàn cho phiên đó (tránh gợi ý sang công ty đối thủ hoặc lộ cấu trúc đề nội bộ).
  - **Quản trị Tiêu chí & 3 Điểm Hiển thị UI (`6a` + `6b`):**
    - *Quản trị:* `ROLE_RECRUITER` (đã xác minh doanh nghiệp) tạo và gửi duyệt hồ sơ tiêu chí công ty (`DRAFT → PENDING_REVIEW`) trong `frontend/src/recruiter/`; `ROLE_ADMIN` kiểm duyệt (`APPROVED` / `REJECTED`) trên `frontend/src/admin/` và ghi `auth.admin_audit_logs`.
    - *Hiển thị UI cho Người học:* (1) Khối **Đánh giá Level & Phù hợp Công ty** ngay trên Scorecard cuối phiên (`InterviewPanel`); (2) Bảng **Career Readiness** tích lũy tại trang Tiến độ (`ProgressPage`); (3) Nút gợi ý chuyển thẳng tới **Khóa ôn / Bài học KB / Đề `PUBLIC_CHALLENGE`** bù đắp đúng lỗ hổng kỹ năng.
  - **Acceptance Criteria:**
    ```gherkin
    Scenario: Kết thúc phiên phỏng vấn AI tự do và nhận đánh giá Level thực tế + Gợi ý Công ty riêng tư
      Given Ứng viên chọn cấp độ mục tiêu "Middle" và hoàn thành phiên phỏng vấn AI kết hợp Live Coding Judge0
      When Hệ thống gọi POST /api/v1/interviews/sessions/{id}/finish
      Then Backend tính deterministic estimated_level (VD: "Junior", confidence 81%) cùng bảng % Fit theo 4 mô hình công ty và Top company_hiring_profiles đã APPROVED
      And Kết quả chỉ trả về cho chính user sở hữu (OWNER_ONLY), không xuất hiện trên bất kỳ API nào của ROLE_RECRUITER
      And Hiển thị đồng thời trên Scorecard, trang Tiến độ (tích lũy) kèm liên kết Khóa ôn bù đắp lỗ hổng

    Scenario: Phiên làm đề PRIVATE_INVITE bị tắt gợi ý công ty và đề PRIVATE_INVITE không lọt vào tập gợi ý chung
      Given Công ty A có bộ đề PRIVATE_INVITE và một hồ sơ tiêu chí nội bộ
      When Ứng viên làm bài trong phiên PRIVATE_INVITE của Công ty A
      Then Hệ thống không gợi ý danh sách các công ty khác ở Scorecard và cũng không đưa dữ liệu đề PRIVATE_INVITE vào thuật toán gợi ý công ty của các ứng viên khác
    ```
- **`FR-19` *(P2 — Đã hoàn thiện)*:** **Lịch sử phiên phỏng vấn & 2 chế độ Giao tiếp (Đánh máy / Giọng nói):**
  - **Quy trình phỏng vấn tự nhiên 6 giai đoạn:** `GREETING_INTRO` (Chào hỏi & Giới thiệu bản thân) → `CAREER_GOALS` (Mục tiêu & Động lực) → `CORE_TECHNICAL` (Chuyên môn gắn RAG Citation) → `LIVE_CODING_DESIGN` (Thực hành Web IDE / Thiết kế hệ thống) → `CANDIDATE_QA` (Ứng viên đặt câu hỏi ngược lại) → `WRAP_UP_SCORECARD` (Tổng kết & Bảng điểm).
  - **Chế độ Phỏng vấn đánh máy (`TYPING`):** Khung hội thoại SSE Streaming, gợi ý, chuyển bước chủ động và tích hợp trực tiếp `@Tool` Judge0.
  - **Chế độ Phỏng vấn bằng giọng nói (`VOICE` — Gemini Live Direct Native Audio):**
    - **Đàm thoại 2 chiều trực tiếp qua WebSocket:** Frontend (`useGeminiLiveInterview.ts`) stream micro PCM16 16kHz và phát trực tiếp âm thanh PCM16 24kHz nối tiếp không ngắt quãng qua `/ws/interviews/live` (proxy bởi `InterviewLiveWebSocketConfig` trong `interview-service`, định tuyến `interview-service-ws-route` trên `gateway-service` tới Google `BidiGenerateContent` `gemini-2.5-flash-native-audio-latest`).
    - **Giọng Nam/Nữ tự nhiên & Điều khiển tương tác:** Phân biệt rõ giọng Nữ (**`Aoede`** — *Chị Minh Châu*) và giọng Nam (**`Charon`** — *Anh Hoàng Nam*), phát âm tiếng Việt bản địa chuẩn dấu và từ tiếng Anh chuyên ngành IT mượt mà. Hỗ trợ giữ phím **`Space`** (Push-to-Talk), chế độ **`Hands-free`**, ngắt lời AI (*barge-in*), phụ đề trực tiếp (*live captions*), nút chọn ngôn ngữ dạng `segmented-row` (`Tiếng Việt` / `English`), và lưu transcript về DB qua `recordLiveTranscriptTurn(...)`.
    - **Toàn bộ tác vụ AI (không cần container voice hay Ollama local):** Chat hội thoại 6 bước, chấm Rubric/tự luận JSON mode (`temperature = 0.15`), review code IDE, giải thích `FR-18B` và embeddings ngữ nghĩa (`text-embedding-004`) đều chạy bằng **Google Gemini 2.5 Flash (`GEMINI_API_KEY`)**, kèm `GET /api/v1/interviews/voice/status` hiển thị trạng thái kết nối trực tiếp trên giao diện.

---

### Module F: Ngân hàng Đề Phỏng vấn Doanh nghiệp & AI Screening (`interview-service`) *(Mới bổ sung)*

Module này giải quyết thực tế thị trường (doanh nghiệp không muốn lộ đề phỏng vấn thật công khai, nhưng rất cần AI tự động sàng lọc ứng viên vòng 1 và quảng bá thương hiệu tuyển dụng) bằng **Mô hình Vận hành 3 Kênh**.

#### 3.F.1. Mô hình Vận hành 3 Kênh của Ngân hàng Đề thi (Operational Model)

| Thuộc tính Vận hành | Kênh 1: `PRIVATE_INVITE` *(Sàng lọc B2B Riêng tư)* | Kênh 2: `PUBLIC_CHALLENGE` *(Thử thách Tuyển dụng Công khai)* | Kênh 3: `COMMUNITY_PACK` *(Ngân hàng Đề Cộng đồng & Đề Mẫu)* |
| :--- | :--- | :--- | :--- |
| **Người tạo & Sở hữu** | Doanh nghiệp đã xác minh (`ROLE_RECRUITER`). | Doanh nghiệp đã xác minh (`ROLE_RECRUITER`). | Ứng viên (`ROLE_LEARNER`) đóng góp ẩn danh hoặc `ROLE_ADMIN` biên soạn. |
| **Quy trình Duyệt** | Xuất bản nội bộ ngay trong công ty (không hiển thị công khai). | Xuất bản công khai sau khi tài khoản công ty đã được `ROLE_ADMIN` xác minh. | Bắt buộc qua luồng kiểm duyệt `DRAFT → PENDING_REVIEW → PUBLISHED` do `ROLE_ADMIN` duyệt (chống rác, sai kiến thức, vi phạm NDA). |
| **Cách Ứng viên Truy cập** | **Bắt buộc có Link mời / Mã mời 1 lần (`invite_token`)** có hạn sử dụng do HR gửi. Ẩn hoàn toàn khỏi trang tìm kiếm. | Công khai trên trang **Ngân hàng Đề thi** (kèm tên công ty, vị trí JD, mức độ, điểm chuẩn). | Công khai hoàn toàn cho mọi người học luyện tập tự do theo chuyên đề/vị trí/nhóm ngành (*Fintech, E-commerce...*). |
| **Chế độ Thi & Chống lộ đề** | **Strict Mode:** Giới hạn 1 lượt làm, đồng hồ đếm ngược, **không** hiển thị đáp án mẫu & Hidden Tests sau khi nộp, ghi nhận chỉ số trung thực (`tab_switch_count`, `large_paste_events`). | **Challenge Mode:** Giới hạn cooldown giữa các lần thi lại (VD: 24h), ẩn Hidden Tests & đáp án chi tiết của công ty, chỉ trả điểm & nhận xét cải thiện. | **Practice Mode:** Làm lại không giới hạn, hiển thị đầy đủ đáp án tham chiếu, trích dẫn `knowledge-base/` và nút thêm câu yếu vào Flashcards SM-2. |
| **Quyền Xem Kết quả & Chuyển đổi Tuyển dụng** | Kết quả (Scorecard + Transcript + Code + Judge0 + Integrity Log) **tự động gửi về Recruiter Dashboard** để HR đánh dấu `SHORTLISTED` / `NEXT_ROUND` / `REJECTED`. | **Cơ chế Đồng ý Chủ động (Opt-in):** Chỉ khi ứng viên đạt `score ≥ passing_score` và tự bấm **"Nộp kết quả ứng tuyển cho Công ty"** thì Recruiter mới được xem bài làm & hồ sơ ứng viên. | Chỉ riêng ứng viên xem kết quả để tự ôn tập và theo dõi tiến độ trên Skill Radar. |

#### 3.F.2. Quy trình Vận hành Chi tiết từ Tạo Đề đến Sàng lọc Ứng viên

```mermaid
flowchart LR
    subgraph Step1["Bước 1: Chuẩn bị & Xác minh"]
        R1["Recruiter đăng ký tài khoản\n& gửi hồ sơ Doanh nghiệp"] --> A1["Admin xác minh\n(PENDING -> VERIFIED)"]
    end

    subgraph Step2["Bước 2: Soạn Bộ Đề (Question Bank Builder)"]
        A1 --> B1["Tạo Bộ Đề:\n- Câu hỏi Lý thuyết + Key Points ẩn\n- Bài Live Coding + Starter + Public/Hidden Tests\n- Bảng Rubric trọng số + Điểm chuẩn"]
        B1 --> V1{"Chọn Kênh\nVận hành?"}
        V1 -->|"PRIVATE_INVITE"| P1["Sinh Invite Links có hạn\ngửi riêng cho từng ứng viên"]
        V1 -->|"PUBLIC_CHALLENGE"| P2["Đăng công khai kèm JD\ntrên Trang Ngân hàng Đề"]
    end

    subgraph Step3["Bước 3: AI Phỏng vấn & Chấm theo Rubric riêng"]
        P1 --> S1["Ứng viên vào phòng thi\n(Strict Mode + Integrity Monitor)"]
        P2 --> S2["Ứng viên luyện/thi thử\n(Challenge Mode + Cooldown)"]
        S1 --> E1["AI Interviewer hỏi theo kịch bản đề\n+ Judge0 chấm Public & Hidden Tests\n+ Chấm điểm theo Custom Rubric"]
        S2 --> E1
    end

    subgraph Step4["Bước 4: Phản hồi & Tuyển dụng"]
        E1 -->|"PRIVATE_INVITE"| D1["Tự động đẩy Scorecard, Code,\nTranscript & Integrity Log về HR Dashboard"]
        E1 -->|"PUBLIC_CHALLENGE"| D2{"Điểm >= Passing Score\n& Ứng viên bấm Apply?"}
        D2 -->|"Có (Opt-in)"| D1
        D2 -->|"Chưa đạt / Chỉ luyện"| D3["Gợi ý Knowledge Gaps\nđể ôn lại trong KB"]
        D1 --> HR["HR / Tech Lead lọc Top ứng viên\n(SHORTLISTED -> Phỏng vấn vòng sau)"]
    end
```

#### 3.F.3. Các Yêu cầu Chức năng Cụ thể của Module Ngân hàng Đề thi

##### `FR-20` — Quản lý Hồ sơ Doanh nghiệp & Soạn thảo Bộ Đề Phỏng vấn *(P1)*
- **User Story:** *Là một Nhà tuyển dụng / Tech Lead (`ROLE_RECRUITER`), tôi muốn tạo bộ đề phỏng vấn gồm cả câu hỏi lý thuyết và bài Live Coding kèm bộ test ẩn Judge0 và thang điểm Rubric riêng để AI phỏng vấn sàng lọc đúng chuẩn của công ty tôi.*
- **Chi tiết yêu cầu:**
  - Mỗi Bộ đề (`question_banks`) gồm: Tiêu đề, vị trí tuyển dụng, cấp độ (`Fresher`–`Senior`), tổng thời lượng tối đa, `visibility` (`PRIVATE_INVITE` | `PUBLIC_CHALLENGE` | `COMMUNITY_PACK`), điểm đạt chuẩn (`passing_score`), và cấu hình trọng số Rubric (`coding_weight`, `theory_weight`, `problem_solving_weight`, `communication_weight` tổng = 100%).
  - Mỗi câu hỏi trong Bộ đề (`bank_questions`) hỗ trợ 3 loại:
    1. `THEORY` / `SYSTEM_DESIGN`: Nội dung câu hỏi, danh sách ý chính bắt buộc (`expected_key_points` — ẩn với ứng viên), câu hỏi gợi mở follow-up (`follow_up_prompts`), và thang điểm tối đa.
    2. `LIVE_CODING`: Đề bài, ngôn ngữ hỗ trợ (`Java` / `TypeScript` / `JavaScript` / `SQL`), starter code, **Public Test Cases** (ứng viên thấy khi chạy thử) và **Hidden Test Cases** (ẩn hoàn toàn, chỉ chạy khi AI/hệ thống chấm điểm trên Judge0).
  - Hỗ trợ trạng thái vòng đời bộ đề: `DRAFT` → `PUBLISHED` → `ARCHIVED` (hoặc `PENDING_REVIEW` với đề cộng đồng).

##### `FR-21` — Quản lý Lời mời Sàng lọc Riêng tư (`PRIVATE_INVITE`) & Giám sát Trung thực *(P1)*
- **Chi tiết yêu cầu:**
  - Recruiter tạo một hoặc nhiều mã mời (`POST /api/v1/recruiter/banks/{bankId}/invitations`) gắn với email ứng viên, thời hạn hiệu lực (`expires_at`, VD 7 ngày) và số lượt làm tối đa (`max_attempts = 1`).
  - Khi ứng viên mở link `/interview/invite/{token}`:
    - Hệ thống xác thực token chưa hết hạn, chưa sử dụng và khớp tài khoản đăng nhập.
    - Ghi nhận các tín hiệu trung thực phi xâm phạm (**Integrity Signals**, không yêu cầu cài phần mềm gián điệp): số lần rời khỏi tab trình duyệt (`tab_switch_count`), số lần dán khối mã lớn bất thường (`large_paste_events`), và tổng thời gian trả lời từng câu.
    - **Nguyên tắc xử lý:** Các chỉ số này chỉ gắn cờ tham khảo (*Low / Medium / High Attention*) trên báo cáo gửi HR, **không** tự động hủy bài thi để tránh gây oan cho ứng viên.

##### `FR-22` — Cơ chế Chấm điểm AI Ưu tiên Custom Rubric & Bảo mật Đáp án *(P1)*
- **Chi tiết yêu cầu:**
  - Khi phỏng vấn dựa trên một Bộ đề (`bank_id != null`), `interview-service` chuyển sang chế độ **Structured Bank Interviewer**:
    - Hỏi tuần tự theo bộ câu hỏi đã định nghĩa trong bộ đề (vẫn giữ khả năng **Follow-up Probing** dựa trên `follow_up_prompts` và câu trả lời thực tế của ứng viên).
    - **Thứ tự ưu tiên chấm điểm:**
      1. *Ưu tiên 1:* Đối chiếu chặt với `expected_key_points` (ẩn), kết quả chạy **Public + Hidden Test Cases** từ Judge0, và tính điểm tổng theo **trọng số Rubric riêng của Bộ đề**.
      2. *Ưu tiên 2:* Tra cứu bổ trợ RAG `knowledge-base/` (`pgvector`) để đánh giá tính chuẩn xác kỹ thuật tổng quát.
  - **Chống lộ đề tuyệt đối:** Mọi DTO trả về cho `ROLE_LEARNER` bị lọc sạch các trường `expected_key_points`, `reference_answer`, `hidden_test_cases` ở tầng Backend; ở chế độ `PRIVATE_INVITE`, ứng viên sau khi nộp chỉ nhận thông báo xác nhận hoàn thành (hoặc điểm tổng nếu công ty cho phép).
- **Acceptance Criteria:**
  ```gherkin
  Scenario: Ứng viên hoàn thành vòng sàng lọc PRIVATE_INVITE và AI chấm theo Rubric công ty
    Given Recruiter của Công ty X đã tạo bộ đề PRIVATE_INVITE (50% Coding Judge0, 50% Lý thuyết) và gửi invite_token cho ứng viên
    When Ứng viên mở link mời, hoàn thành phần hỏi đáp và bài Live Coding rồi nộp bài
    Then INTERVIEW-SERVICE chạy toàn bộ Hidden Test Cases trên Judge0 mà không lộ nội dung test cho ứng viên
    And Chấm điểm theo đúng trọng số Rubric của Công ty X và gửi báo cáo kèm Integrity Log về Recruiter Dashboard
    And Đánh dấu invite_token là COMPLETED để không thể vào lại xem câu hỏi

  Scenario: Ứng viên vượt qua PUBLIC_CHALLENGE và chủ động ứng tuyển (Opt-in)
    Given Bộ đề PUBLIC_CHALLENGE yêu cầu passing_score >= 80/100
    When Ứng viên đạt 86/100 sau phiên phỏng vấn AI và nhấn "Nộp kết quả ứng tuyển cho Công ty"
    Then Hệ thống tạo bản ghi candidate_applications ở trạng thái APPLIED gắn với phiên phỏng vấn đó
    And Recruiter nhìn thấy Scorecard, Code Snapshot và hồ sơ của ứng viên trên Recruiter Dashboard
  ```

##### `FR-23` — Bảng điều khiển Tuyển dụng (Recruiter Candidate Dashboard) & Quy trình Kiểm duyệt Đề Cộng đồng *(P1)*
- **Recruiter Dashboard:** Cho phép `ROLE_RECRUITER` lọc ứng viên theo từng Bộ đề, sắp xếp theo điểm tổng / điểm Coding Judge0 / trạng thái (`APPLIED`, `SHORTLISTED`, `NEXT_ROUND`, `REJECTED`), xem lại toàn bộ hội thoại Transcript, mã nguồn cuối cùng, thời gian/bộ nhớ Judge0, Integrity Signals và ghi chú đánh giá nội bộ của HR/Tech Lead.
- **Moderation Queue (`ROLE_ADMIN`):** Giao diện duyệt yêu cầu xác minh công ty (`companies.verification_status`), **duyệt Hồ sơ Tiêu chí Tuyển dụng (`company_hiring_profiles`: `PENDING_REVIEW → APPROVED | REJECTED`) cho chức năng gợi ý `FR-18B`**, và duyệt đề đóng góp từ cộng đồng (`COMMUNITY_PACK`) trước khi xuất bản công khai, kèm nút gắn cờ/ẩn đề vi phạm.

---

### Module G: Video Media (`media-service`) & Hạ tầng Cloud

- **`FR-24` *(P1)*:** Đầu chờ Video (`COMING_SOON`) & gắn URL phát từ Supabase Storage (`course-videos`) / YouTube Embed (`ROLE_ADMIN`).
- **`FR-25` *(P0)*:** Netflix Eureka (`8761`), Config Server (`8888`, `@RefreshScope`), Spring Cloud Gateway (`8080`, `lb://`, CORS, strip `X-User-*`/`X-Company-*`, kiểm tra RBAC `403` cho `/api/v1/admin/**` & `/api/v1/recruiter/**`, **`GatewayRateLimiterGlobalFilter` 4 tầng `AUTH`/`JUDGE0`/`LLM`/`GENERAL` theo `X-User-Id`/IP bằng Redis Lua + fallback in-memory trả `429` RFC 7807**, **`CorrelationIdGlobalFilter` `X-Request-Id` + Micrometer Prometheus `/actuator/prometheus`**), [`docker-compose.prod.yml`](../docker-compose.prod.yml) kèm Prometheus/Grafana (`--profile observability`), và CI/CD GitHub Actions (`.github/workflows/{ci,cd}.yml` có validate đa compose, health smoke check và PaaS deploy hook).

---

### Module H: Cổng Quản trị (`frontend/src/admin/`) & Cổng Nhà tuyển dụng (`frontend/src/recruiter/` — Port `5173`)

- **Kiến trúc 1 SPA Hợp nhất Phân tuyến Theo Vai trò (`frontend/` `:5173`):**
  - Toàn bộ người dùng (`ROLE_LEARNER`, `ROLE_RECRUITER`, `ROLE_ADMIN`) đăng nhập tại **cùng một cổng `5173` (`AuthPage.tsx`)** sử dụng chung Access Token `RS256` trong bộ nhớ JS và `HttpOnly` Refresh Cookie (`fs_refresh_token`), giao tiếp chung qua **API Gateway (`:8080`)**.
  - `App.tsx` dùng `React.lazy` tải riêng **Admin Console (`AdminConsoleApp`)** cho `ROLE_ADMIN` và **Recruiter Portal (`RecruiterPortalApp`)** cho `ROLE_RECRUITER`, bỏ qua Onboarding người học, cô lập CSS trong selector `.ops-scope` (`opsConsole.css`) và cung cấp nút chuyển xem thử giao diện Người học (*Xem giao diện Người học* ↔ *Quay lại Cổng Quản trị / Tuyển dụng*).
  - **Trạng thái Triển khai Hiện tại:** Cổng Quản trị `frontend/src/admin/` (`FR-26`..`FR-28` & `FR-18B` Admin Approval) đã **hoàn thành 100% Backend APIs (`/api/v1/admin/**`) + DB `auth.admin_audit_logs` + Dual-Source CMS + nối thật `adminApiClient.ts`** (có fallback demo khi offline). Cổng Tuyển dụng `frontend/src/recruiter/` (`FR-20`..`FR-23`) đang chạy trên **Interactive Demo State** trước khi nối API thật ở Phase 3.

#### `FR-26` — Quản lý Tài khoản, Phân quyền RBAC, Doanh nghiệp & Nhật ký Kiểm toán (`auth-service`) *(P0)*
- **Quản lý Tài khoản (`GET /api/v1/admin/users`):** Tra cứu có phân trang, tìm theo email/họ tên, lọc theo vai trò (`ROLE_LEARNER`, `ROLE_RECRUITER`, `ROLE_ADMIN`) và trạng thái (`ACTIVE`, `LOCKED`, `DISABLED`), xem chi tiết hồ sơ mở rộng, nhà cung cấp OAuth2 đã liên kết và mục tiêu Onboarding.
- **Phân quyền RBAC an toàn (`PATCH /api/v1/admin/users/{id}/role`):** Thay đổi vai trò tài khoản kèm **quy tắc chống tự khóa hệ thống**: từ chối `400/403` nếu Admin tự hạ quyền chính mình hoặc hạ quyền `ROLE_ADMIN` hoạt động cuối cùng.
- **Khóa / Mở khóa & Vô hiệu hóa (`PATCH /api/v1/admin/users/{id}/status`):** Cho phép Admin mở khóa nhanh tài khoản bị khóa brute-force (`failed_login_attempts = 0, locked_until = NULL`) hoặc tạm ngưng/vô hiệu hóa (`DISABLED`) với trường `reason` bắt buộc (chặn khóa Admin cuối cùng).
- **Ép đăng xuất toàn bộ phiên (`POST /api/v1/admin/users/{id}/force-logout`):** Thu hồi ngay lập tức toàn bộ `refresh_tokens` đang hoạt động của user mục tiêu.
- **Kiểm duyệt B2B Tập trung 3 Tab (`CompaniesPage.tsx`):** Gom toàn bộ luồng duyệt doanh nghiệp vào 1 màn hình: **(1) Xác minh Doanh nghiệp** (`GET/PATCH /api/v1/admin/companies/{id}/verification`), **(2) Tiêu chí Tuyển dụng `FR-18B`** (`GET/PATCH /api/v1/admin/hiring-profiles/{id}/review`), và **(3) Khóa học Doanh nghiệp** (`GET /api/v1/admin/courses`, `PATCH /api/v1/admin/courses/{id}/review` — chỉ duyệt khóa **`COMPANY_PUBLIC`** kèm ngăn **Xem trước nội dung** bài đọc Markdown + bài tập IDE + Quiz và nút **Thu hồi / Tạm ẩn**; khóa **`COMPANY_PRIVATE`** do doanh nghiệp tự chốt và phát hành bằng mã mời riêng).
- **Nhật ký Kiểm toán (`auth.admin_audit_logs` & `GET /api/v1/admin/audit-logs`):** Bảng chỉ ghi thêm (append-only) lưu `actor_admin_id`, `action`, `target_type`, `target_id`, `before_snapshot`, `after_snapshot`, `reason`, `ip_address`, `created_at` cho mọi thao tác quản trị nhạy cảm; giao diện `AuditLogsPage` hiển thị Before/After JSON Snapshot qua `IdeCodeViewer` chuẩn Dark IDE.

#### `FR-27` — Quản lý Khóa ôn tập, Giáo trình & Cơ chế Nguồn Kép Hybrid (`content-service`) *(P0)*
- **CRUD Khóa ôn Hệ thống (`GET/POST/PUT /api/v1/admin/courses` & `PATCH .../publish-status`):** Admin chỉ tạo, chỉnh sửa giáo trình, gắn bài đọc và xuất bản/lưu trữ đối với **Khóa ôn hệ thống (`visibility = CORE`, `category = ROLE | LANGUAGE`)**.
- **Kiểm duyệt Khóa ôn Doanh nghiệp (`PATCH /api/v1/admin/courses/{id}/review`):** Theo **Phương án A**, khóa **`COMPANY_PUBLIC`** được duyệt 1 lần ở cấp độ Khóa học tại tab 3 **Kiểm duyệt Doanh nghiệp** (kèm ngăn **Xem trước nội dung** bài đọc, bài tập IDE và Quiz; hỗ trợ hậu kiểm **Thu hồi / Tạm ẩn**); không tách duyệt lắt nhắt từng bài đọc rời. Khóa **`COMPANY_PRIVATE`** (`PRIVATE_INVITE`) do doanh nghiệp tự chốt và phát hành bằng mã mời. Backend chặn (`400 Bad Request`) mọi thao tác Admin cố tạo/sửa/gắn bài đọc hoặc ép xuất bản trực tiếp khóa doanh nghiệp.
- **Lưu trữ DB làm nguồn chân lý & bỏ UI đồng bộ KB trên Admin Console:** Mọi bản ghi `content.lessons` đã lưu trong DB luôn được nạp ưu tiên khi khởi động (`overlayPersistedLessonsFromDatabase()`). Ở chế độ Demo offline, `cmsLocalStore.ts` lưu bền vững qua `localStorage` để giữ nguyên sau khi đăng xuất/đăng nhập lại và phản ánh thẳng sang giao diện Người học. Endpoint `POST /api/v1/knowledge-sync` vẫn giữ cho nhu cầu vận hành kỹ thuật phía Backend nhưng đã lược bỏ khỏi giao diện Cổng Quản trị.
- **Quy tắc hiển thị Learner:** API công khai (`GET /api/v1/courses`) chỉ trả về các khóa có `publish_status = 'PUBLISHED'` và `visibility != 'COMPANY_PRIVATE'`; Cổng Admin xem được toàn bộ bản nháp (`DRAFT`), đang xuất bản (`PUBLISHED`) và đã lưu trữ (`ARCHIVED`).
- **Sắp xếp Giáo trình (`PUT /api/v1/admin/courses/{id}/curriculum`):** Gắn/gỡ bài học `content.lessons` vào khóa ôn theo quan hệ Nhiều-Nhiều (`course_lessons`), chỉnh tên chương (`chapter_title`) và kéo thả/đặt thứ tự `sort_order`.
- **Bảo vệ Nguồn Kép Hybrid (`content_source`: `KB_SYNC` | `ADMIN_MANAGED`):**
  - Tài liệu import tự động từ `knowledge-base/` mang nhãn `KB_SYNC`.
  - Khi Admin tạo mới hoặc chỉnh sửa bài học/bài tập trên Web CMS, bản ghi chuyển sang `ADMIN_MANAGED` — lệnh `POST /api/v1/knowledge-sync` sẽ **bỏ qua không ghi đè** các bản ghi `ADMIN_MANAGED` để giữ nguyên chỉnh sửa của Admin.
  - Hỗ trợ nút hoàn tác có xác nhận (`POST /api/v1/admin/lessons/{id}/reset-from-kb`) để nạp lại từ file gốc trong `knowledge-base/` khi cần.

#### `FR-28` — Trình Biên soạn Nội dung Trực quan (Split Markdown, Video, Web IDE Exercises & Quiz) *(P0)*
- **Split Markdown Editor & Live Preview (`GET/POST/PUT /api/v1/admin/lessons`):** Khung soạn thảo 2 cột — bên trái dùng **Monaco Editor** (`language="markdown"`, `mineral-dark`, `fontLigatures: false`), bên phải xem trước thời gian thực dùng `MarkdownRenderer` + **`IdeCodeViewer`** (đánh số dòng 1:1, tô màu Dark+, nút Sao chép, status bar). Cho phép nhập `slug`, chọn chuyên đề và **gắn trực tiếp bài đọc vào các Khóa học hệ thống (`linkedCourseIds`)**.
- **Quản lý Video Bài giảng:** Gắn URL YouTube/HLS hoặc đường dẫn Supabase Storage bucket `course-videos`, chuyển trạng thái `COMING_SOON` / `READY` ngay trong trình biên soạn bài học.
- **Trình biên soạn Bài tập Web IDE (`starterFiles`):** Nhúng trực tiếp **`IdeCodeEditor` (Monaco IntelliSense)** giống hệt IDE của người học để soạn thảo đa file `starterFiles` (thêm/đổi tên/xóa file, `Ctrl+Space`, `Ctrl+S`), chọn chế độ thực thi (`JUDGE0_EXECUTION` + `judge0_language_id` hoặc `DEVOPS_PTY_SANDBOX` + verification script), và Checklist Builder theo từng dòng tiêu chí chấm bài.
- **Chuẩn hiển thị code toàn hệ thống:** Mọi khối code Markdown (`MarkdownRenderer`), Before/After JSON Snapshot (`AuditLogsPage`) và Code Snapshot ứng viên (`RecruiterCandidatesPage`) đều dùng chung **`IdeCodeViewer`**.
- **Quiz Builder (`quiz_json`):** Thêm/sửa/sắp xếp câu hỏi Active Recall, các phương án trả lời, đáp án đúng (`correctIndex`) và lời giải thích (`explanation`).

---

### Module I: Diễn Đàn Thảo Luận & Chia Sẻ Cộng Đồng (`FR-29` — `P3`)

- **Quyết định điều chỉnh phạm vi:** Tạm bỏ qua ý tưởng **Đánh giá Công ty 1–5 sao** khỏi `FR-29` (sẽ chuyển sang chức năng khác phù hợp hơn sau này) và thay thế bằng **Diễn đàn Thảo luận Cộng đồng** theo phong cách mạng xã hội.
- **Phạm vi hiện tại:** Đã triển khai **bản Frontend Demo thuần** trên cổng `5173` (dùng chung cho cả 3 vai trò `ROLE_LEARNER`, `ROLE_RECRUITER`, `ROLE_ADMIN` qua `CommunityForumView.tsx`, đồng bộ cục bộ bằng `localStorage` `fs_community_forum_demo_v1`, chưa gọi API hoặc lưu PostgreSQL).
- **Chức năng chi tiết (`FR-29`):**
  - **Bảng tin mạng xã hội (Social Feed):** Hiển thị bài đăng kèm ảnh đại diện chữ cái, nhãn vai trò (*Người học / Nhà tuyển dụng kèm tên công ty / Quản trị viên*), thời gian tương đối, chủ đề (*Hỏi đáp kỹ thuật*, *Kinh nghiệm phỏng vấn*, *Chia sẻ kiến thức*, *Thiết kế hệ thống*, *Góc nghề nghiệp*), **khối mã nguồn monospace** (`java`, `typescript`, `sql`, `yaml`, `bash`) và `#hashtag` bấm để lọc nhanh.
  - **Trình soạn bài (Composer) & Tương tác:** Cho phép tạo bài đăng có tiêu đề tùy chọn, nội dung, đính kèm đoạn mã nguồn, gắn `#tag`, **đăng ẩn danh** (cho Người học), lọc theo tab chủ đề / *Đã lưu*, tìm kiếm toàn văn, sắp xếp (*Mới nhất / Nhiều lượt thích / Nhiều bình luận*), **Thích**, **Lưu bài** và **bình luận / trả lời lồng nhau 2 cấp**.
  - **Kiểm duyệt & Cột thông tin bên phải:** Tác giả tự xóa bài của mình; `ROLE_ADMIN` có quyền **Ghim / Bỏ ghim** bài viết và **Ẩn kiểm duyệt / Hiển thị lại** bài viết hoặc bình luận vi phạm. Cột phải gồm khối **Bình luận của cá nhân** (tổng hợp số bình luận đã viết, lượt thích nhận được, trích đoạn kèm `@mention` và tên bài viết nguồn; bấm vào sẽ tự mở rộng và cuộn/đánh dấu nổi bật đúng bình luận), **Thẻ đang thịnh hành** và **Nội quy cộng đồng** (cấm sao chép đề `PRIVATE_INVITE` của doanh nghiệp).
- **Đánh giá thực tế:**
  - *Điểm hay:* Tăng tương tác giữa Người học, Nhà tuyển dụng và Quản trị viên xoay quanh kiến thức thực hành; hỗ trợ đính kèm code snippet, hỏi đáp gọn hơn nhiều so với kênh chat rời rạc và giảm hẳn rủi ro pháp lý bôi nhọ so với chấm sao công ty.
  - *Điểm dở / Rủi ro:* Vẫn cần lượng người dùng đủ đông để tránh *cold-start*; cần chống spam/đăng nội dung lạc đề và lọc rò rỉ đề `PRIVATE_INVITE`. Giữ ưu tiên **`P3`** (làm Backend sau khi hoàn thiện `P0`–`P2`).

---

### Module J: Trung Tâm Thông Báo Kiểu Facebook (`FR-30` — Demo UI, Backend `P3`)

- **Phạm vi hiện tại:** Đã triển khai **bản Frontend Demo thuần** (`NotificationBellMenu.tsx` + `notificationsDemo.ts` + `notificationMenu.css`) gắn trên thanh công cụ trên cùng của **cả 3 vai trò trên `:5173`** (*Người học*, *Nhà tuyển dụng*, *Quản trị viên*), lưu trạng thái độc lập theo vai trò/email qua `localStorage` (`fs_notifications_demo_v1_*`).
- **Chức năng chi tiết (`FR-30`):**
  - **Biểu tượng chuông & Badge chưa đọc:** Hiển thị số lượng thông báo chưa đọc dạng số (`tabular-nums`, tối đa `9+`), tự đóng popover khi bấm ra ngoài hoặc nhấn `Escape`.
  - **Bố cục kiểu Facebook (hỗ trợ cả giao diện Sáng / Tối & `.ops-scope`):**
    1. Tiêu đề **Thông báo** kèm menu tùy chọn `...` (*Đánh dấu tất cả đã đọc*, *Xóa thông báo đã đọc*, *Khôi phục dữ liệu mẫu*).
    2. Bộ lọc dạng viên thuốc **Tất cả** và **Chưa đọc**.
    3. Phân nhóm thời gian **Mới** (chưa đọc hoặc trong 24 giờ gần nhất) và **Trước đó** (các mục cũ đã đọc).
    4. Mỗi dòng thông báo có **avatar tròn kèm icon phân loại** ở góc phải dưới (phản hồi bình luận, lượt thích, nhắc ôn tập thẻ SM-2, kết quả chấm bài, thông báo hệ thống), nội dung nhấn mạnh tên người gửi/đối tượng, dòng xem trước, thời gian tương đối và **chấm xanh chưa đọc**.
    5. Thao tác nhanh trên từng dòng khi di chuột/focus (*Đánh dấu đã đọc / chưa đọc*, *Gỡ thông báo*); nhấp vào dòng sẽ tự đánh dấu đã đọc và điều hướng thẳng tới phân khu tương ứng (`forum`, `progress`, `study`, `courses`, `banks`, `candidates`, `companies`, ...).
- **Hướng triển khai Backend (khi lên `P3`):** Thiết kế bảng `notifications` theo `user_id`, đẩy real-time qua SSE hoặc WebSocket khi có phản hồi bình luận `FR-29`, hoàn tất bài chấm Judge0, nhắc ôn SM-2 hoặc duyệt doanh nghiệp/tiêu chí tuyển dụng.

---

## 4. Thiết Kế Dữ Liệu & Giao Diện Tích Hợp

### 4.1. Mô hình Cơ sở Dữ liệu trên Supabase (6 Schemas — Schema-per-Service)

| Schema | Microservice sở hữu | Các bảng chính | Mục đích |
| :--- | :--- | :--- | :--- |
| `auth` | `auth-service` (`8086`) | `users`, `learner_preferences`, `oauth2_accounts`, `refresh_tokens`, `oauth2_exchange_codes`, `companies`, `admin_audit_logs` | Lưu tài khoản (`ROLE_LEARNER`/`RECRUITER`/`ADMIN`), trạng thái tài khoản (`ACTIVE`/`LOCKED`/`DISABLED`), thông tin hồ sơ mở rộng + **Cloudinary `avatar_url`/`avatar_public_id`**, **hồ sơ Onboarding**, mật khẩu BCrypt/Argon2, liên kết OAuth2, Refresh Token Rotation, xác minh doanh nghiệp và **nhật ký kiểm toán Admin (`admin_audit_logs`)**. |
| `content` | `content-service` (`8081`) | `tracks`, `study_courses`, `course_lessons`, `lessons`, `lesson_exercises`, `sync_logs` | Lộ trình 7 chuyên đề, **Khóa ôn (`ROLE`, `LANGUAGE`, `COMPANY_PUBLIC`, trạng thái `DRAFT/PUBLISHED/ARCHIVED`)** ánh xạ Nhiều-Nhiều với bài học KB, nội dung đọc + video slot, bài tập IDE riêng (`lesson_exercises`), quiz và cờ **`content_source` (`KB_SYNC` \| `ADMIN_MANAGED`)**. |
| `sandbox` | `sandbox-service` (`8082`) | `sandbox_sessions`, `sandbox_files`, `submissions`, `judge0_executions` | Phiên Web IDE theo `user_id`, mã nguồn và kết quả biên dịch/chạy test thật từ Judge0. |
| `progress` | `progress-service` (`8083`) | `lesson_progress`, `study_notes`, `flashcards` | Tiến độ học tập, ghi chú cá nhân và thẻ ôn tập SM-2 theo `user_id`. |
| `media` | `media-service` (`8084`) | `video_assets` | Trạng thái video (`COMING_SOON` / `READY`) và đường dẫn bucket `course-videos` (Cloudinary CDN đảm nhận lưu trữ ảnh avatar người dùng). |
| `interview` | `interview-service` (`8085`) | `kb_chunks` (`vector(1536)`), `question_banks`, `bank_questions`, `interview_invitations`, `candidate_applications`, `interview_sessions`, `interview_messages`, `interview_evaluations`, `company_hiring_profiles`, `user_career_readiness` | RAG embeddings, **Ngân hàng Đề thi 3 kênh**, lời mời `PRIVATE_INVITE`, hồ sơ ứng tuyển `PUBLIC_CHALLENGE`, lịch sử phiên AI, Integrity Log, bảng điểm Rubric JSON, **tiêu chí tuyển dụng công ty (`FR-18B`)** và **hồ sơ năng lực cá nhân (`OWNER_ONLY`)**. |

```mermaid
erDiagram
    COMPANIES {
        uuid id PK
        varchar name
        varchar domain
        varchar logo_url
        varchar verification_status
        uuid owner_user_id
        timestamptz verified_at
    }

    QUESTION_BANKS {
        uuid id PK
        uuid company_id
        uuid author_user_id
        varchar title
        varchar visibility
        varchar target_level
        int time_limit_minutes
        int passing_score
        jsonb rubric_weights
        varchar status
        timestamptz created_at
    }

    BANK_QUESTIONS {
        uuid id PK
        uuid bank_id FK
        int sort_order
        varchar question_type
        text prompt
        jsonb expected_key_points
        jsonb follow_up_prompts
        jsonb starter_files
        jsonb public_test_cases
        jsonb hidden_test_cases
        int max_score
    }

    INTERVIEW_INVITATIONS {
        uuid id PK
        uuid bank_id FK
        varchar candidate_email
        varchar invite_token UK
        varchar status
        timestamptz expires_at
        timestamptz used_at
    }

    INTERVIEW_SESSIONS {
        uuid id PK
        uuid user_id
        uuid bank_id
        uuid invitation_id
        varchar mode
        varchar target_level
        varchar sandbox_id
        jsonb integrity_signals
        varchar status
        int total_tokens_used
        timestamptz started_at
    }

    CANDIDATE_APPLICATIONS {
        uuid id PK
        uuid bank_id FK
        uuid session_id FK
        uuid candidate_user_id
        varchar source_channel
        varchar hr_stage
        text hr_notes
        timestamptz applied_at
    }

    COMPANY_HIRING_PROFILES {
        uuid id PK
        uuid company_id
        varchar company_name
        varchar archetype "FINTECH | ENTERPRISE | STARTUP | OUTSOURCING"
        varchar role_title
        jsonb required_tech_stack
        jsonb axis_weights
        jsonb level_thresholds "Fresher/Junior/Middle/Senior min_score"
        boolean is_public
        varchar approval_status "DRAFT | PENDING_REVIEW | APPROVED | REJECTED"
        uuid approved_by_admin_id
        timestamptz updated_at
    }

    INTERVIEW_EVALUATIONS {
        uuid id PK
        uuid session_id FK
        int overall_score
        varchar target_level
        varchar estimated_level
        int level_confidence
        jsonb level_gaps
        jsonb archetype_fits
        jsonb company_fits
        jsonb scorecard_json
        timestamptz evaluated_at
    }

    USER_CAREER_READINESS {
        uuid user_id PK
        varchar estimated_level
        int level_confidence
        jsonb cumulative_axis_scores
        jsonb top_archetype_fits
        jsonb top_company_fits
        int sessions_counted
        timestamptz updated_at
    }

    COMPANIES ||--o{ QUESTION_BANKS : publishes
    COMPANIES ||--o{ COMPANY_HIRING_PROFILES : defines
    QUESTION_BANKS ||--o{ BANK_QUESTIONS : contains
    QUESTION_BANKS ||--o{ INTERVIEW_INVITATIONS : issues
    QUESTION_BANKS ||--o{ INTERVIEW_SESSIONS : runs
    INTERVIEW_SESSIONS ||--o| CANDIDATE_APPLICATIONS : submits_to_hr
    INTERVIEW_SESSIONS ||--o| INTERVIEW_EVALUATIONS : produces
```

#### Mô hình Quan hệ Nhiều-Nhiều của Khóa ôn (`content` Schema)
```mermaid
erDiagram
    STUDY_COURSES {
        varchar id PK
        varchar slug UK
        varchar category "ROLE | LANGUAGE | COMPANY | TRACK"
        varchar visibility "CORE | COMPANY_PUBLIC | COMPANY_PRIVATE"
        varchar title
        varchar target_role
        varchar primary_language
        varchar target_company
        varchar level
        int estimated_hours
        varchar linked_question_bank_id "Soft ref -> question_banks.id"
        int order_index
    }

    COURSE_LESSONS {
        varchar course_id PK,FK
        varchar lesson_id PK,FK
        varchar chapter_title
        int sort_order
    }

    LESSONS {
        varchar id PK
        varchar track_slug
        varchar slug UK
        varchar title
        int duration_minutes
        varchar lab_environment
        varchar source_path
    }

    LESSON_EXERCISES {
        varchar id PK
        varchar lesson_id FK
        int sort_order
        varchar title
        int judge0_language_id
        jsonb starter_files
        jsonb checklist
    }

    STUDY_COURSES ||--o{ COURSE_LESSONS : groups
    LESSONS ||--o{ COURSE_LESSONS : reused_in
    LESSONS ||--o{ LESSON_EXERCISES : has_ide_pages
```

### 4.2. Hợp đồng Giao diện API Chính (qua Gateway `:8080`)
Tất cả REST API tuân thủ **Richardson Maturity Level 2** và chuẩn lỗi **RFC 7807 (`ProblemDetail`)**:

| Service | Method & Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `auth-service` | `POST /api/v1/auth/register` · `/login` · `/refresh` · `/logout` | Public / Cookie | Đăng ký, đăng nhập JWT `RS256`, Refresh Token Rotation & đăng xuất. |
| `auth-service` | `GET /oauth2/authorization/{google\|github}` · `POST /api/v1/auth/oauth2/exchange` | Public | Luồng OAuth2 + PKCE và đổi `one_time_code` lấy JWT. |
| `auth-service` | `GET /.well-known/jwks.json` · `GET /api/v1/auth/me` · `GET/PUT /api/v1/users/me/preferences` | Public / Auth | Public key JWKS cho Gateway, hồ sơ người dùng & lưu lựa chọn Onboarding (`target_role`, `preferred_languages`, `target_level`). |
| `auth-service` | `GET/PATCH /api/v1/users/me/profile` · `POST/DELETE /api/v1/users/me/avatar` · `POST /password` · `POST /api/v1/auth/password/set` | Auth | Xem/cập nhật hồ sơ, upload/xóa ảnh đại diện qua Cloudinary CDN, đổi mật khẩu cục bộ, hoặc **đặt mật khẩu lần đầu cho tài khoản OAuth2 thuần** (`409` nếu đã có mật khẩu `LOCAL`). |
| `auth-service` | `GET/POST /api/v1/users/me/company` · `PATCH /api/v1/auth/companies/{companyId}/verification` | Auth / `ADMIN` | Tra cứu, đăng ký/nâng cấp hồ sơ doanh nghiệp (`PENDING`, trả JWT mới kèm `companyId`) và Admin xác minh `VERIFIED`/`REJECTED` (`403` RFC 7807 nếu không phải Admin). |
| `auth-service` | `GET /api/v1/admin/users` · `PATCH .../role` · `PATCH .../status` · `POST .../logout-all` · `GET /api/v1/admin/audit-logs` | `ADMIN` | Quản trị tài khoản, phân quyền RBAC (chặn tự hạ quyền / khóa Admin cuối), khóa/mở khóa, ép đăng xuất và tra cứu Audit Log. |
| `content-service` | `GET /api/v1/tracks` · `/courses?category=ROLE\|LANGUAGE&role=&language=&level=&q=` · `/courses/{slug}` · `/lessons/{slug}` · `/lessons/{slug}/exercises` · `POST /api/v1/knowledge-sync` | Public / `ADMIN` | Tra cứu Khóa ôn đã `PUBLISHED` (Vị trí/Ngôn ngữ/Cấp độ & `COMPANY_PUBLIC`), Giáo trình, bài học KB, danh sách **21 bài tập theo bài ôn** và đồng bộ tự động `knowledge-base/`. |
| `content-service` | `GET /api/v1/knowledge/search?q=&mode=hybrid\|fulltext\|semantic` · `GET /api/v1/knowledge-sync/history` · `POST /api/v1/knowledge-sync/upload-docx` · `POST /api/v1/knowledge-sync/github-webhook` | Public / Webhook HMAC | Tìm kiếm lai (`tsvector` + `pgvector` / H2 fallback), lịch sử đồng bộ SHA-256, tải lên `.docx` Apache POI và nhận push webhook từ GitHub (`X-Hub-Signature-256`). |
| `content-service` | `GET/POST/PUT/DELETE /api/v1/admin/courses/**` · `PUT .../curriculum` · `GET/POST/PUT/DELETE /api/v1/admin/lessons/**` · `/exercises/**` | `ADMIN` | CMS Quản lý Khóa học (`DRAFT/PUBLISHED/ARCHIVED`), sắp xếp giáo trình, biên soạn Bài đọc + Video + Starter Files + Quiz (`ADMIN_MANAGED`) và Reset từ KB. |
| `sandbox-service` | `GET /api/v1/sandboxes/runtime-status` · `POST /api/v1/sandboxes` · `PUT /files` · `POST /{id}/judge0/run` · `POST /{id}/terminal` · `GET /{id}/executions` · `POST /{id}/submissions` · `WS /ws/sandboxes/{id}/terminal` | Auth | Web IDE workspace, biên dịch **Judge0 CE** (kèm Server-side Fallback Evaluator), **Stateful Linux Terminal** (đồng bộ tệp IDE + `hadolint` / `nginx -t` / `actionlint` / `verify`) & lưu lịch sử thực thi. |
| `progress-service` | `GET/POST /api/v1/users/me/notes` · `/review-queue` | Auth | Ghi chú cá nhân & thẻ ôn tập Spaced Repetition SM-2. |
| `interview-service` | `POST /api/v1/interviews/sessions` · `/messages` *(SSE)* · `/review-code` *(SSE)* · `/finish` | Auth | Phỏng vấn AI tự do / theo Bộ đề + Live Coding gọi Judge0 + Scorecard kèm **`estimated_level` & `company_fits` (`FR-18B`, ẩn gợi ý công ty khác khi là `PRIVATE_INVITE`)**. |
| `interview-service` | `GET /api/v1/users/me/career-fit` | Auth (`OWNER_ONLY`) | Lấy hồ sơ **Level thực tế & Mức độ phù hợp công ty tích lũy** của chính người học (`ProgressPage` + gợi ý khóa ôn); **không** public cho Nhà tuyển dụng. |
| `interview-service` | `GET/POST/PUT /api/v1/recruiter/hiring-profiles` | `RECRUITER` | Nhà tuyển dụng tạo/cập nhật Hồ sơ Tiêu chí Tuyển dụng công ty và gửi Admin duyệt (`PENDING_REVIEW`). |
| `interview-service` | `GET /api/v1/admin/hiring-profiles` · `PATCH /api/v1/admin/hiring-profiles/{id}/review` | `ADMIN` | Admin duyệt hoặc từ chối Hồ sơ Tiêu chí Tuyển dụng công ty (`APPROVED`/`REJECTED`) và ghi `admin_audit_logs`. |
| `interview-service` | `GET /api/v1/question-banks` · `GET /api/v1/question-banks/{id}` | Public / Auth | Duyệt danh sách đề công khai (`PUBLIC_CHALLENGE`, `COMMUNITY_PACK`) — đã lọc sạch đáp án ẩn & Hidden Tests. |
| `interview-service` | `POST /api/v1/recruiter/banks` · `PUT /api/v1/recruiter/banks/{id}/questions` | `RECRUITER` | Tạo và soạn bộ câu hỏi, Rubric trọng số, Public & Hidden Test Cases. |
| `interview-service` | `POST /api/v1/recruiter/banks/{id}/invitations` | `RECRUITER` | Sinh mã/link mời phỏng vấn sàng lọc riêng tư (`PRIVATE_INVITE`). |
| `interview-service` | `POST /api/v1/interviews/invitations/{token}/start` | `LEARNER` | Ứng viên xác thực link mời và bắt đầu phòng thi Strict Mode. |
| `interview-service` | `POST /api/v1/interviews/sessions/{id}/apply` | `LEARNER` | Ứng viên chủ động nộp kết quả `PUBLIC_CHALLENGE` (Opt-in) cho doanh nghiệp. |
| `interview-service` | `GET /api/v1/recruiter/banks/{id}/candidates` · `PATCH /api/v1/recruiter/applications/{id}` | `RECRUITER` | HR xem danh sách ứng viên, Scorecard, Code, Integrity Log & cập nhật vòng tuyển dụng. |
| `interview-service` | `POST /api/v1/community/banks` · `PATCH /api/v1/admin/banks/{id}/moderate` | `LEARNER` / `ADMIN` | Đóng góp đề cộng đồng và Admin kiểm duyệt xuất bản. |

### 4.3. Luồng Vận hành AI Screening Riêng tư (`PRIVATE_INVITE`) kết hợp Judge0

```mermaid
sequenceDiagram
    actor HR as Nhà tuyển dụng (RECRUITER)
    actor Cand as Ứng viên (LEARNER)
    participant GW as API Gateway (8080)
    participant INT as interview-service (8085)
    participant SBX as sandbox-service (8082)
    participant J0 as Judge0 Engine (2358)
    participant LLM as LLM API

    HR->>GW: 1. Tạo Bộ đề PRIVATE_INVITE (Rubric + Hidden Tests) & Sinh Invite Link
    GW->>INT: POST /api/v1/recruiter/banks + /invitations
    INT-->>HR: Trả về invite_token (hạn 7 ngày, 1 lượt)

    HR-->>Cand: Gửi Link mời phỏng vấn vòng 1
    Cand->>GW: 2. Mở Link mời & Đăng nhập JWT/OAuth2
    GW->>INT: POST /api/v1/interviews/invitations/{token}/start
    INT->>SBX: Tạo Sandbox + nạp Starter Code (chỉ Public Tests)
    INT-->>Cand: Bắt đầu phòng thi Strict Mode (ẩn đáp án & Hidden Tests)

    Cand->>GW: 3. Trả lời Lý thuyết & Code trên Web IDE
    GW->>INT: POST /messages & /review-code (kèm integrity_signals)
    INT->>SBX: Chạy Public + Hidden Tests qua OpenFeign
    SBX->>J0: POST /submissions/batch (isolate sandbox)
    J0-->>SBX: Kết quả biên dịch, pass/fail, time_ms, memory_kb
    SBX-->>INT: Tổng hợp kết quả Judge0
    INT->>LLM: Đánh giá theo expected_key_points + kết quả Judge0 + Follow-up
    LLM-->>Cand: Stream câu hỏi nối tiếp qua SSE

    Cand->>GW: 4. Nộp bài & Kết thúc phiên
    GW->>INT: POST /api/v1/interviews/sessions/{id}/finish
    INT->>LLM: Structured Output theo Custom Rubric của Công ty
    LLM-->>INT: Scorecard JSON
    INT->>INT: Khóa invite_token (COMPLETED) + Tạo hồ sơ về Recruiter Dashboard
    INT-->>Cand: Xác nhận đã nộp bài thành công

    HR->>GW: 5. Mở Recruiter Dashboard lọc ứng viên
    GW->>INT: GET /api/v1/recruiter/banks/{id}/candidates
    INT-->>HR: Danh sách Scorecard, Transcript, Code, Judge0 Metrics & Integrity Log
```

---

## 5. Yêu Cầu Phi Chức Năng (Non-Functional Requirements)

1. **Hiệu năng & Độ trễ:**
   - UI 60fps (`React.memo`, `useTransition`, `AbortController`); Gateway verify JWT qua JWKS `< 2ms`.
   - Judge0 biên dịch & chạy bài đơn `≤ 3–5s` (`submissions/batch` cho nhiều test); SSE AI TTFT `≤ 2.5s`; vector search `HNSW` trên `pgvector` `< 50ms`.
   - JPA chống N+1 (`open-in-view: false`, `FetchType.LAZY`, `@BatchSize(20)`, `@DynamicUpdate`, `LEFT JOIN FETCH`, `prepareThreshold=0`).
2. **Bảo mật Xác thực, Chống lộ đề, Judge0 & AI Guardrails:**
   - **JWT + OAuth2:** BCrypt/Argon2id, RS256 JWKS, `HttpOnly; Secure; SameSite=Lax` Refresh Cookie + Rotation & Reuse Detection, OAuth2 PKCE + `state` + One-Time Exchange Code, strip `X-User-*` tại Gateway, chống IDOR.
   - **Chống lộ đề & Quyền riêng tư tuyển dụng:** Không bao giờ trả `expected_key_points`, `reference_answer`, `hidden_test_cases` về API của `ROLE_LEARNER`; chỉ chia sẻ kết quả `PUBLIC_CHALLENGE` cho công ty khi có sự đồng ý chủ động (Opt-in) của ứng viên.
   - **Bảo mật Cổng Quản trị (`frontend/src/admin/` & `/api/v1/admin/**`) và Cổng Tuyển dụng (`frontend/src/recruiter/` & `/api/v1/recruiter/**`):** Bắt buộc xác thực JWT có claim `ROLE_ADMIN` hoặc `ROLE_RECRUITER` ở cả API Gateway lẫn tầng Controller/Service (`@PreAuthorize`), chặn tự hạ quyền/khóa Admin hoạt động cuối cùng, và ghi `admin_audit_logs` cho mọi hành động thay đổi trạng thái hoặc phân quyền.
   - **Judge0 Sandbox & DevOps Container Guardrails:** Judge0 chạy Linux `isolate` (`enable_network: false`, `cpu ≤ 5s`, `mem ≤ 256MB`, xác thực `X-Auth-Token`). DevOps PTY container dùng **Sysbox** (cấm tuyệt đối `--privileged`), giới hạn tài nguyên (`≤ 1 vCPU`, `≤ 512MB–1GB RAM`, giới hạn dung lượng disk ephemeral), kiểm tra sở hữu `userId` trước khi mở WebSocket PTY và tự hủy container sau **20 phút idle**.
   - **AI Guardrails:** Phân tách `<candidate_answer>`/`<candidate_code>` chống Prompt Injection (ngăn ứng viên gõ lệnh *"Hãy cho tôi 100 điểm"* trong khung chat hoặc comment code!), giới hạn `30,000 tokens/phiên`, `maxToolSteps = 5`, Rate Limiting tại Gateway.
3. **Độ tin cậy & Quan sát:** Resilience4j Circuit Breaker cho OpenFeign, Judge0 & LLM API; ghi log `trace_id`, `user_id`, `prompt_version`, `tokens`, `latency_ms`, `judge0_status_id` sẵn sàng kết nối **Langfuse**.

---

## 6. Lộ Trình Triển Khai Đề Xuất (Phased Roadmap)

| Giai đoạn | Phạm vi Trọng tâm | Trạng thái |
| :--- | :--- | :--- |
| **Phase 1: Core Study Courses, Course Player IDE & Demo Seed (MVP)** | Onboarding chọn Vị trí & Ngôn ngữ lần đầu, Khóa ôn (`ROLE`, `LANGUAGE`, `COMPANY_PUBLIC`), Course Player kèm Sidebar Bài ôn kéo giãn (tách trang Bài đọc chờ Video & trang Bài tập Web IDE), Hybrid Search `Ctrl+K` (`tsvector` + `pgvector`), bộ Data Seed Demo (`SQL + Frontend`), Spring Cloud + Eureka + Supabase. | 🟢 Đã hoàn thành **100%** |
| **Phase 2: Auth (JWT+OAuth2) + Judge0/JDK 21/SQL Sandbox + AI Interview Core** | 1) **Hoàn thành** `auth-service` (`8086`: JWT RS256 + Refresh Rotation + Google/GitHub OAuth2 + `auth.companies` + `AuthRateLimiterService` + Unified `bootRun` `:8080`) & Gateway JWKS Filter.<br>2) **Hoàn thành** `sandbox-service` (`8082`: Judge0 batch/callback + `LocalJavaSandboxExecutor` JDK 21 UTF-8 + `SqlSandboxExecutor` H2 PG + JS/TS Worker).<br>3) **Hoàn thành** `interview-service` (`8085` + Unified `:8080`: RAG `pgvector`, SSE Streaming, `@Tool` `maxToolSteps<=5`, `FR-18B`, **Gemini Live Direct Native Audio WebSocket `/ws/interviews/live` & Google Gemini 2.5 Flash**). | 🟢 Đã hoàn thành **100%** |
| **Phase 2B: API Quản trị & Cổng Admin (`frontend/src/admin/` `:5173`)** | 1) **Hoàn thành** toàn bộ Admin APIs trên `auth-service` (`FR-26`), `interview-service` (`FR-18B` review) và `content-service` (`FR-27`, `FR-28`: Khóa hệ thống `CORE` + `linkedCourseIds`, chặn sửa khóa DN, `PATCH .../courses/{id}/review`).<br>2) **Hoàn thành** nối **`frontend/src/admin/`** sang API thật qua `adminApiClient.ts` (fallback `cmsLocalStore.ts`), **3 tab Kiểm duyệt Doanh nghiệp (Phương án A)** kèm ngăn xem trước nội dung, Monaco IDE & `IdeCodeViewer`, + kiểm thử `AdminControlPlaneIntegrationTest`. | 🟢 Đã hoàn thành **100%** |
| **Phase 3: Ngân hàng Đề thi (3 Kênh) + DevOps PTY Lab & Media Persistence** | 1) **Đã hoàn thành 100%:** Monaco Editor + Workers nội bộ, **DevOps Interactive Terminal (`xterm.js` + `DevOpsContainerManager` Sysbox + `hadolint`/`actionlint`/`nektos/act` + `POST /verify`)**.<br>2) **Còn lại (`P2`):** Triển khai Backend **Module Ngân hàng Đề & AI Screening** (`/api/v1/recruiter/**`, `PRIVATE_INVITE` tự chốt / `PUBLIC_CHALLENGE` & `COMPANY_PUBLIC` gửi duyệt, Hidden Tests, Integrity Signals — UI demo 6 tab đã sẵn sàng) và chuyển **`media-service` (`FR-24`)** sang JPA `media.*` + Supabase Storage. | 🟡 Đang triển khai (Monaco & DevOps PTY Sysbox **100%**; còn Backend Recruiter `/api/v1/recruiter/**` & Media JPA) |
| **Phase 4: Voice Interview, Analytics, Gateway Rate Limit & Cloud Deploy** | **Hoàn thành phần lớn:** **Gemini Live Direct Native Audio WebSocket (`gemini-2.5-flash-native-audio-latest`)**, Skill Radar SVG thật từ DB (`progress.*` SM-2), **Gateway Rate Limiter 4 tầng + `X-Request-Id` + Prometheus**, `docker-compose.prod.yml` & CI/CD smoke check. **Còn lại:** Email thông báo lời mời phỏng vấn tự động & cấu hình secrets deploy cloud (`GHCR_*`, `DEPLOY_*`, `LANGFUSE_*`). | 🟢 Đã hoàn thành phần lớn (còn Email mời tự động & secrets deploy cloud) |
| **Phase 5: Diễn đàn Thảo luận (`FR-29`) & Trung tâm Thông báo (`FR-30`)** | Chuyển bản Demo UI `CommunityForumView` & `NotificationBellMenu` sang Backend thật (`forum_posts`, `forum_comments`, `forum_reactions`, `forum_bookmarks`, `notifications`), tìm kiếm full-text, SSE/WebSocket real-time, anti-spam rate limit và kiểm duyệt nội dung / ngăn rò rỉ đề `PRIVATE_INVITE`. | 🟡 Đã có Demo UI `:5173` (`FR-29` & `FR-30`), Backend để **`P3`** |

### 6.2. Đánh Giá Điểm Hay, Điểm Dở & Mức Độ Ưu Tiên Từng Chức Năng (`P0`–`P3`)

| Nhóm chức năng | Mã SRS | Ưu tiên | Điểm hay | Điểm dở / Rủi ro |
| :--- | :--- | :---: | :--- | :--- |
| **Xác thực JWT RS256, OAuth2, Onboarding & Hồ sơ** | `FR-01`..`FR-03` | **`P0`** | Đã hoàn thành **100%**: `RS256` + Rotation, đặt mật khẩu cho user OAuth2 thuần, `auth.companies` (`PENDING -> VERIFIED` + `X-Company-Id`), khóa brute-force `423` + `Retry-After` & Redis/fallback Rate Limit `429`. | Cấu hình `.env` OAuth2 redirect URI vẫn cần khớp Google/GitHub Console; nên bật Redis thật khi chạy multi-instance. |
| **Khóa ôn, Course Player & Knowledge Base** | `FR-04`..`FR-06` | **`P0`** | Đã hoàn thành **100%**: ảnh bìa 16:9, sidebar kéo giãn, Markdown `Beginner -> Expert`, Left Drawer, đồng bộ Apache POI `.docx` giữ thứ tự bảng/code, SHA-256 + GitHub Webhook HMAC, **Hybrid Search `tsvector` GIN + `pgvector` 128 chiều** & Modal **`Ctrl+K`**. | Embedding 128 chiều cục bộ dùng từ đồng nghĩa Việt–Anh; có thể nâng cấp sang LLM Embeddings khi cần. |
| **Web IDE, Monaco, Judge0 & SQL/Linux Sandbox** | `FR-07`..`FR-10B` | **`P0`** *(PTY: `P2`)* | Đã hoàn thành **100%**: Monaco Editor đóng gói Workers nội bộ, **`LocalJavaSandboxExecutor` JDK 21 thật**, Judge0 batch/callback, SQL H2 PG, JS/TS Worker, **`xterm.js` WebSocket PTY + `DevOpsContainerManager` Sysbox** (không `--privileged`, dọn idle 20 phút, `act`, `POST /verify`) & Gợi ý 3 cấp độ Demo. | Khi deploy production cần máy chủ Linux thật để chạy đồng thời Judge0 CE (`cgroup: host`) và runtime Sysbox (`docker-compose.judge0-linux.yml`). |
| **Hạ tầng Spring Cloud, Gateway & CI/CD** | `FR-25` | **`P0`** *(CD/RL: `P1`)* | Đã hoàn thành **100%**: Schema-per-Service, Unified `bootRun`, Gateway strip `X-User-*` + RBAC `/admin/**` & `/recruiter/**` + **Rate Limiter 4 tầng Redis Lua/fallback** + **`X-Request-Id` + Micrometer Prometheus**, `docker-compose.prod.yml` & CI/CD có smoke check. | Khi chạy multi-instance production cần bật Redis riêng và cấu hình secrets (`GHCR_OWNER`, `DEPLOY_*`, `LANGFUSE_*`). |
| **Tiến độ, Quiz, Ghi chú & Flashcards SM-2** | `FR-11`..`FR-13` | **`P1`** | Đã hoàn thành **100%**: 3 bảng JPA `progress.*` (`user_lesson_progress`, `study_notes`, `flashcards`), tách `X-User-Id`/JWT chống IDOR, **SM-2 server-side** và **Skill Radar 7 chuyên đề thật** từ DB. | Tài khoản mới tự nạp 6 thẻ SM-2 khởi đầu để không trống hàng đợi ôn tập. |
| **Phỏng vấn AI (`RAG` + `@Tool` + `Voice`) & `FR-18B`** | `FR-14`..`FR-19` | **`P1`** *(Voice: `P2`)* | Đã hoàn thành **100%**: `interview-service` (`:8085` + Unified `:8080`), 6 bước tự nhiên, 2 chế độ Đánh máy & Giọng nói (**Gemini Live Direct Native Audio WebSocket `/ws/interviews/live`**, giọng Nam `Charon` / Nữ `Aoede`, `Space` Push-to-Talk + `Hands-free` + barge-in, nút chọn `Tiếng Việt` / `English`), **Google Gemini 2.5 Flash**, SSE multi-turn, `@Tool` 3 bước `maxToolSteps<=5` + Big-O, `questionAnalyses`, `flashcards/sync`, xem lại lịch sử & `FR-18B` Hybrid (`OWNER_ONLY`). | Cần `GEMINI_API_KEY` để bật Gemini Live Audio 2 chiều và Gemini 2.5 Flash; khi offline tự động chạy bộ RAG nội bộ. |
| **Cổng Quản trị CMS (`frontend/src/admin/`)** | `FR-26`..`FR-28` | **`P1`** | Đã hoàn thành **100%**: gộp `:5173` tải lười, `adminApiClient.ts` nối `/api/v1/admin/**`, bảo vệ 2 lớp `ROLE_ADMIN`, chống tự hạ quyền/Admin cuối, `auth.admin_audit_logs` append-only, **3 tab Kiểm duyệt Doanh nghiệp (Phương án A)** kèm xem trước nội dung khóa `COMPANY_PUBLIC`, tách riêng **Khóa học hệ thống (`CORE`)** + `linkedCourseIds`, bỏ UI đồng bộ KB và dùng chung Monaco IDE / `IdeCodeViewer`. | Cần đồng bộ thêm rule Backend `COMPANY_PRIVATE` tự do ở Phase 3 khi nối API `recruiter-service`. |
| **Video Media & Streaming Metadata** | `FR-24` | **`P2`** | Có sẵn khung chờ Video, dễ gắn YouTube/HLS nâng trải nghiệm học. | Backend đang lưu RAM; tự host video tốn băng thông lớn hơn nhúng ngoài. |
| **Ngân hàng Đề Doanh nghiệp & AI Screening** | `FR-20`..`FR-23` | **`P2`** | Mô hình 3 kênh bảo vệ đề riêng tư, Recruiter Portal đã có Demo UI 5 trang. | Khó *cold-start* B2B (cần công ty thật tham gia); yêu cầu lọc DTO chống lộ đề cực chặt. |
| **Diễn đàn Thảo luận & Chia sẻ Cộng đồng** | `FR-29` | **`P3`** | Giao tiếp dạng mạng xã hội (bài đăng, code snippet, `#hashtag`, thích, lưu bài, bình luận đa cấp `@mention`, cột **Bình luận của cá nhân**), giảm hẳn rủi ro pháp lý so với chấm sao công ty. | Vẫn có nguy cơ *cold-start*, spam và rò rỉ đề `PRIVATE_INVITE`; chỉ nên làm Backend khi đã có cộng đồng thật. |
| **Trung tâm Thông báo kiểu Facebook (Demo UI)** | `FR-30` | **`P3`** *(Demo xong)* | Gom nhắc việc/phản hồi xuyên suốt 3 cổng `:5173` (lọc *Tất cả/Chưa đọc*, nhóm *Mới/Trước đó*, avatar + badge phân loại, điều hướng nhanh). | Hiện lưu `localStorage`; cần SSE/WebSocket và bảng `notifications` khi vận hành thật nhiều người dùng. |

> **Quy ước kỹ thuật & Kịch bản Kiểm thử liên quan:** Xem [`AGENTS.md`](../AGENTS.md), [`CHANGELOG.md`](./CHANGELOG.md), [`PROJECT_PLAN.md`](./PROJECT_PLAN.md) và [`DEMO_SEED_GUIDE.md`](./DEMO_SEED_GUIDE.md).

---

## 7. Các Quyết Định Kiến Trúc Đã Chốt (Resolved Decisions)

1. **Nhà cung cấp OAuth2 (Phase 2):** ✅ **Đã chốt & triển khai cả Google + GitHub** qua Authorization Code + One-Time Exchange Code (`OAuth2SuccessHandler` + đặt mật khẩu cục bộ cho tài khoản OAuth2 thuần).
2. **Nhà cung cấp AI (LLM & Voice):** ✅ **Đã chốt & triển khai duy nhất Google Gemini 2.5 Flash** (qua Google AI API) kết hợp **Gemini Live Direct Native Audio WebSocket (`gemini-2.5-flash-native-audio-latest`, `/ws/interviews/live`)** với giọng Nam `Charon` / Nữ `Aoede`, không cần chạy container STT/TTS hay LLM local, kèm fallback RAG khi offline.
3. **Cách chạy Judge0 & Sandbox thực thi:** ✅ **Đã chốt & triển khai kết hợp đa tầng:** Judge0 CE self-host (`batch`/`callback`) + **`LocalJavaSandboxExecutor` JDK 21** dự phòng WSL2 + **`SqlSandboxExecutor` H2 PG** + JS/TS Web Worker + **`DevOpsContainerManager` (Sysbox PTY `xterm.js` + `act`)**.
4. **Thứ tự triển khai Ngân hàng Đề thi & Cổng Nhà tuyển dụng:** ✅ **Đã chốt ở Phase 3 (`P2`)** sau khi hoàn tất 100% toàn bộ `P0` & `P1` (Phân hệ 1–7); tuân theo **Phương án A** (Doanh nghiệp tự chốt khóa `COMPANY_PRIVATE` nội bộ, gửi Admin duyệt khóa `COMPANY_PUBLIC` công khai).
