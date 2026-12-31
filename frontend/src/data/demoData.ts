import type { ExerciseVerificationRuleDto, FlashcardDto } from '../types/api';

export interface Judge0LanguageOption {
  id: number;
  label: string;
  extension: string;
  runtime: string;
}

export interface Judge0RunReport {
  statusId: number;
  statusLabel: 'Accepted' | 'Compilation Error' | 'Wrong Answer' | string;
  engineMode?: string;
  timeMs: number;
  memoryKb: number;
  stdout: string;
  stderr: string;
  compileOutput: string;
  passedCases: number;
  totalCases: number;
}

export type BankVisibility = 'PUBLIC_CHALLENGE' | 'COMMUNITY_PACK' | 'PRIVATE_INVITE';
export type InterviewModeKind =
  | 'THEORY_QA'
  | 'LIVE_CODING'
  | 'SYSTEM_DESIGN'
  | 'BEHAVIORAL_AGILE'
  | 'MIXED_FULL_LOOP';
export type TargetLevelKind = 'Fresher' | 'Junior' | 'Middle' | 'Senior';
export type HrStageKind = 'Đã nộp' | 'Danh sách ngắn' | 'Mời vòng Tech Lead' | 'Từ chối';
export type StudyCourseCategory = 'ROLE' | 'LANGUAGE' | 'COMPANY';
export type StudyCourseVisibility = 'CORE' | 'COMPANY_PUBLIC' | 'COMPANY_PRIVATE';
export type LearnerRoleOption = 'Backend Engineer' | 'Frontend Engineer' | 'Fullstack Engineer';

export interface LearnerPreferences {
  targetRole: LearnerRoleOption;
  preferredLanguages: string[];
  targetLevel: TargetLevelKind;
  onboardingCompleted: boolean;
}

export interface StudyCourseExerciseItem {
  id: string;
  title: string;
  summary: string;
  durationMinutes: number;
  languageLabel: string;
  judge0LanguageId: number;
  executionMode?: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX' | string;
  checklist?: string[];
  starterFilesOverride?: Record<string, string>;
  verificationRules?: ExerciseVerificationRuleDto[];
  linuxCommands?: string[];
  sampleStdin?: string;
  expectedOutput?: string;
}

export interface StudyCourseLessonItem {
  id: string;
  chapterTitle: string;
  title: string;
  lessonSlug: string;
  durationMinutes: number;
  languageLabel: string;
  judge0LanguageId: number;
  summary: string;
  starterFilesOverride?: Record<string, string>;
  exercises?: StudyCourseExerciseItem[];
}

export type CourseStepKind = 'READING' | 'EXERCISE';

export interface CourseStepNode {
  stepKey: string;
  unitId: string;
  unitIndex: number;
  stepNumberLabel: string;
  kind: CourseStepKind;
  title: string;
  subtitle: string;
  durationMinutes: number;
  lessonItem: StudyCourseLessonItem;
  exerciseItem?: StudyCourseExerciseItem;
}

export interface StudyCourse {
  id: string;
  slug: string;
  category: StudyCourseCategory;
  visibility: StudyCourseVisibility;
  title: string;
  summary: string;
  targetRole: string | null;
  primaryLanguage: string;
  targetCompany: string | null;
  level: string;
  estimatedHours: number;
  coverImage?: string;
  publishStatus?: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  reviewStatus?: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  reviewedReason?: string;
  outcomes: string[];
  linkedQuestionBankId: string;
  lessons: StudyCourseLessonItem[];
}

export interface QuestionBankPack {
  id: string;
  title: string;
  organization: string;
  visibility: BankVisibility;
  inviteCode?: string;
  targetLevel: TargetLevelKind;
  timeLimitMinutes: number;
  passingScore: number;
  languageLabel: string;
  judge0LanguageId: number;
  trackSlug: string;
  lessonSlug: string;
  mode: InterviewModeKind;
  rubricWeights: {
    coding: number;
    theory: number;
    problemSolving: number;
    communication: number;
  };
  starterFiles: Record<string, string>;
  initialQuestion: string;
  citationLabel: string;
  summary: string;
}

export interface RecruiterCandidateRow {
  id: string;
  fullName: string;
  email: string;
  packId: string;
  packTitle: string;
  channel: BankVisibility;
  overallScore: number;
  judge0Passed: number;
  judge0Total: number;
  tabSwitches: number;
  hrStage: HrStageKind;
  submittedAt: string;
  summary: string;
}

export interface SkillTrackStat {
  slug: string;
  label: string;
  lessonSlug: string;
  mastery: number;
  completedLessons: number;
  totalLessons: number;
}

export interface InterviewHistoryItem {
  id: string;
  title: string;
  mode: string;
  level: TargetLevelKind;
  score: number;
  recommendation: string;
  dateLabel: string;
}

export interface RubricCriterionScore {
  name: string;
  score: number;
  maxScore: number;
  comment: string;
}

export interface KnowledgeGapItem {
  topic: string;
  lessonSlug: string;
  sourcePath: string;
  advice: string;
}

export interface StructuredScorecard {
  overallScore: number;
  recommendation: 'Strong Hire' | 'Hire' | 'Lean Hire' | 'Needs Improvement';
  rubric: RubricCriterionScore[];
  knowledgeGaps: KnowledgeGapItem[];
  weakFlashcards: FlashcardDto[];
}

export const JUDGE0_LANGUAGES: Judge0LanguageOption[] = [
  { id: 91, label: 'Java 21 (OpenJDK)', extension: 'java', runtime: 'JDK 21 / Judge0 CE' },
  { id: 94, label: 'TypeScript 5.6', extension: 'ts', runtime: 'tsc + Node 24 / Judge0 CE' },
  { id: 93, label: 'JavaScript (Node 24)', extension: 'js', runtime: 'Node 24 / Judge0 CE' },
  { id: 82, label: 'PostgreSQL (SQL)', extension: 'sql', runtime: 'PostgreSQL / Judge0 CE' },
];

export const ONBOARDING_ROLE_OPTIONS: Array<{
  value: LearnerRoleOption;
  label: string;
  summary: string;
}> = [
  {
    value: 'Backend Engineer',
    label: 'Backend Engineer',
    summary: 'Spring Cloud, Microservices, JVM, JPA/Hibernate và xử lý giao dịch cơ sở dữ liệu.',
  },
  {
    value: 'Frontend Engineer',
    label: 'Frontend Engineer',
    summary: 'JavaScript Event Loop, TypeScript Generics, React 18 Fiber và tối ưu render.',
  },
  {
    value: 'Fullstack Engineer',
    label: 'Fullstack Engineer',
    summary: 'Thiết kế hệ thống End-to-End từ React SPA đến API Gateway, Microservices và CI/CD.',
  },
];

export const ONBOARDING_LANGUAGE_OPTIONS: Array<{
  value: string;
  label: string;
  summary: string;
}> = [
  {
    value: 'Java 21',
    label: 'Java 21 & Spring Boot',
    summary: 'OpenFeign, Resilience4j, Spring Security JWT và JPA/Hibernate.',
  },
  {
    value: 'TypeScript',
    label: 'TypeScript & React 18',
    summary: 'Generics, AbortController, Hooks và tối ưu hiệu năng trình duyệt.',
  },
  {
    value: 'PostgreSQL SQL',
    label: 'PostgreSQL & SQL Optimization',
    summary: 'MVCC, Isolation Levels, Locking và B-Tree Index EXPLAIN ANALYZE.',
  },
  {
    value: 'Docker & CI/CD',
    label: 'DevOps, Docker & CI/CD',
    summary: 'Multi-stage Dockerfile, Compose, Nginx Reverse Proxy và GitHub Actions.',
  },
];

const LEVEL_LADDER = ['fresher', 'junior', 'middle', 'senior'];

function mapTermToLevelIndex(term: string, fallback: number): number {
  if (term.includes('fresher')) return 0;
  if (term.includes('junior')) return 1;
  if (term.includes('middle') || term.includes('intermediate')) return 2;
  if (term.includes('senior') || term.includes('advanced') || term.includes('expert')) return 3;
  return fallback;
}

export function courseMatchesLevel(courseLevel: string, targetLevel: string): boolean {
  if (!targetLevel || targetLevel.toUpperCase() === 'ALL') return true;
  if (!courseLevel) return false;
  const courseLower = courseLevel.toLowerCase();
  const reqLower = targetLevel.trim().toLowerCase();
  if (courseLower === 'all levels' || courseLower.includes(reqLower)) {
    return true;
  }
  const targetIdx = LEVEL_LADDER.indexOf(reqLower);
  if (targetIdx < 0) return false;

  if (courseLower.includes('->')) {
    const [startTerm, endTerm] = courseLower.split('->');
    const startIdx = mapTermToLevelIndex(startTerm.trim(), 0);
    const endIdx = mapTermToLevelIndex(endTerm.trim(), LEVEL_LADDER.length - 1);
    return targetIdx >= Math.min(startIdx, endIdx) && targetIdx <= Math.max(startIdx, endIdx);
  }
  if (courseLower.includes('intermediate') && (targetIdx === 1 || targetIdx === 2)) {
    return true;
  }
  if ((courseLower.includes('advanced') || courseLower.includes('expert')) && targetIdx >= 2) {
    return true;
  }
  return false;
}

export function matchesLearnerPreferences(
  course: StudyCourse,
  preferences: LearnerPreferences | null
): boolean {
  if (!preferences) return true;
  if (!courseMatchesLevel(course.level, preferences.targetLevel)) {
    return false;
  }
  if (course.targetRole && course.targetRole === preferences.targetRole) {
    return true;
  }
  const langLower = course.primaryLanguage.toLowerCase();
  return preferences.preferredLanguages.some((lang) =>
    langLower.includes(lang.toLowerCase())
  );
}

export function getUnitExercises(unit: StudyCourseLessonItem): StudyCourseExerciseItem[] {
  if (unit.exercises && unit.exercises.length > 0) {
    return unit.exercises;
  }
  return [
    {
      id: 'ex-1',
      title: `Thực hành IDE: ${unit.title}`,
      summary: unit.summary,
      durationMinutes: Math.max(20, unit.durationMinutes - 15),
      languageLabel: unit.languageLabel,
      judge0LanguageId: unit.judge0LanguageId,
      starterFilesOverride: unit.starterFilesOverride,
    },
  ];
}

export function flattenCourseSteps(course: StudyCourse): CourseStepNode[] {
  const nodes: CourseStepNode[] = [];
  course.lessons.forEach((unit, unitIdx) => {
    const unitNum = unitIdx + 1;
    const exercises = getUnitExercises(unit);
    const exDuration = exercises.reduce((acc, ex) => acc + ex.durationMinutes, 0);
    const readingMins = Math.max(15, unit.durationMinutes - Math.min(20, Math.round(exDuration / 2)));

    nodes.push({
      stepKey: `${course.id}:${unit.id}:reading`,
      unitId: unit.id,
      unitIndex: unitIdx,
      stepNumberLabel: `${unitNum}.1`,
      kind: 'READING',
      title: `Bài đọc: ${unit.title}`,
      subtitle: 'Bài đọc · Video sẽ thêm sau',
      durationMinutes: readingMins,
      lessonItem: unit,
    });

    exercises.forEach((ex, exIdx) => {
      nodes.push({
        stepKey: `${course.id}:${unit.id}:ex:${ex.id}`,
        unitId: unit.id,
        unitIndex: unitIdx,
        stepNumberLabel: `${unitNum}.${exIdx + 2}`,
        kind: 'EXERCISE',
        title: ex.title,
        subtitle: `Bài tập Web IDE · ${ex.languageLabel}`,
        durationMinutes: ex.durationMinutes,
        lessonItem: unit,
        exerciseItem: ex,
      });
    });
  });
  return nodes;
}

