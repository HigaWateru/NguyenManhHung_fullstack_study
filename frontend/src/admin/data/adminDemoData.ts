import type {
  AdminAuditLogRecord,
  AdminCompanyRecord,
  AdminCourseRecord,
  AdminHiringProfileRecord,
  AdminLessonRecord,
  AdminUserRecord,
} from '../types/admin';

export const INITIAL_ADMIN_USERS: AdminUserRecord[] = [
  {
    id: '11111111-1111-1111-1111-111111111104',
    email: 'admin@fullstack.local',
    fullName: 'Lê Quốc Quản',
    headline: 'Platform Administrator',
    role: 'ROLE_ADMIN',
    status: 'ACTIVE',
    failedLoginAttempts: 0,
    providers: ['LOCAL'],
    onboardingSummary: 'Quản trị hệ thống & Nội dung KB',
    activeSessions: 2,
    lastLoginAt: '2026-12-12 09:42',
    createdAt: '2026-10-01',
  },
  {
    id: '11111111-1111-1111-1111-111111111105',
    email: 'ops.admin@fullstack.local',
    fullName: 'Đặng Hoàng Nam',
    headline: 'Curriculum & Content Operations',
    role: 'ROLE_ADMIN',
    status: 'ACTIVE',
    failedLoginAttempts: 0,
    providers: ['LOCAL', 'GOOGLE'],
    onboardingSummary: 'Quản trị CMS Khóa ôn',
    activeSessions: 1,
    lastLoginAt: '2026-12-11 21:15',
    createdAt: '2026-10-14',
  },
  {
    id: '11111111-1111-1111-1111-111111111101',
    email: 'learner@fullstack.local',
    fullName: 'Nguyễn Minh Anh',
    headline: 'Fullstack Developer (Java 21 & React)',
    role: 'ROLE_LEARNER',
    status: 'ACTIVE',
    failedLoginAttempts: 0,
    providers: ['LOCAL', 'GITHUB'],
    onboardingSummary: 'Fullstack · Java, TypeScript · Junior',
    activeSessions: 1,
    lastLoginAt: '2026-12-12 08:30',
    createdAt: '2026-11-02',
  },
  {
    id: '11111111-1111-1111-1111-111111111102',
    email: 'fresh.learner@fullstack.local',
    fullName: 'Phạm Gia Huy',
    headline: 'Fresher Backend Java Developer',
    role: 'ROLE_LEARNER',
    status: 'ACTIVE',
    failedLoginAttempts: 0,
    providers: ['LOCAL'],
    onboardingSummary: 'Backend · Java, SQL · Fresher',
    activeSessions: 1,
    lastLoginAt: '2026-12-11 19:05',
    createdAt: '2026-11-18',
  },
  {
    id: '11111111-1111-1111-1111-111111111103',
    email: 'hr@vietfin.vn',
    fullName: 'Trần Thu Hà',
    headline: 'Technical Recruiter tại VietFin Tech',
    companyName: 'VietFin Tech',
    role: 'ROLE_RECRUITER',
    status: 'ACTIVE',
    failedLoginAttempts: 0,
    providers: ['LOCAL', 'GOOGLE'],
    onboardingSummary: 'Tuyển dụng Backend & Fullstack',
    activeSessions: 2,
    lastLoginAt: '2026-12-12 07:50',
    createdAt: '2026-11-05',
  },
  {
    id: '11111111-1111-1111-1111-111111111106',
    email: 'locked.user@fullstack.local',
    fullName: 'Vũ Minh Khôi',
    headline: 'Frontend Engineer (React / TS)',
    role: 'ROLE_LEARNER',
    status: 'LOCKED',
    failedLoginAttempts: 5,
    providers: ['LOCAL'],
    onboardingSummary: 'Frontend · TypeScript · Middle',
    activeSessions: 0,
    lastLoginAt: '2026-12-10 23:18',
    createdAt: '2026-11-24',
  },
];

