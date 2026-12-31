import React, { useCallback, useEffect, useState } from 'react';
import '../styles/opsConsole.css';
import { CommunityForumView } from '../components/CommunityForumView';
import type { ThemeMode } from '../hooks/useTheme';
import { IS_BACKEND_AUTH_ENABLED, getAccessToken } from '../services/authService';
import type { AuthRole, AuthUser } from '../types/auth';
import { AdminShell } from './components/AdminShell';
import {
  INITIAL_ADMIN_COMPANIES,
  INITIAL_ADMIN_COURSES,
  INITIAL_ADMIN_LESSONS,
  INITIAL_ADMIN_USERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_HIRING_PROFILES,
} from './data/adminDemoData';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { ContentStudioPage } from './pages/ContentStudioPage';
import { CoursesPage } from './pages/CoursesPage';
import { DashboardPage } from './pages/DashboardPage';
import { UsersPage } from './pages/UsersPage';
import { adminApiClient } from './services/adminApiClient';
import {
  clearStoredAdminCms,
  loadStoredAdminCourses,
  loadStoredAdminLessons,
  saveStoredAdminCourses,
  saveStoredAdminLessons,
  syncLessonCourseLinks,
} from './services/cmsLocalStore';
import type {
  AdminAuditLogRecord,
  AdminCompanyRecord,
  AdminCourseRecord,
  AdminHiringProfileRecord,
  AdminLessonRecord,
  AdminSectionId,
  AdminUserRecord,
  CompanyVerificationStatus,
  CoursePublishStatus,
  CourseReviewStatus,
  HiringProfileApprovalStatus,
  UserAccountStatus,
} from './types/admin';

interface AdminConsoleAppProps {
  user: AuthUser;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchToLearnerMode: () => void;
  onLogout: () => void;
}

function nowTimestamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