export const STUDY_COURSES: StudyCourse[] = [
  {
    id: 'course-role-backend-fresher',
    slug: 'role-backend-fresher',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Nền tảng Backend Java & Spring Boot (Fresher)',
    summary:
      'Lộ trình cho Fresher Backend: Java Core OOP, Collection, JDBC/Spring Data JPA cơ bản và REST API chuẩn HTTP.',
    targetRole: 'Backend Engineer',
    primaryLanguage: 'Java 21',
    targetCompany: null,
    level: 'Fresher',
    estimatedHours: 8,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-community-jpa',
    outcomes: [
      'Nắm chắc Heap/Stack, Collections và xử lý ngoại lệ chuẩn Java 21.',
      'Xây dựng REST API Spring Boot phân tầng Controller-Service-Repository.',
      'Hiểu Entity Lifecycle cơ bản trong JPA/Hibernate và truy vấn SELECT an toàn.',
    ],
    lessons: [
      {
        id: 'rbf-1',
        chapterTitle: 'Chương 1: Java Core & Collections',
        title: 'JVM Memory, OOP & HashMap / ConcurrentHashMap',
        lessonSlug: 'java-core-deep-dive',
        durationMinutes: 35,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Làm chủ kiểu dữ liệu, Garbage Collector cơ bản và Collections.',
      },
      {
        id: 'rbf-2',
        chapterTitle: 'Chương 2: Spring Data JPA Cơ bản',
        title: 'Entity Lifecycle & CRUD Repository chuẩn RESTful',
        lessonSlug: 'spring-data-jpa-hibernate',
        durationMinutes: 35,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Hiểu @Entity, @Id, Lazy Fetching và cách viết Repository sạch.',
      },
    ],
  },
  {
    id: 'course-role-backend-junior',
    slug: 'role-backend-junior',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Thực chiến Backend Java, JPA & SQL (Junior)',
    summary:
      'Lộ trình cho Junior Backend: Xử lý lỗi N+1 JPA, Bean Validation RFC 7807, Transaction ACID và Docker hóa dịch vụ.',
    targetRole: 'Backend Engineer',
    primaryLanguage: 'Java 21',
    targetCompany: null,
    level: 'Junior',
    estimatedHours: 11,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-vietfin-java',
    outcomes: [
      'Khắc phục triệt để N+1 Select với FetchType.LAZY, @BatchSize và LEFT JOIN FETCH.',
      'Nắm vững ACID Transaction, Isolation Levels và tránh Dirty Read / Lost Update.',
      'Đóng gói ứng dụng Spring Boot bằng Dockerfile multi-stage gọn nhẹ.',
    ],
    lessons: [
      {
        id: 'rbj-1',
        chapterTitle: 'Chương 1: JVM & Concurrency',
        title: 'Thread Safety & ExecutorService thực chiến',
        lessonSlug: 'java-core-deep-dive',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Xử lý tác vụ song song an toàn không race condition.',
      },
      {
        id: 'rbj-2',
        chapterTitle: 'Chương 2: Tối ưu JPA & Transaction',
        title: 'Giải quyết N+1 Select & Transaction PostgreSQL',
        lessonSlug: 'spring-data-jpa-hibernate',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Sử dụng @DynamicUpdate, @BatchSize và khóa giao dịch SQL.',
      },
      {
        id: 'rbj-3',
        chapterTitle: 'Chương 3: ACID Transaction',
        title: 'Isolation Levels & SELECT FOR UPDATE',
        lessonSlug: 'transactions-isolation-locking',
        durationMinutes: 35,
        languageLabel: 'PostgreSQL SQL',
        judge0LanguageId: 82,
        summary: 'Ngăn trừ trùng số dư ví điện tử khi nhiều request tới cùng lúc.',
      },
    ],
  },
  {
    id: 'course-role-backend',
    slug: 'role-backend-java',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Ôn tập Backend Java Engineer (Spring Cloud & JPA)',
    summary:
      'Lộ trình chuẩn vị trí Backend Java: JVM Deep Dive, Spring Cloud Microservices, tối ưu JPA/Hibernate N+1 và xử lý giao dịch PostgreSQL.',
    targetRole: 'Backend Engineer',
    primaryLanguage: 'Java 21',
    targetCompany: null,
    level: 'Middle',
    estimatedHours: 14,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-vietfin-java',
    outcomes: [
      'Thiết kế giao tiếp liên dịch vụ qua OpenFeign kết hợp FallbackFactory chống lỗi dây chuyền.',
      'Chẩn đoán và xử lý triệt để N+1 Select trong JPA/Hibernate bằng JOIN FETCH và @BatchSize.',
      'Hiểu bản chất MVCC, Optimistic/Pessimistic Locking và đồng bộ tiến độ giữa các microservice.',
    ],
    lessons: [
      {
        id: 'rb-1',
        chapterTitle: 'Chương 1: Spring Cloud & Giao tiếp liên dịch vụ',
        title: 'OpenFeign + Eureka Discovery & Resilience4j Circuit Breaker',
        lessonSlug: 'spring-boot-microservices',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Cấu hình @FeignClient nối service-to-service qua Eureka và cài đặt FallbackFactory.',
        exercises: [
          {
            id: 'rb-1-ex1',
            title: 'Bài tập 1: Khai báo @FeignClient & FallbackFactory',
            summary:
              'Cài đặt ProgressServiceClient và ProgressClientFallbackFactory chống lỗi dây chuyền khi progress-service gián đoạn.',
            durationMinutes: 25,
            languageLabel: 'Java 21',
            judge0LanguageId: 91,
          },
          {
            id: 'rb-1-ex2',
            title: 'Bài tập 2: Cấu hình Resilience4j CircuitBreaker & Gateway Route',
            summary:
              'Hoàn thiện tham số slidingWindowSize, waitDurationInOpenState và route lb:// trên Gateway.',
            durationMinutes: 20,
            languageLabel: 'Java 21',
            judge0LanguageId: 91,
            checklist: [
              'Định nghĩa Bean hoặc Customizer cho Resilience4jCircuitBreakerFactory',
              'Thiết lập slidingWindowSize và failureRateThreshold hợp lý (50%)',
              'Giữ nguyên FallbackFactory<ProgressServiceClient> xử lý khi mạch mở',
            ],
            starterFilesOverride: {
              'src/main/java/com/study/CircuitBreakerConfig.java': [
                'package com.study;',
                '',
                'import java.time.Duration;',
                '',
                'public class CircuitBreakerConfig {',
                '    public int slidingWindowSize() { return 10; }',
                '    public float failureRateThreshold() { return 50.0f; }',
                '    public Duration waitDurationInOpenState() { return Duration.ofSeconds(15); }',
                '}',
                '',
              ].join('\n'),
              'src/main/resources/application-gateway.yml': [
                'spring:',
                '  cloud:',
                '    gateway:',
                '      routes:',
                '        - id: progress-service-route',
                '          uri: lb://PROGRESS-SERVICE',
                '          predicates:',
                '            - Path=/api/v1/users/me/**',
                '',
              ].join('\n'),
            },
          },
        ],
      },
      {
        id: 'rb-2',
        chapterTitle: 'Chương 2: Persistence & Tối ưu Truy vấn',
        title: 'JPA Entity Lifecycle, FetchType.LAZY & Chống N+1 Select',
        lessonSlug: 'spring-data-jpa-hibernate',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Phân tích SQL sinh ra bởi Hibernate và xử lý bằng LEFT JOIN FETCH kết hợp @BatchSize.',
      },
      {
        id: 'rb-3',
        chapterTitle: 'Chương 3: Cơ sở dữ liệu Giao dịch',
        title: 'PostgreSQL MVCC, Index Scan & Khóa đồng thời',
        lessonSlug: 'transactions-isolation-locking',
        durationMinutes: 35,
        languageLabel: 'PostgreSQL SQL',
        judge0LanguageId: 82,
        summary: 'Tối ưu truy vấn lịch sử phiên và phân biệt Pessimistic với Optimistic Locking.',
        starterFilesOverride: {
          'queries/backend_locking.sql': [
            '-- Thực hành kiểm tra khóa dòng và chỉ mục cho Backend Java Engineer',
            'BEGIN;',
            'SELECT id, balance FROM wallet.accounts WHERE id = 101 FOR UPDATE;',
            'UPDATE wallet.accounts SET balance = balance - 50000 WHERE id = 101;',
            'COMMIT;',
            '',
            'EXPLAIN ANALYZE SELECT * FROM progress.lesson_progress WHERE user_id = current_setting(\'app.user_id\', true);',
            '',
          ].join('\n'),
        },
      },
    ],
  },
  {
    id: 'course-role-frontend',
    slug: 'role-frontend-react',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Ôn tập Frontend React & TypeScript Engineer (Middle)',
    summary:
      'Trọng tâm phỏng vấn Frontend: Event Loop, TypeScript Generics, React Fiber Reconciler, AbortController chống Race Condition và tối ưu render.',
    targetRole: 'Frontend Engineer',
    primaryLanguage: 'TypeScript',
    targetCompany: null,
    level: 'Middle',
    estimatedHours: 11,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-cloudscale-react',
    outcomes: [
      'Phân tích chính xác thứ tự chạy Call Stack, Microtask Queue và Macrotask trong JavaScript.',
      'Thiết kế Custom Hook useFetch<T> hỗ trợ caching an toàn và cleanup bằng AbortController.',
      'Áp dụng React.memo và useTransition để giữ phản hồi giao diện mượt khi nạp bài mới.',
    ],
    lessons: [
      {
        id: 'rf-1',
        chapterTitle: 'Chương 1: Nền tảng TypeScript & Generics',
        title: 'TypeScript Generics, Utility Types & BaseRepository<T>',
        lessonSlug: 'javascript-typescript',
        durationMinutes: 35,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Xây dựng lớp repository tổng quát đảm bảo type-safe cho tầng dữ liệu Frontend.',
        starterFilesOverride: {
          'src/BaseRepository.ts': [
            'export interface BaseEntity {',
            '  id: string;',
            '  updatedAt: string;',
            '}',
            '',
            'export class BaseRepository<T extends BaseEntity> {',
            '  private items = new Map<string, T>();',
            '',
            '  save(entity: T): T {',
            '    this.items.set(entity.id, entity);',
            '    return entity;',
            '  }',
            '',
            '  findById(id: string): T | undefined {',
            '    return this.items.get(id);',
            '  }',
            '}',
            '',
          ].join('\n'),
        },
      },
      {
        id: 'rf-2',
        chapterTitle: 'Chương 2: React 18 Fiber & Concurrency',
        title: 'Custom Hook useFetch<T> & Chống Race Condition với AbortController',
        lessonSlug: 'react-core',
        durationMinutes: 40,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Hủy bỏ request cũ khi đổi route nhanh và đọc cơ chế Work Unit của React Fiber.',
        exercises: [
          {
            id: 'rf-2-ex1',
            title: 'Bài tập 1: Hook useFetch<T> kèm RAM Cache & AbortController',
            summary: 'Cài đặt lookup apiCache[url] trước khi fetch và cleanup abortController.abort().',
            durationMinutes: 25,
            languageLabel: 'TypeScript',
            judge0LanguageId: 94,
          },
          {
            id: 'rf-2-ex2',
            title: 'Bài tập 2: Xử lý AbortError an toàn & Tránh Race Condition',
            summary: 'Bổ sung cờ cancelled / kiểm tra signal.aborted trước khi gọi setData.',
            durationMinutes: 20,
            languageLabel: 'TypeScript',
            judge0LanguageId: 94,
            checklist: [
              'Kiểm tra err instanceof DOMException && err.name === "AbortError"',
              'Không cập nhật state khi AbortController đã hủy request',
              'Giữ nguyên chữ ký Generic useFetch<T>(url: string)',
            ],
            starterFilesOverride: {
              'src/useSafeFetch.ts': [
                'import { useEffect, useState } from "react";',
                '',
                'export function useSafeFetch<T>(url: string) {',
                '  const [data, setData] = useState<T | null>(null);',
                '  const [error, setError] = useState<string | null>(null);',
                '',
                '  useEffect(() => {',
                '    const controller = new AbortController();',
                '    fetch(url, { signal: controller.signal })',
                '      .then((res) => res.json())',
                '      .then((json: T) => {',
                '        if (!controller.signal.aborted) setData(json);',
                '      })',
                '      .catch((err: unknown) => {',
                '        if (err instanceof DOMException && err.name === "AbortError") return;',
                '        setError(err instanceof Error ? err.message : "Fetch error");',
                '      });',
                '    return () => controller.abort();',
                '  }, [url]);',
                '',
                '  return { data, error };',
                '}',
                '',
              ].join('\n'),
            },
          },
        ],
      },
      {
        id: 'rf-3',
        chapterTitle: 'Chương 3: Tối ưu hiệu năng UI',
        title: 'Render Phase vs Commit Phase, Memoization & Transition',
        lessonSlug: 'react-core',
        durationMinutes: 30,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Tránh re-render dây chuyền ở danh sách tệp Web IDE và khung Markdown dài.',
      },
    ],
  },
  {
    id: 'course-role-fullstack',
    slug: 'role-fullstack-architect',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Ôn tập Fullstack Engineer & System Design (Middle)',
    summary:
      'Tổng hợp kiến thức thiết kế hệ thống End-to-End từ React Fiber, API Gateway JWKS, Microservices Resilience đến Docker & CI/CD.',
    targetRole: 'Fullstack Engineer',
    primaryLanguage: 'Java 21 / TypeScript',
    targetCompany: null,
    level: 'Middle',
    estimatedHours: 18,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-private-fintech',
    outcomes: [
      'Kết nối mạch lạc kiến trúc Frontend SPA với API Gateway JWT RS256 và Eureka Discovery.',
      'Lựa chọn đúng mô hình phân tách Monolith sang Microservices kèm Outbox Pattern.',
      'Tối ưu hiệu năng đồng bộ giữa Truy vấn JPA, Cache và Render React.',
    ],
    lessons: [
      {
        id: 'rfa-1',
        chapterTitle: 'Chương 1: Kiến trúc Gateway & Service Mesh',
        title: 'API Gateway, Config Server @RefreshScope & Eureka Discovery',
        lessonSlug: 'spring-boot-microservices',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Định tuyến lb://, xác thực JWT tại biên và cô lập lỗi liên dịch vụ.',
      },
      {
        id: 'rfa-2',
        chapterTitle: 'Chương 2: Giao diện React & Đồng bộ Trạng thái',
        title: 'Custom Hook useFetch<T>, Race Condition & Split Workspace',
        lessonSlug: 'react-core',
        durationMinutes: 35,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Đảm bảo luồng gọi API qua Gateway không lỗi trạng thái khi chuyển ngữ cảnh nhanh.',
      },
      {
        id: 'rfa-3',
        chapterTitle: 'Chương 3: Dữ liệu & Mở rộng Tải cao',
        title: 'Saga Pattern, Transactional Outbox & Idempotency',
        lessonSlug: 'microservices-master-guide',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Thiết kế Entity phân tầng và cân bằng giữa tính nhất quán giao dịch với độ trễ.',
      },
    ],
  },
  {
    id: 'course-role-backend-senior',
    slug: 'role-backend-senior',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Kiến trúc Backend Distributed Systems (Senior)',
    summary:
      'Trọng tâm phỏng vấn Senior Backend: Transactional Outbox, Saga Pattern, Kafka Partitioning, High-Concurrency Locking và AI Tool Calling.',
    targetRole: 'Backend Engineer',
    primaryLanguage: 'Java 21',
    targetCompany: null,
    level: 'Senior',
    estimatedHours: 16,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-private-fintech',
    outcomes: [
      'Thiết kế Transactional Outbox + Idempotent Consumer đảm bảo At-least-once delivery trên Kafka.',
      'Tối ưu truy vấn hàng triệu bản ghi bằng Composite B-Tree Index và EXPLAIN ANALYZE.',
      'Áp dụng Saga Choreography/Orchestration và tích hợp AI Tool Calling an toàn.',
    ],
    lessons: [
      {
        id: 'rbs-1',
        chapterTitle: 'Chương 1: Messaging & Outbox Pattern',
        title: 'Kafka Partition Ordering & Transactional Outbox',
        lessonSlug: 'message-broker-kafka-rabbitmq',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Ngăn mất sự kiện Dual-Write giữa Database và Message Broker.',
      },
      {
        id: 'rbs-2',
        chapterTitle: 'Chương 2: Index & High Throughput DB',
        title: 'Composite B-Tree Index & EXPLAIN ANALYZE',
        lessonSlug: 'index-query-optimization',
        durationMinutes: 40,
        languageLabel: 'PostgreSQL SQL',
        judge0LanguageId: 82,
        summary: 'Tối ưu truy vấn lịch sử và báo cáo trên bảng hàng triệu dòng.',
      },
      {
        id: 'rbs-3',
        chapterTitle: 'Chương 3: Saga & Distributed Resilience',
        title: 'Saga Pattern, Circuit Breaker & Bulkhead Isolation',
        lessonSlug: 'microservices-master-guide',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Thiết kế luồng bù trừ phân tán và kiểm soát lỗi dây chuyền.',
      },
    ],
  },
  {
    id: 'course-role-frontend-fresher',
    slug: 'role-frontend-fresher',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Nền tảng Frontend JavaScript & React Hooks (Fresher)',
    summary:
      'Lộ trình cho Fresher Frontend: ES6+, Closure, Event Loop cơ bản, TypeScript Typing và quản lý State/Effect trong React 18.',
    targetRole: 'Frontend Engineer',
    primaryLanguage: 'TypeScript',
    targetCompany: null,
    level: 'Fresher',
    estimatedHours: 8,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-cloudscale-react',
    outcomes: [
      'Phân biệt Stack, Heap, Closure và cơ chế bất đồng bộ Promise/async-await.',
      'Định nghĩa Interface/Type chặt chẽ với TypeScript thay thế any.',
      'Viết component React 18 sạch sẽ, tránh stale closure trong useEffect.',
    ],
    lessons: [
      {
        id: 'rff-1',
        chapterTitle: 'Chương 1: JS ES6+ & TypeScript Cơ bản',
        title: 'Closure, Promise & TypeScript Interface',
        lessonSlug: 'javascript-typescript',
        durationMinutes: 35,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Nền tảng JavaScript và kiểu tĩnh TypeScript cho Fresher.',
      },
      {
        id: 'rff-2',
        chapterTitle: 'Chương 2: React Hooks Cơ bản',
        title: 'useState, useEffect & Cleanup Function',
        lessonSlug: 'react-core',
        durationMinutes: 35,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Hiểu vòng đời render và quản lý state chuẩn trong React 18.',
      },
    ],
  },
  {
    id: 'course-role-frontend-junior',
    slug: 'role-frontend-junior',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Frontend TypeScript Generics & Concurrency (Junior)',
    summary:
      'Lộ trình cho Junior Frontend: TypeScript Generics/Utility Types, Custom Hook useFetch<T>, AbortController và tối ưu re-render.',
    targetRole: 'Frontend Engineer',
    primaryLanguage: 'TypeScript',
    targetCompany: null,
    level: 'Junior',
    estimatedHours: 10,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-cloudscale-react',
    outcomes: [
      'Thiết kế BaseRepository<T> và API client với TypeScript Generics, Partial/Omit/Record.',
      'Xử lý Race Condition khi chuyển tab nhanh bằng AbortController cleanup.',
      'Áp dụng React.memo, useMemo và useCallback đúng chỗ không lạm dụng.',
    ],
    lessons: [
      {
        id: 'rfj-1',
        chapterTitle: 'Chương 1: TypeScript Generics thực chiến',
        title: 'BaseRepository<T> & Utility Types nâng cao',
        lessonSlug: 'javascript-typescript',
        durationMinutes: 40,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Viết SDK gọi REST API chuẩn type-safe cho ứng dụng lớn.',
      },
      {
        id: 'rfj-2',
        chapterTitle: 'Chương 2: Concurrency Hooks',
        title: 'useFetch<T> kết hợp AbortController & Cache',
        lessonSlug: 'react-core',
        durationMinutes: 40,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Chống memory leak và ghi đè dữ liệu khi fetch bất đồng bộ.',
      },
    ],
  },
  {
    id: 'course-role-frontend-senior',
    slug: 'role-frontend-senior',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Kiến trúc Frontend Scale, Performance & Design System (Senior)',
    summary:
      'Chuyên sâu Senior Frontend: React Fiber Scheduling, State Architecture, Micro-frontends, Accessibility và bảo mật JWT In-memory.',
    targetRole: 'Frontend Engineer',
    primaryLanguage: 'TypeScript',
    targetCompany: null,
    level: 'Senior',
    estimatedHours: 13,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-cloudscale-react',
    outcomes: [
      'Thiết kế kiến trúc state phân tách rõ server cache, in-memory auth và UI local state.',
      'Chẩn đoán nghẽn Rendering, Layout Thrashing và tối ưu bundle splitting.',
      'Xây dựng Component System đạt chuẩn truy cập WCAG.',
    ],
    lessons: [
      {
        id: 'rfs-1',
        chapterTitle: 'Chương 1: React Fiber Scheduling',
        title: 'Render Phase vs Commit Phase & Concurrent Transitions',
        lessonSlug: 'react-core',
        durationMinutes: 45,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Kiểm soát độ mượt UI 60fps trên Workspace IDE nhiều dòng.',
      },
      {
        id: 'rfs-2',
        chapterTitle: 'Chương 2: Type-safe SDK & Security',
        title: 'Conditional Types, Discriminated Unions & XSS Defense',
        lessonSlug: 'javascript-typescript',
        durationMinutes: 40,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Bảo vệ Access Token in-memory và chuẩn hóa API Error RFC 7807.',
      },
    ],
  },
  {
    id: 'course-role-fullstack-fresher',
    slug: 'role-fullstack-fresher',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Fullstack Starter: React + Spring Boot + SQL (Fresher)',
    summary:
      'Bước đệm chuẩn bị phỏng vấn Fullstack Fresher: Kết nối React TypeScript với Spring Boot REST API và PostgreSQL.',
    targetRole: 'Fullstack Engineer',
    primaryLanguage: 'Java 21 / TypeScript',
    targetCompany: null,
    level: 'Fresher',
    estimatedHours: 10,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-community-jpa',
    outcomes: [
      'Hiểu trọn vẹn vòng đời HTTP Request từ trình duyệt tới Spring Controller và PostgreSQL.',
      'Triển khai CRUD End-to-End an toàn kiểu dữ liệu giữa TypeScript DTO và Java Record.',
      'Thực hành bài tập IDE song song cả Frontend và Backend.',
    ],
    lessons: [
      {
        id: 'rfsf-1',
        chapterTitle: 'Chương 1: Frontend TypeScript & Fetch',
        title: 'TypeScript DTO & Event Loop cơ bản',
        lessonSlug: 'javascript-typescript',
        durationMinutes: 35,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Khớp cấu trúc JSON giữa trình duyệt và Backend REST API.',
      },
      {
        id: 'rfsf-2',
        chapterTitle: 'Chương 2: Backend Spring Boot & JPA',
        title: 'REST Controller, Service & Spring Data JPA',
        lessonSlug: 'spring-data-jpa-hibernate',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Xây dựng API CRUD chuẩn mực cho ứng dụng Fullstack đầu tay.',
      },
    ],
  },
  {
    id: 'course-role-fullstack-junior',
    slug: 'role-fullstack-junior',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Fullstack Developer: JWT Auth, JPA & Docker (Junior)',
    summary:
      'Lộ trình cho Junior Fullstack: Luồng JWT Access/Refresh Cookie, tối ưu JPA Query, React Hooks và đóng gói Docker Compose.',
    targetRole: 'Fullstack Engineer',
    primaryLanguage: 'Java 21 / TypeScript',
    targetCompany: null,
    level: 'Junior',
    estimatedHours: 13,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-vietfin-java',
    outcomes: [
      'Thiết kế luồng xác thực JWT In-memory + HttpOnly Refresh Cookie an toàn trước XSS/CSRF.',
      'Tối ưu truy vấn database tránh N+1 và sử dụng Transaction đúng phạm vi.',
      'Chạy trọn vẹn môi trường Fullstack qua Docker Compose multi-container.',
    ],
    lessons: [
      {
        id: 'rfsj-1',
        chapterTitle: 'Chương 1: React Hooks & Auth Flow',
        title: 'AbortController & Silent Refresh Token Client',
        lessonSlug: 'react-core',
        durationMinutes: 40,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Giữ phiên đăng nhập an toàn mà không lưu JWT vào localStorage.',
      },
      {
        id: 'rfsj-2',
        chapterTitle: 'Chương 2: Persistence & Docker Compose',
        title: 'JOIN FETCH & Container hóa Spring Boot + Postgres',
        lessonSlug: 'docker-containerization',
        durationMinutes: 40,
        languageLabel: 'JavaScript (Node 24)',
        judge0LanguageId: 93,
        summary: 'Chạy toàn bộ stack local ổn định với healthcheck.',
      },
    ],
  },
  {
    id: 'course-role-fullstack-senior',
    slug: 'role-fullstack-senior',
    category: 'ROLE',
    visibility: 'CORE',
    title: 'Fullstack Architect & AI Platform Engineering (Senior)',
    summary:
      'Lộ trình Senior Fullstack: Distributed Systems (CQRS, Saga), High-Throughput DB, AWS CI/CD và tích hợp AI RAG + MCP.',
    targetRole: 'Fullstack Engineer',
    primaryLanguage: 'Java 21 / TypeScript',
    targetCompany: null,
    level: 'Senior',
    estimatedHours: 20,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-private-fintech',
    outcomes: [
      'Hoạch định ranh giới bounded-context, Event-Driven Kafka và Saga/CQRS cho hệ thống lớn.',
      'Thiết kế kiến trúc RAG pgvector, Tool Calling guardrails và giám sát token Langfuse.',
      'Tự động hóa CI/CD OIDC deploy không downtime lên AWS.',
    ],
    lessons: [
      {
        id: 'rfss-1',
        chapterTitle: 'Chương 1: Distributed Architecture',
        title: 'Saga Pattern, Transactional Outbox & CQRS',
        lessonSlug: 'microservices-master-guide',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Thiết kế kiến trúc nhất quán cuối cùng ở quy mô lớn.',
      },
      {
        id: 'rfss-2',
        chapterTitle: 'Chương 2: AI Engineering & Guardrails',
        title: 'RAG pgvector, Tool Calling & Prompt Injection Defense',
        lessonSlug: 'ai-integration-foundation',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Tích hợp LLM an toàn vào sản phẩm thực tế.',
      },
      {
        id: 'rfss-3',
        chapterTitle: 'Chương 3: CI/CD Cloud Deployment',
        title: 'GitHub Actions OIDC & Zero-Downtime ECS',
        lessonSlug: 'ci-cd-aws-deployment',
        durationMinutes: 40,
        languageLabel: 'JavaScript (Node 24)',
        judge0LanguageId: 93,
        summary: 'Triển khai tự động an toàn không lưu AWS static keys.',
      },
    ],
  },
  {
    id: 'course-lang-java',
    slug: 'lang-java-spring',
    category: 'LANGUAGE',
    visibility: 'CORE',
    title: 'Chuyên sâu Java 21, JVM & Spring Boot Microservices',
    summary:
      'Nắm chắc JVM GC, Multithreading, OpenFeign + Resilience4j Circuit Breaker, Spring Data JPA @BatchSize và Message Broker.',
    targetRole: null,
    primaryLanguage: 'Java 21',
    targetCompany: null,
    level: 'Junior -> Senior',
    estimatedHours: 12,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-community-jpa',
    outcomes: [
      'Giải thích rành mạch cách Spring IoC Proxy xử lý @Transactional, @Async và @RefreshScope.',
      'Viết tầng truy xuất JPA không dính N+1 Select và hiểu rõ cơ chế Dirty Checking.',
      'Xây dựng Feign Client có FallbackFactory và cô lập lỗi tải cao.',
    ],
    lessons: [
      {
        id: 'lj-1',
        chapterTitle: 'Phần 1: Spring Cloud Microservices',
        title: 'OpenFeign, Eureka LoadBalancer & Resilience4j FallbackFactory',
        lessonSlug: 'spring-boot-microservices',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Thực hành biên dịch Feign Client và kiểm thử hành vi dự phòng.',
      },
      {
        id: 'lj-2',
        chapterTitle: 'Phần 2: Hibernate & Persistence Internals',
        title: 'Dirty Checking, @DynamicUpdate, JOIN FETCH & @BatchSize',
        lessonSlug: 'spring-data-jpa-hibernate',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Kiểm soát số lượng câu SQL sinh ra và phòng tránh LazyInitializationException.',
      },
      {
        id: 'lj-3',
        chapterTitle: 'Phần 3: Xử lý Đồng thời & An toàn Dữ liệu',
        title: 'JVM Memory Layout, ReentrantReadWriteLock & Java 21 Threads',
        lessonSlug: 'java-core-deep-dive',
        durationMinutes: 35,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Áp dụng computeIfAbsent và idempotency guard tránh xử lý trùng lặp.',
        starterFilesOverride: {
          'src/main/java/com/study/IdempotentProcessor.java': [
            'package com.study;',
            '',
            'import java.util.Map;',
            'import java.util.concurrent.ConcurrentHashMap;',
            '',
            'public class IdempotentProcessor {',
            '    private final Map<String, String> cache = new ConcurrentHashMap<>();',
            '',
            '    public String processOnce(String key, String payload) {',
            '        return cache.computeIfAbsent(key, k -> "DONE:" + payload);',
            '    }',
            '}',
            '',
          ].join('\n'),
        },
      },
    ],
  },
  {
    id: 'course-lang-ts',
    slug: 'lang-typescript-react',
    category: 'LANGUAGE',
    visibility: 'CORE',
    title: 'Chuyên sâu TypeScript 5 & React 18 Fiber',
    summary:
      'Thiết kế Generic BaseRepository<T>, Event Loop Microtask Queue, Fiber Reconciler và custom hook useFetch<T> an toàn concurrency.',
    targetRole: null,
    primaryLanguage: 'TypeScript',
    targetCompany: null,
    level: 'Fresher -> Middle',
    estimatedHours: 9,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-cloudscale-react',
    outcomes: [
      'Sử dụng thành thạo Generics, Discriminated Unions và Type Guards trong TypeScript 5.',
      'Hiểu sâu cách React Fiber tạm dừng và ưu tiên lịch render trên trình duyệt.',
      'Chủ động hủy bỏ side-effects trong useEffect để không rò rỉ bộ nhớ.',
    ],
    lessons: [
      {
        id: 'lt-1',
        chapterTitle: 'Phần 1: Hệ thống Kiểu Dữ liệu TypeScript',
        title: 'Type Inference, Generics & Discriminated Union',
        lessonSlug: 'javascript-typescript',
        durationMinutes: 30,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Mô hình hóa trạng thái API loading/success/error không bao giờ sai kiểu.',
      },
      {
        id: 'lt-2',
        chapterTitle: 'Phần 2: React Core & Hooks Thực chiến',
        title: 'useFetch<T>, AbortController & Memory Cache',
        lessonSlug: 'react-core',
        durationMinutes: 35,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Hoàn thiện hook useFetch<T> và chạy kiểm thử TypeScript qua Judge0.',
      },
    ],
  },
  {
    id: 'course-lang-sql',
    slug: 'lang-postgresql-sql',
    category: 'LANGUAGE',
    visibility: 'CORE',
    title: 'Chuyên sâu PostgreSQL Transactions, Locking & Indexing',
    summary:
      'Hiểu bản chất MVCC, Isolation Levels, Pessimistic vs Optimistic Locking, B-Tree Index và phân tích EXPLAIN ANALYZE trên Judge0.',
    targetRole: null,
    primaryLanguage: 'PostgreSQL SQL',
    targetCompany: null,
    level: 'Middle -> Senior',
    estimatedHours: 8,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-community-sql',
    outcomes: [
      'Đọc hiểu chi phí Seq Scan vs Index Only Scan trên EXPLAIN ANALYZE.',
      'Chọn đúng Isolation Level để tránh Dirty Read, Non-Repeatable Read và Phantom Read.',
      'Tối ưu composite index khớp thứ tự cột WHERE và ORDER BY.',
    ],
    lessons: [
      {
        id: 'ls-1',
        chapterTitle: 'Phần 1: Composite Index & Query Plan',
        title: 'Thiết kế Index cho bảng Lịch sử Phỏng vấn & EXPLAIN ANALYZE',
        lessonSlug: 'index-query-optimization',
        durationMinutes: 35,
        languageLabel: 'PostgreSQL SQL',
        judge0LanguageId: 82,
        summary: 'Thực hành viết CREATE INDEX IF NOT EXISTS và kiểm tra kế hoạch thực thi.',
        starterFilesOverride: {
          'queries/optimize_index.sql': [
            'CREATE INDEX IF NOT EXISTS idx_interview_user_started',
            '  ON interview.interview_sessions (user_id, started_at DESC);',
            '',
            'EXPLAIN ANALYZE',
            'SELECT id, mode, target_level, started_at',
            'FROM interview.interview_sessions',
            'WHERE user_id = current_setting(\'app.user_id\', true)',
            'ORDER BY started_at DESC',
            'LIMIT 10;',
            '',
          ].join('\n'),
        },
      },
      {
        id: 'ls-2',
        chapterTitle: 'Phần 2: MVCC & Concurrency Control',
        title: 'So sánh Pessimistic Lock (SELECT FOR UPDATE) & @Version',
        lessonSlug: 'transactions-isolation-locking',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Liên kết cách Hibernate ánh xạ Optimistic Locking sang câu lệnh UPDATE WHERE version.',
      },
    ],
  },
  {
    id: 'course-lang-devops',
    slug: 'lang-devops-cicd',
    category: 'LANGUAGE',
    visibility: 'CORE',
    title: 'Chuyên sâu Docker Multi-stage & GitHub Actions CI/CD',
    summary:
      'Thực hành viết Dockerfile multi-stage non-root, Docker Compose healthcheck và GitHub Actions pipeline kiểm thử với hadolint/actionlint.',
    targetRole: null,
    primaryLanguage: 'Docker & CI/CD',
    targetCompany: null,
    level: 'Junior -> Senior',
    estimatedHours: 9,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-community-devops',
    outcomes: [
      'Giảm kích thước Docker Image Spring Boot từ ~750MB xuống ~180MB bằng Multi-stage Build.',
      'Viết workflow GitHub Actions tự động test, lint, build và đẩy ảnh lên GHCR/AWS ECR.',
      'Phân biệt luồng chạy code trên Judge0 với môi trường terminal tương tác DevOps PTY.',
    ],
    lessons: [
      {
        id: 'ld-1',
        chapterTitle: 'Phần 1: Docker Multi-stage & Security',
        title: 'Tối ưu Layer Cache, Multi-stage Build & Non-root User',
        lessonSlug: 'docker-containerization',
        durationMinutes: 40,
        languageLabel: 'Dockerfile / Shell',
        judge0LanguageId: 93,
        summary: 'Viết Dockerfile chuẩn sản xuất và kiểm tra bảo mật bằng hadolint.',
        exercises: [
          {
            id: 'ld-1-ex1',
            title: 'Bài tập 1: Viết Dockerfile Multi-stage cho Spring Boot',
            summary: 'Tách stage builder JDK và stage runtime JRE Alpine kèm non-root USER.',
            durationMinutes: 25,
            languageLabel: 'Dockerfile / Shell',
            judge0LanguageId: 93,
            checklist: [
              'Có tối thiểu 2 lệnh FROM (builder và runtime image nhẹ)',
              'Sao chép build.gradle.kts / pom.xml trước src/ để tận dụng cache',
              'Thiết lập USER không phải root trước ENTRYPOINT',
            ],
            starterFilesOverride: {
              Dockerfile: [
                'FROM eclipse-temurin:21-jdk-alpine AS builder',
                'WORKDIR /workspace',
                'COPY build.gradle.kts settings.gradle.kts gradlew ./',
                'COPY gradle ./gradle',
                'COPY src ./src',
                'RUN ./gradlew bootJar --no-daemon',
                '',
                'FROM eclipse-temurin:21-jre-alpine',
                'RUN addgroup -S appgroup && adduser -S appuser -G appgroup',
                'USER appuser',
                'WORKDIR /app',
                'COPY --from=builder /workspace/build/libs/*.jar app.jar',
                'EXPOSE 8080',
                'ENTRYPOINT ["java", "-jar", "app.jar"]',
                '',
              ].join('\n'),
            },
          },
        ],
      },
      {
        id: 'ld-2',
        chapterTitle: 'Phần 2: GitHub Actions CI/CD & AWS',
        title: 'Pipeline Build, Test, Security Scan & Rolling Deploy',
        lessonSlug: 'ci-cd-aws-deployment',
        durationMinutes: 40,
        languageLabel: 'YAML / Shell',
        judge0LanguageId: 93,
        summary: 'Cấu hình ci.yml với Gradle cache, needs dependency và triển khai không gián đoạn.',
        starterFilesOverride: {
          '.github/workflows/ci.yml': [
            'name: CI Pipeline',
            'on:',
            '  push:',
            '    branches: [ main ]',
            'jobs:',
            '  backend-test:',
            '    runs-on: ubuntu-latest',
            '    steps:',
            '      - uses: actions/checkout@v4',
            '      - uses: actions/setup-java@v4',
            '        with:',
            '          java-version: "21"',
            '          distribution: "temurin"',
            '      - run: ./backend/gradlew -p ./backend test',
            '',
          ].join('\n'),
        },
      },
    ],
  },
  {
    id: 'course-co-vietfin',
    slug: 'company-vietfin-tech',
    category: 'COMPANY',
    visibility: 'COMPANY_PUBLIC',
    title: 'Lộ trình ôn thi VietFin Tech (Backend Microservices)',
    summary:
      'Ôn sát vòng phỏng vấn VietFin Tech: Service Discovery Eureka, OpenFeign FallbackFactory, Resilience4j và thiết kế giao dịch ổn định.',
    targetRole: 'Backend Engineer',
    primaryLanguage: 'Java 21',
    targetCompany: 'VietFin Tech',
    level: 'Middle',
    estimatedHours: 10,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    reviewedReason: 'Nội dung phù hợp và đã xác minh doanh nghiệp.',
    linkedQuestionBankId: 'bank-vietfin-java',
    outcomes: [
      'Hoàn thiện ProgressServiceClient kèm FallbackFactory đạt 100% test Judge0 của VietFin.',
      'Giải thích rành mạch Circuit Breaker Open / Half-Open / Closed và Bulkhead Isolation.',
      'Tránh lỗi N+1 khi truy vấn lịch sử bài nộp với Hibernate.',
    ],
    lessons: [
      {
        id: 'cv-1',
        chapterTitle: 'Vòng 1: Sẵn sàng Kiến trúc Dịch vụ',
        title: 'Spring Cloud OpenFeign + Eureka & Resilience4j FallbackFactory',
        lessonSlug: 'spring-boot-microservices',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Trực tiếp thực hành đúng cặp ProgressServiceClient và ProgressClientFallbackFactory.',
      },
      {
        id: 'cv-2',
        chapterTitle: 'Vòng 2: Hiệu năng Dữ liệu Tài chính',
        title: 'Tối ưu JPA Repository với JOIN FETCH & @BatchSize',
        lessonSlug: 'spring-data-jpa-hibernate',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Đảm bảo truy vấn bảng tổng hợp giao dịch không bị bùng nổ số lượng SELECT.',
      },
    ],
  },
  {
    id: 'course-co-cloudscale',
    slug: 'company-cloudscale-labs',
    category: 'COMPANY',
    visibility: 'COMPANY_PUBLIC',
    title: 'Lộ trình ôn thi CloudScale Labs (Frontend React/TS)',
    summary:
      'Chuẩn bị cho thử thách Live Coding của CloudScale Labs: Race Condition với AbortController, TypeScript Strict và tối ưu re-render.',
    targetRole: 'Frontend Engineer',
    primaryLanguage: 'TypeScript',
    targetCompany: 'CloudScale Labs',
    level: 'Junior -> Middle',
    estimatedHours: 8,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    reviewedReason: 'Nội dung phù hợp và đã xác minh doanh nghiệp.',
    linkedQuestionBankId: 'bank-cloudscale-react',
    outcomes: [
      'Cài đặt đúng useFetch<T> không bị request cũ ghi đè state mới khi đổi tab nhanh.',
      'Hiểu rõ React 18 Strict Mode chạy effect hai lần ở môi trường phát triển.',
      'Viết code TypeScript sạch, xử lý lỗi mạng tách biệt với AbortError.',
    ],
    lessons: [
      {
        id: 'cc-1',
        chapterTitle: 'Chặng 1: TypeScript Strict & Utility Types',
        title: 'TypeScript Strict, Generics & Utility Types',
        lessonSlug: 'javascript-typescript',
        durationMinutes: 35,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Thực hành TypeScript Strict và Generics trước khi làm thử thách CloudScale Labs.',
      },
      {
        id: 'cc-2',
        chapterTitle: 'Chặng 2: Live Coding useFetch & AbortController',
        title: 'Thiết kế useFetch<T> với AbortController & RAM Cache',
        lessonSlug: 'react-core',
        durationMinutes: 30,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Thực hành chính bài toán kiểm tra của CloudScale Labs trước khi bấm thi thử.',
      },
    ],
  },
  {
    id: 'course-co-novacommerce',
    slug: 'company-novacommerce-fresher',
    category: 'COMPANY',
    visibility: 'COMPANY_PUBLIC',
    title: 'Lộ trình Fresher Fullstack NovaCommerce (E-Commerce Bootcamp)',
    summary:
      'Khóa ôn tuyển dụng Fresher/Junior của NovaCommerce: Giỏ hàng REST API, quản lý tồn kho SQL Transaction và giao diện React.',
    targetRole: 'Fullstack Engineer',
    primaryLanguage: 'Java 21 / TypeScript',
    targetCompany: 'NovaCommerce',
    level: 'Fresher -> Junior',
    estimatedHours: 8,
    publishStatus: 'DRAFT',
    reviewStatus: 'PENDING_REVIEW',
    linkedQuestionBankId: 'bank-community-jpa',
    outcomes: [
      'Xử lý trừ tồn kho an toàn không âm bằng Transaction SQL.',
      'Hoàn thiện API giỏ hàng & checkout kết nối Frontend React.',
    ],
    lessons: [
      {
        id: 'cnc-1',
        chapterTitle: 'Chặng 1: Giao diện Giỏ hàng TypeScript',
        title: 'Quản lý State Giỏ hàng & Typed Fetch API',
        lessonSlug: 'javascript-typescript',
        durationMinutes: 35,
        languageLabel: 'TypeScript',
        judge0LanguageId: 94,
        summary: 'Đảm bảo đồng bộ giỏ hàng không sai lệch kiểu dữ liệu.',
      },
      {
        id: 'cnc-2',
        chapterTitle: 'Chặng 2: Transaction Trừ Tồn Kho An Toàn',
        title: 'SELECT FOR UPDATE chống Race Condition khi Checkout',
        lessonSlug: 'transactions-isolation-locking',
        durationMinutes: 40,
        languageLabel: 'PostgreSQL SQL',
        judge0LanguageId: 82,
        summary: 'Bài tập kiểm tra năng lực SQL Transaction của NovaCommerce.',
      },
    ],
  },
  {
    id: 'course-co-apexpay',
    slug: 'company-apexpay-securities',
    category: 'COMPANY',
    visibility: 'COMPANY_PRIVATE',
    title: 'Lộ trình ôn thi ApexPay Securities (Senior Backend High-Concurrency)',
    summary:
      'Chinh phục vòng sàng lọc Strict Mode của ApexPay: Idempotency Key, Locking giao dịch tài chính, Transactional Outbox và Saga Pattern.',
    targetRole: 'Senior Backend Engineer',
    primaryLanguage: 'Java 21',
    targetCompany: 'ApexPay Securities',
    level: 'Senior',
    estimatedHours: 14,
    publishStatus: 'PUBLISHED',
    reviewStatus: 'APPROVED',
    linkedQuestionBankId: 'bank-private-fintech',
    outcomes: [
      'Thiết kế tầng thanh toán IdempotentLedgerService chống trừ tiền hai lần khi timeout.',
      'Kết hợp Resilience4j Circuit Breaker với Saga / Outbox đảm bảo nhất quán cuối cùng.',
      'Sẵn sàng vượt qua vòng Strict Mode (ẩn đáp án) của ApexPay Securities.',
    ],
    lessons: [
      {
        id: 'ca-1',
        chapterTitle: 'Chuyên đề 1: Chống Trùng Giao dịch Tài chính',
        title: 'Idempotency Key & ConcurrentHashMap Guard trong Giao dịch',
        lessonSlug: 'spring-boot-microservices',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Thực hành xử lý key trùng lặp an toàn trong môi trường đa luồng.',
        starterFilesOverride: {
          'src/main/java/com/study/IdempotentLedgerService.java': [
            'package com.study;',
            '',
            'import java.util.Map;',
            'import java.util.concurrent.ConcurrentHashMap;',
            '',
            'public class IdempotentLedgerService {',
            '    private final Map<String, String> processedKeys = new ConcurrentHashMap<>();',
            '',
            '    public String executeTransfer(String idempotencyKey, long amount) {',
            '        return processedKeys.computeIfAbsent(idempotencyKey,',
            '            k -> "TX_SUCCESS_" + amount);',
            '    }',
            '}',
            '',
          ].join('\n'),
        },
      },
      {
        id: 'ca-2',
        chapterTitle: 'Chuyên đề 2: Khả năng Chịu lỗi Hệ thống Phân tán',
        title: 'Circuit Breaker Fallback, TimeLimiter & Bulkhead Isolation',
        lessonSlug: 'spring-boot-microservices',
        durationMinutes: 45,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Ngăn thread-pool cạn kiệt khi cổng thanh toán đối tác phản hồi chậm 3 giây.',
      },
      {
        id: 'ca-3',
        chapterTitle: 'Chuyên đề 3: Locking & Nhất quán Dữ liệu',
        title: 'JPA Entity Lifecycle, Dirty Checking & Chiến lược Locking',
        lessonSlug: 'spring-data-jpa-hibernate',
        durationMinutes: 40,
        languageLabel: 'Java 21',
        judge0LanguageId: 91,
        summary: 'Thiết kế Entity lưu sổ cái giao dịch an toàn khi cập nhật đồng thời.',
      },
    ],
  },
];

