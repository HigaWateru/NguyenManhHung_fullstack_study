import React from 'react';
import { NotificationBellMenu } from '../../components/layout/NotificationBellMenu';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthUser } from '../../types/auth';
import type { AdminSectionId } from '../types/admin';

interface AdminShellProps {
  user: AuthUser;
  activeSection: AdminSectionId;
  onSelectSection: (section: AdminSectionId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchToLearnerMode: () => void;
  onLogout: () => void;
  counts: {
    users: number;
    pendingCompaniesAndProfiles: number;
    courses: number;
    lessons: number;
    auditLogs: number;
  };
  toastMessage: string | null;
  onDismissToast: () => void;
  storageModeLabel?: string;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<AdminSectionId, string> = {
  dashboard: 'Tổng quan Hệ thống',
  users: 'Quản lý Tài khoản',
  companies: 'Kiểm duyệt Doanh nghiệp',
  courses: 'Khóa học hệ thống',
  studio: 'Biên soạn Nội dung Học tập',
  audit: 'Nhật ký Hoạt động',
  forum: 'Kiểm duyệt Diễn đàn',
};

export function AdminShell({
  user,
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  onSwitchToLearnerMode,
  onLogout,
  counts,
  toastMessage,
  onDismissToast,
  storageModeLabel,
  children,
}: AdminShellProps) {
  const navGroups: Array<{
    groupLabel: string;
    items: Array<{ id: AdminSectionId; label: string; count?: number }>;
  }> = [
    {
      groupLabel: 'Vận hành & Bảo mật',
      items: [
        { id: 'dashboard', label: 'Tổng quan hệ thống' },
        { id: 'users', label: 'Tài khoản & Phân quyền', count: counts.users },
        {
          id: 'companies',
          label: 'Kiểm duyệt Doanh nghiệp',
          count: counts.pendingCompaniesAndProfiles,
        },
      ],
    },
    {
      groupLabel: 'Học liệu & Biên soạn',
      items: [
        { id: 'courses', label: 'Khóa học hệ thống', count: counts.courses },
        { id: 'studio', label: 'Biên soạn Bài học', count: counts.lessons },
      ],
    },
    {
      groupLabel: 'Cộng đồng & Giám sát',
      items: [
        { id: 'forum', label: 'Kiểm duyệt Diễn đàn' },
        { id: 'audit', label: 'Nhật ký Hoạt động', count: counts.auditLogs },
      ],
    },
  ];

  const initials = (user.fullName || user.email || 'AD')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  return (
    <div className="ops-scope">
      <div className="admin-layout">
        <aside className="admin-rail" aria-label="Điều hướng Quản trị">
          <div className="rail-brand">
            <div className="rail-brand-mark">AD</div>
            <div>
              <div className="rail-brand-name">ADMIN CONSOLE</div>
              <div className="rail-brand-sub">{storageModeLabel || 'Quản trị nền tảng'}</div>
            </div>
          </div>

          <nav className="rail-nav">
            {navGroups.map((group) => (
              <div key={group.groupLabel} className="rail-group">
                <div className="rail-group-label">{group.groupLabel}</div>
                <div className="rail-group-items">
                  {group.items.map((item) => {
                    const isActive = activeSection === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`rail-nav-btn ${isActive ? 'is-active' : ''}`}
                        onClick={() => onSelectSection(item.id)}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <span>{item.label}</span>
                        {typeof item.count === 'number' && (
                          <span className="rail-nav-count">{item.count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          <div className="rail-footer">
            <button
              type="button"
              className="rail-external-link"
              onClick={onSwitchToLearnerMode}
            >
              Xem giao diện Người học
            </button>
          </div>
        </aside>

        <div className="admin-main-column">
          <header className="admin-topbar">
            <div className="topbar-left">
              <span className="topbar-breadcrumb-root">Cổng Quản trị</span>
              <span className="topbar-breadcrumb-sep">/</span>
              <h1 className="topbar-breadcrumb-current">{SECTION_TITLES[activeSection]}</h1>
            </div>

            <div className="topbar-right">
              <NotificationBellMenu
                user={user}
                role="ADMIN"
                onNavigate={(target) => onSelectSection(target as AdminSectionId)}
              />
              <button type="button" className="btn-ghost" onClick={onToggleTheme}>
                {theme === 'dark' ? 'Giao diện Sáng' : 'Giao diện Tối'}
              </button>

              <div className="admin-user-chip">
                <div className="admin-avatar">{initials}</div>
                <div className="admin-user-meta">
                  <span className="admin-user-name">{user.fullName}</span>
                  <span className="admin-user-role">Quản trị viên</span>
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
    </div>
  );
}
