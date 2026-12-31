# Fullstack Study, Lab IDE & AI Mock Interview Platform

Nền tảng tự học, ôn tập lý thuyết (**7 chuyên đề Knowledge Base**), thực hành code (**Web IDE Monaco + Judge0 CE + DevOps PTY Terminal `xterm.js`**), phỏng vấn kỹ thuật với AI (**Dual-Mode Đánh máy & Giọng nói**), **Cổng Nhà tuyển dụng** và **Cổng Quản trị Hệ thống** hợp nhất trên một ứng dụng web (`http://localhost:5173`).

> Mọi câu lệnh bên dưới dùng cú pháp **Windows PowerShell 5.1** (chạy từ thư mục gốc của repo, dùng `;` thay cho `&&`).

---

## 1. Bảng Cổng Dịch vụ (Service Ports)

| Thành phần | Cổng | Đường dẫn / Ghi chú |
| :--- | :---: | :--- |
| **Frontend Unified SPA** (`frontend/`) | `5173` | `http://localhost:5173` (dùng chung cho Người học, Nhà tuyển dụng, Quản trị viên) |
| **Backend gộp 1 JVM** (dev local) | `8080` | `http://localhost:8080` (gồm cả 6 service nghiệp vụ) |
| **API Gateway** (`gateway-service`) | `8080` | `http://localhost:8080` (định tuyến `lb://` qua Eureka khi chạy tách microservices) |
| **Config Server** (`config-server`) | `8888` | `http://localhost:8888` |
| **Eureka Discovery** (`discovery-service`) | `8761` | `http://localhost:8761` (Eureka Dashboard) |
| **Auth Service** (`auth-service`) | `8086` | JWT RS256, OAuth2 Google/GitHub, RBAC, Admin Users & Audit Logs |
| **Content Service** (`content-service`) | `8081` | Khóa ôn, Bài đọc KB, Sync `.md`/`.docx`, Admin CMS Dual-Source |
| **Sandbox Service** (`sandbox-service`) | `8082` | Web IDE Workspace, Judge0 Adapter, SQL H2, DevOps PTY WebSocket |
| **Progress Service** (`progress-service`) | `8083` | Tiến độ, Ghi chú, Flashcards SM-2 & Skill Radar |
| **Media Service** (`media-service`) | `8084` | Video Metadata / Streaming URL |
| **Interview Service** (`interview-service`) | `8085` | AI Mock Interview (Gemini 2.5 Flash), Voice STT/TTS, `FR-18B` |
| **PostgreSQL 17 + `pgvector`** (Docker) | `5433` | Map ra `5433` để tránh đụng PostgreSQL native cổng `5432` |
| **Redis** (Docker) | `6379` | Rate Limit API Gateway & Auth |
| **Judge0 CE** (Docker) | `2358` | `http://localhost:2358` (Biên dịch Java, TypeScript, JS, SQL) |
| **Faster-Whisper STT** (`--profile ai-local`) | `8000` | `http://localhost:8000` |
| **Piper TTS** (`--profile ai-local`) | `8002` | `http://localhost:8002` |
| **pgAdmin 4** (`--profile tools`) | `5050` | `http://localhost:5050` (`admin@fullstack.local` / `admin123`) |
| **MinIO S3** (`--profile storage`) | `9000` / `9001` | Console tại `http://localhost:9001` (`minioadmin` / `minioadmin123`) |

---

## 2. Chuẩn bị Môi trường (Prerequisites & `.env`)

Yêu cầu cài đặt sẵn:
- **Java 21** (JDK 21)
- **Node.js 20+** & `npm`
- **Docker Desktop** (nếu chạy PostgreSQL/`pgvector`, Redis, Judge0 CE, Voice Local)

Sao chép file cấu hình mẫu lần đầu:

```powershell
# File cấu hình Backend & Docker (chứa DB URL, OAuth2, Cloudinary, GEMINI_API_KEY, Judge0)
Copy-Item .env.example .env

# File cấu hình Frontend (tùy chọn)
Copy-Item frontend\.env.example frontend\.env
```

