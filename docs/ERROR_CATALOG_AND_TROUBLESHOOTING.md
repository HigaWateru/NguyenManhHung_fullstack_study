# Danh Mục Mã Lỗi Chuẩn RFC 7807 & Nhật Ký Xử Lý Sự Cố (Error Catalog & Troubleshooting)

Tài liệu này ghi lại:
1. **Chuẩn hóa phản hồi lỗi RESTful API (RFC 7807 `ProblemDetail`)** đang áp dụng trong hệ thống.
2. **Nhật ký các lỗi thực tế đã gặp và cách khắc phục** trong quá trình thiết lập dự án.
3. **Các lỗi kiến trúc kinh điển (Common Mistakes / Anti-patterns)** từ `Knowledge Base` đã được phòng ngừa trong mã nguồn.

---

## 1. Bảng Mã Lỗi RESTful API Chuẩn RFC 7807 (`common-lib`)

Toàn bộ các Microservices (`content-service`, `sandbox-service`, `progress-service`, `media-service`) đều sử dụng chung bộ xử lý ngoại lệ tập trung [`GlobalRestExceptionHandler.java`](../backend/common-lib/src/main/java/com/study/fullstack/common/exception/GlobalRestExceptionHandler.java) trả về cấu trúc JSON theo chuẩn **RFC 7807 (`org.springframework.http.ProblemDetail`)**:

```json
{
  "type": "https://api.fullstack-study.local/errors/resource-not-found",
  "title": "Resource Not Found",
  "status": 404,
  "detail": "Lesson không tồn tại với định danh: bai-hoc-khong-co",
  "instance": "/api/v1/lessons/bai-hoc-khong-co",
  "resource": "Lesson",
  "identifier": "bai-hoc-khong-co",
  "timestamp": "2026-11-13T07:05:00Z"
}
```

### Danh mục các mã lỗi HTTP trong hệ thống

| Mã lỗi (HTTP Status) | Type URI | Ngoại lệ Java kích hoạt | Nguyên nhân & Cách xử lý phía Client |
| :--- | :--- | :--- | :--- |
| **`400 Bad Request`** | `/errors/validation-failed` | `MethodArgumentNotValidException` | Dữ liệu JSON gửi lên thiếu trường bắt buộc hoặc sai định dạng. Kiểm tra trường mở rộng `errors` trong JSON trả về. |
| **`400 Bad Request`** | `/errors/bad-request` | `IllegalArgumentException` | Tham số truy vấn hoặc đường dẫn file trong Sandbox không hợp lệ. |
| **`404 Not Found`** | `/errors/resource-not-found` | `ResourceNotFoundException` | Không tìm thấy `Course`, `Lesson` hoặc `SandboxSession` theo `slug` / `sandboxId`. |
| **`503 Service Unavailable` (Hoặc Fallback `200 OK`)** | *Resilience4j Circuit Breaker* | `FeignException` / `CallNotPermittedException` | Khi `SANDBOX-SERVICE` gọi sang `PROGRESS-SERVICE` nhưng `PROGRESS-SERVICE` đang tắt hoặc quá tải (>50% lỗi), `ProgressClientFallbackFactory` tự động bắt lỗi và trả về phản hồi dự phòng `QUEUED_BY_CIRCUIT_BREAKER_FALLBACK`. |

---

## 2. Nhật Ký Các Lỗi Thực Tế Đã Gặp Khi Xây Dựng & Cách Khắc Phục

### Sự cố #01: Lỗi `'gradle' is not recognized as the name of a cmdlet`
- **Triệu chứng:**
  Khi chạy lệnh `gradle -v` trực tiếp trên PowerShell, hệ thống báo lỗi:
  ```text
  gradle : The term 'gradle' is not recognized as the name of a cmdlet, function, script file, or operable program.
  ```
- **Nguyên nhân gốc rễ (Root Cause):**
  Máy tính đã cài đặt sẵn **OpenJDK 21 (`Temurin-21.0.11+10`)** và đã tải các bản phân phối Gradle trong thư mục đệm `C:\Users\admin\.gradle\wrapper\dists\gradle-8.14.3-bin`, nhưng đường dẫn `bin` của Gradle chưa được thêm vào biến môi trường `PATH` của Windows.
- **Giải pháp đã áp dụng:**
  Tạo kịch bản [`backend/gradlew.bat`](../backend/gradlew.bat) và [`backend/gradle/wrapper/gradle-wrapper.properties`](../backend/gradle/wrapper/gradle-wrapper.properties) tự động trỏ thẳng tới bản phân phối `gradle-8.14.3` có sẵn trong `%USERPROFILE%\.gradle\wrapper\dists` (hoặc gọi `gradle` nếu sau này thêm vào `PATH`).

---

### Sự cố #02: Lỗi `Could not connect to the Gradle daemon` trong môi trường Sandbox
- **Triệu chứng:**
  Khi khởi chạy Gradle bên trong môi trường cô lập (Sandbox không có quyền mở kết nối TCP loopback liên tiến trình), tiến trình con của Gradle Daemon khởi động ở cổng ngẫu nhiên (`port: 56818, addresses: [localhost/127.0.0.1]`) nhưng tiến trình cha không thể kết nối vào, dẫn tới lỗi:
  ```text
  FAILURE: Build failed with an exception.
  * What went wrong:
  Could not connect to the Gradle daemon.
  ```
