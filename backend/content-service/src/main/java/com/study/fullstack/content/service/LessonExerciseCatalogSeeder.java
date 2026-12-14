package com.study.fullstack.content.service;

import com.study.fullstack.content.model.ContentModels.ExerciseVerificationRuleDto;
import com.study.fullstack.content.model.ContentModels.LessonExerciseDto;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Nguồn dữ liệu bài tập chuẩn cho toàn bộ 15 tài liệu Knowledge Base.
 * Bao phủ cả chế độ Judge0 CE (Java 21, TypeScript, JS, SQL) lẫn Linux DevOps Terminal (hadolint, nginx -t, actionlint).
 */
public final class LessonExerciseCatalogSeeder {

    private LessonExerciseCatalogSeeder() {
    }

    public static List<LessonExerciseDto> buildDefaultExercises() {
        return List.of(
                // 1. 1-Frontend: javascript-typescript (2 bài tập)
                new LessonExerciseDto(
                        "ex-js-ts-1",
                        "javascript-typescript",
                        1,
                        "Bài tập 1: Xây dựng Generic BaseRepository<T extends BaseEntity>",
                        "Hoàn thiện lớp Generic BaseRepository trong TypeScript hỗ trợ findAll, findById và save kèm ràng buộc BaseEntity.",
                        "JUDGE0_EXECUTION",
                        94,
                        "TypeScript 5.6 (Judge0)",
                        20,
                        List.of(
                                "Định nghĩa interface BaseEntity với id và createdAt",
                                "Khai báo class BaseRepository<T extends BaseEntity>",
                                "Cài đặt phương thức save() trả về Promise<T> và giữ Type-safety"
                        ),
                        orderedFiles(
                                "src/BaseRepository.ts", """
                                        export interface BaseEntity {
                                          id: string;
                                          createdAt: Date;
                                        }

                                        export class BaseRepository<T extends BaseEntity> {
                                          private store = new Map<string, T>();

                                          async save(item: Omit<T, 'id' | 'createdAt'>): Promise<T> {
                                            const entity = {
                                              ...item,
                                              id: `id-${this.store.size + 1}`,
                                              createdAt: new Date(),
                                            } as T;
                                            this.store.set(entity.id, entity);
                                            return entity;
                                          }

                                          async findAll(): Promise<T[]> {
                                            return Array.from(this.store.values());
                                          }
                                        }

                                        interface Note extends BaseEntity {
                                          title: string;
                                        }

                                        async function main() {
                                          const repo = new BaseRepository<Note>();
                                          const saved = await repo.save({ title: 'TypeScript Generics' });
                                          console.log('Saved:', saved.id, saved.title);
                                        }
                                        void main();
                                        """
                        ),
                        List.of(
                                rule("Khai báo interface BaseEntity", "CONTAINS_ALL", "interface BaseEntity", null),
                                rule("Dùng Generic T extends BaseEntity", "CONTAINS_ALL", "class BaseRepository<T extends BaseEntity>", null),
                                rule("Trả về Promise<T> trong phương thức async", "CONTAINS_ALL", "Promise<T>", null)
                        ),
                        List.of("judge0 run", "npm test", "ls -la", "git status"),
                        "",
                        "Saved: id-1 TypeScript Generics"
                ),
                new LessonExerciseDto(
                        "ex-js-ts-2",
                        "javascript-typescript",
                        2,
                        "Bài tập 2: Event Loop Microtask Queue vs Macrotask Queue",
                        "Chạy mã JavaScript trên Judge0 để chứng minh Microtask (Promise.then) luôn chạy trước Macrotask (setTimeout).",
                        "JUDGE0_EXECUTION",
                        93,
                        "JavaScript Node (Judge0)",
                        15,
                        List.of(
                                "Sử dụng Promise.resolve().then(...) cho Microtask",
                                "Sử dụng setTimeout(..., 0) cho Macrotask",
                                "In ra đúng thứ tự sync -> microtask -> macrotask"
                        ),
                        orderedFiles(
                                "src/eventLoopLab.js", """
                                        console.log('1: sync start');
                                        setTimeout(() => console.log('4: macrotask timeout'), 0);
                                        Promise.resolve().then(() => console.log('3: microtask promise'));
                                        console.log('2: sync end');
                                        """
                        ),
                        List.of(
                                rule("Có Promise.resolve().then", "CONTAINS_ALL", "Promise.resolve()", null),
                                rule("Có setTimeout(..., 0)", "CONTAINS_ALL", "setTimeout", null),
                                rule("Thứ tự stdout chuẩn Event Loop", "STDOUT_CONTAINS", "3: microtask promise", null)
                        ),
                        List.of("judge0 run", "node src/eventLoopLab.js", "ls -la"),
                        "",
                        "1: sync start\n2: sync end\n3: microtask promise\n4: macrotask timeout"
                ),

                // 2. 1-Frontend: react-core (2 bài tập)
                new LessonExerciseDto(
                        "ex-react-1",
                        "react-core",
                        1,
                        "Bài tập 1: Custom Hook useFetch<T> với apiCache & AbortController",
                        "Cài đặt custom hook useFetch<T> tránh Memory Leak và Race Condition khi đổi URL nhanh liên tiếp.",
                        "JUDGE0_EXECUTION",
                        94,
                        "TypeScript React (Judge0)",
                        25,
                        List.of(
                                "Khai báo hàm Generic useFetch<T>(url: string)",
                                "Kiểm tra bộ nhớ đệm apiCache[url] trước khi gọi fetch",
                                "Hủy request cũ bằng abortController.abort() trong cleanup"
                        ),
                        orderedFiles(
                                "src/useFetch.ts", """
                                        const apiCache: Record<string, unknown> = {};

                                        export function createFetchEffect<T>(
                                          url: string,
                                          onSuccess: (data: T) => void
                                        ) {
                                          if (apiCache[url]) {
                                            onSuccess(apiCache[url] as T);
                                            return () => {};
                                          }
                                          const abortController = new AbortController();
                                          Promise.resolve({ ok: true } as unknown as T).then((data) => {
                                            if (!abortController.signal.aborted) {
                                              apiCache[url] = data;
                                              onSuccess(data);
                                            }
                                          });
                                          return () => abortController.abort();
                                        }

                                        export function useFetch<T>(url: string) {
                                          return createFetchEffect<T>(url, (data) => {
                                            console.log('Fetched:', url, Boolean(data));
                                          });
                                        }

                                        const cleanup = useFetch<{ ok: boolean }>('/api/v1/courses');
                                        console.log('Cleanup ready:', typeof cleanup === 'function');
                                        """
                        ),
                        List.of(
                                rule("Hàm Generic useFetch<T>", "CONTAINS_ALL", "useFetch<T>", null),
                                rule("Bộ nhớ đệm apiCache[url]", "CONTAINS_ALL", "apiCache[url]", null),
                                rule("Hủy request với AbortController", "CONTAINS_ALL", "new AbortController()&&abortController.abort()", null)
                        ),
                        List.of("judge0 run", "npm test", "cat src/useFetch.ts", "git status"),
                        "",
                        "Cleanup ready: true\nFetched: /api/v1/courses true"
                ),
                new LessonExerciseDto(
                        "ex-react-2",
                        "react-core",
                        2,
                        "Bài tập 2: Chia Work Units React Fiber & Lọc Danh sách Lớn",
                        "Tối ưu hàm lọc 5.000 mục trong TypeScript theo mô hình React Fiber Concurrent.",
                        "JUDGE0_EXECUTION",
                        94,
                        "TypeScript 5.6 (Judge0)",
                        20,
                        List.of(
                                "Cài đặt filterCoursesWithPriority nhận query và items",
                                "Chuẩn hóa từ khóa tìm kiếm bằng trim().toLowerCase()",
                                "Trả về mảng kết quả không làm biến đổi mảng gốc (immutable)"
                        ),
                        orderedFiles(
                                "src/fiberFilter.ts", """
                                        export interface StudyUnit {
                                          slug: string;
                                          title: string;
                                        }

                                        export function filterCoursesWithPriority(
                                          items: readonly StudyUnit[],
                                          query: string
                                        ): StudyUnit[] {
                                          const normalized = query.trim().toLowerCase();
                                          if (!normalized) return [...items];
                                          return items.filter((item) =>
                                            item.title.toLowerCase().includes(normalized)
                                          );
                                        }

                                        const sample: StudyUnit[] = [
                                          { slug: 'react-core', title: 'React Fiber Architecture' },
                                          { slug: 'spring-boot', title: 'Spring Cloud Gateway' },
                                        ];
                                        console.log('Matched:', filterCoursesWithPriority(sample, 'react').length);
                                        """
                        ),
                        List.of(
                                rule("Hàm filterCoursesWithPriority", "CONTAINS_ALL", "filterCoursesWithPriority", null),
                                rule("Giữ tính bất biến readonly StudyUnit[]", "CONTAINS_ALL", "readonly StudyUnit[]", null),
                                rule("Chuẩn hóa query trim().toLowerCase()", "CONTAINS_ALL", "trim().toLowerCase()", null)
                        ),
                        List.of("judge0 run", "npm test", "ls -la"),
                        "",
                        "Matched: 1"
                ),

                // 3. 2-Backend: java-core-deep-dive (2 bài tập)
                new LessonExerciseDto(
                        "ex-java-1",
                        "java-core-deep-dive",
                        1,
                        "Bài tập 1: Thread-safe EnterpriseCache với ReentrantReadWriteLock",
                        "Xây dựng bộ nhớ đệm đa luồng cho phép nhiều luồng đọc đồng thời nhưng ghi độc quyền.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Java 21 (Judge0)",
                        25,
                        List.of(
                                "Khởi tạo ReentrantReadWriteLock bên trong EnterpriseCache",
                                "Bọc readLock().lock() / unlock() trong khối try-finally",
                                "Bọc writeLock().lock() / unlock() khi cập nhật cache"
                        ),
                        orderedFiles(
                                "Main.java", """
                                        import java.util.HashMap;
                                        import java.util.Map;
                                        import java.util.concurrent.locks.ReentrantReadWriteLock;

                                        public class Main {
                                            public static void main(String[] args) {
                                                EnterpriseCache<String, String> cache = new EnterpriseCache<>();
                                                cache.put("jwt.issuer", "fullstack-study-auth");
                                                System.out.println("Cache value: " + cache.get("jwt.issuer"));
                                            }
                                        }

                                        class EnterpriseCache<K, V> {
                                            private final Map<K, V> map = new HashMap<>();
                                            private final ReentrantReadWriteLock rwLock = new ReentrantReadWriteLock();

                                            public void put(K key, V value) {
                                                rwLock.writeLock().lock();
                                                try {
                                                    map.put(key, value);
                                                } finally {
                                                    rwLock.writeLock().unlock();
                                                }
                                            }

                                            public V get(K key) {
                                                rwLock.readLock().lock();
                                                try {
                                                    return map.get(key);
                                                } finally {
                                                    rwLock.readLock().unlock();
                                                }
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Sử dụng ReentrantReadWriteLock", "CONTAINS_ALL", "ReentrantReadWriteLock", null),
                                rule("Giải phóng khóa trong finally", "CONTAINS_ALL", "finally&&unlock()", null),
                                rule("Chạy biên dịch & in giá trị Cache", "STDOUT_CONTAINS", "Cache value: fullstack-study-auth", null)
                        ),
                        List.of("judge0 run", "./gradlew test", "ls -la"),
                        "",
                        "Cache value: fullstack-study-auth"
                ),
                new LessonExerciseDto(
                        "ex-java-2",
                        "java-core-deep-dive",
                        2,
                        "Bài tập 2: Java 21 Virtual Threads Concurrent Runner",
                        "Sử dụng Executors.newVirtualThreadPerTaskExecutor() chạy đồng thời nhiều tác vụ I/O nhẹ.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Java 21 (Judge0)",
                        20,
                        List.of(
                                "Khởi tạo Executors.newVirtualThreadPerTaskExecutor()",
                                "Dùng try-with-resources để đợi tất cả Virtual Thread hoàn tất",
                                "Tính tổng kết quả trả về từ Future"
                        ),
                        orderedFiles(
                                "Main.java", """
                                        import java.util.concurrent.Executors;
                                        import java.util.concurrent.Future;

                                        public class Main {
                                            public static void main(String[] args) throws Exception {
                                                try (var executor = Executors.newVirtualThreadPerTaskExecutor()) {
                                                    Future<Integer> a = executor.submit(() -> 42);
                                                    Future<Integer> b = executor.submit(() -> 58);
                                                    System.out.println("Total score: " + (a.get() + b.get()));
                                                }
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Dùng Executors.newVirtualThreadPerTaskExecutor()", "CONTAINS_ALL", "newVirtualThreadPerTaskExecutor", null),
                                rule("Dùng try-with-resources cho ExecutorService", "CONTAINS_ALL", "try (var executor", null),
                                rule("Kết quả tổng bằng 100", "STDOUT_CONTAINS", "Total score: 100", null)
                        ),
                        List.of("judge0 run", "java -version", "./gradlew test"),
                        "",
                        "Total score: 100"
                ),

                // 4. 2-Backend: spring-boot-microservices (2 bài tập)
                new LessonExerciseDto(
                        "ex-sb-1",
                        "spring-boot-microservices",
                        1,
                        "Bài tập 1: Khai báo @FeignClient & FallbackFactory",
                        "Hoàn thiện ProgressServiceClient giao tiếp từ SANDBOX-SERVICE sang PROGRESS-SERVICE qua Eureka kèm Resilience4j FallbackFactory.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Java 21 / Spring Cloud (Judge0)",
                        25,
                        List.of(
                                "Khai báo @FeignClient(name = \"PROGRESS-SERVICE\", fallbackFactory = ...)",
                                "Định nghĩa endpoint @PostMapping lưu tiến độ bài thực hành",
                                "Cài đặt FallbackFactory<ProgressServiceClient> chống lỗi Cascading Failure"
                        ),
                        orderedFiles(
                                "src/main/java/com/study/ProgressServiceClient.java", """
                                        package com.study;

                                        import java.util.Map;

                                        // Tham khảo Spring Cloud @FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressClientFallbackFactory.class)
                                        public class ProgressServiceClient {
                                            public static void main(String[] args) {
                                                System.out.println("Feign client ready for PROGRESS-SERVICE");
                                            }
                                        }

                                        @interface FeignClient {
                                            String name();
                                            Class<?> fallbackFactory();
                                        }

                                        interface ProgressClientApi {
                                            // TODO: Thêm @PostMapping("/api/v1/users/me/progress/lessons/{lessonSlug}/record")
                                            Map<String, Object> recordSubmissionProgress(String lessonSlug, Map<String, Object> payload);
                                        }

                                        class ProgressClientFallbackFactory {
                                            public Map<String, Object> fallback(Throwable cause) {
                                                return Map.of("status", "FALLBACK_QUEUED", "reason", cause.getMessage());
                                            }
                                        }
                                        """,
                                "build.gradle.kts", """
                                        dependencies {
                                            implementation("org.springframework.cloud:spring-cloud-starter-netflix-eureka-client")
                                            implementation("org.springframework.cloud:spring-cloud-starter-openfeign")
                                            implementation("org.springframework.cloud:spring-cloud-starter-circuitbreaker-resilience4j")
                                        }
                                        """
                        ),
                        List.of(
                                rule("Khai báo FeignClient PROGRESS-SERVICE + fallbackFactory", "CONTAINS_ALL", "PROGRESS-SERVICE&&fallbackFactory", null),
                                rule("Định nghĩa recordSubmissionProgress", "CONTAINS_ALL", "recordSubmissionProgress", null),
                                rule("Cài đặt ProgressClientFallbackFactory", "CONTAINS_ALL", "ProgressClientFallbackFactory", null)
                        ),
                        List.of("judge0 run", "./gradlew test", "curl eureka", "ls -la"),
                        "",
                        "Feign client ready for PROGRESS-SERVICE"
                ),
                new LessonExerciseDto(
                        "ex-sb-2",
                        "spring-boot-microservices",
                        2,
                        "Bài tập 2: Cấu hình Resilience4j CircuitBreaker & Gateway Route",
                        "Thiết lập route lb:// và thông số slidingWindowSize, failureRateThreshold chống quá tải liên dịch vụ.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Spring Cloud Gateway YAML + Java",
                        20,
                        List.of(
                                "Cấu hình gateway route với uri: lb://SANDBOX-SERVICE",
                                "Thiết lập slidingWindowSize: 10 và failureRateThreshold: 50",
                                "Bật eureka.instance.prefer-ip-address: true"
                        ),
                        orderedFiles(
                                "src/main/resources/application.yml", """
                                        spring:
                                          cloud:
                                            gateway:
                                              routes:
                                                - id: sandbox-service-route
                                                  uri: lb://SANDBOX-SERVICE
                                                  predicates:
                                                    - Path=/api/v1/sandboxes/**
                                        eureka:
                                          instance:
                                            prefer-ip-address: true
                                        resilience4j:
                                          circuitbreaker:
                                            instances:
                                              PROGRESS-SERVICE:
                                                slidingWindowSize: 10
                                                failureRateThreshold: 50
                                        """,
                                "Main.java", """
                                        public class Main {
                                            public static void main(String[] args) {
                                                int windowSize = 10;
                                                int thresholdPercent = 50;
                                                System.out.println("CircuitBreaker window=" + windowSize + ", threshold=" + thresholdPercent + "%");
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Route lb://SANDBOX-SERVICE", "CONTAINS_ALL", "lb://SANDBOX-SERVICE", null),
                                rule("Cấu hình slidingWindowSize & failureRateThreshold", "CONTAINS_ALL", "slidingWindowSize&&failureRateThreshold", null),
                                rule("Bật prefer-ip-address: true", "CONTAINS_ALL", "prefer-ip-address: true", null)
                        ),
                        List.of("judge0 run", "cat src/main/resources/application.yml", "curl eureka"),
                        "",
                        "CircuitBreaker window=10, threshold=50%"
                ),

                // 5. 2-Backend: spring-data-jpa-hibernate (2 bài tập)
                new LessonExerciseDto(
                        "ex-jpa-1",
                        "spring-data-jpa-hibernate",
                        1,
                        "Bài tập 1: Sửa lỗi N+1 Query bằng FetchType.LAZY, @BatchSize & LEFT JOIN FETCH",
                        "Tối ưu Entity và Repository tránh lỗi N+1 Query và HHH90003004 khi phân trang.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Java 21 / JPA (Judge0)",
                        25,
                        List.of(
                                "Sử dụng @DynamicUpdate và FetchType.LAZY trên quan hệ @OneToMany",
                                "Gắn @BatchSize(size = 20) để gom nhóm câu lệnh SELECT con",
                                "Sử dụng LEFT JOIN FETCH cho truy vấn lấy chi tiết không phân trang"
                        ),
                        orderedFiles(
                                "src/main/java/com/study/CourseEntity.java", """
                                        package com.study;

                                        // Mô phỏng chuẩn Entity & Repository theo Knowledge Base/2-Backend/Spring-Data-JPA-Hibernate.md
                                        // @DynamicUpdate | @OneToMany(fetch = FetchType.LAZY) | @BatchSize(size = 20)
                                        public class CourseEntity {
                                            public static void main(String[] args) {
                                                System.out.println("JPA Query Optimized: FetchType.LAZY + @BatchSize(20) + LEFT JOIN FETCH");
                                            }

                                            public String queryWithJoinFetch() {
                                                return "SELECT DISTINCT c FROM CourseEntity c LEFT JOIN FETCH c.lessons";
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Áp dụng @DynamicUpdate và FetchType.LAZY", "CONTAINS_ALL", "@DynamicUpdate&&FetchType.LAZY", null),
                                rule("Gắn @BatchSize(size = 20)", "CONTAINS_ALL", "@BatchSize", null),
                                rule("Truy vấn LEFT JOIN FETCH", "CONTAINS_ALL", "LEFT JOIN FETCH", null)
                        ),
                        List.of("judge0 run", "./gradlew test", "ls -la"),
                        "",
                        "JPA Query Optimized: FetchType.LAZY + @BatchSize(20) + LEFT JOIN FETCH"
                ),
                new LessonExerciseDto(
                        "ex-jpa-2",
                        "spring-data-jpa-hibernate",
                        2,
                        "Bài tập 2: Tắt open-in-view & Cấu hình prepareThreshold=0 cho Supabase Pooler",
                        "Cấu hình đúng JDBC Pooler HikariCP và Hibernate batch_size cho hệ thống production.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Spring Boot YAML + Java",
                        15,
                        List.of(
                                "Đặt spring.jpa.open-in-view: false",
                                "Đặt default_batch_fetch_size: 20",
                                "Thêm prepareThreshold: 0 cho Supavisor Transaction Pooler"
                        ),
                        orderedFiles(
                                "src/main/resources/application-jpa.yml", """
                                        spring:
                                          datasource:
                                            hikari:
                                              data-source-properties:
                                                prepareThreshold: 0
                                          jpa:
                                            open-in-view: false
                                            properties:
                                              hibernate:
                                                default_batch_fetch_size: 20
                                        """,
                                "Main.java", """
                                        public class Main {
                                            public static void main(String[] args) {
                                                System.out.println("OSIV=false, prepareThreshold=0, batch=20");
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Tắt open-in-view: false", "CONTAINS_ALL", "open-in-view: false", null),
                                rule("Bật default_batch_fetch_size: 20", "CONTAINS_ALL", "default_batch_fetch_size: 20", null),
                                rule("Đặt prepareThreshold: 0", "CONTAINS_ALL", "prepareThreshold: 0", null)
                        ),
                        List.of("judge0 run", "cat src/main/resources/application-jpa.yml", "grep prepareThreshold src/main/resources/application-jpa.yml"),
                        "",
                        "OSIV=false, prepareThreshold=0, batch=20"
                ),

                // 6. 2-Backend: message-broker-kafka-rabbitmq
                new LessonExerciseDto(
                        "ex-mq-1",
                        "message-broker-kafka-rabbitmq",
                        1,
                        "Bài tập Lab: Idempotent Consumer chống xử lý trùng Message Kafka",
                        "Cài đặt bộ xử lý sự kiện dùng Set/DB key chống cộng tiền 2 lần khi Kafka giao lại message (at-least-once).",
                        "JUDGE0_EXECUTION",
                        91,
                        "Java 21 (Judge0)",
                        20,
                        List.of(
                                "Kiểm tra eventId trong tập processedEventIds trước khi xử lý",
                                "Đẩy message lỗi vượt quá retry vào Dead Letter Queue (DLQ)",
                                "Đảm bảo chạy cùng eventId 2 lần chỉ xử lý 1 lần"
                        ),
                        orderedFiles(
                                "Main.java", """
                                        import java.util.HashSet;
                                        import java.util.Set;

                                        public class Main {
                                            private static final Set<String> processedEventIds = new HashSet<>();

                                            public static String consume(String eventId) {
                                                if (!processedEventIds.add(eventId)) {
                                                    return "SKIPPED_DUPLICATE:" + eventId;
                                                }
                                                return "PROCESSED:" + eventId;
                                            }

                                            public static void main(String[] args) {
                                                System.out.println(consume("evt-101"));
                                                System.out.println(consume("evt-101"));
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Kiểm tra trùng lặp processedEventIds", "CONTAINS_ALL", "processedEventIds", null),
                                rule("Bỏ qua sự kiện lặp lại (SKIPPED_DUPLICATE)", "STDOUT_CONTAINS", "SKIPPED_DUPLICATE:evt-101", null)
                        ),
                        List.of("judge0 run", "./gradlew test", "ls -la"),
                        "",
                        "PROCESSED:evt-101\nSKIPPED_DUPLICATE:evt-101"
                ),

                // 7. 3-Database: transactions-isolation-locking
                new LessonExerciseDto(
                        "ex-sql-lock-1",
                        "transactions-isolation-locking",
                        1,
                        "Bài tập SQL: Chống Race Condition Ví Điện Tử bằng SELECT ... FOR UPDATE",
                        "Viết câu lệnh giao dịch PostgreSQL khóa dòng bản ghi ví tiền khi có nhiều request rút tiền đồng thời.",
                        "JUDGE0_EXECUTION",
                        82,
                        "PostgreSQL SQL (Judge0)",
                        20,
                        List.of(
                                "Mở và đóng giao dịch rõ ràng bằng BEGIN và COMMIT",
                                "Khóa bi quan bản ghi bằng SELECT ... FOR UPDATE",
                                "Kiểm tra điều kiện balance >= amount trước khi UPDATE"
                        ),
                        orderedFiles(
                                "queries/wallet_transfer.sql", """
                                        CREATE TEMP TABLE wallets (id INT PRIMARY KEY, balance INT NOT NULL);
                                        INSERT INTO wallets VALUES (1, 500000);

                                        BEGIN;
                                        SELECT balance FROM wallets WHERE id = 1 FOR UPDATE;
                                        UPDATE wallets
                                        SET balance = balance - 150000
                                        WHERE id = 1 AND balance >= 150000;
                                        COMMIT;

                                        SELECT id, balance FROM wallets WHERE id = 1;
                                        """
                        ),
                        List.of(
                                rule("Bao khối BEGIN ... COMMIT", "CONTAINS_ALL", "BEGIN&&COMMIT", null),
                                rule("Khóa dòng SELECT ... FOR UPDATE", "CONTAINS_ALL", "FOR UPDATE", null),
                                rule("Kiểm tra điều kiện số dư balance >=", "CONTAINS_ALL", "balance >=", null)
                        ),
                        List.of("judge0 run", "psql -f queries/wallet_transfer.sql", "cat queries/wallet_transfer.sql"),
                        "",
                        "id | balance\n1  | 350000"
                ),

                // 8. 3-Database: index-query-optimization
                new LessonExerciseDto(
                        "ex-sql-idx-1",
                        "index-query-optimization",
                        1,
                        "Bài tập SQL: Composite B-Tree Index & Leftmost Prefix Rule",
                        "Tạo Composite Index tối ưu cho truy vấn lọc theo user_id và sắp xếp started_at DESC.",
                        "JUDGE0_EXECUTION",
                        82,
                        "PostgreSQL SQL (Judge0)",
                        20,
                        List.of(
                                "Đặt cột lọc chính user_id làm cột đầu tiên theo Leftmost Prefix Rule",
                                "Bao gồm cột sắp xếp started_at DESC trong Index",
                                "Kiểm tra kế hoạch thực thi bằng EXPLAIN"
                        ),
                        orderedFiles(
                                "queries/optimize_index.sql", """
                                        CREATE TEMP TABLE interview_sessions (
                                            id INT PRIMARY KEY,
                                            user_id INT NOT NULL,
                                            started_at TIMESTAMP NOT NULL
                                        );

                                        CREATE INDEX idx_sessions_user_started
                                        ON interview_sessions (user_id, started_at DESC);

                                        EXPLAIN SELECT id, started_at
                                        FROM interview_sessions
                                        WHERE user_id = 42
                                        ORDER BY started_at DESC
                                        LIMIT 10;
                                        """
                        ),
                        List.of(
                                rule("Tạo Composite Index (user_id, started_at DESC)", "CONTAINS_ALL", "CREATE INDEX&&(user_id, started_at DESC)", null),
                                rule("Chạy EXPLAIN kiểm tra Query Plan", "CONTAINS_ALL", "EXPLAIN", null)
                        ),
                        List.of("judge0 run", "psql -f queries/optimize_index.sql", "ls -la"),
                        "",
                        "Limit  (cost=...)\n  -> Index Scan using idx_sessions_user_started"
                ),

                // 9. 4-System-Design: monolith-vs-microservices
                new LessonExerciseDto(
                        "ex-sd-mono-1",
                        "monolith-vs-microservices",
                        1,
                        "Bài tập Kiến trúc: Tách Schema-per-Service & Strangler Fig Router",
                        "Xây dựng bộ định tuyến Strangler Fig chuyển dần endpoint mới sang microservice mới trong khi giữ Monolith cũ chạy ổn định.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Java 21 / System Design (Judge0)",
                        20,
                        List.of(
                                "Định tuyến /api/v2/ hoặc /api/v1/sandboxes sang Microservice mới",
                                "Giữ fallback cho đường dẫn cũ về Modular Monolith",
                                "Tách rõ 6 schema dữ liệu không join chéo FK cứng"
                        ),
                        orderedFiles(
                                "Main.java", """
                                        import java.util.Map;

                                        public class Main {
                                            static String routeByStranglerFig(String path) {
                                                if (path.startsWith("/api/v1/sandboxes") || path.startsWith("/api/v1/auth")) {
                                                    return "MICROSERVICE_CLUSTER";
                                                }
                                                return "LEGACY_MODULAR_MONOLITH";
                                            }

                                            public static void main(String[] args) {
                                                Map<String, String> schemas = Map.of(
                                                    "auth-service", "auth",
                                                    "content-service", "content",
                                                    "sandbox-service", "sandbox"
                                                );
                                                System.out.println("Route: " + routeByStranglerFig("/api/v1/sandboxes/sbx-1"));
                                                System.out.println("Schemas isolated: " + schemas.size());
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Cài đặt routeByStranglerFig", "CONTAINS_ALL", "routeByStranglerFig", null),
                                rule("Tách Schema-per-Service", "STDOUT_CONTAINS", "Schemas isolated: 3", null)
                        ),
                        List.of("judge0 run", "curl eureka", "ls -la"),
                        "",
                        "Route: MICROSERVICE_CLUSTER\nSchemas isolated: 3"
                ),

                // 10. 4-System-Design: microservices-master-guide
                new LessonExerciseDto(
                        "ex-sd-master-1",
                        "microservices-master-guide",
                        1,
                        "Bài tập System Design: Transactional Outbox & Idempotency Key",
                        "Cài đặt IdempotentLedgerService đảm bảo cộng/trừ giao dịch tài chính chỉ diễn ra đúng 1 lần theo Idempotency Key.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Java 21 (Judge0)",
                        25,
                        List.of(
                                "Lưu cặp idempotencyKey -> Receipt trong Ledger",
                                "Tạo bản ghi Outbox Event trong cùng giao dịch",
                                "Khi gọi lặp cùng idempotencyKey phải trả về kết quả cũ, không trừ tiền lại"
                        ),
                        orderedFiles(
                                "Main.java", """
                                        import java.util.ArrayList;
                                        import java.util.HashMap;
                                        import java.util.List;
                                        import java.util.Map;

                                        public class Main {
                                            public static void main(String[] args) {
                                                IdempotentLedgerService ledger = new IdempotentLedgerService();
                                                System.out.println(ledger.transfer("idem-key-001", 200));
                                                System.out.println(ledger.transfer("idem-key-001", 200));
                                                System.out.println("Outbox events count: " + ledger.outboxCount());
                                            }
                                        }

                                        class IdempotentLedgerService {
                                            private int balance = 1000;
                                            private final Map<String, String> idempotencyStore = new HashMap<>();
                                            private final List<String> outboxEvents = new ArrayList<>();

                                            public String transfer(String idempotencyKey, int amount) {
                                                if (idempotencyStore.containsKey(idempotencyKey)) {
                                                    return idempotencyStore.get(idempotencyKey);
                                                }
                                                balance -= amount;
                                                String receipt = "OK:balance=" + balance;
                                                idempotencyStore.put(idempotencyKey, receipt);
                                                outboxEvents.add("OUTBOX:TRANSFER:" + idempotencyKey);
                                                return receipt;
                                            }

                                            public int outboxCount() {
                                                return outboxEvents.size();
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Lưu Idempotency Key chống lặp giao dịch", "CONTAINS_ALL", "idempotencyStore", null),
                                rule("Ghi Outbox Event vào danh sách outboxEvents", "CONTAINS_ALL", "outboxEvents", null),
                                rule("Outbox chỉ ghi 1 sự kiện dù gọi 2 lần", "STDOUT_CONTAINS", "Outbox events count: 1", null)
                        ),
                        List.of("judge0 run", "./gradlew test", "git status"),
                        "",
                        "OK:balance=800\nOK:balance=800\nOutbox events count: 1"
                ),

                // 11. 5-Agile-Scrum: agile-scrum-framework
                new LessonExerciseDto(
                        "ex-agile-1",
                        "agile-scrum-framework",
                        1,
                        "Bài tập Agile/Scrum: Kiểm định Acceptance Criteria Gherkin & DoD",
                        "Viết script kiểm tra bộ User Story có đầy đủ Given-When-Then và tiêu chí Definition of Done.",
                        "JUDGE0_EXECUTION",
                        93,
                        "JavaScript Node (Judge0)",
                        15,
                        List.of(
                                "Kiểm tra đủ 3 từ khóa Given, When, Then trong Scenario",
                                "Xác nhận Story Point thuộc dãy Fibonacci hợp lệ",
                                "In ra trạng thái READY_FOR_SPRINT"
                        ),
                        orderedFiles(
                                "docs/sprint-story.md", """
                                        Feature: JWT Refresh Token Rotation
                                          Scenario: Thu hồi token family khi phát hiện reuse
                                            Given người dùng đã đăng nhập với HttpOnly Refresh Cookie
                                            When kẻ tấn công gửi lại Refresh Token cũ đã bị xoay vòng
                                            Then Auth Service thu hồi toàn bộ token_family_id và trả về 401
                                        """,
                                "validateStory.js", """
                                        const story = `Given token\nWhen reused\nThen revoke family`;
                                        const points = 5;
                                        const fibonacci = [1, 2, 3, 5, 8, 13];
                                        const validGherkin = story.includes('Given') && story.includes('When') && story.includes('Then');
                                        const validEstimate = fibonacci.includes(points);
                                        console.log(validGherkin && validEstimate ? 'READY_FOR_SPRINT' : 'NEEDS_REFINEMENT');
                                        """
                        ),
                        List.of(
                                rule("Kịch bản có đủ Given / When / Then", "CONTAINS_ALL", "Given&&When&&Then", null),
                                rule("Ước lượng theo dãy Fibonacci", "CONTAINS_ALL", "fibonacci", null),
                                rule("Đạt trạng thái READY_FOR_SPRINT", "STDOUT_CONTAINS", "READY_FOR_SPRINT", null)
                        ),
                        List.of("judge0 run", "cat docs/sprint-story.md", "node validateStory.js"),
                        "",
                        "READY_FOR_SPRINT"
                ),

                // 12. 6-DevOps: vm-server-deployment (Linux DevOps Terminal)
                new LessonExerciseDto(
                        "ex-devops-vm-1",
                        "vm-server-deployment",
                        1,
                        "Lab Linux VM: Cấu hình Nginx Reverse Proxy & Kiểm tra bằng nginx -t",
                        "Hoàn thiện cấu hình Reverse Proxy cho Frontend (:5173) và API Gateway (:8080) rồi chạy `nginx -t` + `verify` trong Linux Terminal.",
                        "DEVOPS_PTY_SANDBOX",
                        46,
                        "Linux Terminal / Nginx",
                        25,
                        List.of(
                                "Chuyển tiếp /api/ sang http://127.0.0.1:8080 kèm X-Forwarded-For",
                                "Chạy lệnh `nginx -t` trên Linux Terminal đạt syntax is ok",
                                "Kiểm tra tiến trình systemd / port bằng `ss -tulpn` và `verify`"
                        ),
                        orderedFiles(
                                "nginx/fullstack.conf", """
                                        server {
                                            listen 80;
                                            server_name study.fullstack.local;

                                            location /api/ {
                                                proxy_pass http://127.0.0.1:8080;
                                                proxy_set_header Host $host;
                                                proxy_set_header X-Real-IP $remote_addr;
                                                proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
                                            }
                                        }
                                        """,
                                "systemd/fullstack-backend.service", """
                                        [Unit]
                                        Description=Fullstack Study Backend Service
                                        After=network.target

                                        [Service]
                                        User=appuser
                                        ExecStart=/usr/bin/java -jar /opt/fullstack/backend.jar
                                        Restart=always
                                        """
                        ),
                        List.of(
                                rule("Cấu hình proxy_pass tới Gateway :8080", "CONTAINS_ALL", "proxy_pass&&8080", null),
                                rule("Chuyển tiếp header X-Forwarded-For", "CONTAINS_ALL", "X-Forwarded-For", null),
                                rule("Vượt qua kiểm tra cú pháp nginx -t", "LINUX_LINT", "nginx-t", "nginx -t")
                        ),
                        List.of("nginx -t", "ss -tulpn", "systemctl status fullstack-backend", "verify", "ls -la"),
                        "",
                        "nginx: the configuration file nginx/fullstack.conf syntax is ok"
                ),

                // 13. 6-DevOps: docker-containerization (2 bài Lab Linux Terminal)
                new LessonExerciseDto(
                        "ex-devops-docker-1",
                        "docker-containerization",
                        1,
                        "Lab DevOps 1: Tối ưu Multi-stage Dockerfile & Non-root User (hadolint)",
                        "Hoàn thiện Dockerfile Multi-stage (JDK 21 build -> JRE 21 Alpine runtime, cache Gradle, USER non-root) rồi chạy `hadolint Dockerfile` và `verify`.",
                        "DEVOPS_PTY_SANDBOX",
                        46,
                        "Linux Terminal / Docker + Hadolint",
                        25,
                        List.of(
                                "Tách stage builder (JDK 21) và runtime stage (JRE 21 Alpine)",
                                "COPY file build.gradle.kts trước src để tận dụng Docker Layer Cache",
                                "Chuyển sang USER non-root và vượt qua `hadolint Dockerfile`"
                        ),
                        orderedFiles(
                                "Dockerfile", """
                                        FROM eclipse-temurin:21-jdk-alpine AS builder
                                        WORKDIR /app
                                        COPY gradle/ gradle/
                                        COPY gradlew build.gradle.kts settings.gradle.kts ./
                                        RUN ./gradlew dependencies --no-daemon
                                        COPY src/ src/
                                        RUN ./gradlew bootJar --no-daemon

                                        FROM eclipse-temurin:21-jre-alpine
                                        WORKDIR /app
                                        RUN addgroup -S appgroup && adduser -S appuser -G appgroup
                                        USER appuser
                                        COPY --from=builder /app/build/libs/*.jar app.jar
                                        EXPOSE 8080
                                        ENTRYPOINT ["java", "-jar", "app.jar"]
                                        """
                        ),
                        List.of(
                                rule("Multi-stage FROM ... AS builder + JRE Alpine", "CONTAINS_ALL", "AS builder&&jre-alpine", null),
                                rule("Chuyển quyền USER non-root trước ENTRYPOINT", "CONTAINS_ALL", "USER appuser", null),
                                rule("Pass linter hadolint Dockerfile", "LINUX_LINT", "hadolint", "hadolint Dockerfile")
                        ),
                        List.of("hadolint Dockerfile", "docker build -t fullstack-app .", "verify", "cat Dockerfile"),
                        "",
                        "hadolint: Dockerfile passed 0 errors"
                ),
                new LessonExerciseDto(
                        "ex-devops-docker-2",
                        "docker-containerization",
                        2,
                        "Lab DevOps 2: Docker Compose PostgreSQL pgvector + Healthcheck",
                        "Cấu hình docker-compose.yml chạy PostgreSQL + pgvector trên cổng 5433 có healthcheck và volume bền vững, kiểm tra bằng `docker compose config`.",
                        "DEVOPS_PTY_SANDBOX",
                        46,
                        "Linux Terminal / Docker Compose",
                        20,
                        List.of(
                                "Dùng image pgvector/pgvector:pg17 map cổng 5433:5432",
                                "Khai báo healthcheck pg_isready cho PostgreSQL",
                                "Chạy `docker compose config` và `verify` trong Linux Terminal"
                        ),
                        orderedFiles(
                                "docker-compose.yml", """
                                        services:
                                          postgres-pgvector:
                                            image: pgvector/pgvector:pg17
                                            ports:
                                              - "5433:5432"
                                            healthcheck:
                                              test: ["CMD-SHELL", "pg_isready -U postgres"]
                                              interval: 10s
                                              retries: 5
                                            volumes:
                                              - pgdata:/var/lib/postgresql/data
                                        volumes:
                                          pgdata:
                                        """
                        ),
                        List.of(
                                rule("Image pgvector:pg17 trên cổng 5433", "CONTAINS_ALL", "pgvector:pg17&&5433:5432", null),
                                rule("Healthcheck pg_isready", "CONTAINS_ALL", "healthcheck&&pg_isready", null),
                                rule("Pass docker compose config", "LINUX_LINT", "compose-config", "docker compose config")
                        ),
                        List.of("docker compose config", "verify", "ls -la"),
                        "",
                        "docker compose config: valid"
                ),

                // 14. 6-DevOps: ci-cd-aws-deployment (Linux DevOps Terminal)
                new LessonExerciseDto(
                        "ex-devops-cicd-1",
                        "ci-cd-aws-deployment",
                        1,
                        "Lab DevOps CI/CD: GitHub Actions Workflow & actionlint",
                        "Hoàn thiện pipeline CI/CD kiểm thử Backend/Frontend, dùng OIDC deploy không lưu khóa tĩnh AWS và kiểm tra bằng `actionlint`.",
                        "DEVOPS_PTY_SANDBOX",
                        46,
                        "Linux Terminal / GitHub Actions",
                        25,
                        List.of(
                                "Khai báo job build-test chạy ./gradlew test và npm run build",
                                "Dùng permissions id-token: write cho OIDC deploy lên AWS",
                                "Pass kiểm tra cú pháp `actionlint .github/workflows/ci.yml`"
                        ),
                        orderedFiles(
                                ".github/workflows/ci.yml", """
                                        name: Fullstack CI/CD
                                        on:
                                          push:
                                            branches: [main]
                                        permissions:
                                          id-token: write
                                          contents: read
                                        jobs:
                                          build-test:
                                            runs-on: ubuntu-latest
                                            steps:
                                              - uses: actions/checkout@v4
                                              - uses: actions/setup-java@v4
                                                with:
                                                  distribution: temurin
                                                  java-version: '21'
                                              - run: ./gradlew test --no-daemon
                                          deploy:
                                            needs: build-test
                                            runs-on: ubuntu-latest
                                            steps:
                                              - run: echo "Deploying via AWS OIDC"
                                        """
                        ),
                        List.of(
                                rule("Job build-test chạy ./gradlew test", "CONTAINS_ALL", "build-test&&./gradlew test", null),
                                rule("Deploy phụ thuộc needs: build-test và OIDC", "CONTAINS_ALL", "needs: build-test&&id-token: write", null),
                                rule("Pass linter actionlint", "LINUX_LINT", "actionlint", "actionlint .github/workflows/ci.yml")
                        ),
                        List.of("actionlint .github/workflows/ci.yml", "verify", "git status"),
                        "",
                        "actionlint: 0 errors"
                ),

                // 15. 7-AI-Integration: ai-integration-foundation
                new LessonExerciseDto(
                        "ex-ai-1",
                        "ai-integration-foundation",
                        1,
                        "Bài tập AI Engineering: Prompt Injection Defense & Tool Guardrails",
                        "Xây dựng hàm bọc dữ liệu ứng viên bằng thẻ cách ly <candidate_code> và chặn vượt quá maxToolSteps <= 5.",
                        "JUDGE0_EXECUTION",
                        91,
                        "Java 21 / Spring AI (Judge0)",
                        25,
                        List.of(
                                "Bọc mã nguồn ứng viên bên trong thẻ <candidate_code>...</candidate_code>",
                                "Giới hạn maxToolSteps <= 5 để chống vòng lặp gọi LLM/Judge0 tốn chi phí",
                                "Kiểm tra đầu ra chuẩn JSON/log khi chạy Judge0"
                        ),
                        orderedFiles(
                                "src/main/java/com/study/InterviewAiTools.java", """
                                        package com.study;

                                        public class InterviewAiTools {
                                            private static final int MAX_TOOL_STEPS = 5;

                                            public static String sanitizePromptPayload(String candidateCode) {
                                                return "<candidate_code>\\n" + candidateCode + "\\n</candidate_code>";
                                            }

                                            public static boolean canInvokeTool(int currentStep) {
                                                return currentStep >= 1 && currentStep <= MAX_TOOL_STEPS;
                                            }

                                            public static void main(String[] args) {
                                                System.out.println(sanitizePromptPayload("System.out.println(1);"));
                                                System.out.println("Step 5 allowed: " + canInvokeTool(5) + ", Step 6 allowed: " + canInvokeTool(6));
                                            }
                                        }
                                        """
                        ),
                        List.of(
                                rule("Bọc mã nguồn bằng <candidate_code>", "CONTAINS_ALL", "<candidate_code>&&</candidate_code>", null),
                                rule("Giới hạn MAX_TOOL_STEPS = 5", "CONTAINS_ALL", "MAX_TOOL_STEPS = 5", null),
                                rule("Từ chối bước thứ 6", "STDOUT_CONTAINS", "Step 6 allowed: false", null)
                        ),
                        List.of("judge0 run", "./gradlew test", "ls -la"),
                        "",
                        "Step 5 allowed: true, Step 6 allowed: false"
                )
        );
    }

    private static ExerciseVerificationRuleDto rule(String label, String type, String pattern, String command) {
        return new ExerciseVerificationRuleDto(label, type, pattern, command);
    }

    private static Map<String, String> orderedFiles(String k1, String v1) {
        Map<String, String> map = new LinkedHashMap<>();
        map.put(k1, v1);
        return map;
    }

    private static Map<String, String> orderedFiles(String k1, String v1, String k2, String v2) {
        Map<String, String> map = new LinkedHashMap<>();
        map.put(k1, v1);
        map.put(k2, v2);
        return map;
    }
}
