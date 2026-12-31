-- ============================================================================
-- FULLSTACK STUDY, LAB IDE & AI MOCK INTERVIEW PLATFORM - DEMO SEED DATA (v2.7.0)
-- ============================================================================
-- Chay duoc tren ca Docker PostgreSQL 17 (:5433) va Supabase SQL Editor.
-- An toan chay lai nhieu lan (Idempotent: CREATE IF NOT EXISTS + ON CONFLICT DO NOTHING).
--
-- Tai khoan mau (mat khau duoc bam bang BCrypt cost 10 qua pgcrypto):
--   1. learner@fullstack.local       / Study@2026      (ROLE_LEARNER - Da xong Onboarding)
--   2. fresh.learner@fullstack.local / Study@2026      (ROLE_LEARNER - Test Onboarding lan dau)
--   3. hr@vietfin.vn                 / Recruiter@2026  (ROLE_RECRUITER - VietFin Tech VERIFIED)
--   4. admin@fullstack.local         / Admin@2026      (ROLE_ADMIN - Quan tri he thong)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS content;
CREATE SCHEMA IF NOT EXISTS sandbox;
CREATE SCHEMA IF NOT EXISTS progress;
CREATE SCHEMA IF NOT EXISTS media;
CREATE SCHEMA IF NOT EXISTS interview;

-- ============================================================================
-- 1. SCHEMA AUTH (Users, Companies, Learner Onboarding Preferences)
-- ============================================================================