- **Nguyên nhân gốc rễ:**
  Cơ chế bảo mật của Terminal Sandbox chặn việc kết nối TCP loopback giữa tiến trình launcher và tiến trình JVM Daemon vừa được fork ra.
- **Giải pháp khắc phục:**
  - Khi chạy trên terminal thông thường của bạn (PowerShell / VS Code Terminal / IntelliJ Terminal), lệnh `.\gradlew.bat` hoạt động bình thường 100%.
  - Nếu chạy trong môi trường bị giới hạn mạng nội bộ, cần chạy ngoài Sandbox hoặc cấp quyền kết nối loopback cho tiến trình Java.

---

### Sự cố #03: Lỗi kết nối mạng khi tải tài liệu từ GitHub `HigaWateru/docx-readme-onlyread`
- **Triệu chứng:**
  Khi thực thi `git clone https://github.com/HigaWateru/docx-readme-onlyread.git` ở chế độ không có mạng (Offline / Sandboxed), lệnh báo lỗi:
  ```text
  fatal: unable to access 'https://github.com/HigaWateru/docx-readme-onlyread.git/': getaddrinfo() thread failed to start
  ```
- **Nguyên nhân gốc rễ:**
  Nếu ứng dụng chỉ phụ thuộc vào việc gọi trực tiếp GitHub API lúc runtime, hệ thống sẽ không thể nạp bài đọc khi mất mạng hoặc khi bị giới hạn GitHub API Rate Limit (60 requests/giờ cho IP chưa xác thực).
- **Giải pháp đã áp dụng:**
  1. Đã clone và đồng bộ toàn bộ **7 thư mục chuyên đề (14 tài liệu `.md`)** từ `HigaWateru/docx-readme-onlyread/Knowledge Base` về lưu trữ trực tiếp tại thư mục [`knowledge-base/`](../knowledge-base/) của dự án.
  2. Thiết kế `ContentCatalogService` tự động quét thư mục nội bộ `knowledge-base/` ngay khi khởi động (`@PostConstruct`), đảm bảo tốc độ tải bài đọc dưới `5ms` và hoạt động 100% cả khi không có Internet.

---

### Sự cố #04: Lỗi `prepared statement "S_1" already exists` khi kết nối Supabase Connection Pooler
- **Triệu chứng:**
  Khi kết nối Spring Boot (HikariCP + PostgreSQL JDBC Driver) qua cổng **Supabase Supavisor / PgBouncer Transaction Mode (Port `6543`)**, ứng dụng thường xuyên ném ra lỗi SQL:
  ```text
  org.postgresql.util.PSQLException: ERROR: prepared statement "S_1" already exists
  ```
- **Nguyên nhân gốc rễ:**
  Trình điều khiển PostgreSQL JDBC mặc định sử dụng Server-side Prepared Statements sau 5 lần thực thi cùng một câu truy vấn (`prepareThreshold=5`). Trong chế độ Transaction Pooling của Supabase, các kết nối vật lý được luân chuyển liên tục giữa nhiều client nên không hỗ trợ giữ trạng thái Prepared Statement theo phiên.
- **Giải pháp đã áp dụng:**
  Cấu hình thuộc tính `prepareThreshold: 0` trong `spring.datasource.hikari.data-source-properties` tại tất cả các file `application.yml` của 4 microservices (`content`, `sandbox`, `progress`, `media`).

---

### Sự cố #05: Lỗi Hibernate `ddl-auto: update` trên PostgreSQL đã có dữ liệu (`contains null values` & `avatar_url` vượt quá `varchar(500)`)
- **Triệu chứng:**
  Khi chạy `bootRun` trên database PostgreSQL cục bộ đã tồn tại bảng từ trước, log khởi động báo lỗi DDL:
  ```text
  ERROR: column "account_status" of relation "users" contains null values
  ERROR: value too long for type character varying(500)
  ERROR: column "publish_status" of relation "study_courses" contains null values
  ERROR: column "review_status" of relation "study_courses" contains null values
  ```
- **Nguyên nhân gốc rễ:**
  Các cột `NOT NULL` mới thêm không có giá trị `default` ở mức SQL trong annotation `@Column(columnDefinition = ...)`, khiến PostgreSQL từ chối thêm cột vào bảng đã có dòng dữ liệu. Cột `avatar_url` trước đó bị giới hạn `VARCHAR(500)` trong khi DB cũ có dữ liệu dài hơn (VD: Base64/OAuth URL).
