import React from 'react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { AuthUser } from '../../types/auth';
import { ThemeToggleButton } from './ThemeToggleButton';

interface AdminHandoffViewProps {
  user: AuthUser;
  adminConsoleUrl: string;
  status: 'probing' | 'unreachable';
  theme: ThemeMode;
  onToggleTheme: () => void;
  onRetryRedirect: () => void;
  onStayInLearnerMode: () => void;
  onLogout: () => void;
}

export function AdminHandoffView({
  user,
  adminConsoleUrl,
  status,
  theme,
  onToggleTheme,
  onRetryRedirect,
  onStayInLearnerMode,
  onLogout,
}: AdminHandoffViewProps) {
  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <div className="auth-wordmark">
          <span className="auth-wordmark-mark" aria-hidden="true">
            FS
          </span>
          <span className="auth-wordmark-text">Fullstack Study Studio</span>
        </div>
        <div className="auth-topbar-actions">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
        </div>
      </header>

      <main className="auth-stage">
        <section className="auth-sheet admin-handoff-sheet" aria-live="polite">
          <div className="admin-handoff-badge">ROLE_ADMIN</div>
          <h1 className="auth-title">Chuyển hướng sang Cổng Quản trị</h1>
          <p className="auth-subtitle">
            Xin chào <strong>{user.fullName}</strong> ({user.email}). Tài khoản Quản trị viên sử
            dụng ứng dụng vận hành độc lập tại <code>{adminConsoleUrl}</code>.
          </p>

          {status === 'probing' ? (
            <div className="admin-handoff-status-box">
              <div className="admin-handoff-status-title">
                Đang mở Cổng Quản trị (Admin Console)...
              </div>
              <p className="admin-handoff-status-desc">
                Phiên đăng nhập được bàn giao an toàn qua HttpOnly Refresh Cookie, không gắn mã
                xác thực lên URL.
              </p>
            </div>
          ) : (
            <div className="admin-handoff-status-box is-warning">
              <div className="admin-handoff-status-title">
                Cổng Quản trị ({adminConsoleUrl}) hiện chưa phản hồi
              </div>
              <p className="admin-handoff-status-desc">
                Bạn đã đăng nhập thành công với quyền Quản trị viên. Hãy khởi chạy server cổng
                Admin bằng lệnh dưới đây rồi bấm thử lại:
              </p>
              <pre className="admin-handoff-cmd">
                <code>npm --prefix ".\admin-frontend" run dev</code>
              </pre>
            </div>
          )}

          <div className="admin-handoff-actions">
            <button type="button" className="auth-submit-btn" onClick={onRetryRedirect}>
              {status === 'probing' ? 'Mở ngay Cổng Quản trị (:5174)' : 'Thử mở lại Cổng Quản trị (:5174)'}
            </button>
            <button
              type="button"
              className="admin-handoff-secondary-btn"
              onClick={onStayInLearnerMode}
            >
              Vào tạm giao diện Người học
            </button>
            <button type="button" className="admin-handoff-danger-btn" onClick={onLogout}>
              Đăng xuất
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
