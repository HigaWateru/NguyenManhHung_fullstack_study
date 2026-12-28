CREATE SCHEMA IF NOT EXISTS content;

CREATE TABLE IF NOT EXISTS content.tracks (
    id VARCHAR(64) PRIMARY KEY,
    slug VARCHAR(120) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    order_index INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS content.courses (
    id VARCHAR(64) PRIMARY KEY,
    track_slug VARCHAR(120) NOT NULL,
    slug VARCHAR(120) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    level VARCHAR(64) NOT NULL,
    summary TEXT,
    tags VARCHAR(500),
    order_index INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS content.lessons (
    id VARCHAR(64) PRIMARY KEY,
    course_slug VARCHAR(120) NOT NULL,
    module_title VARCHAR(255) NOT NULL,
    slug VARCHAR(150) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    duration_minutes INT NOT NULL DEFAULT 25,
    video_status VARCHAR(64) NOT NULL DEFAULT 'COMING_SOON',
    video_url VARCHAR(500),
    source_path VARCHAR(500),
    reading_markdown TEXT NOT NULL,
    lab_environment VARCHAR(64) NOT NULL,
    lab_instructions TEXT NOT NULL,
    starter_files_json TEXT NOT NULL,
    quiz_json TEXT NOT NULL,
    order_index INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS content.kb_sync_documents (
    lesson_slug VARCHAR(150) PRIMARY KEY,
    source_path VARCHAR(500) NOT NULL,
    format VARCHAR(16) NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    content_source VARCHAR(32) NOT NULL DEFAULT 'KB_SYNC',
    title VARCHAR(255),
    chunk_count INT NOT NULL DEFAULT 0,
    last_commit_sha VARCHAR(64),
    last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content.sync_logs (
    id VARCHAR(64) PRIMARY KEY,
    trigger_source VARCHAR(32) NOT NULL,
    commit_sha VARCHAR(64),
    source_label VARCHAR(300),
    added_count INT NOT NULL DEFAULT 0,
    updated_count INT NOT NULL DEFAULT 0,
    unchanged_count INT NOT NULL DEFAULT 0,
    skipped_admin_count INT NOT NULL DEFAULT 0,
    indexed_chunks INT NOT NULL DEFAULT 0,
    synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content.kb_chunks (
    id VARCHAR(180) PRIMARY KEY,
    lesson_slug VARCHAR(150) NOT NULL,
    course_slug VARCHAR(120) NOT NULL,
    lesson_title VARCHAR(255) NOT NULL,
    section_heading VARCHAR(255) NOT NULL,
    source_path VARCHAR(500),
    chunk_index INT NOT NULL DEFAULT 0,
    content TEXT NOT NULL,
    content_hash VARCHAR(64) NOT NULL,
    embedding_json TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kb_chunks_lesson_slug ON content.kb_chunks (lesson_slug);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_course_slug ON content.kb_chunks (course_slug);