export const INITIAL_ADMIN_COMPANIES: AdminCompanyRecord[] = [
  {
    id: 'comp-vietfin',
    name: 'VietFin Tech',
    domain: 'vietfin.vn',
    ownerEmail: 'hr@vietfin.vn',
    ownerName: 'Trần Thu Hà',
    verificationStatus: 'VERIFIED',
    publicCourseCount: 1,
    questionBankCount: 2,
    submittedAt: '2026-11-05',
    reviewedReason: 'Đã đối chiếu tên miền doanh nghiệp và giấy phép kinh doanh.',
  },
  {
    id: 'comp-cloudscale',
    name: 'CloudScale Labs',
    domain: 'cloudscale.io',
    ownerEmail: 'talent@cloudscale.io',
    ownerName: 'Nguyễn Bảo Long',
    verificationStatus: 'VERIFIED',
    publicCourseCount: 1,
    questionBankCount: 1,
    submittedAt: '2026-11-12',
    reviewedReason: 'Đã xác thực email tên miền và thông tin đội kỹ thuật.',
  },
  {
    id: 'comp-apexpay',
    name: 'ApexPay Securities',
    domain: 'apexpay.vn',
    ownerEmail: 'hr@apexpay.vn',
    ownerName: 'Lê Thanh Tâm',
    verificationStatus: 'VERIFIED',
    publicCourseCount: 0,
    questionBankCount: 1,
    submittedAt: '2026-11-20',
    reviewedReason: 'Tài khoản doanh nghiệp hợp lệ.',
  },
  {
    id: 'comp-novacommerce',
    name: 'NovaCommerce Labs',
    domain: 'novacommerce.vn',
    ownerEmail: 'engineering@novacommerce.vn',
    ownerName: 'Hoàng Ngọc Diệp',
    verificationStatus: 'PENDING',
    publicCourseCount: 1,
    questionBankCount: 0,
    submittedAt: '2026-12-12',
  },
];

export const INITIAL_HIRING_PROFILES: AdminHiringProfileRecord[] = [
  {
    id: 'hp-vietfin-backend-junior',
    companyId: 'comp-vietfin',
    companyName: 'VietFin Tech',
    positionTitle: 'Backend Java Core Payment',
    targetLevel: 'Junior',
    minPassScore: 70,
    weights: {
      fundamentals: 25,
      systemDesign: 20,
      coding: 30,
      problemSolving: 15,
      communication: 10,
    },
    mustHaveSkills: ['Java 21', 'Spring Boot 3', 'PostgreSQL Transaction', 'RESTful API'],
    niceToHaveSkills: ['Resilience4j', 'Kafka', 'Redis Lock'],
    approvalStatus: 'PENDING_REVIEW',
    submittedByEmail: 'hr@vietfin.vn',
    submittedAt: '2026-12-14 09:20',
  },
  {
    id: 'hp-cloudscale-fullstack-middle',
    companyId: 'comp-cloudscale',
    companyName: 'CloudScale Labs',
    positionTitle: 'Fullstack Cloud Engineer',
    targetLevel: 'Middle',
    minPassScore: 76,
    weights: {
      fundamentals: 15,
      systemDesign: 25,
      coding: 25,
      problemSolving: 20,
      communication: 15,
    },
    mustHaveSkills: ['TypeScript', 'React 18', 'Spring Cloud', 'Docker Multi-stage'],
    niceToHaveSkills: ['OpenFeign', 'GitHub Actions'],
    approvalStatus: 'APPROVED',
    submittedByEmail: 'talent@cloudscale.io',
    submittedAt: '2026-12-10 14:15',
    reviewedReason: 'Trọng số cân bằng và danh sách kỹ năng bắt buộc phù hợp thực tế tuyển dụng.',
  },
  {
    id: 'hp-apexpay-backend-senior',
    companyId: 'comp-apexpay',
    companyName: 'ApexPay Securities',
    positionTitle: 'High-Frequency Trading Backend',
    targetLevel: 'Senior',
    minPassScore: 82,
    weights: {
      fundamentals: 15,
      systemDesign: 35,
      coding: 25,
      problemSolving: 15,
      communication: 10,
    },
    mustHaveSkills: ['Java Concurrency', 'PostgreSQL Locking', 'Latency Optimization'],
    niceToHaveSkills: ['Netty', 'LMAX Disruptor'],
    approvalStatus: 'PENDING_REVIEW',
    submittedByEmail: 'hr@apexpay.vn',
    submittedAt: '2026-12-13 17:40',
  },
];

