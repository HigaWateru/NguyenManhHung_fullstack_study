import React, { useMemo, useState } from 'react';
import { ThemeToggleButton } from '../components/layout/ThemeToggleButton';
import { useAuth } from '../context/AuthContext';
import type { ThemeMode } from '../hooks/useTheme';
import '../components/auth.css';

type AuthTabMode = 'login' | 'register';
type RegisterRoleChoice = 'ROLE_LEARNER' | 'ROLE_RECRUITER';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AuthPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function AuthPage({ theme, onToggleTheme }: AuthPageProps) {
  const { login, register, startOAuth2, continueAsGuest, authError, clearError } = useAuth();

  const [tabMode, setTabMode] = useState<AuthTabMode>('login');
  const [roleChoice, setRoleChoice] = useState<RegisterRoleChoice>('ROLE_LEARNER');
  const [fullName, setFullName] = useState<string>('');
  const [companyName, setCompanyName] = useState<string>('');
  const [companyDomain, setCompanyDomain] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [oauthBusy, setOauthBusy] = useState<'google' | 'github' | null>(null);

  const passwordRules = useMemo(
    () => [
      { label: 'Tối thiểu 8 ký tự', met: password.length >= 8 },
      { label: 'Có chữ hoa', met: /[A-Z]/.test(password) },
      { label: 'Có chữ thường', met: /[a-z]/.test(password) },
      { label: 'Có chữ số', met: /\d/.test(password) },
    ],
    [password]
  );

  const allPasswordRulesMet = passwordRules.every((rule) => rule.met);
  const visibleError = localError || authError;

  function switchTab(nextMode: AuthTabMode) {
    setTabMode(nextMode);
    setLocalError(null);
    clearError();
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    clearError();

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setLocalError('Vui lòng nhập địa chỉ email hợp lệ.');
      return;
    }

    if (tabMode === 'login') {
      if (!password) {
        setLocalError('Vui lòng nhập mật khẩu.');
        return;
      }
      setIsSubmitting(true);
      try {
        await login({ email: trimmedEmail, password, rememberMe });
      } catch {
        // Error already stored in AuthContext authError
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (fullName.trim().length < 2) {
      setLocalError('Họ và tên cần tối thiểu 2 ký tự.');
      return;
    }
    if (roleChoice === 'ROLE_RECRUITER' && companyName.trim().length < 2) {
      setLocalError('Vui lòng nhập tên doanh nghiệp để tạo tài khoản Nhà tuyển dụng.');
      return;
    }
    if (!allPasswordRulesMet) {
      setLocalError('Mật khẩu chưa đáp ứng đủ 4 tiêu chí an toàn theo chuẩn SRS.');
      return;
    }

    setIsSubmitting(true);
    try {
      await register({
        fullName: fullName.trim(),
        email: trimmedEmail,
        password,
        role: roleChoice,
        companyName: roleChoice === 'ROLE_RECRUITER' ? companyName.trim() : undefined,
        companyDomain:
          roleChoice === 'ROLE_RECRUITER' && companyDomain.trim()
            ? companyDomain.trim()
            : undefined,
      });
    } catch {
      // Error already stored in AuthContext authError
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleOAuthClick(provider: 'google' | 'github') {
    setLocalError(null);
    clearError();
    setOauthBusy(provider);
    try {
      await startOAuth2(provider);
    } catch {
      setOauthBusy(null);
    }
  }

  return (
    <div className="auth-page">
      <header className="auth-topbar">
        <div className="auth-wordmark">Fullstack Studio</div>
        <div className="auth-topbar-actions">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          <button type="button" className="auth-guest-link" onClick={continueAsGuest}>
            Vào bản demo ngay
          </button>
        </div>
      </header>

      <main className="auth-stage">
        <section className="auth-sheet" aria-labelledby="auth-heading">
          <div className="auth-header">
            <h1 id="auth-heading" className="auth-title">
              {tabMode === 'login' ? 'Đăng nhập vào không gian học tập' : 'Tạo tài khoản mới'}
            </h1>
            <p className="auth-subtitle">
              {tabMode === 'login'
                ? 'Đồng bộ tiến độ ôn tập, bài lab Web IDE và phiên phỏng vấn AI bằng JWT.'
                : 'Khởi tạo hồ sơ bảo mật qua email hoặc liên kết nhanh với Google và GitHub.'}
            </p>
          </div>

          <div className="auth-segmented" role="tablist" aria-label="Chọn chế độ xác thực">
            <button
              type="button"
              role="tab"
              aria-selected={tabMode === 'login'}
              className={`auth-segmented-btn ${tabMode === 'login' ? 'active' : ''}`}
              onClick={() => switchTab('login')}
            >
              Đăng nhập
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tabMode === 'register'}
              className={`auth-segmented-btn ${tabMode === 'register' ? 'active' : ''}`}
              onClick={() => switchTab('register')}
            >
              Đăng ký
            </button>
          </div>

          <div className="auth-oauth-grid">
            <button
              type="button"
              className="auth-oauth-btn"
              disabled={isSubmitting || oauthBusy !== null}
              onClick={() => void handleOAuthClick('google')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.7-5.4 3.7-3.3 0-5.9-2.7-5.9-6s2.6-6 5.9-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.2 14.6 2.3 12 2.3 6.6 2.3 2.3 6.6 2.3 12s4.3 9.7 9.7 9.7c5.6 0 9.3-3.9 9.3-9.5 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
              <span>{oauthBusy === 'google' ? 'Đang chuyển hướng...' : 'Google'}</span>
            </button>

            <button
              type="button"
              className="auth-oauth-btn"
              disabled={isSubmitting || oauthBusy !== null}
              onClick={() => void handleOAuthClick('github')}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  clipRule="evenodd"
                  d="M12 2C6.48 2 2 6.59 2 12.25c0 4.53 2.87 8.37 6.84 9.73.5.09.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.37-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.36 9.36 0 0 1 12 6.84c.85 0 1.71.12 2.51.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.25 10.25 0 0 0 22 12.25C22 6.59 17.52 2 12 2z"
                />
              </svg>
              <span>{oauthBusy === 'github' ? 'Đang chuyển hướng...' : 'GitHub'}</span>
            </button>
          </div>

          <div className="auth-divider">hoặc dùng email</div>

          {visibleError && (
            <div className="auth-error-banner" role="alert">
              <span className="auth-error-title">Không thể xác thực</span>
              <span>{visibleError}</span>
            </div>
          )}

          <form className="auth-form" onSubmit={handleFormSubmit} noValidate>
            {tabMode === 'register' && (
              <>
                <div className="auth-role-row">
                  <span className="auth-label">Vai trò sử dụng</span>
                  <div
                    className="auth-segmented auth-role-toggle"
                    role="radiogroup"
                    aria-label="Chọn vai trò đăng ký"
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={roleChoice === 'ROLE_LEARNER'}
                      className={`auth-segmented-btn ${
                        roleChoice === 'ROLE_LEARNER' ? 'active' : ''
                      }`}
                      onClick={() => setRoleChoice('ROLE_LEARNER')}
                    >
                      Người học
                    </button>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={roleChoice === 'ROLE_RECRUITER'}
                      className={`auth-segmented-btn ${
                        roleChoice === 'ROLE_RECRUITER' ? 'active' : ''
                      }`}
                      onClick={() => setRoleChoice('ROLE_RECRUITER')}
                    >
                      Nhà tuyển dụng
                    </button>
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="auth-fullname" className="auth-label">
                    Họ và tên
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    className="auth-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Nguyễn Văn An"
                    autoComplete="name"
                    required
                  />
                </div>

                {roleChoice === 'ROLE_RECRUITER' && (
                  <>
                    <div className="auth-field">
                      <label htmlFor="auth-company" className="auth-label">
                        Tên doanh nghiệp
                      </label>
                      <input
                        id="auth-company"
                        type="text"
                        className="auth-input"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Công ty Công nghệ ABC"
                        required
                      />
                    </div>
                    <div className="auth-field">
                      <label htmlFor="auth-company-domain" className="auth-label">
                        Tên miền doanh nghiệp (tùy chọn)
                      </label>
                      <input
                        id="auth-company-domain"
                        type="text"
                        className="auth-input"
                        value={companyDomain}
                        onChange={(e) => setCompanyDomain(e.target.value)}
                        placeholder="vietfin.vn"
                      />
                      <span className="profile-helper-text">
                        Hồ sơ doanh nghiệp sẽ khởi tạo ở trạng thái Chờ xác minh.
                      </span>
                    </div>
                  </>
                )}
              </>
            )}

            <div className="auth-field">
              <label htmlFor="auth-email" className="auth-label">
                Email
              </label>
              <input
                id="auth-email"
                type="email"
                className="auth-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@domain.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="auth-password" className="auth-label">
                Mật khẩu
              </label>
              <div className="auth-input-wrap">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="auth-input has-toggle"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  autoComplete={tabMode === 'login' ? 'current-password' : 'new-password'}
                  required
                />
                <button
                  type="button"
                  className="auth-toggle-pw"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPassword ? 'Ẩn' : 'Hiện'}
                </button>
              </div>

              {tabMode === 'register' && (
                <ul className="auth-pw-rules" aria-label="Tiêu chí mật khẩu">
                  {passwordRules.map((rule) => (
                    <li key={rule.label} className={`auth-pw-rule ${rule.met ? 'met' : ''}`}>
                      <span aria-hidden="true">{rule.met ? '✓' : '·'}</span>
                      <span>{rule.label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {tabMode === 'login' && (
              <label className="auth-remember-row">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />
                <span>Ghi nhớ phiên 30 ngày</span>
              </label>
            )}

            <button
              type="submit"
              className="auth-submit-btn"
              disabled={isSubmitting || oauthBusy !== null}
            >
              {isSubmitting
                ? tabMode === 'login'
                  ? 'Đang xác thực JWT...'
                  : 'Đang tạo tài khoản...'
                : tabMode === 'login'
                  ? 'Đăng nhập'
                  : 'Tạo tài khoản'}
            </button>
          </form>

          {tabMode === 'login' && (
            <div className="auth-demo-quickfill">
              <div className="auth-demo-label">Điền nhanh tài khoản trải nghiệm</div>
              <div className="auth-demo-grid">
                <button
                  type="button"
                  className="auth-demo-chip"
                  onClick={() => {
                    setEmail('learner@fullstack.local');
                    setPassword('Study@2026');
                    setLocalError(null);
                  }}
                >
                  Người học
                </button>
                <button
                  type="button"
                  className="auth-demo-chip"
                  onClick={() => {
                    setEmail('hr@vietfin.vn');
                    setPassword('Recruiter@2026');
                    setLocalError(null);
                  }}
                >
                  Nhà tuyển dụng
                </button>
                <button
                  type="button"
                  className="auth-demo-chip"
                  onClick={() => {
                    setEmail('admin@fullstack.local');
                    setPassword('Admin@2026');
                    setLocalError(null);
                  }}
                >
                  Quản trị viên
                </button>
              </div>
            </div>
          )}

          <details className="auth-spec-disclosure">
            <summary className="auth-spec-summary">
              <span>Cách phiên JWT và OAuth2 hoạt động</span>
              <span className="auth-spec-chevron" aria-hidden="true">
                ▾
              </span>
            </summary>
            <div className="auth-spec-body">
              <div>
                Access Token chuẩn <code>RS256</code> (hiệu lực 15 phút) chỉ lưu trong bộ nhớ
                JavaScript và gửi qua header <code>Authorization: Bearer</code>.
              </div>
              <div>
                Refresh Token nằm trong cookie <code>HttpOnly</code> kèm cơ chế xoay vòng và phát
                hiện dùng lại khi gọi <code>/api/v1/auth/refresh</code>.
              </div>
              <div>
                OAuth2 Google và GitHub sử dụng luồng PKCE kèm mã đổi một lần và tự động liên kết
                nếu trùng email đã xác thực.
              </div>
            </div>
          </details>
        </section>
      </main>
    </div>
  );
}
