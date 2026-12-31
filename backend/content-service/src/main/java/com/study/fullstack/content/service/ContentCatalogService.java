package com.study.fullstack.content.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.common.exception.ResourceNotFoundException;
import com.study.fullstack.content.entity.KnowledgeSyncDocumentEntity;
import com.study.fullstack.content.entity.KnowledgeSyncLogEntity;
import com.study.fullstack.content.entity.LessonEntity;
import com.study.fullstack.content.entity.LessonExerciseEntity;
import com.study.fullstack.content.entity.StudyCourseEntity;
import com.study.fullstack.content.model.AdminContentModels.*;
import com.study.fullstack.content.model.ContentModels.*;
import com.study.fullstack.content.repository.KnowledgeSyncDocumentJpaRepository;
import com.study.fullstack.content.repository.KnowledgeSyncLogJpaRepository;
import com.study.fullstack.content.repository.LessonExerciseJpaRepository;
import com.study.fullstack.content.repository.LessonJpaRepository;
import com.study.fullstack.content.repository.StudyCourseJpaRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

@Service
public class ContentCatalogService {

    private static final Pattern CODE_BLOCK_PATTERN = Pattern.compile("```(\\w+)?\\R([\\s\\S]*?)```");
    private static final List<String> LEVEL_LADDER = List.of("fresher", "junior", "middle", "senior");

    private final DocxToMarkdownConverter docxConverter;
    private final StudyCourseJpaRepository studyCourseRepository;
    private final LessonJpaRepository lessonRepository;
    private final LessonExerciseJpaRepository lessonExerciseRepository;
    private final KnowledgeSyncDocumentJpaRepository syncDocumentRepository;
    private final KnowledgeSyncLogJpaRepository syncLogRepository;
    private final KnowledgeSearchService knowledgeSearchService;
    private final ObjectMapper objectMapper;

    private final Map<String, TrackDto> tracks = new LinkedHashMap<>();
    private final Map<String, CourseSummaryDto> courses = new LinkedHashMap<>();
    private final Map<String, List<String>> courseLessonMappings = new LinkedHashMap<>();
    private final Map<String, List<String>> courseFallbackTracks = new LinkedHashMap<>();
    private final Map<String, String> coursePublishStatuses = new ConcurrentHashMap<>();
    private final Map<String, String> courseReviewStatuses = new ConcurrentHashMap<>();
    private final Map<String, String> courseReviewedReasons = new ConcurrentHashMap<>();
    private final Map<String, Instant> courseUpdatedAt = new ConcurrentHashMap<>();
    private final Map<String, LessonDetailDto> lessons = new ConcurrentHashMap<>();
    private final Map<String, String> originalKbMarkdownBySlug = new ConcurrentHashMap<>();
    private final Map<String, Instant> lessonUpdatedAt = new ConcurrentHashMap<>();
    private final Map<String, List<LessonExerciseDto>> exercisesByLesson = new ConcurrentHashMap<>();
    private final Map<String, SyncDocumentStatusDto> syncDocuments = new ConcurrentHashMap<>();
    private final Deque<SyncLogDto> syncLogs = new java.util.concurrent.ConcurrentLinkedDeque<>();

    @Value("${study.knowledge-base.local-directory:../knowledge-base}")
    private String localKnowledgeDir;

    @Value("${study.knowledge-base.webhook-secret:}")
    private String githubWebhookSecret;

    public ContentCatalogService(DocxToMarkdownConverter docxConverter) {
        this(docxConverter, null, null, null, null, null, new KnowledgeSearchService(), new ObjectMapper());
    }

    @Autowired
    public ContentCatalogService(
            DocxToMarkdownConverter docxConverter,
            @Autowired(required = false) StudyCourseJpaRepository studyCourseRepository,
            @Autowired(required = false) LessonJpaRepository lessonRepository,
            @Autowired(required = false) LessonExerciseJpaRepository lessonExerciseRepository,
            @Autowired(required = false) KnowledgeSyncDocumentJpaRepository syncDocumentRepository,
            @Autowired(required = false) KnowledgeSyncLogJpaRepository syncLogRepository,
            @Autowired(required = false) KnowledgeSearchService knowledgeSearchService,
            ObjectMapper objectMapper
    ) {
        this.docxConverter = docxConverter;
        this.studyCourseRepository = studyCourseRepository;
        this.lessonRepository = lessonRepository;
        this.lessonExerciseRepository = lessonExerciseRepository;
        this.syncDocumentRepository = syncDocumentRepository;
        this.syncLogRepository = syncLogRepository;
        this.knowledgeSearchService = knowledgeSearchService != null ? knowledgeSearchService : new KnowledgeSearchService();
        this.objectMapper = objectMapper != null ? objectMapper : new ObjectMapper();
    }

    @PostConstruct
    public void initializeCatalog() {
        registerSevenKnowledgeBaseTracks();
        List<StudyCourseSeed> seeds = registerMultiAxisStudyCourses();
        loadExistingSyncDocuments();
        syncLessonExercisesWithDatabase();
        syncFromKnowledgeBase(null, "STARTUP", null);
        overlayPersistedLessonsFromDatabase();
        syncStudyCoursesWithDatabase(seeds);
    }

    private void loadExistingSyncDocuments() {
        if (syncDocumentRepository == null) {
            return;
        }
        try {
            for (KnowledgeSyncDocumentEntity entity : syncDocumentRepository.findAllByOrderByLessonSlugAsc()) {
                syncDocuments.put(entity.getLessonSlug(), toSyncDocumentDto(entity));
            }
        } catch (Exception ignored) {
        }
    }

    private record StudyCourseSeed(
            String id,
            String slug,
            String trackSlug,
            String category,
            String visibility,
            String title,
            String level,
            String summary,
            String targetRole,
            String primaryLanguage,
            String targetCompany,
            int estimatedHours,
            String linkedBankId,
            List<String> tags,
            List<String> outcomes,
            List<String> lessonSlugs,
            List<String> fallbackTracks,
            int orderIndex
    ) {}

    private void registerSevenKnowledgeBaseTracks() {
        record TrackSeed(
                String id,
                String folder,
                String title,
                String desc,
                String level,
                String primaryLanguage,
                List<String> tags
        ) {}
        List<TrackSeed> seeds = List.of(
                new TrackSeed("trk-1", "1-Frontend", "1. Frontend Architecture (JS/TS & React Fiber)",
                        "JavaScript ES6+ Event Loop, TypeScript Generics/Utility Types, React Core & Fiber Architecture.",
                        "Intermediate -> Expert", "TypeScript", List.of("TypeScript", "React Fiber", "Event Loop", "Hooks")),
                new TrackSeed("trk-2", "2-Backend", "2. Backend Engineering (Java, Spring Cloud & JPA)",
                        "JVM Deep Dive, Spring Boot Microservices (Config Server, Eureka, OpenFeign, Resilience4j, Gateway), JPA/Hibernate & Kafka/RabbitMQ.",
                        "Intermediate -> Expert", "Java 21", List.of("Java", "Spring Cloud", "Eureka", "JPA/Hibernate", "Kafka")),
                new TrackSeed("trk-3", "3-Database", "3. Database Management & Optimization",
                        "ACID Transactions, Isolation Levels, Pessimistic/Optimistic Locking, B-Tree Indexing & Query Execution Plan.",
                        "Advanced", "PostgreSQL SQL", List.of("PostgreSQL", "Supabase", "Locking", "Indexing")),
                new TrackSeed("trk-4", "4-System-Design", "4. System Design & Distributed Systems",
                        "Monolith vs Microservices, Saga Pattern, Transactional Outbox, CQRS, DDD & Service Mesh.",
                        "Expert / Architect", "Distributed Systems", List.of("System Design", "Microservices", "Saga", "Outbox", "CQRS")),
                new TrackSeed("trk-5", "5-Agile-Scrum", "5. Agile & Scrum Framework in Action",
                        "Vận hành dự án chuẩn Scrum/Agile, Sprint Planning, Estimation, DoR/DoD trong doanh nghiệp.",
                        "All Levels", "Agile / Behavioral", List.of("Agile", "Scrum", "Sprint", "Conway's Law")),
                new TrackSeed("trk-6", "6-DevOps", "6. DevOps, Docker & AWS Cloud Deployment",
                        "Virtual Machine (VM) Nginx/Systemd, Docker Multi-stage Builds, CI/CD Pipelines & AWS Deployment.",
                        "Intermediate -> Advanced", "Docker & CI/CD", List.of("Docker", "CI/CD", "AWS", "Linux VM")),
                new TrackSeed("trk-7", "7-AI-Integration", "7. AI Integration Engineering (Spring Boot + LLM)",
                        "Tích hợp OpenAI/LLM vào Java Spring Boot, RAG, Vector Database, Tool Calling, Langfuse & MCP.",
                        "Advanced", "Java 21 / Spring AI", List.of("AI Engineering", "Spring AI", "RAG", "MCP"))
        );

        int order = 1;
        for (TrackSeed s : seeds) {
            String slug = s.folder().toLowerCase();
            tracks.put(slug, new TrackDto(s.id(), slug, s.title(), s.desc(), 1, order));
            courses.put(slug, new CourseSummaryDto(
                    "crs-" + order,
                    slug,
                    slug,
                    "TRACK",
                    "CORE",
                    s.title(),
                    s.level(),
                    s.desc(),
                    null,
                    s.primaryLanguage(),
                    null,
                    8,
                    null,
                    s.tags(),
                    List.of(),
                    List.of(),
                    0,
                    order
            ));
            order++;
        }
    }

