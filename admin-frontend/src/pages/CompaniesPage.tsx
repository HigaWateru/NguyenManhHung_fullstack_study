import React, { useMemo, useState } from 'react';
import type { AdminCompanyRecord, CompanyVerificationStatus } from '../types/admin';

interface CompaniesPageProps {
  companies: AdminCompanyRecord[];
  onVerifyCompany: (
    companyId: string,
    status: Exclude<CompanyVerificationStatus, 'PENDING'>,
    reason: string
  ) => void;
}

const COMPANY_STATUS_LABEL: Record<CompanyVerificationStatus, string> = {
  PENDING: 'Chờ xác minh',
  VERIFIED: 'Đã xác minh',
  REJECTED: 'Từ chối',
};

export function CompaniesPage({ companies, onVerifyCompany }: CompaniesPageProps) {
  const [filterStatus, setFilterStatus] = useState<'ALL' | CompanyVerificationStatus>('ALL');
  const [reasonByCompany, setReasonByCompany] = useState<Record<string, string>>({});
  const [errorByCompany, setErrorByCompany] = useState<Record<string, string>>({});

  const visibleCompanies = useMemo(() => {
    if (filterStatus === 'ALL') return companies;
    return companies.filter((c) => c.verificationStatus === filterStatus);
  }, [companies, filterStatus]);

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

  return (
    <div className="admin-section-stack">
      <div className="toolbar-row">
        <select
          className="toolbar-select"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as 'ALL' | CompanyVerificationStatus)}
          aria-label="Lọc trạng thái doanh nghiệp"
        >
          <option value="ALL">Tất cả trạng thái ({companies.length})</option>
          <option value="PENDING">
            Chờ xác minh ({companies.filter((c) => c.verificationStatus === 'PENDING').length})
          </option>
          <option value="VERIFIED">
            Đã xác minh ({companies.filter((c) => c.verificationStatus === 'VERIFIED').length})
          </option>
          <option value="REJECTED">
            Từ chối ({companies.filter((c) => c.verificationStatus === 'REJECTED').length})
          </option>
        </select>
      </div>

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
                <span className="meta-k">Email HR</span>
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
                Phê duyệt (VERIFIED)
              </button>
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => handleDecision(company.id, 'REJECTED')}
              >
                Từ chối (REJECTED)
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