Lưu ý biến môi trường quan trọng trong `frontend\.env`:
- `VITE_USE_BACKEND_AUTH=false`: chạy giao diện **Demo độc lập** (không cần bật Backend).
- `VITE_USE_BACKEND_AUTH=true`: kết nối trực tiếp tới Backend (`http://localhost:8080`).

> Xem hướng dẫn lấy key chi tiết tại [`docs/CONFIGURATION_KEYS_GUIDE.md`](./docs/CONFIGURATION_KEYS_GUIDE.md).

---

## 3. Chạy Hạ tầng Docker (`Docker Compose`)

### A. Hạ tầng lõi (PostgreSQL 17 + `pgvector`, Redis, Judge0 CE)
```powershell
docker compose up -d
```

### B. Bộ giọng nói cục bộ Combo 2 (`Faster-Whisper` STT + `Piper TTS`)
> Toàn bộ tác vụ AI hội thoại, chấm Rubric JSON & Embeddings chạy bằng **Google Gemini 2.5 Flash** qua `GEMINI_API_KEY` trong `.env`.

```powershell
# Cách dùng script có sẵn (khuyên dùng)
.\scripts\init-local-ai.ps1

# Hoặc gọi trực tiếp Docker Compose
docker compose --profile ai-local up -d --build
```

### C. Công cụ phụ trợ (pgAdmin GUI + MinIO S3 Storage)
```powershell
docker compose --profile tools --profile storage up -d
```

### D. Linux Production Overlay (Judge0 CE cgroups + DevOps Sysbox Sandbox)
Chỉ dùng trên máy chủ **Linux (Ubuntu 22.04/24.04)** đã cài runtime **Sysbox** (không dùng `--privileged`):

```powershell
# Khởi chạy Judge0 CE tương thích Linux cgroups
docker compose -f docker-compose.yml -f docker-compose.judge0-linux.yml up -d

# Build image DevOps PTY sandbox cho Sysbox
docker compose -f docker-compose.yml -f docker-compose.judge0-linux.yml --profile devops build devops-sandbox-image
```

### E. Production Stack (GHCR Images + Prometheus/Grafana)
```powershell
# Chỉ chạy stack dịch vụ chính
docker compose --env-file .env -f docker-compose.prod.yml up -d

# Kèm Prometheus + Grafana monitoring
docker compose --env-file .env -f docker-compose.prod.yml --profile observability up -d
```

### F. Lệnh quản lý Docker thường dùng
```powershell
# Xem trạng thái container
docker compose ps

# Xem log theo thời gian thực (ví dụ postgres-pgvector hoặc piper-tts)
docker compose logs -f postgres-pgvector

# Dừng container (giữ nguyên dữ liệu volume)
docker compose down

# Dừng và xóa toàn bộ volume để khởi tạo DB sạch từ đầu
docker compose down -v
```

---

## 4. Khởi tạo & Nạp Dữ liệu Database (SQL Seed)

Hệ thống dùng **6 schemas**: `auth`, `content`, `sandbox`, `progress`, `media`, `interview`.

### Cách 1: Tự động nạp khi tạo Docker PostgreSQL lần đầu
`docker-compose.yml` đã mount sẵn [`docker/postgres/init.sql`](./docker/postgres/init.sql) và [`docker/postgres/seed_demo.sql`](./docker/postgres/seed_demo.sql). Khi chạy `docker compose up -d postgres-pgvector` lần đầu, toàn bộ bảng và dữ liệu mẫu sẽ tự động được nạp.

