package com.study.fullstack.content.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.study.fullstack.common.exception.ResourceNotFoundException;
import com.study.fullstack.content.entity.KnowledgeSyncDocumentEntity;
import com.study.fullstack.content.entity.KnowledgeSyncLogEntity;
import com.study.fullstack.content.entity.LessonExerciseEntity;
import com.study.fullstack.content.entity.StudyCourseEntity;
import com.study.fullstack.content.model.ContentModels.*;
import com.study.fullstack.content.repository.KnowledgeSyncDocumentJpaRepository;
import com.study.fullstack.content.repository.KnowledgeSyncLogJpaRepository;
import com.study.fullstack.content.repository.LessonExerciseJpaRepository;
import com.study.fullstack.content.repository.StudyCourseJpaRepository;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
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
    private final LessonExerciseJpaRepository lessonExerciseRepository;
    private final KnowledgeSyncDocumentJpaRepository syncDocumentRepository;
    private final KnowledgeSyncLogJpaRepository syncLogRepository;
    private final KnowledgeSearchService knowledgeSearchService;
    private final ObjectMapper objectMapper;

    private final Map<String, TrackDto> tracks = new LinkedHashMap<>();
    private final Map<String, CourseSummaryDto> courses = new LinkedHashMap<>();
    private final Map<String, List<String>> courseLessonMappings = new LinkedHashMap<>();
    private final Map<String, List<String>> courseFallbackTracks = new LinkedHashMap<>();
    private final Map<String, LessonDetailDto> lessons = new ConcurrentHashMap<>();
    private final Map<String, List<LessonExerciseDto>> exercisesByLesson = new ConcurrentHashMap<>();
    private final Map<String, SyncDocumentStatusDto> syncDocuments = new ConcurrentHashMap<>();
    private final Deque<SyncLogDto> syncLogs = new java.util.concurrent.ConcurrentLinkedDeque<>();

    @Value("${study.knowledge-base.local-directory:../knowledge-base}")
    private String localKnowledgeDir;

    @Value("${study.knowledge-base.webhook-secret:}")
    private String githubWebhookSecret;

    public ContentCatalogService(DocxToMarkdownConverter docxConverter) {
        this(docxConverter, null, null, null, null, new KnowledgeSearchService(), new ObjectMapper());
    }

    @Autowired
    public ContentCatalogService(
            DocxToMarkdownConverter docxConverter,
            @Autowired(required = false) StudyCourseJpaRepository studyCourseRepository,
            @Autowired(required = false) LessonExerciseJpaRepository lessonExerciseRepository,
            @Autowired(required = false) KnowledgeSyncDocumentJpaRepository syncDocumentRepository,
            @Autowired(required = false) KnowledgeSyncLogJpaRepository syncLogRepository,
            @Autowired(required = false) KnowledgeSearchService knowledgeSearchService,
            ObjectMapper objectMapper
    ) {
        this.docxConverter = docxConverter;
        this.studyCourseRepository = studyCourseRepository;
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
}
