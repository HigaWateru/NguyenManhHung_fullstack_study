import type { LearnerPreferences } from '../../data/demoData';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthSessionMode, AuthUser } from '../../types/auth';
import { AccountMenu } from './AccountMenu';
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
  onLogout: () => void;
}

const NAV_TABS: Array<{ id: Exclude<WorkspaceView, 'profile'>; label: string }> = [
  { id: 'courses', label: 'Khóa ôn' },
  { id: 'study', label: 'Phòng học' },
  { id: 'interview', label: 'Phỏng vấn AI' },
  { id: 'banks', label: 'Ngân hàng đề' },
  { id: 'progress', label: 'Tiến độ' },
];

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
  onLogout,
}: StudioNavbarProps) {
  return (
    <header className="studio-navbar">
      <button type="button" className="studio-wordmark" onClick={onClickWordmark}>
        Fullstack Studio
      </button>

      <nav className="studio-nav-tabs" aria-label="Điều hướng chức năng chính">
        {NAV_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            className={`studio-nav-tab ${activeView === tab.id ? 'active' : ''}`}
            onClick={() => onSelectView(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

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
  );
}
