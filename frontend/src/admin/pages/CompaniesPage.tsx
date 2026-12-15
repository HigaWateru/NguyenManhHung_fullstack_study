import React, { useMemo, useState } from 'react';
import type {
  AdminCompanyRecord,
  AdminHiringProfileRecord,
  CompanyVerificationStatus,
  HiringProfileApprovalStatus,
} from '../types/admin';

interface CompaniesPageProps {
  companies: AdminCompanyRecord[];
  hiringProfiles: AdminHiringProfileRecord[];
  onVerifyCompany: (
    companyId: string,
    status: Exclude<CompanyVerificationStatus, 'PENDING'>,
    reason: string
  ) => void;
  onReviewHiringProfile: (
    profileId: string,
    status: Extract<HiringProfileApprovalStatus, 'APPROVED' | 'REJECTED'>,
    reason: string
  ) => void;
}

type ReviewTab = 'companies' | 'hiring-profiles';

const COMPANY_STATUS_LABEL: Record<CompanyVerificationStatus, string> = {
  PENDING: 'Chờ xác minh',
  VERIFIED: 'Đã xác minh',
  REJECTED: 'Từ chối',
};

const HIRING_PROFILE_STATUS_LABEL: Record<HiringProfileApprovalStatus, string> = {
  DRAFT: 'Bản nháp',
  PENDING_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
};

