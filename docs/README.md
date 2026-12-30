# Tài Liệu Kỹ Thuật Dự Án — Fullstack Study, Lab IDE & AI Mock Interview Platform

Thư mục `docs/` cùng tệp quy ước gốc [`AGENTS.md`](../AGENTS.md) lưu trữ toàn bộ kế hoạch chức năng, đặc tả yêu cầu phần mềm (SRS), quy ước kỹ thuật, dữ liệu seed & kịch bản QA, hướng dẫn cấu hình key & biến môi trường, danh mục báo lỗi (Error Catalog) và nhật ký thay đổi kiến trúc (Changelog & ADR) của dự án.

## Danh mục tài liệu

1. [**Quy ước Kỹ thuật & Vận hành Dự án (`AGENTS.md`)**](../AGENTS.md)
   - Quy tắc bảo mật & Git (`.gitignore` cho `.env`, `knowledge-base/`, ẩn đề thi), chuẩn Backend (Java 21, Spring Cloud, RFC 7807, JPA N+1, Schema-per-Service), chuẩn Frontend (Architectural Mineral dark craft & vệ sinh UI), ranh giới Judge0 vs DevOps PTY và quy trình kiểm thử bắt buộc.
2. [**Kế hoạch Dự án Theo Chức năng & Đánh giá Tiến độ (`PROJECT_PLAN.md`)**](./PROJECT_PLAN.md)
   - Phân rã **10 phân hệ chức năng** (bao gồm **Cổng Nhà tuyển dụng `frontend/src/recruiter/`**, **Gợi ý IDE 3 cấp độ** và Demo **Diễn đàn Thảo luận Cộng đồng `FR-29`**), **Ma trận Chức năng theo 3 Vai trò**, bảng **Điểm hay / Điểm dở**, xếp hạng **ưu tiên `P0`–`P3`**, tỷ lệ hoàn thành chi tiết và lộ trình 6 giai đoạn tiếp theo.
3. [**Đặc tả Yêu cầu Phần mềm (`SRS.md` — `v2.19.0`)**](./SRS.md)
   - Mô tả tổng quan 5 trụ cột sản phẩm, luồng Onboarding, Hồ sơ cá nhân (`FR-02C` với Cloudinary CDN), Khóa ôn (`ROLE`/`LANGUAGE`/`COMPANY_PUBLIC`), Course Player kèm Sidebar Bài ôn kéo giãn (`260px–480px`), Judge0 vs DevOps PTY (`xterm.js` + Sysbox), Cổng Quản trị `frontend/src/admin/` & Cổng Tuyển dụng `frontend/src/recruiter/` hợp nhất trên `:5173`, AI Mock Interview RAG, **Đánh giá Level Thực tế & Phù hợp Công ty cá nhân (`FR-18B`)**, Ngân hàng Đề 3 kênh, **Diễn đàn Thảo luận Cộng đồng (`FR-29` — cột Bình luận của cá nhân)**, **Trung tâm Thông báo kiểu Facebook (`FR-30` Demo UI)** và bảng **Ưu tiên `P0`–`P3`**.
4. [**Hướng dẫn Dữ liệu Demo & Kịch bản Kiểm thử (`DEMO_SEED_GUIDE.md`)**](./DEMO_SEED_GUIDE.md)
   - Danh sách tài khoản mẫu (`learner`, `fresh.learner`, `hr@vietfin.vn`, `admin`), mã mời `PRIVATE_INVITE`, cách nạp [`seed_demo.sql`](../docker/postgres/seed_demo.sql) cho Docker PostgreSQL (`5433`) / Supabase và 9 kịch bản QA End-to-End.
5. [**Hướng dẫn Cấu hình các Key & Biến Môi trường (`CONFIGURATION_KEYS_GUIDE.md`)**](./CONFIGURATION_KEYS_GUIDE.md)
   - Hướng dẫn từng bước cách lấy và điền các key kết nối **Supabase PostgreSQL Pooler**, **Cloudinary CDN**, **OAuth2 (Google / GitHub)**, **Spring Cloud Config Server (`8888`)**, **Netflix Eureka (`8761`)** và cấu hình `.env` / `frontend/.env.example`.
6. [**Báo lỗi, Mã lỗi Chuẩn RFC 7807 & Hướng dẫn Khắc phục Sự cố (`ERROR_CATALOG_AND_TROUBLESHOOTING.md`)**](./ERROR_CATALOG_AND_TROUBLESHOOTING.md)
   - Tổng hợp các lỗi thực tế đã phát sinh trong quá trình xây dựng (Gradle Daemon, GitHub Sync, Supabase Pooler `prepareThreshold=0`), các lỗi kiến trúc kinh điển (Eureka, Config Server `@RefreshScope`, JPA N+1, React Memory Leak) và bảng mã lỗi HTTP RESTful API chuẩn RFC 7807.
7. [**Nhật ký Thay đổi & Quyết định Kiến trúc (`CHANGELOG.md` — `v0.30.0`)**](./CHANGELOG.md)
   - Lịch sử đầy đủ các đợt cập nhật thiết kế và mã nguồn từ `v0.1.0` đến `v0.30.0` kèm Architecture Decision Records (ADR #01 đến #33).
8. [**Sơ đồ Trực quan & Đồ thị Phụ thuộc (`graphify/PROJECT_SCHEMA.md` — `Graphify`)**](./graphify/PROJECT_SCHEMA.md)
   - Biểu đồ kiến trúc Microservices, đồ thị trọng số phụ thuộc mã nguồn từ Graphify (`2,187` nodes, `5,344` edges, `102` communities tại commit `c183bad`), lược đồ DB 6 schemas (`auth`, `content`, `sandbox`, `progress`, `media`, `interview`), luồng tuần tự RS256 / Judge0 và bản HTML tương tác tại [`graphify/project_schema.html`](./graphify/project_schema.html).