const MICROSERVICES_KB_MD = `# Spring Boot & Spring Cloud Microservices

> Mục tiêu bài học: Hiểu cách tách kiến trúc monolith sang microservices bằng Service Discovery (Eureka), API Gateway và Circuit Breaker (Resilience4j).

## Level 1: Beginner (Cơ bản về Service Discovery)
Mỗi service đăng ký địa chỉ IP thực lên Eureka Server thay vì cấu hình URL cứng trong mã nguồn.

\`\`\`text
[Frontend :5173] ---> [API Gateway :8080] ---> lb://CONTENT-SERVICE
                             |
                             v
                     [Eureka Server :8761]
\`\`\`

## Level 2: Intermediate (OpenFeign & FallbackFactory)
Khi service đích quá tải hoặc sập, Resilience4j ngắt mạch nhanh để tránh sập dây chuyền (Cascading Failure).

\`\`\`java
@FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressFallbackFactory.class)
public interface ProgressServiceClient {
  @PostMapping("/api/v1/users/me/progress/lessons/{slug}/record")
  Map<String, Object> recordProgress(@PathVariable("slug") String slug);
}
\`\`\`

> Lưu ý triển khai: Không bao giờ đặt logic retry vô hạn cho request ghi dữ liệu chưa có Idempotency Key.

## Level 3: Senior (API Gateway Security & JWKS)
API Gateway xác thực chữ ký RS256 qua JWKS Endpoint rồi mới bơm header nội bộ \`X-User-Id\` và \`X-User-Roles\`.
`;

const REACT_FIBER_KB_MD = `# React Fiber Architecture & Rendering

> Mục tiêu bài học: Nắm vững cơ chế Reconciliation, Concurrent Rendering và cách sử dụng useTransition giữ UI mượt mà.

## Level 1: Beginner (Virtual DOM vs Fiber Tree)
Fiber chia nhỏ quá trình render thành từng đơn vị công việc có thể tạm dừng và ưu tiên lại theo tương tác người dùng.

## Level 2: Intermediate (useTransition & AbortController)
\`\`\`tsx
const [isPending, startTransition] = useTransition();

function selectLesson(slug: string) {
  startTransition(() => {
    setActiveSlug(slug);
  });
}
\`\`\`
`;

const JPA_PERF_KB_MD = `# PostgreSQL Indexing & JPA N+1 Prevention

> Mục tiêu bài học: Nhận diện lỗi N+1 Query trong Hibernate và xử lý bằng LEFT JOIN FETCH hoặc @BatchSize.

## Level 1: Beginner (open-in-view = false)
Luôn tắt \`spring.jpa.open-in-view\` để tránh giữ kết nối DB trong suốt quá trình render JSON.

\`\`\`sql
CREATE INDEX CONCURRENTLY idx_study_courses_visibility_status
ON content.study_courses (visibility, publish_status, order_index);
\`\`\`

## Level 2: Senior (Tránh JOIN FETCH + Pageable)
Không kết hợp \`JOIN FETCH\` trên \`@OneToMany\` với \`Pageable\` vì Hibernate phải phân trang trong bộ nhớ RAM.
`;

const DEVOPS_PTY_KB_MD = `# DevOps Lab: Multi-Stage Dockerfile & GitHub Actions CI

> Mục tiêu bài học: Tối ưu Docker image kích thước nhỏ gọn, chạy non-root user và kiểm tra lint bằng hadolint / actionlint.

## Level 1: Intermediate (Multi-stage Build)
\`\`\`dockerfile
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app
COPY . .
RUN ./gradlew bootJar --no-daemon

FROM eclipse-temurin:21-jre-alpine
USER nobody
COPY --from=build /app/build/libs/app.jar app.jar
ENTRYPOINT ["java", "-jar", "app.jar"]
\`\`\`
`;

