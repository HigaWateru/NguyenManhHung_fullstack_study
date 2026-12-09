# Nhật Ký Thay Đổi & Quyết Định Kiến Trúc (Changelog & ADR)

Tài liệu này theo dõi toàn bộ lịch sử thay đổi thiết kế và mã nguồn của dự án **Fullstack Study & Lab IDE** qua từng giai đoạn phát triển.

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

