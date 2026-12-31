import React from 'react';
import type {
  AdminAuditLogRecord,
  AdminCompanyRecord,
  AdminCourseRecord,
  AdminHiringProfileRecord,
  AdminLessonRecord,
  AdminSectionId,
  AdminUserRecord,
} from '../types/admin';

interface DashboardPageProps {
  users: AdminUserRecord[];
  companies: AdminCompanyRecord[];
  hiringProfiles: AdminHiringProfileRecord[];
  courses: AdminCourseRecord[];
  lessons: AdminLessonRecord[];
  auditLogs: AdminAuditLogRecord[];
  onNavigate: (section: AdminSectionId) => void;
}

export function DashboardPage({
  users,
  companies,
  hiringProfiles,
  courses,
  lessons,
  auditLogs,
  onNavigate,
}: DashboardPageProps) {
  const activeUsers = users.filter((u) => u.status === 'ACTIVE').length;
  const lockedUsers = users.filter((u) => u.status !== 'ACTIVE').length;
  const pendingCompanies = companies.filter((c) => c.verificationStatus === 'PENDING').length;
  const pendingHiringProfiles = hiringProfiles.filter(
    (hp) => hp.approvalStatus === 'PENDING_REVIEW'
  ).length;
  const systemCourses = courses.filter((c) => c.category !== 'COMPANY' && c.visibility === 'CORE');
  const pendingCompanyCourses = courses.filter(
    (c) =>
      c.visibility === 'COMPANY_PUBLIC' &&
      (c.reviewStatus || 'APPROVED') === 'PENDING_REVIEW'
  ).length;
  const publishedCourses = systemCourses.filter((c) => c.publishStatus === 'PUBLISHED').length;
  const draftCourses = systemCourses.filter((c) => c.publishStatus === 'DRAFT').length;
  const linkedLessons = lessons.filter((l) => (l.linkedCourseIds?.length || 0) > 0).length;
  const unlinkedLessons = lessons.length - linkedLessons;

  return (
    <div className="admin-section-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <div className="kpi-label">Tài khoản hệ thống</div>
          <div className="kpi-value">{users.length}</div>
          <div className="kpi-meta">
            {activeUsers} hoạt động · {lockedUsers} tạm khóa / vô hiệu hóa
          </div>
          <button type="button" className="kpi-link-btn" onClick={() => onNavigate('users')}>
            Quản lý Tài khoản
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Chờ phê duyệt</div>
          <div className="kpi-value">
            {pendingCompanies + pendingHiringProfiles + pendingCompanyCourses}
          </div>
          <div className="kpi-meta">
            {pendingCompanies} công ty · {pendingHiringProfiles} tiêu chí · {pendingCompanyCourses}{' '}
            khóa công khai
          </div>
          <button type="button" className="kpi-link-btn" onClick={() => onNavigate('companies')}>
            Mở hàng đợi Kiểm duyệt
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Khóa học hệ thống</div>
          <div className="kpi-value">{publishedCourses}</div>
          <div className="kpi-meta">
            Đang xuất bản · {draftCourses} bản nháp
          </div>
          <button type="button" className="kpi-link-btn" onClick={() => onNavigate('courses')}>
            Quản lý Khóa hệ thống
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Bài học & Học liệu</div>
          <div className="kpi-value">{lessons.length}</div>
          <div className="kpi-meta">
            {linkedLessons} đã gắn khóa · {unlinkedLessons} chưa gắn khóa
          </div>
          <button type="button" className="kpi-link-btn" onClick={() => onNavigate('studio')}>
            Mở Trình Biên soạn
          </button>
        </article>
      </div>

      <div className="dashboard-split">
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Tác vụ cần xử lý nhanh</h2>
              <p className="panel-subtitle">
                Tổng hợp hồ sơ chờ duyệt, bảo mật tài khoản và liên kết học liệu vào khóa ôn.
              </p>
            </div>
          </div>

          <div className="quick-queue-list">
            <div className="quick-queue-row">
              <div>
                <div className="quick-queue-title">
                  Hồ sơ B2B & Khóa công khai chờ duyệt (
                  {pendingCompanies + pendingHiringProfiles + pendingCompanyCourses})
                </div>
                <div className="quick-queue-desc">
                  Xác minh doanh nghiệp, duyệt tiêu chí tuyển dụng và khóa học công khai.
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onNavigate('companies')}
              >
                Kiểm duyệt
              </button>
            </div>

            <div className="quick-queue-row">
              <div>
                <div className="quick-queue-title">
                  Tài khoản bị hạn chế ({lockedUsers})
                </div>
                <div className="quick-queue-desc">
                  Kiểm tra và mở khóa tài khoản khi có yêu cầu hợp lệ.
                </div>
              </div>
              <button type="button" className="btn-secondary" onClick={() => onNavigate('users')}>
                Xem danh sách
              </button>
            </div>

            <div className="quick-queue-row">
              <div>
                <div className="quick-queue-title">
                  Bài học chưa gắn khóa ôn ({unlinkedLessons} bài)
                </div>
                <div className="quick-queue-desc">
                  Gắn bài đọc vào khóa ôn để hiển thị trực tiếp cho người học.
                </div>
              </div>
              <button type="button" className="btn-secondary" onClick={() => onNavigate('studio')}>
                Gắn khóa ôn
              </button>
            </div>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Hoạt động gần đây</h2>
              <p className="panel-subtitle">
                Lịch sử thao tác quản trị kèm dữ liệu trước và sau khi thay đổi.
              </p>
            </div>
            <button type="button" className="btn-ghost" onClick={() => onNavigate('audit')}>
              Xem tất cả
            </button>
          </div>

          <div className="recent-audit-list">
            {auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="recent-audit-item">
                <div className="recent-audit-top">
                  <span className="mono-code">{log.action}</span>
                  <span className="recent-audit-time">{log.createdAt}</span>
                </div>
                <div className="recent-audit-target">
                  {log.targetLabel} · bởi {log.actorName}
                </div>
                <div className="recent-audit-reason">{log.reason}</div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