export const INITIAL_ADMIN_LESSONS: AdminLessonRecord[] = [
  {
    id: 'lesson-sb-micro',
    slug: 'spring-boot-microservices',
    trackLabel: '2-backend',
    title: 'Spring Boot & Spring Cloud Microservices',
    contentSource: 'KB_SYNC',
    sourceFilePath: 'knowledge-base/2-Backend/Spring-Boot-Microservices.md',
    markdownContent: MICROSERVICES_KB_MD,
    originalKbMarkdown: MICROSERVICES_KB_MD,
    videoStatus: 'COMING_SOON',
    videoUrl: '',
    updatedAt: '2026-12-11 18:20',
    exercises: [
      {
        id: 'ex-feign-cb',
        title: 'Bài tập 1: Khai báo OpenFeign + CircuitBreaker Fallback',
        prompt:
          'Hoàn thiện interface ProgressServiceClient với @FeignClient trỏ về PROGRESS-SERVICE và fallbackFactory.',
        engine: 'JUDGE0_EXECUTION',
        judge0LanguageId: 62,
        starterFiles: {
          'src/main/java/com/study/ProgressServiceClient.java': `package com.study;\n\npublic interface ProgressServiceClient {\n  // TODO: Thêm @FeignClient và @PostMapping\n}\n`,
          'src/main/resources/application.yml': `resilience4j:\n  circuitbreaker:\n    instances:\n      progressService:\n        slidingWindowSize: 10\n`,
        },
        checklist: [
          'Khai báo @FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressFallbackFactory.class)',
          'Định nghĩa @PostMapping("/api/v1/users/me/progress/lessons/{slug}/record")',
        ],
      },
    ],
    quizzes: [
      {
        id: 'qz-micro-1',
        question: 'API Gateway nên xử lý header X-User-Id gửi từ trình duyệt ngoài như thế nào?',
        options: [
          'Giữ nguyên để downstream service tin tưởng',
          'Strip bỏ hoàn toàn ở Gateway, verify JWT RS256 rồi mới tự bơm header',
          'Lưu vào localStorage để client gửi lại',
          'Mã hóa Base64 tại Frontend',
        ],
        correctIndex: 1,
        explanation: 'Tránh giả mạo danh tính (Header Spoofing) nếu client tự chèn X-User-Id.',
      },
      {
        id: 'qz-micro-2',
        question: 'Thuộc tính nào giúp Eureka đăng ký IP thay vì hostname trong mạng container?',
        options: [
          'eureka.client.fetch-registry=false',
          'eureka.instance.prefer-ip-address=true',
          'spring.jpa.open-in-view=false',
          'server.forward-headers-strategy=native',
        ],
        correctIndex: 1,
        explanation: 'prefer-ip-address=true giúp OpenFeign định tuyến ổn định trong Docker/cloud.',
      },
    ],
  },
  {
    id: 'lesson-react-fiber',
    slug: 'react-fiber-architecture',
    trackLabel: '1-frontend',
    title: 'React Fiber Architecture & Concurrent Rendering',
    contentSource: 'ADMIN_MANAGED',
    sourceFilePath: 'knowledge-base/1-Frontend/React-Fiber-Concurrent.md',
    markdownContent:
      REACT_FIBER_KB_MD +
      '\n> Best Practice từ Admin: Kết hợp React.memo cho File Explorer nhiều dòng để tránh re-render toàn cây.\n',
    originalKbMarkdown: REACT_FIBER_KB_MD,
    videoStatus: 'READY',
    videoUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
    updatedAt: '2026-12-12 08:10',
    exercises: [
      {
        id: 'ex-react-transition',
        title: 'Bài tập 1: Tối ưu chuyển bài bằng useTransition',
        prompt: 'Cập nhật handler chuyển tab bài học để không làm giật ô tìm kiếm.',
        engine: 'JUDGE0_EXECUTION',
        judge0LanguageId: 74,
        starterFiles: {
          'src/useLessonSwitch.ts': `import { useTransition } from 'react';\n\nexport function useLessonSwitch() {\n  // TODO: Bọc setActiveSlug trong startTransition\n}\n`,
        },
        checklist: [
          'Khởi tạo useTransition() đúng cú pháp React 18',
          'Gọi startTransition(() => setActiveSlug(nextSlug))',
        ],
      },
    ],
    quizzes: [
      {
        id: 'qz-react-1',
        question: 'Cleanup AbortController trong useEffect giúp phòng tránh lỗi nào?',
        options: [
          'Lỗi CORS khi gọi API Gateway',
          'Race condition khi response cũ ghi đè state bài học mới',
          'Lỗi CSS transition: all',
          'Lỗi thiếu token RS256',
        ],
        correctIndex: 1,
        explanation: 'Hủy request đang chạy khi user đổi bài học nhanh liên tiếp.',
      },
    ],
  },
  {
    id: 'lesson-jpa-nplus1',
    slug: 'postgresql-jpa-performance',
    trackLabel: '3-database',
    title: 'PostgreSQL Indexing & JPA N+1 Optimization',
    contentSource: 'KB_SYNC',
    sourceFilePath: 'knowledge-base/3-Database/PostgreSQL-JPA-Performance.md',
    markdownContent: JPA_PERF_KB_MD,
    originalKbMarkdown: JPA_PERF_KB_MD,
    videoStatus: 'COMING_SOON',
    videoUrl: '',
    updatedAt: '2026-12-10 14:30',
    exercises: [
      {
        id: 'ex-sql-index',
        title: 'Bài tập 1: Truy vấn & Index Composite trên PostgreSQL',
        prompt: 'Viết câu lệnh tạo index composite hỗ trợ lọc khóa học PUBLISHED theo visibility.',
        engine: 'JUDGE0_EXECUTION',
        judge0LanguageId: 82,
        starterFiles: {
          'migration.sql': `-- TODO: Tạo index cho bảng content.study_courses\n`,
        },
        checklist: [
          'Sử dụng CREATE INDEX cho cột (visibility, publish_status, order_index)',
          'Kiểm tra kế hoạch thực thi bằng EXPLAIN ANALYZE',
        ],
      },
    ],
    quizzes: [],
  },
  {
    id: 'lesson-devops-cicd',
    slug: 'devops-docker-cicd-lab',
    trackLabel: '6-devops',
    title: 'Multi-Stage Dockerfile & GitHub Actions CI/CD',
    contentSource: 'KB_SYNC',
    sourceFilePath: 'knowledge-base/6-DevOps/Docker-CICD-Pipeline.md',
    markdownContent: DEVOPS_PTY_KB_MD,
    originalKbMarkdown: DEVOPS_PTY_KB_MD,
    videoStatus: 'COMING_SOON',
    videoUrl: '',
    updatedAt: '2026-12-11 10:05',
    exercises: [
      {
        id: 'ex-devops-dockerfile',
        title: 'Bài tập Lab PTY: Viết Multi-Stage Dockerfile đạt chuẩn Hadolint',
        prompt: 'Tách bước build JDK 21 và runtime JRE 21 non-root user trong container Sysbox.',
        engine: 'DEVOPS_PTY_SANDBOX',
        verificationCommand: 'hadolint Dockerfile && docker build -t app-test .',
        starterFiles: {
          Dockerfile: `FROM eclipse-temurin:21-jdk-alpine AS build\nWORKDIR /app\n# TODO: Hoàn thiện multi-stage Dockerfile\n`,
          '.github/workflows/ci.yml': `name: Backend CI\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n`,
        },
        checklist: [
          'Dùng multi-stage build tách JDK và JRE Alpine',
          'Khai báo USER non-root ở stage runtime',
          'Chạy hadolint Dockerfile đạt 0 lỗi',
        ],
      },
    ],
    quizzes: [],
  },
];