    private List<StudyCourseSeed> registerMultiAxisStudyCourses() {
        List<StudyCourseSeed> seeds = List.of(
                // 1. Theo Vị trí (ROLE) — Đủ 4 Cấp độ (Fresher, Junior, Middle, Senior) x 3 Vị trí (12 khóa)
                new StudyCourseSeed(
                        "course-role-backend-fresher", "role-backend-fresher", "2-backend", "ROLE", "CORE",
                        "Nền tảng Backend Java & Spring Boot (Fresher)",
                        "Fresher",
                        "Lộ trình cho Fresher Backend: Java Core OOP, Collection, JDBC/Spring Data JPA cơ bản và REST API chuẩn HTTP.",
                        "Backend Engineer", "Java 21", null, 8, "bank-community-jpa",
                        List.of("Backend Engineer", "Fresher", "Java 21", "REST API"),
                        List.of(
                                "Nắm chắc Heap/Stack, Collections và xử lý ngoại lệ chuẩn Java 21",
                                "Xây dựng REST API Spring Boot phân tầng Controller-Service-Repository",
                                "Hiểu Entity Lifecycle cơ bản trong JPA/Hibernate và câu truy vấn SELECT an toàn"
                        ),
                        List.of("java-core-deep-dive", "spring-data-jpa-hibernate"),
                        List.of("2-backend"), 100
                ),
                new StudyCourseSeed(
                        "course-role-backend-junior", "role-backend-junior", "2-backend", "ROLE", "CORE",
                        "Thực chiến Backend Java, JPA & SQL (Junior)",
                        "Junior",
                        "Lộ trình cho Junior Backend: Xử lý lỗi N+1 JPA, Bean Validation RFC 7807, Transaction ACID và Docker hóa dịch vụ.",
                        "Backend Engineer", "Java 21", null, 11, "bank-vietfin-java",
                        List.of("Backend Engineer", "Junior", "JPA/Hibernate", "PostgreSQL SQL"),
                        List.of(
                                "Khắc phục triệt để N+1 Select với FetchType.LAZY, @BatchSize và LEFT JOIN FETCH",
                                "Nắm vững ACID Transaction, Isolation Levels và tránh Dirty Read / Lost Update",
                                "Đóng gói ứng dụng Spring Boot bằng Dockerfile multi-stage gọn nhẹ"
                        ),
                        List.of("java-core-deep-dive", "spring-data-jpa-hibernate", "transactions-isolation-locking"),
                        List.of("2-backend", "3-database"), 101
                ),
                new StudyCourseSeed(
                        "course-role-backend", "role-backend-java", "2-backend", "ROLE", "CORE",
                        "Ôn tập Backend Java Engineer (Spring Cloud & JPA)",
                        "Middle",
                        "Lộ trình chuẩn vị trí Middle Backend Java: JVM Deep Dive, Spring Cloud Microservices, tối ưu JPA/Hibernate N+1 và Locking PostgreSQL.",
                        "Backend Engineer", "Java 21", null, 14, "bank-vietfin-java",
                        List.of("Backend Engineer", "Middle", "Java 21", "Spring Cloud", "JPA/Hibernate"),
                        List.of(
                                "Thiết kế Spring Cloud Microservices với Config Server, Eureka, Gateway và OpenFeign FallbackFactory",
                                "Chẩn đoán N+1 Select Problem bằng @BatchSize, JOIN FETCH và khóa Pessimistic/Optimistic",
                                "Hiểu sâu JVM Garbage Collector, Thread Pool và Blocking vs Non-blocking I/O"
                        ),
                        List.of("java-core-deep-dive", "spring-boot-microservices", "spring-data-jpa-hibernate", "transactions-isolation-locking"),
                        List.of("2-backend", "3-database"), 102
                ),
                new StudyCourseSeed(
                        "course-role-backend-senior", "role-backend-senior", "4-system-design", "ROLE", "CORE",
                        "Kiến trúc Backend Distributed Systems (Senior)",
                        "Senior",
                        "Trọng tâm phỏng vấn Senior Backend: Transactional Outbox, Saga Pattern, Kafka Partitioning, High-Concurrency Locking và AI Tool Calling.",
                        "Backend Engineer", "Java 21", null, 16, "bank-private-fintech",
                        List.of("Backend Engineer", "Senior", "Kafka", "System Design", "High-Concurrency"),
                        List.of(
                                "Thiết kế Transactional Outbox + Idempotent Consumer đảm bảo At-least-once delivery trên Kafka",
                                "Tối ưu truy vấn hàng triệu bản ghi bằng Composite B-Tree Index và EXPLAIN ANALYZE",
                                "Áp dụng Saga Choreography/Orchestration và tích hợp AI Tool Calling an toàn"
                        ),
                        List.of("spring-boot-microservices", "message-broker-kafka-rabbitmq", "index-query-optimization", "microservices-master-guide"),
                        List.of("2-backend", "3-database", "4-system-design"), 103
                ),
                new StudyCourseSeed(
                        "course-role-frontend-fresher", "role-frontend-fresher", "1-frontend", "ROLE", "CORE",
                        "Nền tảng Frontend JavaScript & React Hooks (Fresher)",
                        "Fresher",
                        "Lộ trình cho Fresher Frontend: ES6+, Closure, Event Loop cơ bản, TypeScript Typing và quản lý State/Effect trong React 18.",
                        "Frontend Engineer", "TypeScript", null, 8, "bank-cloudscale-react",
                        List.of("Frontend Engineer", "Fresher", "JavaScript", "React Hooks"),
                        List.of(
                                "Phân biệt Stack, Heap, Closure và cơ chế bất đồng bộ Promise/async-await",
                                "Định nghĩa Interface/Type chặt chẽ với TypeScript thay thế any",
                                "Viết component React 18 sạch sẽ, tránh stale closure và memory leak trong useEffect"
                        ),
                        List.of("javascript-typescript", "react-core"),
                        List.of("1-frontend"), 104
                ),
                new StudyCourseSeed(
                        "course-role-frontend-junior", "role-frontend-junior", "1-frontend", "ROLE", "CORE",
                        "Frontend TypeScript Generics & Concurrency (Junior)",
                        "Junior",
                        "Lộ trình cho Junior Frontend: TypeScript Generics/Utility Types, Custom Hook useFetch<T>, AbortController và tối ưu re-render.",
                        "Frontend Engineer", "TypeScript", null, 10, "bank-cloudscale-react",
                        List.of("Frontend Engineer", "Junior", "TypeScript", "AbortController"),
                        List.of(
                                "Thiết kế BaseRepository<T> và API client với TypeScript Generics, Partial/Omit/Record",
                                "Xử lý Race Condition khi chuyển tab nhanh bằng AbortController cleanup",
                                "Áp dụng React.memo, useMemo và useCallback đúng chỗ không lạm dụng"
                        ),
                        List.of("javascript-typescript", "react-core"),
                        List.of("1-frontend"), 105
                ),
                new StudyCourseSeed(
                        "course-role-frontend", "role-frontend-react", "1-frontend", "ROLE", "CORE",
                        "Ôn tập Frontend React & TypeScript Engineer (Middle)",
                        "Middle",
                        "Trọng tâm phỏng vấn Middle Frontend: Event Loop Microtask/Macrotask, TypeScript Generics, React Fiber, AbortController và Concurrent Rendering.",
                        "Frontend Engineer", "TypeScript", null, 11, "bank-cloudscale-react",
                        List.of("Frontend Engineer", "Middle", "TypeScript", "React Fiber", "Hooks"),
                        List.of(
                                "Giải thích chính xác luồng thực thi Call Stack, Microtask Queue và Macrotask Queue",
                                "Cài đặt useFetch<T> hỗ trợ caching, AbortController và Concurrent useTransition",
                                "Làm chủ kiến trúc React Fiber (Render Phase vs Commit Phase) để tối ưu UI lớn"
                        ),
                        List.of("javascript-typescript", "react-core"),
                        List.of("1-frontend"), 106
                ),
                new StudyCourseSeed(
                        "course-role-frontend-senior", "role-frontend-senior", "1-frontend", "ROLE", "CORE",
                        "Kiến trúc Frontend Scale, Performance & Design System (Senior)",
                        "Senior",
                        "Chuyên sâu Senior Frontend: React Fiber Scheduling, State Architecture, Micro-frontends, Accessibility và bảo mật JWT In-memory.",
                        "Frontend Engineer", "TypeScript", null, 13, "bank-cloudscale-react",
                        List.of("Frontend Engineer", "Senior", "React Fiber", "Architecture"),
                        List.of(
                                "Thiết kế kiến trúc state phân tách rõ server cache, in-memory auth và UI local state",
                                "Chẩn đoán nghẽn Rendering, Layout Thrashing và tối ưu bundle splitting",
                                "Xây dựng Component System đạt chuẩn truy cập WCAG và đồng bộ hợp đồng API chặt chẽ"
                        ),
                        List.of("react-core", "javascript-typescript", "docker-containerization"),
                        List.of("1-frontend", "6-devops"), 107
                ),
                new StudyCourseSeed(
                        "course-role-fullstack-fresher", "role-fullstack-fresher", "2-backend", "ROLE", "CORE",
                        "Fullstack Starter: React + Spring Boot + SQL (Fresher)",
                        "Fresher",
                        "Bước đệm chuẩn bị phỏng vấn Fullstack Fresher: Kết nối React TypeScript với Spring Boot REST API và PostgreSQL.",
                        "Fullstack Engineer", "Java 21 / TypeScript", null, 10, "bank-community-jpa",
                        List.of("Fullstack Engineer", "Fresher", "Java 21", "TypeScript"),
                        List.of(
                                "Hiểu trọn vẹn vòng đời HTTP Request từ trình duyệt tới Spring Controller và PostgreSQL",
                                "Triển khai CRUD End-to-End an toàn kiểu dữ liệu giữa TypeScript DTO và Java Record",
                                "Thực hành bài tập IDE song song cả Frontend và Backend"
                        ),
                        List.of("javascript-typescript", "spring-data-jpa-hibernate"),
                        List.of("1-frontend", "2-backend"), 108
                ),
                new StudyCourseSeed(
                        "course-role-fullstack-junior", "role-fullstack-junior", "2-backend", "ROLE", "CORE",
                        "Fullstack Developer: JWT Auth, JPA & Docker (Junior)",
                        "Junior",
                        "Lộ trình cho Junior Fullstack: Luồng JWT Access/Refresh Cookie, tối ưu JPA Query, React Hooks và đóng gói Docker Compose.",
                        "Fullstack Engineer", "Java 21 / TypeScript", null, 13, "bank-vietfin-java",
                        List.of("Fullstack Engineer", "Junior", "JWT", "Docker"),
                        List.of(
                                "Thiết kế luồng xác thực JWT In-memory + HttpOnly Refresh Cookie an toàn trước XSS/CSRF",
                                "Tối ưu truy vấn database tránh N+1 và sử dụng Transaction đúng phạm vi",
                                "Chạy trọn vẹn môi trường Fullstack qua Docker Compose multi-container"
                        ),
                        List.of("react-core", "spring-data-jpa-hibernate", "docker-containerization"),
                        List.of("1-frontend", "2-backend", "6-devops"), 109
                ),
                new StudyCourseSeed(
                        "course-role-fullstack", "role-fullstack-architect", "4-system-design", "ROLE", "CORE",
                        "Ôn tập Fullstack Engineer & System Design (Middle)",
                        "Middle",
                        "Tổng hợp kiến thức thiết kế hệ thống End-to-End từ React Fiber, API Gateway, Microservices Resilience đến Docker & CI/CD.",
                        "Fullstack Engineer", "Java 21 / TypeScript", null, 18, "bank-private-fintech",
                        List.of("Fullstack Engineer", "Middle", "System Design", "Microservices", "DevOps"),
                        List.of(
                                "Thiết kế kiến trúc End-to-End từ React Frontend đến API Gateway và Service Registry",
                                "Xây dựng luồng đồng bộ OpenFeign + Resilience4j Circuit Breaker và Transactional Outbox",
                                "Triển khai Docker Multi-stage Build và CI/CD pipeline hoàn chỉnh"
                        ),
                        List.of("react-core", "spring-boot-microservices", "microservices-master-guide", "docker-containerization"),
                        List.of("1-frontend", "2-backend", "4-system-design", "6-devops"), 110
                ),
                new StudyCourseSeed(
                        "course-role-fullstack-senior", "role-fullstack-senior", "7-ai-integration", "ROLE", "CORE",
                        "Fullstack Architect & AI Platform Engineering (Senior)",
                        "Senior",
                        "Lộ trình Senior Fullstack: Distributed Systems (CQRS, Saga), High-Throughput DB, AWS CI/CD và tích hợp AI RAG + MCP.",
                        "Fullstack Engineer", "Java 21 / TypeScript", null, 20, "bank-private-fintech",
                        List.of("Fullstack Engineer", "Senior", "System Design", "AI Integration", "AWS"),
                        List.of(
                                "Hoạch định ranh giới bounded-context, Event-Driven Kafka và Saga/CQRS cho hệ thống lớn",
                                "Thiết kế kiến trúc RAG pgvector, Tool Calling guardrails và giám sát token Langfuse",
                                "Tự động hóa CI/CD OIDC deploy không downtime lên AWS"
                        ),
                        List.of("microservices-master-guide", "transactions-isolation-locking", "ci-cd-aws-deployment", "ai-integration-foundation"),
                        List.of("3-database", "4-system-design", "6-devops", "7-ai-integration"), 111
                ),

                // 2. Theo Ngôn ngữ / Công nghệ (LANGUAGE) — CORE (4 khóa)
                new StudyCourseSeed(
                        "course-lang-java", "lang-java-spring", "2-backend", "LANGUAGE", "CORE",
                        "Chuyên sâu Java 21, JVM & Spring Boot Microservices",
                        "Junior -> Senior",
                        "Nắm chắc JVM GC, Multithreading, OpenFeign + Resilience4j Circuit Breaker, Spring Data JPA @BatchSize và Message Broker.",
                        null, "Java 21", null, 12, "bank-community-jpa",
                        List.of("Java 21", "JVM", "Spring Boot", "Kafka"),
                        List.of(
                                "Quản lý bộ nhớ JVM, Garbage Collector và lập trình đa luồng an toàn với Virtual Threads",
                                "Vận hành Spring Cloud Config, Eureka Discovery và OpenFeign + Resilience4j",
                                "Xử lý bất đồng bộ với Kafka/RabbitMQ, Dead Letter Queue và Idempotency"
                        ),
                        List.of("java-core-deep-dive", "spring-boot-microservices", "spring-data-jpa-hibernate", "message-broker-kafka-rabbitmq"),
                        List.of("2-backend"), 112
                ),
                new StudyCourseSeed(
                        "course-lang-ts", "lang-typescript-react", "1-frontend", "LANGUAGE", "CORE",
                        "Chuyên sâu TypeScript 5 & React 18 Fiber",
                        "Fresher -> Middle",
                        "Thiết kế Generic BaseRepository<T>, Event Loop Microtask Queue, Fiber Reconciler và custom hook useFetch<T> an toàn concurrency.",
                        null, "TypeScript", null, 9, "bank-cloudscale-react",
                        List.of("TypeScript 5", "React 18", "Generics", "AbortController"),
                        List.of(
                                "Thành thạo Generics, Mapped Types, Discriminated Unions và Custom Type Guards",
                                "Phân tích sâu Event Loop và tránh re-render dư thừa trong cây Component",
                                "Thực hành kiểm thử logic TypeScript trực tiếp qua Judge0 Sandbox"
                        ),
                        List.of("javascript-typescript", "react-core"),
                        List.of("1-frontend"), 113
                ),
                new StudyCourseSeed(
                        "course-lang-sql", "lang-postgresql-sql", "3-database", "LANGUAGE", "CORE",
                        "Chuyên sâu PostgreSQL Transactions, Locking & Indexing",
                        "Middle -> Senior",
                        "Hiểu bản chất MVCC, Isolation Levels, Pessimistic vs Optimistic Locking, B-Tree Index và phân tích EXPLAIN ANALYZE trên Judge0.",
                        null, "PostgreSQL SQL", null, 8, "bank-community-sql",
                        List.of("PostgreSQL", "MVCC", "B-Tree Index", "SQL"),
                        List.of(
                                "Phân biệt 4 mức Isolation Levels và chọn cơ chế Locking chống Race Condition",
                                "Thiết kế Composite Index tối ưu cột chọn lọc cao và tránh Full Table Scan",
                                "Đọc hiểu EXPLAIN ANALYZE thực tế để giảm độ trễ truy vấn"
                        ),
                        List.of("transactions-isolation-locking", "index-query-optimization", "spring-data-jpa-hibernate"),
                        List.of("3-database", "2-backend"), 114
                ),
                new StudyCourseSeed(
                        "course-lang-devops", "lang-devops-cicd", "6-devops", "LANGUAGE", "CORE",
                        "Chuyên sâu Docker Multi-stage & GitHub Actions CI/CD",
                        "Junior -> Senior",
                        "Thực hành tối ưu Dockerfile multi-stage non-root, Docker Compose healthcheck, GitHub Actions pipeline và triển khai AWS Cloud.",
                        null, "Docker & CI/CD", null, 9, "bank-community-devops",
                        List.of("Docker", "CI/CD", "GitHub Actions", "AWS"),
                        List.of(
                                "Viết Dockerfile multi-stage tối ưu cache layer và chạy container dưới USER non-root",
                                "Thiết kế GitHub Actions workflow kèm lint, test matrix và OIDC deploy AWS",
                                "Vận hành hệ thống container trên Linux VM + Nginx Reverse Proxy"
                        ),
                        List.of("docker-containerization", "ci-cd-aws-deployment"),
                        List.of("6-devops"), 115
                ),

                // 3. Khóa ôn do Doanh nghiệp công khai (COMPANY_PUBLIC)
                new StudyCourseSeed(
                        "course-co-vietfin", "company-vietfin-tech", "2-backend", "COMPANY", "COMPANY_PUBLIC",
                        "Lộ trình ôn thi VietFin Tech (Backend Microservices)",
                        "Middle",
                        "Ôn sát vòng phỏng vấn VietFin Tech: Service Discovery Eureka, OpenFeign FallbackFactory, Resilience4j và thiết kế thanh toán ổn định.",
                        "Backend Engineer", "Java 21", "VietFin Tech", 10, "bank-vietfin-java",
                        List.of("VietFin Tech", "OpenFeign", "Resilience4j", "Microservices"),
                        List.of(
                                "Hiểu kiến trúc thanh toán phân tán và xử lý Circuit Breaker Fallback",
                                "Đáp ứng tiêu chuẩn đánh giá vòng Public Challenge của VietFin Tech"
                        ),
                        List.of("spring-boot-microservices", "microservices-master-guide", "spring-data-jpa-hibernate"),
                        List.of("2-backend", "4-system-design"), 201
                ),
                new StudyCourseSeed(
                        "course-co-cloudscale", "company-cloudscale-labs", "1-frontend", "COMPANY", "COMPANY_PUBLIC",
                        "Lộ trình ôn thi CloudScale Labs (Frontend React/TS)",
                        "Junior -> Middle",
                        "Chuẩn bị cho thử thách Live Coding của CloudScale Labs: Race Condition với AbortController, TypeScript Strict và tối ưu re-render.",
                        "Frontend Engineer", "TypeScript", "CloudScale Labs", 8, "bank-cloudscale-react",
                        List.of("CloudScale Labs", "React Fiber", "TypeScript", "Caching"),
                        List.of(
                                "Xử lý concurrency trên UI Dashboard dữ liệu thời gian thực",
                                "Hoàn thiện bộ bài tập Live Coding chuẩn CloudScale Labs"
                        ),
                        List.of("javascript-typescript", "react-core"),
                        List.of("1-frontend"), 202
                ),
                new StudyCourseSeed(
                        "course-co-novacommerce", "company-novacommerce-fresher", "2-backend", "COMPANY", "COMPANY_PUBLIC",
                        "Lộ trình Fresher Fullstack NovaCommerce (E-Commerce Bootcamp)",
                        "Fresher -> Junior",
                        "Khóa ôn tuyển dụng Fresher/Junior của NovaCommerce: Giỏ hàng REST API, quản lý tồn kho SQL Transaction và giao diện React.",
                        "Fullstack Engineer", "Java 21 / TypeScript", "NovaCommerce", 8, "bank-community-jpa",
                        List.of("NovaCommerce", "Fresher", "E-Commerce", "Transaction"),
                        List.of(
                                "Xử lý trừ tồn kho an toàn không âm bằng Transaction SQL",
                                "Hoàn thiện API giỏ hàng & checkout kết nối Frontend React"
                        ),
                        List.of("javascript-typescript", "transactions-isolation-locking"),
                        List.of("1-frontend", "3-database"), 203
                ),

                // 4. Khóa nội bộ (COMPANY_PRIVATE) — Ẩn hoàn toàn khỏi danh mục công khai
                new StudyCourseSeed(
                        "course-co-apexpay", "company-apexpay-securities", "4-system-design", "COMPANY", "COMPANY_PRIVATE",
                        "Lộ trình ôn thi ApexPay Securities (Senior Backend High-Concurrency)",
                        "Senior",
                        "Chinh phục vòng sàng lọc Strict Mode của ApexPay: Idempotency Key, Locking giao dịch tài chính, Transactional Outbox và Saga Pattern.",
                        "Senior Backend Engineer", "Java 21", "ApexPay Securities", 14, "bank-private-fintech",
                        List.of("ApexPay Securities", "High-Concurrency", "Idempotency", "Saga"),
                        List.of(
                                "Thiết kế Idempotency Key cho hệ thống lệnh chứng khoán",
                                "Tối ưu Locking giao dịch tài chính chịu tải cao"
                        ),
                        List.of("transactions-isolation-locking", "microservices-master-guide", "spring-boot-microservices", "message-broker-kafka-rabbitmq"),
                        List.of("3-database", "4-system-design", "2-backend"), 204
                )
        );

        for (StudyCourseSeed s : seeds) {
            courses.put(s.slug(), toCourseSummary(s, List.of(), s.lessonSlugs().size()));
            courseLessonMappings.put(s.slug(), s.lessonSlugs());
            courseFallbackTracks.put(s.slug(), s.fallbackTracks());
            if ("course-co-novacommerce".equals(s.id())) {
                coursePublishStatuses.put(s.slug(), "DRAFT");
                courseReviewStatuses.put(s.slug(), "PENDING_REVIEW");
            } else {
                coursePublishStatuses.put(s.slug(), "PUBLISHED");
                courseReviewStatuses.put(s.slug(), "APPROVED");
            }
        }
        return seeds;
    }

