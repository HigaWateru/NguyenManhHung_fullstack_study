import React, { useCallback, useEffect, useState } from 'react';
import { AdminAccessGuard } from './components/AdminAccessGuard';
import { AdminShell } from './components/AdminShell';
import {
  INITIAL_ADMIN_COMPANIES,
  INITIAL_ADMIN_COURSES,
  INITIAL_ADMIN_LESSONS,
  INITIAL_ADMIN_USERS,
  INITIAL_AUDIT_LOGS,
} from './data/adminDemoData';
import { useAdminTheme } from './hooks/useAdminTheme';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { CompaniesPage } from './pages/CompaniesPage';
import { ContentStudioPage } from './pages/ContentStudioPage';
import { CoursesPage } from './pages/CoursesPage';
import { DashboardPage } from './pages/DashboardPage';
import { UsersPage } from './pages/UsersPage';
import {
  AdminAuthError,
  adminAuthService,
  LEARNER_APP_URL,
} from './services/adminAuthService';
import type {
  AdminAuditLogRecord,
  AdminCompanyRecord,
  AdminCourseRecord,
  AdminLessonRecord,
  AdminSectionId,
  AdminUserRecord,
  AuthRole,
  AuthUser,
  CompanyVerificationStatus,
  CoursePublishStatus,
  UserAccountStatus,
} from './types/admin';

function formatNowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function App() {
  const { theme, toggleTheme } = useAdminTheme();

  const [authStatus, setAuthStatus] = useState<'loading' | 'authenticated' | 'unauthenticated'>(
    'loading'
  );
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<AdminSectionId>('dashboard');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Interactive Demo State for Admin CMS & Operations (Auth calls live Backend; CMS runs local demo)
  const [users, setUsers] = useState<AdminUserRecord[]>(INITIAL_ADMIN_USERS);
  const [companies, setCompanies] = useState<AdminCompanyRecord[]>(INITIAL_ADMIN_COMPANIES);
  const [courses, setCourses] = useState<AdminCourseRecord[]>(INITIAL_ADMIN_COURSES);
  const [lessons, setLessons] = useState<AdminLessonRecord[]>(INITIAL_ADMIN_LESSONS);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>(INITIAL_AUDIT_LOGS);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const session = await adminAuthService.restoreSession();
        if (!active) return;
        setAuthUser(session.user);
        setAuthStatus('authenticated');
        setAuthError(null);
      } catch (err) {
        if (!active) return;
        setAuthUser(null);
        setAuthStatus('unauthenticated');
        if (err instanceof AdminAuthError && err.status !== 401) {
          setAuthError(err.message);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const appendAuditLog = useCallback(
    (entry: Omit<AdminAuditLogRecord, 'id' | 'actorEmail' | 'actorName' | 'ipAddress' | 'createdAt'>) => {
      const actorEmail = authUser?.email || 'admin@fullstack.local';
      const actorName = authUser?.fullName || 'Quản trị viên';
      const nextLog: AdminAuditLogRecord = {
        id: `aud-${Date.now()}`,
        actorEmail,
        actorName,
        ipAddress: '127.0.0.1',
        createdAt: formatNowTimestamp(),
        ...entry,
      };
      setAuditLogs((prev) => [nextLog, ...prev]);
    },
    [authUser]
  );

  async function handleLogout() {
    await adminAuthService.logout();
    setAuthUser(null);
    setAuthStatus('unauthenticated');
    window.location.assign(LEARNER_APP_URL);
  }

  function handleChangeUserRole(
    userId: string,
    newRole: AuthRole,
    reason: string
  ): { ok: boolean; error?: string } {
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Không tìm thấy tài khoản.' };

    const isSelf =
      authUser && target.email.toLowerCase() === authUser.email.toLowerCase();
    if (isSelf && newRole !== 'ROLE_ADMIN') {
      return {
        ok: false,
        error: 'Chính sách bảo mật FR-26 cấm Admin tự hạ quyền chính mình.',
      };
    }

    const activeAdminCount = users.filter(
      (u) => u.role === 'ROLE_ADMIN' && u.status === 'ACTIVE'
    ).length;
    if (target.role === 'ROLE_ADMIN' && target.status === 'ACTIVE' && newRole !== 'ROLE_ADMIN' && activeAdminCount <= 1) {
      return {
        ok: false,
        error: 'Không thể hạ quyền tài khoản ROLE_ADMIN hoạt động cuối cùng của hệ thống.',
      };
    }

    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, role: newRole } : u))
    );
    appendAuditLog({
      action: 'USER_ROLE_CHANGED',
      targetType: 'USER',
      targetLabel: target.email,
      reason,
      beforeSnapshot: { role: target.role },
      afterSnapshot: { role: newRole },
    });
    setToastMessage(`Đã cập nhật vai trò ${target.email} thành ${newRole}.`);
    return { ok: true };
  }

  function handleChangeUserStatus(
    userId: string,
    newStatus: UserAccountStatus,
    reason: string
  ): { ok: boolean; error?: string } {
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Không tìm thấy tài khoản.' };

    const isSelf =
      authUser && target.email.toLowerCase() === authUser.email.toLowerCase();
    if (isSelf && newStatus !== 'ACTIVE') {
      return {
        ok: false,
        error: 'Không thể tự khóa hoặc vô hiệu hóa tài khoản Admin đang đăng nhập.',
      };
    }

    const activeAdminCount = users.filter(
      (u) => u.role === 'ROLE_ADMIN' && u.status === 'ACTIVE'
    ).length;
    if (
      target.role === 'ROLE_ADMIN' &&
      target.status === 'ACTIVE' &&
      newStatus !== 'ACTIVE' &&
      activeAdminCount <= 1
    ) {
      return {
        ok: false,
        error: 'Không thể khóa tài khoản ROLE_ADMIN hoạt động cuối cùng.',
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
    appendAuditLog({
      action: newStatus === 'ACTIVE' ? 'USER_UNLOCKED' : `USER_${newStatus}`,
      targetType: 'USER',
      targetLabel: target.email,
      reason,
      beforeSnapshot: { status: target.status },
      afterSnapshot: { status: newStatus },
    });
    setToastMessage(`Đã chuyển trạng thái ${target.email} sang ${newStatus}.`);
    return { ok: true };
  }

  function handleForceLogoutAll(userId: string, reason: string) {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, activeSessions: 0 } : u))
    );
    appendAuditLog({
      action: 'USER_FORCE_LOGOUT_ALL',
      targetType: 'USER',
      targetLabel: target.email,
      reason,
      beforeSnapshot: { activeSessions: target.activeSessions },
      afterSnapshot: { activeSessions: 0 },
    });
    setToastMessage(`Đã thu hồi toàn bộ phiên đăng nhập của ${target.email}.`);
  }

  function handleVerifyCompany(
    companyId: string,
    status: Exclude<CompanyVerificationStatus, 'PENDING'>,
    reason: string
  ) {
    const target = companies.find((c) => c.id === companyId);
    if (!target) return;
    setCompanies((prev) =>
      prev.map((c) =>
        c.id === companyId ? { ...c, verificationStatus: status, reviewedReason: reason } : c
      )
    );
    appendAuditLog({
      action: status === 'VERIFIED' ? 'COMPANY_VERIFIED' : 'COMPANY_REJECTED',
      targetType: 'COMPANY',
      targetLabel: `${target.name} (${target.domain})`,
      reason,
      beforeSnapshot: { verificationStatus: target.verificationStatus },
      afterSnapshot: { verificationStatus: status },
    });
    setToastMessage(`Đã cập nhật doanh nghiệp ${target.name} -> ${status}.`);
  }

  function handleSaveCourse(course: AdminCourseRecord, isNew: boolean) {
    const stamped: AdminCourseRecord = { ...course, updatedAt: formatNowTimestamp() };
    setCourses((prev) =>
      isNew ? [stamped, ...prev] : prev.map((c) => (c.id === stamped.id ? stamped : c))
    );
    appendAuditLog({
      action: isNew ? 'COURSE_CREATED' : 'COURSE_UPDATED',
      targetType: 'COURSE',
      targetLabel: stamped.slug,
      reason: isNew
        ? `Khởi tạo khóa ôn mới (${stamped.visibility} / ${stamped.publishStatus}).`
        : `Cập nhật thông tin và ${stamped.curriculum.length} bài trong giáo trình.`,
      beforeSnapshot: isNew ? {} : { slug: stamped.slug },
      afterSnapshot: {
        publishStatus: stamped.publishStatus,
        visibility: stamped.visibility,
        unitCount: stamped.curriculum.length,
      },
    });
    setToastMessage(`Đã lưu khóa ôn "${stamped.title}".`);
  }

  function handleChangePublishStatus(courseId: string, nextStatus: CoursePublishStatus) {
    const target = courses.find((c) => c.id === courseId);
    if (!target) return;
    setCourses((prev) =>
      prev.map((c) =>
        c.id === courseId
          ? { ...c, publishStatus: nextStatus, updatedAt: formatNowTimestamp() }
          : c
      )
    );
    appendAuditLog({
      action: `COURSE_${nextStatus}`,
      targetType: 'COURSE',
      targetLabel: target.slug,
      reason: `Chuyển trạng thái xuất bản khóa ôn sang ${nextStatus}.`,
      beforeSnapshot: { publishStatus: target.publishStatus },
      afterSnapshot: { publishStatus: nextStatus },
    });
    setToastMessage(`Khóa ôn "${target.title}" đã chuyển sang ${nextStatus}.`);
  }

  function handleSaveLesson(lesson: AdminLessonRecord, isNew: boolean) {
    const before = lessons.find((l) => l.id === lesson.id);
    const stamped: AdminLessonRecord = {
      ...lesson,
      contentSource: 'ADMIN_MANAGED',
      updatedAt: formatNowTimestamp(),
    };
    setLessons((prev) =>
      isNew ? [stamped, ...prev] : prev.map((l) => (l.id === stamped.id ? stamped : l))
    );
    appendAuditLog({
      action: isNew ? 'LESSON_CREATED_CMS' : 'LESSON_EDITED_ADMIN_MANAGED',
      targetType: 'LESSON',
      targetLabel: stamped.slug,
      reason: `Lưu bài học trên Content Studio (${stamped.exercises.length} bài tập IDE, ${stamped.quizzes.length} câu quiz).`,
      beforeSnapshot: before
        ? { contentSource: before.contentSource, videoStatus: before.videoStatus }
        : {},
      afterSnapshot: {
        contentSource: 'ADMIN_MANAGED',
        videoStatus: stamped.videoStatus,
        exerciseCount: stamped.exercises.length,
      },
    });
    setToastMessage(`Đã lưu "${stamped.title}" ở chế độ bảo vệ ADMIN_MANAGED.`);
  }

  function handleResetLessonFromKb(lessonId: string) {
    const target = lessons.find((l) => l.id === lessonId);
    if (!target || !target.originalKbMarkdown) return;
    setLessons((prev) =>
      prev.map((l) =>
        l.id === lessonId
          ? {
              ...l,
              contentSource: 'KB_SYNC',
              markdownContent: l.originalKbMarkdown,
              updatedAt: formatNowTimestamp(),
            }
          : l
      )
    );
    appendAuditLog({
      action: 'LESSON_RESET_FROM_KB',
      targetType: 'LESSON',
      targetLabel: target.slug,
      reason: `Khôi phục nội dung về file gốc ${target.sourceFilePath}.`,
      beforeSnapshot: { contentSource: target.contentSource },
      afterSnapshot: { contentSource: 'KB_SYNC' },
    });
    setToastMessage(`Đã khôi phục "${target.title}" về nguồn KB_SYNC.`);
  }

  function handleSimulateKbSync(): { updatedCount: number; skippedCount: number } {
    let updatedCount = 0;
    let skippedCount = 0;
    setLessons((prev) =>
      prev.map((lesson) => {
        if (lesson.contentSource === 'ADMIN_MANAGED') {
          skippedCount += 1;
          return lesson;
        }
        updatedCount += 1;
        return {
          ...lesson,
          updatedAt: formatNowTimestamp(),
        };
      })
    );
    appendAuditLog({
      action: 'KB_SYNC_EXECUTED',
      targetType: 'KNOWLEDGE_SYNC',
      targetLabel: 'knowledge-base/*.md',
      reason: `Đồng bộ tự động KB: cập nhật ${updatedCount} bài KB_SYNC, bỏ qua ${skippedCount} bài ADMIN_MANAGED.`,
      beforeSnapshot: { mode: 'HYBRID_SYNC' },
      afterSnapshot: { updatedCount, skippedCount },
    });
    setToastMessage(
      `KB Sync hoàn tất: cập nhật ${updatedCount} bài, bảo toàn ${skippedCount} bài ADMIN_MANAGED.`
    );
    return { updatedCount, skippedCount };
  }

  if (authStatus === 'loading') {
    return (
      <AdminAccessGuard
        status="loading"
        user={null}
        errorMessage={null}
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={(u) => {
          setAuthUser(u);
          setAuthStatus('authenticated');
        }}
        onLogout={() => void handleLogout()}
      />
    );
  }

  if (authStatus !== 'authenticated' || !authUser) {
    return (
      <AdminAccessGuard
        status="unauthenticated"
        user={null}
        errorMessage={authError}
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={(u) => {
          setAuthUser(u);
          setAuthStatus('authenticated');
          setAuthError(null);
        }}
        onLogout={() => void handleLogout()}
      />
    );
  }

  const isAdmin = authUser.roles.includes('ROLE_ADMIN');
  if (!isAdmin) {
    return (
      <AdminAccessGuard
        status="forbidden"
        user={authUser}
        errorMessage={null}
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={(u) => setAuthUser(u)}
        onLogout={() => void handleLogout()}
      />
    );
  }

  return (
    <AdminShell
      user={authUser}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      theme={theme}
      onToggleTheme={toggleTheme}
      onLogout={() => void handleLogout()}
      pendingCompanyCount={companies.filter((c) => c.verificationStatus === 'PENDING').length}
      draftCourseCount={courses.filter((c) => c.publishStatus === 'DRAFT').length}
      lockedUserCount={users.filter((u) => u.status !== 'ACTIVE').length}
      adminManagedLessonCount={lessons.filter((l) => l.contentSource === 'ADMIN_MANAGED').length}
      toastMessage={toastMessage}
      onDismissToast={() => setToastMessage(null)}
    >
      {activeSection === 'dashboard' && (
        <DashboardPage
          users={users}
          companies={companies}
          courses={courses}
          lessons={lessons}
          auditLogs={auditLogs}
          onNavigate={setActiveSection}
        />
      )}

      {activeSection === 'users' && (
        <UsersPage
          currentAdminEmail={authUser.email}
          users={users}
          onChangeUserRole={handleChangeUserRole}
          onChangeUserStatus={handleChangeUserStatus}
          onForceLogoutAll={handleForceLogoutAll}
        />
      )}

      {activeSection === 'companies' && (
        <CompaniesPage companies={companies} onVerifyCompany={handleVerifyCompany} />
      )}

      {activeSection === 'courses' && (
        <CoursesPage
          courses={courses}
          lessons={lessons}
          onSaveCourse={handleSaveCourse}
          onChangePublishStatus={handleChangePublishStatus}
        />
      )}

      {activeSection === 'studio' && (
        <ContentStudioPage
          lessons={lessons}
          onSaveLesson={handleSaveLesson}
          onResetLessonFromKb={handleResetLessonFromKb}
        />
      )}

      {activeSection === 'audit' && (
        <AuditLogsPage
          logs={auditLogs}
          kbSyncCount={lessons.filter((l) => l.contentSource === 'KB_SYNC').length}
          adminManagedCount={lessons.filter((l) => l.contentSource === 'ADMIN_MANAGED').length}
          onSimulateKbSync={handleSimulateKbSync}
        />
      )}
    </AdminShell>
  );
}
