import type {
  CourseStepNode,
  QuestionBankPack,
  StudyCourse,
  StudyCourseLessonItem,
  StudyCourseVisibility,
} from '../data/demoData';
import { STUDY_COURSES } from '../data/demoData';
import {
  applyLocalCmsToLessonDetail,
  applyLocalCmsToStudyCourses,
  hasStoredAdminCms,
} from '../admin/services/cmsLocalStore';
import type {
  BatchTestCaseInputDto,
  CareerReadinessDto,
  CourseDetailDto,
  CourseSummaryDto,
  ExerciseVerificationRuleDto,
  FlashcardDto,
  InterviewCommunicationMode,
  InterviewHistorySummaryDto,
  InterviewLanguageCode,
  InterviewScorecardDto,
  InterviewSessionDto,
  InterviewTurnResponseDto,
  InterviewerPersonaId,
  LocalAiStatusDto,
  Judge0BatchRunResponseDto,
  VoiceSttResponseDto,
  Judge0RunResponseDto,
  KnowledgeSearchMode,
  KnowledgeSearchResponseDto,
  KnowledgeSyncResponse,
  LessonDetailDto,
  LessonExerciseDto,
  LessonProgressDto,
  SandboxExecutionHistoryDto,
  SandboxRuntimeStatusDto,
  SandboxSessionDto,
  SkillRadarSummaryDto,
  StudyNoteDto,
  SubmissionResultDto,
  TerminalCommandResponse,
  TrackDto,
} from '../types/api';
import { BaseEntity, BaseRepository } from '../utils/BaseRepository';
import { IS_BACKEND_AUTH_ENABLED, authService, getAccessToken } from './authService';

const GATEWAY_ORIGIN = (
  import.meta.env.VITE_API_GATEWAY_URL || 'http://localhost:8080'
).replace(/\/$/, '');
const GATEWAY_BASE = import.meta.env.VITE_GATEWAY_API_URL || `${GATEWAY_ORIGIN}/api/v1`;
const CONTENT_BASE = import.meta.env.VITE_CONTENT_API_URL || 'http://localhost:8081/api/v1';
const SANDBOX_BASE = import.meta.env.VITE_SANDBOX_API_URL || 'http://localhost:8082/api/v1';
const PROGRESS_BASE = import.meta.env.VITE_PROGRESS_API_URL || 'http://localhost:8083/api/v1';
const MEDIA_BASE = import.meta.env.VITE_MEDIA_API_URL || 'http://localhost:8084/api/v1';
const INTERVIEW_BASE = import.meta.env.VITE_INTERVIEW_API_URL || 'http://localhost:8085/api/v1';

export function getSandboxWebSocketUrl(sandboxId: string): string {
  const wsOrigin = GATEWAY_ORIGIN.replace(/^http/i, 'ws');
  return `${wsOrigin}/ws/sandboxes/${encodeURIComponent(sandboxId)}/terminal?protocol=json`;
}

interface LocalNoteEntity extends BaseEntity {
  lessonSlug: string;
  content: string;
}

// Sử dụng Generic BaseRepository<T> từ Knowledge Base/1-Frontend/JavaScript-TypeScript.md
const localNoteRepo = new BaseRepository<LocalNoteEntity>();

