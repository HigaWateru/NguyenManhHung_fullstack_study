# Đặc Tả Yêu Cầu Phần Mềm (Software Requirements Specification - SRS)

| Thuộc tính | Nội dung |
| :--- | :--- |
| **Tên dự án** | **Fullstack Study, Lab IDE & AI Mock Interview Platform** |
| **Phiên bản tài liệu** | `2.3.0` (Bổ sung **Module Ngân hàng Đề Phỏng vấn & Cơ chế Vận hành 3 Kênh**, bên cạnh **JWT+OAuth2**, **Judge0** & **AI Interview**) |
| **Ngày cập nhật** | 2026-12-09 |
| **Mục tiêu cốt lõi** | Nền tảng toàn diện phục vụ **Ôn tập lý thuyết (`knowledge-base/`)**, **Biên dịch & Thực hành Code thật trên Web IDE (Judge0)**, **Phỏng vấn kỹ thuật với AI**, và **Ngân hàng Đề Phỏng vấn / AI Screening** kết nối ứng viên với doanh nghiệp, bảo mật bằng **JWT + OAuth2 (Google / GitHub)**. |
| **Kiến trúc & Công nghệ** | React 18 + TypeScript + Vite (Frontend) · Java 21 + Spring Boot 3.3 + Spring Security 6 (JWT RS256 + OAuth2) + Spring Cloud (Eureka, Config, Gateway, OpenFeign, Resilience4j) + Spring AI + Gradle Multi-Project (Backend) · **Judge0 CE (Docker `isolate`)** · Supabase PostgreSQL (`6 Schemas` + `pgvector`) & Supabase Storage. |
| **Nguồn tri thức gốc** | Thư mục nội bộ [`knowledge-base/`](../knowledge-base/) (đồng bộ từ [`HigaWateru/docx-readme-onlyread/Knowledge Base`](https://github.com/HigaWateru/docx-readme-onlyread/tree/main/Knowledge%20Base)). |

---

## 1. Giới Thiệu (Introduction)

### 1.1. Mục đích (Purpose)
Tài liệu Đặc tả Yêu cầu Phần Mềm (SRS) này mô tả đầy đủ các yêu cầu chức năng (Functional Requirements), mô hình vận hành thực tế (Operational Model), yêu cầu phi chức năng (Non-Functional Requirements), kiến trúc hệ thống, mô hình dữ liệu và luồng nghiệp vụ cho dự án **Fullstack Study, Lab IDE & AI Mock Interview Platform**.

### 1.2. Tầm nhìn & 5 Trụ cột Sản phẩm (Product Vision & Scope)
Hệ thống hợp nhất trọn vẹn hành trình từ **Tự học → Thực hành Code → Luyện Phỏng vấn AI → Sàng lọc Tuyển dụng Thực tế** qua **5 Trụ cột Chức năng**:

| Trụ cột | Mô tả giá trị cốt lõi |
| :--- | :--- |
| **1. Xác thực & Phân quyền (`JWT + OAuth2 Auth`)** | Đăng ký/đăng nhập Email + Mật khẩu (**JWT RS256 + Refresh Token Rotation** trong `HttpOnly` Cookie) kết hợp **OAuth2 (Google, GitHub)** tự động liên kết tài khoản; phân quyền RBAC 3 vai trò (`ROLE_LEARNER`, `ROLE_RECRUITER`, `ROLE_ADMIN`) và cô lập dữ liệu theo người dùng/doanh nghiệp. |
| **2. Ôn tập Tri thức (`Knowledge Base & Active Recall`)** | Tự động nạp và phân cấp toàn bộ 15 tài liệu (7 chuyên đề, 4 cấp độ `Beginner → Expert`) từ `knowledge-base/`, kết hợp Checklist, Quiz, Ghi chú cá nhân, Thẻ ghi nhớ SM-2 và đầu chờ Video bài giảng (`COMING_SOON` / Supabase Storage). |
| **3. Web IDE tích hợp Bộ biên dịch Judge0 (`Lab IDE & Judge0`)** | Không gian làm việc chia đôi kéo giãn lề (`Draggable Splitters`), File Explorer đa file, Code Editor tô màu Dark+, Integrated Terminal và **Judge0 Engine** biên dịch, chạy test thật, đo thời gian (`ms`) & bộ nhớ (`KB`) cho **Java**, **TypeScript**, **JavaScript** và **SQL**. |
| **4. Phỏng vấn Kỹ thuật với AI (`AI Mock Interview + Live Coding`)** | **AI Interviewer** ứng dụng RAG (`pgvector`) trên `knowledge-base/`: hỗ trợ phỏng vấn Lý thuyết, System Design, Behavioral/Agile và **Live Coding Interview** — AI đọc code Web IDE, gọi **Judge0** chạy test thật qua `@Tool`, phân tích lỗi/hiệu năng, xuất Rubric Scorecard và đẩy câu yếu sang Flashcards. |
| **5. Ngân hàng Đề Phỏng vấn & AI Screening (`Question Bank`)** | Hệ sinh thái bộ đề phỏng vấn vận hành theo **3 kênh thực tế** (*Private Invite B2B Screening*, *Public Hiring Challenge*, *Community Curated Packs*): doanh nghiệp/cộng đồng tạo bộ đề kèm Rubric & Hidden Test Cases riêng, AI tự động phỏng vấn + chấm điểm và trả báo cáo sàng lọc ứng viên về Dashboard của Nhà tuyển dụng. |

### 1.3. Đối tượng Sử dụng & Phân quyền (User Personas & Roles)
- **Người học / Ứng viên (`ROLE_LEARNER`):** Đăng ký/đăng nhập bằng Email hoặc Google/GitHub; học lý thuyết KB, thực hành Web IDE/Judge0, lưu ghi chú, ôn Flashcards, luyện phỏng vấn AI tự do, làm đề `PUBLIC_CHALLENGE` / `COMMUNITY_PACK`, hoặc làm bài sàng lọc `PRIVATE_INVITE` khi nhận link mời từ doanh nghiệp.
- **Nhà tuyển dụng / Doanh nghiệp (`ROLE_RECRUITER`):** Đăng ký tài khoản doanh nghiệp (cần `ROLE_ADMIN` xác minh để chống giả mạo); tạo & quản lý Ngân hàng Đề thi (chế độ Riêng tư `PRIVATE_INVITE` hoặc Thử thách công khai `PUBLIC_CHALLENGE`), định nghĩa Rubric chấm điểm & Hidden Test Cases Judge0, phát hành link mời ứng viên và xem báo cáo sàng lọc (Scorecard + Transcript + Code + Integrity Log).
- **Quản trị Hệ thống (`ROLE_ADMIN`):** Xác minh tài khoản doanh nghiệp (`PENDING → VERIFIED`), kiểm duyệt đề cộng đồng (`PENDING_REVIEW → PUBLISHED`), kích hoạt đồng bộ `knowledge-base/`, re-index `pgvector` và gắn nguồn Video bài giảng.

### 1.4. Định nghĩa & Thuật ngữ (Glossary)
| Thuật ngữ | Giải thích |
| :--- | :--- |
| **Knowledge Base (KB)** | Thư mục `knowledge-base/` chứa toàn bộ tài liệu kỹ thuật do người dùng tự tổng hợp (15 file chính thuộc 7 chuyên đề). |
| **JWT (`RS256` / JWKS)** | JSON Web Token dùng làm Access Token stateless (ký bằng RS256 tại `auth-service`, xác thực tại Gateway qua JWKS). |
| **Refresh Token Rotation** | Cấp Refresh Token mới mỗi lần gia hạn và thu hồi bản cũ; phát hiện dùng lại bản cũ sẽ thu hồi toàn bộ `token_family_id`. |
| **Judge0 Engine** | Bộ biên dịch & thực thi mã nguồn mã nguồn mở (Docker + Linux `isolate`), hỗ trợ **Java**, **TypeScript**, **JavaScript**, **SQL**. |
| **RAG (`pgvector`)** | Truy xuất ngữ nghĩa từ `knowledge-base/` (lưu vector trong Supabase `pgvector`) đưa vào ngữ cảnh LLM kèm trích dẫn (`Citation`). |
| **Question Bank / Interview Pack** | Một bộ đề phỏng vấn hoàn chỉnh gồm tập câu hỏi (Lý thuyết / Live Coding / System Design), đáp án chuẩn ẩn, bộ test Judge0 và bảng Rubric chấm điểm riêng. |
| **AI Screening** | Quy trình dùng AI Interviewer + Judge0 phỏng vấn và chấm điểm vòng sơ loại thay cho buổi phỏng vấn đầu tiên của HR/Tech Lead. |
| **RFC 7807 (`ProblemDetail`)** | Chuẩn định dạng JSON thống nhất cho mọi phản hồi lỗi từ RESTful API. |

---

## 2. Mô Tả Tổng Quan Hệ Thống (Overall Description)

### 2.1. Kiến trúc Tổng thể (System Architecture)
Hệ thống áp dụng kiến trúc **Microservices với Spring Cloud + Netflix Eureka**, gồm **6 Core Microservices** tách biệt dữ liệu theo mô hình **Schema-per-Service** trên **Supabase PostgreSQL** (`pgvector`):

```mermaid
flowchart TB
    subgraph Client["Frontend SPA (React 18 + TypeScript + Vite - Port 5173)"]
        AuthUI["Login / Register\n(Email+Pass / Google / GitHub)"]
        Reader["KB Reader + Quiz + Notes + Flashcards"]
        BankUI["Question Bank & Recruiter Portal\n(Public Challenges / Private Invite / HR Dashboard)"]
        InterviewUI["AI Mock Interview UI\n(SSE / Live Coding / Scorecard)"]
        WebIDE["VSCode-like Web IDE\n(Explorer + Highlight Editor + Terminal)"]
    end

    subgraph CloudInfra["Spring Cloud Control Plane"]
        Config["config-server (Port 8888)\nCentralized Config + @RefreshScope"]
        Eureka["discovery-service (Port 8761)\nNetflix Eureka Server"]
        Gateway["gateway-service (Port 8080)\nJWT Validator (JWKS) + Strip/Inject X-User-Id + Rate Limit"]
    end

    subgraph Microservices["Core Microservices (Java 21 + Spring Boot 3.3 + Gradle)"]
        Auth["auth-service (Port 8086)\nJWT RS256 + Refresh Rotation + OAuth2 + Company Verify"]
        Content["content-service (Port 8081)\nKB Parser (.md/.docx) + Catalog"]
        Sandbox["sandbox-service (Port 8082)\nIDE Workspace + Judge0 Adapter + Auto-Grader"]
        Progress["progress-service (Port 8083)\nProgress + Notes + SM-2 Flashcards"]
        Media["media-service (Port 8084)\nVideo Metadata + Supabase Storage"]
        Interview["interview-service (Port 8085)\nSpring AI + RAG + Question Bank + AI Screening"]
    end

    subgraph ExternalProviders["External IdP, Compiler & AI Layer"]
        OAuthIdP["OAuth2 Identity Providers\n(Google / GitHub)"]
        Judge0["Judge0 CE Engine (Port 2358)\nDocker + isolate Sandbox\n(Java, TypeScript, JS, SQL)"]
        LLM["LLM & Embedding Provider\n(OpenAI / Gemini API)"]
        Obs["Observability\n(Langfuse / Actuator Traces)"]
    end

    subgraph Supabase["Supabase Platform"]
        PG[("Supabase PostgreSQL\nSchemas: auth | content | sandbox | progress | media | interview\n+ pgvector Extension")]
        Storage["Supabase Storage\nBucket: course-videos"]
    end

    Client <-->|"HTTP REST / SSE / WebSocket + JWT / HttpOnly Cookie"| Gateway
    Gateway -->|"lb://AUTH-SERVICE"| Auth
    Gateway -->|"lb://CONTENT-SERVICE"| Content
    Gateway -->|"lb://SANDBOX-SERVICE"| Sandbox
    Gateway -->|"lb://PROGRESS-SERVICE"| Progress
    Gateway -->|"lb://MEDIA-SERVICE"| Media
    Gateway -->|"lb://INTERVIEW-SERVICE"| Interview
    Gateway -.->|"Fetch Public Key (JWKS)"| Auth

    Auth <-->|"OAuth2 Code + PKCE"| OAuthIdP
    Sandbox -->|"HTTP REST + Webhook Callback"| Judge0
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

### 2.3. Chiến lược Thực thi Mã nguồn Lai (Judge0 + Fallback)
1. **Biên dịch & Thực thi thực tế qua Judge0 (`JUDGE0_EXECUTION`):** Hỗ trợ **Java (OpenJDK 17/21)**, **TypeScript (`tsc` + Node.js)**, **JavaScript (Node.js)**, và **SQL** (cả bài 1 file và nhiều file qua `additional_files`).
2. **Chế độ Dự phòng & Mở rộng:** Fallback sang **Rule-based Auto-Grader + AI Code Review** khi Judge0 ngoại tuyến hoặc với bài cấu hình framework; Phase 3 mở rộng **Sandpack** (Live Preview React) và **Docker Pre-cached JDK/Gradle** cho bài full Spring Boot đa module.

---

## 3. Yêu Cầu Chức Năng (Functional Requirements)

> **Quy ước độ ưu tiên (MoSCoW):** **P0 (Must-Have)** · **P1 (Should-Have)** · **P2 (Could-Have)**

---

### Module A: Xác thực, Đăng ký & Phân quyền — JWT + OAuth2 (`auth-service` — Port `8086`)

#### `FR-01` — Đăng ký & Đăng nhập Tài khoản Cục bộ bằng JWT *(P0)*
- **Đăng ký (`POST /api/v1/auth/register`):** Validate email duy nhất (`409 Conflict` RFC 7807), mật khẩu mạnh (`≥ 8` ký tự, chữ hoa/thường/số), băm bằng **BCrypt (cost ≥ 10)** hoặc **Argon2id**; mặc định cấp `ROLE_LEARNER` (hỗ trợ gửi yêu cầu nâng cấp thành `ROLE_RECRUITER` kèm thông tin doanh nghiệp để Admin duyệt).
- **Đăng nhập (`POST /api/v1/auth/login`):** Chống brute-force (khóa tạm 15 phút sau 5 lần sai liên tiếp); phát hành **JWT Access Token (`RS256`, TTL 15 phút)** lưu in-memory trên Frontend và **Refresh Token (256-bit, TTL 7–30 ngày)** lưu hash `SHA-256` trong DB, trả về qua **`HttpOnly; Secure; SameSite=Lax` Cookie**.
- **Refresh Token Rotation & Reuse Detection (`POST /api/v1/auth/refresh`):** Xoay vòng Refresh Token mỗi lần làm mới; nếu phát hiện token cũ bị dùng lại, lập tức thu hồi toàn bộ `token_family_id`. Hỗ trợ `logout` và `logout-all`.

#### `FR-02` — Đăng ký & Đăng nhập Kết hợp OAuth2 (Google & GitHub) *(P0)*
- Dùng **OAuth2 Authorization Code Flow + PKCE + `state`** qua `/oauth2/authorization/{google|github}`.
- **Account Linking thông minh:** Tự đăng nhập nếu đã liên kết; tự **liên kết vào user hiện tại** nếu trùng email và IdP xác nhận `email_verified = true`; tự **tạo tài khoản mới** nếu email chưa tồn tại.
- **One-Time Exchange Code:** Đặt Refresh Token trong `HttpOnly` Cookie và redirect về Frontend kèm mã đổi 1 lần (`TTL 60s`) để đổi lấy JWT Access Token qua `POST /api/v1/auth/oauth2/exchange` (không gắn JWT lên URL). Cho phép user OAuth2 đặt thêm mật khẩu cục bộ sau này (`POST /api/v1/auth/password/set`).

#### `FR-03` — Xác thực Tập trung tại Gateway, RBAC 3 Vai trò & Chống IDOR *(P0)*
- API Gateway strip mọi header `X-User-*` từ ngoài vào, verify JWT bằng **JWKS** (`/.well-known/jwks.json`), rồi bơm `X-User-Id`, `X-User-Roles`, `X-Company-Id` xuống downstream services.
- Phân quyền chặt giữa `ROLE_LEARNER`, `ROLE_RECRUITER` (chỉ quản lý bộ đề & ứng viên thuộc `company_id` của mình), và `ROLE_ADMIN`; kiểm tra quyền sở hữu ở mọi truy vấn để chống IDOR.

---

### Module B: Quản lý Học liệu & Ôn tập Tri thức (`content-service` — Port `8081`)

- **`FR-04` *(P0)*:** Duyệt 7 chuyên đề / 15 bài học từ `knowledge-base/` với Markdown chuẩn (TOC, bảng, Highlight code, Mermaid) và lọc theo cấp độ `Beginner → Expert`.
- **`FR-05` *(P0)*:** Đồng bộ tự động `.md` & `.docx` (Apache POI), bóc tách `Code Demo` → starter files, `Checklist` → tiêu chí chấm, `Interview Questions` → Flashcards, và chỉ re-embedding file đổi hash *(yêu cầu `ROLE_ADMIN`)*.
- **`FR-06` *(P1)*:** Tìm kiếm toàn văn & Tìm kiếm ngữ nghĩa (`pgvector`) trên toàn bộ `knowledge-base/`.

---

### Module C: Web IDE, Judge0 Compiler & Terminal (`sandbox-service` — Port `8082`)

- **`FR-07` *(P0)*:** Giao diện Split-Workspace kéo giãn lề Trái ↔ Phải (`20%–75%`) và Trên ↕ Dưới cho Terminal (`120px–60vh`), ghi nhớ tỷ lệ trong `localStorage`.
- **`FR-08` *(P0)*:** Web IDE đa file chuẩn VSCode (File Explorer, tạo/xóa/reset starter code, số dòng đồng bộ cuộn, tô màu Dark+ cho Java/TS/JS/SQL/YAML, `Tab`, `Ctrl+S`). *(P1: nâng cấp Monaco Editor)*.
- **`FR-09` *(P0)*:** Integrated Terminal hiển thị `stdout`, `stderr`, `compile_output`, `time (ms)`, `memory (KB)` từ Judge0 cùng lệnh nhanh và tab `PORTS & EUREKA` theo dõi cả **Judge0 (`2358`)**.
- **`FR-10` — Biên dịch & Chạy Code Thực tế qua Judge0 Engine *(P0)*:**
  - Gửi submission đơn (`POST /submissions?base64_encoded=true`) hoặc hàng loạt (`POST /submissions/batch`) kèm `language_id`, `stdin`, `expected_output`, `cpu_time_limit ≤ 5s`, `memory_limit ≤ 256MB`.
  - Nhận kết quả qua Callback Webhook (`PUT /api/v1/sandboxes/judge0/callback`) hoặc polling có timeout; chuẩn hóa trạng thái **Accepted (`3`)**, **Wrong Answer (`4`)**, **TLE (`5`)**, **Compilation Error (`6`)**, **Runtime Error (`7–12`)**.
  - Hỗ trợ `Custom Input (stdin)` chạy thử tự do; đồng bộ điểm sang `progress-service` qua OpenFeign + Resilience4j Circuit Breaker; fallback Rule-based khi Judge0 ngoại tuyến.

---

### Module D: Ôn tập Chủ động & Tiến độ (`progress-service` — Port `8083`)

- **`FR-11` *(P0)*:** Active Recall Quiz cuối bài kèm giải thích chi tiết & Ghi chú cá nhân (Markdown) theo `(user_id, lesson_slug)`.
- **`FR-12` *(P0)*:** Thẻ ghi nhớ Spaced Repetition **SM-2 Flashcards** sinh từ `Interview Questions` của KB và từ câu trả lời yếu trong phiên Phỏng vấn AI.
- **`FR-13` *(P1)*:** Dashboard tiến độ & Skill Radar theo 7 chuyên đề của từng người dùng.

---

### Module E: AI Phỏng vấn Kỹ thuật (`interview-service` — Port `8085`)

- **`FR-14` *(P0)*:** Cấu hình phiên Phỏng vấn AI tự do theo `knowledge-base/` (chọn chủ đề, cấp độ `Fresher`–`Senior`, ngôn ngữ code `Java`/`TS`/`JS`, ngôn ngữ giao tiếp `Việt`/`Anh`, chế độ `THEORY_QA` / `LIVE_CODING` / `SYSTEM_DESIGN` / `BEHAVIORAL_AGILE` / `MIXED_FULL_LOOP`).
- **`FR-15` *(P0)*:** Pipeline RAG có **Citation** từ `knowledge-base/` (`Markdown → Chunk H2/H3 → Embedding → Supabase pgvector`).
- **`FR-16` *(P0)*:** Hội thoại đa lượt **SSE Streaming**, **Follow-up Probing** (hỏi xoáy sâu) và **Adaptive Difficulty** (độ khó động), kèm nút `💡 Hint`, `🔍 Nhờ AI Review Code`, `⏭️ Câu tiếp`, `🛑 Kết thúc & Chấm điểm`.
- **`FR-17` *(P0)*:** AI Live Coding Interviewer tích hợp Web IDE & Judge0 qua Server-side `@Tool` (`read_workspace_files`, `execute_code_with_judge0`, `retrieve_kb_context`, giới hạn `maxToolSteps = 5`), đánh giá kết quả biên dịch/test thật (Public + Hidden Tests), gợi ý debug hoặc chất vấn Big-O.
- **`FR-18` *(P0)*:** **Structured Rubric Scorecard** (JSON Schema → Java `record` + validation): điểm tổng `0–100`, xếp loại (`Strong Hire` / `Hire` / `Lean Hire` / `Needs Improvement`), điểm 5 tiêu chí Rubric, phân tích từng câu, danh sách **Knowledge Gaps** trỏ thẳng về bài đọc KB và nút **1-Click tạo Flashcards SM-2**.
- **`FR-19` *(P2)*:** Lịch sử phiên phỏng vấn & chế độ **Voice Mode (STT/TTS)**.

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
- **Moderation Queue (`ROLE_ADMIN`):** Giao diện duyệt yêu cầu xác minh công ty (`companies.verification_status`) và duyệt đề đóng góp từ cộng đồng (`COMMUNITY_PACK`) trước khi xuất bản công khai, kèm nút gắn cờ/ẩn đề vi phạm.

---

### Module G: Video Media (`media-service`) & Hạ tầng Cloud

- **`FR-24` *(P1)*:** Đầu chờ Video (`COMING_SOON`) & gắn URL phát từ Supabase Storage (`course-videos`) / YouTube Embed (`ROLE_ADMIN`).
- **`FR-25` *(P0)*:** Netflix Eureka (`8761`), Config Server (`8888`, `@RefreshScope`), Spring Cloud Gateway (`8080`, `lb://`, CORS, Rate Limiting theo `userId`/IP bảo vệ Auth, Judge0 và LLM).

---

## 4. Thiết Kế Dữ Liệu & Giao Diện Tích Hợp

### 4.1. Mô hình Cơ sở Dữ liệu trên Supabase (6 Schemas — Schema-per-Service)

| Schema | Microservice sở hữu | Các bảng chính | Mục đích |
| :--- | :--- | :--- | :--- |
| `auth` | `auth-service` (`8086`) | `users`, `oauth2_accounts`, `refresh_tokens`, `oauth2_exchange_codes`, `companies` | Lưu tài khoản (`ROLE_LEARNER`/`RECRUITER`/`ADMIN`), mật khẩu BCrypt/Argon2, liên kết Google/GitHub OAuth2, Refresh Token Rotation và hồ sơ xác minh doanh nghiệp. |
| `content` | `content-service` (`8081`) | `tracks`, `courses`, `lessons`, `sync_logs` | Lộ trình 7 chuyên đề, nội dung Markdown từ `knowledge-base/`, starter files, test case Judge0 và quiz. |
| `sandbox` | `sandbox-service` (`8082`) | `sandbox_sessions`, `sandbox_files`, `submissions`, `judge0_executions` | Phiên Web IDE theo `user_id`, mã nguồn và kết quả biên dịch/chạy test thật từ Judge0. |
| `progress` | `progress-service` (`8083`) | `lesson_progress`, `study_notes`, `flashcards` | Tiến độ học tập, ghi chú cá nhân và thẻ ôn tập SM-2 theo `user_id`. |
| `media` | `media-service` (`8084`) | `video_assets` | Trạng thái video (`COMING_SOON` / `READY`) và đường dẫn bucket `course-videos`. |
| `interview` | `interview-service` (`8085`) | `kb_chunks` (`vector(1536)`), `question_banks`, `bank_questions`, `interview_invitations`, `candidate_applications`, `interview_sessions`, `interview_messages`, `interview_evaluations` | RAG embeddings, **Ngân hàng Đề thi 3 kênh**, lời mời `PRIVATE_INVITE`, hồ sơ ứng tuyển `PUBLIC_CHALLENGE`, lịch sử phiên AI, Integrity Log và bảng điểm Rubric JSON. |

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

    COMPANIES ||--o{ QUESTION_BANKS : publishes
    QUESTION_BANKS ||--o{ BANK_QUESTIONS : contains
    QUESTION_BANKS ||--o{ INTERVIEW_INVITATIONS : issues
    QUESTION_BANKS ||--o{ INTERVIEW_SESSIONS : runs
    INTERVIEW_SESSIONS ||--o| CANDIDATE_APPLICATIONS : submits_to_hr
```

### 4.2. Hợp đồng Giao diện API Chính (qua Gateway `:8080`)
Tất cả REST API tuân thủ **Richardson Maturity Level 2** và chuẩn lỗi **RFC 7807 (`ProblemDetail`)**:

| Service | Method & Endpoint | Quyền | Mô tả |
| :--- | :--- | :--- | :--- |
| `auth-service` | `POST /api/v1/auth/register` · `/login` · `/refresh` · `/logout` | Public / Cookie | Đăng ký, đăng nhập JWT `RS256`, Refresh Token Rotation & đăng xuất. |
| `auth-service` | `GET /oauth2/authorization/{google\|github}` · `POST /api/v1/auth/oauth2/exchange` | Public | Luồng OAuth2 + PKCE và đổi `one_time_code` lấy JWT. |
| `auth-service` | `GET /.well-known/jwks.json` · `GET /api/v1/auth/me` | Public / Auth | Public key JWKS cho Gateway & hồ sơ người dùng. |
| `auth-service` | `POST /api/v1/companies/register` · `PATCH /api/v1/admin/companies/{id}/verify` | Auth / `ADMIN` | Đăng ký doanh nghiệp (`ROLE_RECRUITER`) và Admin duyệt xác minh. |
| `content-service` | `GET /api/v1/tracks` · `/courses/{slug}` · `/lessons/{slug}` · `POST /api/v1/knowledge-sync` | Public / `ADMIN` | Tra cứu KB và đồng bộ tự động thư mục `knowledge-base/`. |
| `sandbox-service` | `POST /api/v1/sandboxes` · `PUT /files` · `POST /execute` · `POST /submissions` | Auth | Web IDE workspace, chạy biên dịch **Judge0** và chấm bài. |
| `progress-service` | `GET/POST /api/v1/users/me/notes` · `/review-queue` | Auth | Ghi chú cá nhân & thẻ ôn tập Spaced Repetition SM-2. |
| `interview-service` | `POST /api/v1/interviews/sessions` · `/messages` *(SSE)* · `/review-code` *(SSE)* · `/finish` | Auth | Phỏng vấn AI tự do / theo Bộ đề + Live Coding gọi Judge0 + Scorecard. |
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
   - **Judge0 Sandbox:** Linux `isolate`, `enable_network: false`, `cpu ≤ 5s`, `mem ≤ 256MB`, xác thực `X-Auth-Token` nội bộ.
   - **AI Guardrails:** Phân tách `<candidate_answer>`/`<candidate_code>` chống Prompt Injection (ngăn ứng viên gõ lệnh *"Hãy cho tôi 100 điểm"* trong khung chat hoặc comment code!), giới hạn `30,000 tokens/phiên`, `maxToolSteps = 5`, Rate Limiting tại Gateway.
3. **Độ tin cậy & Quan sát:** Resilience4j Circuit Breaker cho OpenFeign, Judge0 & LLM API; ghi log `trace_id`, `user_id`, `prompt_version`, `tokens`, `latency_ms`, `judge0_status_id` sẵn sàng kết nối **Langfuse**.

---

## 6. Lộ Trình Triển Khai Đề Xuất (Phased Roadmap)

| Giai đoạn | Phạm vi Trọng tâm | Trạng thái |
| :--- | :--- | :--- |
| **Phase 1: Core Study & Lab IDE (MVP)** | Đọc `knowledge-base/`, Web IDE + Highlight + Kéo lề + Terminal, Notes, Flashcards, Video `COMING_SOON`, Spring Cloud + Eureka + Supabase. | 🟢 Đã có nền tảng cơ bản |
| **Phase 2: Auth (JWT+OAuth2) + Judge0 + AI Interview Core** | 1) Xây **`auth-service` (`8086`)** (JWT RS256 + Refresh Rotation + Google/GitHub OAuth2 + 3 vai trò RBAC) & Gateway JWKS Filter.<br>2) Dựng **Judge0 CE (`docker-compose`)** nối vào `sandbox-service` chạy thật Java/TS/JS/SQL.<br>3) Xây **`interview-service` (`8085`)** với RAG `pgvector`, SSE Streaming, Live Coding `@Tool` gọi Judge0 & Structured Scorecard. | 🟡 Tiếp theo |
| **Phase 3: Ngân hàng Đề thi (3 Kênh) + IDE Nâng cao** | 1) Triển khai **Module Ngân hàng Đề Phỏng vấn & AI Screening** (`PRIVATE_INVITE`, `PUBLIC_CHALLENGE`, `COMMUNITY_PACK`, Question Bank Builder, Custom Rubric, Hidden Tests, Integrity Signals & Recruiter Dashboard).<br>2) Nâng cấp **Monaco Editor** & bổ sung **Sandpack** Live Preview React. | ⚪ Kế hoạch |
| **Phase 4: Voice Interview, Analytics & Cloud Deploy** | Voice Mode (STT/TTS), Skill Radar Dashboard, Email thông báo lời mời phỏng vấn tự động, Langfuse Tracing & CI/CD Deploy. | ⚪ Kế hoạch |

---

## 7. Các Điểm Mở Cần Bạn Xem Xét & Chốt Thiết Kế (Open Decisions)

1. **Nhà cung cấp OAuth2 (Phase 2):** Tích hợp cả **Google + GitHub**, hay làm trước 1 bên cho gọn cấu hình?
2. **Nhà cung cấp AI (LLM & Embeddings):** **OpenAI API**, **Google Gemini API**, hay trừu tượng qua Spring AI để dễ đổi sang **Ollama local**?
3. **Cách chạy Judge0:** **Self-host Judge0 CE bằng Docker Compose** trên máy cá nhân/VPS, hay dùng **Judge0 Hosted API (RapidAPI)** trước để test nhanh?
4. **Thứ tự triển khai Ngân hàng Đề thi:** Để ở **Phase 3** (sau khi xong Auth + Judge0 + AI Interview tự do ở Phase 2), hay bạn muốn gộp luôn phần cơ bản của Ngân hàng Đề thi vào **Phase 2**?
