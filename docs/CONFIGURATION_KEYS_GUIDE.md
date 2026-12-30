# Hướng Dẫn Cấu Hình Các Key & Biến Môi Trường Cần Thiết

Tài liệu này hướng dẫn chi tiết cách lấy và cấu hình toàn bộ các **Key / Biến môi trường (Environment Variables)** cho cả **Backend (Spring Boot + Spring Cloud + Gradle)**, **Database & Storage (Supabase)** và **Frontend (React + TypeScript + Vite)**.

> [!TIP]
> **Chạy thử ngay không cần Key:** Mặc định, tất cả các Microservices đều đã có cấu hình dự phòng (Fallback về In-memory PostgreSQL mode và `localhost`) nên bạn có thể chạy thử ngay lập tức. Khi muốn lưu dữ liệu thật lên **Supabase Cloud**, bạn chỉ cần điền các key theo hướng dẫn bên dưới.

---

## 1. Bảng Tra Cứu Nhanh Toàn Bộ Các Key

| Tên Biến (Key) | Nơi sử dụng | Giá trị mặc định (Local Dev) | Mô tả & Mục đích |
| :--- | :--- | :--- | :--- |
| `SUPABASE_DB_URL` | `content`, `sandbox`, `progress`, `media` | `jdbc:h2:mem:...;MODE=PostgreSQL` | Chuỗi kết nối JDBC tới Supabase PostgreSQL. |
| `SUPABASE_DB_USER` | `content`, `sandbox`, `progress`, `media` | `sa` | Tên user database trên Supabase (`postgres.<project-ref>`). |
| `SUPABASE_DB_PASSWORD` | `content`, `sandbox`, `progress`, `media` | *(rỗng)* | Mật khẩu database bạn đặt khi tạo project Supabase. |
| `SUPABASE_STORAGE_ENDPOINT` | `media-service` | `https://your-project.supabase.co/storage/v1` | Endpoint lưu trữ video bài giảng trên Supabase Storage. |
| `SUPABASE_SERVICE_ROLE_KEY` | `media-service` | *(tùy chọn)* | Secret key dùng để ký Presigned URL tải/phát video từ bucket riêng tư. |
| `CLOUDINARY_CLOUD_NAME` | `auth-service` | *(bắt buộc để upload ảnh)* | Tên Cloud trên **Cloudinary** nơi lưu trữ ảnh đại diện người dùng (`avatar_url`). |
| `CLOUDINARY_API_KEY` | `auth-service` | *(bắt buộc cho Signed Upload)* | API Key lấy trong Cloudinary Dashboard → Settings → API Keys. |
| `CLOUDINARY_API_SECRET` | `auth-service` | *(bắt buộc cho Signed Upload)* | API Secret dùng ký SHA-1 upload/xóa ảnh an toàn từ Backend (không lộ ra Frontend). |
| `CLOUDINARY_UPLOAD_PRESET` | `auth-service` | *(tùy chọn)* | Tên Unsigned Upload Preset nếu không dùng `CLOUDINARY_API_SECRET`. |
| `CLOUDINARY_AVATAR_FOLDER` | `auth-service` | `fullstack-study/avatars` | Thư mục chứa ảnh avatar trên Cloudinary Media Library. |
| `SUPABASE_JWT_SECRET` | `gateway-service` | *(tùy chọn)* | Khóa bí mật để xác thực JWT Token của người dùng từ Supabase Auth. |
| `EUREKA_SERVER_URL` | Mọi Microservices | `http://localhost:8761/eureka/` | Địa chỉ máy chủ **Netflix Eureka Registry** (`discovery-service`). |
| `CONFIG_SERVER_URL` | `content`, `sandbox`, `progress`, `media` | `http://localhost:8888` | Địa chỉ máy chủ **Spring Cloud Config Server** (`config-server`). |
| `GITHUB_TOKEN` | `content-service` | *(không bắt buộc)* | Personal Access Token nếu sau này bạn chuyển repo `docx-readme-onlyread` sang chế độ Private. |
| `VITE_GATEWAY_API_URL` | `frontend/` | `http://localhost:8080/api/v1` | Địa chỉ **Spring Cloud Gateway** mà React gọi tới. |