export function CompaniesPage({
  companies,
  hiringProfiles,
  onVerifyCompany,
  onReviewHiringProfile,
}: CompaniesPageProps) {
  const [activeTab, setActiveTab] = useState<ReviewTab>('companies');
  const [filterStatus, setFilterStatus] = useState<'ALL' | CompanyVerificationStatus>('ALL');
  const [reasonByCompany, setReasonByCompany] = useState<Record<string, string>>({});
  const [errorByCompany, setErrorByCompany] = useState<Record<string, string>>({});

  const [profileFilter, setProfileFilter] = useState<'ALL' | HiringProfileApprovalStatus>('ALL');
  const [reasonByProfile, setReasonByProfile] = useState<Record<string, string>>({});
  const [errorByProfile, setErrorByProfile] = useState<Record<string, string>>({});

  const pendingCompaniesCount = companies.filter((c) => c.verificationStatus === 'PENDING').length;
  const pendingProfilesCount = hiringProfiles.filter(
    (p) => p.approvalStatus === 'PENDING_REVIEW'
  ).length;

  const visibleCompanies = useMemo(() => {
    if (filterStatus === 'ALL') return companies;
    return companies.filter((c) => c.verificationStatus === filterStatus);
  }, [companies, filterStatus]);

  const visibleProfiles = useMemo(() => {
    if (profileFilter === 'ALL') return hiringProfiles;
    return hiringProfiles.filter((p) => p.approvalStatus === profileFilter);
  }, [hiringProfiles, profileFilter]);

  function handleDecision(
    companyId: string,
    status: Exclude<CompanyVerificationStatus, 'PENDING'>
  ) {
    const reason = (reasonByCompany[companyId] || '').trim();
    if (reason.length < 5) {
      setErrorByCompany((prev) => ({
        ...prev,
        [companyId]: 'Vui lòng nhập lý do duyệt hoặc từ chối (tối thiểu 5 ký tự).',
      }));
      return;
    }
    setErrorByCompany((prev) => {
      const next = { ...prev };
      delete next[companyId];
      return next;
    });
    onVerifyCompany(companyId, status, reason);
  }

  function handleProfileDecision(
    profileId: string,
    status: Extract<HiringProfileApprovalStatus, 'APPROVED' | 'REJECTED'>
  ) {
    const reason = (reasonByProfile[profileId] || '').trim();
    if (reason.length < 5) {
      setErrorByProfile((prev) => ({
        ...prev,
        [profileId]: 'Vui lòng nhập nhận xét kiểm duyệt (tối thiểu 5 ký tự).',
      }));
      return;
    }
    setErrorByProfile((prev) => {
      const next = { ...prev };
      delete next[profileId];
      return next;
    });
    onReviewHiringProfile(profileId, status, reason);
  }

  return (
    <div className="admin-section-stack">
      <div className="ops-header-bar">
        <div className="ops-header-tabs" role="tablist" aria-label="Phân mục kiểm duyệt">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'companies'}
            className={`ops-tab-btn ${activeTab === 'companies' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('companies')}
          >
            <span>Xác minh Doanh nghiệp</span>
            <span className="ops-tab-badge">{pendingCompaniesCount}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'hiring-profiles'}
            className={`ops-tab-btn ${activeTab === 'hiring-profiles' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('hiring-profiles')}
          >
            <span>Tiêu chí Tuyển dụng</span>
            <span className="ops-tab-badge">{pendingProfilesCount}</span>
          </button>
        </div>

        {activeTab === 'companies' ? (
          <select
            className="toolbar-select"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'ALL' | CompanyVerificationStatus)}
            aria-label="Lọc trạng thái doanh nghiệp"
          >
            <option value="ALL">Tất cả trạng thái ({companies.length})</option>
            <option value="PENDING">Chờ xác minh ({pendingCompaniesCount})</option>
            <option value="VERIFIED">
              Đã xác minh ({companies.filter((c) => c.verificationStatus === 'VERIFIED').length})
            </option>
            <option value="REJECTED">
              Từ chối ({companies.filter((c) => c.verificationStatus === 'REJECTED').length})
            </option>
          </select>
        ) : (
          <select
            className="toolbar-select"
            value={profileFilter}
            onChange={(e) =>
              setProfileFilter(e.target.value as 'ALL' | HiringProfileApprovalStatus)
            }
            aria-label="Lọc trạng thái tiêu chí tuyển dụng"
          >
            <option value="ALL">Tất cả tiêu chí ({hiringProfiles.length})</option>
            <option value="PENDING_REVIEW">Chờ duyệt ({pendingProfilesCount})</option>
            <option value="APPROVED">
              Đã duyệt ({hiringProfiles.filter((p) => p.approvalStatus === 'APPROVED').length})
            </option>
            <option value="REJECTED">
              Từ chối ({hiringProfiles.filter((p) => p.approvalStatus === 'REJECTED').length})
            </option>
          </select>
        )}
      </div>

      {activeTab === 'companies' && (
        <section className="admin-section-stack">
          <p className="panel-subtitle">
            Đối chiếu tên miền và email doanh nghiệp trước khi cấp quyền tạo bộ đề và khóa ôn công
            khai.
          </p>

          <div className="company-grid">
            {visibleCompanies.map((company) => (
              <article key={company.id} className="panel-card company-card">
                <div className="company-card-top">
                  <div>
                    <h2 className="panel-title">{company.name}</h2>
                    <div className="cell-secondary mono-text">{company.domain}</div>
                  </div>
                  <span
                    className={`badge-pill ${
                      company.verificationStatus === 'VERIFIED'
                        ? 'is-success'
                        : company.verificationStatus === 'PENDING'
                          ? 'is-warning'
                          : 'is-danger'
                    }`}
                  >
                    {COMPANY_STATUS_LABEL[company.verificationStatus]}
                  </span>
                </div>

                <div className="company-meta-grid">
                  <div>
                    <span className="meta-k">Người đại diện</span>
                    <span className="meta-v">{company.ownerName}</span>
                  </div>
                  <div>
                    <span className="meta-k">Email liên hệ</span>
                    <span className="meta-v mono-text">{company.ownerEmail}</span>
                  </div>
                  <div>
                    <span className="meta-k">Khóa ôn công khai</span>
                    <span className="meta-v tabular-cell">{company.publicCourseCount} khóa</span>
                  </div>
                  <div>
                    <span className="meta-k">Bộ đề phỏng vấn</span>
                    <span className="meta-v tabular-cell">{company.questionBankCount} bộ đề</span>
                  </div>
                </div>

                {company.reviewedReason && (
                  <div className="inline-alert is-info">
                    Ghi chú gần nhất: {company.reviewedReason}
                  </div>
                )}

                {errorByCompany[company.id] && (
                  <div className="inline-alert is-danger">{errorByCompany[company.id]}</div>
                )}

                <div className="field-group">
                  <label htmlFor={`reason-${company.id}`} className="field-label">
                    Lý do phê duyệt / từ chối
                  </label>
                  <input
                    id={`reason-${company.id}`}
                    type="text"
                    className="field-input"
                    value={reasonByCompany[company.id] || ''}
                    onChange={(e) =>
                      setReasonByCompany((prev) => ({ ...prev, [company.id]: e.target.value }))
                    }
                    placeholder="Ví dụ: Đã kiểm tra tên miền chính chủ và email HR."
                  />
                </div>

                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-primary-sm"
                    onClick={() => handleDecision(company.id, 'VERIFIED')}
                  >
                    Phê duyệt
                  </button>
                  <button
                    type="button"
                    className="btn-danger-outline"
                    onClick={() => handleDecision(company.id, 'REJECTED')}
                  >
                    Từ chối
                  </button>
                </div>
              </article>
            ))}
            {visibleCompanies.length === 0 && (
              <div className="empty-state-box">Không có doanh nghiệp nào khớp bộ lọc.</div>
            )}
          </div>
        </section>
      )}

      {activeTab === 'hiring-profiles' && (
        <section className="admin-section-stack">
          <p className="panel-subtitle">
            Kiểm duyệt bộ trọng số và kỹ năng yêu cầu của doanh nghiệp trước khi áp dụng cho gợi ý
            phù hợp công việc.
          </p>

          <div className="company-grid">
            {visibleProfiles.map((hp) => {
              const weightTotal =
                hp.weights.fundamentals +
                hp.weights.systemDesign +
                hp.weights.coding +
                hp.weights.problemSolving +
                hp.weights.communication;
              return (
                <article key={hp.id} className="panel-card company-card">
                  <div className="company-card-top">
                    <div>
                      <h2 className="panel-title">
                        {hp.companyName}: {hp.positionTitle}
                      </h2>
                      <div className="cell-secondary">
                        Cấp độ: <strong>{hp.targetLevel}</strong> · Ngưỡng đạt:{' '}
                        <strong className="tabular-cell">{hp.minPassScore}/100</strong> · Gửi bởi{' '}
                        <span className="mono-text">{hp.submittedByEmail}</span>
                      </div>
                    </div>
                    <span
                      className={`badge-pill ${
                        hp.approvalStatus === 'APPROVED'
                          ? 'is-success'
                          : hp.approvalStatus === 'PENDING_REVIEW'
                            ? 'is-warning'
                            : 'is-danger'
                      }`}
                    >
                      {HIRING_PROFILE_STATUS_LABEL[hp.approvalStatus]}
                    </span>
                  </div>

                  <div className="company-meta-grid">
                    <div>
                      <span className="meta-k">Trọng số 5 tiêu chí (Tổng {weightTotal}%)</span>
                      <span className="meta-v tabular-cell">
                        Nền tảng {hp.weights.fundamentals}% · Thiết kế {hp.weights.systemDesign}% ·
                        Code {hp.weights.coding}% · Giải quyết vấn đề {hp.weights.problemSolving}% ·
                        Giao tiếp {hp.weights.communication}%
                      </span>
                    </div>
                    <div>
                      <span className="meta-k">Kỹ năng bắt buộc</span>
                      <span className="meta-v">{hp.mustHaveSkills.join(', ')}</span>
                    </div>
                  </div>

                  {hp.reviewedReason && (
                    <div className="inline-alert is-info">Nhận xét duyệt: {hp.reviewedReason}</div>
                  )}

                  {errorByProfile[hp.id] && (
                    <div className="inline-alert is-danger">{errorByProfile[hp.id]}</div>
                  )}

                  <div className="field-group">
                    <label htmlFor={`hp-reason-${hp.id}`} className="field-label">
                      Nhận xét kiểm duyệt
                    </label>
                    <input
                      id={`hp-reason-${hp.id}`}
                      type="text"
                      className="field-input"
                      value={reasonByProfile[hp.id] || ''}
                      onChange={(e) =>
                        setReasonByProfile((prev) => ({ ...prev, [hp.id]: e.target.value }))
                      }
                      placeholder="Ví dụ: Trọng số cân đối, kỹ năng yêu cầu rõ ràng."
                    />
                  </div>

                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn-primary-sm"
                      onClick={() => handleProfileDecision(hp.id, 'APPROVED')}
                    >
                      Phê duyệt
                    </button>
                    <button
                      type="button"
                      className="btn-danger-outline"
                      onClick={() => handleProfileDecision(hp.id, 'REJECTED')}
                    >
                      Từ chối
                    </button>
                  </div>
                </article>
              );
            })}
            {visibleProfiles.length === 0 && (
              <div className="empty-state-box">Không có bộ tiêu chí nào khớp bộ lọc.</div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