export const INITIAL_QUESTION_BANKS: QuestionBankPack[] = [
  {
    id: 'bank-vietfin-java',
    title: 'Thử thách Backend Java Microservices & Resilience4j',
    organization: 'VietFin Tech',
    visibility: 'PUBLIC_CHALLENGE',
    targetLevel: 'Middle',
    timeLimitMinutes: 35,
    passingScore: 80,
    languageLabel: 'Java 21',
    judge0LanguageId: 91,
    trackSlug: '2-backend',
    lessonSlug: 'spring-boot-microservices',
    mode: 'MIXED_FULL_LOOP',
    rubricWeights: { coding: 45, theory: 25, problemSolving: 20, communication: 10 },
    citationLabel: '2-Backend/Spring-Boot-Microservices.md',
    summary:
      'Đánh giá khả năng thiết kế OpenFeign client kết hợp Circuit Breaker Fallback và xử lý lỗi liên dịch vụ không gây sập dây chuyền.',
    initialQuestion:
      'Chào bạn, đây là vòng thử thách của VietFin Tech. Khi progress-service bị chậm hoặc ngắt kết nối đột ngột, hãy giải thích cách Resilience4j ngăn sập dây chuyền cho sandbox-service và hoàn thiện ProgressServiceClient trong Web IDE bên phải.',
    starterFiles: {
      'src/main/java/com/study/ProgressServiceClient.java': [
        'package com.study;',
        '',
        'import org.springframework.cloud.openfeign.FeignClient;',
        'import org.springframework.web.bind.annotation.*;',
        'import java.util.Map;',
        '',
        '@FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ProgressClientFallbackFactory.class)',
        'public interface ProgressServiceClient {',
        '    @PostMapping("/api/v1/users/me/progress/lessons/{lessonSlug}/record")',
        '    Map<String, Object> recordSubmissionProgress(',
        '        @PathVariable("lessonSlug") String lessonSlug,',
        '        @RequestBody Map<String, Object> payload',
        '    );',
        '}',
        '',
      ].join('\n'),
      'src/main/java/com/study/ProgressClientFallbackFactory.java': [
        'package com.study;',
        '',
        'import org.springframework.cloud.openfeign.FallbackFactory;',
        'import org.springframework.stereotype.Component;',
        'import java.util.Map;',
        '',
        '@Component',
        'public class ProgressClientFallbackFactory implements FallbackFactory<ProgressServiceClient> {',
        '    @Override',
        '    public ProgressServiceClient create(Throwable cause) {',
        '        return (lessonSlug, payload) -> Map.of(',
        '            "status", "FALLBACK_SAVED_LOCALLY",',
        '            "lessonSlug", lessonSlug',
        '        );',
        '    }',
        '}',
        '',
      ].join('\n'),
    },
  },
  {
    id: 'bank-cloudscale-react',
    title: 'Thử thách Frontend React Fiber & AbortController Cache',
    organization: 'CloudScale Labs',
    visibility: 'PUBLIC_CHALLENGE',
    targetLevel: 'Junior',
    timeLimitMinutes: 30,
    passingScore: 75,
    languageLabel: 'TypeScript',
    judge0LanguageId: 94,
    trackSlug: '1-frontend',
    lessonSlug: 'react-core',
    mode: 'LIVE_CODING',
    rubricWeights: { coding: 50, theory: 20, problemSolving: 20, communication: 10 },
    citationLabel: '1-Frontend/React-Core.md',
    summary:
      'Kiểm tra cách xử lý Race Condition khi chuyển tab nhanh trong React và thiết kế custom hook Generic useFetch<T> an toàn.',
    initialQuestion:
      'Chào bạn đến với CloudScale Labs. Khi người dùng bấm chuyển liên tục giữa 2 bài học, làm sao tránh request cũ ghi đè state của request mới? Hãy kiểm tra và hoàn thiện hook useFetch<T> ở Web IDE bên phải.',
    starterFiles: {
      'src/useFetch.ts': [
        'import { useEffect, useState } from "react";',
        '',
        'const apiCache: Record<string, unknown> = {};',
        '',
        'export function useFetch<T>(url: string) {',
        '  const [data, setData] = useState<T | null>(null);',
        '',
        '  useEffect(() => {',
        '    if (apiCache[url]) {',
        '      setData(apiCache[url] as T);',
        '      return;',
        '    }',
        '    const abortController = new AbortController();',
        '    fetch(url, { signal: abortController.signal })',
        '      .then((res) => res.json())',
        '      .then((json: T) => {',
        '        apiCache[url] = json;',
        '        setData(json);',
        '      });',
        '    return () => abortController.abort();',
        '  }, [url]);',
        '',
        '  return { data };',
        '}',
        '',
      ].join('\n'),
    },
  },
  {
    id: 'bank-community-jpa',
    title: 'Bộ đề JPA N+1 Select & Hibernate Fetch Optimization',
    organization: 'Cộng đồng Fullstack VN',
    visibility: 'COMMUNITY_PACK',
    targetLevel: 'Middle',
    timeLimitMinutes: 25,
    passingScore: 70,
    languageLabel: 'Java 21',
    judge0LanguageId: 91,
    trackSlug: '2-backend',
    lessonSlug: 'spring-data-jpa-hibernate',
    mode: 'MIXED_FULL_LOOP',
    rubricWeights: { coding: 40, theory: 30, problemSolving: 20, communication: 10 },
    citationLabel: '2-Backend/Spring-Data-JPA-Hibernate.md',
    summary:
      'Tổng hợp các câu hỏi phỏng vấn thực chiến về LazyInitializationException, JOIN FETCH với phân trang và @BatchSize.',
    initialQuestion:
      'Trong một màn hình hiển thị 20 khóa học cùng danh sách bài học con, vì sao Hibernate sinh ra 21 câu SQL và cách kết hợp @BatchSize với JOIN FETCH khắc phục ra sao?',
    starterFiles: {
      'src/main/java/com/study/CourseJpaRepository.java': [
        'package com.study;',
        '',
        'import org.springframework.data.jpa.repository.JpaRepository;',
        'import org.springframework.data.jpa.repository.Query;',
        'import java.util.Optional;',
        '',
        'public interface CourseJpaRepository extends JpaRepository<CourseEntity, String> {',
        '    @Query("SELECT DISTINCT c FROM CourseEntity c LEFT JOIN FETCH c.lessons WHERE c.slug = :slug")',
        '    Optional<CourseEntity> findDetailedBySlug(String slug);',
        '}',
        '',
      ].join('\n'),
    },
  },
  {
    id: 'bank-community-sql',
    title: 'Bộ đề PostgreSQL Indexing, MVCC & Isolation Levels',
    organization: 'Cộng đồng DBA & Backend',
    visibility: 'COMMUNITY_PACK',
    targetLevel: 'Senior',
    timeLimitMinutes: 30,
    passingScore: 75,
    languageLabel: 'PostgreSQL SQL',
    judge0LanguageId: 82,
    trackSlug: '3-database',
    lessonSlug: 'spring-data-jpa-hibernate',
    mode: 'THEORY_QA',
    rubricWeights: { coding: 30, theory: 35, problemSolving: 25, communication: 10 },
    citationLabel: '3-Database/Transactions-Isolation-Locking.md',
    summary:
      'Phân biệt Read Committed với Repeatable Read trên PostgreSQL, cơ chế Gap Lock/SSI và đọc kế hoạch EXPLAIN ANALYZE.',
    initialQuestion:
      'Khi hai giao dịch đồng thời trừ số dư ví người dùng, lựa chọn giữa Pessimistic Lock (SELECT FOR UPDATE) và Optimistic Lock (@Version) phụ thuộc vào những yếu tố tải nào?',
    starterFiles: {
      'queries/optimize_index.sql': [
        '-- Kiểm tra truy vấn tìm các phiên phỏng vấn gần nhất của người dùng',
        'CREATE INDEX IF NOT EXISTS idx_interview_user_started',
        '  ON interview.interview_sessions (user_id, started_at DESC);',
        '',
        'EXPLAIN ANALYZE',
        'SELECT id, mode, target_level, started_at',
        'FROM interview.interview_sessions',
        'WHERE user_id = current_setting(\'app.user_id\', true)',
        'ORDER BY started_at DESC',
        'LIMIT 10;',
        '',
      ].join('\n'),
    },
  },
  {
    id: 'bank-community-devops',
    title: 'Bộ đề Docker Multi-stage, Nginx & GitHub Actions CI/CD',
    organization: 'Cộng đồng DevOps VN',
    visibility: 'COMMUNITY_PACK',
    targetLevel: 'Middle',
    timeLimitMinutes: 30,
    passingScore: 75,
    languageLabel: 'Dockerfile & YAML',
    judge0LanguageId: 93,
    trackSlug: '6-devops',
    lessonSlug: 'docker-containerization',
    mode: 'MIXED_FULL_LOOP',
    rubricWeights: { coding: 40, theory: 30, problemSolving: 20, communication: 10 },
    citationLabel: '6-DevOps/Docker-Containerization.md',
    summary:
      'Thực hành viết Dockerfile multi-stage an toàn non-root, giải thích Namespaces/cgroups và quy trình CI/CD dùng OIDC.',
    initialQuestion:
      'Trong môi trường CI/CD, tại sao cần tách giai đoạn builder và runtime trong Dockerfile, và làm thế nào sử dụng OIDC thay cho AWS Secret Key tĩnh?',
    starterFiles: {
      Dockerfile: [
        'FROM eclipse-temurin:21-jdk-alpine AS builder',
        'WORKDIR /build',
        'COPY pom.xml .',
        'RUN mvn dependency:go-offline -B',
        'COPY src ./src',
        'RUN mvn package -DskipTests',
        '',
        'FROM eclipse-temurin:21-jre-alpine',
        'RUN adduser -D appuser',
        'USER appuser',
        'COPY --from=builder /build/target/*.jar app.jar',
        'ENTRYPOINT ["java", "-jar", "app.jar"]',
        '',
      ].join('\n'),
    },
  },
  {
    id: 'bank-private-fintech',
    title: 'Vòng Sàng Lọc Backend Java Senior (Riêng tư)',
    organization: 'ApexPay Securities',
    visibility: 'PRIVATE_INVITE',
    inviteCode: 'INV-FINTECH-2026',
    targetLevel: 'Senior',
    timeLimitMinutes: 40,
    passingScore: 80,
    languageLabel: 'Java 21',
    judge0LanguageId: 91,
    trackSlug: '4-system-design',
    lessonSlug: 'spring-boot-microservices',
    mode: 'MIXED_FULL_LOOP',
    rubricWeights: { coding: 45, theory: 20, problemSolving: 25, communication: 10 },
    citationLabel: '4-System-Design/Microservices-Master-Guide.md',
    summary:
      'Đề sàng lọc nội bộ gồm Idempotency Key cho thanh toán, Resilience4j Fallback và Live Coding kiểm soát lỗi đồng thời.',
    initialQuestion:
      'Đây là vòng sàng lọc riêng tư của ApexPay Securities (Strict Mode). Hãy trình bày cách kết hợp Idempotency Key và Circuit Breaker Fallback để tránh trừ tiền hai lần khi gateway bị timeout.',
    starterFiles: {
      'src/main/java/com/study/IdempotentLedgerService.java': [
        'package com.study;',
        '',
        'import java.util.Map;',
        'import java.util.concurrent.ConcurrentHashMap;',
        '',
        'public class IdempotentLedgerService {',
        '    private final Map<String, String> processedKeys = new ConcurrentHashMap<>();',
        '',
        '    public String executeTransfer(String idempotencyKey, long amount) {',
        '        return processedKeys.computeIfAbsent(idempotencyKey,',
        '            k -> "TX_SUCCESS_" + amount);',
        '    }',
        '}',
        '',
      ].join('\n'),
    },
  },
  {
    id: 'bank-private-vietfin-senior',
    title: 'Vòng Sàng Lọc Tech Lead Java & Kafka Outbox',
    organization: 'VietFin Tech',
    visibility: 'PRIVATE_INVITE',
    inviteCode: 'INV-VIETFIN-SENIOR',
    targetLevel: 'Senior',
    timeLimitMinutes: 45,
    passingScore: 82,
    languageLabel: 'Java 21',
    judge0LanguageId: 91,
    trackSlug: '4-system-design',
    lessonSlug: 'microservices-master-guide',
    mode: 'SYSTEM_DESIGN',
    rubricWeights: { coding: 40, theory: 25, problemSolving: 25, communication: 10 },
    citationLabel: '4-System-Design/Microservices-Master-Guide.md',
    summary:
      'Đánh giá thiết kế Transactional Outbox kết hợp Kafka Partition Ordering và Circuit Breaker khi giao dịch ngân hàng tăng đột biến.',
    initialQuestion:
      'Đây là vòng sàng lọc Tech Lead riêng tư của VietFin Tech. Khi service đơn hàng vừa lưu DB PostgreSQL vừa bắn event sang Kafka, làm sao tránh lỗi Dual-Write nếu Kafka broker mất kết nối ngay sau khi commit DB?',
    starterFiles: {
      'src/main/java/com/study/OutboxRelayService.java': [
        'package com.study;',
        '',
        'import java.util.List;',
        '',
        'public class OutboxRelayService {',
        '    public int relayPendingEvents(List<String> outboxRows) {',
        '        return outboxRows == null ? 0 : outboxRows.size();',
        '    }',
        '}',
        '',
      ].join('\n'),
    },
  },
];

