import React from 'react';
import type {
  RecruiterCandidateReport,
  RecruiterCompanyProfile,
  RecruiterHiringProfile,
  RecruiterInviteRecord,
  RecruiterQuestionBank,
  RecruiterSectionId,
} from '../types/recruiter';

interface RecruiterDashboardPageProps {
  company: RecruiterCompanyProfile;
  hiringProfiles: RecruiterHiringProfile[];
  banks: RecruiterQuestionBank[];
  invites: RecruiterInviteRecord[];
  candidates: RecruiterCandidateReport[];
  onNavigate: (section: RecruiterSectionId) => void;
}

export function RecruiterDashboardPage({
  company,
  hiringProfiles,
  banks,
  invites,
  candidates,
  onNavigate,
}: RecruiterDashboardPageProps) {
  const privateBanksCount = banks.filter((b) => b.visibility === 'PRIVATE_INVITE').length;
  const publicBanksCount = banks.filter((b) => b.visibility === 'PUBLIC_CHALLENGE').length;
  const activeInvitesCount = invites.filter((i) => i.status === 'ACTIVE').length;
  const interviewNextCount = candidates.filter((c) => c.stage === 'INTERVIEW_NEXT').length;
  const approvedProfilesCount = hiringProfiles.filter(
    (hp) => hp.approvalStatus === 'APPROVED'
  ).length;
  const pendingProfilesCount = hiringProfiles.filter(
    (hp) => hp.approvalStatus === 'PENDING_REVIEW'
  ).length;

  return (
    <div className="admin-section-stack">
      <div className="inline-alert is-info">
        <strong>Quyền riêng tư dữ liệu:</strong> Doanh nghiệp chỉ xem báo cáo từ ứng viên tham
        gia trực tiếp các bộ đề của <strong>{company.name}</strong>. Kết quả tự luyện cá nhân của
        người học luôn được bảo mật riêng tư.
      </div>

      <div className="kpi-grid">
        <article className="kpi-card">
          <div className="kpi-label">Ngân hàng Đề</div>
          <div className="kpi-value">{banks.length}</div>
          <div className="kpi-meta">
            {privateBanksCount} mời riêng · {publicBanksCount} công khai
          </div>
          <button type="button" className="kpi-link-btn" onClick={() => onNavigate('banks')}>
            Quản lý Ngân hàng Đề
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Mã mời ứng viên</div>
          <div className="kpi-value">{activeInvitesCount}</div>
          <div className="kpi-meta">Đang hiệu lực trên tổng {invites.length} mã đã cấp</div>
          <button type="button" className="kpi-link-btn" onClick={() => onNavigate('invites')}>
            Phát hành mã mời mới
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Hồ sơ ứng viên</div>
          <div className="kpi-value">{candidates.length}</div>
          <div className="kpi-meta">{interviewNextCount} ứng viên sẵn sàng phỏng vấn vòng sau</div>
          <button
            type="button"
            className="kpi-link-btn"
            onClick={() => onNavigate('candidates')}
          >
            Xem bài nộp & Đánh giá
          </button>
        </article>

        <article className="kpi-card">
          <div className="kpi-label">Tiêu chí Tuyển dụng</div>
          <div className="kpi-value">{hiringProfiles.length}</div>
          <div className="kpi-meta">
            {approvedProfilesCount} đã duyệt · {pendingProfilesCount} chờ Admin duyệt
          </div>
          <button
            type="button"
            className="kpi-link-btn"
            onClick={() => onNavigate('company-hiring')}
          >
            Cấu hình tiêu chí & Trọng số
          </button>
        </article>
      </div>

      <div className="dashboard-split">
        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Quy trình Sàng lọc Ứng viên</h2>
              <p className="panel-subtitle">
                Thiết lập tiêu chí, cấp mã mời và đánh giá kết quả cho{' '}
                <strong>{company.name}</strong>.
              </p>
            </div>
          </div>

          <div className="quick-queue-list">
            <div className="quick-queue-row">
              <div>
                <div className="quick-queue-title">1. Thiết lập Tiêu chí Tuyển dụng</div>
                <div className="quick-queue-desc">
                  Cấu hình trọng số 5 tiêu chí và kỹ năng yêu cầu để gửi Quản trị viên phê duyệt.
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onNavigate('company-hiring')}
              >
                Thiết lập
              </button>
            </div>

            <div className="quick-queue-row">
              <div>
                <div className="quick-queue-title">2. Soạn bộ đề & Cấp mã mời ứng viên</div>
                <div className="quick-queue-desc">
                  Đáp án chuẩn và test kiểm thử được bảo mật tuyệt đối khỏi góc nhìn ứng viên.
                </div>
              </div>
              <button type="button" className="btn-secondary" onClick={() => onNavigate('invites')}>
                Cấp mã mời
              </button>
            </div>

            <div className="quick-queue-row">
              <div>
                <div className="quick-queue-title">3. Rà soát bài nộp & Phỏng vấn AI</div>
                <div className="quick-queue-desc">
                  Đánh giá năng lực qua điểm tổng hợp, mã nguồn thực hành và hội thoại với AI.
                </div>
              </div>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => onNavigate('candidates')}
              >
                Xem ứng viên
              </button>
            </div>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Ứng viên mới nộp bài gần đây</h2>
              <p className="panel-subtitle">
                Tổng hợp điểm AI Mock Interview & bài thực hành Judge0 mới nhất.
              </p>
            </div>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => onNavigate('candidates')}
            >
              Xem tất cả
            </button>
          </div>

          <div className="recent-audit-list">
            {candidates.slice(0, 3).map((cand) => (
              <div key={cand.id} className="recent-audit-item">
                <div className="recent-audit-top">
                  <span className="cell-primary">{cand.candidateName}</span>
                  <span className="badge-pill is-accent tabular-cell">{cand.overallScore}/100</span>
                </div>
                <div className="recent-audit-target">{cand.bankTitle}</div>
                <div className="recent-audit-reason">
                  Judge0: {cand.judge0Summary.passedTests}/{cand.judge0Summary.totalTests} tests ·{' '}
                  {cand.submittedAt}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
