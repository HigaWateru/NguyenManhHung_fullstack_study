import React from 'react';
import { NotificationBellMenu } from '../../components/layout/NotificationBellMenu';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthUser } from '../../types/auth';
import type { RecruiterSectionId } from '../types/recruiter';

interface RecruiterShellProps {
  user: AuthUser;
  companyName: string;
  companyVerified: boolean;
  activeSection: RecruiterSectionId;
  onSelectSection: (section: RecruiterSectionId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchToLearnerMode: () => void;
  onLogout: () => void;
  counts: {
    hiringProfiles: number;
    banks: number;
    activeInvites: number;
    candidates: number;
  };
  toastMessage: string | null;
  onDismissToast: () => void;
  children: React.ReactNode;
}

const SECTION_TITLES: Record<RecruiterSectionId, string> = {
  dashboard: 'Tổng quan Tuyển dụng',
  'company-hiring': 'Hồ sơ Công ty & Tiêu chí tuyển dụng',
  banks: 'Ngân hàng Đề phỏng vấn',
  invites: 'Quản lý Mã mời Ứng viên',
  candidates: 'Hồ sơ Ứng viên & Kết quả',
  forum: 'Diễn đàn Cộng đồng',
};

export function RecruiterShell({
  user,
  companyName,
  companyVerified,
  activeSection,
  onSelectSection,
  theme,
  onToggleTheme,
  onSwitchToLearnerMode,
  onLogout,
  counts,
  toastMessage,
  onDismissToast,
  children,
}: RecruiterShellProps) {
  const navGroups: Array<{
    groupLabel: string;
    items: Array<{ id: RecruiterSectionId; label: string; count?: number }>;
  }> = [
    {
      groupLabel: 'Không gian Doanh nghiệp',
      items: [
        { id: 'dashboard', label: 'Tổng quan tuyển dụng' },
        {
          id: 'company-hiring',
          label: 'Hồ sơ & Tiêu chí tuyển dụng',
          count: counts.hiringProfiles,
        },
      ],
    },
    {
      groupLabel: 'Đề thi & Sàng lọc',
      items: [
        { id: 'banks', label: 'Ngân hàng đề phỏng vấn', count: counts.banks },
        { id: 'invites', label: 'Mã mời ứng viên', count: counts.activeInvites },
        { id: 'candidates', label: 'Kết quả ứng viên', count: counts.candidates },
      ],
    },
    {
      groupLabel: 'Cộng đồng',
      items: [{ id: 'forum', label: 'Diễn đàn thảo luận' }],
    },
  ];

  const initials = (user.fullName || user.email || 'HR')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');

  return (
    <div className="ops-scope">
      <div className="admin-layout">
        <aside className="admin-rail" aria-label="Điều hướng Nhà tuyển dụng">
          <div className="rail-brand">
            <div className="recruiter-brand-mark">HR</div>
            <div>
              <div className="rail-brand-name">RECRUITER PORTAL</div>
              <div className="rail-brand-sub">
                {companyName} · {companyVerified ? 'Đã xác minh' : 'Chờ xác minh'}
              </div>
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
              <span className="topbar-breadcrumb-root">Cổng Tuyển dụng</span>
              <span className="topbar-breadcrumb-sep">/</span>
              <h1 className="topbar-breadcrumb-current">{SECTION_TITLES[activeSection]}</h1>
            </div>

            <div className="topbar-right">
              <NotificationBellMenu
                user={user}
                role="RECRUITER"
                onNavigate={(target) => onSelectSection(target as RecruiterSectionId)}
              />
              <button type="button" className="btn-ghost" onClick={onToggleTheme}>
                {theme === 'dark' ? 'Giao diện Sáng' : 'Giao diện Tối'}
              </button>

              <div className="admin-user-chip">
                <div className="admin-avatar recruiter-avatar">{initials}</div>
                <div className="admin-user-meta">
                  <span className="admin-user-name">{user.fullName}</span>
                  <span className="admin-user-role">Nhà tuyển dụng</span>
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
