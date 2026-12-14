export type AuthRole = 'ROLE_LEARNER' | 'ROLE_RECRUITER' | 'ROLE_ADMIN';

export type AuthProviderKind = 'LOCAL' | 'GOOGLE' | 'GITHUB';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  avatarUrl?: string | null;
  headline?: string | null;
  bio?: string | null;
  companyName?: string | null;
  roles: AuthRole[];
  providers: AuthProviderKind[];
}

export interface AuthTokenResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresInSeconds: number;
  user: AuthUser;
}

export interface ProblemDetailError {
  type?: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
}

export type UserAccountStatus = 'ACTIVE' | 'LOCKED' | 'DISABLED';

export interface AdminUserRecord {
  id: string;
  email: string;
  fullName: string;
  headline: string;
  companyName?: string | null;
  role: AuthRole;
  status: UserAccountStatus;
  failedLoginAttempts: number;
  providers: AuthProviderKind[];
  onboardingSummary: string;
  activeSessions: number;
  lastLoginAt: string;
  createdAt: string;
}

export type CompanyVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED';

export interface AdminCompanyRecord {
  id: string;
  name: string;
  domain: string;
  ownerEmail: string;
  ownerName: string;
  verificationStatus: CompanyVerificationStatus;
  publicCourseCount: number;
  questionBankCount: number;
  submittedAt: string;
  reviewedReason?: string;
}

export type CoursePublishStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
export type CourseVisibility = 'CORE' | 'COMPANY_PUBLIC' | 'COMPANY_PRIVATE';
export type CourseCategory = 'ROLE' | 'LANGUAGE' | 'COMPANY';
export type TargetLevel = 'Fresher' | 'Junior' | 'Middle' | 'Senior';

export interface CourseCurriculumItem {
  lessonId: string;
  lessonSlug: string;
  lessonTitle: string;
  chapterTitle: string;
  sortOrder: number;
}

export interface AdminCourseRecord {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: CourseCategory;
  visibility: CourseVisibility;
  targetRole?: string;
  primaryLanguage?: string;
  targetCompany?: string;
  level: TargetLevel;
  estimatedHours: number;
  publishStatus: CoursePublishStatus;
  outcomes: string[];
  curriculum: CourseCurriculumItem[];
  updatedAt: string;
}

export type ContentSource = 'KB_SYNC' | 'ADMIN_MANAGED';
export type VideoStatus = 'COMING_SOON' | 'READY';
export type ExecutionEngine = 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX';

export interface AdminExerciseRecord {
  id: string;
  title: string;
  prompt: string;
  engine: ExecutionEngine;
  judge0LanguageId?: number;
  starterFiles: Record<string, string>;
  checklist: string[];
  verificationCommand?: string;
}

export interface AdminQuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface AdminLessonRecord {
  id: string;
  slug: string;
  trackLabel: string;
  title: string;
  contentSource: ContentSource;
  sourceFilePath: string;
  markdownContent: string;
  originalKbMarkdown: string;
  videoStatus: VideoStatus;
  videoUrl: string;
  exercises: AdminExerciseRecord[];
  quizzes: AdminQuizQuestion[];
  updatedAt: string;
}

export interface AdminAuditLogRecord {
  id: string;
  actorEmail: string;
  actorName: string;
  action: string;
  targetType: 'USER' | 'COMPANY' | 'COURSE' | 'LESSON' | 'KNOWLEDGE_SYNC';
  targetLabel: string;
  reason: string;
  beforeSnapshot: Record<string, unknown>;
  afterSnapshot: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
}

export type AdminSectionId =
  | 'dashboard'
  | 'users'
  | 'companies'
  | 'courses'
  | 'studio'
  | 'audit';
