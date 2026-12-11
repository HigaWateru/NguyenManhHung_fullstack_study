import { useEffect, useRef, useState } from 'react';
import type { LearnerPreferences } from '../../data/demoData';
import type { AuthSessionMode, AuthUser } from '../../types/auth';

interface AccountMenuProps {
  user: AuthUser | null;
  authMode: AuthSessionMode | null;
  preferences: LearnerPreferences | null;
  onOpenAuthPage: () => void;
  onEditProfile: () => void;
  onEditLearningGoals: () => void;
  onOpenSecurity: () => void;
  onLogout: () => void;
}

export function AccountMenu({
  user,
  authMode,
  preferences,
  onOpenAuthPage,
  onEditProfile,
  onEditLearningGoals,
  onOpenSecurity,
  onLogout,
}: AccountMenuProps) {
  const [showAccountMenu, setShowAccountMenu] = useState<boolean>(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showAccountMenu) return;
    function handleOutsideClick(event: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setShowAccountMenu(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [showAccountMenu]);

  if (authMode === 'GUEST' || !user) {
    return (
      <button type="button" className="account-trigger-btn" onClick={onOpenAuthPage}>
        Đăng nhập
      </button>
    );
  }

  const userInitial = (user.fullName || user.email || 'U').trim().charAt(0).toUpperCase();
  const roleLabel = user.roles.includes('ROLE_ADMIN')
    ? 'Quản trị viên'
    : user.roles.includes('ROLE_RECRUITER')
      ? 'Nhà tuyển dụng'
      : 'Người học';

  return (
    <div className="account-menu-anchor" ref={accountMenuRef}>
      <button
        type="button"
        className="account-trigger-btn"
        aria-expanded={showAccountMenu}
        aria-haspopup="dialog"
        onClick={() => setShowAccountMenu((prev) => !prev)}
      >
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={user.fullName} className="account-avatar-img" />
        ) : (
          <span className="account-avatar-initials" aria-hidden="true">
            {userInitial}
          </span>
        )}
        <span>{user.fullName}</span>
      </button>

      {showAccountMenu && (
        <div className="account-popover" role="dialog" aria-label="Hồ sơ người dùng">
          <div className="account-popover-head">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.fullName}
                className="account-popover-avatar-img"
              />
            ) : (
              <span className="account-popover-avatar-initials" aria-hidden="true">
                {userInitial}
              </span>
            )}
            <div className="account-popover-identity">
              <div className="account-popover-name">{user.fullName}</div>
              <div className="account-popover-email">{user.email}</div>
            </div>
          </div>

          <dl className="account-info-grid">
            <div className="account-info-row">
              <dt>Vai trò</dt>
              <dd>{roleLabel}</dd>
            </div>
            <div className="account-info-row">
              <dt>Chức danh</dt>
              <dd>{user.headline || 'Chưa cập nhật'}</dd>
            </div>
            {user.companyName && (
              <div className="account-info-row">
                <dt>Đơn vị</dt>
                <dd>{user.companyName}</dd>
              </div>
            )}
            {preferences && (
              <div className="account-info-row">
                <dt>Mục tiêu</dt>
                <dd>
                  {preferences.targetRole} ({preferences.targetLevel})
                </dd>
              </div>
            )}
          </dl>

          <div className="account-menu-list">
            <button
              type="button"
              className="account-menu-item"
              onClick={() => {
                setShowAccountMenu(false);
                onEditProfile();
              }}
            >
              Chỉnh sửa hồ sơ
            </button>
            <button
              type="button"
              className="account-menu-item"
              onClick={() => {
                setShowAccountMenu(false);
                onEditLearningGoals();
              }}
            >
              Đổi mục tiêu ôn tập
            </button>
            <button
              type="button"
              className="account-menu-item"
              onClick={() => {
                setShowAccountMenu(false);
                onOpenSecurity();
              }}
            >
              Đổi mật khẩu
            </button>
            <button
              type="button"
              className="account-menu-logout"
              onClick={() => {
                setShowAccountMenu(false);
                onLogout();
              }}
            >
              Đăng xuất
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