export const INITIAL_ADMIN_COURSES: AdminCourseRecord[] = [
  {
    id: 'course-role-backend-junior',
    slug: 'backend-java-spring-junior',
    title: 'Backend Engineering: Java 21, Spring Cloud & PostgreSQL',
    summary:
      'Lộ trình ôn tập Microservices thực chiến gồm Eureka, OpenFeign, Resilience4j, tối ưu JPA N+1 và bảo mật Gateway RS256.',
    category: 'ROLE',
    visibility: 'CORE',
    targetRole: 'Backend',
    primaryLanguage: 'Java',
    level: 'Junior',
    estimatedHours: 18,
    publishStatus: 'PUBLISHED',
    outcomes: [
      'Thiết kế được API Gateway strip header và verify JWT qua JWKS',
      'Xử lý triệt để JPA N+1 và thiết kế composite index PostgreSQL',
      'Vượt qua bài phỏng vấn Live Coding Backend với Resilience4j',
    ],
    curriculum: [
      {
        lessonId: 'lesson-sb-micro',
        lessonSlug: 'spring-boot-microservices',
        lessonTitle: 'Spring Boot & Spring Cloud Microservices',
        chapterTitle: 'Chương 1: Kiến trúc Spring Cloud',
        sortOrder: 1,
      },
      {
        lessonId: 'lesson-jpa-nplus1',
        lessonSlug: 'postgresql-jpa-performance',
        lessonTitle: 'PostgreSQL Indexing & JPA N+1 Optimization',
        chapterTitle: 'Chương 2: Tối ưu Truy vấn & Schema',
        sortOrder: 2,
      },
    ],
    updatedAt: '2026-12-12 09:00',
  },
  {
    id: 'course-role-frontend-middle',
    slug: 'frontend-react-typescript-middle',
    title: 'Frontend Architecture: React 18 Fiber & TypeScript Strict',
    summary:
      'Làm chủ Concurrent Rendering, custom hooks tách bạch state và tối ưu hiệu năng File Explorer lớn.',
    category: 'ROLE',
    visibility: 'CORE',
    targetRole: 'Frontend',
    primaryLanguage: 'TypeScript',
    level: 'Middle',
    estimatedHours: 14,
    publishStatus: 'PUBLISHED',
    outcomes: [
      'Phân tích được Fiber reconciliation và ưu tiên chuyển đổi bằng useTransition',
      'Áp dụng AbortController sạch sẽ cho mọi tác vụ bất đồng bộ',
    ],
    curriculum: [
      {
        lessonId: 'lesson-react-fiber',
        lessonSlug: 'react-fiber-architecture',
        lessonTitle: 'React Fiber Architecture & Concurrent Rendering',
        chapterTitle: 'Chương 1: Concurrent React Internals',
        sortOrder: 1,
      },
    ],
    updatedAt: '2026-12-12 08:15',
  },
  {
    id: 'course-role-fullstack-senior',
    slug: 'fullstack-architecture-devops-senior',
    title: 'Senior Fullstack & DevOps CI/CD Production Lab',
    summary:
      'Kết hợp Microservices phân tán với Sysbox PTY Terminal, Multi-stage Docker và pipeline CI/CD hoàn chỉnh.',
    category: 'ROLE',
    visibility: 'CORE',
    targetRole: 'Fullstack',
    primaryLanguage: 'Java',
    level: 'Senior',
    estimatedHours: 22,
    publishStatus: 'DRAFT',
    outcomes: [
      'Đóng gói microservice bằng Multi-stage Dockerfile đạt chuẩn hadolint',
      'Thiết kế Pipeline CI/CD kiểm thử tự động đa dịch vụ',
    ],
    curriculum: [
      {
        lessonId: 'lesson-sb-micro',
        lessonSlug: 'spring-boot-microservices',
        lessonTitle: 'Spring Boot & Spring Cloud Microservices',
        chapterTitle: 'Chương 1: Distributed Resilience',
        sortOrder: 1,
      },
      {
        lessonId: 'lesson-devops-cicd',
        lessonSlug: 'devops-docker-cicd-lab',
        lessonTitle: 'Multi-Stage Dockerfile & GitHub Actions CI/CD',
        chapterTitle: 'Chương 2: Container & CI/CD Lab',
        sortOrder: 2,
      },
    ],
    updatedAt: '2026-12-11 22:10',
  },
  {
    id: 'course-company-vietfin-public',
    slug: 'vietfin-payment-core-prep',
    title: 'VietFin Tech: Chuẩn bị Phỏng vấn Core Payment Backend',
    summary:
      'Khóa ôn công khai từ VietFin Tech giúp ứng viên làm quen chuẩn giao dịch Idempotent và kiểm soát đồng thời PostgreSQL.',
    category: 'COMPANY',
    visibility: 'COMPANY_PUBLIC',
    targetRole: 'Backend',
    primaryLanguage: 'Java',
    targetCompany: 'VietFin Tech',
    level: 'Middle',
    estimatedHours: 10,
    publishStatus: 'PUBLISHED',
    outcomes: ['Áp dụng Idempotency Key và Optimistic Locking cho thanh toán'],
    curriculum: [
      {
        lessonId: 'lesson-jpa-nplus1',
        lessonSlug: 'postgresql-jpa-performance',
        lessonTitle: 'PostgreSQL Indexing & JPA N+1 Optimization',
        chapterTitle: 'Module Thanh toán An toàn',
        sortOrder: 1,
      },
    ],
    updatedAt: '2026-12-10 16:45',
  },
  {
    id: 'course-company-apexpay-private',
    slug: 'apexpay-internal-screening-pack',
    title: 'ApexPay Securities: Bộ đề Sàng lọc Nội bộ Q4',
    summary:
      'Khóa học & bộ câu hỏi nội bộ chỉ dùng cho chiến dịch PRIVATE_INVITE, ẩn khỏi danh mục người học công khai.',
    category: 'COMPANY',
    visibility: 'COMPANY_PRIVATE',
    targetRole: 'Backend',
    primaryLanguage: 'SQL',
    targetCompany: 'ApexPay Securities',
    level: 'Senior',
    estimatedHours: 8,
    publishStatus: 'ARCHIVED',
    outcomes: ['Sàng lọc nội bộ kỹ sư High-Frequency Trading Backend'],
    curriculum: [
      {
        lessonId: 'lesson-jpa-nplus1',
        lessonSlug: 'postgresql-jpa-performance',
        lessonTitle: 'PostgreSQL Indexing & JPA N+1 Optimization',
        chapterTitle: 'Module Nội bộ',
        sortOrder: 1,
      },
    ],
    updatedAt: '2026-12-01 11:00',
  },
];

