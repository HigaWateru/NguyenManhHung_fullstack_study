import { STUDY_COURSES } from '../../data/demoData';
import { FALLBACK_LESSONS } from '../../services/apiClient';
import type {
  AdminAuditLogRecord,
  AdminCompanyRecord,
  AdminCourseRecord,
  AdminExerciseRecord,
  AdminHiringProfileRecord,
  AdminLessonRecord,
  AdminUserRecord,
  ExecutionEngine,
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

function buildAdminLessonsFromCatalog(): AdminLessonRecord[] {
  const courseLinksBySlug = new Map<string, string[]>();
  const exercisesBySlug = new Map<string, AdminExerciseRecord[]>();

  for (const course of STUDY_COURSES) {
    const isSystemCourse = course.category !== 'COMPANY' && course.visibility === 'CORE';
    for (const lessonItem of course.lessons) {
      if (isSystemCourse) {
        const list = courseLinksBySlug.get(lessonItem.lessonSlug) || [];
        if (!list.includes(course.id)) {
          list.push(course.id);
        }
        courseLinksBySlug.set(lessonItem.lessonSlug, list);
      }

      if (lessonItem.exercises && lessonItem.exercises.length > 0 && !exercisesBySlug.has(lessonItem.lessonSlug)) {
        const mappedExercises: AdminExerciseRecord[] = lessonItem.exercises.map((ex) => {
          const isDevops =
            ex.executionMode === 'DEVOPS_PTY_SANDBOX' ||
            ex.languageLabel.toLowerCase().includes('dockerfile') ||
            ex.languageLabel.toLowerCase().includes('linux') ||
            ex.languageLabel.toLowerCase().includes('yaml');
          const engine: ExecutionEngine = isDevops ? 'DEVOPS_PTY_SANDBOX' : 'JUDGE0_EXECUTION';
          return {
            id: ex.id,
            title: ex.title,
            prompt: ex.summary,
            engine,
            judge0LanguageId: isDevops ? undefined : ex.judge0LanguageId,
            starterFiles: ex.starterFilesOverride || FALLBACK_LESSONS[lessonItem.lessonSlug]?.starterFiles || {},
            checklist: ex.checklist || FALLBACK_LESSONS[lessonItem.lessonSlug]?.labChecklist || [],
            verificationCommand: ex.linuxCommands?.[0],
          };
        });
        exercisesBySlug.set(lessonItem.lessonSlug, mappedExercises);
      }
    }
  }

  return Object.values(FALLBACK_LESSONS).map((lesson) => {
    const isDevopsTrack = lesson.courseSlug === '6-devops';
    const mappedExercises = exercisesBySlug.get(lesson.slug);
    const defaultLangId =
      lesson.labEnvironment === 'node-ts'
        ? 94
        : lesson.courseSlug === '3-database'
          ? 82
          : 91;

    const exercises: AdminExerciseRecord[] =
      mappedExercises && mappedExercises.length > 0
        ? mappedExercises
        : [
            {
              id: `ex-${lesson.slug}-1`,
              title: `Bài tập 1: Thực hành ${lesson.title}`,
              prompt: lesson.labChecklist[0] || `Hoàn thiện mã nguồn thực hành cho bài học ${lesson.title}.`,
              engine: isDevopsTrack ? 'DEVOPS_PTY_SANDBOX' : 'JUDGE0_EXECUTION',
              judge0LanguageId: isDevopsTrack ? undefined : defaultLangId,
              starterFiles: { ...lesson.starterFiles },
              checklist: [...lesson.labChecklist],
              verificationCommand: isDevopsTrack ? 'hadolint Dockerfile' : undefined,
            },
          ];

    return {
      id: lesson.id,
      slug: lesson.slug,
      trackLabel: lesson.courseSlug,
      title: lesson.title,
      contentSource: 'KB_SYNC',
      sourceFilePath: lesson.sourcePath,
      markdownContent: lesson.readingMarkdown,
      originalKbMarkdown: lesson.readingMarkdown,
      videoStatus: lesson.videoStatus === 'READY' ? 'READY' : 'COMING_SOON',
      videoUrl: lesson.videoUrl || '',
      exercises,
      quizzes: lesson.quizzes.map((q) => ({
        id: q.id,
        question: q.question,
        options: [...q.options],
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      })),
      linkedCourseIds: courseLinksBySlug.get(lesson.slug) || [],
      updatedAt: '2026-12-30 14:20',
    };
  });
}

export const INITIAL_ADMIN_LESSONS: AdminLessonRecord[] = buildAdminLessonsFromCatalog();

export const INITIAL_ADMIN_COURSES: AdminCourseRecord[] = STUDY_COURSES.map((course) => ({
  id: course.id,
  slug: course.slug,
  title: course.title,
  summary: course.summary,
  category: course.category,
  visibility: course.visibility,
  targetRole: course.targetRole || undefined,
  primaryLanguage: course.primaryLanguage,
  targetCompany: course.targetCompany || undefined,
  level: course.level,
  estimatedHours: course.estimatedHours,
  publishStatus: course.publishStatus || 'PUBLISHED',
  reviewStatus: course.reviewStatus || 'APPROVED',
  reviewedReason: course.reviewedReason,
  outcomes: [...course.outcomes],
  curriculum: course.lessons.map((item, idx) => {
    const matchedLesson = FALLBACK_LESSONS[item.lessonSlug];
    return {
      lessonId: matchedLesson?.id || item.id,
      lessonSlug: item.lessonSlug,
      lessonTitle: matchedLesson?.title || item.title,
      chapterTitle: item.chapterTitle,
      sortOrder: idx + 1,
    };
  }),
  updatedAt: course.id === 'course-co-novacommerce' ? '2026-12-30 14:20' : '2026-12-12 09:00',
}));

export const INITIAL_AUDIT_LOGS: AdminAuditLogRecord[] = [
  {
    id: 'aud-105',
    actorEmail: 'admin@fullstack.local',
    actorName: 'Lê Quốc Quản',
    action: 'LESSON_MARKED_ADMIN_MANAGED',
    targetType: 'LESSON',
    targetLabel: 'react-core',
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
    targetLabel: 'role-backend-java',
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
