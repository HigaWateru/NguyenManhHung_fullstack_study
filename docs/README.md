# Tài Liệu Kỹ Thuật Dự Án — Fullstack Study, Lab IDE & AI Mock Interview Platform

Thư mục `docs/` cùng tệp quy ước gốc [`AGENTS.md`](../AGENTS.md) lưu trữ toàn bộ đặc tả yêu cầu phần mềm (SRS), quy ước kỹ thuật, dữ liệu seed & kịch bản QA, hướng dẫn cấu hình key & biến môi trường, danh mục báo lỗi (Error Catalog) và nhật ký thay đổi kiến trúc (Changelog & ADR) của dự án.

## Danh mục tài liệu

1. [**Quy ước Kỹ thuật & Vận hành Dự án (`AGENTS.md`)**](../AGENTS.md)
   - Quy tắc bảo mật & Git (`.gitignore` cho `.env`, `knowledge-base/`, ẩn đề thi), chuẩn Backend (Java 21, Spring Cloud, RFC 7807, JPA N+1, Schema-per-Service), chuẩn Frontend (Architectural Mineral dark craft & vệ sinh UI), ranh giới Judge0 vs DevOps PTY và quy trình kiểm thử bắt buộc.
2. [**Đặc tả Yêu cầu Phần mềm (`SRS.md` — `v2.8.0`)**](./SRS.md)
   - Mô tả tổng quan 5 trụ cột sản phẩm, luồng Onboarding, **Hồ sơ cá nhân (`FR-02C`)**, Khóa ôn (`ROLE`/`LANGUAGE`/`COMPANY_PUBLIC`), Course Player kèm Sidebar Bài ôn, **Judge0 Output Console vs DevOps PTY (`xterm.js` + Sysbox)**, AI Mock Interview RAG và Ngân hàng Đề 3 kênh kèm ER diagram & API contracts.
3. [**Hướng dẫn Dữ liệu Demo & Kịch bản Kiểm thử (`DEMO_SEED_GUIDE.md`)**](./DEMO_SEED_GUIDE.md)
   - Danh sách tài khoản mẫu (`learner`, `fresh.learner`, `hr@vietfin.vn`, `admin`), mã mời `PRIVATE_INVITE`, cách nạp [`seed_demo.sql`](../docker/postgres/seed_demo.sql) cho Docker PostgreSQL (`5433`) / Supabase và 8 kịch bản QA End-to-End.
4. [**Hướng dẫn Cấu hình các Key & Biến Môi trường (`CONFIGURATION_KEYS_GUIDE.md`)**](./CONFIGURATION_KEYS_GUIDE.md)
   - Hướng dẫn từng bước cách lấy và điền các key kết nối **Supabase PostgreSQL Pooler**, **Supabase Storage**, **Spring Cloud Config Server (`8888`)**, **Netflix Eureka (`8761`)** và cấu hình `.env.local` cho **Frontend React + Vite**.
5. [**Báo lỗi, Mã lỗi Chuẩn RFC 7807 & Hướng dẫn Khắc phục Sự cố (`ERROR_CATALOG_AND_TROUBLESHOOTING.md`)**](./ERROR_CATALOG_AND_TROUBLESHOOTING.md)
   - Tổng hợp các lỗi thực tế đã phát sinh trong quá trình xây dựng (Gradle Daemon, GitHub Sync, Supabase Pooler `prepareThreshold=0`), các lỗi kiến trúc kinh điển (Eureka, Config Server `@RefreshScope`, JPA N+1, React Memory Leak) và bảng mã lỗi HTTP RESTful API chuẩn RFC 7807.
6. [**Nhật ký Thay đổi & Quyết định Kiến trúc (`CHANGELOG.md` — `v0.9.0`)**](./CHANGELOG.md)
   - Lịch sử đầy đủ các đợt cập nhật thiết kế và mã nguồn từ `v0.1.0` đến `v0.9.0` kèm Architecture Decision Records (ADR #01 đến #09).
