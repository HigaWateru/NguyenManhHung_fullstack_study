-- ============================================================================
-- SUPABASE POSTGRESQL INITIALIZATION SCRIPT (v2.3.0)
-- Chạy script này trong Supabase SQL Editor để tạo pgvector + 6 schemas
-- tách biệt cho từng Microservice theo mô hình Schema-per-Service.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS content;
CREATE SCHEMA IF NOT EXISTS sandbox;
CREATE SCHEMA IF NOT EXISTS progress;
CREATE SCHEMA IF NOT EXISTS media;
CREATE SCHEMA IF NOT EXISTS interview;

-- Cấp quyền cho role postgres / service_role trên các schema
GRANT ALL ON SCHEMA auth TO postgres, service_role;
GRANT ALL ON SCHEMA content TO postgres, service_role;
GRANT ALL ON SCHEMA sandbox TO postgres, service_role;
GRANT ALL ON SCHEMA progress TO postgres, service_role;
GRANT ALL ON SCHEMA media TO postgres, service_role;
GRANT ALL ON SCHEMA interview TO postgres, service_role;
