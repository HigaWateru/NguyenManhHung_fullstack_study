import React, { useMemo, useState } from 'react';
import type {
  InviteStatus,
  RecruiterInviteRecord,
  RecruiterQuestionBank,
} from '../types/recruiter';

interface RecruiterInvitesPageProps {
  banks: RecruiterQuestionBank[];
  invites: RecruiterInviteRecord[];
  onCreateInvite: (payload: {
    bankId: string;
    candidateName: string;
    candidateEmail: string;
    expiryDays: number;
    maxAttempts: number;
  }) => void;
  onRevokeInvite: (inviteId: string) => void;
  onCopyInviteToken: (token: string) => void;
}

const INVITE_STATUS_LABEL: Record<InviteStatus, string> = {
  ACTIVE: 'Đang hiệu lực',
  COMPLETED: 'Đã hoàn thành',
  EXPIRED: 'Hết hạn',
  REVOKED: 'Đã thu hồi',
};

export function RecruiterInvitesPage({
  banks,
  invites,
  onCreateInvite,
  onRevokeInvite,
  onCopyInviteToken,
}: RecruiterInvitesPageProps) {
  const privateBanks = useMemo(
    () => banks.filter((b) => b.visibility === 'PRIVATE_INVITE'),
    [banks]
  );

  const [selectedBankId, setSelectedBankId] = useState<string>(
    privateBanks[0]?.id || banks[0]?.id || ''
  );
  const [candidateName, setCandidateName] = useState<string>('');
  const [candidateEmail, setCandidateEmail] = useState<string>('');
  const [expiryDays, setExpiryDays] = useState<number>(7);
  const [maxAttempts, setMaxAttempts] = useState<number>(2);
  const [statusFilter, setStatusFilter] = useState<'ALL' | InviteStatus>('ALL');

  const visibleInvites = useMemo(() => {
    if (statusFilter === 'ALL') return invites;
    return invites.filter((i) => i.status === statusFilter);
  }, [invites, statusFilter]);

  function handleIssueSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedBankId || !candidateName.trim() || !candidateEmail.trim()) return;
    onCreateInvite({
      bankId: selectedBankId,
      candidateName: candidateName.trim(),
      candidateEmail: candidateEmail.trim(),
      expiryDays,
      maxAttempts,
    });
    setCandidateName('');
    setCandidateEmail('');
  }

  return (
    <div className="admin-section-stack">
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Phát hành Mã mời Ứng viên</h2>
            <p className="panel-subtitle">
              Mã mời chỉ mở đúng bộ đề được chọn và gửi kết quả trực tiếp về bảng đánh giá ứng
              viên.
            </p>
          </div>
        </div>

        <form className="drawer-form" onSubmit={handleIssueSubmit}>
          <div className="three-col-fields">
            <div className="field-group">
              <label className="field-label" htmlFor="inv-bank-select">
                Bộ đề mời riêng
              </label>
              <select
                id="inv-bank-select"
                className="field-input"
                value={selectedBankId}
                onChange={(e) => setSelectedBankId(e.target.value)}
              >
                {privateBanks.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="inv-cand-name">
                Họ tên ứng viên
              </label>
              <input
                id="inv-cand-name"
                className="field-input"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                placeholder="Ví dụ: Nguyễn Văn An"
                required
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="inv-cand-email">
                Email ứng viên
              </label>
              <input
                id="inv-cand-email"
                type="email"
                className="field-input"
                value={candidateEmail}
                onChange={(e) => setCandidateEmail(e.target.value)}
                placeholder="an.nguyen@gmail.com"
                required
              />
            </div>
          </div>

          <div className="two-col-fields">
            <div className="field-group">
              <label className="field-label" htmlFor="inv-expiry">
                Hiệu lực (ngày)
              </label>
              <input
                id="inv-expiry"
                type="number"
                min={1}
                max={30}
                className="field-input tabular-cell"
                value={expiryDays}
                onChange={(e) => setExpiryDays(Number(e.target.value) || 7)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="inv-attempts">
                Số lượt làm tối đa
              </label>
              <input
                id="inv-attempts"
                type="number"
                min={1}
                max={5}
                className="field-input tabular-cell"
                value={maxAttempts}
                onChange={(e) => setMaxAttempts(Number(e.target.value) || 1)}
              />
            </div>
          </div>

          <div className="drawer-actions">
            <button type="submit" className="btn-primary-sm">
              + Cấp mã mời ứng viên
            </button>
          </div>
        </form>
      </section>

      <div className="toolbar-row">
        <select
          className="toolbar-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | InviteStatus)}
          aria-label="Lọc trạng thái mã mời"
        >
          <option value="ALL">Tất cả mã mời ({invites.length})</option>
          <option value="ACTIVE">
            Đang hiệu lực ({invites.filter((i) => i.status === 'ACTIVE').length})
          </option>
          <option value="COMPLETED">
            Đã hoàn thành ({invites.filter((i) => i.status === 'COMPLETED').length})
          </option>
          <option value="REVOKED">
            Đã thu hồi ({invites.filter((i) => i.status === 'REVOKED').length})
          </option>
        </select>
      </div>

      <section className="panel-card table-card">
        <div className="table-scroll">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Mã mời & Liên kết</th>
                <th>Ứng viên</th>
                <th>Bộ đề áp dụng</th>
                <th>Lượt / Hạn dùng</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visibleInvites.map((inv) => (
                <tr key={inv.id}>
                  <td>
                    <div className="invite-link-box">
                      <span>{inv.token}</span>
                      <button
                        type="button"
                        className="btn-ghost-sm"
                        onClick={() => onCopyInviteToken(inv.token)}
                      >
                        Sao chép
                      </button>
                    </div>
                  </td>
                  <td>
                    <div className="cell-primary">{inv.candidateName}</div>
                    <div className="cell-secondary mono-text">{inv.candidateEmail}</div>
                  </td>
                  <td>
                    <div className="cell-primary">{inv.bankTitle}</div>
                    <div className="cell-secondary">Tạo ngày: {inv.createdAt}</div>
                  </td>
                  <td className="tabular-cell">
                    <div>
                      {inv.attemptsUsed}/{inv.maxAttempts} lượt
                    </div>
                    <div className="cell-secondary">Hết hạn: {inv.expiresAt}</div>
                  </td>
                  <td>
                    <span
                      className={`badge-pill ${
                        inv.status === 'ACTIVE'
                          ? 'is-accent'
                          : inv.status === 'COMPLETED'
                            ? 'is-success'
                            : 'is-danger'
                      }`}
                    >
                      {INVITE_STATUS_LABEL[inv.status]}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn-danger-sm"
                      disabled={inv.status !== 'ACTIVE'}
                      onClick={() => onRevokeInvite(inv.id)}
                    >
                      Thu hồi mã
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