export const INITIAL_RECRUITER_CANDIDATES: RecruiterCandidateRow[] = [
  {
    id: 'cand-1',
    fullName: 'Trần Minh Khôi',
    email: 'khoi.tran@example.dev',
    packId: 'bank-private-fintech',
    packTitle: 'Vòng Sàng Lọc Backend Java Senior',
    channel: 'PRIVATE_INVITE',
    overallScore: 91,
    judge0Passed: 5,
    judge0Total: 5,
    tabSwitches: 0,
    hrStage: 'Mời vòng Tech Lead',
    submittedAt: '10/12/2026 07:15',
    summary:
      'Xử lý trọn vẹn Hidden Test cases Judge0 trong 142ms, giải thích rõ Outbox Pattern kết hợp Idempotency Key.',
  },
  {
    id: 'cand-2',
    fullName: 'Lê Thảo Nguyên',
    email: 'nguyen.le@example.dev',
    packId: 'bank-vietfin-java',
    packTitle: 'Thử thách Backend Java Microservices',
    channel: 'PUBLIC_CHALLENGE',
    overallScore: 84,
    judge0Passed: 4,
    judge0Total: 5,
    tabSwitches: 1,
    hrStage: 'Danh sách ngắn',
    submittedAt: '09/12/2026 21:40',
    summary:
      'Nắm chắc OpenFeign FallbackFactory và @RefreshScope, cần bổ sung thêm cấu hình bulkhead timeout.',
  },
  {
    id: 'cand-3',
    fullName: 'Phạm Quốc Bảo',
    email: 'bao.pham@example.dev',
    packId: 'bank-cloudscale-react',
    packTitle: 'Thử thách Frontend React Fiber',
    channel: 'PUBLIC_CHALLENGE',
    overallScore: 78,
    judge0Passed: 4,
    judge0Total: 5,
    tabSwitches: 0,
    hrStage: 'Đã nộp',
    submittedAt: '09/12/2026 16:05',
    summary:
      'Cài đặt đúng AbortController cleanup trong useEffect, chưa xử lý lỗi JSON parse khi server trả non-200.',
  },
  {
    id: 'cand-4',
    fullName: 'Đỗ Hải Đăng',
    email: 'dang.do@example.dev',
    packId: 'bank-private-fintech',
    packTitle: 'Vòng Sàng Lọc Backend Java Senior',
    channel: 'PRIVATE_INVITE',
    overallScore: 59,
    judge0Passed: 2,
    judge0Total: 5,
    tabSwitches: 6,
    hrStage: 'Từ chối',
    submittedAt: '08/12/2026 19:22',
    summary:
      'Code gặp Wrong Answer trên test case race condition đồng thời; chuyển tab 6 lần trong phiên Strict Mode.',
  },
];