export default function AdminConsoleApp({
  user,
  theme,
  onToggleTheme,
  onSwitchToLearnerMode,
  onLogout,
}: AdminConsoleAppProps) {
  const [activeSection, setActiveSection] = useState<AdminSectionId>('dashboard');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isBackendConnected, setIsBackendConnected] = useState<boolean>(false);

  const [users, setUsers] = useState<AdminUserRecord[]>(INITIAL_ADMIN_USERS);
  const [companies, setCompanies] = useState<AdminCompanyRecord[]>(INITIAL_ADMIN_COMPANIES);
  const [hiringProfiles, setHiringProfiles] =
    useState<AdminHiringProfileRecord[]>(INITIAL_HIRING_PROFILES);
  const [courses, setCourses] = useState<AdminCourseRecord[]>(() =>
    loadStoredAdminCourses(INITIAL_ADMIN_COURSES)
  );
  const [lessons, setLessons] = useState<AdminLessonRecord[]>(() =>
    loadStoredAdminLessons(INITIAL_ADMIN_LESSONS)
  );
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>(INITIAL_AUDIT_LOGS);

  const refreshAuditLogsFromServer = useCallback(async () => {
    try {
      const serverLogs = await adminApiClient.fetchAdminAuditLogs();
      setAuditLogs(serverLogs);
    } catch {
      // Keep current logs if refresh fails
    }
  }, []);

  useEffect(() => {
    const canTryBackend = IS_BACKEND_AUTH_ENABLED || Boolean(getAccessToken());
    if (!canTryBackend) {
      return;
    }

    const controller = new AbortController();
    void (async () => {
      const [usersRes, companiesRes, profilesRes, coursesRes, lessonsRes, logsRes] =
        await Promise.allSettled([
          adminApiClient.fetchAdminUsers(controller.signal),
          adminApiClient.fetchAdminCompanies(controller.signal),
          adminApiClient.fetchAdminHiringProfiles(controller.signal),
          adminApiClient.fetchAdminCourses(controller.signal),
          adminApiClient.fetchAdminLessons(controller.signal),
          adminApiClient.fetchAdminAuditLogs(controller.signal),
        ]);

      if (controller.signal.aborted) return;

      let loadedAny = false;
      if (usersRes.status === 'fulfilled') {
        setUsers(usersRes.value);
        loadedAny = true;
      }
      if (companiesRes.status === 'fulfilled') {
        setCompanies(companiesRes.value);
        loadedAny = true;
      }
      if (profilesRes.status === 'fulfilled') {
        setHiringProfiles(profilesRes.value);
        loadedAny = true;
      }
      if (coursesRes.status === 'fulfilled') {
        clearStoredAdminCms();
        setCourses(coursesRes.value);
        loadedAny = true;
      }
      if (lessonsRes.status === 'fulfilled') {
        setLessons(lessonsRes.value);
        loadedAny = true;
      }
      if (logsRes.status === 'fulfilled') {
        setAuditLogs(logsRes.value);
        loadedAny = true;
      }
      if (loadedAny) {
        setIsBackendConnected(true);
      }
    })();

    return () => controller.abort();
  }, []);

  const appendAuditLog = (
    action: string,
    targetType: AdminAuditLogRecord['targetType'],
    targetLabel: string,
    reason: string,
    beforeSnapshot: Record<string, unknown>,
    afterSnapshot: Record<string, unknown>
  ) => {
    const newLog: AdminAuditLogRecord = {
      id: `aud-${Date.now()}`,
      actorEmail: user.email,
      actorName: user.fullName,
      action,
      targetType,
      targetLabel,
      reason,
      beforeSnapshot,
      afterSnapshot,
      ipAddress: '127.0.0.1',
      createdAt: nowTimestamp(),
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  async function handleChangeUserRole(
    userId: string,
    newRole: AuthRole,
    reason: string
  ): Promise<{ ok: boolean; error?: string }> {
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Không tìm thấy tài khoản.' };

    const roleName =
      newRole === 'ROLE_ADMIN'
        ? 'Quản trị viên'
        : newRole === 'ROLE_RECRUITER'
          ? 'Nhà tuyển dụng'
          : 'Người học';

    if (isBackendConnected) {
      try {
        const updated = await adminApiClient.patchAdminUserRole(userId, newRole, reason);
        setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
        await refreshAuditLogsFromServer();
        setToastMessage(`Đã đổi vai trò cho ${updated.email} thành ${roleName}.`);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Không thể thay đổi vai trò.',
        };
      }
    }

    if (
      target.email.toLowerCase() === user.email.toLowerCase() &&
      newRole !== 'ROLE_ADMIN'
    ) {
      return {
        ok: false,
        error: 'Chính sách bảo mật: Admin không thể tự hạ quyền của chính mình.',
      };
    }

    const activeAdminsCount = users.filter(
      (u) => u.role === 'ROLE_ADMIN' && u.status === 'ACTIVE'
    ).length;
    if (
      target.role === 'ROLE_ADMIN' &&
      target.status === 'ACTIVE' &&
      newRole !== 'ROLE_ADMIN' &&
      activeAdminsCount <= 1
    ) {
      return {
        ok: false,
        error: 'Không thể gỡ quyền Quản trị viên của tài khoản hoạt động cuối cùng.',
      };
    }

    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u)));
    appendAuditLog(
      'USER_ROLE_CHANGED',
      'USER',
      target.email,
      reason,
      { role: target.role },
      { role: newRole }
    );
    setToastMessage(`Đã đổi vai trò cho ${target.email} thành ${roleName}.`);
    return { ok: true };
  }

  async function handleChangeUserStatus(
    userId: string,
    newStatus: UserAccountStatus,
    reason: string
  ): Promise<{ ok: boolean; error?: string }> {
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Không tìm thấy tài khoản.' };

    const statusText =
      newStatus === 'ACTIVE'
        ? 'Hoạt động'
        : newStatus === 'LOCKED'
          ? 'Tạm khóa'
          : 'Vô hiệu hóa';

    if (isBackendConnected) {
      try {
        const updated = await adminApiClient.patchAdminUserStatus(userId, newStatus, reason);
        setUsers((prev) => prev.map((u) => (u.id === userId ? updated : u)));
        await refreshAuditLogsFromServer();
        setToastMessage(`Đã chuyển trạng thái ${updated.email} sang "${statusText}".`);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Không thể thay đổi trạng thái.',
        };
      }
    }

    if (
      target.email.toLowerCase() === user.email.toLowerCase() &&
      newStatus !== 'ACTIVE'
    ) {
      return {
        ok: false,
        error: 'Chính sách bảo mật: Không thể tự khóa tài khoản đang đăng nhập.',
      };
    }

    const activeAdminsCount = users.filter(
      (u) => u.role === 'ROLE_ADMIN' && u.status === 'ACTIVE'
    ).length;
    if (
      target.role === 'ROLE_ADMIN' &&
      target.status === 'ACTIVE' &&
      newStatus !== 'ACTIVE' &&
      activeAdminsCount <= 1
    ) {
      return {
        ok: false,
        error: 'Không thể khóa tài khoản Quản trị viên hoạt động cuối cùng.',
      };
    }

    setUsers((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              status: newStatus,
              failedLoginAttempts: newStatus === 'ACTIVE' ? 0 : u.failedLoginAttempts,
              activeSessions: newStatus === 'ACTIVE' ? u.activeSessions : 0,
            }
          : u
      )
    );
    appendAuditLog(
      newStatus === 'ACTIVE' ? 'USER_UNLOCKED' : 'USER_STATUS_RESTRICTED',
      'USER',
      target.email,
      reason,
      { status: target.status },
      { status: newStatus }
    );
    setToastMessage(`Đã chuyển trạng thái ${target.email} sang "${statusText}".`);
    return { ok: true };
  }

  async function handleForceLogoutAll(userId: string, reason: string) {
    const target = users.find((u) => u.id === userId);
    if (!target) return;

    if (isBackendConnected) {
      try {
        await adminApiClient.postForceLogoutUser(userId, reason);
        setUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, activeSessions: 0 } : u))
        );
        await refreshAuditLogsFromServer();
        setToastMessage(`Đã thu hồi toàn bộ phiên đăng nhập của ${target.email}.`);
      } catch (err) {
        setToastMessage(
          err instanceof Error ? err.message : 'Không thể ép đăng xuất tài khoản.'
        );
      }
      return;
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, activeSessions: 0 } : u))
    );
    appendAuditLog(
      'USER_REFRESH_TOKENS_REVOKED',
      'USER',
      target.email,
      reason,
      { activeSessions: target.activeSessions },
      { activeSessions: 0 }
    );
    setToastMessage(`Đã thu hồi toàn bộ phiên đăng nhập của ${target.email}.`);
  }

  async function handleVerifyCompany(
    companyId: string,
    status: Exclude<CompanyVerificationStatus, 'PENDING'>,
    reason: string
  ) {
    const target = companies.find((c) => c.id === companyId);
    if (!target) return;

    if (isBackendConnected) {
      try {
        const updated = await adminApiClient.patchVerifyCompany(companyId, status, reason);
        setCompanies((prev) => prev.map((c) => (c.id === companyId ? updated : c)));
        await refreshAuditLogsFromServer();
        setToastMessage(
          `Đã ${status === 'VERIFIED' ? 'xác minh' : 'từ chối'} doanh nghiệp ${updated.name}.`
        );
      } catch (err) {
        setToastMessage(
          err instanceof Error ? err.message : 'Không thể cập nhật xác minh doanh nghiệp.'
        );
      }
      return;
    }

    setCompanies((prev) =>
      prev.map((c) =>
        c.id === companyId ? { ...c, verificationStatus: status, reviewedReason: reason } : c
      )
    );
    appendAuditLog(
      status === 'VERIFIED' ? 'COMPANY_VERIFIED' : 'COMPANY_REJECTED',
      'COMPANY',
      `${target.name} (${target.domain})`,
      reason,
      { verificationStatus: target.verificationStatus },
      { verificationStatus: status }
    );
    setToastMessage(
      `Đã ${status === 'VERIFIED' ? 'xác minh' : 'từ chối'} doanh nghiệp ${target.name}.`
    );
  }

  async function handleReviewHiringProfile(
    profileId: string,
    status: Extract<HiringProfileApprovalStatus, 'APPROVED' | 'REJECTED'>,
    reason: string
  ) {
    const target = hiringProfiles.find((hp) => hp.id === profileId);
    if (!target) return;

    if (isBackendConnected) {
      try {
        const updated = await adminApiClient.patchReviewHiringProfile(profileId, status, reason);
        setHiringProfiles((prev) => prev.map((hp) => (hp.id === profileId ? updated : hp)));
        await refreshAuditLogsFromServer();
        setToastMessage(
          `Đã ${status === 'APPROVED' ? 'phê duyệt' : 'từ chối'} tiêu chí tuyển dụng: ${updated.companyName} (${updated.positionTitle}).`
        );
      } catch (err) {
        setToastMessage(
          err instanceof Error ? err.message : 'Không thể cập nhật kiểm duyệt tiêu chí.'
        );
      }
      return;
    }

    setHiringProfiles((prev) =>
      prev.map((hp) =>
        hp.id === profileId ? { ...hp, approvalStatus: status, reviewedReason: reason } : hp
      )
    );
    appendAuditLog(
      status === 'APPROVED' ? 'HIRING_PROFILE_APPROVED' : 'HIRING_PROFILE_REJECTED',
      'HIRING_PROFILE',
      `${target.companyName} / ${target.positionTitle}`,
      reason,
      { approvalStatus: target.approvalStatus },
      { approvalStatus: status }
    );
    setToastMessage(
      `Đã ${status === 'APPROVED' ? 'phê duyệt' : 'từ chối'} tiêu chí tuyển dụng: ${target.companyName} (${target.positionTitle}).`
    );
  }

  async function handleSaveCourse(course: AdminCourseRecord, isNew: boolean) {
    if (isBackendConnected) {
      try {
        const saved = isNew
          ? await adminApiClient.createAdminCourse(course)
          : await adminApiClient.updateAdminCourse(course);
        setCourses((prev) =>
          isNew ? [saved, ...prev] : prev.map((c) => (c.id === saved.id ? saved : c))
        );
        const freshLessons = await adminApiClient.fetchAdminLessons();
        setLessons(freshLessons);
        await refreshAuditLogsFromServer();
        setToastMessage(
          isNew ? `Đã tạo khóa ôn mới "${saved.title}".` : `Đã lưu cập nhật "${saved.title}".`
        );
      } catch (err) {
        setToastMessage(err instanceof Error ? err.message : 'Không thể lưu khóa ôn.');
      }
      return;
    }

    const stamped = { ...course, updatedAt: nowTimestamp() };
    const prevCourse = courses.find((c) => c.id === course.id);
    const nextCourses = isNew
      ? [stamped, ...courses]
      : courses.map((c) => (c.id === course.id ? stamped : c));
    const linkedSlugs = new Set(stamped.curriculum.map((item) => item.lessonSlug));
    const nextLessons = lessons.map((l) => {
      const currentLinks = l.linkedCourseIds || [];
      const shouldInclude = linkedSlugs.has(l.slug);
      if (shouldInclude && !currentLinks.includes(stamped.id)) {
        return { ...l, linkedCourseIds: [...currentLinks, stamped.id] };
      }
      if (!shouldInclude && currentLinks.includes(stamped.id)) {
        return { ...l, linkedCourseIds: currentLinks.filter((id) => id !== stamped.id) };
      }
      return l;
    });
    setCourses(nextCourses);
    setLessons(nextLessons);
    saveStoredAdminCourses(nextCourses);
    saveStoredAdminLessons(nextLessons);
    appendAuditLog(
      isNew ? 'COURSE_CREATED' : 'COURSE_UPDATED',
      'COURSE',
      course.slug,
      isNew ? 'Tạo khóa ôn tập mới từ Admin Console.' : 'Cập nhật cấu hình & giáo trình khóa ôn.',
      prevCourse
        ? { publishStatus: prevCourse.publishStatus, units: prevCourse.curriculum.length }
        : {},
      { publishStatus: stamped.publishStatus, units: stamped.curriculum.length }
    );
    setToastMessage(
      isNew ? `Đã tạo khóa ôn mới "${course.title}".` : `Đã lưu cập nhật "${course.title}".`
    );
  }

  async function handleChangePublishStatus(courseId: string, nextStatus: CoursePublishStatus) {
    const target = courses.find((c) => c.id === courseId);
    if (!target) return;

    if (isBackendConnected) {
      try {
        const updated = await adminApiClient.patchCoursePublishStatus(courseId, nextStatus);
        setCourses((prev) => prev.map((c) => (c.id === courseId ? updated : c)));
        await refreshAuditLogsFromServer();
        setToastMessage(
          `Khóa ôn "${updated.title}" đã chuyển sang ${nextStatus === 'PUBLISHED' ? 'Đã xuất bản' : nextStatus === 'DRAFT' ? 'Bản nháp' : 'Lưu trữ'}.`
        );
      } catch (err) {
        setToastMessage(
          err instanceof Error ? err.message : 'Không thể đổi trạng thái xuất bản.'
        );
      }
      return;
    }

    const nextCourses = courses.map((c) =>
      c.id === courseId ? { ...c, publishStatus: nextStatus, updatedAt: nowTimestamp() } : c
    );
    setCourses(nextCourses);
    saveStoredAdminCourses(nextCourses);
    appendAuditLog(
      nextStatus === 'PUBLISHED' ? 'COURSE_PUBLISHED' : 'COURSE_ARCHIVED',
      'COURSE',
      target.slug,
      `Chuyển trạng thái xuất bản khóa ôn sang ${nextStatus}.`,
      { publishStatus: target.publishStatus },
      { publishStatus: nextStatus }
    );
    setToastMessage(
      `Khóa ôn "${target.title}" đã chuyển sang ${nextStatus === 'PUBLISHED' ? 'Đã xuất bản' : nextStatus === 'DRAFT' ? 'Bản nháp' : 'Lưu trữ'}.`
    );
  }

  async function handleReviewCompanyCourse(
    courseId: string,
    status: Extract<CourseReviewStatus, 'APPROVED' | 'REJECTED'>,
    reason: string
  ) {
    const target = courses.find((c) => c.id === courseId);
    if (!target) return;

    if (isBackendConnected) {
      try {
        const updated = await adminApiClient.patchReviewCompanyCourse(courseId, status, reason);
        setCourses((prev) => prev.map((c) => (c.id === courseId ? updated : c)));
        await refreshAuditLogsFromServer();
        setToastMessage(
          `Đã ${status === 'APPROVED' ? 'phê duyệt' : 'từ chối'} khóa học doanh nghiệp "${updated.title}".`
        );
      } catch (err) {
        setToastMessage(
          err instanceof Error ? err.message : 'Không thể phê duyệt khóa học doanh nghiệp.'
        );
      }
      return;
    }

    const nextPublish: CoursePublishStatus =
      status === 'APPROVED'
        ? target.visibility === 'COMPANY_PUBLIC'
          ? 'PUBLISHED'
          : target.publishStatus
        : 'DRAFT';
    const nextCourses = courses.map((c) =>
      c.id === courseId
        ? {
            ...c,
            reviewStatus: status,
            reviewedReason: reason,
            publishStatus: nextPublish,
            updatedAt: nowTimestamp(),
          }
        : c
    );
    setCourses(nextCourses);
    saveStoredAdminCourses(nextCourses);
    appendAuditLog(
      status === 'APPROVED' ? 'COMPANY_COURSE_APPROVED' : 'COMPANY_COURSE_REJECTED',
      'COURSE',
      target.slug,
      reason,
      { reviewStatus: target.reviewStatus || 'PENDING_REVIEW', publishStatus: target.publishStatus },
      { reviewStatus: status, publishStatus: nextPublish }
    );
    setToastMessage(
      `Đã ${status === 'APPROVED' ? 'phê duyệt' : 'từ chối'} khóa học doanh nghiệp "${target.title}".`
    );
  }

  async function handleSaveLesson(
    lesson: AdminLessonRecord,
    isNew: boolean
  ): Promise<AdminLessonRecord | null> {
    if (isBackendConnected) {
      try {
        const saved = isNew
          ? await adminApiClient.createAdminLesson(lesson)
          : await adminApiClient.updateAdminLesson(lesson);
        setLessons((prev) =>
          isNew ? [saved, ...prev] : prev.map((l) => (l.id === saved.id ? saved : l))
        );
        const freshCourses = await adminApiClient.fetchAdminCourses();
        setCourses(freshCourses);
        await refreshAuditLogsFromServer();
        setToastMessage(
          `Đã lưu bài học "${saved.title}" và cập nhật ${saved.linkedCourseIds?.length || 0} khóa ôn.`
        );
        return saved;
      } catch (err) {
        setToastMessage(err instanceof Error ? err.message : 'Không thể lưu bài học.');
        return null;
      }
    }

    const stamped: AdminLessonRecord = {
      ...lesson,
      contentSource: 'ADMIN_MANAGED',
      linkedCourseIds: lesson.linkedCourseIds || [],
      updatedAt: nowTimestamp(),
    };
    const prevLesson = lessons.find((l) => l.id === lesson.id);
    const nextLessons = isNew
      ? [stamped, ...lessons]
      : lessons.map((l) => (l.id === lesson.id ? stamped : l));
    const nextCourses = syncLessonCourseLinks(courses, stamped, prevLesson?.slug);
    setLessons(nextLessons);
    setCourses(nextCourses);
    saveStoredAdminLessons(nextLessons);
    saveStoredAdminCourses(nextCourses);
    appendAuditLog(
      isNew ? 'LESSON_CREATED_CMS' : 'LESSON_UPDATED_CMS',
      'LESSON',
      stamped.slug,
      'Lưu nội dung bài học và liên kết khóa ôn (chế độ cục bộ).',
      prevLesson
        ? {
            exercises: prevLesson.exercises.length,
            quizzes: prevLesson.quizzes.length,
            linkedCourses: prevLesson.linkedCourseIds?.length || 0,
          }
        : {},
      {
        exercises: stamped.exercises.length,
        quizzes: stamped.quizzes.length,
        linkedCourses: stamped.linkedCourseIds?.length || 0,
      }
    );
    setToastMessage(
      `Đã lưu bài học "${stamped.title}" vào bộ nhớ cục bộ (${stamped.linkedCourseIds?.length || 0} khóa ôn).`
    );
    return stamped;
  }

  const systemCoursesCount = courses.filter(
    (c) => c.category !== 'COMPANY' && c.visibility === 'CORE'
  ).length;
  const pendingPublicCompanyCoursesCount = courses.filter(
    (c) =>
      c.visibility === 'COMPANY_PUBLIC' &&
      (c.reviewStatus || 'APPROVED') === 'PENDING_REVIEW'
  ).length;
  const pendingReviewCount =
    companies.filter((c) => c.verificationStatus === 'PENDING').length +
    hiringProfiles.filter((hp) => hp.approvalStatus === 'PENDING_REVIEW').length +
    pendingPublicCompanyCoursesCount;

  return (
    <AdminShell
      user={user}
      activeSection={activeSection}
      onSelectSection={(section) => setActiveSection(section)}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onSwitchToLearnerMode={onSwitchToLearnerMode}
      onLogout={onLogout}
      storageModeLabel={isBackendConnected ? 'Đồng bộ Backend DB' : 'Lưu cục bộ Demo'}
      counts={{
        users: users.length,
        pendingCompaniesAndProfiles: pendingReviewCount,
        courses: systemCoursesCount,
        lessons: lessons.length,
        auditLogs: auditLogs.length,
      }}
      toastMessage={toastMessage}
      onDismissToast={() => setToastMessage(null)}
    >
      {activeSection === 'dashboard' && (
        <DashboardPage
          users={users}
          companies={companies}
          hiringProfiles={hiringProfiles}
          courses={courses}
          lessons={lessons}
          auditLogs={auditLogs}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === 'users' && (
        <UsersPage
          currentAdminEmail={user.email}
          users={users}
          onChangeUserRole={handleChangeUserRole}
          onChangeUserStatus={handleChangeUserStatus}
          onForceLogoutAll={handleForceLogoutAll}
        />
      )}

      {activeSection === 'companies' && (
        <CompaniesPage
          companies={companies}
          hiringProfiles={hiringProfiles}
          courses={courses}
          lessons={lessons}
          onVerifyCompany={handleVerifyCompany}
          onReviewHiringProfile={handleReviewHiringProfile}
          onReviewCompanyCourse={handleReviewCompanyCourse}
        />
      )}

      {activeSection === 'courses' && (
        <CoursesPage
          courses={courses}
          lessons={lessons}
          pendingCompanyCoursesCount={pendingPublicCompanyCoursesCount}
          onOpenCompanyCourseReview={() => setActiveSection('companies')}
          onSaveCourse={handleSaveCourse}
          onChangePublishStatus={handleChangePublishStatus}
        />
      )}

      {activeSection === 'studio' && (
        <ContentStudioPage
          lessons={lessons}
          courses={courses}
          onSaveLesson={handleSaveLesson}
        />
      )}

      {activeSection === 'audit' && <AuditLogsPage logs={auditLogs} />}

      {activeSection === 'forum' && (
        <CommunityForumView
          user={user}
          viewerRole="ADMIN"
          embedded
          onNotify={setToastMessage}
        />
      )}
    </AdminShell>
  );
}