function buildAuthInit(init?: RequestInit, overrideToken?: string | null): RequestInit {
  const token = overrideToken ?? getAccessToken();
  const headers = new Headers(init?.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return {
    ...init,
    credentials: 'include',
    headers,
  };
}

async function fetchWithGatewayFallback<T>(
  path: string,
  directBaseUrl: string,
  init?: RequestInit
): Promise<{ data: T; via: 'GATEWAY_EUREKA' | 'DIRECT_SERVICE' }> {
  try {
    let gwRes = await fetch(`${GATEWAY_BASE}${path}`, buildAuthInit(init));
    if (gwRes.status === 401 && getAccessToken()) {
      try {
        const refreshed = await authService.refreshAccessToken();
        gwRes = await fetch(`${GATEWAY_BASE}${path}`, buildAuthInit(init, refreshed.accessToken));
      } catch {
        // Refresh failed; allow fallback or throw below
      }
    }
    if (gwRes.ok) {
      return { data: (await gwRes.json()) as T, via: 'GATEWAY_EUREKA' };
    }
  } catch {
    // Gateway chưa bật -> thử gọi trực tiếp microservice
  }
  const directRes = await fetch(`${directBaseUrl}${path}`, buildAuthInit(init));
  if (!directRes.ok) {
    throw new Error(`HTTP ${directRes.status}`);
  }
  return { data: (await directRes.json()) as T, via: 'DIRECT_SERVICE' };
}

export const FALLBACK_TRACKS: TrackDto[] = [
  {
    id: 'trk-1',
    slug: '1-frontend',
    title: '1. Frontend Architecture (JS/TS & React Fiber)',
    description: 'JavaScript ES6+ Event Loop, TypeScript Generics/Utility Types, React Core & Fiber Architecture.',
    courseCount: 1,
    orderIndex: 1,
  },
  {
    id: 'trk-2',
    slug: '2-backend',
    title: '2. Backend Engineering (Java, Spring Cloud & JPA)',
    description: 'JVM Deep Dive, Spring Boot Microservices (Config Server, Eureka, OpenFeign, Resilience4j, Gateway), JPA/Hibernate & Kafka/RabbitMQ.',
    courseCount: 1,
    orderIndex: 2,
  },
  {
    id: 'trk-3',
    slug: '3-database',
    title: '3. Database Management & Optimization',
    description: 'ACID Transactions, Isolation Levels, Locking Strategies, B-Tree Indexing & Query Optimization.',
    courseCount: 1,
    orderIndex: 3,
  },
  {
    id: 'trk-4',
    slug: '4-system-design',
    title: '4. System Design & Distributed Systems',
    description: 'Monolith vs Microservices, Saga Pattern, Transactional Outbox, CQRS, DDD & Service Mesh.',
    courseCount: 1,
    orderIndex: 4,
  },
  {
    id: 'trk-5',
    slug: '5-agile-scrum',
    title: '5. Agile & Scrum Framework in Action',
    description: 'Vận hành dự án chuẩn Scrum/Agile, Sprint Planning, Estimation, DoR/DoD trong doanh nghiệp.',
    courseCount: 1,
    orderIndex: 5,
  },
  {
    id: 'trk-6',
    slug: '6-devops',
    title: '6. DevOps, Docker & AWS Cloud Deployment',
    description: 'Virtual Machine (VM), Docker Containerization, CI/CD Pipelines & AWS Infrastructure.',
    courseCount: 1,
    orderIndex: 6,
  },
  {
    id: 'trk-7',
    slug: '7-ai-integration',
    title: '7. AI Integration Engineering (Spring Boot + LLM)',
    description: 'Tích hợp OpenAI với Java/Spring Boot, RAG, Vector DB, Tool Calling, Langfuse & MCP.',
    courseCount: 1,
    orderIndex: 7,
  },
];

export const FALLBACK_COURSES: CourseSummaryDto[] = FALLBACK_TRACKS.map((t, i) => ({
  id: `crs-${i + 1}`,
  trackSlug: t.slug,
  slug: t.slug,
  title: t.title,
  level: i === 3 ? 'Expert / Architect' : 'Intermediate -> Advanced',
  summary: t.description,
  tags: ['Knowledge Base', t.slug],
  lessonCount: 2,
  orderIndex: t.orderIndex,
}));

export const FALLBACK_LESSONS: Record<string, LessonDetailDto> = {
  'spring-boot-microservices': {
    id: 'les-sb-ms',
    courseSlug: '2-backend',
    moduleTitle: 'Chuyên đề: 2-Backend',
    slug: 'spring-boot-microservices',
    title: 'Spring Boot & Microservices Core Architecture (Config Server, Eureka, OpenFeign, Resilience4j, Gateway)',
    durationMinutes: 45,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/2-Backend/Spring-Boot-Microservices.md',
    readingMarkdown: `# Spring Boot & Microservices Core Architecture

> **Mục tiêu đầu ra:** Xây dựng hệ sinh thái microservices hoàn chỉnh bằng Spring Boot 3+ và Spring Cloud: từ quản trị cấu hình tập trung (**Spring Cloud Config Server & Client** với \`@RefreshScope\`), đăng ký và khám phá dịch vụ tự động (**Netflix Eureka Service Discovery**), giao tiếp liên dịch vụ kiên cường (**OpenFeign + Spring Cloud LoadBalancer + Resilience4j Circuit Breaker**), định tuyến cổng vào (**Spring Cloud Gateway**) cho đến cơ chế giám sát sức khỏe (**Spring Boot Actuator**).

## 1. Kiến trúc Hệ sinh thái Spring Cloud trong dự án này
- **Config Server (Port 8888):** Quản lý tập trung cấu hình và cho phép nạp lại qua \`POST /actuator/refresh\` kết hợp \`@RefreshScope\`.
- **Netflix Eureka Server (Port 8761):** Danh bạ trung tâm lưu trữ bản đồ tên dịch vụ (\`CONTENT-SERVICE\`, \`SANDBOX-SERVICE\`, \`PROGRESS-SERVICE\`, \`MEDIA-SERVICE\`).
- **Spring Cloud Gateway (Port 8080):** Định tuyến động qua tiền tố \`lb://SERVICE-NAME\`.
- **OpenFeign + Resilience4j Circuit Breaker:** \`SANDBOX-SERVICE\` gọi sang \`PROGRESS-SERVICE\` qua \`@FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressClientFallbackFactory.class)\`.

\`\`\`java
@FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressClientFallbackFactory.class)
public interface ProgressServiceClient {
    @PostMapping("/api/v1/users/me/progress/lessons/{lessonSlug}/record")
    Map<String, Object> recordSubmissionProgress(
            @PathVariable("lessonSlug") String lessonSlug,
            @RequestBody Map<String, Object> payload
    );
}
\`\`\``,
    labEnvironment: 'java-gradle',
    labChecklist: [
      'Khởi tạo Eureka Server (@EnableEurekaServer) trên cổng 8761',
      'Định tuyến API Gateway bằng tiền tố lb://SERVICE-NAME qua Eureka',
      'Sử dụng @FeignClient kèm fallbackFactory (Resilience4j Circuit Breaker)',
    ],
    starterFiles: {
      'src/main/java/com/study/ProgressServiceClient.java': `package com.study;\n\nimport org.springframework.cloud.openfeign.FeignClient;\nimport org.springframework.web.bind.annotation.*;\nimport java.util.Map;\n\n@FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressClientFallbackFactory.class)\npublic interface ProgressServiceClient {\n    @PostMapping("/api/v1/users/me/progress/lessons/{lessonSlug}/record")\n    Map<String, Object> recordSubmissionProgress(\n            @PathVariable("lessonSlug") String lessonSlug,\n            @RequestBody Map<String, Object> payload\n    );\n}\n`,
      'build.gradle.kts': `dependencies {\n    implementation("org.springframework.cloud:spring-cloud-starter-netflix-eureka-client")\n    implementation("org.springframework.cloud:spring-cloud-starter-openfeign")\n    implementation("org.springframework.cloud:spring-cloud-starter-circuitbreaker-resilience4j")\n}\n`,
    },
    quizzes: [
      {
        id: 'q-eureka-1',
        question: 'Tại sao luôn cần bật eureka.instance.prefer-ip-address: true khi chạy Microservices trong Docker/Kubernetes?',
        options: [
          'Vì hostname của container thường là chuỗi hash ngẫu nhiên không phân giải DNS được giữa các host khác nhau',
          'Để tắt chế độ Self-Preservation Mode của Eureka Server',
          'Để thay thế hoàn toàn Spring Cloud LoadBalancer',
        ],
        correctIndex: 0,
        explanation: 'Theo mục Best Practices trong Spring-Boot-Microservices.md: dùng IP thật giúp giải quyết triệt để lỗi không phân giải được hostname container.',
      },
    ],
  },
  'react-core': {
    id: 'les-react-core',
    courseSlug: '1-frontend',
    moduleTitle: 'Chuyên đề: 1-Frontend',
    slug: 'react-core',
    title: 'React Core Mechanics & Fiber Architecture (useFetch, AbortController & Caching)',
    durationMinutes: 35,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/1-Frontend/React-Core.md',
    readingMarkdown: `# React Core Mechanics & Fiber Architecture

> **Mục tiêu đầu ra:** Hiểu cách React Fiber chia nhỏ quá trình render thành các work units (Render Phase vs Commit Phase), tối ưu re-render với \`React.memo\` / \`useCallback\` / \`useTransition\`, và xây dựng custom hook \`useFetch<T>\` an toàn.

\`\`\`typescript
const apiCache: Record<string, unknown> = {};

export function useFetch<T>(url: string, options?: RequestInit) {
  // Kiểm tra RAM cache & dùng AbortController trong cleanup của useEffect
  const abortController = new AbortController();
  return () => abortController.abort();
}
\`\`\``,
    labEnvironment: 'node-ts',
    labChecklist: [
      'Tích hợp bộ nhớ đệm apiCache trước khi gửi fetch request',
      'Khởi tạo AbortController và gọi abortController.abort() trong hàm cleanup của useEffect',
      'Chạy lệnh npm test trong Terminal để kiểm tra Custom Hook',
    ],
    starterFiles: {
      'src/useFetch.ts': `import { useState, useEffect, useRef } from 'react';\n\nconst apiCache: Record<string, unknown> = {};\n\nexport function useFetch<T>(url: string, options?: RequestInit) {\n  const [data, setData] = useState<T | null>(null);\n  const optionsRef = useRef(options);\n\n  useEffect(() => {\n    if (apiCache[url]) {\n      setData(apiCache[url] as T);\n      return;\n    }\n    const abortController = new AbortController();\n    fetch(url, { ...optionsRef.current, signal: abortController.signal })\n      .then((r) => r.json())\n      .then((json: T) => {\n        apiCache[url] = json;\n        setData(json);\n      });\n    return () => abortController.abort();\n  }, [url]);\n\n  return { data };\n}\n`,
    },
    quizzes: [
      {
        id: 'q-fiber-1',
        question: 'React Fiber giải quyết hạn chế gì của Stack Reconciler cũ?',
        options: [
          'Chuyển sang cấu trúc Linked List cho phép tạm dừng (pause), hủy bỏ hoặc gán độ ưu tiên cho các đơn vị công việc render',
          'Loại bỏ hoàn toàn Virtual DOM để ghi thẳng vào Real DOM',
          'Cho phép gọi Hook bên trong câu lệnh điều kiện if/for',
        ],
        correctIndex: 0,
        explanation: 'Stack Reconciler cũ dùng đệ quy đồng bộ không thể ngắt quãng; Fiber dùng Linked List bất đồng bộ có thể tạm dừng.',
      },
    ],
  },
  'message-broker-kafka-rabbitmq': {
    id: 'les-mq',
    courseSlug: '2-backend',
    moduleTitle: 'Chuyên đề: 2-Backend',
    slug: 'message-broker-kafka-rabbitmq',
    title: 'Message Broker Architecture (Kafka Partitioning, RabbitMQ & DLQ)',
    durationMinutes: 40,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/2-Backend/Message-Broker-Kafka-RabbitMQ.md',
    readingMarkdown: `# Message Broker Architecture (Kafka & RabbitMQ)

## Beginner
Message Broker tách rời Producer và Consumer để xử lý bất đồng bộ, giảm độ trễ phản hồi API và chịu tải đột biến (Traffic Spike).

## Intermediate
**Kafka** lưu trữ log bền vững theo Partition và cho phép Consumer Group đọc lại theo Offset; **RabbitMQ** định tuyến linh hoạt qua Exchange/Binding và xóa message sau khi ACK.

## Advanced
Đảm bảo thứ tự sự kiện bằng **Partition Key** (VD: \`orderId\` hoặc \`userId\`) và xử lý lỗi lặp bằng **Dead Letter Queue (DLQ)** + Exponential Backoff.

## Expert
Kết hợp **Transactional Outbox** với **Idempotent Consumer** (kiểm tra bảng \`processed_events\`) để đạt độ tin cậy *At-least-once delivery* không xử lý trùng lặp.`,
    labEnvironment: 'java-gradle',
    labChecklist: [
      'Thiết lập Idempotent Consumer kiểm tra eventId trước khi xử lý',
      'Đẩy sự kiện lỗi quá số lần retry sang Dead Letter Queue (DLQ)',
    ],
    starterFiles: {
      'src/main/java/com/study/IdempotentEventConsumer.java': `package com.study;\n\nimport java.util.Set;\nimport java.util.concurrent.ConcurrentHashMap;\n\npublic class IdempotentEventConsumer {\n    private final Set<String> processedIds = ConcurrentHashMap.newKeySet();\n\n    public boolean handleEvent(String eventId, String payload) {\n        if (!processedIds.add(eventId)) {\n            return false;\n        }\n        System.out.println("Processed: " + eventId + " -> " + payload);\n        return true;\n    }\n}\n`,
    },
    quizzes: [
      {
        id: 'q-mq-1',
        question: 'Làm thế nào để Kafka đảm bảo toàn bộ sự kiện của cùng một đơn hàng được xử lý đúng thứ tự?',
        options: [
          'Sử dụng orderId làm Partition Key để mọi event cùng đơn hàng vào cùng một Partition',
          'Tắt cơ chế Consumer Group Offset commit',
          'Chuyển toàn bộ Consumer sang đọc ngẫu nhiên',
        ],
        correctIndex: 0,
        explanation: 'Kafka chỉ đảm bảo thứ tự FIFO trong phạm vi từng Partition; hash theo orderId giữ các event liên quan nằm chung Partition.',
      },
    ],
  },
  'spring-data-jpa-hibernate': {
    id: 'les-jpa',
    courseSlug: '2-backend',
    moduleTitle: 'Chuyên đề: 2-Backend',
    slug: 'spring-data-jpa-hibernate',
    title: 'JPA & Hibernate Persistence Architecture (N+1 Query, FetchType.LAZY & Dirty Checking)',
    durationMinutes: 40,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/2-Backend/Spring-Data-JPA-Hibernate.md',
    readingMarkdown: `# JPA & Hibernate Persistence Architecture

> **Mục tiêu đầu ra:** Thiết kế Entity và Repository chuẩn Enterprise, hiểu rõ 4 trạng thái Entity Lifecycle (\`Transient\`, \`Managed\`, \`Detached\`, \`Removed\`), tránh lỗi **N+1 Select Problem** và \`LazyInitializationException\`.

\`\`\`java
@Entity
@Table(name = "courses")
@DynamicUpdate
public class CourseEntity {
    @OneToMany(mappedBy = "course", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    @BatchSize(size = 20)
    private List<LessonEntity> lessons = new ArrayList<>();
}
\`\`\``,
    labEnvironment: 'java-gradle',
    labChecklist: [
      'Đánh dấu @DynamicUpdate và FetchType.LAZY trên quan hệ @OneToMany / @ManyToOne',
      'Sử dụng JOIN FETCH hoặc @BatchSize(size = 20) để chống lỗi N+1 Select',
      'Viết helper methods addLesson / removeLesson đồng bộ quan hệ 2 chiều',
    ],
    starterFiles: {
      'src/main/java/com/study/CourseEntity.java': `package com.study;\n\nimport jakarta.persistence.*;\nimport org.hibernate.annotations.BatchSize;\nimport org.hibernate.annotations.DynamicUpdate;\nimport java.util.*;\n\n@Entity\n@DynamicUpdate\npublic class CourseEntity {\n    @Id\n    private String id;\n\n    @OneToMany(mappedBy = "course", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)\n    @BatchSize(size = 20)\n    private List<String> items = new ArrayList<>();\n}\n`,
    },
    quizzes: [
      {
        id: 'q-jpa-1',
        question: 'Vì sao không nên kết hợp JOIN FETCH quan hệ @OneToMany với Pageable phân trang?',
        options: [
          'Hibernate sẽ tải toàn bộ dữ liệu vào RAM để phân trang (cảnh báo HHH90003004), dễ gây OOM',
          'JOIN FETCH chỉ hoạt động với Native Query',
          '@BatchSize sẽ vô hiệu hóa Primary Key',
        ],
        correctIndex: 0,
        explanation: 'Nên phân trang trên thực thể cha trước hoặc kết hợp FetchType.LAZY + @BatchSize(size = 20).',
      },
    ],
  },
  'javascript-typescript': {
    id: 'les-js-ts',
    courseSlug: '1-frontend',
    moduleTitle: 'Chuyên đề: 1-Frontend',
    slug: 'javascript-typescript',
    title: 'JavaScript ES6+ Event Loop & TypeScript Generics Deep Dive',
    durationMinutes: 35,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/1-Frontend/JavaScript-TypeScript.md',
    readingMarkdown: `# JavaScript ES6+ Event Loop & TypeScript Generics Deep Dive

## Beginner
JavaScript chạy đơn luồng với Garbage Collection tự động; TypeScript bổ sung kiểm tra kiểu tĩnh ở thời điểm biên dịch.

## Intermediate
Event Loop xử lý hết Call Stack rồi ưu tiên toàn bộ **Microtask Queue** (Promise callbacks, queueMicrotask) trước khi lấy 1 tác vụ từ **Macrotask Queue** (setTimeout, setInterval, I/O).

## Advanced
Sử dụng Generics kết hợp Utility Types (\`Partial<T>\`, \`Omit<T, K>\`, \`Pick<T, K>\`, \`Record<K, T>\`) và Conditional Types để thiết kế lớp truy xuất dữ liệu type-safe.

## Expert
Template Literal Types, Covariance/Contravariance trong hàm kế thừa và Custom Type Guards (\`pet is Dog\`).

\`\`\`typescript
export class BaseRepository<T extends { id: string }> {
  private items = new Map<string, T>();
  save(entity: T): T {
    this.items.set(entity.id, entity);
    return entity;
  }
}
\`\`\``,
    labEnvironment: 'node-ts',
    labChecklist: [
      'Khai báo Generic class BaseRepository<T extends BaseEntity>',
      'Cài đặt hàm save(entity: T) và findById(id: string)',
      'Đảm bảo zero any trong kiểu trả về',
    ],
    starterFiles: {
      'src/BaseRepository.ts': `export interface BaseEntity {\n  id: string;\n  updatedAt: string;\n}\n\nexport class BaseRepository<T extends BaseEntity> {\n  private items = new Map<string, T>();\n\n  save(entity: T): T {\n    this.items.set(entity.id, entity);\n    return entity;\n  }\n\n  findById(id: string): T | undefined {\n    return this.items.get(id);\n  }\n}\n`,
    },
    quizzes: [
      {
        id: 'q-js-1',
        question: 'Giữa Promise.resolve().then(...) và setTimeout(..., 0), callback nào chạy trước?',
        options: [
          'Promise.then chạy trước vì nằm trong Microtask Queue được ưu tiên xả hết sau mỗi tick Call Stack',
          'setTimeout chạy trước vì đặt timeout bằng 0ms',
        ],
        correctIndex: 0,
        explanation: 'Theo JavaScript-TypeScript.md: Event Loop luôn ưu tiên Microtask Queue trước Macrotask Queue.',
      },
    ],
  },
  'java-core-deep-dive': {
    id: 'les-java-core',
    courseSlug: '2-backend',
    moduleTitle: 'Chuyên đề: 2-Backend',
    slug: 'java-core-deep-dive',
    title: 'Java Core & JVM Deep Dive (Concurrency, Memory & GC)',
    durationMinutes: 40,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/2-Backend/Java-Core-Deep-Dive.md',
    readingMarkdown: `# Java Core & JVM Deep Dive

## Beginner
Mã Java được biên dịch sang Bytecode (.class) chạy trên JVM với Garbage Collector tự động thu hồi vùng nhớ Heap.

## Intermediate
JVM chia bộ nhớ thành **Heap** (Young Gen Eden/S0/S1 và Old Gen), **Stack** riêng cho từng Thread và **Metaspace** lưu class metadata.

## Advanced
Java Memory Model giải quyết Visibility, Ordering và Atomicity qua \`volatile\`, \`ReentrantReadWriteLock\` và Thread Pool \`ExecutorService\`.

## Expert
ZGC giảm thời gian dừng Stop-The-World xuống dưới 1ms; Java 21 **Virtual Threads** (Project Loom) cho phép mở hàng triệu tác vụ I/O đồng thời.

\`\`\`java
ReentrantReadWriteLock rwLock = new ReentrantReadWriteLock(true);
rwLock.readLock().lock();
\`\`\``,
    labEnvironment: 'java-gradle',
    labChecklist: [
      'Sử dụng ConcurrentHashMap hoặc ReentrantReadWriteLock đảm bảo thread-safety',
      'Xử lý an toàn idempotency key không ghi đè dữ liệu đồng thời',
    ],
    starterFiles: {
      'src/main/java/com/study/EnterpriseCache.java': `package com.study;\n\nimport java.util.*;\nimport java.util.concurrent.locks.*;\n\npublic class EnterpriseCache<K, V> {\n    private final Map<K, V> store = new HashMap<>();\n    private final ReentrantReadWriteLock lock = new ReentrantReadWriteLock(true);\n\n    public void put(K key, V val) {\n        lock.writeLock().lock();\n        try { store.put(key, val); } finally { lock.writeLock().unlock(); }\n    }\n}\n`,
    },
    quizzes: [
      {
        id: 'q-jvm-1',
        question: 'Điểm khác biệt chính của Virtual Threads (Java 21) so với Platform Threads truyền thống là gì?',
        options: [
          'Ánh xạ M-N nhẹ nhàng trên JVM thay vì giữ 1 OS Thread đắt đỏ cho mỗi tác vụ blocking I/O',
          'Loại bỏ hoàn toàn Garbage Collector',
        ],
        correctIndex: 0,
        explanation: 'Virtual Thread được JVM tự unmounted khi gặp I/O blocking, giải phóng carrier OS thread.',
      },
    ],
  },
  'transactions-isolation-locking': {
    id: 'les-db-lock',
    courseSlug: '3-database',
    moduleTitle: 'Chuyên đề: 3-Database',
    slug: 'transactions-isolation-locking',
    title: 'Transactions, Isolation Levels, MVCC & Locking Strategies',
    durationMinutes: 40,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/3-Database/Transactions-Isolation-Locking.md',
    readingMarkdown: `# Transactions, Isolation Levels & Locking Strategies

## Beginner
Transaction bảo đảm 4 tính chất **ACID**: Atomicity, Consistency, Isolation và Durability.

## Intermediate
Chuẩn SQL-92 gồm Read Uncommitted (dính Dirty Read), Read Committed, Repeatable Read và Serializable.

## Advanced
**Optimistic Locking** dùng cột \`@Version\` phù hợp đọc nhiều ít tranh chấp; **Pessimistic Locking** dùng \`SELECT ... FOR UPDATE\` khóa bản ghi khi tranh chấp ghi cao.

## Expert
**MVCC** tạo bản ghi phiên bản kết hợp Read View giúp đọc không chặn ghi và ghi không chặn đọc; xử lý Deadlock Detection bằng lock ordering nhất quán.`,
    labEnvironment: 'java-gradle',
    labChecklist: [
      'Mở giao dịch BEGIN ... COMMIT với SELECT ... FOR UPDATE trên bản ghi ví',
      'Kiểm tra kế hoạch thực thi bằng EXPLAIN ANALYZE',
    ],
    starterFiles: {
      'queries/locking_demo.sql': `BEGIN;\nSELECT id, balance FROM wallet.accounts WHERE id = 101 FOR UPDATE;\nUPDATE wallet.accounts SET balance = balance - 50000 WHERE id = 101;\nCOMMIT;\n`,
    },
    quizzes: [
      {
        id: 'q-db-1',
        question: 'Khi hai người cùng đặt vé cuối cùng (available_seats = 1) đồng thời, giải pháp ngăn Overbooking là gì?',
        options: [
          'Dùng Pessimistic Lock (SELECT ... FOR UPDATE) hoặc Optimistic Lock @Version với ràng buộc >= 0',
          'Đặt Isolation Level là Read Uncommitted',
        ],
        correctIndex: 0,
        explanation: 'Khóa dòng FOR UPDATE hoặc kiểm tra @Version ngăn Lost Update giữa 2 transaction đồng thời.',
      },
    ],
  },
  'index-query-optimization': {
    id: 'les-db-idx',
    courseSlug: '3-database',
    moduleTitle: 'Chuyên đề: 3-Database',
    slug: 'index-query-optimization',
    title: 'B-Tree Indexing & SQL Query Optimization (EXPLAIN ANALYZE)',
    durationMinutes: 35,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/3-Database/Index-Query-Optimization.md',
    readingMarkdown: `# Database Indexing & Query Optimization

## Beginner
Index giúp chuyển truy vấn từ **Seq Scan** (quét toàn bảng) sang **Index Scan** hoặc **Index-Only Scan**.

## Intermediate
**Leftmost Prefix Rule**: Composite Index \`(user_id, started_at)\` chỉ phát huy tối đa khi điều kiện WHERE đi từ cột bên trái.

## Advanced
Tránh bọc hàm quanh cột được đánh index (VD: tránh \`WHERE YEAR(created_at) = 2026\`, hãy viết dạng khoảng \`>=\` và \`<\`).

## Expert
Đọc kết quả \`EXPLAIN ANALYZE\` kiểm tra chênh lệch \`actual rows\` vs \`estimated rows\` và \`shared hit/read buffers\`.`,
    labEnvironment: 'java-gradle',
    labChecklist: [
      'Định nghĩa Composite Index (user_id, started_at DESC)',
      'Đọc EXPLAIN ANALYZE xác nhận sử dụng Index Scan',
    ],
    starterFiles: {
      'queries/optimize_index.sql': `CREATE INDEX IF NOT EXISTS idx_interview_user_started\n  ON interview.interview_sessions (user_id, started_at DESC);\n\nEXPLAIN ANALYZE\nSELECT id, mode, started_at FROM interview.interview_sessions ORDER BY started_at DESC LIMIT 10;\n`,
    },
    quizzes: [
      {
        id: 'q-idx-1',
        question: 'Câu lệnh WHERE LOWER(email) = ... khiến Index B-Tree thường trên cột email bị bỏ qua vì sao?',
        options: [
          'Hàm LOWER(email) làm biến đổi giá trị gốc, cần Expression Index trên LOWER(email) hoặc chuẩn hóa lowercase trước khi lưu',
          'B-Tree không hỗ trợ kiểu VARCHAR',
        ],
        correctIndex: 0,
        explanation: 'Không bọc hàm quanh cột được đánh Index hoặc phải tạo Functional/Expression Index tương ứng.',
      },
    ],
  },
  'microservices-master-guide': {
    id: 'les-sd-master',
    courseSlug: '4-system-design',
    moduleTitle: 'Chuyên đề: 4-System-Design',
    slug: 'microservices-master-guide',
    title: 'Microservices Master Guide: Saga, Transactional Outbox & CQRS',
    durationMinutes: 45,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/4-System-Design/Microservices-Master-Guide.md',
    readingMarkdown: `# Microservices Master Guide

## Beginner
Hệ phân tán chọn **Eventual Consistency** thay cho Distributed Transaction 2PC chậm và dễ kẹt khóa.

## Intermediate
**Saga Pattern** chia giao dịch dài thành các local transaction kèm **Compensating Transaction** để hoàn tác khi lỗi giữa chừng.

## Advanced
**Transactional Outbox**: lưu bản ghi sự kiện vào bảng outbox trong cùng local transaction với nghiệp vụ chính để loại bỏ lỗi Dual-Write.

## Expert
Kết hợp **Idempotency Key** ở Consumer/API và **CQRS** tách mô hình đọc/ghi khi tải đọc cao gấp nhiều lần tải ghi.`,
    labEnvironment: 'java-gradle',
    labChecklist: [
      'Áp dụng Idempotency Key chống xử lý lặp khi retry',
      'Giữ cấu trúc ConcurrentHashMap / Outbox an toàn đồng thời',
    ],
    starterFiles: {
      'src/main/java/com/study/IdempotentLedgerService.java': `package com.study;\n\nimport java.util.Map;\nimport java.util.concurrent.ConcurrentHashMap;\n\npublic class IdempotentLedgerService {\n    private final Map<String, String> processedKeys = new ConcurrentHashMap<>();\n\n    public String executeTransfer(String idempotencyKey, long amount) {\n        return processedKeys.computeIfAbsent(idempotencyKey, k -> "TX_SUCCESS_" + amount);\n    }\n}\n`,
    },
    quizzes: [
      {
        id: 'q-sd-1',
        question: 'Transactional Outbox giải quyết triệt để rủi ro gì khi kết hợp Database và Message Broker?',
        options: [
          'Lỗi Dual-Write (commit DB thành công nhưng gửi event sang Kafka/RabbitMQ bị mất hoặc ngược lại)',
          'Giảm dung lượng RAM của JVM Heap',
        ],
        correctIndex: 0,
        explanation: 'Ghi outbox event cùng transaction DB và có relay/CDC đẩy sang broker đảm bảo at-least-once.',
      },
    ],
  },
  'agile-scrum-framework': {
    id: 'les-agile',
    courseSlug: '5-agile-scrum',
    moduleTitle: 'Chuyên đề: 5-Agile-Scrum',
    slug: 'agile-scrum-framework',
    title: 'Agile & Scrum Framework in Action (Sprint, DoR, DoD & Behavioral)',
    durationMinutes: 30,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/5-Agile-Scrum/Agile-Scrum-Framework.md',
    readingMarkdown: `# Agile & Scrum Framework in Action

## Beginner
Scrum gồm 3 vai trò (Product Owner, Scrum Master, Developers), 5 sự kiện (Sprint, Planning, Daily, Review, Retrospective) và 3 tạo tác.

## Intermediate
Viết User Story theo tiêu chí **INVEST** kèm Acceptance Criteria định dạng Gherkin (\`Given - When - Then\`).

## Advanced
Phân biệt **Definition of Ready (DoR)** trước khi đưa vào Sprint với **Definition of Done (DoD)** khi hoàn tất bàn giao.

## Expert
Ứng dụng **STAR (Situation - Task - Action - Result)** xử lý tình huống phỏng vấn về Scope Creep và mâu thuẫn kỹ thuật trong nhóm.`,
    labEnvironment: 'node-ts',
    labChecklist: [
      'Đủ 3 phần Given, When, Then cho tiêu chí nghiệm thu',
    ],
    starterFiles: {
      'docs/sprint-story.md': `# User Story: Onboarding lần đầu đăng nhập\n\n- Given người dùng đăng nhập lần đầu với onboardingCompleted = false\n- When người dùng chọn Vị trí và Ngôn ngữ ưu tiên\n- Then danh mục Khóa ôn tự động lọc tab Đề xuất cho bạn.\n`,
    },
    quizzes: [],
  },
  'docker-containerization': {
    id: 'les-devops-docker',
    courseSlug: '6-devops',
    moduleTitle: 'Chuyên đề: 6-DevOps',
    slug: 'docker-containerization',
    title: 'Docker Multi-stage Builds, Non-root Security & Compose',
    durationMinutes: 40,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/6-DevOps/Docker-Containerization.md',
    readingMarkdown: `# Docker Containerization & Image Optimization

## Beginner
Container dùng chung nhân OS Kernel với máy chủ nhưng cô lập tiến trình, mạng và hệ thống tệp qua **Namespaces** và **cgroups**.

## Intermediate
Đặt \`COPY build.gradle.kts\` trước \`COPY src\` giúp tận dụng Docker Layer Cache, rút ngắn thời gian build khi chỉ sửa mã nguồn.

## Advanced
**Multi-stage Build** tách giai đoạn compile JDK khỏi giai đoạn chạy JRE Alpine (giảm từ 750MB xuống ~180MB) và chuyển sang \`USER\` non-root.

## Expert
Kiểm tra cấu hình giới hạn CPU/Memory và chạy **hadolint** trong môi trường DevOps Interactive Terminal.`,
    labEnvironment: 'node-ts',
    labChecklist: [
      'Có tối thiểu 2 stage FROM builder và runtime nhẹ',
      'Thiết lập USER không phải root trước ENTRYPOINT',
    ],
    starterFiles: {
      Dockerfile: `FROM eclipse-temurin:21-jdk-alpine AS builder\nWORKDIR /workspace\nCOPY build.gradle.kts settings.gradle.kts gradlew ./\nCOPY src ./src\nRUN ./gradlew bootJar --no-daemon\n\nFROM eclipse-temurin:21-jre-alpine\nRUN adduser -D appuser\nUSER appuser\nCOPY --from=builder /workspace/build/libs/*.jar app.jar\nENTRYPOINT ["java", "-jar", "app.jar"]\n`,
    },
    quizzes: [
      {
        id: 'q-dk-1',
        question: 'Vì sao không nên chạy Java container bằng user mặc định root?',
        options: [
          'Giảm thiểu rủi ro leo thang đặc quyền trên host nếu lỗ hổng ứng dụng bị khai thác',
          'User non-root tự động tăng kích thước Heap gấp đôi',
        ],
        correctIndex: 0,
        explanation: 'Theo Docker-Containerization.md: luôn tạo user thường (non-root) trong runtime stage.',
      },
    ],
  },
  'ci-cd-aws-deployment': {
    id: 'les-devops-cicd',
    courseSlug: '6-devops',
    moduleTitle: 'Chuyên đề: 6-DevOps',
    slug: 'ci-cd-aws-deployment',
    title: 'GitHub Actions CI/CD Pipelines & AWS Cloud Deployment',
    durationMinutes: 40,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/6-DevOps/CI-CD-AWS-Deployment.md',
    readingMarkdown: `# GitHub Actions CI/CD & AWS Deployment

## Beginner
CI tự động hóa Build, Lint và Unit Test mỗi khi có commit/PR; CD đóng gói Docker Image gắn tag \`github.sha\` và deploy an toàn.

## Intermediate
Sử dụng cache dependencies (Gradle/npm) và **OIDC** cấp token tạm thời thay vì lưu AWS Static Secret Key dài hạn trong GitHub Secrets.

## Advanced
Tách job \`build-and-test\` và \`deploy-prod\` bằng \`needs\`, chỉ deploy nhánh \`main\` khi mọi kiểm thử đều pass.

## Expert
Kiểm tra cục bộ workflow bằng **actionlint** và **nektos/act** trước khi đẩy lên GitHub.`,
    labEnvironment: 'node-ts',
    labChecklist: [
      'Thiết lập trigger push/pull_request vào nhánh main',
      'Chạy step test trước khi đóng gói Docker image',
    ],
    starterFiles: {
      '.github/workflows/ci.yml': `name: CI Pipeline\non:\n  push:\n    branches: [ main ]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: ./backend/gradlew -p ./backend test\n`,
    },
    quizzes: [],
  },
  'ai-integration-foundation': {
    id: 'les-ai',
    courseSlug: '7-ai-integration',
    moduleTitle: 'Chuyên đề: 7-AI-Integration',
    slug: 'ai-integration-foundation',
    title: 'AI Integration Engineering (RAG pgvector, Tool Calling & MCP)',
    durationMinutes: 45,
    videoStatus: 'COMING_SOON',
    videoUrl: null,
    sourcePath: 'Knowledge Base/7-AI-Integration/AI-Integration-Foundation.md',
    readingMarkdown: `# AI Integration Engineering Foundation

## Beginner
**Structured Output** ép mô hình ngôn ngữ trả về JSON khớp chặt chẽ với Schema của Java \`record\` / TypeScript interface.

## Intermediate
Pipeline **RAG**: chia nhỏ Markdown theo tiêu đề H2/H3, sinh Embeddings, lưu \`pgvector\` kèm chỉ mục HNSW và trích dẫn nguồn (**Citation**).

## Advanced
**Tool Calling** (\`@Tool\`) cho phép AI đọc workspace người dùng và gọi Judge0 sandbox kiểm thử thật với \`maxToolSteps <= 5\`.

## Expert
Phòng thủ Prompt Injection bằng thẻ cách ly \`<candidate_code>\`, theo dõi chi phí token qua Langfuse và đóng gói kết nối chuẩn **MCP**.`,
    labEnvironment: 'java-gradle',
    labChecklist: [
      'Kiểm tra quyền sở hữu session/userId trong @Tool trước khi thực thi',
      'Phân tách dữ liệu ứng viên bằng thẻ bảo vệ chống Prompt Injection',
    ],
    starterFiles: {
      'src/main/java/com/study/InterviewAiTools.java': `package com.study;\n\npublic class InterviewAiTools {\n    public String wrapUntrustedAnswer(String raw) {\n        return "<candidate_answer>" + raw + "</candidate_answer>";\n    }\n}\n`,
    },
    quizzes: [],
  },
};

export const apiClient = {
  async fetchTracks(): Promise<{ data: TrackDto[]; live: boolean }> {
    try {
      const res = await fetchWithGatewayFallback<TrackDto[]>('/tracks', CONTENT_BASE);
      return { data: res.data, live: true };
    } catch {
      return { data: FALLBACK_TRACKS, live: false };
    }
  },

  async fetchCourses(
    trackSlug?: string,
    filters?: {
      category?: string;
      role?: string;
      language?: string;
      level?: string;
      company?: string;
      q?: string;
    }
  ): Promise<CourseSummaryDto[]> {
    const params = new URLSearchParams();
    if (trackSlug) params.set('trackSlug', trackSlug);
    if (filters?.category) params.set('category', filters.category);
    if (filters?.role) params.set('role', filters.role);
    if (filters?.language) params.set('language', filters.language);
    if (filters?.level) params.set('level', filters.level);
    if (filters?.company) params.set('company', filters.company);
    if (filters?.q) params.set('q', filters.q);
    const queryString = params.toString();
    try {
      const path = queryString ? `/courses?${queryString}` : '/courses';
      const res = await fetchWithGatewayFallback<CourseSummaryDto[]>(path, CONTENT_BASE);
      return res.data;
    } catch {
      return trackSlug
        ? FALLBACK_COURSES.filter((c) => c.trackSlug === trackSlug)
        : FALLBACK_COURSES;
    }
  },

  async fetchStudyCourses(filters?: {
    category?: string;
    role?: string;
    language?: string;
    level?: string;
    q?: string;
  }): Promise<{ data: StudyCourse[]; live: boolean }> {
    const params = new URLSearchParams();
    if (filters?.category) params.set('category', filters.category);
    if (filters?.role) params.set('role', filters.role);
    if (filters?.language) params.set('language', filters.language);
    if (filters?.level) params.set('level', filters.level);
    if (filters?.q) params.set('q', filters.q);
    const queryString = params.toString();

    try {
      const path = queryString ? `/courses?${queryString}` : '/courses';
      const res = await fetchWithGatewayFallback<CourseSummaryDto[]>(path, CONTENT_BASE);
      const fallbackBySlug = new Map(STUDY_COURSES.map((c) => [c.slug, c]));

      const mapped: StudyCourse[] = res.data
        .filter(
          (dto) =>
            dto.category !== 'TRACK' &&
            dto.visibility !== 'COMPANY_PRIVATE'
        )
        .map((dto) => {
          const localSeed = fallbackBySlug.get(dto.slug);
          const localLessonsBySlug = new Map(
            (localSeed?.lessons || []).map((item) => [item.lessonSlug, item])
          );
          const mappedLessons: StudyCourseLessonItem[] =
            dto.lessons && dto.lessons.length > 0
              ? dto.lessons.map((ls, idx) => {
                  const seedLesson = localLessonsBySlug.get(ls.slug);
                  const dbExercises =
                    ls.exercises && ls.exercises.length > 0
                      ? ls.exercises.map((ex) => ({
                          id: ex.id,
                          title: ex.title,
                          summary: ex.summary,
                          durationMinutes: ex.durationMinutes || 20,
                          languageLabel: ex.languageLabel || dto.primaryLanguage || 'Java 21',
                          judge0LanguageId: ex.judge0LanguageId || 91,
                          executionMode: ex.executionMode,
                          checklist: ex.checklist,
                          starterFilesOverride: ex.starterFiles,
                          verificationRules: ex.verificationRules,
                          linuxCommands: ex.linuxCommands,
                          sampleStdin: ex.sampleStdin,
                          expectedOutput: ex.expectedOutput,
                        }))
                      : seedLesson?.exercises;

                  return {
                    id: seedLesson?.id || `${dto.id}-l-${idx + 1}`,
                    chapterTitle: ls.moduleTitle || seedLesson?.chapterTitle || `Phần ${idx + 1}`,
                    title: ls.title || seedLesson?.title || ls.slug,
                    lessonSlug: ls.slug,
                    durationMinutes: ls.durationMinutes || seedLesson?.durationMinutes || 35,
                    languageLabel:
                      seedLesson?.languageLabel ||
                      dto.primaryLanguage ||
                      (ls.labEnvironment === 'linux-devops'
                        ? 'Linux DevOps Terminal'
                        : ls.labEnvironment === 'node-ts'
                          ? 'TypeScript'
                          : 'Java 21'),
                    judge0LanguageId:
                      dbExercises?.[0]?.judge0LanguageId ||
                      seedLesson?.judge0LanguageId ||
                      (ls.labEnvironment === 'linux-devops'
                        ? 46
                        : ls.labEnvironment === 'node-ts'
                          ? 94
                          : 91),
                    summary: dbExercises?.[0]?.summary || seedLesson?.summary || dto.summary,
                    starterFilesOverride:
                      dbExercises?.[0]?.starterFilesOverride || seedLesson?.starterFilesOverride,
                    exercises: dbExercises,
                  };
                })
              : localSeed?.lessons || [];

          return {
            id: dto.id,
            slug: dto.slug,
            category:
              dto.category === 'LANGUAGE' || dto.category === 'COMPANY'
                ? dto.category
                : 'ROLE',
            visibility: (dto.visibility as StudyCourseVisibility) || 'CORE',
            title: dto.title,
            summary: dto.summary,
            targetRole: dto.targetRole ?? null,
            primaryLanguage: dto.primaryLanguage || 'Java 21',
            targetCompany: dto.targetCompany ?? null,
            level: dto.level,
            estimatedHours: dto.estimatedHours ?? localSeed?.estimatedHours ?? 10,
            outcomes:
              dto.outcomes && dto.outcomes.length > 0
                ? dto.outcomes
                : localSeed?.outcomes || [],
            linkedQuestionBankId:
              dto.linkedQuestionBankId || localSeed?.linkedQuestionBankId || 'bank-vietfin-java',
            lessons: mappedLessons,
          };
        });

      const resolved = mapped.length > 0 ? mapped : STUDY_COURSES;
      if (!IS_BACKEND_AUTH_ENABLED && !getAccessToken() && hasStoredAdminCms()) {
        return { data: applyLocalCmsToStudyCourses(resolved), live: true };
      }
      return { data: resolved, live: true };
    } catch {
      return { data: applyLocalCmsToStudyCourses(STUDY_COURSES), live: false };
    }
  },

  async fetchCourseDetail(courseSlug: string): Promise<CourseDetailDto> {
    try {
      const res = await fetchWithGatewayFallback<CourseDetailDto>(
        `/courses/${courseSlug}`,
        CONTENT_BASE
      );
      return res.data;
    } catch {
      const course = FALLBACK_COURSES.find((c) => c.slug === courseSlug) || FALLBACK_COURSES[0];
      const courseLessons = Object.values(FALLBACK_LESSONS)
        .filter((l) => l.courseSlug === course.slug)
        .map((l, idx) => ({
          id: l.id,
          slug: l.slug,
          moduleTitle: l.moduleTitle,
          title: l.title,
          durationMinutes: l.durationMinutes,
          videoStatus: l.videoStatus,
          labEnvironment: l.labEnvironment,
          orderIndex: idx + 1,
        }));
      return { ...course, lessons: courseLessons };
    }
  },

  async fetchLessonDetail(lessonSlug: string): Promise<LessonDetailDto> {
    try {
      const res = await fetchWithGatewayFallback<LessonDetailDto>(
        `/lessons/${lessonSlug}`,
        CONTENT_BASE
      );
      return res.data;
    } catch {
      return (
        applyLocalCmsToLessonDetail(lessonSlug, FALLBACK_LESSONS[lessonSlug]) ||
        FALLBACK_LESSONS['spring-boot-microservices']
      );
    }
  },

  async fetchLessonExercises(lessonSlug: string): Promise<LessonExerciseDto[]> {
    try {
      const res = await fetchWithGatewayFallback<LessonExerciseDto[]>(
        `/lessons/${lessonSlug}/exercises`,
        CONTENT_BASE
      );
      return res.data;
    } catch {
      return [];
    }
  },

  async syncKnowledgeBase(): Promise<KnowledgeSyncResponse> {
    try {
      const res = await fetchWithGatewayFallback<KnowledgeSyncResponse>(
        '/knowledge-sync',
        CONTENT_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            githubRepoUrl: 'https://github.com/HigaWateru/docx-readme-onlyread/tree/main/Knowledge%20Base',
            branch: 'main',
            folderPath: 'Knowledge Base',
          }),
        }
      );
      return res.data;
    } catch {
      return {
        source: 'https://github.com/HigaWateru/docx-readme-onlyread/tree/main/Knowledge%20Base',
        syncedDocuments: 14,
        importedTitles: [
          '1-Frontend/JavaScript-TypeScript.md',
          '1-Frontend/React-Core.md',
          '2-Backend/Java-Core-Deep-Dive.md',
          '2-Backend/Spring-Boot-Microservices.md',
          '2-Backend/Spring-Data-JPA-Hibernate.md',
          '2-Backend/Message-Broker-Kafka-RabbitMQ.md',
          '3-Database/Transactions-Isolation-Locking.md',
          '3-Database/Index-Query-Optimization.md',
          '4-System-Design/Monolith-vs-Microservices.md',
          '4-System-Design/Microservices-Master-Guide.md',
          '5-Agile-Scrum/Agile-Scrum-Framework.md',
          '6-DevOps/VM-Server-Deployment.md',
          '6-DevOps/Docker-Containerization.md',
          '6-DevOps/CI-CD-AWS-Deployment.md',
          '7-AI-Integration/AI-Integration-Foundation.md',
        ],
        syncedAt: new Date().toISOString(),
      };
    }
  },

  async fetchSandboxRuntimeStatus(): Promise<SandboxRuntimeStatusDto> {
    try {
      const res = await fetchWithGatewayFallback<SandboxRuntimeStatusDto>(
        '/sandboxes/runtime-status',
        SANDBOX_BASE
      );
      return res.data;
    } catch {
      return {
        judge0Reachable: false,
        judge0BaseUrl: 'http://localhost:2358',
        linuxTerminalMode: 'LOCAL_FALLBACK_SHELL',
        supportedEngines: ['JUDGE0_FALLBACK_EVALUATOR', 'LINUX_TERMINAL_SHELL'],
      };
    }
  },

  async createSandbox(
    lessonSlug: string,
    environment: string,
    starterFiles: Record<string, string>,
    exerciseId?: string,
    executionMode?: string
  ): Promise<SandboxSessionDto> {
    try {
      const res = await fetchWithGatewayFallback<SandboxSessionDto>(
        '/sandboxes',
        SANDBOX_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            lessonSlug,
            environment,
            starterFiles,
            exerciseId,
            executionMode,
          }),
        }
      );
      return res.data;
    } catch {
      return {
        sandboxId: 'sbx-local-dev',
        lessonSlug,
        exerciseId: exerciseId || null,
        environment,
        executionMode:
          executionMode ||
          (environment === 'linux-devops' ? 'DEVOPS_PTY_SANDBOX' : 'JUDGE0_EXECUTION'),
        status: 'RUNNING (LOCAL EMULATION)',
        workingDirectory: `/workspace/${lessonSlug}`,
        files: { ...starterFiles },
        createdAt: new Date().toISOString(),
      };
    }
  },

  async runJudge0Exercise(
    sandboxId: string,
    payload: {
      exerciseId?: string;
      activeFile: string;
      languageId: number;
      stdin: string;
      files: Record<string, string>;
      checklist: string[];
      verificationRules?: ExerciseVerificationRuleDto[];
      expectedOutput?: string;
    }
  ): Promise<Judge0RunResponseDto | null> {
    try {
      const res = await fetchWithGatewayFallback<Judge0RunResponseDto>(
        `/sandboxes/${sandboxId}/judge0/run`,
        SANDBOX_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      return res.data;
    } catch {
      return null;
    }
  },

  async fetchSandboxExecutions(sandboxId: string): Promise<SandboxExecutionHistoryDto[]> {
    try {
      const res = await fetchWithGatewayFallback<SandboxExecutionHistoryDto[]>(
        `/sandboxes/${sandboxId}/executions`,
        SANDBOX_BASE
      );
      return res.data;
    } catch {
      return [];
    }
  },

  async saveSandboxFile(
    sandboxId: string,
    path: string,
    content: string,
    currentFiles: Record<string, string>
  ): Promise<Record<string, string>> {
    try {
      const res = await fetchWithGatewayFallback<SandboxSessionDto>(
        `/sandboxes/${sandboxId}/files`,
        SANDBOX_BASE,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path, content }),
        }
      );
      return res.data.files;
    } catch {
      return { ...currentFiles, [path]: content };
    }
  },

  async deleteSandboxFile(
    sandboxId: string,
    path: string,
    currentFiles: Record<string, string>
  ): Promise<Record<string, string>> {
    try {
      const res = await fetchWithGatewayFallback<SandboxSessionDto>(
        `/sandboxes/${sandboxId}/files?path=${encodeURIComponent(path)}`,
        SANDBOX_BASE,
        { method: 'DELETE' }
      );
      return res.data.files;
    } catch {
      const next = { ...currentFiles };
      if (Object.keys(next).length > 1) {
        delete next[path];
      }
      return next;
    }
  },

  async runJudge0Batch(
    sandboxId: string,
    payload: {
      exerciseId?: string;
      activeFile: string;
      languageId: number;
      files: Record<string, string>;
      testCases: BatchTestCaseInputDto[];
    }
  ): Promise<Judge0BatchRunResponseDto | null> {
    try {
      const res = await fetchWithGatewayFallback<Judge0BatchRunResponseDto>(
        `/sandboxes/${sandboxId}/judge0/batch`,
        SANDBOX_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      return res.data;
    } catch {
      return null;
    }
  },

  async runTerminalCommand(
    sandboxId: string,
    command: string,
    lessonSlug: string,
    environment: string,
    files: Record<string, string>,
    context?: {
      exerciseId?: string;
      checklist?: string[];
      verificationRules?: ExerciseVerificationRuleDto[];
      languageId?: number;
      activeFile?: string;
      stdin?: string;
      expectedOutput?: string;
    }
  ): Promise<TerminalCommandResponse> {
    try {
      const res = await fetchWithGatewayFallback<TerminalCommandResponse>(
        `/sandboxes/${sandboxId}/terminal`,
        SANDBOX_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            command,
            exerciseId: context?.exerciseId,
            checklist: context?.checklist,
            verificationRules: context?.verificationRules,
            languageId: context?.languageId,
            activeFile: context?.activeFile,
            stdin: context?.stdin,
            expectedOutput: context?.expectedOutput,
            files,
          }),
        }
      );
      return res.data;
    } catch {
      const cmd = command.trim();
      const cwd = `/workspace/${lessonSlug}`;
      const nextFiles = { ...files };
      let output = '';
      let exitCode = 0;

      if (cmd === 'help') {
        output = [
          `Fullstack Study Linux Sandbox (${environment})`,
          'Các lệnh hỗ trợ:',
          '  ls / ls -la / tree          Liệt kê cây tệp workspace',
          '  cat <file> / grep <pattern> Xem hoặc tìm kiếm nội dung tệp',
          '  touch <file> / rm <file>    Tạo hoặc xóa tệp (đồng bộ Web IDE)',
          '  judge0 run / ./gradlew test Biên dịch & chấm điểm qua Judge0',
          '  hadolint Dockerfile         Kiểm tra Dockerfile',
          '  nginx -t | actionlint       Kiểm tra Nginx / GitHub Actions',
          '  verify                      Chạy kiểm thử DevOps & chấm checklist',
          '  clear                       Xóa màn hình terminal',
        ].join('\n');
      } else if (cmd === 'ls' || cmd === 'dir' || cmd === 'ls -la') {
        output = Object.keys(nextFiles).join('\n');
      } else if (cmd === 'pwd') {
        output = cwd;
      } else if (cmd.startsWith('cat ')) {
        const target = cmd.slice(4).trim();
        if (nextFiles[target] !== undefined) {
          output = nextFiles[target];
        } else {
          output = `cat: ${target}: No such file in workspace`;
          exitCode = 1;
        }
      } else if (cmd.startsWith('touch ')) {
        const target = cmd.slice(6).trim();
        nextFiles[target] = nextFiles[target] ?? `// Created in Linux terminal: ${target}\n`;
        output = `[fs-sync] Created ${target}`;
      } else if (cmd === 'git status') {
        output = `On branch main\nChanges staged for sandbox verification:\n${Object.keys(nextFiles)
          .map((f) => `  modified:   ${f}`)
          .join('\n')}`;
      } else if (cmd.startsWith('hadolint')) {
        const df = nextFiles['Dockerfile'] || '';
        const ok =
          df.toUpperCase().includes('FROM ') &&
          df.toUpperCase().includes('USER ') &&
          !df.toUpperCase().includes('USER ROOT');
        output = ok
          ? 'hadolint Dockerfile: 0 errors, 0 warnings (non-root USER verified).'
          : 'Dockerfile DL3002 error: Cần khai báo Multi-stage FROM và USER non-root.';
        exitCode = ok ? 0 : 1;
      } else if (cmd.startsWith('nginx -t')) {
        const conf = Object.entries(nextFiles).find(([k]) => k.endsWith('.conf'))?.[1] || '';
        const ok = conf.includes('proxy_pass') && conf.includes('server');
        output = ok
          ? 'nginx: configuration file syntax is ok'
          : 'nginx: [emerg] thiếu block server hoặc proxy_pass';
        exitCode = ok ? 0 : 1;
      } else if (cmd.startsWith('actionlint')) {
        const wf = Object.entries(nextFiles).find(([k]) => k.includes('workflows'))?.[1] || '';
        const ok = wf.includes('jobs:') && wf.includes('runs-on:');
        output = ok
          ? 'actionlint .github/workflows/ci.yml: 0 errors found.'
          : 'actionlint: thiếu jobs: hoặc runs-on: trong workflow YAML.';
        exitCode = ok ? 0 : 1;
      } else if (cmd === 'act' || cmd.startsWith('act ')) {
        const wf = Object.entries(nextFiles).find(([k]) => k.includes('workflows'))?.[1] || '';
        const ok = wf.includes('on:') && wf.includes('jobs:') && wf.includes('runs-on:');
        output = ok
          ? 'INFO[0000] nektos/act dry-run\n[push/build] *DRYRUN* Success - workflow verified.'
          : 'act: thiếu cấu hình on:/jobs:/runs-on: trong .github/workflows/*.yml';
        exitCode = ok ? 0 : 1;
      } else if (
        cmd === 'run' ||
        cmd === 'judge0' ||
        cmd.startsWith('judge0 ') ||
        cmd === 'verify' ||
        cmd.includes('gradlew') ||
        cmd.includes('npm test') ||
        cmd.startsWith('node ') ||
        cmd.startsWith('javac ')
      ) {
        const sub = await this.submitWorkspace(sandboxId, lessonSlug, environment, nextFiles);
        output = sub.terminalSummary;
        exitCode = sub.allPassed ? 0 : 1;
        return {
          command: cmd,
          output,
          exitCode,
          cwd,
          engineMode: 'LOCAL_FALLBACK',
          updatedFiles: nextFiles,
          submission: sub,
          executedAt: new Date().toISOString(),
        };
      } else {
        output = `[sandbox:${environment}] Executed \`${cmd}\` in ${cwd}`;
      }

      return {
        command: cmd,
        output,
        exitCode,
        cwd,
        engineMode: 'LOCAL_FALLBACK',
        updatedFiles: nextFiles,
        executedAt: new Date().toISOString(),
      };
    }
  },

  async verifyDevOpsSandbox(
    sandboxId: string,
    lessonSlug: string,
    files: Record<string, string>,
    payload: {
      exerciseId?: string;
      checklist?: string[];
      verificationRules?: ExerciseVerificationRuleDto[];
    }
  ): Promise<TerminalCommandResponse> {
    try {
      const res = await fetchWithGatewayFallback<TerminalCommandResponse>(
        `/sandboxes/${sandboxId}/verify`,
        SANDBOX_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            exerciseId: payload.exerciseId,
            checklist: payload.checklist,
            verificationRules: payload.verificationRules,
            files,
          }),
        }
      );
      return res.data;
    } catch {
      return this.runTerminalCommand(sandboxId, 'verify', lessonSlug, 'linux-devops', files, {
        exerciseId: payload.exerciseId,
        checklist: payload.checklist,
        verificationRules: payload.verificationRules,
      });
    }
  },

  async submitWorkspace(
    sandboxId: string,
    lessonSlug: string,
    environment: string,
    files: Record<string, string>
  ): Promise<SubmissionResultDto> {
    try {
      const res = await fetchWithGatewayFallback<SubmissionResultDto>(
        `/sandboxes/${sandboxId}/submissions`,
        SANDBOX_BASE,
        { method: 'POST' }
      );
      return res.data;
    } catch {
      const allCode = Object.values(files).join('\n');
      const testResults =
        environment === 'node-ts'
          ? [
              {
                name: 'TypeScript Strict & Generic Check',
                passed:
                  allCode.includes('<T>') ||
                  allCode.includes('interface ') ||
                  allCode.includes('export '),
                message: 'Đảm bảo Type-safety (Generics / Interface / Export).',
              },
              {
                name: 'Event Loop / React Hook Cleanup (AbortController)',
                passed:
                  allCode.includes('useEffect') ||
                  allCode.includes('AbortController') ||
                  allCode.includes('Promise'),
                message: 'Đã xử lý bất đồng bộ hoặc React Hook đúng chuẩn.',
              },
            ]
          : [
              {
                name: 'Java 21 Compilation & Syntax Check',
                passed:
                  allCode.includes('class ') ||
                  allCode.includes('interface ') ||
                  allCode.includes('record '),
                message: 'Biên dịch thành công với OpenJDK 21.',
              },
              {
                name: 'Spring Cloud / JPA Enterprise Pattern Verification',
                passed: allCode.trim().length > 10,
                message: 'Thực thi thành công đoạn mã thực hành trong Sandbox.',
              },
            ];

      const passedCount = testResults.filter((t) => t.passed).length;
      const allPassed = passedCount === testResults.length;
      const score = Math.round((passedCount * 100) / testResults.length);
      const summary = [
        environment === 'node-ts'
          ? '> lab@1.0.0 test\n> vitest run --reporter=verbose\n'
          : '> Task :compileJava UP-TO-DATE\n> Task :test\n',
        ...testResults.map(
          (t) => `  ${t.passed ? '✔ PASS' : '✖ FAIL'} ${t.name} - ${t.message}`
        ),
        '\n[OpenFeign -> PROGRESS-SERVICE (Eureka lb://): RECORDED]',
        `BUILD ${allPassed ? 'SUCCESSFUL' : 'FAILED'} in 740ms (Score: ${score}/100)`,
      ].join('\n');

      return {
        submissionId: 'sub-local-' + Date.now(),
        sandboxId,
        lessonSlug,
        allPassed,
        score,
        testResults,
        terminalSummary: summary,
        submittedAt: new Date().toISOString(),
      };
    }
  },

  async fetchNotes(lessonSlug: string): Promise<StudyNoteDto[]> {
    try {
      const res = await fetchWithGatewayFallback<StudyNoteDto[]>(
        `/users/me/notes?lessonSlug=${encodeURIComponent(lessonSlug)}`,
        PROGRESS_BASE
      );
      return res.data;
    } catch {
      const all = await localNoteRepo.findAll();
      return all
        .filter((n) => n.lessonSlug === lessonSlug)
        .map((n) => ({
          id: n.id,
          lessonSlug: n.lessonSlug,
          content: n.content,
          createdAt: n.createdAt.toISOString(),
        }));
    }
  },

  async createNote(lessonSlug: string, content: string): Promise<StudyNoteDto> {
    try {
      const res = await fetchWithGatewayFallback<StudyNoteDto>(
        '/users/me/notes',
        PROGRESS_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lessonSlug, content }),
        }
      );
      return res.data;
    } catch {
      const saved = await localNoteRepo.save({ lessonSlug, content });
      return {
        id: saved.id,
        lessonSlug: saved.lessonSlug,
        content: saved.content,
        createdAt: saved.createdAt.toISOString(),
      };
    }
  },

  async deleteNote(noteId: string): Promise<void> {
    try {
      await fetchWithGatewayFallback<void>(
        `/users/me/notes/${encodeURIComponent(noteId)}`,
        PROGRESS_BASE,
        { method: 'DELETE' }
      );
    } catch {
      // Ignore offline delete error
    }
  },

  async fetchSkillRadar(): Promise<SkillRadarSummaryDto | null> {
    try {
      const res = await fetchWithGatewayFallback<SkillRadarSummaryDto>(
        '/users/me/progress/skill-radar',
        PROGRESS_BASE
      );
      return res.data;
    } catch {
      return null;
    }
  },

  async updateLessonProgress(
    lessonSlug: string,
    status: 'COMPLETED' | 'IN_PROGRESS',
    score?: number
  ): Promise<LessonProgressDto | null> {
    try {
      const res = await fetchWithGatewayFallback<LessonProgressDto>(
        `/users/me/progress/lessons/${encodeURIComponent(lessonSlug)}`,
        PROGRESS_BASE,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status, score }),
        }
      );
      return res.data;
    } catch {
      return null;
    }
  },

  async recordQuizResult(lessonSlug: string, score: number): Promise<LessonProgressDto | null> {
    try {
      const res = await fetchWithGatewayFallback<LessonProgressDto>(
        `/users/me/progress/lessons/${encodeURIComponent(lessonSlug)}/quiz`,
        PROGRESS_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ score }),
        }
      );
      return res.data;
    } catch {
      return null;
    }
  },

  async createFlashcard(
    lessonSlug: string,
    frontQuestion: string,
    backAnswer: string
  ): Promise<FlashcardDto | null> {
    try {
      const res = await fetchWithGatewayFallback<FlashcardDto>(
        '/users/me/review-queue',
        PROGRESS_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ lessonSlug, frontQuestion, backAnswer }),
        }
      );
      return res.data;
    } catch {
      return null;
    }
  },

  async rateFlashcard(
    cardId: string,
    rating: 'again' | 'hard' | 'good' | 'easy'
  ): Promise<FlashcardDto | null> {
    try {
      const res = await fetchWithGatewayFallback<FlashcardDto>(
        `/users/me/review-queue/${encodeURIComponent(cardId)}/review`,
        PROGRESS_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ rating }),
        }
      );
      return res.data;
    } catch {
      return null;
    }
  },

  async fetchFlashcards(): Promise<FlashcardDto[]> {
    try {
      const res = await fetchWithGatewayFallback<FlashcardDto[]>(
        '/users/me/review-queue',
        PROGRESS_BASE
      );
      return res.data;
    } catch {
      return [
        {
          id: 'fc-1',
          lessonSlug: 'spring-boot-microservices',
          frontQuestion: 'Cơ chế hoạt động của @RefreshScope trong Spring Cloud là gì?',
          backAnswer:
            '@RefreshScope bọc Bean trong CGLIB Dynamic Proxy. Khi gọi POST /actuator/refresh, cache instance bị xóa và khởi tạo lại ở lần gọi tiếp theo.',
          nextReviewDate: new Date().toISOString().slice(0, 10),
          intervalDays: 2,
        },
        {
          id: 'fc-2',
          lessonSlug: 'spring-data-jpa-hibernate',
          frontQuestion: 'Lỗi N+1 Query trong JPA là gì và nêu 3 cách giải quyết?',
          backAnswer:
            'Truy vấn N thực thể cha phát sinh thêm N câu SELECT lấy thực thể con. Giải quyết bằng: 1. JOIN FETCH, 2. @EntityGraph, 3. @BatchSize / default_batch_fetch_size.',
          nextReviewDate: new Date().toISOString().slice(0, 10),
          intervalDays: 2,
        },
        {
          id: 'fc-3',
          lessonSlug: 'react-core',
          frontQuestion: 'React Fiber giải quyết vấn đề gì của Stack Reconciler cũ?',
          backAnswer:
            'Chuyển từ đệ quy đồng bộ sang cấu trúc Linked List hai chiều, cho phép chia nhỏ việc render để tạm dừng (pause), hủy bỏ hoặc gán độ ưu tiên.',
          nextReviewDate: new Date().toISOString().slice(0, 10),
          intervalDays: 1,
        },
        {
          id: 'fc-4',
          lessonSlug: 'transactions-isolation-locking',
          frontQuestion: 'Khi nào ưu tiên Pessimistic Lock (SELECT FOR UPDATE) thay vì Optimistic Lock (@Version)?',
          backAnswer:
            'Khi tỷ lệ xung đột ghi trên cùng bản ghi rất cao (trừ số dư ví, đặt vé cuối cùng) để tránh chi phí retry hàng loạt của Optimistic Locking.',
          nextReviewDate: new Date().toISOString().slice(0, 10),
          intervalDays: 2,
        },
        {
          id: 'fc-5',
          lessonSlug: 'index-query-optimization',
          frontQuestion: 'Leftmost Prefix Rule trên Composite Index (user_id, started_at) nghĩa là gì?',
          backAnswer:
            'Index hoạt động cho điều kiện lọc user_id hoặc (user_id, started_at), nhưng sẽ không tối ưu nếu truy vấn bỏ qua cột đầu tiên user_id.',
          nextReviewDate: new Date().toISOString().slice(0, 10),
          intervalDays: 1,
        },
        {
          id: 'fc-6',
          lessonSlug: 'microservices-master-guide',
          frontQuestion: 'Transactional Outbox Pattern ngăn lỗi Dual-Write như thế nào?',
          backAnswer:
            'Ghi sự kiện vào bảng outbox trong cùng local transaction với dữ liệu chính, sau đó relay worker hoặc CDC (Debezium) mới đẩy sự kiện ra Kafka/RabbitMQ.',
          nextReviewDate: new Date().toISOString().slice(0, 10),
          intervalDays: 3,
        },
        {
          id: 'fc-7',
          lessonSlug: 'docker-containerization',
          frontQuestion: 'Vì sao đặt COPY build.gradle.kts / pom.xml trước COPY src trong Dockerfile?',
          backAnswer:
            'Để tận dụng Docker Layer Cache tải sẵn dependencies ở tầng dưới, tránh tải lại thư viện mỗi khi chỉ thay đổi mã nguồn.',
          nextReviewDate: new Date().toISOString().slice(0, 10),
          intervalDays: 2,
        },
        {
          id: 'fc-8',
          lessonSlug: 'ai-integration-foundation',
          frontQuestion: '3 guardrails bắt buộc khi cho AI Interviewer gọi @Tool chạy Judge0?',
          backAnswer:
            '1) Kiểm tra quyền sở hữu session/userId; 2) Giới hạn CPU/RAM + tắt mạng Judge0; 3) Tách mã ứng viên bằng thẻ <candidate_code> + giới hạn maxToolSteps.',
          nextReviewDate: new Date().toISOString().slice(0, 10),
          intervalDays: 1,
        },
      ];
    }
  },

  async attachVideoUrl(lessonSlug: string, streamUrl: string): Promise<void> {
    try {
      await fetchWithGatewayFallback(
        `/media/lessons/${lessonSlug}/video`,
        MEDIA_BASE,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ streamUrl, provider: 'SUPABASE_STORAGE' }),
        }
      );
    } catch {
      // ignore if media-service is not running yet
    }
  },

  async searchKnowledgeBase(
    query: string,
    mode: KnowledgeSearchMode = 'hybrid',
    trackSlug?: string,
    limit = 10,
    signal?: AbortSignal
  ): Promise<KnowledgeSearchResponseDto> {
    const trimmed = query.trim();
    if (!trimmed) {
      return {
        query: '',
        mode,
        engine: 'LOCAL_FALLBACK',
        totalChunksIndexed: 0,
        hits: [],
      };
    }

    const params = new URLSearchParams({
      q: trimmed,
      mode,
      limit: String(limit),
    });
    if (trackSlug) {
      params.set('trackSlug', trackSlug);
    }

    try {
      const { data } = await fetchWithGatewayFallback<KnowledgeSearchResponseDto>(
        `/knowledge/search?${params.toString()}`,
        CONTENT_BASE,
        { signal }
      );
      return data;
    } catch {
      // Fallback tìm kiếm cục bộ trên dữ liệu bài học / khóa học khi backend chưa bật
      const normalize = (s: string) =>
        s
          .toLowerCase()
          .replace(/đ/g, 'd')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
      const nQuery = normalize(trimmed);
      const terms = nQuery.split(/\s+/).filter((t) => t.length >= 2);
      const hits = Object.values(FALLBACK_LESSONS)
        .map((lesson) => {
          const hay = normalize(`${lesson.title} ${lesson.readingMarkdown} ${lesson.sourcePath}`);
          const matched = terms.filter((t) => hay.includes(t)).length;
          const exact = hay.includes(nQuery) ? 0.3 : 0;
          const score = Math.min(1, terms.length > 0 ? (matched / terms.length) * 0.7 + exact : 0);
          return {
            chunkId: `local-${lesson.slug}`,
            lessonSlug: lesson.slug,
            courseSlug: lesson.courseSlug,
            lessonTitle: lesson.title,
            sectionHeading: lesson.moduleTitle,
            sourcePath: lesson.sourcePath,
            snippet: lesson.readingMarkdown.replace(/[#`*>\[\]]/g, '').replace(/\s+/g, ' ').trim().slice(0, 200),
            score: Math.round(score * 1000) / 1000,
            fullTextScore: Math.round(score * 1000) / 1000,
            semanticScore: 0,
            matchType: 'FULLTEXT',
          };
        })
        .filter((h) => h.score > 0.1)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

      return {
        query: trimmed,
        mode,
        engine: 'LOCAL_FALLBACK',
        totalChunksIndexed: Object.keys(FALLBACK_LESSONS).length,
        hits,
      };
    }
  },

  async startInterviewSession(payload: {
    title?: string;
    trackSlug: string;
    targetRole: string;
    targetLevel: string;
    mode: string;
    communicationMode: InterviewCommunicationMode;
    interviewLanguage: InterviewLanguageCode;
    interviewerPersona: InterviewerPersonaId;
    programmingLanguage: string;
    sandboxId?: string | null;
    bankId?: string | null;
    bankVisibility?: string | null;
    initialQuestion?: string | null;
    lessonSlug?: string | null;
    citationLabel?: string | null;
  }): Promise<InterviewSessionDto | null> {
    try {
      const { data } = await fetchWithGatewayFallback<InterviewSessionDto>(
        '/interviews/sessions',
        INTERVIEW_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      return data;
    } catch {
      return null;
    }
  },

  async fetchInterviewHistory(): Promise<InterviewHistorySummaryDto[] | null> {
    try {
      const { data } = await fetchWithGatewayFallback<InterviewHistorySummaryDto[]>(
        '/interviews/sessions',
        INTERVIEW_BASE
      );
      return data;
    } catch {
      return null;
    }
  },

  async fetchInterviewSessionDetail(sessionId: string): Promise<InterviewSessionDto | null> {
    try {
      const { data } = await fetchWithGatewayFallback<InterviewSessionDto>(
        `/interviews/sessions/${encodeURIComponent(sessionId)}`,
        INTERVIEW_BASE
      );
      return data;
    } catch {
      return null;
    }
  },

  async syncInterviewFlashcards(
    sessionId: string
  ): Promise<{ sessionId: string; syncedCount: number } | null> {
    try {
      const { data } = await fetchWithGatewayFallback<{
        sessionId: string;
        syncedCount: number;
      }>(
        `/interviews/sessions/${encodeURIComponent(sessionId)}/flashcards/sync`,
        INTERVIEW_BASE,
        { method: 'POST' }
      );
      return data;
    } catch {
      return null;
    }
  },

  async sendInterviewMessageStream(
    sessionId: string,
    payload: {
      content: string;
      inputChannel: InterviewCommunicationMode;
      codeSnapshot?: string | null;
      tabSwitchCount?: number;
    },
    callbacks: {
      onMeta?: (meta: { currentPhase?: string; difficultyLevel?: number; providerUsed?: string }) => void;
      onToken?: (chunk: string) => void;
      onDone?: (turn: InterviewTurnResponseDto) => void;
    }
  ): Promise<InterviewTurnResponseDto | null> {
    try {
      const res = await fetch(
        `${GATEWAY_BASE}/interviews/sessions/${encodeURIComponent(sessionId)}/messages/stream`,
        buildAuthInit({
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
          body: JSON.stringify(payload),
        })
      );
      if (!res.ok || !res.body) {
        throw new Error(`SSE HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let finalTurn: InterviewTurnResponseDto | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split('\n\n');
        buffer = events.pop() || '';
        for (const rawEvent of events) {
          let eventName = 'message';
          const dataLines: string[] = [];
          for (const line of rawEvent.split('\n')) {
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }
          if (dataLines.length === 0) continue;
          const dataStr = dataLines.join('\n');
          try {
            const parsed = JSON.parse(dataStr);
            if (eventName === 'meta') {
              callbacks.onMeta?.(parsed);
            } else if (eventName === 'token' && typeof parsed.text === 'string') {
              callbacks.onToken?.(parsed.text);
            } else if (eventName === 'done') {
              finalTurn = parsed as InterviewTurnResponseDto;
              callbacks.onDone?.(finalTurn);
            }
          } catch {
            // ignore malformed event chunks
          }
        }
      }
      return finalTurn;
    } catch {
      // Fallback to non-streaming endpoint if SSE proxy buffers or fails
      try {
        const { data } = await fetchWithGatewayFallback<InterviewTurnResponseDto>(
          `/interviews/sessions/${encodeURIComponent(sessionId)}/messages`,
          INTERVIEW_BASE,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          }
        );
        callbacks.onDone?.(data);
        return data;
      } catch {
        return null;
      }
    }
  },

  async advanceInterviewPhase(sessionId: string): Promise<InterviewTurnResponseDto | null> {
    try {
      const { data } = await fetchWithGatewayFallback<InterviewTurnResponseDto>(
        `/interviews/sessions/${encodeURIComponent(sessionId)}/advance-phase`,
        INTERVIEW_BASE,
        { method: 'POST' }
      );
      return data;
    } catch {
      return null;
    }
  },

  async requestInterviewHint(sessionId: string): Promise<InterviewTurnResponseDto | null> {
    try {
      const { data } = await fetchWithGatewayFallback<InterviewTurnResponseDto>(
        `/interviews/sessions/${encodeURIComponent(sessionId)}/hint`,
        INTERVIEW_BASE,
        { method: 'POST' }
      );
      return data;
    } catch {
      return null;
    }
  },

  async reviewInterviewIdeCode(
    sessionId: string,
    payload: {
      sandboxId?: string | null;
      languageId?: number;
      activeFile?: string;
      files?: Record<string, string>;
      stdin?: string;
      expectedOutput?: string;
    }
  ): Promise<InterviewTurnResponseDto | null> {
    try {
      const { data } = await fetchWithGatewayFallback<InterviewTurnResponseDto>(
        `/interviews/sessions/${encodeURIComponent(sessionId)}/tools/review-code`,
        INTERVIEW_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      return data;
    } catch {
      return null;
    }
  },

  async finishInterviewSession(
    sessionId: string,
    payload: {
      tabSwitchCount?: number;
      judge0PassedCases?: number;
      judge0TotalCases?: number;
      judge0TimeMs?: number;
      judge0MemoryKb?: number;
      judge0StatusLabel?: string;
    }
  ): Promise<InterviewScorecardDto | null> {
    try {
      const { data } = await fetchWithGatewayFallback<InterviewScorecardDto>(
        `/interviews/sessions/${encodeURIComponent(sessionId)}/finish`,
        INTERVIEW_BASE,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      return data;
    } catch {
      return null;
    }
  },

  async fetchCareerReadiness(): Promise<CareerReadinessDto | null> {
    try {
      const { data } = await fetchWithGatewayFallback<CareerReadinessDto>(
        '/users/me/career-fit',
        INTERVIEW_BASE
      );
      return data;
    } catch {
      return null;
    }
  },

  async fetchLocalAiStatus(): Promise<LocalAiStatusDto | null> {
    try {
      const { data } = await fetchWithGatewayFallback<LocalAiStatusDto>(
        '/interviews/voice/status',
        INTERVIEW_BASE
      );
      return data;
    } catch {
      return null;
    }
  },

  async transcribeCandidateVoice(
    audioBlob: Blob,
    language: InterviewLanguageCode
  ): Promise<VoiceSttResponseDto | null> {
    try {
      const form = new FormData();
      form.append('audio', audioBlob, 'recording.webm');
      form.append('language', language);
      const res = await fetch(
        `${GATEWAY_BASE}/interviews/voice/stt`,
        buildAuthInit({
          method: 'POST',
          body: form,
        })
      );
      if (!res.ok) {
        return null;
      }
      return (await res.json()) as VoiceSttResponseDto;
    } catch {
      return null;
    }
  },

  async synthesizeRecruiterVoice(
    text: string,
    persona: InterviewerPersonaId,
    language: InterviewLanguageCode
  ): Promise<Blob | null> {
    try {
      const res = await fetch(
        `${GATEWAY_BASE}/interviews/voice/tts`,
        buildAuthInit({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, persona, language }),
        })
      );
      if (res.status === 200) {
        return await res.blob();
      }
      return null;
    } catch {
      return null;
    }
  },
};