export const INITIAL_AUDIT_LOGS: AdminAuditLogRecord[] = [
  {
    id: 'aud-105',
    actorEmail: 'admin@fullstack.local',
    actorName: 'Lê Quốc Quản',
    action: 'LESSON_MARKED_ADMIN_MANAGED',
    targetType: 'LESSON',
    targetLabel: 'react-fiber-architecture',
    reason: 'Bổ sung Best Practice về React.memo cho File Tree và gắn link Video chuẩn.',
    beforeSnapshot: { contentSource: 'KB_SYNC', videoStatus: 'COMING_SOON' },
    afterSnapshot: { contentSource: 'ADMIN_MANAGED', videoStatus: 'READY' },
    ipAddress: '127.0.0.1',
    createdAt: '2026-12-12 08:10:14',
  },
  {
    id: 'aud-104',
    actorEmail: 'ops.admin@fullstack.local',
    actorName: 'Đặng Hoàng Nam',
    action: 'COURSE_PUBLISHED',
    targetType: 'COURSE',
    targetLabel: 'backend-java-spring-junior',
    reason: 'Hoàn tất rà soát bài tập Judge0 và Rubric chấm điểm.',
    beforeSnapshot: { publishStatus: 'DRAFT' },
    afterSnapshot: { publishStatus: 'PUBLISHED' },
    ipAddress: '127.0.0.1',
    createdAt: '2026-12-11 20:05:33',
  },
  {
    id: 'aud-103',
    actorEmail: 'admin@fullstack.local',
    actorName: 'Lê Quốc Quản',
    action: 'COMPANY_VERIFIED',
    targetType: 'COMPANY',
    targetLabel: 'CloudScale Labs (cloudscale.io)',
    reason: 'Xác thực email tên miền cloudscale.io và thông tin HR.',
    beforeSnapshot: { verificationStatus: 'PENDING' },
    afterSnapshot: { verificationStatus: 'VERIFIED' },
    ipAddress: '127.0.0.1',
    createdAt: '2026-12-11 15:40:02',
  },
  {
    id: 'aud-102',
    actorEmail: 'admin@fullstack.local',
    actorName: 'Lê Quốc Quản',
    action: 'USER_LOCKED_BRUTE_FORCE',
    targetType: 'USER',
    targetLabel: 'locked.user@fullstack.local',
    reason: 'Tài khoản vượt ngưỡng 5 lần đăng nhập sai liên tiếp.',
    beforeSnapshot: { status: 'ACTIVE', failedLoginAttempts: 4 },
    afterSnapshot: { status: 'LOCKED', failedLoginAttempts: 5 },
    ipAddress: '127.0.0.1',
    createdAt: '2026-12-10 23:18:45',
  },
];