### Cách 2: Nạp thủ công / nạp lại vào Docker PostgreSQL đang chạy (`localhost:5433`)
Script hoàn toàn idempotent (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`), an toàn khi chạy lại nhiều lần:

```powershell
# (Tùy chọn) Tạo lại schema nếu cần
Get-Content .\docker\postgres\init.sql -Raw | docker exec -i fullstack-postgres-pgvector psql -U postgres -d fullstack_study

# Nạp dữ liệu demo + DDL cập nhật mới nhất (gồm cả auth.admin_audit_logs & interview)
Get-Content .\docker\postgres\seed_demo.sql -Raw | docker exec -i fullstack-postgres-pgvector psql -U postgres -d fullstack_study
```

### Cách 3: Nạp lên Supabase (Cloud PostgreSQL)
1. Mở **Supabase Dashboard -> SQL Editor**.
2. Sao chép toàn bộ nội dung file [`supabase/seed_demo.sql`](./supabase/seed_demo.sql), dán vào và nhấn **Run**.

### Cách 4: Đồng bộ tài liệu `knowledge-base/` vào Backend
Sau khi Backend đang chạy trên cổng `:8080`, có thể kích hoạt đồng bộ học liệu:

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:8080/api/v1/knowledge-sync"
```

---

## 5. Chạy Backend (2 Chế độ)

### Cách 1: Chạy gộp 1 JVM trên cổng `:8080` (Khuyên dùng khi dev local)
Gom toàn bộ `auth`, `content`, `sandbox`, `progress`, `media`, `interview` vào 1 tiến trình duy nhất, tiết kiệm RAM.

```powershell
# Cách khuyên dùng: tự nạp .env và kiểm tra cổng PostgreSQL :5433 (tự fallback H2 nếu Docker chưa bật)
.\scripts\start-backend-dev.ps1

# Hoặc chạy trực tiếp bằng Gradle Wrapper
.\backend\gradlew.bat -p .\backend bootRun --no-daemon
```

> Nếu chỉ muốn chạy riêng `auth-service` (`:8086`) để test đăng nhập / OAuth2:
> ```powershell
> .\scripts\start-auth-dev.ps1
> ```

### Cách 2: Chạy tách đầy đủ 9 Microservices (Spring Cloud + Eureka + Gateway)
Mở **các cửa sổ PowerShell riêng biệt** và khởi chạy đúng theo 3 bước sau:

```powershell
# --- Bước 1: Control Plane ---
# Cửa sổ 1: Config Server (Port 8888)
.\backend\gradlew.bat -p .\backend :config-server:bootRun --no-daemon

# Cửa sổ 2: Eureka Discovery Server (Port 8761)
.\backend\gradlew.bat -p .\backend :discovery-service:bootRun --no-daemon
```

Đợi Eureka mở tại `http://localhost:8761`, sau đó mở tiếp các Core Microservices:

```powershell
# --- Bước 2: Core Microservices (tự đăng ký vào Eureka :8761) ---
# Cửa sổ 3: Auth Service (Port 8086)
.\backend\gradlew.bat -p .\backend :auth-service:bootRun --no-daemon

# Cửa sổ 4: Content Service (Port 8081)
.\backend\gradlew.bat -p .\backend :content-service:bootRun --no-daemon

# Cửa sổ 5: Sandbox Service (Port 8082)
.\backend\gradlew.bat -p .\backend :sandbox-service:bootRun --no-daemon

# Cửa sổ 6: Progress Service (Port 8083)
.\backend\gradlew.bat -p .\backend :progress-service:bootRun --no-daemon

# Cửa sổ 7: Media Service (Port 8084)
.\backend\gradlew.bat -p .\backend :media-service:bootRun --no-daemon

# Cửa sổ 8: Interview Service (Port 8085)
.\backend\gradlew.bat -p .\backend :interview-service:bootRun --no-daemon
```

Cuối cùng chạy API Gateway:

```powershell
# --- Bước 3: API Gateway (Port 8080 - định tuyến lb:// qua Eureka) ---
# Cửa sổ 9: Gateway Service (Port 8080)
.\backend\gradlew.bat -p .\backend :gateway-service:bootRun --no-daemon
```

> **Lưu ý tránh lỗi `503 Service Unavailable`:** Sau khi khởi động các service ở Bước 2, hãy mở `http://localhost:8761` và đợi các service (`AUTH-SERVICE`, `CONTENT-SERVICE`, ...) chuyển sang trạng thái **UP** rồi mới gửi request qua `http://localhost:8080`.

---

## 6. Chạy Frontend (`frontend/` — Port `5173`)

```powershell
# Cài dependencies (chạy lần đầu hoặc khi đổi package.json)
npm --prefix ".\frontend" install

# Khởi chạy dev server (http://localhost:5173)
npm --prefix ".\frontend" run dev

# Kiểm tra TypeScript & build production
.\frontend\node_modules\.bin\tsc.cmd -p .\frontend\tsconfig.json --noEmit; if ($LASTEXITCODE -eq 0) { npm --prefix ".\frontend" run build }

# Xem trước bản build production
npm --prefix ".\frontend" run preview
```

---

## 7. Chạy Kiểm thử Tự động (Backend Tests)

```powershell
# Chạy kiểm thử tích hợp bản chạy gộp (:test)
.\backend\gradlew.bat -p .\backend :test --no-daemon

# Chạy kiểm thử từng microservice chính
.\backend\gradlew.bat -p .\backend :auth-service:test :content-service:test :interview-service:test :progress-service:test :sandbox-service:test :gateway-service:test --no-daemon
```

---

## 8. Tài khoản QA & Mã mời Mẫu

| Vai trò | Email | Mật khẩu | Ghi chú |
| :--- | :--- | :--- | :--- |
| **Người học** | `learner@fullstack.local` | `Study@2026` | Đã xong Onboarding (`Fullstack Engineer`) |
| **Người học (mới)** | `fresh.learner@fullstack.local` | `Study@2026` | Chưa xong Onboarding (test chọn vị trí/cấp độ) |
| **Nhà tuyển dụng** | `hr@vietfin.vn` | `Recruiter@2026` | `VietFin Tech` (`VERIFIED`) |
| **Nhà tuyển dụng (chờ duyệt)** | `talent@cloudscale.io` | `Recruiter@2026` | `CloudScale Labs` (`PENDING` — seed từ Backend) |
| **Quản trị viên** | `admin@fullstack.local` | `Admin@2026` | Mở **Cổng Quản trị** ngay trên `:5173` |

Mã mời phỏng vấn riêng tư (`PRIVATE_INVITE`): `INV-FINTECH-2026`, `INV-VIETFIN-SENIOR`.

---

## 9. Tài liệu Liên quan & Kiến trúc

- **Backend:** Java 21, Spring Boot 3.3, Spring Security 6 (JWT RS256 + OAuth2), Spring Cloud (Config `@RefreshScope`, Eureka, Gateway Rate Limiter, OpenFeign + Resilience4j), JPA/Hibernate (`open-in-view: false`, `LAZY`, `@BatchSize`, `LEFT JOIN FETCH`), Schema-per-Service (`6 Schemas` + `pgvector`), lỗi chuẩn RFC 7807 (`ProblemDetail`).
- **Frontend:** React 18, TypeScript, Vite, Monaco Editor, `xterm.js`, `React.lazy` tách shell theo 3 vai trò trên cùng cổng `:5173`, cô lập CSS `.ops-scope` cho Cổng Quản trị & Tuyển dụng.
- **Tài liệu dự án:**
  - [`AGENTS.md`](./AGENTS.md) — Quy ước kỹ thuật, bảo mật & vận hành
  - [`docs/SRS.md`](./docs/SRS.md) — Đặc tả yêu cầu phần mềm (`v2.23.0`)
  - [`docs/PROJECT_PLAN.md`](./docs/PROJECT_PLAN.md) — Kế hoạch theo chức năng & tiến độ
  - [`docs/DEMO_SEED_GUIDE.md`](./docs/DEMO_SEED_GUIDE.md) — Chi tiết dữ liệu seed & 9 kịch bản QA
  - [`docs/CONFIGURATION_KEYS_GUIDE.md`](./docs/CONFIGURATION_KEYS_GUIDE.md) — Hướng dẫn cấu hình `.env`, OAuth2, AI key, Cloudinary
  - [`docs/ERROR_CATALOG_AND_TROUBLESHOOTING.md`](./docs/ERROR_CATALOG_AND_TROUBLESHOOTING.md) — Danh mục lỗi thường gặp & mã lỗi RFC 7807
  - [`docs/CHANGELOG.md`](./docs/CHANGELOG.md) — Nhật ký thay đổi & ADR
