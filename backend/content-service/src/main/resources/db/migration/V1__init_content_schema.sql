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

