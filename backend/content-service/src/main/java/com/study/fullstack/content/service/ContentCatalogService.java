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
    private final Map<String, LessonDetailDto> lessons = new ConcurrentHashMap<>();

    @Value("${study.knowledge-base.local-directory:../knowledge-base}")
    private String localKnowledgeDir;

    public ContentCatalogService(DocxToMarkdownConverter docxConverter) {
        this.docxConverter = docxConverter;
    }

    @PostConstruct
    public void initializeCatalog() {
        registerSevenKnowledgeBaseTracks();
        syncFromKnowledgeBase(null);
    }

    private void registerSevenKnowledgeBaseTracks() {
        record TrackSeed(String id, String folder, String title, String desc, String level, List<String> tags) {}
        List<TrackSeed> seeds = List.of(
                new TrackSeed("trk-1", "1-Frontend", "1. Frontend Architecture (JS/TS & React Fiber)",
                        "JavaScript ES6+ Event Loop, TypeScript Generics/Utility Types, React Core & Fiber Architecture.",
                        "Intermediate -> Expert", List.of("TypeScript", "React Fiber", "Event Loop", "Hooks")),
                new TrackSeed("trk-2", "2-Backend", "2. Backend Engineering (Java, Spring Cloud & JPA)",
                        "JVM Deep Dive, Spring Boot Microservices (Config Server, Eureka, OpenFeign, Resilience4j, Gateway), JPA/Hibernate & Kafka/RabbitMQ.",
                        "Intermediate -> Expert", List.of("Java", "Spring Cloud", "Eureka", "JPA/Hibernate", "Kafka")),
                new TrackSeed("trk-3", "3-Database", "3. Database Management & Optimization",
                        "ACID Transactions, Isolation Levels, Pessimistic/Optimistic Locking, B-Tree Indexing & Query Execution Plan.",
                        "Advanced", List.of("PostgreSQL", "Supabase", "Locking", "Indexing")),
                new TrackSeed("trk-4", "4-System-Design", "4. System Design & Distributed Systems",
                        "Monolith vs Microservices, Saga Pattern, Transactional Outbox, CQRS, DDD & Service Mesh.",
                        "Expert / Architect", List.of("System Design", "Microservices", "Saga", "Outbox", "CQRS")),
                new TrackSeed("trk-5", "5-Agile-Scrum", "5. Agile & Scrum Framework in Action",
                        "Vận hành dự án chuẩn Scrum/Agile, Sprint Planning, Estimation, DoR/DoD trong doanh nghiệp.",
                        "All Levels", List.of("Agile", "Scrum", "Sprint", "Conway's Law")),
                new TrackSeed("trk-6", "6-DevOps", "6. DevOps, Docker & AWS Cloud Deployment",
                        "Virtual Machine (VM) Nginx/Systemd, Docker Multi-stage Builds, CI/CD Pipelines & AWS Deployment.",
                        "Intermediate -> Advanced", List.of("Docker", "CI/CD", "AWS", "Linux VM")),
                new TrackSeed("trk-7", "7-AI-Integration", "7. AI Integration Engineering (Spring Boot + LLM)",
                        "Tích hợp OpenAI/LLM vào Java Spring Boot, RAG, Vector Database, Tool Calling, Langfuse & MCP.",
                        "Advanced", List.of("AI Engineering", "Spring AI", "RAG", "MCP"))
        );

        int order = 1;
        for (TrackSeed s : seeds) {
            String slug = s.folder().toLowerCase();
            tracks.put(slug, new TrackDto(s.id(), slug, s.title(), s.desc(), 1, order));
            courses.put(slug, new CourseSummaryDto(
                    "crs-" + order,
                    slug,
                    slug,
                    s.title(),
                    s.level(),
                    s.desc(),
                    s.tags(),
                    0,
                    order
            ));
            order++;
        }
    }

    public List<TrackDto> getAllTracks() {
        return new ArrayList<>(tracks.values());
    }

    public List<CourseSummaryDto> getCourses(String trackSlug) {
        return courses.values().stream()
                .filter(c -> trackSlug == null || trackSlug.isBlank() || c.trackSlug().equalsIgnoreCase(trackSlug))
                .map(c -> {
                    int count = (int) lessons.values().stream()
                            .filter(l -> l.courseSlug().equalsIgnoreCase(c.slug()))
                            .count();
                    return new CourseSummaryDto(
                            c.id(), c.trackSlug(), c.slug(), c.title(),
                            c.level(), c.summary(), c.tags(), count, c.orderIndex()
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
        List<LessonSummaryDto> courseLessons = lessons.values().stream()
                .filter(l -> l.courseSlug().equalsIgnoreCase(courseSlug))
                .sorted(Comparator.comparing(LessonDetailDto::slug))
                .map(l -> new LessonSummaryDto(
                        l.id(),
                        l.slug(),
                        l.moduleTitle(),
                        l.title(),
                        l.durationMinutes(),
                        l.videoStatus(),
                        l.labEnvironment(),
                        1
                ))
                .toList();

        return new CourseDetailDto(
                course.id(),
                course.trackSlug(),
                course.slug(),
                course.title(),
                course.level(),
                course.summary(),
                course.tags(),
                courseLessons
        );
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
        List<Path> candidates = List.of(
                Path.of(localKnowledgeDir),
                Path.of("knowledge-base"),
                Path.of("../knowledge-base")
        );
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
