# Tài Liệu Kỹ Thuật Dự Án — Fullstack Study & Lab IDE

Thư mục `docs/` lưu trữ toàn bộ tài liệu đặc tả yêu cầu phần mềm (SRS), hướng dẫn cấu hình key & biến môi trường, danh mục báo lỗi & hướng dẫn xử lý sự cố (Error Catalog & Troubleshooting), cùng nhật ký thay đổi kiến trúc (Changelog & ADR) của dự án.

## Danh mục tài liệu

1. [**Hướng dẫn Cấu hình các Key & Biến Môi trường (`CONFIGURATION_KEYS_GUIDE.md`)**](./CONFIGURATION_KEYS_GUIDE.md)
   - Hướng dẫn từng bước cách lấy và điền các key kết nối **Supabase PostgreSQL Pooler**, **Supabase Storage**, **Spring Cloud Config Server (`8888`)**, **Netflix Eureka (`8761`)** và cấu hình `.env.local` cho **Frontend React + Vite**.
2. [**Đặc tả Yêu cầu Phần mềm (`SRS.md`)**](./SRS.md)
   - Mô tả tổng quan sản phẩm, kiến trúc Split-Workspace, 7 chuyên đề từ `Knowledge Base`, yêu cầu chức năng (Functional Requirements kèm User Stories & Gherkin Acceptance Criteria), yêu cầu phi chức năng (NFR), thiết kế RESTful API và mô hình cơ sở dữ liệu Supabase Schema-per-Service.
3. [**Báo lỗi, Mã lỗi Chuẩn RFC 7807 & Hướng dẫn Khắc phục Sự cố (`ERROR_CATALOG_AND_TROUBLESHOOTING.md`)**](./ERROR_CATALOG_AND_TROUBLESHOOTING.md)
   - Tổng hợp các lỗi thực tế đã phát sinh trong quá trình xây dựng (Gradle Daemon, GitHub Sync, Supabase Pooler `prepareThreshold=0`), các lỗi kiến trúc kinh điển (Eureka, Config Server `@RefreshScope`, JPA N+1, React Memory Leak) và bảng mã lỗi HTTP RESTful API chuẩn RFC 7807.
4. [**Nhật ký Thay đổi & Quyết định Kiến trúc (`CHANGELOG.md`)**](./CHANGELOG.md)
   - Lịch sử các đợt cập nhật thiết kế và mã nguồn từ phiên bản ý tưởng ban đầu (`v0.1.0`), tích hợp Supabase + Gradle (`v0.2.0`), cho đến tích hợp Netflix Eureka + Spring Cloud Ecosystem + 7 chuyên đề Knowledge Base (`v0.3.0`).
