import { useState } from 'react';
import type { LearnerPreferences } from '../../data/demoData';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthSessionMode, AuthUser } from '../../types/auth';
import { AccountMenu } from './AccountMenu';
import { LeftNavDrawer } from './LeftNavDrawer';
import { ThemeToggleButton } from './ThemeToggleButton';

export type WorkspaceView = 'courses' | 'study' | 'interview' | 'banks' | 'progress' | 'profile';

interface StudioNavbarProps {
  activeView: WorkspaceView;
  user: AuthUser | null;
  authMode: AuthSessionMode | null;
  preferences: LearnerPreferences | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onClickWordmark: () => void;
  onSelectView: (view: WorkspaceView) => void;
  onOpenAuthPage: () => void;
  onEditProfile: () => void;
  onEditLearningGoals: () => void;
  onOpenSecurity: () => void;
  staffPortalShortcut?: { label: string; onOpen: () => void };
  onLogout: () => void;
}

const VIEW_LABELS: Record<WorkspaceView, string> = {
  courses: 'Khóa ôn',
  study: 'Phòng học',
  interview: 'Phỏng vấn AI',
  banks: 'Ngân hàng đề',
  progress: 'Tiến độ',
  profile: 'Hồ sơ cá nhân',
};

export function StudioNavbar({
  activeView,
  user,
  authMode,
  preferences,
  theme,
  onToggleTheme,
  onClickWordmark,
  onSelectView,
  onOpenAuthPage,
  onEditProfile,
  onEditLearningGoals,
  onOpenSecurity,
  staffPortalShortcut,
  onLogout,
}: StudioNavbarProps) {
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);

  return (
    <>
      <header className="studio-navbar">
        <div className="studio-nav-left">
          <button
            type="button"
            className="nav-drawer-trigger"
            onClick={() => setDrawerOpen(true)}
            aria-label="Mở menu điều hướng"
            aria-expanded={drawerOpen}
            aria-controls="studio-left-drawer"
            title="Mở menu điều hướng"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <line x1="4" y1="6" x2="20" y2="6" />
              <line x1="4" y1="12" x2="20" y2="12" />
              <line x1="4" y1="18" x2="20" y2="18" />
            </svg>
          </button>

          <button type="button" className="studio-wordmark" onClick={onClickWordmark}>
            Fullstack Studio
          </button>

          <span className="studio-nav-slash" aria-hidden="true">
            /
          </span>
          <span className="studio-current-section">{VIEW_LABELS[activeView]}</span>
        </div>

        <div className="studio-nav-right">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          <AccountMenu
            user={user}
            authMode={authMode}
            preferences={preferences}
            onOpenAuthPage={onOpenAuthPage}
            onEditProfile={onEditProfile}
            onEditLearningGoals={onEditLearningGoals}
            onOpenSecurity={onOpenSecurity}
            onLogout={onLogout}
          />
        </div>
      </header>

      <LeftNavDrawer
        isOpen={drawerOpen}
        activeView={activeView}
        user={user}
        authMode={authMode}
        preferences={preferences}
        theme={theme}
        onClose={() => setDrawerOpen(false)}
        onClickWordmark={onClickWordmark}
        onSelectView={onSelectView}
        onToggleTheme={onToggleTheme}
        onOpenAuthPage={onOpenAuthPage}
        onEditProfile={onEditProfile}
        onEditLearningGoals={onEditLearningGoals}
        onOpenSecurity={onOpenSecurity}
        staffPortalShortcut={staffPortalShortcut}
        onLogout={onLogout}
      />
    </>
  );
}