    private void syncStudyCoursesWithDatabase(List<StudyCourseSeed> seeds) {
        if (studyCourseRepository == null) {
            refreshCourseSummariesFromResolvedLessons();
            return;
        }

        for (StudyCourseSeed s : seeds) {
            if (studyCourseRepository.findById(s.id()).isEmpty()) {
                StudyCourseEntity entity = new StudyCourseEntity();
                entity.setId(s.id());
                entity.setSlug(s.slug());
                entity.setTrackSlug(s.trackSlug());
                entity.setCategory(s.category());
                entity.setVisibility(s.visibility());
                entity.setTitle(s.title());
                entity.setSummary(s.summary());
                entity.setTargetRole(s.targetRole());
                entity.setPrimaryLanguage(s.primaryLanguage());
                entity.setTargetCompany(s.targetCompany());
                entity.setLevel(s.level());
                entity.setEstimatedHours(s.estimatedHours());
                entity.setLinkedQuestionBankId(s.linkedBankId());
                entity.setTagsCsv(String.join(",", s.tags()));
                entity.setOutcomesJson(writeJsonString(s.outcomes()));
                entity.setLessonSlugsJson(writeJsonString(s.lessonSlugs()));
                entity.setOrderIndex(s.orderIndex());
                if ("course-co-novacommerce".equals(s.id())) {
                    entity.setPublishStatus("DRAFT");
                    entity.setReviewStatus("PENDING_REVIEW");
                } else {
                    entity.setPublishStatus("PUBLISHED");
                    entity.setReviewStatus("APPROVED");
                }
                studyCourseRepository.save(entity);
            }
        }

        for (StudyCourseEntity entity : studyCourseRepository.findAllByOrderByOrderIndexAsc()) {
            List<String> lessonSlugs = readJsonStringList(entity.getLessonSlugsJson());
            if (!lessonSlugs.isEmpty()) {
                courseLessonMappings.put(entity.getSlug(), lessonSlugs);
            }
            List<String> outcomes = readJsonStringList(entity.getOutcomesJson());
            List<String> tags = entity.getTagsCsv() != null && !entity.getTagsCsv().isBlank()
                    ? Arrays.stream(entity.getTagsCsv().split(","))
                        .map(String::trim)
                        .filter(t -> !t.isEmpty())
                        .toList()
                    : List.of();
            String trackSlug = entity.getTrackSlug() != null ? entity.getTrackSlug() : "2-backend";
            CourseSummaryDto temp = new CourseSummaryDto(
                    entity.getId(),
                    trackSlug,
                    entity.getSlug(),
                    entity.getCategory(),
                    entity.getVisibility(),
                    entity.getTitle(),
                    entity.getLevel(),
                    entity.getSummary(),
                    entity.getTargetRole(),
                    entity.getPrimaryLanguage(),
                    entity.getTargetCompany(),
                    entity.getEstimatedHours(),
                    entity.getLinkedQuestionBankId(),
                    tags,
                    outcomes,
                    List.of(),
                    lessonSlugs.size(),
                    entity.getOrderIndex()
            );
            courses.put(entity.getSlug(), temp);
            coursePublishStatuses.put(entity.getSlug(), entity.getPublishStatus());
            courseReviewStatuses.put(entity.getSlug(), entity.getReviewStatus());
            if (entity.getReviewedReason() != null && !entity.getReviewedReason().isBlank()) {
                courseReviewedReasons.put(entity.getSlug(), entity.getReviewedReason());
            } else {
                courseReviewedReasons.remove(entity.getSlug());
            }
            courseUpdatedAt.put(entity.getSlug(), entity.getUpdatedAt() != null ? entity.getUpdatedAt() : Instant.now());
        }

        refreshCourseSummariesFromResolvedLessons();
    }

    private void refreshCourseSummariesFromResolvedLessons() {
        for (Map.Entry<String, CourseSummaryDto> entry : new ArrayList<>(courses.entrySet())) {
            courses.put(entry.getKey(), enrichWithLessons(entry.getValue()));
        }
    }

    private CourseSummaryDto enrichWithLessons(CourseSummaryDto base) {
        List<LessonSummaryDto> lessonSummaries = buildLessonSummaries(base);
        int count = lessonSummaries.size();
        if (count == 0 && courseLessonMappings.containsKey(base.slug())) {
            count = courseLessonMappings.get(base.slug()).size();
        }
        return new CourseSummaryDto(
                base.id(),
                base.trackSlug(),
                base.slug(),
                base.category(),
                base.visibility(),
                base.title(),
                base.level(),
                base.summary(),
                base.targetRole(),
                base.primaryLanguage(),
                base.targetCompany(),
                base.estimatedHours(),
                base.linkedQuestionBankId(),
                base.tags(),
                base.outcomes(),
                lessonSummaries,
                count,
                base.orderIndex()
        );
    }

    private CourseSummaryDto toCourseSummary(
            StudyCourseSeed s,
            List<LessonSummaryDto> lessonSummaries,
            int lessonCount
    ) {
        return new CourseSummaryDto(
                s.id(),
                s.trackSlug(),
                s.slug(),
                s.category(),
                s.visibility(),
                s.title(),
                s.level(),
                s.summary(),
                s.targetRole(),
                s.primaryLanguage(),
                s.targetCompany(),
                s.estimatedHours(),
                s.linkedBankId(),
                s.tags(),
                s.outcomes(),
                lessonSummaries,
                lessonCount,
                s.orderIndex()
        );
    }

    public List<TrackDto> getAllTracks() {
        return new ArrayList<>(tracks.values());
    }

    public List<CourseSummaryDto> getCourses(String trackSlug) {
        return getCourses(trackSlug, null, null, null, null, null, null, false);
    }

    public List<CourseSummaryDto> getCourses(
            String trackSlug,
            String category,
            String role,
            String language,
            String company,
            String q
    ) {
        return getCourses(trackSlug, category, role, language, null, company, q, false);
    }

    public List<CourseSummaryDto> getCourses(
            String trackSlug,
            String category,
            String role,
            String language,
            String level,
            String company,
            String q,
            boolean includeTrackCourses
    ) {
        String normalizedTrack = normalize(trackSlug);
        String normalizedCategory = normalize(category);
        String normalizedRole = normalize(role);
        String normalizedLanguage = normalize(language);
        String normalizedLevel = normalize(level);
        String normalizedCompany = normalize(company);
        String normalizedQuery = normalize(q);

        return courses.values().stream()
                .filter(c -> !"COMPANY_PRIVATE".equalsIgnoreCase(c.visibility()))
                .filter(c -> "PUBLISHED".equalsIgnoreCase(coursePublishStatuses.getOrDefault(c.slug(), "PUBLISHED")))
                .filter(c -> !isCompanyCourse(c) || "APPROVED".equalsIgnoreCase(courseReviewStatuses.getOrDefault(c.slug(), "APPROVED")))
                .filter(c -> includeTrackCourses || normalizedCategory != null || !"TRACK".equalsIgnoreCase(c.category()))
                .filter(c -> normalizedTrack == null || c.trackSlug().equalsIgnoreCase(normalizedTrack))
                .filter(c -> normalizedCategory == null || c.category().equalsIgnoreCase(normalizedCategory))
                .filter(c -> normalizedRole == null || containsIgnoreCase(c.targetRole(), normalizedRole))
                .filter(c -> normalizedLanguage == null || containsIgnoreCase(c.primaryLanguage(), normalizedLanguage))
                .filter(c -> normalizedLevel == null || matchesLevelFilter(c.level(), normalizedLevel))
                .filter(c -> normalizedCompany == null || containsIgnoreCase(c.targetCompany(), normalizedCompany))
                .filter(c -> normalizedQuery == null || matchesCourseQuery(c, normalizedQuery))
                .map(this::enrichWithLessons)
                .sorted(Comparator.comparingInt(CourseSummaryDto::orderIndex))
                .toList();
    }

