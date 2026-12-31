import { authService, getAccessToken } from '../../services/authService';
import type { AuthProviderKind, AuthRole } from '../../types/auth';
import type {
  AdminAuditLogRecord,
  AdminCompanyRecord,
  AdminCourseRecord,
  AdminHiringProfileRecord,
  AdminLessonRecord,
  AdminUserRecord,
  CompanyVerificationStatus,
  CoursePublishStatus,
  CourseReviewStatus,
  HiringProfileApprovalStatus,
  TargetLevel,
  UserAccountStatus,
} from '../types/admin';

const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_GATEWAY_URL ||
  'http://localhost:8080'
).replace(/\/$/, '');

interface RawAdminUserDto {
  id: string;
  email: string;
  fullName: string;
  headline: string;
  role: AuthRole;
  status: UserAccountStatus;
  companyName?: string | null;
  failedLoginAttempts: number;
  activeSessions: number;
  oauthProviders: string[];
  onboardingTargetRole?: string | null;
  onboardingLevel?: string | null;
  lastLoginAt?: string | null;
  createdAt: string;
}

interface RawAdminCompanyDto {
  id: string;
  name: string;
  domain: string;
  ownerEmail: string;
  ownerName: string;
  verificationStatus: CompanyVerificationStatus;
  createdAt: string;
  reviewedReason?: string | null;
}

interface RawAdminHiringProfileDto {
  id: string;
  companyId: string;
  companyName: string;
  companyDomain?: string | null;
  positionTitle: string;
  targetLevel: TargetLevel;
  minPassScore: number;
  weights: {
    fundamentals: number;
    systemDesign: number;
    coding: number;
    problemSolving: number;
    communication: number;
  };
  mustHaveSkills: string[];
  niceToHaveSkills: string[];
  approvalStatus: HiringProfileApprovalStatus;
  submittedByEmail: string;
  submittedAt: string;
  reviewedReason?: string | null;
}

interface RawKnowledgeSyncResponse {
  addedCount: number;
  updatedCount: number;
  unchangedCount: number;
  skippedAdminManagedCount: number;
}

function formatIsoDisplay(raw?: string | null): string {
  if (!raw) return 'Chưa có';
  const normalized = raw.replace('T', ' ');
  return normalized.length >= 19 ? normalized.slice(0, 19) : normalized;
}

function mapUser(raw: RawAdminUserDto): AdminUserRecord {
  const providers: AuthProviderKind[] = (raw.oauthProviders || []).map((p) => {
    const up = p.toUpperCase();
    if (up === 'GOOGLE' || up === 'GITHUB') return up;
    return 'LOCAL';
  });
  const onboardingSummary =
    raw.onboardingTargetRole && raw.onboardingLevel
      ? `${raw.onboardingTargetRole} (${raw.onboardingLevel})`
      : raw.onboardingTargetRole || raw.onboardingLevel || 'Chưa thiết lập';
  return {
    id: raw.id,
    email: raw.email,
    fullName: raw.fullName,
    headline: raw.headline || '',
    companyName: raw.companyName || null,
    role: raw.role,
    status: raw.status,
    failedLoginAttempts: raw.failedLoginAttempts ?? 0,
    providers: providers.length > 0 ? providers : ['LOCAL'],
    onboardingSummary,
    activeSessions: raw.activeSessions ?? 0,
    lastLoginAt: formatIsoDisplay(raw.lastLoginAt),
    createdAt: formatIsoDisplay(raw.createdAt),
  };
}

function mapCompany(raw: RawAdminCompanyDto): AdminCompanyRecord {
  return {
    id: raw.id,
    name: raw.name,
    domain: raw.domain,
    ownerEmail: raw.ownerEmail,
    ownerName: raw.ownerName,
    verificationStatus: raw.verificationStatus,
    publicCourseCount: 0,
    questionBankCount: 0,
    submittedAt: formatIsoDisplay(raw.createdAt),
    reviewedReason: raw.reviewedReason || undefined,
  };
}

