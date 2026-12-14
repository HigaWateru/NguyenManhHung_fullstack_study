import React from 'react';
import type {
  AdminAuditLogRecord,
  AdminCompanyRecord,
  AdminCourseRecord,
  AdminLessonRecord,
  AdminSectionId,
  AdminUserRecord,
} from '../types/admin';

interface DashboardPageProps {
  users: AdminUserRecord[];
  companies: AdminCompanyRecord[];
  courses: AdminCourseRecord[];
  lessons: AdminLessonRecord[];
  auditLogs: AdminAuditLogRecord[];
  onNavigate: (section: AdminSectionId) => void;
}

export function DashboardPage({
  users,
  companies,
  courses,
  lessons,
  auditLogs,
  onNavigate,
}: DashboardPageProps) {
  const activeUsers = users.filter((u) => u.status === 'ACTIVE').length;
  const lockedUsers = users.filter((u) => u.status !== 'ACTIVE').length;
  const pendingCompanies = companies.filter((c) => c.verificationStatus === 'PENDING').length;
  const publishedCourses = courses.filter((c) => c.publishStatus === 'PUBLISHED').length;
  const draftCourses = courses.filter((c) => c.publishStatus === 'DRAFT').length;
  const kbSyncLessons = lessons.filter((l) => l.contentSource === 'KB_SYNC').length;
  const adminManagedLessons = lessons.filter((l) => l.contentSource === 'ADMIN_MANAGED').length;

  return (
    <div className="admin-section-stack">
      <div className="kpi-grid">
        <article className="kpi-card">
          <div className="kpi-label">Tài khoản hệ thống</div>
          <div className="kpi-value">{users.length}</div>
          <div className="kpi-meta">
            {activeUsers} đang hoạt động · {lockedUsers} khóa / vô hiệu hóa
          </div>
          <button
            type="button"
            className="kpi-link-btn"
            onClick={() => onNavigate('users')}
          >
            Quản lý Tài khoản & RBAC
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Doanh nghiệp chờ xác minh</div>
          <div className="kpi-value">{pendingCompanies}</div>
          <div className="kpi-meta">
            Tổng {companies.length} tổ chức đã đăng ký cổng tuyển dụng
          </div>
          <button
            type="button"
            className="kpi-link-btn"
            onClick={() => onNavigate('companies')}
          >
            Mở hàng đợi Doanh nghiệp
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Khóa ôn tập CMS</div>
          <div className="kpi-value">{publishedCourses}</div>
          <div className="kpi-meta">
            Đang xuất bản · {draftCourses} bản nháp (DRAFT)
          </div>
          <button
            type="button"
            className="kpi-link-btn"
            onClick={() => onNavigate('courses')}
          >
            Quản lý Khóa ôn & Giáo trình
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Bài học Hybrid KB / CMS</div>
          <div className="kpi-value">{lessons.length}</div>
          <div className="kpi-meta">
            {kbSyncLessons} KB_SYNC · {adminManagedLessons} ADMIN_MANAGED
          </div>
          <button
            type="button"
            className="kpi-link-btn"
            onClick={() => onNavigate('studio')}
          >
            Mở Trình Biên soạn Nội dung
          </button>
        </article>
      </div>

      <div className="dashboard-split">
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Tác vụ cần xử lý nhanh</h2>
              <p className="panel-subtitle">
                Tổng hợp trạng thái bảo mật, kiểm duyệt doanh nghiệp và đồng bộ tri thức gốc.
              </p>
            </div>
          </div>

          <div className="quick-queue-list">
            <div className="quick-queue-row">
              <div>
                <div className="quick-queue-title">
                  Hồ sơ doanh nghiệp chờ duyệt ({pendingCompanies})
                </div>
                <div className="quick-queue-desc">
                  Xác minh tên miền email trước khi cho phép phát hành Private Invite hoặc Public
                  Challenge.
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
                  Tài khoản đang bị khóa ({lockedUsers})
                </div>
                <div className="quick-queue-desc">
                  Kiểm tra ngưỡng brute-force và mở khóa khi có yêu cầu hợp lệ.
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onNavigate('users')}
              >
                Xem danh sách
              </button>
            </div>

            <div className="quick-queue-row">
              <div>
                <div className="quick-queue-title">
                  Bảo vệ nội dung ADMIN_MANAGED ({adminManagedLessons} bài)
                </div>
                <div className="quick-queue-desc">
                  Khi đồng bộ Knowledge Base, các bài học đã chỉnh sửa trên Web CMS sẽ không bị ghi
                  đè.
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onNavigate('audit')}
              >
                Chạy thử Sync KB
              </button>
            </div>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Hoạt động kiểm toán gần đây</h2>
              <p className="panel-subtitle">
                Ghi nhận append-only kèm snapshot trước và sau khi thay đổi.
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