    public CourseDetailDto getCourseBySlug(String courseSlug) {
        CourseSummaryDto course = courses.get(courseSlug.toLowerCase());
        if (course == null) {
            throw new ResourceNotFoundException("Course", courseSlug);
        }
        List<LessonSummaryDto> courseLessons = buildLessonSummaries(course);

        return new CourseDetailDto(
                course.id(),
                course.trackSlug(),
                course.slug(),
                course.category(),
                course.visibility(),
                course.title(),
                course.level(),
                course.summary(),
                course.targetRole(),
                course.primaryLanguage(),
                course.targetCompany(),
                course.estimatedHours(),
                course.linkedQuestionBankId(),
                course.tags(),
                course.outcomes(),
                courseLessons
        );
    }

    private List<LessonSummaryDto> buildLessonSummaries(CourseSummaryDto course) {
        List<LessonDetailDto> resolved = resolveLessonsForCourse(course);
        List<LessonSummaryDto> courseLessons = new ArrayList<>();
        int idx = 1;
        for (LessonDetailDto l : resolved) {
            courseLessons.add(new LessonSummaryDto(
                    l.id(),
                    l.slug(),
                    l.moduleTitle(),
                    l.title(),
                    l.durationMinutes(),
                    l.videoStatus(),
                    l.labEnvironment(),
                    idx++,
                    getExercisesByLessonSlug(l.slug())
            ));
        }
        return courseLessons;
    }

    private List<LessonDetailDto> resolveLessonsForCourse(CourseSummaryDto course) {
        List<String> mappedSlugs = courseLessonMappings.get(course.slug());
        if (mappedSlugs != null) {
            List<LessonDetailDto> ordered = new ArrayList<>();
            Set<String> seen = new HashSet<>();
            for (String lessonSlug : mappedSlugs) {
                LessonDetailDto match = lessons.get(lessonSlug);
                if (match != null && seen.add(match.slug())) {
                    ordered.add(match);
                }
            }
            if (!ordered.isEmpty()) {
                return ordered;
            }
            List<String> fallbackTracks = courseFallbackTracks.getOrDefault(course.slug(), List.of());
            return lessons.values().stream()
                    .filter(l -> fallbackTracks.stream().anyMatch(t -> t.equalsIgnoreCase(l.courseSlug())))
                    .sorted(Comparator.comparing(LessonDetailDto::slug))
                    .toList();
        }
        return lessons.values().stream()
                .filter(l -> l.courseSlug().equalsIgnoreCase(course.slug()))
                .sorted(Comparator.comparing(LessonDetailDto::slug))
                .toList();
    }

    public static boolean matchesLevelFilter(String courseLevel, String requestedLevel) {
        if (requestedLevel == null || requestedLevel.isBlank() || "ALL".equalsIgnoreCase(requestedLevel)) {
            return true;
        }
        if (courseLevel == null || courseLevel.isBlank()) {
            return false;
        }
        String courseLower = courseLevel.toLowerCase();
        String reqLower = requestedLevel.trim().toLowerCase();
        if ("all levels".equals(courseLower) || courseLower.contains(reqLower)) {
            return true;
        }
        int targetIdx = LEVEL_LADDER.indexOf(reqLower);
        if (targetIdx < 0) {
            return false;
        }
        if (courseLower.contains("->")) {
            String[] parts = courseLower.split("->");
            int startIdx = mapTermToLevelIndex(parts[0].trim(), 0);
            int endIdx = mapTermToLevelIndex(parts[1].trim(), LEVEL_LADDER.size() - 1);
            return targetIdx >= Math.min(startIdx, endIdx) && targetIdx <= Math.max(startIdx, endIdx);
        }
        if (courseLower.contains("intermediate") && (targetIdx == 1 || targetIdx == 2)) {
            return true;
        }
        if ((courseLower.contains("advanced") || courseLower.contains("expert")) && targetIdx >= 2) {
            return true;
        }
        return false;
    }

    private static int mapTermToLevelIndex(String term, int fallback) {
        if (term.contains("fresher")) return 0;
        if (term.contains("junior")) return 1;
        if (term.contains("middle") || term.contains("intermediate")) return 2;
        if (term.contains("senior") || term.contains("advanced") || term.contains("expert")) return 3;
        return fallback;
    }

    private String writeJsonString(List<String> values) {
        try {
            return objectMapper.writeValueAsString(values != null ? values : List.of());
        } catch (Exception ex) {
            return "[]";
        }
    }

    private List<String> readJsonStringList(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    private static String normalize(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static boolean containsIgnoreCase(String source, String needle) {
        return source != null && source.toLowerCase().contains(needle.toLowerCase());
    }

    private static boolean matchesCourseQuery(CourseSummaryDto c, String q) {
        String lower = q.toLowerCase();
        return containsIgnoreCase(c.title(), lower)
                || containsIgnoreCase(c.summary(), lower)
                || containsIgnoreCase(c.targetRole(), lower)
                || containsIgnoreCase(c.primaryLanguage(), lower)
                || containsIgnoreCase(c.targetCompany(), lower)
                || containsIgnoreCase(c.level(), lower)
                || c.tags().stream().anyMatch(t -> t.toLowerCase().contains(lower));
    }

    private void syncLessonExercisesWithDatabase() {
        List<LessonExerciseDto> defaults = LessonExerciseCatalogSeeder.buildDefaultExercises();
        if (lessonExerciseRepository == null) {
            cacheExercises(defaults);
            return;
        }

        for (LessonExerciseDto ex : defaults) {
            if (!lessonExerciseRepository.existsById(ex.id())) {
                LessonExerciseEntity entity = new LessonExerciseEntity();
                entity.setId(ex.id());
                entity.setLessonId("les-" + ex.lessonSlug());
                entity.setLessonSlug(ex.lessonSlug());
                entity.setSortOrder(ex.sortOrder());
                entity.setTitle(ex.title());
                entity.setSummary(ex.summary());
                entity.setExecutionMode(ex.executionMode());
                entity.setJudge0LanguageId(ex.judge0LanguageId());
                entity.setLanguageLabel(ex.languageLabel());
                entity.setDurationMinutes(ex.durationMinutes());
                entity.setChecklistJson(writeJsonObject(ex.checklist()));
                entity.setStarterFilesJson(writeJsonObject(ex.starterFiles()));
                entity.setVerificationRulesJson(writeJsonObject(ex.verificationRules()));
                entity.setLinuxCommandsJson(writeJsonObject(ex.linuxCommands()));
                entity.setSampleStdin(ex.sampleStdin());
                entity.setExpectedOutput(ex.expectedOutput());
                lessonExerciseRepository.save(entity);
            }
        }

        List<LessonExerciseDto> persisted = lessonExerciseRepository.findAllByOrderByLessonSlugAscSortOrderAsc().stream()
                .map(this::toExerciseDto)
                .toList();
        cacheExercises(persisted.isEmpty() ? defaults : persisted);
    }

    private void cacheExercises(List<LessonExerciseDto> items) {
        exercisesByLesson.clear();
        for (LessonExerciseDto ex : items) {
            exercisesByLesson
                    .computeIfAbsent(ex.lessonSlug(), k -> new ArrayList<>())
                    .add(ex);
        }
    }

    private LessonExerciseDto toExerciseDto(LessonExerciseEntity entity) {
        return new LessonExerciseDto(
                entity.getId(),
                entity.getLessonSlug(),
                entity.getSortOrder(),
                entity.getTitle(),
                entity.getSummary(),
                entity.getExecutionMode(),
                entity.getJudge0LanguageId(),
                entity.getLanguageLabel(),
                entity.getDurationMinutes(),
                readJsonStringList(entity.getChecklistJson()),
                readJsonStringMap(entity.getStarterFilesJson()),
                readVerificationRules(entity.getVerificationRulesJson()),
                readJsonStringList(entity.getLinuxCommandsJson()),
                entity.getSampleStdin() != null ? entity.getSampleStdin() : "",
                entity.getExpectedOutput() != null ? entity.getExpectedOutput() : ""
        );
    }

    private String writeJsonObject(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception ex) {
            return "[]";
        }
    }

    private Map<String, String> readJsonStringMap(String json) {
        if (json == null || json.isBlank()) {
            return Map.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return Map.of();
        }
    }

    private List<ExerciseVerificationRuleDto> readVerificationRules(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return List.of();
        }
    }

    public List<LessonExerciseDto> getExercisesByLessonSlug(String lessonSlug) {
        return exercisesByLesson.getOrDefault(lessonSlug, List.of());
    }

    public LessonDetailDto getLessonBySlug(String lessonSlug) {
        LessonDetailDto lesson = lessons.get(lessonSlug);
        if (lesson == null) {
            throw new ResourceNotFoundException("Lesson", lessonSlug);
        }
        return new LessonDetailDto(
                lesson.id(),
                lesson.courseSlug(),
                lesson.moduleTitle(),
                lesson.slug(),
                lesson.title(),
                lesson.durationMinutes(),
                lesson.videoStatus(),
                lesson.videoUrl(),
                lesson.sourcePath(),
                lesson.readingMarkdown(),
                lesson.labEnvironment(),
                lesson.labChecklist(),
                lesson.starterFiles(),
                lesson.quizzes(),
                getExercisesByLessonSlug(lesson.slug())
        );
    }

    public KnowledgeSearchResponse searchKnowledgeBase(String query, String mode, String trackSlug, int limit) {
        return knowledgeSearchService.search(query, mode, trackSlug, limit);
    }

    public SyncHistoryResponse getSyncHistory() {
        List<SyncLogDto> logs;
        if (syncLogRepository != null) {
            logs = syncLogRepository.findTop20ByOrderBySyncedAtDesc().stream()
                    .map(this::toSyncLogDto)
                    .toList();
            if (logs.isEmpty() && !syncLogs.isEmpty()) {
                logs = new ArrayList<>(syncLogs);
            }
        } else {
            logs = new ArrayList<>(syncLogs);
        }
        List<SyncDocumentStatusDto> docs = syncDocuments.values().stream()
                .sorted(Comparator.comparing(SyncDocumentStatusDto::lessonSlug))
                .toList();
        return new SyncHistoryResponse(logs, docs, docs.size(), knowledgeSearchService.getTotalChunkCount());
    }

    public KnowledgeSyncResponse syncFromKnowledgeBase(KnowledgeSyncRequest req) {
        return syncFromKnowledgeBase(req, "MANUAL", null);
    }