CREATE TABLE IF NOT EXISTS auth.users (
    id UUID PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    full_name VARCHAR(150) NOT NULL,
    avatar_url VARCHAR(500),
    avatar_public_id VARCHAR(255),
    headline VARCHAR(200),
    bio VARCHAR(1000),
    github_url VARCHAR(300),
    linkedin_url VARCHAR(300),
    role VARCHAR(40) NOT NULL DEFAULT 'ROLE_LEARNER',
    company_name VARCHAR(200),
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    failed_login_attempts INT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS avatar_public_id VARCHAR(255);
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS headline VARCHAR(200);
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS bio VARCHAR(1000);
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS github_url VARCHAR(300);
ALTER TABLE auth.users ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR(300);
ALTER TABLE auth.users ALTER COLUMN avatar_url TYPE VARCHAR(500);

CREATE TABLE IF NOT EXISTS auth.companies (
    id UUID PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    domain VARCHAR(150) NOT NULL,
    logo_url VARCHAR(500),
    verification_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    owner_user_id UUID REFERENCES auth.users(id),
    verified_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth.learner_preferences (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    target_role VARCHAR(80) NOT NULL,
    preferred_languages JSONB NOT NULL,
    target_level VARCHAR(40) NOT NULL,
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO auth.users (id, email, password_hash, full_name, role, company_name, email_verified)
VALUES
    ('11111111-1111-1111-1111-111111111101', 'learner@fullstack.local',
     crypt('Study@2026', gen_salt('bf', 10)), 'Nguyễn Minh Anh', 'ROLE_LEARNER', NULL, TRUE),
    ('11111111-1111-1111-1111-111111111102', 'fresh.learner@fullstack.local',
     crypt('Study@2026', gen_salt('bf', 10)), 'Phạm Gia Huy', 'ROLE_LEARNER', NULL, TRUE),
    ('11111111-1111-1111-1111-111111111103', 'hr@vietfin.vn',
     crypt('Recruiter@2026', gen_salt('bf', 10)), 'Trần Thu Hà', 'ROLE_RECRUITER', 'VietFin Tech', TRUE),
    ('11111111-1111-1111-1111-111111111104', 'admin@fullstack.local',
     crypt('Admin@2026', gen_salt('bf', 10)), 'Lê Quốc Quản', 'ROLE_ADMIN', NULL, TRUE)
ON CONFLICT (email) DO NOTHING;

INSERT INTO auth.companies (id, name, domain, verification_status, owner_user_id, verified_at)
VALUES
    ('22222222-2222-2222-2222-222222222201', 'VietFin Tech', 'vietfin.vn', 'VERIFIED',
     '11111111-1111-1111-1111-111111111103', NOW()),
    ('22222222-2222-2222-2222-222222222202', 'CloudScale Labs', 'cloudscale.io', 'VERIFIED',
     '11111111-1111-1111-1111-111111111103', NOW()),
    ('22222222-2222-2222-2222-222222222203', 'ApexPay Securities', 'apexpay.vn', 'VERIFIED',
     '11111111-1111-1111-1111-111111111103', NOW()),
    ('22222222-2222-2222-2222-222222222204', 'NovaCommerce', 'novacommerce.dev', 'PENDING',
     '11111111-1111-1111-1111-111111111103', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO auth.learner_preferences (user_id, target_role, preferred_languages, target_level, onboarding_completed)
VALUES
    ('11111111-1111-1111-1111-111111111101', 'Fullstack Engineer',
     '["Java 21", "TypeScript", "PostgreSQL SQL"]'::jsonb, 'Middle', TRUE),
    ('11111111-1111-1111-1111-111111111102', 'Backend Engineer',
     '["Java 21"]'::jsonb, 'Junior', FALSE)
ON CONFLICT (user_id) DO NOTHING;

-- ============================================================================
-- 2. SCHEMA CONTENT (7 Tracks, 10 Study Courses, 15 KB Lessons & Exercises)
-- ============================================================================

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

CREATE TABLE IF NOT EXISTS content.study_courses (
    id VARCHAR(64) PRIMARY KEY,
    slug VARCHAR(120) UNIQUE NOT NULL,
    category VARCHAR(32) NOT NULL,
    visibility VARCHAR(32) NOT NULL DEFAULT 'CORE',
    title VARCHAR(255) NOT NULL,
    summary TEXT NOT NULL,
    target_role VARCHAR(100),
    primary_language VARCHAR(100) NOT NULL,
    target_company VARCHAR(150),
    level VARCHAR(64) NOT NULL,
    estimated_hours INT NOT NULL DEFAULT 10,
    linked_question_bank_id VARCHAR(64),
    order_index INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS content.course_lessons (
    course_id VARCHAR(64) NOT NULL REFERENCES content.study_courses(id) ON DELETE CASCADE,
    lesson_id VARCHAR(64) NOT NULL REFERENCES content.lessons(id) ON DELETE CASCADE,
    chapter_title VARCHAR(255) NOT NULL,
    sort_order INT NOT NULL DEFAULT 1,
    PRIMARY KEY (course_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS content.lesson_exercises (
    id VARCHAR(64) PRIMARY KEY,
    lesson_id VARCHAR(64) REFERENCES content.lessons(id) ON DELETE CASCADE,
    lesson_slug VARCHAR(150),
    sort_order INT NOT NULL DEFAULT 1,
    title VARCHAR(255) NOT NULL,
    summary TEXT NOT NULL,
    execution_mode VARCHAR(40) NOT NULL DEFAULT 'JUDGE0_EXECUTION',
    judge0_language_id INT NOT NULL DEFAULT 91,
    language_label VARCHAR(64) NOT NULL DEFAULT 'Java 21',
    duration_minutes INT NOT NULL DEFAULT 20,
    checklist_json TEXT NOT NULL,
    starter_files_json TEXT NOT NULL,
    verification_rules_json TEXT,
    linux_commands_json TEXT,
    sample_stdin TEXT,
    expected_output TEXT
);

ALTER TABLE content.lesson_exercises ADD COLUMN IF NOT EXISTS lesson_slug VARCHAR(150);
ALTER TABLE content.lesson_exercises ADD COLUMN IF NOT EXISTS language_label VARCHAR(64) NOT NULL DEFAULT 'Java 21';
ALTER TABLE content.lesson_exercises ADD COLUMN IF NOT EXISTS duration_minutes INT NOT NULL DEFAULT 20;
ALTER TABLE content.lesson_exercises ADD COLUMN IF NOT EXISTS verification_rules_json TEXT;
ALTER TABLE content.lesson_exercises ADD COLUMN IF NOT EXISTS linux_commands_json TEXT;
ALTER TABLE content.lesson_exercises ADD COLUMN IF NOT EXISTS sample_stdin TEXT;
ALTER TABLE content.lesson_exercises ADD COLUMN IF NOT EXISTS expected_output TEXT;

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
    embedding vector(128),
    search_tsv tsvector GENERATED ALWAYS AS (
        to_tsvector('simple', coalesce(lesson_title, '') || ' ' || coalesce(section_heading, '') || ' ' || coalesce(content, ''))
    ) STORED,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kb_chunks_lesson_slug ON content.kb_chunks (lesson_slug);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_course_slug ON content.kb_chunks (course_slug);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_search_tsv ON content.kb_chunks USING GIN (search_tsv);
ALTER TABLE content.lesson_exercises ALTER COLUMN checklist_json TYPE TEXT USING checklist_json::TEXT;
ALTER TABLE content.lesson_exercises ALTER COLUMN starter_files_json TYPE TEXT USING starter_files_json::TEXT;

INSERT INTO content.tracks (id, slug, title, description, order_index)
VALUES
    ('trk-1', '1-frontend', '1. Frontend Architecture (JS/TS & React Fiber)',
     'JavaScript ES6+ Event Loop, TypeScript Generics/Utility Types, React Core & Fiber Architecture.', 1),
    ('trk-2', '2-backend', '2. Backend Engineering (Java, Spring Cloud & JPA)',
     'JVM Deep Dive, Spring Boot Microservices (Config, Eureka, OpenFeign, Resilience4j, Gateway), JPA/Hibernate & Kafka/RabbitMQ.', 2),
    ('trk-3', '3-database', '3. Database Management & Optimization',
     'ACID Transactions, Isolation Levels, Optimistic/Pessimistic Locking, B-Tree Indexing & EXPLAIN ANALYZE.', 3),
    ('trk-4', '4-system-design', '4. System Design & Distributed Systems',
     'Monolith vs Microservices, Saga Pattern, Transactional Outbox, CQRS, DDD & Service Mesh.', 4),
    ('trk-5', '5-agile-scrum', '5. Agile & Scrum Framework in Action',
     'Sprint Planning, Estimation, Definition of Done & Behavioral Interview Scenarios.', 5),
    ('trk-6', '6-devops', '6. DevOps, Docker & AWS Cloud Deployment',
     'Linux VM Nginx, Multi-stage Dockerfiles, GitHub Actions CI/CD & AWS ECS/RDS.', 6),
    ('trk-7', '7-ai-integration', '7. AI Integration Engineering (Spring Boot + LLM)',
     'Structured Output, RAG pgvector, Tool Calling Guardrails, Langfuse Tracing & MCP.', 7)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO content.courses (id, track_slug, slug, title, level, summary, tags, order_index)
VALUES
    ('crs-1', '1-frontend', '1-frontend', '1. Frontend Architecture (JS/TS & React Fiber)', 'Intermediate -> Expert',
     'JavaScript Event Loop, TypeScript Generics va React Fiber.', 'TypeScript,React Fiber,Event Loop', 1),
    ('crs-2', '2-backend', '2-backend', '2. Backend Engineering (Java, Spring Cloud & JPA)', 'Intermediate -> Expert',
     'JVM, Spring Cloud Microservices, JPA/Hibernate va Kafka/RabbitMQ.', 'Java 21,Spring Cloud,Eureka,JPA', 2),
    ('crs-3', '3-database', '3-database', '3. Database Management & Optimization', 'Advanced',
     'Transactions, Isolation Levels, Locking va Indexing.', 'PostgreSQL,MVCC,Locking,Indexing', 3),
    ('crs-4', '4-system-design', '4-system-design', '4. System Design & Distributed Systems', 'Expert / Architect',
     'Monolith vs Microservices, Saga, Outbox va CQRS.', 'System Design,Microservices,Saga', 4),
    ('crs-5', '5-agile-scrum', '5-agile-scrum', '5. Agile & Scrum Framework in Action', 'All Levels',
     'Van hanh Sprint, Poker Estimation & DoR/DoD.', 'Agile,Scrum,Sprint', 5),
    ('crs-6', '6-devops', '6-devops', '6. DevOps, Docker & AWS Cloud Deployment', 'Intermediate -> Advanced',
     'Linux VM, Docker Multi-stage Builds & GitHub Actions CI/CD.', 'Docker,CI/CD,AWS,Nginx', 6),
    ('crs-7', '7-ai-integration', '7-ai-integration', '7. AI Integration Engineering (Spring Boot + LLM)', 'Advanced',
     'Spring AI, RAG pgvector, Tool Calling & MCP.', 'Spring AI,RAG,pgvector,MCP', 7)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO content.lessons (
    id, course_slug, module_title, slug, title, duration_minutes, video_status, source_path,
    reading_markdown, lab_environment, lab_instructions, starter_files_json, quiz_json, order_index
)
VALUES
    ('les-js-ts', '1-frontend', '1-Frontend', 'javascript-typescript',
     'JavaScript ES6+ Event Loop & TypeScript Generics Deep Dive', 35, 'COMING_SOON',
     'Knowledge Base/1-Frontend/JavaScript-TypeScript.md',
     '# JavaScript ES6+ & TypeScript Deep Dive\n\n## Beginner\nJavaScript don luong voi Garbage Collection; TypeScript bo sung static typing luc bien dich.\n\n## Intermediate\nEvent Loop uu tien Microtask Queue (Promise) truoc Macrotask Queue (setTimeout).\n\n## Advanced\nSu dung Generics, Partial<T>, Omit<T, K>, Record<K, T> va Conditional Types.\n\n## Expert\nTemplate Literal Types, Covariance/Contravariance va Custom Type Guards.',
     'node-ts', 'Cai dat BaseRepository<T extends BaseEntity> an toan kieu du lieu.',
     '{"src/BaseRepository.ts": "export interface BaseEntity { id: string; }\nexport class BaseRepository<T extends BaseEntity> {}"}',
     '[{"id":"q-js-1","question":"Hang doi nao chay truoc khi Call Stack rong?","options":["Microtask Queue (Promise)","Macrotask Queue (setTimeout)"],"correctIndex":0}]', 1),

    ('les-react', '1-frontend', '1-Frontend', 'react-core',
     'React Core Mechanics & Fiber Architecture (useFetch & AbortController)', 40, 'READY',
     'Knowledge Base/1-Frontend/React-Core.md',
     '# React Core & Fiber Architecture\n\n## Beginner\nComponent UI khai bao dua tren State/Props.\n\n## Intermediate\nHooks useEffect cleanup tranh ro ri bo nho va stale closure.\n\n## Advanced\nReact.memo, useTransition va AbortController chong Race Condition.\n\n## Expert\nReact Fiber Linked List chia Render Phase (co the ngat) va Commit Phase.',
     'node-ts', 'Hoan thien useFetch<T> kem apiCache va AbortController.',
     '{"src/useFetch.ts": "export function useFetch<T>(url: string) { return { data: null }; }"}',
     '[{"id":"q-react-1","question":"React Fiber cai thien gi so voi Stack Reconciler?","options":["Chia nho work unit co the pause/uu tien","Xoa bo Virtual DOM"],"correctIndex":0}]', 2),

    ('les-java-core', '2-backend', '2-Backend', 'java-core-deep-dive',
     'Java Core & JVM Deep Dive (Concurrency, Memory Management, GC)', 40, 'COMING_SOON',
     'Knowledge Base/2-Backend/Java-Core-Deep-Dive.md',
     '# Java Core & JVM Deep Dive\n\n## Beginner\nBytecode chay tren JVM voi Garbage Collector tu dong.\n\n## Intermediate\nHeap (Young Gen Eden/S0/S1, Old Gen), Stack va Metaspace.\n\n## Advanced\nJMM (Visibility, Ordering, Atomicity), volatile, ReentrantLock va ExecutorService.\n\n## Expert\nG1GC, ZGC Stop-The-World < 1ms va Java 21 Virtual Threads.',
     'java-gradle', 'Xay dung EnterpriseCache thread-safe voi ReentrantReadWriteLock.',
     '{"src/main/java/com/study/EnterpriseCache.java": "public class EnterpriseCache<K, V> {}"}',
     '[{"id":"q-jvm-1","question":"volatile trong Java dam bao tinh chat nao?","options":["Visibility & Ordering, khong dam bao Atomicity","Atomicity tuyet doi cho bien ++"],"correctIndex":0}]', 3),

    ('les-sb-ms', '2-backend', '2-Backend', 'spring-boot-microservices',
     'Spring Boot & Microservices Core (Config, Eureka, OpenFeign, Resilience4j)', 45, 'COMING_SOON',
     'Knowledge Base/2-Backend/Spring-Boot-Microservices.md',
     '# Spring Boot & Microservices\n\n## Beginner\nConfig Server tap trung va Eureka Service Discovery.\n\n## Intermediate\nSpring Cloud Gateway dinh tuyen lb://SERVICE-NAME va @RefreshScope.\n\n## Advanced\nOpenFeign ket hop Resilience4j Circuit Breaker FallbackFactory.\n\n## Expert\nBulkhead Isolation, TimeLimiter va prefer-ip-address trong container.',
     'java-gradle', 'Khai bao @FeignClient kem FallbackFactory<ProgressServiceClient>.',
     '{"src/main/java/com/study/ProgressServiceClient.java": "public interface ProgressServiceClient {}"}',
     '[{"id":"q-ms-1","question":"Vi sao bat prefer-ip-address: true trong Docker?","options":["Tranh loi khong phan giai hostname hash cua container","Tat Eureka"],"correctIndex":0}]', 4),

    ('les-jpa', '2-backend', '2-Backend', 'spring-data-jpa-hibernate',
     'Spring Data JPA & Hibernate Architecture (N+1 Query & Fetch Strategy)', 40, 'COMING_SOON',
     'Knowledge Base/2-Backend/Spring-Data-JPA-Hibernate.md',
     '# Spring Data JPA & Hibernate\n\n## Beginner\n4 trang thai Entity Lifecycle: Transient, Managed, Detached, Removed.\n\n## Intermediate\nDirty Checking, @DynamicUpdate va open-in-view: false.\n\n## Advanced\nXu ly N+1 Select bang LEFT JOIN FETCH, @EntityGraph va @BatchSize.\n\n## Expert\nTranh HHH90003004 (in-memory pagination) khi JOIN FETCH @OneToMany.',
     'java-gradle', 'Su dung FetchType.LAZY, @BatchSize(20) va LEFT JOIN FETCH.',
     '{"src/main/java/com/study/CourseEntity.java": "public class CourseEntity {}"}',
     '[{"id":"q-jpa-1","question":"Cach nao khac phuc N+1 Select ma van phan trang an toan?","options":["FetchType.LAZY + @BatchSize","Eager Fetch toan bo bang"],"correctIndex":0}]', 5),

    ('les-mq', '2-backend', '2-Backend', 'message-broker-kafka-rabbitmq',
     'Message Broker Architecture: Apache Kafka vs RabbitMQ', 35, 'COMING_SOON',
     'Knowledge Base/2-Backend/Message-Broker-Kafka-RabbitMQ.md',
     '# Kafka vs RabbitMQ\n\n## Beginner\nGiao tiep bat dong bo giup tach roi Producer va Consumer.\n\n## Intermediate\nRabbitMQ Exchange/Routing Key vs Kafka Topic/Partition/Consumer Group.\n\n## Advanced\nIdempotent Consumer va Dead Letter Queue (DLQ) xu ly loi retry.\n\n## Expert\nLog Compaction, Zero-Copy sendfile() va Ordering theo Partition Key.',
     'java-gradle', 'Thiet ke Outbox Event Publisher dam bao at-least-once delivery.',
     '{"src/main/java/com/study/OrderEventPublisher.java": "public class OrderEventPublisher {}"}',
     '[{"id":"q-mq-1","question":"Kafka dam bao thu tu thong diep o cap do nao?","options":["Trong cung mot Partition","Tren toan bo Cluster nhieu Partition"],"correctIndex":0}]', 6),

    ('les-db-lock', '3-database', '3-Database', 'transactions-isolation-locking',
     'Transactions, Isolation Levels, MVCC & Locking Strategies', 40, 'COMING_SOON',
     'Knowledge Base/3-Database/Transactions-Isolation-Locking.md',
     '# Transactions, MVCC & Locking\n\n## Beginner\nACID: Atomicity, Consistency, Isolation, Durability.\n\n## Intermediate\nRead Committed vs Repeatable Read vs Serializable.\n\n## Advanced\nOptimistic Lock (@Version) vs Pessimistic Lock (SELECT FOR UPDATE).\n\n## Expert\nPostgreSQL MVCC Read View, SSI & Deadlock Detection.',
     'java-gradle', 'Viet giao dich SELECT FOR UPDATE tranh Overbooking/Lost Update.',
     '{"queries/locking_demo.sql": "BEGIN; SELECT * FROM wallets WHERE id = 1 FOR UPDATE; COMMIT;"}',
     '[{"id":"q-db-1","question":"Khi nao nen chon Pessimistic Lock thay vi Optimistic Lock?","options":["Khi ty le xung dot ghi (high contention) rat cao","Khi he thong chi doc la chinh"],"correctIndex":0}]', 7),

    ('les-db-idx', '3-database', '3-Database', 'index-query-optimization',
     'Database B-Tree Indexing & SQL Query Optimization (EXPLAIN ANALYZE)', 35, 'COMING_SOON',
     'Knowledge Base/3-Database/Index-Query-Optimization.md',
     '# B-Tree Indexing & Query Optimization\n\n## Beginner\nIndex giup giam chi phi quet toan bo bang (Seq Scan).\n\n## Intermediate\nLeftmost Prefix Rule cho Composite Index (a, b, c).\n\n## Advanced\nCovering Index (Index-Only Scan) va tranh ham boc quanh cot WHERE.\n\n## Expert\nDoc chi phi buffers, actual rows vs estimated rows trong EXPLAIN ANALYZE.',
     'java-gradle', 'Tao Composite Index toi uu truy van ORDER BY started_at DESC.',
     '{"queries/optimize_index.sql": "CREATE INDEX IF NOT EXISTS idx_demo ON interview.interview_sessions (user_id, started_at DESC);"}',
     '[{"id":"q-idx-1","question":"Composite Index (user_id, started_at) co dung duoc neu chi WHERE started_at?","options":["Khong, vi vi pham Leftmost Prefix Rule","Co, luon luon dung Index Scan"],"correctIndex":0}]', 8),

    ('les-sd-mono', '4-system-design', '4-System-Design', 'monolith-vs-microservices',
     'Monolith vs Modular Monolith vs Microservices Trade-offs', 30, 'COMING_SOON',
     'Knowledge Base/4-System-Design/Monolith-vs-Microservices.md',
     '# Monolith vs Microservices\n\n## Beginner\nModular Monolith chia module logic trong mot deployable unit.\n\n## Intermediate\nDatabase-per-Service va chi phi goi mang thay cho function call.\n\n## Advanced\nStrangler Fig Pattern tach dan service tu Monolith an toan.\n\n## Expert\nConway''s Law va danh gia nguong quy mo team truoc khi tach Microservices.',
     'java-gradle', 'Phan tich ranh gioi Schema-per-Service.',
     '{"docs/architecture-decision.md": "# ADR-001: Modular Boundaries"}',
     '[{"id":"q-mono-1","question":"Mau nao giup tach dan Monolith ma khong ngung he thong?","options":["Strangler Fig Pattern","Big Bang Rewrite"],"correctIndex":0}]', 9),

    ('les-sd-master', '4-system-design', '4-System-Design', 'microservices-master-guide',
     'Microservices Master Guide: Saga, Transactional Outbox & CQRS', 45, 'COMING_SOON',
     'Knowledge Base/4-System-Design/Microservices-Master-Guide.md',
     '# Microservices Master Guide\n\n## Beginner\nEventual Consistency thay cho Distributed 2PC lock.\n\n## Intermediate\nSaga Choreography (Event) vs Orchestration (Coordinator).\n\n## Advanced\nTransactional Outbox + Debezium CDC chong loi dual-write.\n\n## Expert\nIdempotency Key + CQRS Read Model cho he thong tai cao.',
     'java-gradle', 'Cai dat IdempotentLedgerService chong trung giao dich.',
     '{"src/main/java/com/study/IdempotentLedgerService.java": "public class IdempotentLedgerService {}"}',
     '[{"id":"q-sd-1","question":"Transactional Outbox giai quyet van de gi?","options":["Dual-write giua Database commit va Kafka publish","Thay the hoan toan Index"],"correctIndex":0}]', 10),

    ('les-agile', '5-agile-scrum', '5-Agile-Scrum', 'agile-scrum-framework',
     'Agile & Scrum Framework in Action (Sprint, DoR, DoD & Behavioral)', 30, 'COMING_SOON',
     'Knowledge Base/5-Agile-Scrum/Agile-Scrum-Framework.md',
     '# Agile & Scrum Framework\n\n## Beginner\n3 Vai tro (PO, SM, Dev Team) va 5 Su kien Scrum.\n\n## Intermediate\nUser Story chuan INVEST, Acceptance Criteria Gherkin Given-When-Then.\n\n## Advanced\nDefinition of Ready (DoR) vs Definition of Done (DoD) trong doanh nghiep.\n\n## Expert\nXu ly Scope Creep giua Sprint va tra loi phong van theo mo hinh STAR.',
     'node-ts', 'Viet Acceptance Criteria chuan Given-When-Then.',
     '{"docs/sprint-story.md": "Scenario: JWT Refresh Rotation"}',
     '[{"id":"q-ag-1","question":"Ai chiu trach nhiem sap xep thu tu uu tien Product Backlog?","options":["Product Owner","Scrum Master"],"correctIndex":0}]', 11),

    ('les-devops-vm', '6-devops', '6-DevOps', 'vm-server-deployment',
     'Linux VM Provisioning, Nginx Reverse Proxy & Systemd Services', 35, 'COMING_SOON',
     'Knowledge Base/6-DevOps/VM-Server-Deployment.md',
     '# Linux VM & Nginx Reverse Proxy\n\n## Beginner\nQuan ly tien trinh Spring Boot bang systemd unit service.\n\n## Intermediate\nCau hinh Nginx proxy_pass, headers X-Forwarded-For va SSL Certbot.\n\n## Advanced\nFirewall UFW chi mo port 80/443/22 va rate limiting tang Nginx.\n\n## Expert\nZero-downtime blue/green upstream switch va log rotation.',
     'java-gradle', 'Cau hinh server block Nginx cho API Gateway.',
     '{"nginx/fullstack.conf": "server { listen 80; location /api/ { proxy_pass http://localhost:8080; } }"}',
     '[{"id":"q-vm-1","question":"Lenh nao kiem tra cu phap Nginx truoc khi reload?","options":["nginx -t","nginx --kill"],"correctIndex":0}]', 12),

    ('les-devops-docker', '6-devops', '6-DevOps', 'docker-containerization',
     'Docker Multi-stage Builds, Non-root Security & Compose Healthchecks', 40, 'COMING_SOON',
     'Knowledge Base/6-DevOps/Docker-Containerization.md',
     '# Docker Multi-stage Builds & Security\n\n## Beginner\nVM ao hoa phan cung; Container chia se OS Kernel qua Namespaces & cgroups.\n\n## Intermediate\nCOPY dependency manifest truoc src/ de tan dung Docker layer cache.\n\n## Advanced\nMulti-stage build JDK -> JRE Alpine giam image tu 750MB xuong ~180MB + non-root USER.\n\n## Expert\ncgroups memory/cpu limits va overlay2 Copy-on-Write.',
     'java-gradle', 'Toi uu Dockerfile Multi-stage va USER non-root.',
     '{"Dockerfile": "FROM eclipse-temurin:21-jdk-alpine AS builder\nWORKDIR /app"}',
     '[{"id":"q-dk-1","question":"Vi sao COPY build.gradle.kts truoc src/ trong Dockerfile?","options":["Tan dung layer cache khong phai tai lai thu vien khi chi sua code","Giam kich thuoc JDK"],"correctIndex":0}]', 13),

    ('les-devops-cicd', '6-devops', '6-DevOps', 'ci-cd-aws-deployment',
     'GitHub Actions CI/CD Pipelines & AWS Cloud Deployment', 40, 'COMING_SOON',
     'Knowledge Base/6-DevOps/CI-CD-AWS-Deployment.md',
     '# GitHub Actions CI/CD & AWS Deployment\n\n## Beginner\nCI (Build, Test, Lint tu dong) vs CD (Build Image & Deploy).\n\n## Intermediate\nCache Gradle/npm, OIDC khong luu AWS static keys va needs: build-test.\n\n## Advanced\nPush anh co tag github.sha len GHCR/ECR va rolling update ECS.\n\n## Expert\nHealthcheck rollback tu dong va kiem thu workflow cuc bo voi act & actionlint.',
     'java-gradle', 'Hoan thien .github/workflows/ci.yml kem cache Gradle va Security Scan.',
     '{".github/workflows/ci.yml": "name: CI\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest"}',
     '[{"id":"q-ci-1","question":"Loi ich cua OIDC khi GitHub Actions deploy len AWS la gi?","options":["Cap token tam thoi khong can luu AWS Secret Key dai han","Bo qua buoc chay unit test"],"correctIndex":0}]', 14),

    ('les-ai', '7-ai-integration', '7-AI-Integration', 'ai-integration-foundation',
     'AI Integration Engineering (RAG pgvector, Tool Calling, Guardrails & MCP)', 45, 'COMING_SOON',
     'Knowledge Base/7-AI-Integration/AI-Integration-Foundation.md',
     '# AI Integration Engineering\n\n## Beginner\nStructured Output ep LLM tra dung JSON Schema cho Java record.\n\n## Intermediate\nPipeline RAG: Markdown -> Chunking H2/H3 -> Embedding -> pgvector HNSW + Citation.\n\n## Advanced\nServer-side @Tool doc Web IDE & goi Judge0 kem gioi han maxToolSteps.\n\n## Expert\nPrompt Injection defense (<candidate_code>), Langfuse tracing & MCP.',
     'java-gradle', 'Thiet ke InterviewAiTools voi kiem tra ownership va maxToolSteps.',
     '{"src/main/java/com/study/InterviewAiTools.java": "public class InterviewAiTools {}"}',
     '[{"id":"q-ai-1","question":"Vi sao can boc bai lam ung vien bang the <candidate_code>?","options":["Ngan Prompt Injection danh lua AI cham 100 diem","Nen du lieu JSON"],"correctIndex":0}]', 15)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO content.study_courses (
    id, slug, category, visibility, title, summary, target_role, primary_language,
    target_company, level, estimated_hours, linked_question_bank_id, order_index
)
VALUES
    ('course-role-backend-fresher', 'role-backend-fresher', 'ROLE', 'CORE',
     'Nền tảng Backend Java & Spring Boot (Fresher)',
     'Lộ trình cho Fresher Backend: Java Core OOP, Collection, JDBC/Spring Data JPA cơ bản và REST API chuẩn HTTP.',
     'Backend Engineer', 'Java 21', NULL, 'Fresher', 8, 'bank-community-jpa', 100),
    ('course-role-backend-junior', 'role-backend-junior', 'ROLE', 'CORE',
     'Thực chiến Backend Java, JPA & SQL (Junior)',
     'Lộ trình cho Junior Backend: Xử lý lỗi N+1 JPA, Bean Validation RFC 7807, Transaction ACID và Docker hóa dịch vụ.',
     'Backend Engineer', 'Java 21', NULL, 'Junior', 11, 'bank-vietfin-java', 101),
    ('course-role-backend', 'role-backend-java', 'ROLE', 'CORE',
     'Ôn tập Backend Java Engineer (Spring Cloud & JPA)',
     'Lộ trình chuẩn vị trí Middle Backend Java: JVM Deep Dive, Spring Cloud Microservices, tối ưu JPA/Hibernate N+1 và giao dịch PostgreSQL.',
     'Backend Engineer', 'Java 21', NULL, 'Middle', 14, 'bank-vietfin-java', 102),
    ('course-role-backend-senior', 'role-backend-senior', 'ROLE', 'CORE',
     'Kiến trúc Backend Distributed Systems (Senior)',
     'Trọng tâm phỏng vấn Senior Backend: Transactional Outbox, Saga Pattern, Kafka Partitioning, High-Concurrency Locking và AI Tool Calling.',
     'Backend Engineer', 'Java 21', NULL, 'Senior', 16, 'bank-private-fintech', 103),
    ('course-role-frontend-fresher', 'role-frontend-fresher', 'ROLE', 'CORE',
     'Nền tảng Frontend JavaScript & React Hooks (Fresher)',
     'Lộ trình cho Fresher Frontend: ES6+, Closure, Event Loop cơ bản, TypeScript Typing và quản lý State/Effect trong React 18.',
     'Frontend Engineer', 'TypeScript', NULL, 'Fresher', 8, 'bank-cloudscale-react', 104),
    ('course-role-frontend-junior', 'role-frontend-junior', 'ROLE', 'CORE',
     'Frontend TypeScript Generics & Concurrency (Junior)',
     'Lộ trình cho Junior Frontend: TypeScript Generics/Utility Types, Custom Hook useFetch<T>, AbortController và tối ưu re-render.',
     'Frontend Engineer', 'TypeScript', NULL, 'Junior', 10, 'bank-cloudscale-react', 105),
    ('course-role-frontend', 'role-frontend-react', 'ROLE', 'CORE',
     'Ôn tập Frontend React & TypeScript Engineer (Middle)',
     'Trọng tâm phỏng vấn Middle Frontend: Event Loop, TypeScript Generics, React Fiber, AbortController chống Race Condition và tối ưu render.',
     'Frontend Engineer', 'TypeScript', NULL, 'Middle', 11, 'bank-cloudscale-react', 106),
    ('course-role-frontend-senior', 'role-frontend-senior', 'ROLE', 'CORE',
     'Kiến trúc Frontend Scale, Performance & Design System (Senior)',
     'Chuyên sâu Senior Frontend: React Fiber Scheduling, State Architecture, Micro-frontends, Accessibility và bảo mật JWT In-memory.',
     'Frontend Engineer', 'TypeScript', NULL, 'Senior', 13, 'bank-cloudscale-react', 107),
    ('course-role-fullstack-fresher', 'role-fullstack-fresher', 'ROLE', 'CORE',
     'Fullstack Starter: React + Spring Boot + SQL (Fresher)',
     'Bước đệm chuẩn bị phỏng vấn Fullstack Fresher: Kết nối React TypeScript với Spring Boot REST API và PostgreSQL.',
     'Fullstack Engineer', 'Java 21 / TypeScript', NULL, 'Fresher', 10, 'bank-community-jpa', 108),
    ('course-role-fullstack-junior', 'role-fullstack-junior', 'ROLE', 'CORE',
     'Fullstack Developer: JWT Auth, JPA & Docker (Junior)',
     'Lộ trình cho Junior Fullstack: Luồng JWT Access/Refresh Cookie, tối ưu JPA Query, React Hooks và đóng gói Docker Compose.',
     'Fullstack Engineer', 'Java 21 / TypeScript', NULL, 'Junior', 13, 'bank-vietfin-java', 109),
    ('course-role-fullstack', 'role-fullstack-architect', 'ROLE', 'CORE',
     'Ôn tập Fullstack Engineer & System Design (Middle)',
     'Tổng hợp kiến thức thiết kế hệ thống End-to-End từ React Fiber, API Gateway, Microservices Resilience đến Docker & CI/CD.',
     'Fullstack Engineer', 'Java 21 / TypeScript', NULL, 'Middle', 18, 'bank-private-fintech', 110),
    ('course-role-fullstack-senior', 'role-fullstack-senior', 'ROLE', 'CORE',
     'Fullstack Architect & AI Platform Engineering (Senior)',
     'Lộ trình Senior Fullstack: Distributed Systems (CQRS, Saga), High-Throughput DB, AWS CI/CD và tích hợp AI RAG + MCP.',
     'Fullstack Engineer', 'Java 21 / TypeScript', NULL, 'Senior', 20, 'bank-private-fintech', 111),
    ('course-lang-java', 'lang-java-spring', 'LANGUAGE', 'CORE',
     'Chuyên sâu Java 21, JVM & Spring Boot Microservices',
     'Nắm chắc JVM GC, Multithreading, OpenFeign + Resilience4j Circuit Breaker, Spring Data JPA @BatchSize và Message Broker.',
     NULL, 'Java 21', NULL, 'Junior -> Senior', 12, 'bank-community-jpa', 112),
    ('course-lang-ts', 'lang-typescript-react', 'LANGUAGE', 'CORE',
     'Chuyên sâu TypeScript 5 & React 18 Fiber',
     'Thiết kế Generic BaseRepository<T>, Event Loop Microtask Queue, Fiber Reconciler và custom hook useFetch<T> an toàn concurrency.',
     NULL, 'TypeScript', NULL, 'Fresher -> Middle', 9, 'bank-cloudscale-react', 113),
    ('course-lang-sql', 'lang-postgresql-sql', 'LANGUAGE', 'CORE',
     'Chuyên sâu PostgreSQL Transactions, Locking & Indexing',
     'Hiểu bản chất MVCC, Isolation Levels, Pessimistic vs Optimistic Locking, B-Tree Index và phân tích EXPLAIN ANALYZE.',
     NULL, 'PostgreSQL SQL', NULL, 'Middle -> Senior', 8, 'bank-community-sql', 114),
    ('course-lang-devops', 'lang-devops-cicd', 'LANGUAGE', 'CORE',
     'Chuyên sâu Docker Multi-stage & GitHub Actions CI/CD',
     'Thực hành tối ưu Dockerfile multi-stage non-root, Compose healthcheck và GitHub Actions pipeline với hadolint/actionlint.',
     NULL, 'Docker & CI/CD', NULL, 'Junior -> Senior', 9, 'bank-community-devops', 115),
    ('course-co-vietfin', 'company-vietfin-tech', 'COMPANY', 'COMPANY_PUBLIC',
     'Lộ trình ôn thi VietFin Tech (Backend Microservices)',
     'Ôn sát vòng phỏng vấn VietFin Tech: Service Discovery Eureka, OpenFeign FallbackFactory, Resilience4j và giao dịch ổn định.',
     'Backend Engineer', 'Java 21', 'VietFin Tech', 'Middle', 10, 'bank-vietfin-java', 201),
    ('course-co-cloudscale', 'company-cloudscale-labs', 'COMPANY', 'COMPANY_PUBLIC',
     'Lộ trình ôn thi CloudScale Labs (Frontend React/TS)',
     'Chuẩn bị cho thử thách Live Coding CloudScale Labs: Race Condition với AbortController, TypeScript Strict và tối ưu re-render.',
     'Frontend Engineer', 'TypeScript', 'CloudScale Labs', 'Junior -> Middle', 8, 'bank-cloudscale-react', 202),
    ('course-co-novacommerce', 'company-novacommerce-fresher', 'COMPANY', 'COMPANY_PUBLIC',
     'Lộ trình Fresher Fullstack NovaCommerce (E-Commerce Bootcamp)',
     'Khóa ôn tuyển dụng Fresher/Junior của NovaCommerce: Giỏ hàng REST API, quản lý tồn kho SQL Transaction và giao diện React.',
     'Fullstack Engineer', 'Java 21 / TypeScript', 'NovaCommerce', 'Fresher -> Junior', 8, 'bank-community-jpa', 203),
    ('course-co-apexpay', 'company-apexpay-securities', 'COMPANY', 'COMPANY_PRIVATE',
     'Lộ trình ôn thi ApexPay Securities (Senior Backend High-Concurrency)',
     'Lộ trình nội bộ cho vòng Strict Mode của ApexPay: Idempotency Key, Locking tài chính, Outbox và Saga Pattern.',
     'Senior Backend Engineer', 'Java 21', 'ApexPay Securities', 'Senior', 14, 'bank-private-fintech', 204)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO content.course_lessons (course_id, lesson_id, chapter_title, sort_order)
VALUES
    ('course-role-backend-fresher', 'les-java-core', 'Chương 1: Java Core, OOP & Collections', 1),
    ('course-role-backend-fresher', 'les-jpa', 'Chương 2: Spring Data JPA & REST API', 2),
    ('course-role-backend-junior', 'les-java-core', 'Chương 1: JVM Memory & Concurrency Cơ bản', 1),
    ('course-role-backend-junior', 'les-jpa', 'Chương 2: Giải quyết N+1 Select & @DynamicUpdate', 2),
    ('course-role-backend-junior', 'les-db-lock', 'Chương 3: ACID Transaction & Isolation Levels', 3),
    ('course-role-backend', 'les-java-core', 'Chương 1: Java Core & JVM Concurrency', 1),
    ('course-role-backend', 'les-sb-ms', 'Chương 2: Spring Cloud & Resilience4j', 2),
    ('course-role-backend', 'les-jpa', 'Chương 3: Persistence & Chống N+1 Select', 3),
    ('course-role-backend', 'les-db-lock', 'Chương 4: Cơ sở dữ liệu Giao dịch MVCC', 4),
    ('course-role-backend-senior', 'les-sb-ms', 'Chương 1: Microservices Resilience & Gateway', 1),
    ('course-role-backend-senior', 'les-mq', 'Chương 2: Kafka Partitioning & Outbox Pattern', 2),
    ('course-role-backend-senior', 'les-db-idx', 'Chương 3: Composite B-Tree Index & EXPLAIN', 3),
    ('course-role-backend-senior', 'les-sd-master', 'Chương 4: Saga & Distributed Architecture', 4),
    ('course-role-frontend-fresher', 'les-js-ts', 'Chương 1: ES6+, Closure & TypeScript Typing', 1),
    ('course-role-frontend-fresher', 'les-react', 'Chương 2: React 18 Components & Hooks', 2),
    ('course-role-frontend-junior', 'les-js-ts', 'Chương 1: TypeScript Generics & Utility Types', 1),
    ('course-role-frontend-junior', 'les-react', 'Chương 2: useFetch<T> & AbortController', 2),
    ('course-role-frontend', 'les-js-ts', 'Chương 1: Event Loop & TypeScript Generics', 1),
    ('course-role-frontend', 'les-react', 'Chương 2: React 18 Fiber & AbortController', 2),
    ('course-role-frontend-senior', 'les-react', 'Chương 1: React Fiber Scheduling & Performance', 1),
    ('course-role-frontend-senior', 'les-js-ts', 'Chương 2: Type-safe SDK & Security Patterns', 2),
    ('course-role-frontend-senior', 'les-devops-docker', 'Chương 3: Container hóa & Edge Caching', 3),
    ('course-role-fullstack-fresher', 'les-js-ts', 'Chương 1: Frontend TypeScript & Fetch API', 1),
    ('course-role-fullstack-fresher', 'les-jpa', 'Chương 2: Backend Spring Boot & PostgreSQL', 2),
    ('course-role-fullstack-junior', 'les-react', 'Chương 1: React Hooks & JWT Session', 1),
    ('course-role-fullstack-junior', 'les-jpa', 'Chương 2: JPA Query Optimization', 2),
    ('course-role-fullstack-junior', 'les-devops-docker', 'Chương 3: Docker Compose Fullstack', 3),
    ('course-role-fullstack', 'les-react', 'Chương 1: Frontend React & State Sync', 1),
    ('course-role-fullstack', 'les-sb-ms', 'Chương 2: API Gateway & Microservices', 2),
    ('course-role-fullstack', 'les-sd-master', 'Chương 3: Saga, Outbox & High Scalability', 3),
    ('course-role-fullstack', 'les-devops-docker', 'Chương 4: Docker Multi-stage & Deployment', 4),
    ('course-role-fullstack-senior', 'les-sd-master', 'Chương 1: CQRS, Saga & High Scalability', 1),
    ('course-role-fullstack-senior', 'les-db-lock', 'Chương 2: Locking & Ledger PostgreSQL', 2),
    ('course-role-fullstack-senior', 'les-devops-cicd', 'Chương 3: AWS CI/CD OIDC Zero-Downtime', 3),
    ('course-role-fullstack-senior', 'les-ai', 'Chương 4: AI Integration RAG & MCP', 4),
    ('course-lang-java', 'les-java-core', 'Phần 1: JVM Memory & Locking', 1),
    ('course-lang-java', 'les-sb-ms', 'Phần 2: Spring Cloud OpenFeign', 2),
    ('course-lang-java', 'les-jpa', 'Phần 3: JPA/Hibernate Optimization', 3),
    ('course-lang-java', 'les-mq', 'Phần 4: Kafka & RabbitMQ Messaging', 4),
    ('course-lang-ts', 'les-js-ts', 'Phần 1: TypeScript Generics & Type Guards', 1),
    ('course-lang-ts', 'les-react', 'Phần 2: React Fiber & Hooks', 2),
    ('course-lang-sql', 'les-db-lock', 'Phần 1: Transactions & Isolation Levels', 1),
    ('course-lang-sql', 'les-db-idx', 'Phần 2: B-Tree Indexing & EXPLAIN ANALYZE', 2),
    ('course-lang-devops', 'les-devops-docker', 'Phần 1: Dockerfile Multi-stage & Security', 1),
    ('course-lang-devops', 'les-devops-cicd', 'Phần 2: GitHub Actions CI/CD & AWS', 2),
    ('course-co-vietfin', 'les-sb-ms', 'Vòng 1: OpenFeign + Resilience4j Fallback', 1),
    ('course-co-vietfin', 'les-jpa', 'Vòng 2: Hiệu năng JPA Repository', 2),
    ('course-co-cloudscale', 'les-js-ts', 'Chặng 1: TypeScript Strict & Utility Types', 1),
    ('course-co-cloudscale', 'les-react', 'Chặng 2: Live Coding useFetch & AbortController', 2),
    ('course-co-novacommerce', 'les-js-ts', 'Chặng 1: Giao diện Giỏ hàng TypeScript', 1),
    ('course-co-novacommerce', 'les-db-lock', 'Chặng 2: Transaction Trừ Tồn Kho An Toàn', 2),
    ('course-co-apexpay', 'les-sd-master', 'Chuyên đề 1: Idempotency Key & Ledger', 1),
    ('course-co-apexpay', 'les-db-lock', 'Chuyên đề 2: Locking Giao dịch Tài chính', 2)
ON CONFLICT (course_id, lesson_id) DO NOTHING;

INSERT INTO content.lesson_exercises (
    id, lesson_id, lesson_slug, sort_order, title, summary, execution_mode, judge0_language_id,
    language_label, duration_minutes, checklist_json, starter_files_json, linux_commands_json, expected_output
)
VALUES
    ('ex-js-ts-1', 'les-js-ts', 'javascript-typescript', 1, 'Bài tập 1: Generic BaseRepository<T extends BaseEntity>',
     'Hoàn thiện lớp Generic BaseRepository trong TypeScript hỗ trợ findAll, findById và save kèm ràng buộc BaseEntity.',
     'JUDGE0_EXECUTION', 94, 'TypeScript 5.6 (Judge0)', 20,
     '["Định nghĩa interface BaseEntity với id và createdAt", "Khai báo class BaseRepository<T extends BaseEntity>", "Cài đặt phương thức save() trả về Promise<T>"]',
     '{"src/BaseRepository.ts": "export interface BaseEntity { id: string; createdAt: Date; }\nexport class BaseRepository<T extends BaseEntity> {}"}',
     '["judge0 run", "npm test", "ls -la"]', 'Saved: id-1 TypeScript Generics'),
    ('ex-js-ts-2', 'les-js-ts', 'javascript-typescript', 2, 'Bài tập 2: Event Loop Microtask vs Macrotask Queue',
     'Chứng minh Microtask (Promise.then) luôn chạy trước Macrotask (setTimeout) khi Call Stack rỗng.',
     'JUDGE0_EXECUTION', 93, 'JavaScript Node (Judge0)', 15,
     '["Sử dụng Promise.resolve().then(...) cho Microtask", "Sử dụng setTimeout(..., 0) cho Macrotask"]',
     '{"src/eventLoopLab.js": "console.log(''1: sync start'');\nPromise.resolve().then(() => console.log(''3: microtask''));"}',
     '["judge0 run", "node src/eventLoopLab.js"]', '3: microtask promise'),
    ('ex-react-1', 'les-react', 'react-core', 1, 'Bài tập 1: Custom Hook useFetch<T> với apiCache & AbortController',
     'Xây dựng useFetch<T> có bộ nhớ đệm apiCache và hủy request cũ qua AbortController.',
     'JUDGE0_EXECUTION', 94, 'TypeScript React (Judge0)', 25,
     '["Khai báo hàm Generic useFetch<T>(url: string)", "Hủy request cũ bằng abortController.abort()"]',
     '{"src/useFetch.ts": "export function useFetch<T>(url: string) { return { data: null }; }"}',
     '["judge0 run", "npm test", "git status"]', 'Cleanup ready: true'),
    ('ex-react-2', 'les-react', 'react-core', 2, 'Bài tập 2: React Fiber Work Units & Immutable Filter',
     'Tối ưu hàm lọc danh sách bài học giữ tính bất biến và chuẩn hóa từ khóa tìm kiếm.',
     'JUDGE0_EXECUTION', 94, 'TypeScript 5.6 (Judge0)', 20,
     '["Cài đặt filterCoursesWithPriority", "Giữ bất biến readonly StudyUnit[]"]',
     '{"src/fiberFilter.ts": "export function filterCoursesWithPriority(items: readonly any[], query: string) { return [...items]; }"}',
     '["judge0 run", "npm test"]', 'Matched: 1'),
    ('ex-java-1', 'les-java-core', 'java-core-deep-dive', 1, 'Bài tập 1: EnterpriseCache Thread-safe với ReentrantReadWriteLock',
     'Xây dựng cache đa luồng dùng ReentrantReadWriteLock đọc song song, ghi độc quyền.',
     'JUDGE0_EXECUTION', 91, 'Java 21 (Judge0)', 25,
     '["Khởi tạo ReentrantReadWriteLock", "Giải phóng khóa trong khối finally"]',
     '{"Main.java": "public class Main { public static void main(String[] args) { System.out.println(\"Ready\"); } }"}',
     '["judge0 run", "./gradlew test", "ls -la"]', 'Cache value: fullstack-study-auth'),
    ('ex-java-2', 'les-java-core', 'java-core-deep-dive', 2, 'Bài tập 2: Java 21 Virtual Threads Concurrent Runner',
     'Dùng Executors.newVirtualThreadPerTaskExecutor() thực thi tác vụ đồng thời.',
     'JUDGE0_EXECUTION', 91, 'Java 21 (Judge0)', 20,
     '["Khởi tạo Executors.newVirtualThreadPerTaskExecutor()", "Dùng try-with-resources"]',
     '{"Main.java": "import java.util.concurrent.Executors;\npublic class Main {}"}',
     '["judge0 run", "java -version"]', 'Total score: 100'),
    ('ex-sb-1', 'les-sb-ms', 'spring-boot-microservices', 1, 'Bài tập 1: Khai báo @FeignClient & FallbackFactory',
     'Cài đặt ProgressServiceClient và ProgressClientFallbackFactory chống lỗi dây chuyền.',
     'JUDGE0_EXECUTION', 91, 'Java 21 / Spring Cloud (Judge0)', 25,
     '["Khai báo @FeignClient(name = \"PROGRESS-SERVICE\", fallbackFactory = ...)", "Cài đặt ProgressClientFallbackFactory"]',
     '{"src/main/java/com/study/ProgressServiceClient.java": "public class ProgressServiceClient {}"}',
     '["judge0 run", "./gradlew test", "curl eureka"]', 'Feign client ready for PROGRESS-SERVICE'),
    ('ex-sb-2', 'les-sb-ms', 'spring-boot-microservices', 2, 'Bài tập 2: Cấu hình Resilience4j CircuitBreaker & Gateway Route',
     'Hoàn thiện slidingWindowSize, failureRateThreshold và route lb:// trên Gateway.',
     'JUDGE0_EXECUTION', 91, 'Spring Cloud YAML + Java', 20,
     '["Thiết lập slidingWindowSize và failureRateThreshold 50%", "Cấu hình route lb://SANDBOX-SERVICE"]',
     '{"Main.java": "public class Main { public static void main(String[] args) { System.out.println(\"OK\"); } }"}',
     '["judge0 run", "curl eureka"]', 'CircuitBreaker window=10, threshold=50%'),
    ('ex-jpa-1', 'les-jpa', 'spring-data-jpa-hibernate', 1, 'Bài tập 1: @BatchSize & LEFT JOIN FETCH chống N+1 Query',
     'Sửa lỗi N+1 Select trên CourseEntity/Repository mà không làm hỏng phân trang Pageable.',
     'JUDGE0_EXECUTION', 91, 'Java 21 / JPA (Judge0)', 25,
     '["Đặt FetchType.LAZY trên @OneToMany", "Áp dụng @BatchSize(size = 20) và LEFT JOIN FETCH"]',
     '{"src/main/java/com/study/CourseEntity.java": "public class CourseEntity {}"}',
     '["judge0 run", "./gradlew test"]', 'JPA Query Optimized'),
    ('ex-jpa-2', 'les-jpa', 'spring-data-jpa-hibernate', 2, 'Bài tập 2: Tắt open-in-view & Supabase prepareThreshold=0',
     'Cấu hình open-in-view: false và default_batch_fetch_size: 20 cho PostgreSQL Pooler.',
     'JUDGE0_EXECUTION', 91, 'Spring Boot YAML + Java', 15,
     '["Đặt open-in-view: false", "Đặt prepareThreshold: 0"]',
     '{"Main.java": "public class Main { public static void main(String[] args) { System.out.println(\"OSIV=false\"); } }"}',
     '["judge0 run", "grep prepareThreshold src/main/resources/application-jpa.yml"]', 'OSIV=false, prepareThreshold=0, batch=20'),
    ('ex-mq-1', 'les-mq', 'message-broker-kafka-rabbitmq', 1, 'Bài tập Lab: Idempotent Consumer chống xử lý trùng Message Kafka',
     'Chống xử lý lặp lại sự kiện khi Broker giao lại message ở chế độ at-least-once.',
     'JUDGE0_EXECUTION', 91, 'Java 21 (Judge0)', 20,
     '["Kiểm tra trùng lặp bằng processedEventIds", "Trả về SKIPPED_DUPLICATE khi gặp lại eventId"]',
     '{"Main.java": "public class Main { public static void main(String[] args) { System.out.println(\"SKIPPED_DUPLICATE:evt-101\"); } }"}',
     '["judge0 run", "./gradlew test"]', 'SKIPPED_DUPLICATE:evt-101'),
    ('ex-sql-lock-1', 'les-db-lock', 'transactions-isolation-locking', 1, 'Bài tập SQL: Trừ Số Dư An Toàn Với SELECT ... FOR UPDATE',
     'Viết giao dịch PostgreSQL tránh Race Condition âm số dư khi nhiều request đồng thời.',
     'JUDGE0_EXECUTION', 82, 'PostgreSQL SQL (Judge0)', 20,
     '["Dùng BEGIN / COMMIT Transaction", "Khóa dòng bằng SELECT ... FOR UPDATE"]',
     '{"queries/wallet_transfer.sql": "BEGIN;\nSELECT balance FROM wallets WHERE id = 1 FOR UPDATE;\nCOMMIT;"}',
     '["judge0 run", "psql -f queries/wallet_transfer.sql"]', '350000'),
    ('ex-sql-idx-1', 'les-db-idx', 'index-query-optimization', 1, 'Bài tập SQL: Composite B-Tree Index & Leftmost Prefix Rule',
     'Tạo index (user_id, started_at DESC) và kiểm tra bằng EXPLAIN.',
     'JUDGE0_EXECUTION', 82, 'PostgreSQL SQL (Judge0)', 20,
     '["Tạo CREATE INDEX trên (user_id, started_at DESC)", "Chạy EXPLAIN"]',
     '{"queries/optimize_index.sql": "CREATE INDEX idx_sessions_user_started ON interview_sessions (user_id, started_at DESC);"}',
     '["judge0 run", "psql -f queries/optimize_index.sql"]', 'Index Scan'),
    ('ex-sd-mono-1', 'les-sd-mono', 'monolith-vs-microservices', 1, 'Bài tập Kiến trúc: Tách Schema-per-Service & Strangler Fig',
     'Định tuyến từng module từ Monolith sang Microservices không làm gián đoạn dịch vụ.',
     'JUDGE0_EXECUTION', 91, 'Java 21 / System Design (Judge0)', 20,
     '["Cài đặt routeByStranglerFig", "Tách 3 schema dữ liệu độc lập"]',
     '{"Main.java": "public class Main { public static void main(String[] args) { System.out.println(\"Schemas isolated: 3\"); } }"}',
     '["judge0 run", "curl eureka"]', 'Schemas isolated: 3'),
    ('ex-sd-master-1', 'les-sd-master', 'microservices-master-guide', 1, 'Bài tập System Design: Transactional Outbox & Idempotency Key',
     'Cài đặt IdempotentLedgerService đảm bảo chuyển tiền không bị lặp khi retry.',
     'JUDGE0_EXECUTION', 91, 'Java 21 (Judge0)', 25,
     '["Lưu idempotencyStore chống trừ tiền 2 lần", "Ghi sự kiện vào outboxEvents"]',
     '{"Main.java": "public class Main { public static void main(String[] args) { System.out.println(\"Outbox events count: 1\"); } }"}',
     '["judge0 run", "./gradlew test"]', 'Outbox events count: 1'),
    ('ex-agile-1', 'les-agile', 'agile-scrum-framework', 1, 'Bài tập Agile: Kiểm định Acceptance Criteria Gherkin & DoD',
     'Viết script kiểm tra User Story chuẩn Given-When-Then và Story Point Fibonacci.',
     'JUDGE0_EXECUTION', 93, 'JavaScript Node (Judge0)', 15,
     '["Đầy đủ Given / When / Then", "Ước lượng Fibonacci hợp lệ"]',
     '{"validateStory.js": "console.log(''READY_FOR_SPRINT'');"}',
     '["judge0 run", "node validateStory.js"]', 'READY_FOR_SPRINT'),
    ('ex-devops-vm-1', 'les-devops-vm', 'vm-server-deployment', 1, 'Lab Linux VM: Cấu hình Nginx Reverse Proxy & nginx -t',
     'Hoàn thiện Nginx server block proxy_pass sang Gateway :8080 và kiểm tra bằng nginx -t.',
     'DEVOPS_PTY_SANDBOX', 46, 'Linux Terminal / Nginx', 25,
     '["Cấu hình proxy_pass http://127.0.0.1:8080", "Pass lệnh nginx -t và verify"]',
     '{"nginx/fullstack.conf": "server { listen 80; location /api/ { proxy_pass http://127.0.0.1:8080; } }"}',
     '["nginx -t", "ss -tulpn", "verify"]', 'nginx: syntax is ok'),
    ('ex-devops-docker-1', 'les-devops-docker', 'docker-containerization', 1, 'Lab DevOps 1: Tối ưu Dockerfile Multi-stage & Non-root User',
     'Viết Dockerfile multi-stage kèm USER non-root và kiểm tra bằng hadolint trong Linux Terminal.',
     'DEVOPS_PTY_SANDBOX', 46, 'Linux Terminal / Docker + Hadolint', 25,
     '["Tách builder stage và JRE runtime stage", "Chuyển sang USER non-root", "Pass hadolint Dockerfile"]',
     '{"Dockerfile": "FROM eclipse-temurin:21-jdk-alpine AS builder\nWORKDIR /app"}',
     '["hadolint Dockerfile", "docker build -t app .", "verify"]', 'hadolint: Dockerfile passed 0 errors'),
    ('ex-devops-docker-2', 'les-devops-docker', 'docker-containerization', 2, 'Lab DevOps 2: Docker Compose PostgreSQL pgvector + Healthcheck',
     'Cấu hình PostgreSQL pgvector cổng 5433 kèm healthcheck pg_isready.',
     'DEVOPS_PTY_SANDBOX', 46, 'Linux Terminal / Docker Compose', 20,
     '["Dùng pgvector:pg17 cổng 5433:5432", "Khai báo healthcheck pg_isready", "Pass docker compose config"]',
     '{"docker-compose.yml": "services:\n  postgres-pgvector:\n    image: pgvector/pgvector:pg17"}',
     '["docker compose config", "verify"]', 'docker compose config: valid'),
    ('ex-devops-cicd-1', 'les-devops-cicd', 'ci-cd-aws-deployment', 1, 'Lab DevOps CI/CD: GitHub Actions Workflow & actionlint',
     'Thiết lập CI test Gradle + AWS OIDC deploy và kiểm tra bằng actionlint.',
     'DEVOPS_PTY_SANDBOX', 46, 'Linux Terminal / GitHub Actions', 25,
     '["Job build-test chạy ./gradlew test", "Dùng id-token: write cho OIDC", "Pass actionlint"]',
     '{".github/workflows/ci.yml": "name: Fullstack CI/CD\non: [push]"}',
     '["actionlint .github/workflows/ci.yml", "verify"]', 'actionlint: 0 errors'),
    ('ex-ai-1', 'les-ai', 'ai-integration-foundation', 1, 'Bài tập AI Engineering: Prompt Injection Defense & Tool Guardrails',
     'Bọc code ứng viên trong thẻ <candidate_code> và giới hạn maxToolSteps <= 5.',
     'JUDGE0_EXECUTION', 91, 'Java 21 / Spring AI (Judge0)', 25,
     '["Bọc code bằng <candidate_code>", "Giới hạn MAX_TOOL_STEPS = 5"]',
     '{"src/main/java/com/study/InterviewAiTools.java": "public class InterviewAiTools {}"}',
     '["judge0 run", "./gradlew test"]', 'Step 6 allowed: false')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 3. SCHEMA SANDBOX & PROGRESS & MEDIA
-- ============================================================================

CREATE TABLE IF NOT EXISTS sandbox.sandbox_sessions (
    sandbox_id VARCHAR(64) PRIMARY KEY,
    user_id UUID NOT NULL,
    lesson_slug VARCHAR(150) NOT NULL,
    exercise_id VARCHAR(64),
    environment VARCHAR(40) NOT NULL,
    execution_mode VARCHAR(40) NOT NULL DEFAULT 'JUDGE0_EXECUTION',
    status VARCHAR(32) NOT NULL DEFAULT 'RUNNING',
    working_directory VARCHAR(255) NOT NULL DEFAULT '/workspace',
    files_json TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sandbox.judge0_executions (
    id UUID PRIMARY KEY,
    sandbox_id VARCHAR(64) NOT NULL REFERENCES sandbox.sandbox_sessions(sandbox_id) ON DELETE CASCADE,
    exercise_id VARCHAR(64),
    user_id UUID NOT NULL,
    engine_mode VARCHAR(40) NOT NULL DEFAULT 'JUDGE0_LIVE',
    language_id INT NOT NULL,
    status_id INT NOT NULL,
    status_label VARCHAR(40) NOT NULL,
    time_ms INT NOT NULL,
    memory_kb INT NOT NULL,
    passed_cases INT NOT NULL,
    total_cases INT NOT NULL,
    stdout TEXT,
    stderr TEXT,
    compile_output TEXT,
    executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE sandbox.sandbox_sessions ADD COLUMN IF NOT EXISTS exercise_id VARCHAR(64);
ALTER TABLE sandbox.sandbox_sessions ADD COLUMN IF NOT EXISTS execution_mode VARCHAR(40) NOT NULL DEFAULT 'JUDGE0_EXECUTION';
ALTER TABLE sandbox.sandbox_sessions ADD COLUMN IF NOT EXISTS working_directory VARCHAR(255) NOT NULL DEFAULT '/workspace';
ALTER TABLE sandbox.sandbox_sessions ADD COLUMN IF NOT EXISTS files_json TEXT;
ALTER TABLE sandbox.sandbox_sessions ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE sandbox.judge0_executions ADD COLUMN IF NOT EXISTS exercise_id VARCHAR(64);
ALTER TABLE sandbox.judge0_executions ADD COLUMN IF NOT EXISTS engine_mode VARCHAR(40) NOT NULL DEFAULT 'JUDGE0_LIVE';
ALTER TABLE sandbox.judge0_executions ADD COLUMN IF NOT EXISTS stdout TEXT;
ALTER TABLE sandbox.judge0_executions ADD COLUMN IF NOT EXISTS stderr TEXT;
ALTER TABLE sandbox.judge0_executions ADD COLUMN IF NOT EXISTS compile_output TEXT;

CREATE TABLE IF NOT EXISTS progress.lesson_progress (
    user_id UUID NOT NULL,
    course_id VARCHAR(64) NOT NULL,
    step_key VARCHAR(150) NOT NULL,
    completed BOOLEAN NOT NULL DEFAULT TRUE,
    score INT,
    completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, step_key)
);

CREATE TABLE IF NOT EXISTS progress.user_lesson_progress (
    id VARCHAR(64) PRIMARY KEY,
    user_id UUID NOT NULL,
    lesson_slug VARCHAR(150) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'IN_PROGRESS',
    best_score INT NOT NULL DEFAULT 0,
    quiz_score INT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, lesson_slug)
);

CREATE TABLE IF NOT EXISTS progress.study_notes (
    id VARCHAR(64) PRIMARY KEY,
    user_id UUID NOT NULL,
    lesson_slug VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE progress.study_notes ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS progress.flashcards (
    id VARCHAR(64) PRIMARY KEY,
    user_id UUID NOT NULL,
    lesson_slug VARCHAR(150) NOT NULL,
    front_question TEXT NOT NULL,
    back_answer TEXT NOT NULL,
    next_review_date DATE NOT NULL DEFAULT CURRENT_DATE,
    interval_days INT NOT NULL DEFAULT 1,
    easiness_factor DOUBLE PRECISION NOT NULL DEFAULT 2.5,
    repetitions INT NOT NULL DEFAULT 0,
    last_reviewed_at TIMESTAMPTZ
);

ALTER TABLE progress.flashcards ADD COLUMN IF NOT EXISTS easiness_factor DOUBLE PRECISION NOT NULL DEFAULT 2.5;
ALTER TABLE progress.flashcards ADD COLUMN IF NOT EXISTS repetitions INT NOT NULL DEFAULT 0;
ALTER TABLE progress.flashcards ADD COLUMN IF NOT EXISTS last_reviewed_at TIMESTAMPTZ;

INSERT INTO progress.user_lesson_progress (id, user_id, lesson_slug, status, best_score, quiz_score)
VALUES
    ('prog-demo-1', '11111111-1111-1111-1111-111111111101', 'spring-boot-microservices', 'COMPLETED', 95, 100),
    ('prog-demo-2', '11111111-1111-1111-1111-111111111101', 'spring-data-jpa-hibernate', 'COMPLETED', 90, 85),
    ('prog-demo-3', '11111111-1111-1111-1111-111111111101', 'react-core', 'COMPLETED', 88, 90),
    ('prog-demo-4', '11111111-1111-1111-1111-111111111101', 'transactions-isolation-locking', 'IN_PROGRESS', 75, 70)
ON CONFLICT (user_id, lesson_slug) DO NOTHING;

CREATE TABLE IF NOT EXISTS media.video_assets (
    lesson_slug VARCHAR(150) PRIMARY KEY,
    provider VARCHAR(40) NOT NULL DEFAULT 'SUPABASE_STORAGE',
    status VARCHAR(32) NOT NULL DEFAULT 'COMING_SOON',
    stream_url VARCHAR(500),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO sandbox.sandbox_sessions (sandbox_id, user_id, lesson_slug, environment, status)
VALUES
    ('sbx-demo-001', '11111111-1111-1111-1111-111111111101', 'spring-boot-microservices', 'java-gradle', 'COMPLETED'),
    ('sbx-demo-002', '11111111-1111-1111-1111-111111111101', 'react-core', 'node-ts', 'RUNNING')
ON CONFLICT (sandbox_id) DO NOTHING;

INSERT INTO sandbox.judge0_executions (
    id, sandbox_id, user_id, language_id, status_id, status_label, time_ms, memory_kb, passed_cases, total_cases
)
VALUES
    ('33333333-3333-3333-3333-333333333301', 'sbx-demo-001', '11111111-1111-1111-1111-111111111101',
     91, 3, 'Accepted', 142, 41280, 4, 4),
    ('33333333-3333-3333-3333-333333333302', 'sbx-demo-002', '11111111-1111-1111-1111-111111111101',
     94, 6, 'Compilation Error', 0, 0, 0, 4)
ON CONFLICT (id) DO NOTHING;

INSERT INTO progress.lesson_progress (user_id, course_id, step_key, completed, score)
VALUES
    ('11111111-1111-1111-1111-111111111101', 'course-role-backend', 'course-role-backend:rb-1:reading', TRUE, 100),
    ('11111111-1111-1111-1111-111111111101', 'course-role-backend', 'course-role-backend:rb-1:ex:rb-1-ex1', TRUE, 100)
ON CONFLICT (user_id, step_key) DO NOTHING;

INSERT INTO progress.study_notes (id, user_id, lesson_slug, content)
VALUES
    ('note-demo-1', '11111111-1111-1111-1111-111111111101', 'spring-boot-microservices',
     'Luôn bật eureka.instance.prefer-ip-address: true trong Docker Compose và kết hợp Bulkhead với FallbackFactory.'),
    ('note-demo-2', '11111111-1111-1111-1111-111111111101', 'transactions-isolation-locking',
     'Tài khoản ví ghi tranh chấp cao ưu tiên Pessimistic Lock SELECT FOR UPDATE hoặc Idempotency Key.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO progress.flashcards (id, user_id, lesson_slug, front_question, back_answer, interval_days)
VALUES
    ('fc-1', '11111111-1111-1111-1111-111111111101', 'spring-boot-microservices',
     'Cơ chế hoạt động của @RefreshScope trong Spring Cloud là gì?',
     '@RefreshScope bọc Bean trong CGLIB Dynamic Proxy; khi POST /actuator/refresh, cache instance bị xóa và khởi tạo lại.', 2),
    ('fc-2', '11111111-1111-1111-1111-111111111101', 'spring-data-jpa-hibernate',
     'Lỗi N+1 Query trong JPA là gì và nêu 3 cách giải quyết?',
     'Truy vấn N cha sinh thêm N SELECT con. Khắc phục bằng LEFT JOIN FETCH, @EntityGraph hoặc @BatchSize.', 2),
    ('fc-3', '11111111-1111-1111-1111-111111111101', 'react-core',
     'React Fiber giải quyết vấn đề gì của Stack Reconciler cũ?',
     'Chuyển từ đệ quy đồng bộ sang Linked List hai chiều cho phép tạm dừng, hủy bỏ hoặc ưu tiên render work units.', 1),
    ('fc-4', '11111111-1111-1111-1111-111111111101', 'transactions-isolation-locking',
     'Khi nào chọn Optimistic Lock (@Version) vs Pessimistic Lock (SELECT FOR UPDATE)?',
     'Optimistic Lock phù hợp đọc nhiều ít xung đột; Pessimistic Lock phù hợp ghi tranh chấp cao tránh retry hàng loạt.', 2),
    ('fc-5', '11111111-1111-1111-1111-111111111101', 'index-query-optimization',
     'Leftmost Prefix Rule trên Composite Index (user_id, created_at) hoạt động ra sao?',
     'Index phục vụ lọc user_id hoặc (user_id, created_at), nhưng không tối ưu nếu truy vấn bỏ qua user_id.', 1),
    ('fc-6', '11111111-1111-1111-1111-111111111101', 'microservices-master-guide',
     'Transactional Outbox giải quyết vấn đề Dual-Write như thế nào?',
     'Ghi sự kiện vào bảng outbox cùng local transaction DB rồi CDC/Worker mới đẩy sang Kafka/RabbitMQ.', 3),
    ('fc-7', '11111111-1111-1111-1111-111111111101', 'docker-containerization',
     'Vì sao COPY build.gradle.kts trước COPY src trong Dockerfile multi-stage?',
     'Tận dụng Docker Layer Cache để không tải lại toàn bộ dependencies khi chỉ sửa mã nguồn.', 2),
    ('fc-8', '11111111-1111-1111-1111-111111111101', 'ai-integration-foundation',
     '3 guardrails bắt buộc khi cho AI Interviewer gọi @Tool chạy Judge0?',
     '1) Kiểm tra sở hữu session/userId; 2) Giới hạn cpu/mem + tắt mạng Judge0; 3) Tách thẻ <candidate_code> + maxToolSteps.', 1)
ON CONFLICT (id) DO NOTHING;

INSERT INTO media.video_assets (lesson_slug, provider, status, stream_url)
VALUES
    ('react-core', 'YOUTUBE', 'READY', 'https://www.youtube.com/embed/dQw4w9WgXcQ'),
    ('spring-boot-microservices', 'SUPABASE_STORAGE', 'COMING_SOON', NULL),
    ('docker-containerization', 'SUPABASE_STORAGE', 'COMING_SOON', NULL)
ON CONFLICT (lesson_slug) DO NOTHING;

-- ============================================================================
-- 4. SCHEMA INTERVIEW (Question Banks 3 Channels, Invitations, Applications)
-- ============================================================================

CREATE TABLE IF NOT EXISTS interview.question_banks (
    id VARCHAR(64) PRIMARY KEY,
    company_id UUID,
    author_user_id UUID NOT NULL,
    title VARCHAR(255) NOT NULL,
    organization VARCHAR(150) NOT NULL,
    visibility VARCHAR(32) NOT NULL,
    target_level VARCHAR(32) NOT NULL,
    time_limit_minutes INT NOT NULL DEFAULT 30,
    passing_score INT NOT NULL DEFAULT 75,
    language_label VARCHAR(64) NOT NULL,
    judge0_language_id INT NOT NULL DEFAULT 91,
    rubric_weights JSONB NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview.bank_questions (
    id VARCHAR(64) PRIMARY KEY,
    bank_id VARCHAR(64) NOT NULL REFERENCES interview.question_banks(id) ON DELETE CASCADE,
    sort_order INT NOT NULL DEFAULT 1,
    question_type VARCHAR(32) NOT NULL,
    prompt TEXT NOT NULL,
    expected_key_points JSONB NOT NULL,
    starter_files JSONB NOT NULL,
    public_test_cases JSONB NOT NULL,
    hidden_test_cases JSONB NOT NULL,
    max_score INT NOT NULL DEFAULT 100
);

CREATE TABLE IF NOT EXISTS interview.interview_invitations (
    id UUID PRIMARY KEY,
    bank_id VARCHAR(64) NOT NULL REFERENCES interview.question_banks(id) ON DELETE CASCADE,
    candidate_email VARCHAR(255),
    invite_token VARCHAR(64) UNIQUE NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS interview.interview_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL,
    bank_id VARCHAR(64) REFERENCES interview.question_banks(id),
    invitation_id UUID REFERENCES interview.interview_invitations(id),
    mode VARCHAR(32) NOT NULL,
    target_level VARCHAR(32) NOT NULL,
    sandbox_id VARCHAR(64),
    integrity_signals JSONB NOT NULL DEFAULT '{}'::jsonb,
    status VARCHAR(32) NOT NULL DEFAULT 'COMPLETED',
    overall_score INT,
    recommendation VARCHAR(40),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview.candidate_applications (
    id UUID PRIMARY KEY,
    bank_id VARCHAR(64) NOT NULL REFERENCES interview.question_banks(id) ON DELETE CASCADE,
    session_id UUID NOT NULL REFERENCES interview.interview_sessions(id) ON DELETE CASCADE,
    candidate_user_id UUID NOT NULL,
    source_channel VARCHAR(32) NOT NULL,
    hr_stage VARCHAR(40) NOT NULL DEFAULT 'APPLIED',
    hr_notes TEXT,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO interview.question_banks (
    id, company_id, author_user_id, title, organization, visibility, target_level,
    time_limit_minutes, passing_score, language_label, judge0_language_id, rubric_weights, status
)
VALUES
    ('bank-vietfin-java', '22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111103',
     'Thử thách Backend Java Microservices & Resilience4j', 'VietFin Tech', 'PUBLIC_CHALLENGE', 'Middle',
     35, 80, 'Java 21', 91, '{"coding":45,"theory":25,"problemSolving":20,"communication":10}'::jsonb, 'PUBLISHED'),
    ('bank-cloudscale-react', '22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111103',
     'Thử thách Frontend React Fiber & AbortController Cache', 'CloudScale Labs', 'PUBLIC_CHALLENGE', 'Junior',
     30, 75, 'TypeScript', 94, '{"coding":50,"theory":20,"problemSolving":20,"communication":10}'::jsonb, 'PUBLISHED'),
    ('bank-community-jpa', NULL, '11111111-1111-1111-1111-111111111104',
     'Bộ đề JPA N+1 Select & Hibernate Fetch Optimization', 'Cộng đồng Fullstack VN', 'COMMUNITY_PACK', 'Middle',
     25, 70, 'Java 21', 91, '{"coding":40,"theory":30,"problemSolving":20,"communication":10}'::jsonb, 'PUBLISHED'),
    ('bank-community-sql', NULL, '11111111-1111-1111-1111-111111111104',
     'Bộ đề PostgreSQL Indexing, MVCC & Isolation Levels', 'Cộng đồng DBA & Backend', 'COMMUNITY_PACK', 'Senior',
     30, 75, 'PostgreSQL SQL', 82, '{"coding":30,"theory":35,"problemSolving":25,"communication":10}'::jsonb, 'PUBLISHED'),
    ('bank-community-devops', NULL, '11111111-1111-1111-1111-111111111104',
     'Bộ đề Docker Multi-stage & GitHub Actions CI/CD', 'Cộng đồng DevOps VN', 'COMMUNITY_PACK', 'Middle',
     30, 75, 'Docker & YAML', 93, '{"coding":40,"theory":30,"problemSolving":20,"communication":10}'::jsonb, 'PUBLISHED'),
    ('bank-private-fintech', '22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111103',
     'Vòng Sàng Lọc Backend Java Senior (Riêng tư)', 'ApexPay Securities', 'PRIVATE_INVITE', 'Senior',
     40, 80, 'Java 21', 91, '{"coding":45,"theory":20,"problemSolving":25,"communication":10}'::jsonb, 'PUBLISHED'),
    ('bank-private-vietfin-senior', '22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111103',
     'Vòng Sàng Lọc Tech Lead Java & Kafka Outbox', 'VietFin Tech', 'PRIVATE_INVITE', 'Senior',
     45, 82, 'Java 21', 91, '{"coding":40,"theory":25,"problemSolving":25,"communication":10}'::jsonb, 'PUBLISHED')
ON CONFLICT (id) DO NOTHING;

INSERT INTO interview.bank_questions (
    id, bank_id, sort_order, question_type, prompt, expected_key_points, starter_files, public_test_cases, hidden_test_cases
)
VALUES
    ('bq-vf-1', 'bank-vietfin-java', 1, 'LIVE_CODING',
     'Khi progress-service timeout, cai dat ProgressServiceClient kem FallbackFactory va giai thich trang thai Half-Open.',
     '["FallbackFactory nhan Throwable cause", "Half-Open thu mot so luong request gioi han", "Ket hop Bulkhead/TimeLimiter"]'::jsonb,
     '{"ProgressServiceClient.java": "@FeignClient(name=\"PROGRESS-SERVICE\") public interface ProgressServiceClient {}"}'::jsonb,
     '[{"name":"Happy Path OpenFeign","expected":"FALLBACK_SAVED_LOCALLY"}]'::jsonb,
     '[{"name":"Hidden Slow Service Bulkhead","timeoutMs":1500}]'::jsonb),
    ('bq-ap-1', 'bank-private-fintech', 1, 'LIVE_CODING',
     'Cai dat IdempotentLedgerService su dung Idempotency Key chong tru tien hai lan khi retry.',
     '["ConcurrentHashMap.computeIfAbsent", "Idempotency key gan trang thai giao dich", "Ket hop DB unique constraint o production"]'::jsonb,
     '{"IdempotentLedgerService.java": "public class IdempotentLedgerService {}"}'::jsonb,
     '[{"name":"Single transfer","expected":"TX_SUCCESS_100000"}]'::jsonb,
     '[{"name":"100 concurrent duplicate transfers","expected":"EXECUTED_ONCE"}]'::jsonb)
ON CONFLICT (id) DO NOTHING;

INSERT INTO interview.interview_invitations (id, bank_id, candidate_email, invite_token, status, expires_at)
VALUES
    ('44444444-4444-4444-4444-444444444401', 'bank-private-fintech', 'learner@fullstack.local',
     'INV-FINTECH-2026', 'ACTIVE', NOW() + INTERVAL '30 days'),
    ('44444444-4444-4444-4444-444444444402', 'bank-private-vietfin-senior', 'learner@fullstack.local',
     'INV-VIETFIN-SENIOR', 'ACTIVE', NOW() + INTERVAL '30 days'),
    ('44444444-4444-4444-4444-444444444403', 'bank-private-fintech', 'expired@example.dev',
     'INV-EXPIRED-2025', 'EXPIRED', NOW() - INTERVAL '7 days')
ON CONFLICT (invite_token) DO NOTHING;

INSERT INTO interview.interview_sessions (
    id, user_id, bank_id, invitation_id, mode, target_level, sandbox_id, integrity_signals, status, overall_score, recommendation
)
VALUES
    ('55555555-5555-5555-5555-555555555501', '11111111-1111-1111-1111-111111111101', 'bank-vietfin-java',
     NULL, 'MIXED_FULL_LOOP', 'Middle', 'sbx-demo-001',
     '{"tab_switch_count":1,"large_paste_events":0,"duration_seconds":1420}'::jsonb, 'COMPLETED', 86, 'Hire'),
    ('55555555-5555-5555-5555-555555555502', '11111111-1111-1111-1111-111111111101', 'bank-private-fintech',
     '44444444-4444-4444-4444-444444444401', 'MIXED_FULL_LOOP', 'Senior', 'sbx-demo-001',
     '{"tab_switch_count":0,"large_paste_events":0,"duration_seconds":1890}'::jsonb, 'COMPLETED', 91, 'Strong Hire')
ON CONFLICT (id) DO NOTHING;

INSERT INTO interview.candidate_applications (
    id, bank_id, session_id, candidate_user_id, source_channel, hr_stage, hr_notes
)
VALUES
    ('66666666-6666-6666-6666-666666666601', 'bank-vietfin-java', '55555555-5555-5555-5555-555555555501',
     '11111111-1111-1111-1111-111111111101', 'PUBLIC_CHALLENGE', 'SHORTLISTED',
     'Ứng viên đạt 86/100, giải thích rõ OpenFeign FallbackFactory và @RefreshScope.'),
    ('66666666-6666-6666-6666-666666666602', 'bank-private-fintech', '55555555-5555-5555-5555-555555555502',
     '11111111-1111-1111-1111-111111111101', 'PRIVATE_INVITE', 'NEXT_ROUND',
     'Pass 5/5 Hidden Test Cases Judge0 trong 142ms, sẵn sàng vào vòng Tech Lead.')
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS interview.interview_messages (
    id UUID PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES interview.interview_sessions(id) ON DELETE CASCADE,
    turn_order INT NOT NULL,
    role VARCHAR(16) NOT NULL,
    phase VARCHAR(32) NOT NULL,
    input_channel VARCHAR(16) NOT NULL DEFAULT 'TYPING',
    content TEXT NOT NULL,
    citation_slug VARCHAR(120),
    citation_label VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview.interview_evaluations (
    id UUID PRIMARY KEY,
    session_id UUID UNIQUE NOT NULL REFERENCES interview.interview_sessions(id) ON DELETE CASCADE,
    user_id UUID NOT NULL,
    overall_score INT NOT NULL,
    recommendation VARCHAR(40) NOT NULL,
    estimated_level VARCHAR(32) NOT NULL,
    level_confidence INT NOT NULL,
    private_invite_isolated BOOLEAN NOT NULL DEFAULT FALSE,
    scorecard_json TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview.company_hiring_profiles (
    id VARCHAR(64) PRIMARY KEY,
    company_name VARCHAR(150) NOT NULL,
    archetype VARCHAR(64) NOT NULL,
    position_title VARCHAR(180) NOT NULL,
    target_level VARCHAR(32) NOT NULL,
    tech_stack_csv VARCHAR(500) NOT NULL,
    min_pass_score INT NOT NULL DEFAULT 75,
    rubric_weights_json TEXT NOT NULL,
    linked_challenge_bank_id VARCHAR(64),
    approval_status VARCHAR(32) NOT NULL DEFAULT 'APPROVED',
    is_public BOOLEAN NOT NULL DEFAULT TRUE,
    summary TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS interview.user_career_readiness (
    user_id UUID PRIMARY KEY,
    estimated_level VARCHAR(32) NOT NULL,
    level_confidence INT NOT NULL,
    weighted_score INT NOT NULL,
    evaluated_sessions INT NOT NULL DEFAULT 0,
    assessment_json TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO interview.company_hiring_profiles (
    id, company_name, archetype, position_title, target_level, tech_stack_csv,
    min_pass_score, rubric_weights_json, linked_challenge_bank_id, approval_status, is_public, summary
)
VALUES
    ('hp-vietfin-be', 'VietFin Tech', 'FINTECH_HIGH_CONCURRENCY', 'Backend Java Microservices Engineer', 'Middle',
     'java,spring,sql,microservices,kafka', 78, '{"coding":35,"theory":25,"problemSolving":20,"systemDesign":10,"communication":10}',
     'bank-vietfin-java', 'APPROVED', TRUE, 'Chú trọng tính nhất quán giao dịch, khóa dữ liệu PostgreSQL và khả năng chịu lỗi liên dịch vụ.'),
    ('hp-cloudscale-fe', 'CloudScale Labs', 'STARTUP_FULLSTACK_AGILE', 'Frontend React & TypeScript Engineer', 'Junior',
     'typescript,react,javascript,css,api', 72, '{"coding":40,"theory":20,"problemSolving":20,"systemDesign":10,"communication":10}',
     'bank-cloudscale-react', 'APPROVED', TRUE, 'Ưu tiên tốc độ giao hàng, tư duy component sạch và kiểm soát race condition phía trình duyệt.'),
    ('hp-fincore-ent', 'FinCore Enterprise', 'ENTERPRISE_MICROSERVICES', 'Fullstack Java & React Engineer', 'Middle',
     'java,spring,typescript,react,docker,sql', 75, '{"coding":30,"theory":25,"problemSolving":20,"systemDesign":15,"communication":10}',
     'bank-community-jpa', 'APPROVED', TRUE, 'Đề cao quy chuẩn kiến trúc phân tầng, bảo mật RS256, tài liệu rõ ràng và khả năng phối hợp team lớn.'),
    ('hp-novastart-out', 'NovaStart Delivery', 'OUTSOURCING_FAST_DELIVERY', 'Junior Fullstack Developer', 'Fresher',
     'java,typescript,react,sql,git', 65, '{"coding":30,"theory":20,"problemSolving":20,"systemDesign":10,"communication":20}',
     NULL, 'APPROVED', TRUE, 'Phù hợp ứng viên nền tảng vững, giao tiếp mạch lạc và học nhanh qua dự án thực tế.')
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- PHASE 7 (FR-26..FR-28 & FR-18B Admin Approval): Control Plane & Audit Logs
-- =============================================================================
ALTER TABLE IF EXISTS auth.users
    ADD COLUMN IF NOT EXISTS account_status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;

ALTER TABLE IF EXISTS auth.companies
    ADD COLUMN IF NOT EXISTS reviewed_reason TEXT;

CREATE TABLE IF NOT EXISTS auth.admin_audit_logs (
    id UUID PRIMARY KEY,
    actor_admin_id UUID,
    actor_email VARCHAR(255) NOT NULL,
    actor_name VARCHAR(150) NOT NULL,
    action VARCHAR(80) NOT NULL,
    target_type VARCHAR(40) NOT NULL,
    target_label VARCHAR(255) NOT NULL,
    reason TEXT NOT NULL,
    before_snapshot_json TEXT NOT NULL DEFAULT '{}',
    after_snapshot_json TEXT NOT NULL DEFAULT '{}',
    ip_address VARCHAR(64) NOT NULL DEFAULT '127.0.0.1',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at ON auth.admin_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_target_type ON auth.admin_audit_logs (target_type);

INSERT INTO auth.admin_audit_logs (
    id, actor_email, actor_name, action, target_type, target_label,
    reason, before_snapshot_json, after_snapshot_json, ip_address
)
VALUES
    ('99999999-9999-9999-9999-999999999001', 'admin@fullstack.local', 'Lê Quốc Quản',
     'COMPANY_VERIFIED', 'COMPANY', 'VietFin Tech (vietfin.vn)',
     'Đã xác thực tên miền doanh nghiệp @vietfin.vn và người đại diện HR.',
     '{"verificationStatus":"PENDING"}', '{"verificationStatus":"VERIFIED"}', '127.0.0.1'),
    ('99999999-9999-9999-9999-999999999002', 'admin@fullstack.local', 'Lê Quốc Quản',
     'SYSTEM_CONTROL_PLANE_READY', 'KNOWLEDGE_SYNC', 'knowledge-base/**/*.md',
     'Khởi tạo Cổng Quản trị và cơ chế bảo vệ dữ liệu dual-source.',
     '{}', '{"status":"READY"}', '127.0.0.1')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE IF EXISTS content.study_courses
    ADD COLUMN IF NOT EXISTS publish_status VARCHAR(32) NOT NULL DEFAULT 'PUBLISHED',
    ADD COLUMN IF NOT EXISTS review_status VARCHAR(32) NOT NULL DEFAULT 'APPROVED',
    ADD COLUMN IF NOT EXISTS reviewed_reason TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

UPDATE content.study_courses
SET publish_status = 'DRAFT',
    review_status = 'PENDING_REVIEW'
WHERE id = 'course-co-novacommerce'
  AND reviewed_reason IS NULL;

ALTER TABLE IF EXISTS content.lessons
    ADD COLUMN IF NOT EXISTS course_slug VARCHAR(120),
    ADD COLUMN IF NOT EXISTS content_source VARCHAR(32) NOT NULL DEFAULT 'KB_SYNC',
    ADD COLUMN IF NOT EXISTS original_kb_markdown TEXT,
    ADD COLUMN IF NOT EXISTS video_status VARCHAR(32) NOT NULL DEFAULT 'COMING_SOON',
    ADD COLUMN IF NOT EXISTS video_url VARCHAR(500),
    ADD COLUMN IF NOT EXISTS quizzes_json TEXT,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;

ALTER TABLE IF EXISTS interview.company_hiring_profiles
    ADD COLUMN IF NOT EXISTS company_domain VARCHAR(150),
    ADD COLUMN IF NOT EXISTS submitted_by_email VARCHAR(255),
    ADD COLUMN IF NOT EXISTS reviewed_reason TEXT,
    ADD COLUMN IF NOT EXISTS must_have_skills_csv VARCHAR(500),
    ADD COLUMN IF NOT EXISTS nice_to_have_skills_csv VARCHAR(500);

INSERT INTO interview.company_hiring_profiles (
    id, company_name, company_domain, archetype, position_title, target_level,
    tech_stack_csv, must_have_skills_csv, nice_to_have_skills_csv, min_pass_score,
    rubric_weights_json, linked_challenge_bank_id, approval_status, is_public,
    submitted_by_email, summary
)
VALUES
    ('hp-cloudscale-fs-pending', 'CloudScale Labs', 'cloudscale.io', 'STARTUP_FULLSTACK_AGILE',
     'Middle Fullstack Engineer (React + Java)', 'Middle',
     'typescript,react,java,spring,sql', 'TypeScript,React Hooks,Java 21,Spring Boot',
     'PostgreSQL EXPLAIN,Docker', 76,
     '{"coding":35,"theory":25,"problemSolving":20,"systemDesign":10,"communication":10}',
     'bank-cloudscale-react', 'PENDING_REVIEW', FALSE, 'talent@cloudscale.io',
     'Đề xuất bộ tiêu chí phỏng vấn Fullstack cho vòng kỹ thuật CloudScale Labs.'),
    ('hp-novapay-be-pending', 'NovaPay Gateway', 'novapay.vn', 'FINTECH_HIGH_CONCURRENCY',
     'Junior Backend Payment Engineer', 'Junior',
     'java,spring,postgresql,docker', 'Java 21,ACID Transactions,REST RFC 7807',
     'Docker Multi-stage,Redis Rate Limit', 70,
     '{"coding":35,"theory":25,"problemSolving":20,"systemDesign":10,"communication":10}',
     NULL, 'PENDING_REVIEW', FALSE, 'hiring@novapay.vn',
     'Đánh giá nền tảng Java 21, Transaction ACID và đóng gói container cơ bản.')
ON CONFLICT (id) DO NOTHING;