function mapHiringProfile(raw: RawAdminHiringProfileDto): AdminHiringProfileRecord {
  return {
    id: raw.id,
    companyId: raw.companyId,
    companyName: raw.companyName,
    positionTitle: raw.positionTitle,
    targetLevel: raw.targetLevel,
    minPassScore: raw.minPassScore,
    weights: raw.weights,
    mustHaveSkills: raw.mustHaveSkills || [],
    niceToHaveSkills: raw.niceToHaveSkills || [],
    approvalStatus: raw.approvalStatus,
    submittedByEmail: raw.submittedByEmail,
    submittedAt: formatIsoDisplay(raw.submittedAt),
    reviewedReason: raw.reviewedReason || undefined,
  };
}

function mapCourse(raw: AdminCourseRecord): AdminCourseRecord {
  return {
    ...raw,
    reviewStatus: raw.reviewStatus || 'APPROVED',
    reviewedReason: raw.reviewedReason || undefined,
    updatedAt: formatIsoDisplay(raw.updatedAt),
  };
}

function mapLesson(raw: AdminLessonRecord): AdminLessonRecord {
  return {
    ...raw,
    linkedCourseIds: raw.linkedCourseIds || [],
    updatedAt: formatIsoDisplay(raw.updatedAt),
  };
}

function mapAuditLog(raw: AdminAuditLogRecord): AdminAuditLogRecord {
  return {
    ...raw,
    createdAt: formatIsoDisplay(raw.createdAt),
  };
}

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { detail?: string; title?: string; message?: string };
    return data.detail || data.title || data.message || `Yêu cầu thất bại (HTTP ${res.status}).`;
  } catch {
    return `Yêu cầu thất bại (HTTP ${res.status}).`;
  }
}

async function adminFetch<T>(
  path: string,
  options: RequestInit = {},
  allowRetry = true
): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  if (res.status === 401 && allowRetry) {
    try {
      await authService.refreshAccessToken();
      return adminFetch<T>(path, options, false);
    } catch {
      // fall through and report original error
    }
  }

  if (!res.ok) {
    throw new Error(await parseErrorMessage(res));
  }
  return (await res.json()) as T;
}

