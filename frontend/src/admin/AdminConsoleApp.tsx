import React, { useState } from 'react';
import '../styles/opsConsole.css';
import { CommunityForumView } from '../components/CommunityForumView';
import type { ThemeMode } from '../hooks/useTheme';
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

  const [users, setUsers] = useState<AdminUserRecord[]>(INITIAL_ADMIN_USERS);
  const [companies, setCompanies] = useState<AdminCompanyRecord[]>(INITIAL_ADMIN_COMPANIES);
  const [hiringProfiles, setHiringProfiles] =
    useState<AdminHiringProfileRecord[]>(INITIAL_HIRING_PROFILES);
  const [courses, setCourses] = useState<AdminCourseRecord[]>(INITIAL_ADMIN_COURSES);
  const [lessons, setLessons] = useState<AdminLessonRecord[]>(INITIAL_ADMIN_LESSONS);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogRecord[]>(INITIAL_AUDIT_LOGS);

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

  function handleChangeUserRole(
    userId: string,
    newRole: AuthRole,
    reason: string
  ): { ok: boolean; error?: string } {
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Không tìm thấy tài khoản.' };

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

    const roleName =
      newRole === 'ROLE_ADMIN'
        ? 'Quản trị viên'
        : newRole === 'ROLE_RECRUITER'
          ? 'Nhà tuyển dụng'
          : 'Người học';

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

  function handleChangeUserStatus(
    userId: string,
    newStatus: UserAccountStatus,
    reason: string
  ): { ok: boolean; error?: string } {
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'Không tìm thấy tài khoản.' };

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

    const statusText =
      newStatus === 'ACTIVE'
        ? 'Hoạt động'
        : newStatus === 'LOCKED'
          ? 'Tạm khóa'
          : 'Vô hiệu hóa';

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

  function handleForceLogoutAll(userId: string, reason: string) {
    const target = users.find((u) => u.id === userId);
    if (!target) return;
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
    setToastMessage(`Đã thu hồi toàn bộ refresh token của ${target.email}.`);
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

  function handleReviewHiringProfile(
    profileId: string,
    status: Extract<HiringProfileApprovalStatus, 'APPROVED' | 'REJECTED'>,
    reason: string
  ) {
    const target = hiringProfiles.find((hp) => hp.id === profileId);
    if (!target) return;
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

  function handleSaveCourse(course: AdminCourseRecord, isNew: boolean) {
    const stamped = { ...course, updatedAt: nowTimestamp() };
    const prevCourse = courses.find((c) => c.id === course.id);
    if (isNew) {
      setCourses((prev) => [stamped, ...prev]);
    } else {
      setCourses((prev) => prev.map((c) => (c.id === course.id ? stamped : c)));
    }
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

  function handleChangePublishStatus(courseId: string, nextStatus: CoursePublishStatus) {
    const target = courses.find((c) => c.id === courseId);
    if (!target) return;
    setCourses((prev) =>
      prev.map((c) =>
        c.id === courseId ? { ...c, publishStatus: nextStatus, updatedAt: nowTimestamp() } : c
      )
    );
    appendAuditLog(
      nextStatus === 'PUBLISHED' ? 'COURSE_PUBLISHED' : 'COURSE_ARCHIVED',
      'COURSE',
      target.slug,
      `Chuyển trạng thái xuất bản khóa ôn sang ${nextStatus}.`,
      { publishStatus: target.publishStatus },
      { publishStatus: nextStatus }
    );
    setToastMessage(
      `Khóa ôn "${target.title}" đã chuyển sang ${nextStatus === 'PUBLISHED' ? 'Đã xuất bản' : 'Lưu trữ'}.`
    );
  }

  function handleSaveLesson(lesson: AdminLessonRecord, isNew: boolean) {
    const stamped = { ...lesson, updatedAt: nowTimestamp() };
    const prevLesson = lessons.find((l) => l.id === lesson.id);
    if (isNew) {
      setLessons((prev) => [stamped, ...prev]);
    } else {
      setLessons((prev) => prev.map((l) => (l.id === lesson.id ? stamped : l)));
    }
    appendAuditLog(
      isNew ? 'LESSON_CREATED_CMS' : 'LESSON_MARKED_ADMIN_MANAGED',
      'LESSON',
      lesson.slug,
      'Lưu nội dung bài học trên Web CMS (khóa ghi đè từ KB Sync).',
      prevLesson
        ? {
            contentSource: prevLesson.contentSource,
            exercises: prevLesson.exercises.length,
            quizzes: prevLesson.quizzes.length,
          }
        : {},
      {
        contentSource: 'ADMIN_MANAGED',
        exercises: stamped.exercises.length,
        quizzes: stamped.quizzes.length,
      }
    );
    setToastMessage(`Đã lưu bài học "${lesson.title}".`);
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
              updatedAt: nowTimestamp(),
            }
          : l
      )
    );
    appendAuditLog(
      'LESSON_RESET_TO_KB_SYNC',
      'LESSON',
      target.slug,
      'Khôi phục nội dung Markdown về bản gốc knowledge-base/ và mở lại KB Sync.',
      { contentSource: target.contentSource },
      { contentSource: 'KB_SYNC' }
    );
    setToastMessage(`Đã khôi phục bài học "${target.title}" về nguyên bản.`);
  }

  function handleSimulateKbSync() {
    let updatedCount = 0;
    let skippedCount = 0;
    setLessons((prev) =>
      prev.map((l) => {
        if (l.contentSource === 'ADMIN_MANAGED') {
          skippedCount += 1;
          return l;
        }
        updatedCount += 1;
        return { ...l, updatedAt: nowTimestamp() };
      })
    );
    appendAuditLog(
      'KNOWLEDGE_BASE_SYNC_EXECUTED',
      'KNOWLEDGE_SYNC',
      'knowledge-base/**/*.md',
      `Đồng bộ KB: cập nhật ${updatedCount} bài KB_SYNC, bỏ qua ${skippedCount} bài ADMIN_MANAGED.`,
      {},
      { updatedCount, skippedCount }
    );
    setToastMessage(
      `Đồng bộ hoàn tất: cập nhật ${updatedCount} bài từ KB, giữ nguyên ${skippedCount} bài đã chỉnh sửa.`
    );
    return { updatedCount, skippedCount };
  }

  const pendingReviewCount =
    companies.filter((c) => c.verificationStatus === 'PENDING').length +
    hiringProfiles.filter((hp) => hp.approvalStatus === 'PENDING_REVIEW').length;

  return (
    <AdminShell
      user={user}
      activeSection={activeSection}
      onSelectSection={(section) => setActiveSection(section)}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onSwitchToLearnerMode={onSwitchToLearnerMode}
      onLogout={onLogout}
      counts={{
        users: users.length,
        pendingCompaniesAndProfiles: pendingReviewCount,
        courses: courses.length,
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
          onVerifyCompany={handleVerifyCompany}
          onReviewHiringProfile={handleReviewHiringProfile}
        />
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