    public KnowledgeSyncResponse syncFromKnowledgeBase(
            KnowledgeSyncRequest req,
            String triggerSource,
            String commitSha
    ) {
        boolean forceReindex = req != null && Boolean.TRUE.equals(req.forceReindex());
        List<String> imported = new ArrayList<>();
        int addedCount = 0;
        int updatedCount = 0;
        int unchangedCount = 0;
        int skippedAdminCount = 0;
        int indexedChunksTotal = 0;
        Instant now = Instant.now();

        Path dir = resolveKnowledgeBaseDirectory();
        if (dir != null && Files.exists(dir)) {
            try (Stream<Path> walk = Files.walk(dir, 3)) {
                List<Path> files = walk.filter(Files::isRegularFile)
                        .filter(p -> {
                            String name = p.getFileName().toString().toLowerCase(Locale.ROOT);
                            return (name.endsWith(".md") || name.endsWith(".docx"))
                                    && !name.equals("readme.md")
                                    && !name.equals("fullstack-architecture-notes.md");
                        })
                        .sorted()
                        .toList();

                int idx = 1;
                for (Path file : files) {
                    String fileName = file.getFileName().toString();
                    String baseName = fileName.replaceFirst("\\.[^.]+$", "");
                    String parentFolder = file.getParent() != null ? file.getParent().getFileName().toString() : "2-Backend";
                    String courseSlug = courses.containsKey(parentFolder.toLowerCase(Locale.ROOT))
                            ? parentFolder.toLowerCase(Locale.ROOT)
                            : "2-backend";
                    String slug = baseName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-");
                    boolean isDocx = fileName.toLowerCase(Locale.ROOT).endsWith(".docx");
                    String sourcePath = "Knowledge Base/" + parentFolder + "/" + fileName;

                    byte[] rawBytes = Files.readAllBytes(file);
                    String contentHash = KnowledgeSearchService.sha256Hex(rawBytes);

                    SyncDocumentStatusDto previous = syncDocuments.get(slug);
                    if (previous != null && "ADMIN_MANAGED".equalsIgnoreCase(previous.contentSource()) && !forceReindex) {
                        skippedAdminCount++;
                        continue;
                    }
                    if (previous != null
                            && contentHash.equals(previous.contentHash())
                            && lessons.containsKey(slug)
                            && !forceReindex) {
                        unchangedCount++;
                        imported.add(parentFolder + "/" + fileName);
                        idx++;
                        continue;
                    }

                    String markdown;
                    if (isDocx) {
                        try (InputStream in = new ByteArrayInputStream(rawBytes)) {
                            markdown = docxConverter.convert(in, baseName);
                        }
                    } else {
                        markdown = new String(rawBytes, StandardCharsets.UTF_8)
                                .replace("\r\n", "\n")
                                .replace("\r", "\n");
                    }

                    String title = extractMarkdownTitle(markdown, baseName);
                    List<LessonExerciseDto> lessonExercises = getExercisesByLessonSlug(slug);
                    String env = courseSlug.startsWith("6-devops")
                            ? "linux-devops"
                            : (courseSlug.startsWith("1-frontend") ? "node-ts" : "java-gradle");
                    Map<String, String> starterFiles = !lessonExercises.isEmpty() && !lessonExercises.get(0).starterFiles().isEmpty()
                            ? lessonExercises.get(0).starterFiles()
                            : extractCodeDemoFiles(markdown, baseName, env);
                    List<String> checklist = !lessonExercises.isEmpty() && !lessonExercises.get(0).checklist().isEmpty()
                            ? lessonExercises.get(0).checklist()
                            : List.of(
                                    "Đọc kỹ từ mức Beginner -> Intermediate -> Advanced -> Expert",
                                    "Thực hành chạy và chỉnh sửa phần Code Demo trong VSCode Web IDE bên phải",
                                    "Trả lời bộ câu hỏi kiểm tra ở cuối bài trước khi đánh dấu hoàn thành"
                            );

                    LessonDetailDto lesson = new LessonDetailDto(
                            "les-" + idx++,
                            courseSlug,
                            "Chuyên đề: " + parentFolder,
                            slug,
                            title,
                            40,
                            "COMING_SOON",
                            null,
                            sourcePath,
                            markdown,
                            env,
                            checklist,
                            starterFiles,
                            List.of(
                                    new QuizQuestionDto(
                                            "q-" + slug,
                                            "Bạn đã hoàn thành phân tích Sơ đồ Kiến trúc & chạy thử Code Demo của bài '" + title + "' chưa?",
                                            List.of(
                                                    "Đã nắm vững lý thuyết, chạy thử Code Demo và ôn tập Interview Questions",
                                                    "Đang thực hành phần Code Demo trên Web IDE",
                                                    "Cần đưa vào hàng đợi Spaced Repetition để ôn lại sau"
                                            ),
                                            0,
                                            "Theo hướng dẫn trong Knowledge Base/README.md: luôn đọc sơ đồ kiến trúc, chạy thử Code Demo và dùng Best Practices làm checklist."
                                    )
                            ),
                            lessonExercises
                    );
                    lessons.put(slug, lesson);
                    originalKbMarkdownBySlug.put(slug, markdown);
                    lessonUpdatedAt.put(slug, now);
                    imported.add(parentFolder + "/" + fileName);

                    int chunkCount = knowledgeSearchService.indexLesson(slug, courseSlug, title, sourcePath, markdown, forceReindex);
                    indexedChunksTotal += chunkCount;

                    if (previous == null) {
                        addedCount++;
                    } else {
                        updatedCount++;
                    }

                    persistSyncDocument(new SyncDocumentStatusDto(
                            slug,
                            sourcePath,
                            isDocx ? "DOCX" : "MD",
                            contentHash,
                            "KB_SYNC",
                            title,
                            chunkCount,
                            commitSha,
                            now.toString()
                    ));
                }
            } catch (Exception ignored) {
            }
        }

        // Bảo đảm luôn có LessonDetail + index tìm kiếm cho toàn bộ 15 bài học nếu chạy ở môi trường không gắn knowledge-base/
        for (Map.Entry<String, List<LessonExerciseDto>> entry : exercisesByLesson.entrySet()) {
            String slug = entry.getKey();
            if (!lessons.containsKey(slug) && !entry.getValue().isEmpty()) {
                LessonExerciseDto firstEx = entry.getValue().get(0);
                String env = "DEVOPS_PTY_SANDBOX".equals(firstEx.executionMode())
                        ? "linux-devops"
                        : (slug.contains("react") || slug.contains("javascript") ? "node-ts" : "java-gradle");
                String fallbackCourseSlug = env.equals("linux-devops") ? "6-devops" : (env.equals("node-ts") ? "1-frontend" : "2-backend");
                String fallbackMd = "# " + firstEx.title() + "\n\n" + firstEx.summary();
                lessons.put(slug, new LessonDetailDto(
                        "les-" + slug,
                        fallbackCourseSlug,
                        "Knowledge Base",
                        slug,
                        firstEx.title(),
                        firstEx.durationMinutes(),
                        "COMING_SOON",
                        null,
                        "Knowledge Base/" + slug + ".md",
                        fallbackMd,
                        env,
                        firstEx.checklist(),
                        firstEx.starterFiles(),
                        List.of(),
                        entry.getValue()
                ));
                originalKbMarkdownBySlug.putIfAbsent(slug, fallbackMd);
                lessonUpdatedAt.putIfAbsent(slug, now);
                int chunkCount = knowledgeSearchService.indexLesson(
                        slug, fallbackCourseSlug, firstEx.title(), "Knowledge Base/" + slug + ".md", fallbackMd, false
                );
                indexedChunksTotal += chunkCount;
                addedCount++;
            }
        }

        String sourceUrl = (req != null && req.githubRepoUrl() != null && !req.githubRepoUrl().isBlank())
                ? req.githubRepoUrl().trim()
                : "https://github.com/HigaWateru/docx-readme-onlyread/tree/main/Knowledge%20Base";
        String effectiveTrigger = (triggerSource == null || triggerSource.isBlank()) ? "MANUAL" : triggerSource;

        SyncLogDto logDto = persistSyncLog(
                effectiveTrigger,
                commitSha,
                sourceUrl,
                addedCount,
                updatedCount,
                unchangedCount,
                skippedAdminCount,
                indexedChunksTotal,
                now
        );

        List<SyncDocumentStatusDto> docList = syncDocuments.values().stream()
                .sorted(Comparator.comparing(SyncDocumentStatusDto::lessonSlug))
                .toList();

        return new KnowledgeSyncResponse(
                sourceUrl,
                effectiveTrigger,
                commitSha,
                imported.size(),
                addedCount,
                updatedCount,
                unchangedCount,
                skippedAdminCount,
                indexedChunksTotal,
                imported,
                docList,
                logDto.syncedAt()
        );
    }