---

## 2. Hướng Dẫn Lấy Key Trên Supabase Dashboard

### Bước 1: Tạo 4 Schema cho các Microservices trên Supabase
1. Đăng nhập vào [Supabase Dashboard](https://supabase.com/dashboard) và mở Project của bạn.
2. Ở thanh menu bên trái, chọn **SQL Editor** $\rightarrow$ **New query**.
3. Dán toàn bộ nội dung file [`supabase/init_schemas.sql`](../supabase/init_schemas.sql) vào và nhấn **Run** để khởi tạo 4 schema: `content`, `sandbox`, `progress`, `media`.

### Bước 2: Lấy thông tin kết nối Database (`SUPABASE_DB_*`)
1. Trên thanh đỉnh của Supabase Dashboard, nhấn nút **Connect** (hoặc vào **Project Settings** $\rightarrow$ **Database**).
2. Chọn tab **JDBC** (hoặc xem mục **Connection pooling / Session pooler**):
   - **Host:** `aws-0-<region>.pooler.supabase.com`
   - **Port:** `5432` (Session mode) hoặc `6543` (Transaction mode)
   - **User:** `postgres.<project-ref>` (ví dụ: `postgres.abcdefghijklmnop`)
   - **Password:** Mật khẩu database bạn đã đặt lúc tạo project (nếu quên, vào **Project Settings** $\rightarrow$ **Database** $\rightarrow$ **Reset database password**).
3. Ghép thành chuỗi `SUPABASE_DB_URL` (lưu ý luôn giữ tham số `?prepareThreshold=0` để tránh lỗi xung đột PreparedStatement trên Pooler):
   ```properties
   SUPABASE_DB_URL=jdbc:postgresql://aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?prepareThreshold=0
   SUPABASE_DB_USER=postgres.abcdefghijklmnop
   SUPABASE_DB_PASSWORD=MatKhauDatabaseCuaBan
   ```

### Bước 3: Lấy Key cho Supabase Storage & Auth (Khi bổ sung nguồn Video & Đăng nhập)
1. Vào **Project Settings** (biểu tượng bánh răng) $\rightarrow$ chọn **API**:
   - **Project URL:** Dùng để ghép `SUPABASE_STORAGE_ENDPOINT=https://<project-ref>.supabase.co/storage/v1`
   - **Project API Keys:**
     - `anon` `public`: Dùng cho Frontend (`VITE_SUPABASE_ANON_KEY`) nếu cần gọi trực tiếp Supabase SDK.
     - `service_role` `secret`: Dùng cho Backend `media-service` (`SUPABASE_SERVICE_ROLE_KEY`). **Tuyệt đối không lộ key này ở phía Frontend.**
   - **JWT Settings $\rightarrow$ JWT Secret:** Dùng cho `SUPABASE_JWT_SECRET` khi bật xác thực JWT trên `gateway-service`.
2. Để chuẩn bị chỗ chứa Video sau này: Vào mục **Storage** ở menu trái $\rightarrow$ nhấn **New bucket** $\rightarrow$ đặt tên là `course-videos`.

---

## 2B. Hướng Dẫn Cấu Hình Cloudinary CDN Cho Ảnh Đại Diện (User Avatars)

Hệ thống đã chuyển từ lưu chuỗi Base64 trong PostgreSQL sang lưu trữ ảnh trên **Cloudinary CDN** và chỉ lưu đường dẫn `secure_url` (`VARCHAR(500)`) cùng `avatar_public_id` vào bảng `auth.users`:

1. Đăng nhập [Cloudinary Console](https://console.cloudinary.com/) $\rightarrow$ vào **Settings** (bánh răng) $\rightarrow$ **API Keys**.
2. Sao chép `Cloud Name`, `API Key`, `API Secret` vào file `.env` tại thư mục gốc dự án:
   ```dotenv
   CLOUDINARY_CLOUD_NAME=your-cloud-name
   CLOUDINARY_API_KEY=your-api-key
   CLOUDINARY_API_SECRET=your-api-secret
   CLOUDINARY_AVATAR_FOLDER=fullstack-study/avatars
   ```
3. *(Tùy chọn Unsigned Mode)* Nếu muốn dùng Upload Preset không cần ký secret, vào **Settings $\rightarrow$ Upload $\rightarrow$ Upload presets** tạo preset chế độ **Unsigned** rồi điền `CLOUDINARY_UPLOAD_PRESET=<preset-name>` (lưu ý xóa ảnh cũ chỉ hoạt động khi có `CLOUDINARY_API_KEY` & `CLOUDINARY_API_SECRET`).
4. Khi chạy Backend bằng `.\scripts\start-backend-dev.ps1`, script sẽ tự động nạp các biến `CLOUDINARY_*` từ `.env`.

---

## 3. Cách Điền Key Vào Hệ Thống Backend (Spring Cloud & Gradle)

Vì hệ thống đã có **Spring Cloud Config Server (`config-server` - Port `8888`)**, bạn có **2 cách** rất tiện lợi để cấu hình mà không phải sửa từng service một:

### Cách 1: Cấu hình tập trung trong `config-server` (Khuyên dùng khi chạy Local)
Mở file [`backend/config-server/src/main/resources/config-repo/application.yml`](../backend/config-server/src/main/resources/config-repo/application.yml) và thêm khối `spring.datasource` dùng chung cho toàn bộ các microservice:

```yaml
spring:
  datasource:
    url: jdbc:postgresql://aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?prepareThreshold=0
    username: postgres.your-project-ref
    password: your-supabase-db-password

eureka:
  client:
    service-url:
      defaultZone: http://localhost:8761/eureka/
```
*(Khi `config-server` chạy ở cổng `8888`, cả 4 service `content`, `sandbox`, `progress`, `media` sẽ tự động kéo cấu hình này về mà vẫn giữ nguyên `default_schema` riêng của từng service!)*

### Cách 2: Nạp qua Biến Môi Trường trên PowerShell (Hoặc IDE Run Configuration)
Trước khi chạy lệnh `.\gradlew.bat`, bạn có thể nạp biến môi trường trong cửa sổ PowerShell:

```powershell
$env:SUPABASE_DB_URL="jdbc:postgresql://aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres?prepareThreshold=0"
$env:SUPABASE_DB_USER="postgres.your-project-ref"
$env:SUPABASE_DB_PASSWORD="your-supabase-db-password"
$env:EUREKA_SERVER_URL="http://localhost:8761/eureka/"
$env:CONFIG_SERVER_URL="http://localhost:8888"

# Sau đó khởi chạy service trong cùng cửa sổ PowerShell
cd backend
.\gradlew.bat :content-service:bootRun
```

---

## 4. Cách Cấu Hình Cho Frontend (`frontend/.env.local`)

Tạo một file mới tên là `.env.local` nằm trong thư mục `frontend/` (`d:\code\fullstack\fullstack study project\frontend\.env.local`) với nội dung sau:

```dotenv
# Cổng vào duy nhất qua Spring Cloud Gateway (định tuyến lb:// qua Eureka)
VITE_GATEWAY_API_URL=http://localhost:8080/api/v1

# Các cổng fallback trực tiếp khi bạn chỉ bật 1 service lẻ để debug
VITE_CONTENT_API_URL=http://localhost:8081/api/v1
VITE_SANDBOX_API_URL=http://localhost:8082/api/v1
VITE_PROGRESS_API_URL=http://localhost:8083/api/v1
VITE_MEDIA_API_URL=http://localhost:8084/api/v1
```

---

## 5. Danh Sách Kiểm Tra (Checklist) Trước Khi Khởi Chạy Toàn Hệ Thống

1. **Đã chạy SQL tạo 4 schema trên Supabase:** Chạy [`supabase/init_schemas.sql`](../supabase/init_schemas.sql) trong Supabase SQL Editor (`content`, `sandbox`, `progress`, `media`).
2. **Khởi động đúng thứ tự hạ tầng Spring Cloud:**
   - **Bước 1:** Bật `config-server` (Port `8888`) và `discovery-service` (Eureka Server - Port `8761`).
   - **Bước 2:** Bật các service nghiệp vụ (`content-service` `8081`, `sandbox-service` `8082`, `progress-service` `8083`, `media-service` `8084`).
   - **Bước 3:** Bật `gateway-service` (Port `8080`) và kiểm tra tại `http://localhost:8761` xem toàn bộ các service đã hiện trạng thái **`UP`** trên bảng điều khiển Eureka chưa.
   - **Bước 4:** Chạy `npm run dev` trong thư mục `frontend/` và truy cập `http://localhost:5173`. Khi kết nối thành công với Gateway + Eureka, huy hiệu góc phải trên cùng của web sẽ chuyển sang màu xanh lá: **`● Eureka + Gateway Live`**.

---

## 6. Cấu Hình Combo 2: Giọng Nói Cục Bộ Docker (`Faster-Whisper` + `Piper TTS`) & AI `Google Gemini 2.5 Flash`

Mô hình lai tối ưu máy cá nhân và miễn phí 100%:
- **Toàn bộ tác vụ AI** (hội thoại phỏng vấn 6 bước, chấm Rubric JSON, phân tích code IDE, giải thích `FR-18B` & embeddings ngữ nghĩa) chạy qua **Google AI API (`gemini-2.5-flash` + `text-embedding-004`)**, **không cần cài Ollama hay GPU local**.
- **Xử lý giọng nói (STT & TTS)** chạy cục bộ bằng Docker (`--profile ai-local`): **`Faster-Whisper`** (`:8000`) và **`Piper TTS`** (`:8002`).

### Bước 1: Điền `GEMINI_API_KEY` trong `.env`
```dotenv
AI_PROVIDER=gemini
GEMINI_API_KEY=AIzaSy...
GEMINI_CHAT_MODEL=gemini-2.5-flash
GEMINI_EMBEDDING_MODEL=text-embedding-004

WHISPER_STT_PORT=8000
WHISPER_STT_BASE_URL=http://localhost:8000
WHISPER_STT_MODEL=Systran/faster-whisper-small

PIPER_TTS_PORT=8002
PIPER_TTS_BASE_URL=http://localhost:8002
PIPER_TTS_VOICE_VI=vi_VN-vais1000-medium
PIPER_TTS_VOICE_EN=en_US-lessac-medium
```

### Bước 2: Khởi chạy dịch vụ giọng nói cục bộ
```powershell
.\scripts\init-local-ai.ps1
```
*(Tương đương `docker compose --profile ai-local up -d --build`. Piper TTS tự tải giọng `vi_VN-vais1000-medium` & `en_US-lessac-medium` ở lần đọc đầu tiên vào volume `piper_voices`.)*

### Bước 3: Kiểm tra trạng thái trên giao diện
Mở tab **Phỏng vấn AI**, dải trạng thái đầu trang sẽ hiển thị xanh cho:
- `gemini-2.5-flash: Sẵn sàng`
- `Faster-Whisper STT: Sẵn sàng`
- `Piper TTS: Sẵn sàng`

*(Nếu chưa bật Docker hoặc chưa nạp key, hệ thống tự động chuyển sang bộ RAG nội bộ và giọng nói trình duyệt để bạn vẫn thao tác bình thường.)*

