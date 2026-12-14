import React from 'react';
import type { AdminThemeMode } from '../hooks/useAdminTheme';
import { LEARNER_APP_URL } from '../services/adminAuthService';
import type { AdminSectionId, AuthUser } from '../types/admin';

interface AdminNavItem {
  id: AdminSectionId;
  label: string;
  group: string;
  badgeCount?: number;
}

interface AdminShellProps {
  user: AuthUser;
  activeSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId) => void;
  theme: AdminThemeMode;
  onToggleTheme: () => void;
  onLogout: () => void;
  pendingCompanyCount: number;
  draftCourseCount: number;
  lockedUserCount: number;
  adminManagedLessonCount: number;
  toastMessage: string | null;
  onDismissToast: () => void;
  children: React.ReactNode;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function AdminShell({
  user,
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  onLogout,
  pendingCompanyCount,
  draftCourseCount,
  lockedUserCount,
  adminManagedLessonCount,
  toastMessage,
  onDismissToast,
  children,
}: AdminShellProps) {
  const navItems: AdminNavItem[] = [
    { id: 'dashboard', label: 'Tổng quan Vận hành', group: 'Hệ thống' },
    {
      id: 'users',
      label: 'Tài khoản & RBAC',
      group: 'Quản trị Truy cập',
      badgeCount: lockedUserCount > 0 ? lockedUserCount : undefined,
    },
    {
      id: 'companies',
      label: 'Xác minh Doanh nghiệp',
      group: 'Quản trị Truy cập',
      badgeCount: pendingCompanyCount > 0 ? pendingCompanyCount : undefined,
    },
    {
      id: 'courses',
      label: 'Khóa ôn & Giáo trình',
      group: 'CMS Học liệu',
      badgeCount: draftCourseCount > 0 ? draftCourseCount : undefined,
    },
    {
      id: 'studio',
      label: 'Biên soạn Nội dung & IDE',
      group: 'CMS Học liệu',
      badgeCount: adminManagedLessonCount > 0 ? adminManagedLessonCount : undefined,
    },
    { id: 'audit', label: 'Nhật ký Kiểm toán & Sync', group: 'Giám sát' },
  ];

  const activeTitle =
    navItems.find((item) => item.id === activeSection)?.label || 'Tổng quan Vận hành';

  const groups = ['Hệ thống', 'Quản trị Truy cập', 'CMS Học liệu', 'Giám sát'];

  return (
    <div className="admin-layout">
      <aside className="admin-rail" aria-label="Điều hướng Quản trị">
        <div className="rail-brand">
          <div className="rail-brand-mark" aria-hidden="true">
            FS
          </div>
          <div>
            <div className="rail-brand-name">OPS CONTROL</div>
            <div className="rail-brand-sub">Admin Console (:5174)</div>
          </div>
        </div>

        <nav className="rail-nav">
          {groups.map((group) => (
            <div key={group} className="rail-group">
              <div className="rail-group-label">{group}</div>
              <div className="rail-group-items">
                {navItems
                  .filter((item) => item.group === group)
                  .map((item) => {
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`rail-nav-btn ${isActive ? 'is-active' : ''}`}
                        onClick={() => onSelectSection(item.id)}
                      >
                        <span>{item.label}</span>
                        {item.badgeCount !== undefined && (
                          <span className="rail-nav-count">{item.badgeCount}</span>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>
          ))}
        </nav>

        <div className="rail-footer">
          <a
            href={LEARNER_APP_URL}
            className="rail-external-link"
            title="Chuyển sang giao diện Người học và Nhà tuyển dụng"
          >
            Mở Cổng Người học (:5173)
          </a>
        </div>
      </aside>

      <div className="admin-main-column">
        <header className="admin-topbar">
          <div className="topbar-left">
            <span className="topbar-breadcrumb-root">Admin</span>
            <span className="topbar-breadcrumb-sep">/</span>
            <h1 className="topbar-breadcrumb-current">{activeTitle}</h1>
            <span className="topbar-mode-tag">Auth thật · CMS Demo State</span>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="btn-ghost"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Bật giao diện Sáng' : 'Bật giao diện Tối'}
            >
              {theme === 'dark' ? 'Chế độ Sáng' : 'Chế độ Tối'}
            </button>

            <div className="admin-user-chip">
              <span className="admin-avatar" aria-hidden="true">
                {getInitials(user.fullName)}
              </span>
              <div className="admin-user-meta">
                <span className="admin-user-name">{user.fullName}</span>
                <span className="admin-user-role">Quản trị viên hệ thống</span>
              </div>
            </div>

            <button type="button" className="btn-danger-outline" onClick={onLogout}>
              Đăng xuất
            </button>
          </div>
        </header>

        {toastMessage && (
          <div className="admin-toast" role="status">
            <span>{toastMessage}</span>
            <button type="button" className="toast-close-btn" onClick={onDismissToast}>
              Đóng
            </button>
          </div>
        )}

        <main className="admin-workspace">{children}</main>
      </div>
    </div>
  );
}
