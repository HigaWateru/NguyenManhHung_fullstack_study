-- ============================================================================
-- LOCAL DOCKER POSTGRESQL + PGVECTOR INITIALIZATION SCRIPT
-- Tự động chạy 1 lần khi container `fullstack-postgres-pgvector` khởi tạo DB.
-- Tạo sẵn extension pgvector + 6 schemas theo mô hình Schema-per-Service.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS content;
CREATE SCHEMA IF NOT EXISTS sandbox;
CREATE SCHEMA IF NOT EXISTS progress;
CREATE SCHEMA IF NOT EXISTS media;
CREATE SCHEMA IF NOT EXISTS interview;

GRANT ALL PRIVILEGES ON SCHEMA auth TO postgres;
GRANT ALL PRIVILEGES ON SCHEMA content TO postgres;
GRANT ALL PRIVILEGES ON SCHEMA sandbox TO postgres;
GRANT ALL PRIVILEGES ON SCHEMA progress TO postgres;
GRANT ALL PRIVILEGES ON SCHEMA media TO postgres;
GRANT ALL PRIVILEGES ON SCHEMA interview TO postgres;