export const SKILL_RADAR_STATS: SkillTrackStat[] = [
  {
    slug: '1-frontend',
    label: 'Frontend',
    lessonSlug: 'react-core',
    mastery: 84,
    completedLessons: 2,
    totalLessons: 2,
  },
  {
    slug: '2-backend',
    label: 'Backend',
    lessonSlug: 'spring-boot-microservices',
    mastery: 88,
    completedLessons: 3,
    totalLessons: 4,
  },
  {
    slug: '3-database',
    label: 'Database',
    lessonSlug: 'transactions-isolation-locking',
    mastery: 72,
    completedLessons: 1,
    totalLessons: 2,
  },
  {
    slug: '4-system-design',
    label: 'System Design',
    lessonSlug: 'microservices-master-guide',
    mastery: 66,
    completedLessons: 1,
    totalLessons: 2,
  },
  {
    slug: '5-agile-scrum',
    label: 'Agile & Scrum',
    lessonSlug: 'agile-scrum-framework',
    mastery: 78,
    completedLessons: 1,
    totalLessons: 1,
  },
  {
    slug: '6-devops',
    label: 'DevOps',
    lessonSlug: 'docker-containerization',
    mastery: 74,
    completedLessons: 2,
    totalLessons: 3,
  },
  {
    slug: '7-ai-integration',
    label: 'AI & RAG',
    lessonSlug: 'ai-integration-foundation',
    mastery: 69,
    completedLessons: 1,
    totalLessons: 1,
  },
];