export const adminApiClient = {
  async fetchAdminUsers(signal?: AbortSignal): Promise<AdminUserRecord[]> {
    const data = await adminFetch<RawAdminUserDto[]>('/api/v1/admin/users', { signal });
    return data.map(mapUser);
  },

  async patchAdminUserRole(
    userId: string,
    role: AuthRole,
    reason: string
  ): Promise<AdminUserRecord> {
    const data = await adminFetch<RawAdminUserDto>(
      `/api/v1/admin/users/${encodeURIComponent(userId)}/role`,
      {
        method: 'PATCH',
        body: JSON.stringify({ role, reason }),
      }
    );
    return mapUser(data);
  },

  async patchAdminUserStatus(
    userId: string,
    status: UserAccountStatus,
    reason: string
  ): Promise<AdminUserRecord> {
    const data = await adminFetch<RawAdminUserDto>(
      `/api/v1/admin/users/${encodeURIComponent(userId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      }
    );
    return mapUser(data);
  },

  async postForceLogoutUser(
    userId: string,
    reason: string
  ): Promise<{ userId: string; revokedSessions: number; activeSessions: number }> {
    return adminFetch(`/api/v1/admin/users/${encodeURIComponent(userId)}/force-logout`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  async fetchAdminCompanies(signal?: AbortSignal): Promise<AdminCompanyRecord[]> {
    const data = await adminFetch<RawAdminCompanyDto[]>('/api/v1/admin/companies', { signal });
    return data.map(mapCompany);
  },

  async patchVerifyCompany(
    companyId: string,
    status: Exclude<CompanyVerificationStatus, 'PENDING'>,
    reason: string
  ): Promise<AdminCompanyRecord> {
    const data = await adminFetch<RawAdminCompanyDto>(
      `/api/v1/admin/companies/${encodeURIComponent(companyId)}/verification`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      }
    );
    return mapCompany(data);
  },

  async fetchAdminHiringProfiles(signal?: AbortSignal): Promise<AdminHiringProfileRecord[]> {
    const data = await adminFetch<RawAdminHiringProfileDto[]>('/api/v1/admin/hiring-profiles', {
      signal,
    });
    return data.map(mapHiringProfile);
  },

  async patchReviewHiringProfile(
    profileId: string,
    status: Extract<HiringProfileApprovalStatus, 'APPROVED' | 'REJECTED'>,
    reason: string
  ): Promise<AdminHiringProfileRecord> {
    const data = await adminFetch<RawAdminHiringProfileDto>(
      `/api/v1/admin/hiring-profiles/${encodeURIComponent(profileId)}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      }
    );
    return mapHiringProfile(data);
  },

  async fetchAdminCourses(signal?: AbortSignal): Promise<AdminCourseRecord[]> {
    const data = await adminFetch<AdminCourseRecord[]>('/api/v1/admin/courses', { signal });
    return data.map(mapCourse);
  },

  async createAdminCourse(course: AdminCourseRecord): Promise<AdminCourseRecord> {
    const data = await adminFetch<AdminCourseRecord>('/api/v1/admin/courses', {
      method: 'POST',
      body: JSON.stringify(course),
    });
    return mapCourse(data);
  },

  async updateAdminCourse(course: AdminCourseRecord): Promise<AdminCourseRecord> {
    const data = await adminFetch<AdminCourseRecord>(
      `/api/v1/admin/courses/${encodeURIComponent(course.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(course),
      }
    );
    return mapCourse(data);
  },

  async patchCoursePublishStatus(
    courseId: string,
    publishStatus: CoursePublishStatus
  ): Promise<AdminCourseRecord> {
    const data = await adminFetch<AdminCourseRecord>(
      `/api/v1/admin/courses/${encodeURIComponent(courseId)}/publish-status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ publishStatus }),
      }
    );
    return mapCourse(data);
  },

  async patchReviewCompanyCourse(
    courseId: string,
    status: Extract<CourseReviewStatus, 'APPROVED' | 'REJECTED'>,
    reason: string
  ): Promise<AdminCourseRecord> {
    const data = await adminFetch<AdminCourseRecord>(
      `/api/v1/admin/courses/${encodeURIComponent(courseId)}/review`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status, reason }),
      }
    );
    return mapCourse(data);
  },

  async fetchAdminLessons(signal?: AbortSignal): Promise<AdminLessonRecord[]> {
    const data = await adminFetch<AdminLessonRecord[]>('/api/v1/admin/lessons', { signal });
    return data.map(mapLesson);
  },

  async createAdminLesson(lesson: AdminLessonRecord): Promise<AdminLessonRecord> {
    const data = await adminFetch<AdminLessonRecord>('/api/v1/admin/lessons', {
      method: 'POST',
      body: JSON.stringify(lesson),
    });
    return mapLesson(data);
  },

  async updateAdminLesson(lesson: AdminLessonRecord): Promise<AdminLessonRecord> {
    const data = await adminFetch<AdminLessonRecord>(
      `/api/v1/admin/lessons/${encodeURIComponent(lesson.id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(lesson),
      }
    );
    return mapLesson(data);
  },

  async postResetLessonFromKb(lessonId: string): Promise<AdminLessonRecord> {
    const data = await adminFetch<AdminLessonRecord>(
      `/api/v1/admin/lessons/${encodeURIComponent(lessonId)}/reset-from-kb`,
      {
        method: 'POST',
      }
    );
    return mapLesson(data);
  },

  async postAdminKnowledgeSync(): Promise<{ updatedCount: number; skippedCount: number }> {
    const data = await adminFetch<RawKnowledgeSyncResponse>('/api/v1/admin/knowledge-sync', {
      method: 'POST',
    });
    return {
      updatedCount: (data.addedCount ?? 0) + (data.updatedCount ?? 0),
      skippedCount: data.skippedAdminManagedCount ?? 0,
    };
  },

  async fetchAdminAuditLogs(signal?: AbortSignal): Promise<AdminAuditLogRecord[]> {
    const data = await adminFetch<AdminAuditLogRecord[]>('/api/v1/admin/audit-logs', { signal });
    return data.map(mapAuditLog);
  },
};
