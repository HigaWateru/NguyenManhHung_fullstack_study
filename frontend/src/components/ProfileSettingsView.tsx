import React, { useEffect, useMemo, useState } from 'react';
import type { LearnerPreferences } from '../data/demoData';
import type {
  AuthUser,
  ChangePasswordRequest,
  CompanyRegistrationRequest,
  SetPasswordRequest,
  UpdateProfileRequest,
} from '../types/auth';

export type ProfileSectionTab = 'info' | 'goals' | 'company' | 'security';

interface ProfileSettingsViewProps {
  user: AuthUser;
  preferences: LearnerPreferences | null;
  initialSection?: ProfileSectionTab;
  onUpdateProfile: (req: UpdateProfileRequest) => Promise<AuthUser>;
  onUploadAvatar: (file: File) => Promise<AuthUser>;
  onDeleteAvatar: () => Promise<AuthUser>;
  onChangePassword: (req: ChangePasswordRequest) => Promise<void>;
  onSetPassword: (req: SetPasswordRequest) => Promise<AuthUser>;
  onRegisterCompany: (req: CompanyRegistrationRequest) => Promise<AuthUser>;
  onEditLearningGoals: () => void;
  onBack: () => void;
}

function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function ProfileSettingsView({
  user,
  preferences,
  initialSection = 'info',
  onUpdateProfile,
  onUploadAvatar,
  onDeleteAvatar,
  onChangePassword,
  onSetPassword,
  onRegisterCompany,
  onEditLearningGoals,
  onBack,
}: ProfileSettingsViewProps) {
  const [activeTab, setActiveTab] = useState<ProfileSectionTab>(initialSection);

  // Profile fields
  const [fullName, setFullName] = useState<string>(user.fullName);
  const [avatarUrl, setAvatarUrl] = useState<string>(user.avatarUrl || '');
  const [headline, setHeadline] = useState<string>(user.headline || '');
  const [companyName, setCompanyName] = useState<string>(user.companyName || '');
  const [bio, setBio] = useState<string>(user.bio || '');
  const [githubUrl, setGithubUrl] = useState<string>(user.githubUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState<string>(user.linkedinUrl || '');
  const [profileSaving, setProfileSaving] = useState<boolean>(false);
  const [avatarUploading, setAvatarUploading] = useState<boolean>(false);
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Password fields
  const [currentPassword, setCurrentPassword] = useState<string>('');
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [passwordSaving, setPasswordSaving] = useState<boolean>(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Company registration fields
  const [regCompanyName, setRegCompanyName] = useState<string>(user.companyName || '');
  const [regCompanyDomain, setRegCompanyDomain] = useState<string>(user.companyDomain || '');
  const [regCompanyLogoUrl, setRegCompanyLogoUrl] = useState<string>('');
  const [companySaving, setCompanySaving] = useState<boolean>(false);
  const [companyFeedback, setCompanyFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    setActiveTab(initialSection);
  }, [initialSection]);

  useEffect(() => {
    setFullName(user.fullName);
    setAvatarUrl(user.avatarUrl || '');
    setHeadline(user.headline || '');
    setCompanyName(user.companyName || '');
    setBio(user.bio || '');
    setGithubUrl(user.githubUrl || '');
    setLinkedinUrl(user.linkedinUrl || '');
    setRegCompanyName(user.companyName || '');
    setRegCompanyDomain(user.companyDomain || '');
  }, [user]);

  const passwordRules = useMemo(
    () => [
      { label: 'Tối thiểu 8 ký tự', met: newPassword.length >= 8 },
      { label: 'Có chữ hoa', met: /[A-Z]/.test(newPassword) },
      { label: 'Có chữ thường', met: /[a-z]/.test(newPassword) },
      { label: 'Có chữ số', met: /\d/.test(newPassword) },
    ],
    [newPassword]
  );

  const hasLocalPassword = user.providers.includes('LOCAL');
  const allPasswordRulesMet = passwordRules.every((rule) => rule.met);
  const userInitial = (fullName || user.email || 'U').trim().charAt(0).toUpperCase();
  const companyStatus = user.companyVerificationStatus || null;
  const companyStatusLabel =
    companyStatus === 'VERIFIED'
      ? 'Đã xác minh'
      : companyStatus === 'REJECTED'
        ? 'Từ chối'
        : companyStatus === 'PENDING'
          ? 'Chờ xác minh'
          : 'Chưa đăng ký';

  async function handleAvatarFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setProfileFeedback(null);

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setProfileFeedback({
        type: 'error',
        message: 'Chỉ hỗ trợ ảnh định dạng PNG, JPG hoặc WebP.',
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileFeedback({
        type: 'error',
        message: 'Kích thước ảnh tải lên Cloudinary tối đa là 2MB.',
      });
      return;
    }

    setAvatarUploading(true);
    try {
      const updated = await onUploadAvatar(file);
      setAvatarUrl(updated.avatarUrl || '');
      setProfileFeedback({
        type: 'success',
        message: 'Đã tải ảnh đại diện lên Cloudinary và lưu vào hồ sơ.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Không thể tải ảnh lên Cloudinary.',
      });
    } finally {
      setAvatarUploading(false);
    }
  }

  async function handleRemoveAvatar() {
    setProfileFeedback(null);
    if (!user.avatarUrl) {
      setAvatarUrl('');
      return;
    }
    setAvatarUploading(true);
    try {
      await onDeleteAvatar();
      setAvatarUrl('');
      setProfileFeedback({
        type: 'success',
        message: 'Đã xóa ảnh đại diện khỏi hồ sơ và Cloudinary.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Không thể xóa ảnh đại diện.',
      });
    } finally {
      setAvatarUploading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileFeedback(null);

    if (fullName.trim().length < 2) {
      setProfileFeedback({
        type: 'error',
        message: 'Họ và tên cần tối thiểu 2 ký tự.',
      });
      return;
    }
    if (!isValidHttpUrl(githubUrl) || !isValidHttpUrl(linkedinUrl)) {
      setProfileFeedback({
        type: 'error',
        message: 'Liên kết GitHub hoặc LinkedIn phải bắt đầu bằng https:// hoặc http://.',
      });
      return;
    }

    setProfileSaving(true);
    try {
      await onUpdateProfile({
        fullName: fullName.trim(),
        avatarUrl: avatarUrl.trim() || null,
        headline: headline.trim() || null,
        bio: bio.trim() || null,
        companyName: companyName.trim() || null,
        githubUrl: githubUrl.trim() || null,
        linkedinUrl: linkedinUrl.trim() || null,
      });
      setProfileFeedback({
        type: 'success',
        message: 'Đã lưu thay đổi hồ sơ cá nhân.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Không thể lưu thay đổi hồ sơ.',
      });
    } finally {
      setProfileSaving(false);
    }
  }

  async function handleChangePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setPasswordFeedback(null);

    if (hasLocalPassword && !currentPassword) {
      setPasswordFeedback({
        type: 'error',
        message: 'Vui lòng nhập mật khẩu hiện tại.',
      });
      return;
    }
    if (!allPasswordRulesMet) {
      setPasswordFeedback({
        type: 'error',
        message: 'Mật khẩu mới chưa đáp ứng đủ 4 tiêu chí an toàn.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        message: 'Xác nhận mật khẩu mới chưa khớp.',
      });
      return;
    }

    setPasswordSaving(true);
    try {
      if (hasLocalPassword) {
        await onChangePassword({
          currentPassword,
          newPassword,
        });
        setPasswordFeedback({
          type: 'success',
          message: 'Đã cập nhật mật khẩu thành công.',
        });
      } else {
        await onSetPassword({ newPassword });
        setPasswordFeedback({
          type: 'success',
          message: 'Đã đặt mật khẩu cục bộ thành công. Bạn có thể đăng nhập bằng email và mật khẩu này.',
        });
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Không thể cập nhật mật khẩu.',
      });
    } finally {
      setPasswordSaving(false);
    }
  }

  async function handleCompanySubmit(e: React.FormEvent) {
    e.preventDefault();
    setCompanyFeedback(null);

    if (regCompanyName.trim().length < 2) {
      setCompanyFeedback({
        type: 'error',
        message: 'Tên doanh nghiệp cần tối thiểu 2 ký tự.',
      });
      return;
    }
    if (regCompanyDomain.trim().length < 3 || !regCompanyDomain.includes('.')) {
      setCompanyFeedback({
        type: 'error',
        message: 'Vui lòng nhập tên miền doanh nghiệp hợp lệ (ví dụ: vietfin.vn).',
      });
      return;
    }
    if (!isValidHttpUrl(regCompanyLogoUrl)) {
      setCompanyFeedback({
        type: 'error',
        message: 'Liên kết logo doanh nghiệp phải bắt đầu bằng https:// hoặc http://.',
      });
      return;
    }

    setCompanySaving(true);
    try {
      await onRegisterCompany({
        name: regCompanyName.trim(),
        domain: regCompanyDomain.trim(),
        logoUrl: regCompanyLogoUrl.trim() || null,
      });
      setCompanyFeedback({
        type: 'success',
        message: 'Đã gửi hồ sơ doanh nghiệp. Trạng thái hiện tại là Chờ xác minh.',
      });
    } catch (err) {
      setCompanyFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Không thể gửi hồ sơ doanh nghiệp.',
      });
    } finally {
      setCompanySaving(false);
    }
  }

  const roleLabel = user.roles.includes('ROLE_ADMIN')
    ? 'Quản trị viên'
    : user.roles.includes('ROLE_RECRUITER')
      ? 'Nhà tuyển dụng'
      : 'Người học';

  return (
    <div className="studio-page-container">
      <div className="course-detail-nav">
        <button type="button" className="btn-text-action" onClick={onBack}>
          ← Quay lại danh mục khóa ôn
        </button>
        <span className="course-meta-inline">
          {roleLabel} · {user.email}
        </span>
      </div>

      <div className="studio-page-header">
        <div>
          <h1 className="page-display-title">Hồ sơ cá nhân</h1>
          <p className="page-lead">
            Quản lý ảnh đại diện, thông tin giới thiệu, mục tiêu ôn tập và bảo mật tài khoản của bạn.
          </p>
        </div>
      </div>

      <div className="view-toolbar-row">
        <div className="segmented-row segmented-compact" role="tablist" aria-label="Mục hồ sơ cá nhân">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'info'}
            className={`segmented-item ${activeTab === 'info' ? 'active' : ''}`}
            onClick={() => setActiveTab('info')}
          >
            Thông tin cá nhân
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'goals'}
            className={`segmented-item ${activeTab === 'goals' ? 'active' : ''}`}
            onClick={() => setActiveTab('goals')}
          >
            Mục tiêu ôn tập
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'company'}
            className={`segmented-item ${activeTab === 'company' ? 'active' : ''}`}
            onClick={() => setActiveTab('company')}
          >
            Doanh nghiệp
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'security'}
            className={`segmented-item ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => setActiveTab('security')}
          >
            Bảo mật &amp; mật khẩu
          </button>
        </div>
      </div>

      {activeTab === 'info' && (
        <form onSubmit={handleSaveProfile} className="profile-form">
          <div className="profile-avatar-row">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={fullName || user.email}
                className="profile-avatar-lg-img"
              />
            ) : (
              <div className="profile-avatar-lg-initials" aria-hidden="true">
                {userInitial}
              </div>
            )}

            <div className="profile-avatar-controls">
              <div className="profile-avatar-title">Ảnh đại diện (Cloudinary CDN)</div>
              <p className="profile-helper-text">
                Tải ảnh PNG, JPG hoặc WebP (tối đa 2MB) lên Cloudinary CDN, hoặc dán trực tiếp URL ảnh HTTPS.
              </p>
              <div className="profile-avatar-btns">
                <label className="btn-secondary-surface profile-upload-label">
                  {avatarUploading ? 'Đang tải lên Cloudinary...' : 'Tải ảnh lên Cloudinary'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="visually-hidden"
                    disabled={avatarUploading}
                    onChange={(e) => void handleAvatarFileChange(e)}
                  />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    className="btn-text-action"
                    disabled={avatarUploading}
                    onClick={() => void handleRemoveAvatar()}
                  >
                    Xóa ảnh
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="profile-grid-2">
            <div className="form-group">
              <label htmlFor="profile-fullname" className="field-label">
                Họ và tên
              </label>
              <input
                id="profile-fullname"
                type="text"
                className="studio-input"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="profile-email" className="field-label">
                Email tài khoản
              </label>
              <input
                id="profile-email"
                type="email"
                className="studio-input"
                value={user.email}
                disabled
              />
            </div>
          </div>

          <div className="profile-grid-2">
            <div className="form-group">
              <label htmlFor="profile-headline" className="field-label">
                Chức danh / Vị trí hiện tại
              </label>
              <input
                id="profile-headline"
                type="text"
                className="studio-input"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                placeholder="VD: Fullstack Engineer (Java & React)"
              />
            </div>

            <div className="form-group">
              <label htmlFor="profile-company" className="field-label">
                Công ty / Tổ chức
              </label>
              <input
                id="profile-company"
                type="text"
                className="studio-input"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="VD: VietFin Tech hoặc Sinh viên ĐH Bách Khoa"
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="profile-avatar-url" className="field-label">
              Đường dẫn ảnh đại diện (tùy chọn)
            </label>
            <input
              id="profile-avatar-url"
              type="text"
              className="studio-input"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/<cloud-name>/image/upload/..."
            />
          </div>

          <div className="form-group">
            <div className="profile-label-row">
              <label htmlFor="profile-bio" className="field-label">
                Giới thiệu ngắn
              </label>
              <span className="profile-char-count">{bio.length}/300</span>
            </div>
            <textarea
              id="profile-bio"
              className="profile-textarea"
              maxLength={300}
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Mô tả ngắn kinh nghiệm, định hướng công việc và chuyên môn chính..."
            />
          </div>

          <div className="profile-grid-2">
            <div className="form-group">
              <label htmlFor="profile-github" className="field-label">
                Liên kết GitHub
              </label>
              <input
                id="profile-github"
                type="url"
                className="studio-input"
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/username"
              />
            </div>

            <div className="form-group">
              <label htmlFor="profile-linkedin" className="field-label">
                Liên kết LinkedIn
              </label>
              <input
                id="profile-linkedin"
                type="url"
                className="studio-input"
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/username"
              />
            </div>
          </div>

          {profileFeedback && (
            <div
              className={
                profileFeedback.type === 'success' ? 'profile-feedback-success' : 'inline-alert'
              }
              role="status"
            >
              {profileFeedback.message}
            </div>
          )}

          <div className="profile-submit-row">
            <button type="submit" className="btn-primary-cobalt" disabled={profileSaving}>
              {profileSaving ? 'Đang lưu...' : 'Lưu thay đổi'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'goals' && (
        <div className="profile-panel-section">
          <h2 className="section-heading">Mục tiêu ôn tập hiện tại</h2>
          <p className="panel-lead">
            Các lựa chọn này giúp lọc tab Đề xuất cho bạn trong danh mục Khóa ôn.
          </p>

          <dl className="profile-summary-list">
            <div className="profile-summary-row">
              <dt>Vị trí hướng tới</dt>
              <dd>{preferences?.targetRole || 'Chưa thiết lập'}</dd>
            </div>
            <div className="profile-summary-row">
              <dt>Ngôn ngữ &amp; công nghệ ưu tiên</dt>
              <dd>
                {preferences?.preferredLanguages.length
                  ? preferences.preferredLanguages.join(', ')
                  : 'Chưa thiết lập'}
              </dd>
            </div>
            <div className="profile-summary-row">
              <dt>Cấp độ mục tiêu</dt>
              <dd>{preferences?.targetLevel || 'Chưa thiết lập'}</dd>
            </div>
          </dl>

          <div className="profile-submit-row">
            <button
              type="button"
              className="btn-primary-cobalt"
              onClick={onEditLearningGoals}
            >
              Cập nhật mục tiêu ôn tập
            </button>
          </div>
        </div>
      )}

      {activeTab === 'company' && (
        <div className="profile-panel-section">
          <div className="profile-security-block">
            <h2 className="section-heading">Trạng thái hồ sơ doanh nghiệp</h2>
            <dl className="profile-summary-list">
              <div className="profile-summary-row">
                <dt>Tên doanh nghiệp</dt>
                <dd>{user.companyName || 'Chưa đăng ký'}</dd>
              </div>
              <div className="profile-summary-row">
                <dt>Tên miền</dt>
                <dd>{user.companyDomain || 'Chưa thiết lập'}</dd>
              </div>
              <div className="profile-summary-row">
                <dt>Trạng thái xác minh</dt>
                <dd>
                  <span
                    className={
                      companyStatus === 'VERIFIED' ? 'syllabus-status done' : 'syllabus-status'
                    }
                  >
                    {companyStatusLabel}
                  </span>
                </dd>
              </div>
            </dl>
          </div>

          {companyStatus === 'VERIFIED' ? (
            <p className="profile-helper-text">
              Hồ sơ doanh nghiệp đã được xác minh. Vui lòng liên hệ quản trị viên nếu bạn cần cập nhật tên miền.
            </p>
          ) : (
            <form onSubmit={handleCompanySubmit} className="profile-password-form">
              <h2 className="section-heading">
                {companyStatus
                  ? 'Cập nhật & gửi lại hồ sơ doanh nghiệp'
                  : 'Đăng ký hồ sơ doanh nghiệp'}
              </h2>
              <p className="panel-lead">
                Đăng ký doanh nghiệp sẽ nâng cấp tài khoản sang vai trò Nhà tuyển dụng với trạng thái Chờ xác minh để quản trị viên phê duyệt.
              </p>

              <div className="profile-grid-2">
                <div className="form-group">
                  <label htmlFor="profile-reg-company-name" className="field-label">
                    Tên doanh nghiệp
                  </label>
                  <input
                    id="profile-reg-company-name"
                    type="text"
                    className="studio-input"
                    value={regCompanyName}
                    onChange={(e) => setRegCompanyName(e.target.value)}
                    placeholder="VD: VietFin Tech"
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="profile-reg-company-domain" className="field-label">
                    Tên miền công ty
                  </label>
                  <input
                    id="profile-reg-company-domain"
                    type="text"
                    className="studio-input"
                    value={regCompanyDomain}
                    onChange={(e) => setRegCompanyDomain(e.target.value)}
                    placeholder="VD: vietfin.vn"
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="profile-reg-company-logo" className="field-label">
                  Đường dẫn logo doanh nghiệp (tùy chọn)
                </label>
                <input
                  id="profile-reg-company-logo"
                  type="url"
                  className="studio-input"
                  value={regCompanyLogoUrl}
                  onChange={(e) => setRegCompanyLogoUrl(e.target.value)}
                  placeholder="https://res.cloudinary.com/..."
                />
              </div>

              {companyFeedback && (
                <div
                  className={
                    companyFeedback.type === 'success'
                      ? 'profile-feedback-success'
                      : 'inline-alert'
                  }
                  role="status"
                >
                  {companyFeedback.message}
                </div>
              )}

              <div className="profile-submit-row">
                <button type="submit" className="btn-primary-cobalt" disabled={companySaving}>
                  {companySaving
                    ? 'Đang gửi hồ sơ...'
                    : companyStatus
                      ? 'Gửi lại hồ sơ xác minh'
                      : 'Gửi đăng ký doanh nghiệp'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {activeTab === 'security' && (
        <div className="profile-panel-section">
          <div className="profile-security-block">
            <h2 className="section-heading">Phương thức đăng nhập đang liên kết</h2>
            <ul className="profile-provider-list">
              <li>
                <span>Email &amp; mật khẩu cục bộ</span>
                <span className={hasLocalPassword ? 'syllabus-status done' : 'syllabus-status'}>
                  {hasLocalPassword ? 'Đã kích hoạt' : 'Chưa thiết lập'}
                </span>
              </li>
              <li>
                <span>Google OAuth2</span>
                <span className={user.providers.includes('GOOGLE') ? 'syllabus-status done' : 'syllabus-status'}>
                  {user.providers.includes('GOOGLE') ? 'Đã liên kết' : 'Chưa liên kết'}
                </span>
              </li>
              <li>
                <span>GitHub OAuth2</span>
                <span className={user.providers.includes('GITHUB') ? 'syllabus-status done' : 'syllabus-status'}>
                  {user.providers.includes('GITHUB') ? 'Đã liên kết' : 'Chưa liên kết'}
                </span>
              </li>
            </ul>
          </div>

          <form onSubmit={handleChangePasswordSubmit} className="profile-password-form">
            <h2 className="section-heading">
              {hasLocalPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu cục bộ'}
            </h2>
            {!hasLocalPassword && (
              <p className="profile-helper-text">
                Tài khoản này đang đăng nhập qua OAuth2. Đặt mật khẩu cục bộ để có thể đăng nhập trực tiếp bằng email khi cần.
              </p>
            )}

            {hasLocalPassword && (
              <div className="form-group">
                <label htmlFor="profile-current-pw" className="field-label">
                  Mật khẩu hiện tại
                </label>
                <input
                  id="profile-current-pw"
                  type="password"
                  className="studio-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoComplete="current-password"
                />
              </div>
            )}

            <div className="profile-grid-2">
              <div className="form-group">
                <label htmlFor="profile-new-pw" className="field-label">
                  Mật khẩu mới
                </label>
                <input
                  id="profile-new-pw"
                  type="password"
                  className="studio-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>

              <div className="form-group">
                <label htmlFor="profile-confirm-pw" className="field-label">
                  Xác nhận mật khẩu mới
                </label>
                <input
                  id="profile-confirm-pw"
                  type="password"
                  className="studio-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                />
              </div>
            </div>

            <ul className="profile-pw-rules" aria-label="Tiêu chí mật khẩu mạnh">
              {passwordRules.map((rule) => (
                <li key={rule.label} className={rule.met ? 'met' : ''}>
                  {rule.met ? '✓' : '·'} {rule.label}
                </li>
              ))}
            </ul>

            {passwordFeedback && (
              <div
                className={
                  passwordFeedback.type === 'success' ? 'profile-feedback-success' : 'inline-alert'
                }
                role="status"
              >
                {passwordFeedback.message}
              </div>
            )}

            <div className="profile-submit-row">
              <button type="submit" className="btn-primary-cobalt" disabled={passwordSaving}>
                {passwordSaving
                  ? 'Đang cập nhật...'
                  : hasLocalPassword
                    ? 'Cập nhật mật khẩu'
                    : 'Đặt mật khẩu cục bộ'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