export const INITIAL_INTERVIEW_HISTORY: InterviewHistoryItem[] = [
  {
    id: 'hist-1',
    title: 'Spring Boot Microservices & Resilience4j',
    mode: 'Live Coding + Theory',
    level: 'Middle',
    score: 86,
    recommendation: 'Hire',
    dateLabel: '09/12/2026',
  },
  {
    id: 'hist-2',
    title: 'React Core Fiber & Race Condition',
    mode: 'Live Coding',
    level: 'Junior',
    score: 82,
    recommendation: 'Hire',
    dateLabel: '08/12/2026',
  },
  {
    id: 'hist-3',
    title: 'Database Transactions & MVCC Locking',
    mode: 'Theory QA',
    level: 'Middle',
    score: 71,
    recommendation: 'Lean Hire',
    dateLabel: '07/12/2026',
  },
];

export function simulateJudge0Run(
  files: Record<string, string>,
  activeFile: string,
  languageId: number,
  stdinText: string
): Judge0RunReport {
  const code = files[activeFile] || Object.values(files).join('\n');
  const trimmed = code.trim();

  if (!trimmed) {
    return {
      statusId: 6,
      statusLabel: 'Compilation Error',
      timeMs: 0,
      memoryKb: 0,
      stdout: '',
      stderr: '',
      compileOutput: `${activeFile}:1: error: file hiện đang trống, không có mã nguồn để biên dịch.`,
      passedCases: 0,
      totalCases: 4,
    };
  }

  // Kiểm tra lỗi cú pháp cơ bản để phản hồi thật khi người dùng thử gõ sai ngoặc
  const openBraces = (trimmed.match(/\{/g) || []).length;
  const closeBraces = (trimmed.match(/\}/g) || []).length;
  if (openBraces !== closeBraces && languageId !== 82) {
    return {
      statusId: 6,
      statusLabel: 'Compilation Error',
      timeMs: 0,
      memoryKb: 0,
      stdout: '',
      stderr: '',
      compileOutput: `${activeFile}: error: unbalanced braces '{' (${openBraces}) và '}' (${closeBraces})`,
      passedCases: 0,
      totalCases: 4,
    };
  }

  const allCode = Object.values(files).join('\n');
  const hasRichSolution =
    allCode.includes('FallbackFactory') ||
    allCode.includes('AbortController') ||
    allCode.includes('JOIN FETCH') ||
    allCode.includes('ConcurrentHashMap') ||
    allCode.includes('EXPLAIN') ||
    allCode.includes('BaseRepository') ||
    allCode.includes('ENTRYPOINT') ||
    allCode.includes('runs-on:') ||
    trimmed.length >= 60;

  if (!hasRichSolution) {
    return {
      statusId: 4,
      statusLabel: 'Wrong Answer',
      timeMs: 118,
      memoryKb: 34120,
      stdout: `Input: ${stdinText || '(default)'}\nActual output: incomplete implementation`,
      stderr: '',
      compileOutput: '',
      passedCases: 2,
      totalCases: 4,
    };
  }

  const langMeta = JUDGE0_LANGUAGES.find((l) => l.id === languageId) || JUDGE0_LANGUAGES[0];
  return {
    statusId: 3,
    statusLabel: 'Accepted',
    timeMs: languageId === 91 ? 142 : languageId === 94 ? 86 : 64,
    memoryKb: languageId === 91 ? 41280 : 28640,
    stdout: [
      `[Judge0 CE Sandbox] Compiled with ${langMeta.label}`,
      stdinText ? `stdin: ${stdinText}` : 'stdin: (suite 4 test cases)',
      '  PASS Public Case #1: Contract & happy path (32ms)',
      '  PASS Public Case #2: Cache / Fallback behavior (28ms)',
      '  PASS Hidden Case #3: Concurrency & timeout guard (44ms)',
      '  PASS Hidden Case #4: Null / empty edge payload (38ms)',
      'All 4/4 test cases passed.',
    ].join('\n'),
    stderr: '',
    compileOutput: '',
    passedCases: 4,
    totalCases: 4,
  };
}

