import React, { useState } from 'react';
import type { AdminThemeMode } from '../hooks/useAdminTheme';
import { AdminAuthError, adminAuthService, LEARNER_APP_URL } from '../services/adminAuthService';
import type { AuthUser } from '../types/admin';

interface AdminAccessGuardProps {
  status: 'loading' | 'unauthenticated' | 'forbidden';
  user: AuthUser | null;
  errorMessage: string | null;
  theme: AdminThemeMode;
  onToggleTheme: () => void;
  onAuthenticated: (user: AuthUser) => void;
  onLogout: () => void;
}

export function AdminAccessGuard({
  status,
  user,
  errorMessage,
  theme,
  onToggleTheme,
  onAuthenticated,
  onLogout,
}: AdminAccessGuardProps) {
  const [showInlineLogin, setShowInlineLogin] = useState<boolean>(false);
  const [email, setEmail] = useState<string>('admin@fullstack.local');
  const [password, setPassword] = useState<string>('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  async function handleInlineLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    if (!email.trim() || !password) {
      setLoginError('Vui lòng nhập email và mật khẩu Quản trị viên.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await adminAuthService.login(email.trim(), password, true);
      onAuthenticated(res.user);
    } catch (err) {
      if (err instanceof AdminAuthError) {
        setLoginError(err.message);
      } else {
        setLoginError('Không thể đăng nhập tới Backend Auth.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="guard-page">
      <header className="guard-topbar">
        <div className="guard-brand">
          <span className="guard-brand-mark" aria-hidden="true">
            OP
          </span>
          <div>
            <div className="guard-brand-title">Fullstack Admin Console</div>
            <div className="guard-brand-sub">Operations & Content Control Plane</div>
          </div>
        </div>
        <button
          type="button"
          className="btn-ghost"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
        >
          {theme === 'dark' ? 'Giao diện Sáng' : 'Giao diện Tối'}
        </button>
      </header>

      <main className="guard-stage">
        <section className="guard-card">
          {status === 'loading' && (
            <>
              <div className="status-pill is-info">Xác thực phiên</div>
              <h1 className="guard-title">Đang kiểm tra quyền Quản trị viên...</h1>
              <p className="guard-desc">
                Cổng Admin (:5174) đang trao đổi cookie phiên HttpOnly từ trang Đăng nhập dùng
                chung ({LEARNER_APP_URL}) thông qua Backend Auth.
              </p>
            </>
          )}

          {status === 'unauthenticated' && (
            <>
              <div className="status-pill is-warning">Chưa có phiên Quản trị</div>
              <h1 className="guard-title">Yêu cầu đăng nhập tại Cổng dùng chung</h1>
              <p className="guard-desc">
                Hệ thống sử dụng một trang Đăng nhập duy nhất tại{' '}
                <code>{LEARNER_APP_URL}</code>. Khi đăng nhập bằng tài khoản{' '}
                <code>ROLE_ADMIN</code>, trình duyệt sẽ tự động bàn giao sang đây.
              </p>

              {errorMessage && <div className="inline-alert is-warning">{errorMessage}</div>}

              <div className="guard-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => window.location.assign(LEARNER_APP_URL)}
                >
                  Quay lại trang Đăng nhập dùng chung (:5173)
                </button>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowInlineLogin((prev) => !prev)}
                >
                  {showInlineLogin
                    ? 'Ẩn form đăng nhập dự phòng'
                    : 'Đăng nhập trực tiếp qua Backend Auth (khi :5173 đang đóng)'}
                </button>
              </div>

              {showInlineLogin && (
                <form className="guard-inline-form" onSubmit={(e) => void handleInlineLogin(e)}>
                  {loginError && <div className="inline-alert is-danger">{loginError}</div>}
                  <div className="field-group">
                    <label htmlFor="admin-email" className="field-label">
                      Email Quản trị viên
                    </label>
                    <input
                      id="admin-email"
                      type="email"
                      className="field-input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="username"
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="admin-password" className="field-label">
                      Mật khẩu
                    </label>
                    <input
                      id="admin-password"
                      type="password"
                      className="field-input"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Nhập mật khẩu tài khoản Admin"
                      autoComplete="current-password"
                    />
                  </div>
                  <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting ? 'Đang xác thực Backend Auth...' : 'Đăng nhập vào Cổng Admin'}
                  </button>
                </form>
              )}
            </>
          )}

          {status === 'forbidden' && (
            <>
              <div className="status-pill is-danger">403 Forbidden</div>
              <h1 className="guard-title">Không có quyền truy cập Cổng Quản trị</h1>
              <p className="guard-desc">
                Tài khoản hiện tại <strong>{user?.fullName}</strong> ({user?.email}) chỉ có vai
                trò <code>{user?.roles.join(', ')}</code>. Khu vực này yêu cầu quyền{' '}
                <code>ROLE_ADMIN</code>.
              </p>
              <div className="guard-actions">
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => window.location.assign(LEARNER_APP_URL)}
                >
                  Quay về Cổng Người học (:5173)
                </button>
                <button type="button" className="btn-danger" onClick={onLogout}>
                  Đăng xuất tài khoản này
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
