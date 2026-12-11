package com.study.fullstack.content.service;

import com.study.fullstack.common.exception.ResourceNotFoundException;
import com.study.fullstack.content.model.ContentModels.*;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

@Service
public class ContentCatalogService {

    private static final Pattern CODE_BLOCK_PATTERN = Pattern.compile("```(\\w+)?\\R([\\s\\S]*?)```");

    private final DocxToMarkdownConverter docxConverter;
    private final Map<String, TrackDto> tracks = new LinkedHashMap<>();
    private final Map<String, CourseSummaryDto> courses = new LinkedHashMap<>();
    private final Map<String, List<String>> courseLessonMappings = new LinkedHashMap<>();
    private final Map<String, List<String>> courseFallbackTracks = new LinkedHashMap<>();
    private final Map<String, LessonDetailDto> lessons = new ConcurrentHashMap<>();

    @Value("${study.knowledge-base.local-directory:../knowledge-base}")
    private String localKnowledgeDir;

    public ContentCatalogService(DocxToMarkdownConverter docxConverter) {
        this.docxConverter = docxConverter;
    }

    @PostConstruct
    public void initializeCatalog() {
        registerSevenKnowledgeBaseTracks();
        registerMultiAxisStudyCourses();
        syncFromKnowledgeBase(null);
    }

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
                    s.title(),
                    s.level(),
                    s.desc(),
                    null,
                    s.primaryLanguage(),
                    null,
                    8,
                    null,
                    s.tags(),
                    0,
                    order
            ));
            order++;
        }
    }

    private void registerMultiAxisStudyCourses() {
        record StudyCourseSeed(
                String id,
                String slug,
                String trackSlug,
                String category,
                String title,
                String level,
                String summary,
                String targetRole,
                String primaryLanguage,
                String targetCompany,
                int estimatedHours,
                String linkedBankId,
                List<String> tags,
                List<String> lessonSlugs,
                List<String> fallbackTracks,
                int orderIndex
        ) {}

        List<StudyCourseSeed> seeds = List.of(
                // 1. Theo Vị trí (ROLE)
                new StudyCourseSeed(
                        "course-role-backend", "role-backend-java", "2-backend", "ROLE",
                        "Ôn tập Backend Java Engineer (Spring Cloud & JPA)",
                        "Junior -> Senior",
                        "Lộ trình chuẩn vị trí Backend Java: JVM Deep Dive, Spring Cloud Microservices, tối ưu JPA/Hibernate N+1 và Locking PostgreSQL.",
                        "Backend Engineer", "Java 21", null, 14, "bank-vietfin-java",
                        List.of("Backend Engineer", "Java 21", "Spring Cloud", "JPA/Hibernate"),
                        List.of("java-core-deep-dive", "spring-boot-microservices", "spring-data-jpa-hibernate", "transactions-isolation-locking"),
                        List.of("2-backend", "3-database"), 101
                ),
                new StudyCourseSeed(
                        "course-role-frontend", "role-frontend-react", "1-frontend", "ROLE",
                        "Ôn tập Frontend React & TypeScript Engineer",
                        "Fresher -> Middle",
                        "Trọng tâm phỏng vấn Frontend: Event Loop, TypeScript Generics, React Fiber, AbortController chống Race Condition và tối ưu render.",
                        "Frontend Engineer", "TypeScript", null, 10, "bank-cloudscale-react",
                        List.of("Frontend Engineer", "TypeScript", "React Fiber", "Hooks"),
                        List.of("javascript-typescript", "react-core"),
                        List.of("1-frontend"), 102
                ),
                new StudyCourseSeed(
                        "course-role-fullstack", "role-fullstack-architect", "4-system-design", "ROLE",
                        "Ôn tập Fullstack Engineer & System Design",
                        "Middle -> Senior",
                        "Tổng hợp kiến thức thiết kế hệ thống End-to-End từ React Fiber, API Gateway, Microservices Resilience đến Docker & CI/CD.",
                        "Fullstack Engineer", "Java 21 / TypeScript", null, 18, "bank-private-fintech",
                        List.of("Fullstack Engineer", "System Design", "Microservices", "DevOps"),
                        List.of("react-core", "spring-boot-microservices", "microservices-master-guide", "docker-containerization"),
                        List.of("1-frontend", "2-backend", "4-system-design", "6-devops"), 103
                ),

                // 2. Theo Ngôn ngữ / Công nghệ (LANGUAGE)
                new StudyCourseSeed(
                        "course-lang-java", "lang-java-spring", "2-backend", "LANGUAGE",
                        "Chuyên sâu Java 21, JVM & Spring Boot Microservices",
                        "Intermediate -> Expert",
                        "Nắm chắc JVM GC, Multithreading, OpenFeign + Resilience4j Circuit Breaker, Spring Data JPA @BatchSize và Message Broker.",
                        null, "Java 21", null, 12, "bank-community-jpa",
                        List.of("Java 21", "JVM", "Spring Boot", "Kafka"),
                        List.of("java-core-deep-dive", "spring-boot-microservices", "spring-data-jpa-hibernate", "message-broker-kafka-rabbitmq"),
                        List.of("2-backend"), 104
                ),
                new StudyCourseSeed(
                        "course-lang-ts", "lang-typescript-react", "1-frontend", "LANGUAGE",
                        "Chuyên sâu TypeScript 5 & React 18 Fiber",
                        "Intermediate -> Advanced",
                        "Thiết kế Generic BaseRepository<T>, Event Loop Microtask Queue, Fiber Reconciler và custom hook useFetch<T> an toàn concurrency.",
                        null, "TypeScript", null, 9, "bank-cloudscale-react",
                        List.of("TypeScript 5", "React 18", "Generics", "AbortController"),
                        List.of("javascript-typescript", "react-core"),
                        List.of("1-frontend"), 105
                ),
                new StudyCourseSeed(
                        "course-lang-sql", "lang-postgresql-sql", "3-database", "LANGUAGE",
                        "Chuyên sâu PostgreSQL Transactions, Locking & Indexing",
                        "Advanced",
                        "Hiểu bản chất MVCC, Isolation Levels, Pessimistic vs Optimistic Locking, B-Tree Index và phân tích EXPLAIN ANALYZE trên Judge0.",
                        null, "PostgreSQL SQL", null, 8, "bank-community-sql",
                        List.of("PostgreSQL", "MVCC", "B-Tree Index", "SQL"),
                        List.of("transactions-isolation-locking", "index-query-optimization", "spring-data-jpa-hibernate"),
                        List.of("3-database", "2-backend"), 106
                ),

                // 3. Theo Công ty mục tiêu (COMPANY)
                new StudyCourseSeed(
                        "course-co-vietfin", "company-vietfin-tech", "2-backend", "COMPANY",
                        "Lộ trình ôn thi VietFin Tech (Backend Microservices)",
                        "Middle",
                        "Ôn sát vòng phỏng vấn VietFin Tech: Service Discovery Eureka, OpenFeign FallbackFactory, Resilience4j và thiết kế thanh toán ổn định.",
                        "Backend Engineer", "Java 21", "VietFin Tech", 10, "bank-vietfin-java",
                        List.of("VietFin Tech", "OpenFeign", "Resilience4j", "Microservices"),
                        List.of("spring-boot-microservices", "microservices-master-guide", "spring-data-jpa-hibernate"),
                        List.of("2-backend", "4-system-design"), 107
                ),
                new StudyCourseSeed(
                        "course-co-cloudscale", "company-cloudscale-labs", "1-frontend", "COMPANY",
                        "Lộ trình ôn thi CloudScale Labs (Frontend React/TS)",
                        "Junior -> Middle",
                        "Chuẩn bị cho thử thách Live Coding của CloudScale Labs: Race Condition với AbortController, TypeScript Strict và tối ưu re-render.",
                        "Frontend Engineer", "TypeScript", "CloudScale Labs", 8, "bank-cloudscale-react",
                        List.of("CloudScale Labs", "React Fiber", "TypeScript", "Caching"),
                        List.of("javascript-typescript", "react-core"),
                        List.of("1-frontend"), 108
                ),
                new StudyCourseSeed(
                        "course-co-apexpay", "company-apexpay-securities", "4-system-design", "COMPANY",
                        "Lộ trình ôn thi ApexPay Securities (Senior Backend High-Concurrency)",
                        "Senior",
                        "Chinh phục vòng sàng lọc Strict Mode của ApexPay: Idempotency Key, Locking giao dịch tài chính, Transactional Outbox và Saga Pattern.",
                        "Senior Backend Engineer", "Java 21", "ApexPay Securities", 14, "bank-private-fintech",
                        List.of("ApexPay Securities", "High-Concurrency", "Idempotency", "Saga"),
                        List.of("transactions-isolation-locking", "microservices-master-guide", "spring-boot-microservices", "message-broker-kafka-rabbitmq"),
                        List.of("3-database", "4-system-design", "2-backend"), 109
                )
        );

        for (StudyCourseSeed s : seeds) {
            courses.put(s.slug(), new CourseSummaryDto(
                    s.id(),
                    s.trackSlug(),
                    s.slug(),
                    s.category(),
                    s.title(),
                    s.level(),
                    s.summary(),
                    s.targetRole(),
                    s.primaryLanguage(),
                    s.targetCompany(),
                    s.estimatedHours(),
                    s.linkedBankId(),
                    s.tags(),
                    s.lessonSlugs().size(),
                    s.orderIndex()
            ));
            courseLessonMappings.put(s.slug(), s.lessonSlugs());
            courseFallbackTracks.put(s.slug(), s.fallbackTracks());
        }
    }

    public List<TrackDto> getAllTracks() {
        return new ArrayList<>(tracks.values());
    }

    public List<CourseSummaryDto> getCourses(String trackSlug) {
        return getCourses(trackSlug, null, null, null, null, null);
    }

    public List<CourseSummaryDto> getCourses(
            String trackSlug,
            String category,
            String role,
            String language,
            String company,
            String q
    ) {
        String normalizedTrack = normalize(trackSlug);
        String normalizedCategory = normalize(category);
        String normalizedRole = normalize(role);
        String normalizedLanguage = normalize(language);
        String normalizedCompany = normalize(company);
        String normalizedQuery = normalize(q);

        return courses.values().stream()
                .filter(c -> normalizedTrack == null || c.trackSlug().equalsIgnoreCase(normalizedTrack))
                .filter(c -> normalizedCategory == null || c.category().equalsIgnoreCase(normalizedCategory))
                .filter(c -> normalizedRole == null || containsIgnoreCase(c.targetRole(), normalizedRole))
                .filter(c -> normalizedLanguage == null || containsIgnoreCase(c.primaryLanguage(), normalizedLanguage))
                .filter(c -> normalizedCompany == null || containsIgnoreCase(c.targetCompany(), normalizedCompany))
                .filter(c -> normalizedQuery == null || matchesCourseQuery(c, normalizedQuery))
                .map(c -> {
                    int count = resolveLessonsForCourse(c).size();
                    if (count == 0 && courseLessonMappings.containsKey(c.slug())) {
                        count = courseLessonMappings.get(c.slug()).size();
                    }
                    return new CourseSummaryDto(
                            c.id(),
                            c.trackSlug(),
                            c.slug(),
                            c.category(),
                            c.title(),
                            c.level(),
                            c.summary(),
                            c.targetRole(),
                            c.primaryLanguage(),
                            c.targetCompany(),
                            c.estimatedHours(),
                            c.linkedQuestionBankId(),
                            c.tags(),
                            count,
                            c.orderIndex()
                    );
                })
                .sorted(Comparator.comparingInt(CourseSummaryDto::orderIndex))
                .toList();
    }

    public CourseDetailDto getCourseBySlug(String courseSlug) {
        CourseSummaryDto course = courses.get(courseSlug.toLowerCase());
        if (course == null) {
            throw new ResourceNotFoundException("Course", courseSlug);
        }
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
                    idx++
            ));
        }

        return new CourseDetailDto(
                course.id(),
                course.trackSlug(),
                course.slug(),
                course.category(),
                course.title(),
                course.level(),
                course.summary(),
                course.targetRole(),
                course.primaryLanguage(),
                course.targetCompany(),
                course.estimatedHours(),
                course.linkedQuestionBankId(),
                course.tags(),
                courseLessons
        );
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
                || c.tags().stream().anyMatch(t -> t.toLowerCase().contains(lower));
    }

    public LessonDetailDto getLessonBySlug(String lessonSlug) {
        LessonDetailDto lesson = lessons.get(lessonSlug);
        if (lesson == null) {
            throw new ResourceNotFoundException("Lesson", lessonSlug);
        }
        return lesson;
    }

    public KnowledgeSyncResponse syncFromKnowledgeBase(KnowledgeSyncRequest req) {
        List<String> imported = new ArrayList<>();
        Path dir = resolveKnowledgeBaseDirectory();

        if (dir != null && Files.exists(dir)) {
            try (Stream<Path> walk = Files.walk(dir, 3)) {
                List<Path> files = walk.filter(Files::isRegularFile)
                        .filter(p -> {
                            String name = p.getFileName().toString().toLowerCase();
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
                    String courseSlug = courses.containsKey(parentFolder.toLowerCase())
                            ? parentFolder.toLowerCase()
                            : "2-backend";

                    String slug = baseName.toLowerCase().replaceAll("[^a-z0-9]+", "-");
                    String markdown;
                    if (fileName.toLowerCase().endsWith(".docx")) {
                        try (InputStream in = Files.newInputStream(file)) {
                            markdown = docxConverter.convert(in, baseName);
                        }
                    } else {
                        markdown = Files.readString(file, StandardCharsets.UTF_8);
                    }

                    String title = extractMarkdownTitle(markdown, baseName);
                    String env = courseSlug.startsWith("1-frontend") ? "node-ts" : "java-gradle";
                    Map<String, String> starterFiles = extractCodeDemoFiles(markdown, baseName, env);

                    LessonDetailDto lesson = new LessonDetailDto(
                            "les-" + idx++,
                            courseSlug,
                            "Chuyên đề: " + parentFolder,
                            slug,
                            title,
                            40,
                            "COMING_SOON",
                            null,
                            "Knowledge Base/" + parentFolder + "/" + fileName,
                            markdown,
                            env,
                            List.of(
                                    "Đọc kỹ từ mức Beginner -> Intermediate -> Advanced -> Expert",
                                    "Thực hành chạy và chỉnh sửa phần Code Demo trong VSCode Web IDE bên phải",
                                    "Trả lời bộ 10 câu hỏi Interview Questions ở cuối bài trước khi đánh dấu hoàn thành"
                            ),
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
                            )
                    );
                    lessons.put(slug, lesson);
                    imported.add(parentFolder + "/" + fileName);
                }
            } catch (Exception ignored) {
            }
        }

        return new KnowledgeSyncResponse(
                "https://github.com/HigaWateru/docx-readme-onlyread/tree/main/Knowledge%20Base",
                imported.size(),
                imported,
                Instant.now().toString()
        );
    }

    private Path resolveKnowledgeBaseDirectory() {
        List<Path> candidates = new ArrayList<>();
        if (localKnowledgeDir != null && !localKnowledgeDir.isBlank()) {
            candidates.add(Path.of(localKnowledgeDir));
        }
        candidates.add(Path.of("knowledge-base"));
        candidates.add(Path.of("../knowledge-base"));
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