export function generateAiFollowUp(params: {
  trackSlug: string;
  level: TargetLevelKind;
  mode: InterviewModeKind;
  turnCount: number;
  userAnswer: string;
  judge0Report?: Judge0RunReport | null;
}): { reply: string; citationSlug: string; citationLabel: string } {
  const answerLower = params.userAnswer.toLowerCase();

  if (params.judge0Report) {
    if (params.judge0Report.statusId === 6) {
      return {
        reply: `Mình vừa chạy @Tool execute_code_with_judge0 nhưng gặp Compilation Error:\n${params.judge0Report.compileOutput}\n\nBạn hãy sửa lỗi ngoặc/cú pháp trong Web IDE bên phải rồi bấm "Nhờ AI chấm code IDE" lại nhé.`,
        citationSlug: 'spring-boot-microservices',
        citationLabel: '2-Backend/Spring-Boot-Microservices.md',
      };
    }

    if (params.judge0Report.statusId === 3) {
      return {
        reply: `Judge0 xác nhận Accepted (${params.judge0Report.passedCases}/${params.judge0Report.totalCases} test cases trong ${params.judge0Report.timeMs}ms, ${Math.round(params.judge0Report.memoryKb / 1024)}MB).\n\nCâu hỏi đào sâu (${params.level}): Nếu lưu lượng tăng lên 10,000 request/giây và service đích phản hồi chậm 3 giây, tại sao chỉ dùng Fallback là chưa đủ mà cần kết hợp Bulkhead hoặc Thread Pool Isolation?`,
        citationSlug:
          params.trackSlug === '1-frontend' ? 'react-core' : 'spring-boot-microservices',
        citationLabel:
          params.trackSlug === '1-frontend'
            ? '1-Frontend/React-Core.md'
            : '2-Backend/Spring-Boot-Microservices.md',
      };
    }
  }

  if (params.turnCount === 0) {
    if (answerLower.includes('fallback') || answerLower.includes('circuit')) {
      return {
        reply:
          'Hướng tiếp cận Circuit Breaker rất đúng. Tuy nhiên ở trạng thái Half-Open, làm thế nào hệ thống quyết định đóng mạch trở lại mà không làm quá tải service vừa mới hồi phục?',
        citationSlug: 'spring-boot-microservices',
        citationLabel: '2-Backend/Spring-Boot-Microservices.md § Resilience4j',
      };
    }
    if (answerLower.includes('abort') || answerLower.includes('race')) {
      return {
        reply:
          'Chuẩn xác về AbortController cleanup trong useEffect. Nhưng với React 18 Strict Mode chạy effect hai lần ở dev, cache đồng bộ `apiCache[url]` cần lưu ý thêm cơ chế TTL hoặc invalidation nào khi dữ liệu bị mutate?',
        citationSlug: 'react-core',
        citationLabel: '1-Frontend/React-Core.md § Fiber & Hooks',
      };
    }
    return {
      reply:
        'Câu trả lời nêu được ý tổng quan, nhưng vẫn thiếu chi tiết cơ chế xử lý lỗi ở biên (edge cases) và đánh đổi hiệu năng. Bạn hãy thử cụ thể hóa bằng cách chỉ rõ cấu trúc code trong Web IDE hoặc trình bày lại trade-off chính?',
      citationSlug:
        params.trackSlug === '1-frontend' ? 'react-core' : 'spring-data-jpa-hibernate',
      citationLabel:
        params.trackSlug === '1-frontend'
          ? '1-Frontend/React-Core.md'
          : '2-Backend/Spring-Data-JPA-Hibernate.md',
    };
  }

  return {
    reply:
      'Mình đã ghi nhận lập luận của bạn về phần trade-off và mở rộng. Nếu bạn đã sẵn sàng xem bảng điểm Rubric chi tiết và danh sách Knowledge Gaps, hãy nhấn "Kết thúc và chấm điểm".',
    citationSlug: 'spring-boot-microservices',
    citationLabel: '4-System-Design/Microservices-Master-Guide.md',
  };
}