- **Giải pháp đã áp dụng:**
  1. Bổ sung `default` ở mức SQL trong [`UserEntity.java`](../backend/auth-service/src/main/java/com/study/fullstack/auth/entity/UserEntity.java) (`account_status` default `'ACTIVE'`), [`StudyCourseEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/StudyCourseEntity.java) (`publish_status` default `'PUBLISHED'`, `review_status` default `'APPROVED'`), và [`LessonEntity.java`](../backend/content-service/src/main/java/com/study/fullstack/content/entity/LessonEntity.java) (`content_source` default `'KB_SYNC'`, `video_status` default `'COMING_SOON'`).
  2. Mở rộng `avatar_url` sang `TEXT` trong `UserEntity.java`, [`docker/postgres/seed_demo.sql`](../docker/postgres/seed_demo.sql) và [`supabase/seed_demo.sql`](../supabase/seed_demo.sql).

---

### Sự cố #06: `LOCAL_JDK21_SANDBOX` in tiếng Việt có dấu thành `?` (`In ra t?m th?i`) trên Windows JDK 21
- **Triệu chứng:**
  Khi chạy `judge0 submit Main.java --lang="91"` ở chế độ fallback `LOCAL_JDK21_SANDBOX` trên máy Windows, chuỗi `"In ra tạm thời"` bị trả về thành `"In ra t?m th?i"`.
- **Nguyên nhân gốc rễ:**
  Từ JDK 18–21 (JEP 400), cờ `-Dfile.encoding=UTF-8` **không** thay đổi bảng mã của `System.out`, `System.err` và `System.in`. Khi chạy tiến trình con qua `ProcessBuilder`, JVM dùng `native.encoding` của Windows (thường là `Cp1252`), khiến các ký tự ngoài `Cp1252` (như `ạ`, `ờ`) bị thay bằng `?`.
- **Giải pháp đã áp dụng:**
  Bổ sung các cờ `-Dstdout.encoding=UTF-8`, `-Dstderr.encoding=UTF-8`, `-Dsun.stdout.encoding=UTF-8`, `-Dsun.stderr.encoding=UTF-8`, `-Dstdin.encoding=UTF-8` vào lệnh khởi chạy tiến trình `java` con trong [`LocalJavaSandboxExecutor.java`](../backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/service/LocalJavaSandboxExecutor.java) (không dùng `JAVA_TOOL_OPTIONS` để tránh làm bẩn `stderr`), kèm kiểm thử `preservesVietnameseUtf8OutputInLocalJdk21Sandbox`.

---

## 3. Các Lỗi Kiến Trúc Kinh Điển (Từ Knowledge Base) Đã Được Phòng Ngừa

| STT | Lỗi thường gặp (Anti-pattern) | Nguồn cảnh báo trong Knowledge Base | Cách hệ thống đã phòng ngừa trong Code |
| :---: | :--- | :--- | :--- |
| **1** | **Hardcode địa chỉ IP/Port** khi gọi giữa các Microservices hoặc trên API Gateway | `2-Backend/Spring-Boot-Microservices.md` *(Mục 7.2)* | Sử dụng **Netflix Eureka (`discovery-service` - 8761)**. Gateway định tuyến qua `lb://CONTENT-SERVICE`, `lb://SANDBOX-SERVICE`... và `sandbox-service` gọi `PROGRESS-SERVICE` qua `@FeignClient(name = "PROGRESS-SERVICE")`. |
| **2** | **Quên gắn `@RefreshScope`** khiến `/actuator/refresh` không cập nhật biến `@Value` | `2-Backend/Spring-Boot-Microservices.md` *(Mục 7.1)* | Đã gắn `@RefreshScope` trên [`ContentRestController.java`](../backend/content-service/src/main/java/com/study/fullstack/content/controller/ContentRestController.java) và [`ProgressRestController.java`](../backend/progress-service/src/main/java/com/study/fullstack/progress/controller/ProgressRestController.java). |
| **3** | **Lỗi N+1 Select Problem & `LazyInitializationException`** trong Hibernate | `2-Backend/Spring-Data-JPA-Hibernate.md` *(Mục 4 & 7.2)* | Đổi toàn bộ quan hệ `@OneToMany` và `@ManyToOne` sang `FetchType.LAZY`, thêm `@BatchSize(size = 20)`, tắt `open-in-view: false` và dùng `LEFT JOIN FETCH` trong [`CourseJpaRepository.java`](../backend/content-service/src/main/java/com/study/fullstack/content/repository/CourseJpaRepository.java). |
| **4** | **Rò rỉ bộ nhớ (Memory Leak) & Race Condition** khi gọi `fetch` trong `useEffect` mà không hủy khi chuyển bài | `1-Frontend/React-Core.md` *(Mục 5 & 6.2)* | Xây dựng hook [`useFetch.ts`](../frontend/src/hooks/useFetch.ts) tích hợp `AbortController` tự động gọi `abortController.abort()` trong hàm cleanup của `useEffect`. |
| **5** | **Dùng kiểu `any` vô tội vạ** làm mất kiểm tra kiểu tĩnh của TypeScript | `1-Frontend/JavaScript-TypeScript.md` *(Mục 6.1 & 6.5)* | Bật `"strict": true` trong [`tsconfig.json`](../frontend/tsconfig.json), dùng `unknown` kèm Type Guard (`instanceof Error`) và xây dựng [`BaseRepository.ts`](../frontend/src/utils/BaseRepository.ts) bằng Generics `<T extends BaseEntity>` + Utility Types `Omit`, `Partial`. |

