import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { LearnerPreferences } from '../../data/demoData';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthSessionMode, AuthUser } from '../../types/auth';
import type { WorkspaceView } from './StudioNavbar';

interface LeftNavDrawerProps {
  isOpen: boolean;
  activeView: WorkspaceView;
  user: AuthUser | null;
  authMode: AuthSessionMode | null;
  preferences: LearnerPreferences | null;
  theme: ThemeMode;
  onClose: () => void;
  onClickWordmark: () => void;
  onSelectView: (view: WorkspaceView) => void;
  onToggleTheme: () => void;
  onOpenAuthPage: () => void;
  onEditProfile: () => void;
  onEditLearningGoals: () => void;
  onOpenSecurity: () => void;
  staffPortalShortcut?: { label: string; onOpen: () => void };
  onLogout: () => void;
}

const PRIMARY_NAV_ITEMS: Array<{
  id: Exclude<WorkspaceView, 'profile'>;
  label: string;
}> = [
  { id: 'courses', label: 'Khóa ôn' },
  { id: 'study', label: 'Phòng học' },
  { id: 'interview', label: 'Phỏng vấn AI' },
  { id: 'banks', label: 'Ngân hàng đề' },
  { id: 'forum', label: 'Diễn đàn cộng đồng' },
  { id: 'progress', label: 'Tiến độ' },
];

function renderNavIcon(id: Exclude<WorkspaceView, 'profile'>) {
  switch (id) {
    case 'courses':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case 'study':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      );
    case 'interview':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      );
    case 'banks':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M7 8h10M7 12h10M7 16h6" />
        </svg>
      );
    case 'forum':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M17 8h2a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-2v4l-4-4H9a1.994 1.994 0 0 1-1.414-.586" />
          <path d="M15 4H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2v4l4-4h4a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z" />
        </svg>
      );
    case 'progress':
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <line x1="18" y1="20" x2="18" y2="10" />
          <line x1="12" y1="20" x2="12" y2="4" />
          <line x1="6" y1="20" x2="6" y2="14" />
        </svg>
      );
  }
}

export function LeftNavDrawer({
  isOpen,
  activeView,
  user,
  authMode,
  preferences,
  theme,
  onClose,
  onClickWordmark,
  onSelectView,
  onToggleTheme,
  onOpenAuthPage,
  onEditProfile,
  onEditLearningGoals,
  onOpenSecurity,
  staffPortalShortcut,
  onLogout,
}: LeftNavDrawerProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  const isAuthenticated = Boolean(user && authMode !== 'GUEST');
  const isLight = theme === 'light';

  const handleAction = (cb: () => void) => {
    cb();
    onClose();
  };

  const drawerMarkup = (
    <div className={`nav-drawer-root ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen}>
      <div
        className={`nav-drawer-backdrop ${isOpen ? 'is-open' : ''}`}
        onClick={onClose}
      />

      <aside
        id="studio-left-drawer"
        className={`nav-drawer-panel ${isOpen ? 'is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label="Điều hướng Fullstack Studio"
      >
        <div className="nav-drawer-head">
          <button
            type="button"
            className="studio-wordmark"
            onClick={() => handleAction(onClickWordmark)}
          >
            Fullstack Studio
          </button>

          <button
            ref={closeBtnRef}
            type="button"
            className="nav-drawer-close"
            onClick={onClose}
            aria-label="Đóng menu điều hướng"
            title="Đóng menu (Esc)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <nav className="nav-drawer-scroll" aria-label="Danh mục chức năng">
          <div className="nav-drawer-group">
            <div className="nav-drawer-group-label">Không gian làm việc</div>
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`nav-drawer-item ${active ? 'active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => handleAction(() => onSelectView(item.id))}
                >
                  <span className="nav-drawer-icon">{renderNavIcon(item.id)}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          <hr className="nav-drawer-divider" />

          {staffPortalShortcut && (
            <>
              <div className="nav-drawer-group">
                <div className="nav-drawer-group-label">Cổng Vận hành Nội bộ</div>
                <button
                  type="button"
                  className="nav-drawer-item"
                  onClick={() => handleAction(staffPortalShortcut.onOpen)}
                >
                  <span className="nav-drawer-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="18" height="18" rx="2" />
                      <path d="M9 3v18M3 9h6" />
                    </svg>
                  </span>
                  <span>{staffPortalShortcut.label}</span>
                </button>
              </div>
              <hr className="nav-drawer-divider" />
            </>
          )}

          <div className="nav-drawer-group">
            <div className="nav-drawer-group-label">Tài khoản &amp; Giao diện</div>
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  className={`nav-drawer-item ${activeView === 'profile' ? 'active' : ''}`}
                  onClick={() => handleAction(onEditProfile)}
                >
                  <span className="nav-drawer-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </span>
                  <span>Hồ sơ cá nhân</span>
                </button>
                <button
                  type="button"
                  className="nav-drawer-item"
                  onClick={() => handleAction(onEditLearningGoals)}
                >
                  <span className="nav-drawer-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  </span>
                  <span>Đổi mục tiêu ôn tập</span>
                </button>
                <button
                  type="button"
                  className="nav-drawer-item"
                  onClick={() => handleAction(onOpenSecurity)}
                >
                  <span className="nav-drawer-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                    </svg>
                  </span>
                  <span>Đổi mật khẩu</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                className="nav-drawer-item"
                onClick={() => handleAction(onOpenAuthPage)}
              >
                <span className="nav-drawer-icon">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                    <polyline points="10 17 15 12 10 7" />
                    <line x1="15" y1="12" x2="3" y2="12" />
                  </svg>
                </span>
                <span>Đăng nhập tài khoản</span>
              </button>
            )}

            <button
              type="button"
              className="nav-drawer-item"
              onClick={onToggleTheme}
            >
              <span className="nav-drawer-icon">
                {isLight ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                )}
              </span>
              <span>Giao diện: {isLight ? 'Sáng' : 'Tối'}</span>
            </button>
          </div>
        </nav>

        <div className="nav-drawer-foot">
          {isAuthenticated && user ? (
            <>
              <div className="nav-drawer-user-summary">
                <div className="nav-drawer-user-name">{user.fullName}</div>
                <div className="nav-drawer-user-meta">
                  {preferences
                    ? `${preferences.targetRole} · ${preferences.targetLevel}`
                    : user.email}
                </div>
              </div>
              <button
                type="button"
                className="nav-drawer-logout"
                onClick={() => handleAction(onLogout)}
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <div className="nav-drawer-user-meta">Chế độ xem thử (Khách)</div>
          )}
        </div>
      </aside>
    </div>
  );

  if (typeof document === 'undefined') {
    return null;
  }
  return createPortal(drawerMarkup, document.body);
}