export function generateStructuredScorecard(params: {
  turnCount: number;
  judge0Report: Judge0RunReport | null;
  trackSlug: string;
}): StructuredScorecard {
  const codePassed = params.judge0Report?.statusId === 3;
  const baseCoding = codePassed ? 9 : params.judge0Report ? 6 : 7;
  const depthBonus = Math.min(2, params.turnCount);
  const accuracy = Math.min(10, 7 + depthBonus);
  const internals = Math.min(10, 6 + depthBonus);
  const problemSolving = codePassed ? 9 : 7;
  const communication = Math.min(10, 7 + (params.turnCount > 0 ? 1 : 0));

  const overallScore = Math.round(
    ((accuracy + internals + problemSolving + baseCoding + communication) / 50) * 100
  );
  const recommendation: StructuredScorecard['recommendation'] =
    overallScore >= 85
      ? 'Strong Hire'
      : overallScore >= 75
        ? 'Hire'
        : overallScore >= 65
          ? 'Lean Hire'
          : 'Needs Improvement';

  const gapLesson =
    params.trackSlug === '1-frontend' ? 'react-core' : 'spring-data-jpa-hibernate';

  return {
    overallScore,
    recommendation,
    rubric: [
      {
        name: 'Độ chính xác kiến thức (Technical Accuracy)',
        score: accuracy,
        maxScore: 10,
        comment: 'Trình bày đúng bản chất giao thức, vòng đời và ngữ nghĩa REST/React.',
      },
      {
        name: 'Chiều sâu bản chất (Internals & Depth)',
        score: internals,
        maxScore: 10,
        comment: 'Cần đào sâu thêm cơ chế Half-Open, Thread Isolation và Memory Leak guard.',
      },
      {
        name: 'Tư duy Trade-offs & Scalability',
        score: problemSolving,
        maxScore: 10,
        comment: 'Phân tích được điểm nghẽn khi tải tăng cao và chiến lược Fallback an toàn.',
      },
      {
        name: 'Chất lượng Code & Judge0 Execution',
        score: baseCoding,
        maxScore: 10,
        comment: codePassed
          ? `Pass ${params.judge0Report?.passedCases}/${params.judge0Report?.totalCases} test cases qua Judge0 (${params.judge0Report?.timeMs}ms).`
          : 'Chưa chạy qua toàn bộ Hidden Test Cases trên Judge0 Sandbox.',
      },
      {
        name: 'Diễn đạt có cấu trúc (Communication)',
        score: communication,
        maxScore: 10,
        comment: 'Trình bày mạch lạc, trả lời đi thẳng vào trọng tâm câu hỏi follow-up.',
      },
    ],
    knowledgeGaps: [
      {
        topic: 'Bulkhead Pattern & Half-Open Recovery trong Resilience4j',
        lessonSlug: 'spring-boot-microservices',
        sourcePath: '2-Backend/Spring-Boot-Microservices.md',
        advice: 'Ôn lại cách tách thread-pool / semaphore bulkhead khi một service hạ tầng chậm.',
      },
      {
        topic: 'Tối ưu JPA N+1 với JOIN FETCH + @BatchSize kết hợp phân trang',
        lessonSlug: gapLesson,
        sourcePath:
          gapLesson === 'react-core'
            ? '1-Frontend/React-Core.md'
            : '2-Backend/Spring-Data-JPA-Hibernate.md',
        advice: 'Kiểm tra lại tránh in-memory pagination khi JOIN FETCH quan hệ @OneToMany.',
      },
    ],
    weakFlashcards: [
      {
        id: `fc-ai-${Date.now()}-1`,
        lessonSlug: 'spring-boot-microservices',
        frontQuestion:
          'Vì sao chỉ dùng Fallback không đủ để chống sập dây chuyền khi service đích chậm, cần kết hợp mẫu thiết kế nào?',
        backAnswer:
          'Cần kết hợp TimeLimiter (timeout chặt), CircuitBreaker (ngắt nhanh ở trạng thái Open) và Bulkhead (giới hạn thread/semaphore đồng thời cho từng dependency).',
        nextReviewDate: '2026-12-11',
        intervalDays: 1,
      },
      {
        id: `fc-ai-${Date.now()}-2`,
        lessonSlug: gapLesson,
        frontQuestion:
          'Khi @Tool của AI đọc code Web IDE và chạy Judge0, 3 guardrails bắt buộc phải có là gì?',
        backAnswer:
          '1) Kiểm tra quyền sở hữu sessionId/userId; 2) Giới hạn cpu/memory Judge0 + tắt mạng ngoài; 3) Giới hạn maxToolSteps và tách dữ liệu ứng viên khỏi system prompt.',
        nextReviewDate: '2026-12-11',
        intervalDays: 1,
      },
    ],
  };
}
