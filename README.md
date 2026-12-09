# Fullstack Study & Lab IDE Platform

Nền tảng tự học, tự ôn tập và thực hành code Fullstack tích hợp **Bài đọc (7 Chuyên đề Knowledge Base)**, **Video (chờ bổ sung nguồn)** và **Web IDE + Integrated Terminal giống VSCode**, được xây dựng bằng chính các kiến thức và mẫu kiến trúc trong kho [`HigaWateru/docx-readme-onlyread/Knowledge Base`](https://github.com/HigaWateru/docx-readme-onlyread/tree/main/Knowledge%20Base).

## 1. Áp dụng Kiến thức từ Knowledge Base vào Hệ thống

### ☕ Backend Engineering (`Knowledge Base/2-Backend` & `4-System-Design`)
- **Spring Cloud Config Server (`config-server` - Port `8888`):** Quản lý tập trung cấu hình (`@EnableConfigServer`) kết hợp **`@RefreshScope`** và `/actuator/refresh` để nạp lại cấu hình động mà không cần restart service.
- **Netflix Eureka Service Discovery (`discovery-service` - Port `8761`):** Máy chủ danh bạ trung tâm (`@EnableEurekaServer`) quản lý địa chỉ IP:Port và Heartbeat của toàn bộ microservices (`prefer-ip-address: true`).
- **Spring Cloud Gateway (`gateway-service` - Port `8080`):** Cổng định tuyến Reactive Non-blocking (Netty) sử dụng tiền tố **`lb://SERVICE-NAME`** để cân bằng tải động qua Eureka.
- **Declarative REST Client (`OpenFeign`) + `Resilience4j Circuit Breaker`:** `sandbox-service` gọi sang `progress-service` qua [`ProgressServiceClient.java`](./backend/sandbox-service/src/main/java/com/study/fullstack/sandbox/client/ProgressServiceClient.java) (`@FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressClientFallbackFactory.class)`) để tự động ngắt mạch (`OPEN`) và trả về Fallback khi dịch vụ đích quá tải.
- **JPA & Hibernate Optimization (`Spring-Data-JPA-Hibernate.md`):**
  - Sử dụng `@DynamicUpdate`, `FetchType.LAZY`, `@BatchSize(size = 20)` và helper methods đồng bộ quan hệ 2 chiều trong [`CourseEntity.java`](./backend/content-service/src/main/java/com/study/fullstack/content/entity/CourseEntity.java).
  - Giải quyết triệt để lỗi **N+1 Select Problem** bằng `LEFT JOIN FETCH` trong [`CourseJpaRepository.java`](./backend/content-service/src/main/java/com/study/fullstack/content/repository/CourseJpaRepository.java).
  - Tách biệt dữ liệu trên **Supabase PostgreSQL** theo mô hình **Schema-per-Service** (`content`, `sandbox`, `progress`, `media`).

### 🎨 Frontend Architecture (`Knowledge Base/1-Frontend`)
- **React Core & Fiber Optimization (`React-Core.md`):**
  - Custom Hook [`useFetch.ts`](./frontend/src/hooks/useFetch.ts) tích hợp bộ nhớ đệm RAM (`apiCache`), `useRef` và `AbortController` trong cleanup của `useEffect`.
  - Áp dụng `React.memo`, `useCallback`, `useMemo` và Concurrent Mode (`useTransition`) trong [`App.tsx`](./frontend/src/App.tsx).
- **TypeScript Generics & Utility Types (`JavaScript-TypeScript.md`):**
  - Xây dựng [`BaseRepository.ts`](./frontend/src/utils/BaseRepository.ts) sử dụng Generics `<T extends BaseEntity>` cùng Utility Types `Omit<T, K>` và `Partial<T>`.

## 2. Thứ tự khởi chạy Hệ sinh thái Microservices (Gradle)

```powershell
cd backend

# 1. Khởi chạy Config Server (Port 8888) & Eureka Server (Port 8761)
.\gradlew.bat :config-server:bootRun
.\gradlew.bat :discovery-service:bootRun

# 2. Khởi chạy các Core Microservices (Tự động đăng ký vào Eureka 8761)
.\gradlew.bat :content-service:bootRun
.\gradlew.bat :sandbox-service:bootRun
.\gradlew.bat :progress-service:bootRun
.\gradlew.bat :media-service:bootRun

# 3. Khởi chạy API Gateway (Port 8080 - Định tuyến lb:// qua Eureka)
.\gradlew.bat :gateway-service:bootRun
```

## 3. Khởi chạy Giao diện Học tập & Web IDE (React + TypeScript)

```powershell
cd frontend
npm install
npm run dev
```
- Mở trình duyệt tại `http://localhost:5173`.
- Mở bảng điều khiển **Netflix Eureka Dashboard** tại `http://localhost:8761`.