    public KnowledgeSyncResponse uploadAndSyncDocx(MultipartFile file, String trackSlug) {
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Tệp .docx tải lên không được để trống.");
        }
        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document.docx";
        if (!originalName.toLowerCase(Locale.ROOT).endsWith(".docx")) {
            throw new IllegalArgumentException("Chỉ hỗ trợ đồng bộ tài liệu định dạng .docx.");
        }
        try {
            byte[] rawBytes = file.getBytes();
            String baseName = originalName.replaceFirst("(?i)\\.docx$", "").trim();
            if (baseName.isEmpty()) {
                baseName = "uploaded-lesson";
            }
            String markdown = docxConverter.convert(new ByteArrayInputStream(rawBytes), baseName);
            String normalizedTrack = (trackSlug != null && courses.containsKey(trackSlug.trim().toLowerCase(Locale.ROOT)))
                    ? trackSlug.trim().toLowerCase(Locale.ROOT)
                    : "2-backend";
            String slug = baseName.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
            if (slug.isEmpty()) {
                slug = "docx-" + System.currentTimeMillis();
            }
            String contentHash = KnowledgeSearchService.sha256Hex(rawBytes);
            String title = extractMarkdownTitle(markdown, baseName);
            String sourcePath = "Uploaded DOCX/" + originalName;
            String env = normalizedTrack.startsWith("6-devops")
                    ? "linux-devops"
                    : (normalizedTrack.startsWith("1-frontend") ? "node-ts" : "java-gradle");
            Map<String, String> starterFiles = extractCodeDemoFiles(markdown, baseName, env);

            SyncDocumentStatusDto prev = syncDocuments.get(slug);
            boolean unchanged = prev != null && contentHash.equals(prev.contentHash()) && lessons.containsKey(slug);
            int chunkCount = 0;
            int added = 0;
            int updated = 0;
            int unchg = 0;
            Instant now = Instant.now();

            if (unchanged) {
                unchg = 1;
                chunkCount = prev.chunkCount();
            } else {
                LessonDetailDto lesson = new LessonDetailDto(
                        "les-docx-" + slug,
                        normalizedTrack,
                        "Chuyên đề: " + normalizedTrack,
                        slug,
                        title,
                        35,
                        "COMING_SOON",
                        null,
                        sourcePath,
                        markdown,
                        env,
                        List.of(
                                "Đọc nội dung Markdown đã chuyển đổi từ tệp .docx",
                                "Thực hành chạy thử các khối code được bóc tách sang Web IDE"
                        ),
                        starterFiles,
                        List.of(),
                        getExercisesByLessonSlug(slug)
                );
                lessons.put(slug, lesson);
                chunkCount = knowledgeSearchService.indexLesson(slug, normalizedTrack, title, sourcePath, markdown, true);
                persistSyncDocument(new SyncDocumentStatusDto(
                        slug,
                        sourcePath,
                        "DOCX",
                        contentHash,
                        "KB_SYNC",
                        title,
                        chunkCount,
                        null,
                        now.toString()
                ));
                if (prev == null) {
                    added = 1;
                } else {
                    updated = 1;
                }
            }

            SyncLogDto logDto = persistSyncLog("DOCX_UPLOAD", null, sourcePath, added, updated, unchg, 0, chunkCount, now);
            return new KnowledgeSyncResponse(
                    sourcePath,
                    "DOCX_UPLOAD",
                    null,
                    1,
                    added,
                    updated,
                    unchg,
                    0,
                    chunkCount,
                    List.of(sourcePath),
                    List.of(syncDocuments.get(slug)),
                    logDto.syncedAt()
            );
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalArgumentException("Không thể đọc tệp .docx: " + ex.getMessage());
        }
    }

    public GitHubWebhookAckDto handleGitHubWebhook(String eventType, String signatureHeader, byte[] rawBody) {
        if (githubWebhookSecret != null && !githubWebhookSecret.isBlank()) {
            if (!verifyGitHubSignature(githubWebhookSecret, signatureHeader, rawBody)) {
                throw new SecurityException("Chữ ký X-Hub-Signature-256 không hợp lệ.");
            }
        }
        String event = (eventType == null || eventType.isBlank()) ? "push" : eventType.trim().toLowerCase(Locale.ROOT);
        if ("ping".equals(event)) {
            return new GitHubWebhookAckDto("ping", true, "pong", null, null);
        }

        String commitSha = null;
        String repoUrl = null;
        if (rawBody != null && rawBody.length > 0) {
            try {
                JsonNode root = objectMapper.readTree(rawBody);
                if (root.hasNonNull("after")) {
                    commitSha = root.get("after").asText();
                }
                if (root.has("repository") && root.get("repository").hasNonNull("html_url")) {
                    repoUrl = root.get("repository").get("html_url").asText();
                }
            } catch (Exception ignored) {
            }
        }

        if (!"push".equals(event)) {
            return new GitHubWebhookAckDto(event, true, "Sự kiện đã nhận (bỏ qua vì không phải push).", commitSha, null);
        }

        KnowledgeSyncResponse syncResult = syncFromKnowledgeBase(
                new KnowledgeSyncRequest(repoUrl, "main", "Knowledge Base", false),
                "GITHUB_WEBHOOK",
                commitSha
        );
        return new GitHubWebhookAckDto(
                "push",
                true,
                "Đã đồng bộ gia tăng từ GitHub Webhook.",
                commitSha,
                syncResult
        );
    }

    public void setDocumentContentSourceForTest(String lessonSlug, String contentSource) {
        SyncDocumentStatusDto existing = syncDocuments.get(lessonSlug);
        if (existing != null) {
            persistSyncDocument(new SyncDocumentStatusDto(
                    existing.lessonSlug(),
                    existing.sourcePath(),
                    existing.format(),
                    existing.contentHash(),
                    contentSource,
                    existing.title(),
                    existing.chunkCount(),
                    existing.lastCommitSha(),
                    existing.lastSyncedAt()
            ));
        }
    }

    public void setGithubWebhookSecretForTest(String secret) {
        this.githubWebhookSecret = secret;
    }

    private boolean verifyGitHubSignature(String secret, String signatureHeader, byte[] rawBody) {
        if (signatureHeader == null || !signatureHeader.startsWith("sha256=")) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] computed = mac.doFinal(rawBody != null ? rawBody : new byte[0]);
            StringBuilder hex = new StringBuilder("sha256=");
            for (byte b : computed) {
                hex.append(String.format("%02x", b));
            }
            return MessageDigest.isEqual(
                    hex.toString().getBytes(StandardCharsets.UTF_8),
                    signatureHeader.trim().getBytes(StandardCharsets.UTF_8)
            );
        } catch (Exception ex) {
            return false;
        }
    }

    private void persistSyncDocument(SyncDocumentStatusDto dto) {
        syncDocuments.put(dto.lessonSlug(), dto);
        if (syncDocumentRepository != null) {
            KnowledgeSyncDocumentEntity entity = new KnowledgeSyncDocumentEntity();
            entity.setLessonSlug(dto.lessonSlug());
            entity.setSourcePath(dto.sourcePath());
            entity.setFormat(dto.format());
            entity.setContentHash(dto.contentHash());
            entity.setContentSource(dto.contentSource());
            entity.setTitle(dto.title());
            entity.setChunkCount(dto.chunkCount());
            entity.setLastCommitSha(dto.lastCommitSha());
            entity.setLastSyncedAt(Instant.parse(dto.lastSyncedAt()));
            syncDocumentRepository.save(entity);
        }
    }

    private SyncLogDto persistSyncLog(
            String triggerSource,
            String commitSha,
            String sourceLabel,
            int added,
            int updated,
            int unchanged,
            int skippedAdmin,
            int indexedChunks,
            Instant syncedAt
    ) {
        String id = "sync-" + UUID.randomUUID().toString().substring(0, 12);
        SyncLogDto dto = new SyncLogDto(
                id,
                triggerSource,
                commitSha,
                sourceLabel,
                added,
                updated,
                unchanged,
                skippedAdmin,
                indexedChunks,
                syncedAt.toString()
        );
        syncLogs.addFirst(dto);
        while (syncLogs.size() > 20) {
            syncLogs.pollLast();
        }
        if (syncLogRepository != null) {
            KnowledgeSyncLogEntity entity = new KnowledgeSyncLogEntity();
            entity.setId(id);
            entity.setTriggerSource(triggerSource);
            entity.setCommitSha(commitSha);
            entity.setSourceLabel(sourceLabel);
            entity.setAddedCount(added);
            entity.setUpdatedCount(updated);
            entity.setUnchangedCount(unchanged);
            entity.setSkippedAdminCount(skippedAdmin);
            entity.setIndexedChunks(indexedChunks);
            entity.setSyncedAt(syncedAt);
            syncLogRepository.save(entity);
        }
        return dto;
    }

    private SyncDocumentStatusDto toSyncDocumentDto(KnowledgeSyncDocumentEntity entity) {
        return new SyncDocumentStatusDto(
                entity.getLessonSlug(),
                entity.getSourcePath(),
                entity.getFormat(),
                entity.getContentHash(),
                entity.getContentSource(),
                entity.getTitle(),
                entity.getChunkCount(),
                entity.getLastCommitSha(),
                entity.getLastSyncedAt().toString()
        );
    }

    private SyncLogDto toSyncLogDto(KnowledgeSyncLogEntity entity) {
        return new SyncLogDto(
                entity.getId(),
                entity.getTriggerSource(),
                entity.getCommitSha(),
                entity.getSourceLabel(),
                entity.getAddedCount(),
                entity.getUpdatedCount(),
                entity.getUnchangedCount(),
                entity.getSkippedAdminCount(),
                entity.getIndexedChunks(),
                entity.getSyncedAt().toString()
        );
    }

    private Path resolveKnowledgeBaseDirectory() {
        List<Path> candidates = new ArrayList<>();
        if (localKnowledgeDir != null && !localKnowledgeDir.isBlank()) {
            candidates.add(Path.of(localKnowledgeDir));
        }
        candidates.add(Path.of("knowledge-base"));
        candidates.add(Path.of("../knowledge-base"));
        candidates.add(Path.of("../../knowledge-base"));
        for (Path p : candidates) {
            if (Files.exists(p) && Files.isDirectory(p)) {
                return p;
            }
        }
        return null;
    }

    private String extractMarkdownTitle(String markdown, String fallback) {
        for (String line : markdown.split("\\R")) {
            if (line.startsWith("# ")) {
                return line.substring(2).trim();
            }
        }
        return fallback;
    }

    private Map<String, String> extractCodeDemoFiles(String markdown, String baseName, String env) {
        Map<String, String> files = new LinkedHashMap<>();
        Matcher matcher = CODE_BLOCK_PATTERN.matcher(markdown);
        int tsCount = 1;
        int javaCount = 1;
        int otherCount = 1;

        while (matcher.find()) {
            String lang = matcher.group(1) != null ? matcher.group(1).toLowerCase() : "";
            String code = matcher.group(2).trim();
            if (code.length() < 40 || lang.equals("text")) {
                continue;
            }
            if (lang.equals("typescript") || lang.equals("tsx") || lang.equals("javascript")) {
                String name = tsCount == 1 ? "src/Demo.ts" : "src/Snippet" + tsCount + ".ts";
                files.put(name, code);
                tsCount++;
            } else if (lang.equals("java")) {
                String name = javaCount == 1 ? "src/main/java/Demo.java" : "src/main/java/Example" + javaCount + ".java";
                files.put(name, code);
                javaCount++;
            } else if (lang.equals("groovy") || lang.equals("kotlin")) {
                files.put("build.gradle", code);
            } else if (lang.equals("yaml") || lang.equals("yml")) {
                files.put("src/main/resources/application-" + (otherCount++) + ".yml", code);
            } else if (lang.equals("sql")) {
                files.put("queries/optimization-" + (otherCount++) + ".sql", code);
            } else if (lang.equals("dockerfile")) {
                files.put("Dockerfile", code);
            }
            if (files.size() >= 5) {
                break;
            }
        }

        if (files.isEmpty()) {
            if ("node-ts".equals(env)) {
                files.put("src/Demo.ts", "// Code playground cho bài: " + baseName + "\nconsole.log('Ready!');\n");
            } else {
                files.put("src/main/java/Demo.java", "public class Demo {\n    public static void main(String[] args) {\n        System.out.println(\"Practicing: " + baseName + "\");\n    }\n}\n");
            }
        }
        return files;
    }

    // -------------------------------------------------------------------------
    // Admin CMS & Dual-Source Hybrid Methods (FR-27 & FR-28)
    // -------------------------------------------------------------------------

    private void overlayPersistedLessonsFromDatabase() {
        if (lessonRepository == null) {
            return;
        }
        try {
            for (LessonEntity entity : lessonRepository.findAllByOrderBySlugAsc()) {
                if (entity.getOriginalKbMarkdown() != null && !entity.getOriginalKbMarkdown().isBlank()) {
                    originalKbMarkdownBySlug.putIfAbsent(entity.getSlug(), entity.getOriginalKbMarkdown());
                }
                String slug = entity.getSlug();
                String trackSlug = entity.getCourseSlug() != null && !entity.getCourseSlug().isBlank()
                        ? entity.getCourseSlug()
                        : "2-backend";
                LessonDetailDto existing = lessons.get(slug);
                List<QuizQuestionDto> quizzes = readQuizzesJson(entity.getQuizzesJson(), existing != null ? existing.quizzes() : List.of());
                List<LessonExerciseDto> exList = getExercisesByLessonSlug(slug);
                String env = existing != null
                        ? existing.labEnvironment()
                        : (trackSlug.startsWith("6-devops") ? "linux-devops" : (trackSlug.startsWith("1-frontend") ? "node-ts" : "java-gradle"));
                Map<String, String> starterFiles = existing != null ? existing.starterFiles()
                        : (!exList.isEmpty() ? exList.get(0).starterFiles() : Map.of());
                List<String> checklist = existing != null ? existing.labChecklist()
                        : (!exList.isEmpty() ? exList.get(0).checklist() : List.of());
                lessons.put(slug, new LessonDetailDto(
                        entity.getId(),
                        trackSlug,
                        existing != null ? existing.moduleTitle() : "Chuyên đề: " + trackSlug,
                        slug,
                        entity.getTitle(),
                        existing != null ? existing.durationMinutes() : 35,
                        entity.getVideoStatus(),
                        entity.getVideoUrl(),
                        entity.getSourcePath() != null ? entity.getSourcePath() : "CMS / Admin Managed",
                        entity.getReadingMarkdown(),
                        env,
                        checklist,
                        starterFiles,
                        quizzes,
                        exList
                ));
                lessonUpdatedAt.put(slug, entity.getUpdatedAt() != null ? entity.getUpdatedAt() : Instant.now());
                SyncDocumentStatusDto prevDoc = syncDocuments.get(slug);
                persistSyncDocument(new SyncDocumentStatusDto(
                        slug,
                        entity.getSourcePath() != null ? entity.getSourcePath() : (prevDoc != null ? prevDoc.sourcePath() : "CMS"),
                        prevDoc != null ? prevDoc.format() : "MD",
                        KnowledgeSearchService.sha256Hex(entity.getReadingMarkdown().getBytes(StandardCharsets.UTF_8)),
                        entity.getContentSource(),
                        entity.getTitle(),
                        prevDoc != null ? prevDoc.chunkCount() : 1,
                        prevDoc != null ? prevDoc.lastCommitSha() : null,
                        (entity.getUpdatedAt() != null ? entity.getUpdatedAt() : Instant.now()).toString()
                ));
            }
        } catch (Exception ignored) {
        }
    }

    public List<AdminCourseDto> listAdminCourses() {
        return courses.values().stream()
                .filter(c -> !"TRACK".equalsIgnoreCase(c.category()))
                .sorted(Comparator.comparingInt(CourseSummaryDto::orderIndex))
                .map(this::toAdminCourseDto)
                .toList();
    }

    @Transactional
    public AdminCourseMutationResult saveAdminCourse(String courseIdOrSlug, AdminCourseUpsertRequest req, boolean isNew) {
        String normalizedSlug = req.slug().trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9-]+", "-");
        if (normalizedSlug.isBlank()) {
            throw new IllegalArgumentException("Slug khóa ôn không hợp lệ.");
        }
        String requestedCategory = req.category() != null ? req.category().trim().toUpperCase(Locale.ROOT) : "ROLE";
        String requestedVisibility = req.visibility() != null ? req.visibility().trim().toUpperCase(Locale.ROOT) : "CORE";
        if ("COMPANY".equals(requestedCategory) || !"CORE".equals(requestedVisibility)) {
            throw new IllegalArgumentException(
                    "Khóa học doanh nghiệp do doanh nghiệp quản lý nội dung; Quản trị viên chỉ thực hiện phê duyệt hoặc từ chối."
            );
        }

        String category = normalizeEnum(requestedCategory, Set.of("ROLE", "LANGUAGE"), "ROLE");
        String visibility = "CORE";
        String publishStatus = normalizeEnum(req.publishStatus(), Set.of("DRAFT", "PUBLISHED", "ARCHIVED"), "DRAFT");
        String level = (req.level() != null && !req.level().isBlank()) ? req.level().trim() : "Junior";
        String summary = (req.summary() != null && !req.summary().isBlank()) ? req.summary().trim() : req.title().trim();
        String primaryLanguage = (req.primaryLanguage() != null && !req.primaryLanguage().isBlank()) ? req.primaryLanguage().trim() : "Java 21";
        int estimatedHours = req.estimatedHours() != null && req.estimatedHours() > 0 ? req.estimatedHours() : 10;
        List<String> outcomes = req.outcomes() != null
                ? req.outcomes().stream().filter(s -> s != null && !s.isBlank()).map(String::trim).toList()
                : List.of();
        List<AdminCourseCurriculumItemDto> curriculum = req.curriculum() != null
                ? req.curriculum().stream().sorted(Comparator.comparingInt(AdminCourseCurriculumItemDto::sortOrder)).toList()
                : List.of();
        List<String> lessonSlugs = curriculum.stream()
                .map(AdminCourseCurriculumItemDto::lessonSlug)
                .filter(s -> s != null && !s.isBlank())
                .toList();

        CourseSummaryDto existing = null;
        if (!isNew) {
            existing = findCourseByIdOrSlug(courseIdOrSlug);
            if (existing == null) {
                throw new ResourceNotFoundException("Course", courseIdOrSlug);
            }
            if (isCompanyCourse(existing)) {
                throw new IllegalArgumentException(
                        "Khóa học doanh nghiệp do doanh nghiệp quản lý nội dung; Quản trị viên chỉ thực hiện phê duyệt hoặc từ chối."
                );
            }
        }

        Map<String, Object> beforeSnapshot = existing != null
                ? Map.of(
                        "slug", existing.slug(),
                        "publishStatus", coursePublishStatuses.getOrDefault(existing.slug(), "PUBLISHED"),
                        "units", courseLessonMappings.getOrDefault(existing.slug(), List.of()).size()
                )
                : Map.of();

        String resolvedId = existing != null
                ? existing.id()
                : (req.id() != null && !req.id().isBlank() ? req.id().trim() : "course-cms-" + System.currentTimeMillis());
        if (existing != null && !existing.slug().equals(normalizedSlug)) {
            courses.remove(existing.slug());
            courseLessonMappings.remove(existing.slug());
            coursePublishStatuses.remove(existing.slug());
            courseUpdatedAt.remove(existing.slug());
        }

        String trackSlug = existing != null ? existing.trackSlug() : inferTrackSlugFromCourse(primaryLanguage, req.targetRole());
        int orderIndex = existing != null ? existing.orderIndex() : (300 + courses.size());
        Instant now = Instant.now();

        List<String> tags = new ArrayList<>();
        if (req.targetRole() != null && !req.targetRole().isBlank()) tags.add(req.targetRole().trim());
        tags.add(level);
        tags.add(primaryLanguage);
        if (req.targetCompany() != null && !req.targetCompany().isBlank()) tags.add(req.targetCompany().trim());

        if (studyCourseRepository != null) {
            StudyCourseEntity entity = studyCourseRepository.findById(resolvedId).orElseGet(StudyCourseEntity::new);
            entity.setId(resolvedId);
            entity.setSlug(normalizedSlug);
            entity.setTrackSlug(trackSlug);
            entity.setCategory(category);
            entity.setVisibility(visibility);
            entity.setTitle(req.title().trim());
            entity.setSummary(summary);
            entity.setTargetRole(trimToNull(req.targetRole()));
            entity.setPrimaryLanguage(primaryLanguage);
            entity.setTargetCompany(trimToNull(req.targetCompany()));
            entity.setLevel(level);
            entity.setEstimatedHours(estimatedHours);
            entity.setLinkedQuestionBankId(existing != null ? existing.linkedQuestionBankId() : null);
            entity.setTagsCsv(String.join(",", tags));
            entity.setOutcomesJson(writeJsonString(outcomes));
            entity.setLessonSlugsJson(writeJsonString(lessonSlugs));
            entity.setOrderIndex(orderIndex);
            entity.setPublishStatus(publishStatus);
            entity.setReviewStatus("APPROVED");
            entity.setUpdatedAt(now);
            studyCourseRepository.save(entity);
        }

        courseLessonMappings.put(normalizedSlug, lessonSlugs);
        coursePublishStatuses.put(normalizedSlug, publishStatus);
        courseReviewStatuses.put(normalizedSlug, "APPROVED");
        courseUpdatedAt.put(normalizedSlug, now);
        CourseSummaryDto saved = enrichWithLessons(new CourseSummaryDto(
                resolvedId,
                trackSlug,
                normalizedSlug,
                category,
                visibility,
                req.title().trim(),
                level,
                summary,
                trimToNull(req.targetRole()),
                primaryLanguage,
                trimToNull(req.targetCompany()),
                estimatedHours,
                existing != null ? existing.linkedQuestionBankId() : null,
                tags,
                outcomes,
                List.of(),
                lessonSlugs.size(),
                orderIndex
        ));
        courses.put(normalizedSlug, saved);

        AdminCourseDto dto = toAdminCourseDto(saved);
        Map<String, Object> afterSnapshot = Map.of(
                "slug", dto.slug(),
                "publishStatus", dto.publishStatus(),
                "units", dto.curriculum().size()
        );
        return new AdminCourseMutationResult(beforeSnapshot, afterSnapshot, dto);
    }

    @Transactional
    public AdminCourseMutationResult updateCoursePublishStatus(String courseIdOrSlug, String rawNextStatus) {
        CourseSummaryDto existing = findCourseByIdOrSlug(courseIdOrSlug);
        if (existing == null) {
            throw new ResourceNotFoundException("Course", courseIdOrSlug);
        }
        if (isCompanyCourse(existing)) {
            throw new IllegalArgumentException(
                    "Khóa học doanh nghiệp chỉ sử dụng hành động phê duyệt hoặc từ chối (/review)."
            );
        }
        String nextStatus = normalizeEnum(rawNextStatus, Set.of("DRAFT", "PUBLISHED", "ARCHIVED"), null);
        if (nextStatus == null) {
            throw new IllegalArgumentException("Trạng thái xuất bản chỉ chấp nhận DRAFT, PUBLISHED hoặc ARCHIVED.");
        }
        String previousStatus = coursePublishStatuses.getOrDefault(existing.slug(), "PUBLISHED");
        Instant now = Instant.now();

        coursePublishStatuses.put(existing.slug(), nextStatus);
        courseUpdatedAt.put(existing.slug(), now);

        if (studyCourseRepository != null) {
            studyCourseRepository.findById(existing.id()).ifPresent(entity -> {
                entity.setPublishStatus(nextStatus);
                entity.setUpdatedAt(now);
                studyCourseRepository.save(entity);
            });
        }

        AdminCourseDto dto = toAdminCourseDto(existing);
        return new AdminCourseMutationResult(
                Map.of("publishStatus", previousStatus),
                Map.of("publishStatus", nextStatus),
                dto
        );
    }

    @Transactional
    public AdminCourseMutationResult reviewCompanyCourse(String courseIdOrSlug, String rawStatus, String rawReason) {
        CourseSummaryDto existing = findCourseByIdOrSlug(courseIdOrSlug);
        if (existing == null) {
            throw new ResourceNotFoundException("Course", courseIdOrSlug);
        }
        if (!isCompanyCourse(existing)) {
            throw new IllegalArgumentException(
                    "Chỉ khóa học doanh nghiệp mới áp dụng quy trình phê duyệt hoặc từ chối."
            );
        }
        String decision = normalizeEnum(rawStatus, Set.of("APPROVED", "REJECTED"), null);
        if (decision == null) {
            throw new IllegalArgumentException("Quyết định kiểm duyệt chỉ chấp nhận APPROVED hoặc REJECTED.");
        }
        String reason = rawReason != null ? rawReason.trim() : "";
        if (reason.length() < 5) {
            throw new IllegalArgumentException("Vui lòng nhập lý do phê duyệt hoặc từ chối (tối thiểu 5 ký tự).");
        }

        String previousReview = courseReviewStatuses.getOrDefault(existing.slug(), "PENDING_REVIEW");
        String previousPublish = coursePublishStatuses.getOrDefault(existing.slug(), "DRAFT");
        String nextPublish = "APPROVED".equals(decision)
                ? ("COMPANY_PUBLIC".equalsIgnoreCase(existing.visibility()) ? "PUBLISHED" : previousPublish)
                : "DRAFT";
        Instant now = Instant.now();

        courseReviewStatuses.put(existing.slug(), decision);
        courseReviewedReasons.put(existing.slug(), reason);
        coursePublishStatuses.put(existing.slug(), nextPublish);
        courseUpdatedAt.put(existing.slug(), now);

        if (studyCourseRepository != null) {
            studyCourseRepository.findById(existing.id()).ifPresent(entity -> {
                entity.setReviewStatus(decision);
                entity.setReviewedReason(reason);
                entity.setPublishStatus(nextPublish);
                entity.setUpdatedAt(now);
                studyCourseRepository.save(entity);
            });
        }

        AdminCourseDto dto = toAdminCourseDto(existing);
        return new AdminCourseMutationResult(
                Map.of("reviewStatus", previousReview, "publishStatus", previousPublish),
                Map.of("reviewStatus", decision, "publishStatus", nextPublish),
                dto
        );
    }

    public List<AdminLessonDto> listAdminLessons() {
        return lessons.values().stream()
                .sorted(Comparator.comparing(LessonDetailDto::slug))
                .map(this::toAdminLessonDto)
                .toList();
    }

    @Transactional
    public AdminLessonMutationResult saveAdminLesson(String lessonIdOrSlug, AdminLessonUpsertRequest req, boolean isNew) {
        String normalizedSlug = req.slug().trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9-]+", "-");
        if (normalizedSlug.isBlank()) {
            throw new IllegalArgumentException("Slug bài học không được để trống.");
        }
        LessonDetailDto existing = isNew ? null : findLessonByIdOrSlug(lessonIdOrSlug);
        if (!isNew && existing == null) {
            throw new ResourceNotFoundException("Lesson", lessonIdOrSlug);
        }

        SyncDocumentStatusDto prevDoc = existing != null ? syncDocuments.get(existing.slug()) : syncDocuments.get(normalizedSlug);
        String prevSource = prevDoc != null ? prevDoc.contentSource() : (isNew ? "ADMIN_MANAGED" : "KB_SYNC");
        int prevExercisesCount = existing != null ? getExercisesByLessonSlug(existing.slug()).size() : 0;
        int prevQuizzesCount = existing != null ? existing.quizzes().size() : 0;
        Map<String, Object> beforeSnapshot = existing != null
                ? Map.of("contentSource", prevSource, "exercises", prevExercisesCount, "quizzes", prevQuizzesCount)
                : Map.of();

        String resolvedId = existing != null
                ? existing.id()
                : (req.id() != null && !req.id().isBlank() ? req.id().trim() : "les-cms-" + System.currentTimeMillis());
        String trackLabel = (req.trackLabel() != null && !req.trackLabel().isBlank())
                ? req.trackLabel().trim()
                : (existing != null ? existing.courseSlug() : "2-backend");
        String markdown = req.markdownContent() != null ? req.markdownContent() : "";
        String originalKb = originalKbMarkdownBySlug.getOrDefault(normalizedSlug,
                req.originalKbMarkdown() != null && !req.originalKbMarkdown().isBlank()
                        ? req.originalKbMarkdown()
                        : (existing != null && "KB_SYNC".equalsIgnoreCase(prevSource) ? existing.readingMarkdown() : ""));
        if (!originalKb.isBlank()) {
            originalKbMarkdownBySlug.putIfAbsent(normalizedSlug, originalKb);
        }
        String videoStatus = normalizeEnum(req.videoStatus(), Set.of("COMING_SOON", "READY"), "COMING_SOON");
        String videoUrl = trimToNull(req.videoUrl());
        String sourcePath = (req.sourceFilePath() != null && !req.sourceFilePath().isBlank())
                ? req.sourceFilePath().trim()
                : (existing != null ? existing.sourcePath() : "CMS / Tạo trực tiếp trên Admin Console");

        List<AdminQuizQuestionDto> quizInputs = req.quizzes() != null ? req.quizzes() : List.of();
        List<QuizQuestionDto> quizDtos = quizInputs.stream()
                .map(q -> new QuizQuestionDto(
                        (q.id() != null && !q.id().isBlank()) ? q.id().trim() : "q-" + UUID.randomUUID().toString().substring(0, 8),
                        q.question() != null ? q.question() : "",
                        q.options() != null ? q.options() : List.of(),
                        Math.max(0, q.correctIndex()),
                        q.explanation() != null ? q.explanation() : ""
                ))
                .toList();

        List<AdminExerciseDto> exerciseInputs = req.exercises() != null ? req.exercises() : List.of();
        List<LessonExerciseDto> exerciseDtos = new ArrayList<>();
        int exOrder = 1;
        for (AdminExerciseDto ex : exerciseInputs) {
            String exId = (ex.id() != null && !ex.id().isBlank())
                    ? ex.id().trim()
                    : "ex-" + normalizedSlug + "-" + exOrder;
            String mode = "DEVOPS_PTY_SANDBOX".equalsIgnoreCase(ex.engine()) ? "DEVOPS_PTY_SANDBOX" : "JUDGE0_EXECUTION";
            int langId = ex.judge0LanguageId() != null ? ex.judge0LanguageId() : ("DEVOPS_PTY_SANDBOX".equals(mode) ? 0 : 62);
            String langLabel = resolveLanguageLabel(mode, langId);
            List<String> linuxCmds = ex.verificationCommand() != null && !ex.verificationCommand().isBlank()
                    ? List.of(ex.verificationCommand().trim())
                    : List.of();
            exerciseDtos.add(new LessonExerciseDto(
                    exId,
                    normalizedSlug,
                    exOrder++,
                    ex.title() != null ? ex.title() : "Bài tập thực hành",
                    ex.prompt() != null ? ex.prompt() : "",
                    mode,
                    langId,
                    langLabel,
                    25,
                    ex.checklist() != null ? ex.checklist() : List.of(),
                    ex.starterFiles() != null ? ex.starterFiles() : Map.of(),
                    List.of(),
                    linuxCmds,
                    "",
                    ""
            ));
        }

        Instant now = Instant.now();
        if (lessonExerciseRepository != null) {
            lessonExerciseRepository.deleteByLessonSlug(normalizedSlug);
            for (LessonExerciseDto ex : exerciseDtos) {
                LessonExerciseEntity ee = new LessonExerciseEntity();
                ee.setId(ex.id());
                ee.setLessonId(resolvedId);
                ee.setLessonSlug(normalizedSlug);
                ee.setSortOrder(ex.sortOrder());
                ee.setTitle(ex.title());
                ee.setSummary(ex.summary());
                ee.setExecutionMode(ex.executionMode());
                ee.setJudge0LanguageId(ex.judge0LanguageId());
                ee.setLanguageLabel(ex.languageLabel());
                ee.setDurationMinutes(ex.durationMinutes());
                ee.setChecklistJson(writeJsonObject(ex.checklist()));
                ee.setStarterFilesJson(writeJsonObject(ex.starterFiles()));
                ee.setVerificationRulesJson(writeJsonObject(ex.verificationRules()));
                ee.setLinuxCommandsJson(writeJsonObject(ex.linuxCommands()));
                ee.setSampleStdin(ex.sampleStdin());
                ee.setExpectedOutput(ex.expectedOutput());
                lessonExerciseRepository.save(ee);
            }
        }
        exercisesByLesson.put(normalizedSlug, exerciseDtos);

        if (lessonRepository != null) {
            LessonEntity entity = lessonRepository.findBySlugIgnoreCase(normalizedSlug).orElseGet(LessonEntity::new);
            entity.setId(entity.getId() != null ? entity.getId() : resolvedId);
            entity.setCourseSlug(trackLabel);
            entity.setSlug(normalizedSlug);
            entity.setTitle(req.title().trim());
            entity.setSourcePath(sourcePath);
            entity.setContentSource("ADMIN_MANAGED");
            entity.setReadingMarkdown(markdown);
            entity.setOriginalKbMarkdown(!originalKb.isBlank() ? originalKb : null);
            entity.setVideoStatus(videoStatus);
            entity.setVideoUrl(videoUrl);
            entity.setQuizzesJson(writeJsonObject(quizDtos));
            entity.setUpdatedAt(now);
            lessonRepository.save(entity);
        }

        String env = trackLabel.startsWith("6-devops")
                ? "linux-devops"
                : (trackLabel.startsWith("1-frontend") ? "node-ts" : "java-gradle");
        Map<String, String> starterFiles = !exerciseDtos.isEmpty() && !exerciseDtos.get(0).starterFiles().isEmpty()
                ? exerciseDtos.get(0).starterFiles()
                : (existing != null ? existing.starterFiles() : Map.of());
        List<String> checklist = !exerciseDtos.isEmpty() && !exerciseDtos.get(0).checklist().isEmpty()
                ? exerciseDtos.get(0).checklist()
                : (existing != null ? existing.labChecklist() : List.of());

        if (existing != null && !existing.slug().equals(normalizedSlug)) {
            lessons.remove(existing.slug());
        }
        LessonDetailDto updated = new LessonDetailDto(
                resolvedId,
                trackLabel,
                existing != null ? existing.moduleTitle() : "Chuyên đề: " + trackLabel,
                normalizedSlug,
                req.title().trim(),
                existing != null ? existing.durationMinutes() : 35,
                videoStatus,
                videoUrl,
                sourcePath,
                markdown,
                env,
                checklist,
                starterFiles,
                quizDtos,
                exerciseDtos
        );
        lessons.put(normalizedSlug, updated);
        lessonUpdatedAt.put(normalizedSlug, now);

        int chunkCount = knowledgeSearchService.indexLesson(normalizedSlug, trackLabel, updated.title(), sourcePath, markdown, true);
        persistSyncDocument(new SyncDocumentStatusDto(
                normalizedSlug,
                sourcePath,
                prevDoc != null ? prevDoc.format() : "MD",
                KnowledgeSearchService.sha256Hex(markdown.getBytes(StandardCharsets.UTF_8)),
                "ADMIN_MANAGED",
                updated.title(),
                chunkCount,
                prevDoc != null ? prevDoc.lastCommitSha() : null,
                now.toString()
        ));

        if (req.linkedCourseIds() != null) {
            Set<String> targetKeys = new HashSet<>();
            for (String rawKey : req.linkedCourseIds()) {
                if (rawKey != null && !rawKey.isBlank()) {
                    String trimmed = rawKey.trim();
                    CourseSummaryDto matched = findCourseByIdOrSlug(trimmed);
                    if (matched != null && isCompanyCourse(matched)) {
                        throw new IllegalArgumentException(
                                "Chỉ được gắn bài đọc vào khóa học hệ thống; khóa học doanh nghiệp do doanh nghiệp tự quản lý."
                        );
                    }
                    targetKeys.add(trimmed);
                }
            }
            String oldSlug = existing != null ? existing.slug() : null;
            for (CourseSummaryDto course : new ArrayList<>(courses.values())) {
                if ("TRACK".equalsIgnoreCase(course.category()) || isCompanyCourse(course)) {
                    continue;
                }
                List<String> currentSlugs = new ArrayList<>(courseLessonMappings.getOrDefault(course.slug(), List.of()));
                boolean changed = false;
                if (oldSlug != null && !oldSlug.equals(normalizedSlug)) {
                    changed = currentSlugs.remove(oldSlug);
                }
                boolean shouldLink = targetKeys.contains(course.id()) || targetKeys.contains(course.slug());
                if (shouldLink) {
                    if (!currentSlugs.contains(normalizedSlug)) {
                        currentSlugs.add(normalizedSlug);
                        changed = true;
                    }
                } else {
                    if (currentSlugs.remove(normalizedSlug)) {
                        changed = true;
                    }
                }
                if (changed) {
                    courseLessonMappings.put(course.slug(), currentSlugs);
                    courseUpdatedAt.put(course.slug(), now);
                    if (studyCourseRepository != null) {
                        final List<String> updatedSlugs = currentSlugs;
                        studyCourseRepository.findById(course.id()).ifPresent(entity -> {
                            entity.setLessonSlugsJson(writeJsonString(updatedSlugs));
                            entity.setUpdatedAt(now);
                            studyCourseRepository.save(entity);
                        });
                    }
                }
            }
        }
        refreshCourseSummariesFromResolvedLessons();

        AdminLessonDto dto = toAdminLessonDto(updated);
        Map<String, Object> afterSnapshot = Map.of(
                "contentSource", "ADMIN_MANAGED",
                "exercises", dto.exercises().size(),
                "quizzes", dto.quizzes().size(),
                "linkedCoursesCount", dto.linkedCourseIds().size()
        );
        return new AdminLessonMutationResult(beforeSnapshot, afterSnapshot, dto);
    }

    @Transactional
    public AdminLessonMutationResult resetLessonFromKb(String lessonIdOrSlug) {
        LessonDetailDto existing = findLessonByIdOrSlug(lessonIdOrSlug);
        if (existing == null) {
            throw new ResourceNotFoundException("Lesson", lessonIdOrSlug);
        }
        String slug = existing.slug();
        String originalKb = originalKbMarkdownBySlug.get(slug);
        if ((originalKb == null || originalKb.isBlank()) && lessonRepository != null) {
            originalKb = lessonRepository.findBySlugIgnoreCase(slug)
                    .map(LessonEntity::getOriginalKbMarkdown)
                    .orElse(null);
        }
        if (originalKb == null || originalKb.isBlank()) {
            throw new IllegalArgumentException(
                    "Bài học này được tạo thủ công trên CMS, không có bản gốc từ Knowledge Base để khôi phục."
            );
        }

        SyncDocumentStatusDto prevDoc = syncDocuments.get(slug);
        String prevSource = prevDoc != null ? prevDoc.contentSource() : "ADMIN_MANAGED";
        Instant now = Instant.now();

        if (lessonRepository != null) {
            final String restoredMarkdown = originalKb;
            lessonRepository.findBySlugIgnoreCase(slug).ifPresent(entity -> {
                entity.setContentSource("KB_SYNC");
                entity.setReadingMarkdown(restoredMarkdown);
                entity.setUpdatedAt(now);
                lessonRepository.save(entity);
            });
        }

        LessonDetailDto restored = new LessonDetailDto(
                existing.id(),
                existing.courseSlug(),
                existing.moduleTitle(),
                existing.slug(),
                existing.title(),
                existing.durationMinutes(),
                existing.videoStatus(),
                existing.videoUrl(),
                existing.sourcePath(),
                originalKb,
                existing.labEnvironment(),
                existing.labChecklist(),
                existing.starterFiles(),
                existing.quizzes(),
                getExercisesByLessonSlug(slug)
        );
        lessons.put(slug, restored);
        lessonUpdatedAt.put(slug, now);

        int chunkCount = knowledgeSearchService.indexLesson(slug, restored.courseSlug(), restored.title(), restored.sourcePath(), originalKb, true);
        persistSyncDocument(new SyncDocumentStatusDto(
                slug,
                restored.sourcePath(),
                prevDoc != null ? prevDoc.format() : "MD",
                KnowledgeSearchService.sha256Hex(originalKb.getBytes(StandardCharsets.UTF_8)),
                "KB_SYNC",
                restored.title(),
                chunkCount,
                prevDoc != null ? prevDoc.lastCommitSha() : null,
                now.toString()
        ));

        return new AdminLessonMutationResult(
                Map.of("contentSource", prevSource),
                Map.of("contentSource", "KB_SYNC"),
                toAdminLessonDto(restored)
        );
    }

    public KnowledgeSyncResponse triggerAdminKnowledgeSync() {
        return syncFromKnowledgeBase(new KnowledgeSyncRequest(null, "main", "Knowledge Base", false), "ADMIN_CONSOLE", null);
    }

    private CourseSummaryDto findCourseByIdOrSlug(String idOrSlug) {
        if (idOrSlug == null || idOrSlug.isBlank()) return null;
        String needle = idOrSlug.trim();
        CourseSummaryDto bySlug = courses.get(needle.toLowerCase(Locale.ROOT));
        if (bySlug != null) return bySlug;
        return courses.values().stream()
                .filter(c -> needle.equalsIgnoreCase(c.id()) || needle.equalsIgnoreCase(c.slug()))
                .findFirst()
                .orElse(null);
    }

    private LessonDetailDto findLessonByIdOrSlug(String idOrSlug) {
        if (idOrSlug == null || idOrSlug.isBlank()) return null;
        String needle = idOrSlug.trim();
        LessonDetailDto bySlug = lessons.get(needle.toLowerCase(Locale.ROOT));
        if (bySlug != null) return bySlug;
        return lessons.values().stream()
                .filter(l -> needle.equalsIgnoreCase(l.id()) || needle.equalsIgnoreCase(l.slug()))
                .findFirst()
                .orElse(null);
    }

    private AdminCourseDto toAdminCourseDto(CourseSummaryDto c) {
        List<String> mappedSlugs = courseLessonMappings.getOrDefault(c.slug(), List.of());
        List<AdminCourseCurriculumItemDto> curriculum = new ArrayList<>();
        int idx = 1;
        for (String lessonSlug : mappedSlugs) {
            LessonDetailDto lesson = lessons.get(lessonSlug);
            curriculum.add(new AdminCourseCurriculumItemDto(
                    lesson != null ? lesson.id() : "les-" + lessonSlug,
                    lessonSlug,
                    lesson != null ? lesson.title() : lessonSlug,
                    lesson != null ? lesson.moduleTitle() : "Chuyên đề",
                    idx++
            ));
        }
        String publishStatus = coursePublishStatuses.getOrDefault(c.slug(), "PUBLISHED");
        String reviewStatus = courseReviewStatuses.getOrDefault(c.slug(), "APPROVED");
        String reviewedReason = courseReviewedReasons.get(c.slug());
        Instant updated = courseUpdatedAt.getOrDefault(c.slug(), Instant.now());
        return new AdminCourseDto(
                c.id(),
                c.slug(),
                c.title(),
                c.summary(),
                c.category(),
                c.visibility(),
                c.targetRole(),
                c.primaryLanguage(),
                c.targetCompany(),
                c.level(),
                c.estimatedHours(),
                publishStatus,
                reviewStatus,
                reviewedReason,
                c.outcomes(),
                curriculum,
                updated.toString()
        );
    }

    private static boolean isCompanyCourse(CourseSummaryDto c) {
        return "COMPANY".equalsIgnoreCase(c.category()) || !"CORE".equalsIgnoreCase(c.visibility());
    }

    private AdminLessonDto toAdminLessonDto(LessonDetailDto l) {
        SyncDocumentStatusDto doc = syncDocuments.get(l.slug());
        String contentSource = doc != null && doc.contentSource() != null ? doc.contentSource() : "KB_SYNC";
        String originalKb = originalKbMarkdownBySlug.getOrDefault(l.slug(),
                "KB_SYNC".equalsIgnoreCase(contentSource) ? l.readingMarkdown() : "");
        List<AdminExerciseDto> exercises = getExercisesByLessonSlug(l.slug()).stream()
                .map(ex -> new AdminExerciseDto(
                        ex.id(),
                        ex.title(),
                        ex.summary(),
                        ex.executionMode(),
                        ex.judge0LanguageId() > 0 ? ex.judge0LanguageId() : null,
                        ex.starterFiles(),
                        ex.checklist(),
                        ex.linuxCommands() != null && !ex.linuxCommands().isEmpty() ? ex.linuxCommands().get(0) : null
                ))
                .toList();
        List<AdminQuizQuestionDto> quizzes = l.quizzes().stream()
                .map(q -> new AdminQuizQuestionDto(q.id(), q.question(), q.options(), q.correctIndex(), q.explanation()))
                .toList();
        List<String> linkedCourseIds = new ArrayList<>();
        for (CourseSummaryDto course : courses.values()) {
            if ("TRACK".equalsIgnoreCase(course.category()) || isCompanyCourse(course)) {
                continue;
            }
            if (courseLessonMappings.getOrDefault(course.slug(), List.of()).contains(l.slug())) {
                linkedCourseIds.add(course.id());
            }
        }
        Instant updated = lessonUpdatedAt.getOrDefault(l.slug(), Instant.now());
        return new AdminLessonDto(
                l.id(),
                l.slug(),
                l.courseSlug(),
                l.title(),
                contentSource,
                l.sourcePath(),
                l.readingMarkdown(),
                originalKb,
                l.videoStatus(),
                l.videoUrl() != null ? l.videoUrl() : "",
                exercises,
                quizzes,
                linkedCourseIds,
                updated.toString()
        );
    }

    private List<QuizQuestionDto> readQuizzesJson(String json, List<QuizQuestionDto> fallback) {
        if (json == null || json.isBlank()) {
            return fallback;
        }
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception ex) {
            return fallback;
        }
    }

    private static String normalizeEnum(String raw, Set<String> allowed, String fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        String upper = raw.trim().toUpperCase(Locale.ROOT);
        return allowed.contains(upper) ? upper : fallback;
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static String inferTrackSlugFromCourse(String lang, String role) {
        String combined = ((lang != null ? lang : "") + " " + (role != null ? role : "")).toLowerCase(Locale.ROOT);
        if (combined.contains("docker") || combined.contains("devops") || combined.contains("ci/cd")) return "6-devops";
        if (combined.contains("typescript") || combined.contains("react") || combined.contains("frontend")) return "1-frontend";
        if (combined.contains("sql") || combined.contains("postgres")) return "3-database";
        if (combined.contains("ai") || combined.contains("llm")) return "7-ai-integration";
        return "2-backend";
    }

    private static String resolveLanguageLabel(String mode, int langId) {
        if ("DEVOPS_PTY_SANDBOX".equalsIgnoreCase(mode)) return "Linux Bash / Docker";
        return switch (langId) {
            case 74 -> "TypeScript";
            case 63 -> "JavaScript";
            case 82 -> "PostgreSQL SQL";
            default -> "Java 21";
        };
    }
}
