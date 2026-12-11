import React, { useMemo, useState } from 'react';
import type {
  BankVisibility,
  HrStageKind,
  QuestionBankPack,
  RecruiterCandidateRow,
  TargetLevelKind,
} from '../data/demoData';

interface QuestionBankViewProps {
  packs: QuestionBankPack[];
  candidates: RecruiterCandidateRow[];
  onStartPack: (pack: QuestionBankPack) => void;
  onUpdateCandidateStage: (candidateId: string, nextStage: HrStageKind) => void;
  onCreatePack: (pack: QuestionBankPack) => void;
}

const HR_STAGES: HrStageKind[] = ['Đã nộp', 'Danh sách ngắn', 'Mời vòng Tech Lead', 'Từ chối'];

export function QuestionBankView({
  packs,
  candidates,
  onStartPack,
  onUpdateCandidateStage,
  onCreatePack,
}: QuestionBankViewProps) {
  const [channelTab, setChannelTab] = useState<'PUBLIC_CHALLENGE' | 'COMMUNITY_PACK' | 'RECRUITER'>(
    'PUBLIC_CHALLENGE'
  );
  const [inviteCodeInput, setInviteCodeInput] = useState<string>('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(
    candidates[0]?.id || null
  );

  // Form tạo nhanh bộ đề mới ở Cổng nhà tuyển dụng
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>('');
  const [newCompany, setNewCompany] = useState<string>('TechLab Vietnam');
  const [newVisibility, setNewVisibility] = useState<BankVisibility>('PUBLIC_CHALLENGE');
  const [newLevel, setNewLevel] = useState<TargetLevelKind>('Middle');
  const [newPassingScore, setNewPassingScore] = useState<number>(80);
  const [newPrompt, setNewPrompt] = useState<string>('');

  const filteredPacks = useMemo(
    () => packs.filter((p) => p.visibility === channelTab),
    [packs, channelTab]
  );

  const selectedCandidate = useMemo(
    () => candidates.find((c) => c.id === selectedCandidateId) || null,
    [candidates, selectedCandidateId]
  );

  function handleOpenInvite(e: React.FormEvent) {
    e.preventDefault();
    setInviteError(null);
    const code = inviteCodeInput.trim().toUpperCase();
    const matched = packs.find(
      (p) => p.visibility === 'PRIVATE_INVITE' && p.inviteCode?.toUpperCase() === code
    );
    if (!matched) {
      setInviteError('Không tìm thấy mã mời hợp lệ. Bạn có thể thử mã mẫu INV-FINTECH-2026.');
      return;
    }
    onStartPack(matched);
  }

  function handleCreateBankSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newTitle.trim().length < 4 || newPrompt.trim().length < 8) return;

    const created: QuestionBankPack = {
      id: `bank-${Date.now()}`,
      title: newTitle.trim(),
      organization: newCompany.trim() || 'Doanh nghiệp đối tác',
      visibility: newVisibility,
      inviteCode:
        newVisibility === 'PRIVATE_INVITE'
          ? `INV-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
          : undefined,
      targetLevel: newLevel,
      timeLimitMinutes: 35,
      passingScore: newPassingScore,
      languageLabel: 'Java 21',
      judge0LanguageId: 91,
      trackSlug: '2-backend',
      lessonSlug: 'spring-boot-microservices',
      mode: 'MIXED_FULL_LOOP',
      rubricWeights: { coding: 45, theory: 25, problemSolving: 20, communication: 10 },
      citationLabel: '2-Backend/Spring-Boot-Microservices.md',
      summary: newPrompt.trim(),
      initialQuestion: newPrompt.trim(),
      starterFiles: packs[0].starterFiles,
    };
    onCreatePack(created);
    setNewTitle('');
    setNewPrompt('');
    setShowCreateForm(false);
    if (created.visibility !== 'PRIVATE_INVITE') {
      setChannelTab(created.visibility);
    } else if (created.inviteCode) {
      setInviteCodeInput(created.inviteCode);
    }
  }

  return (
    <main className="studio-page-container">
      <div className="studio-page-header">
        <div>
          <h1 className="page-display-title">Ngân hàng đề phỏng vấn</h1>
          <p className="page-lead">
            Vận hành 3 kênh riêng biệt gồm thử thách tuyển dụng công khai, đề cộng đồng và vòng sàng lọc riêng tư theo mã mời.
          </p>
        </div>

        <form className="invite-inline-form" onSubmit={handleOpenInvite}>
          <label htmlFor="invite-code-input" className="visually-hidden">
            Mã mời phỏng vấn riêng tư
          </label>
          <input
            id="invite-code-input"
            type="text"
            className="studio-input"
            value={inviteCodeInput}
            onChange={(e) => setInviteCodeInput(e.target.value)}
            placeholder="Mã mời riêng tư (thử INV-FINTECH-2026)"
          />
          <button type="submit" className="btn-secondary-surface">
            Mở phòng thi
          </button>
        </form>
      </div>

      {inviteError && (
        <div className="inline-alert" role="alert">
          {inviteError}
        </div>
      )}

      <div className="view-toolbar-row">
        <div className="segmented-row segmented-compact" role="tablist" aria-label="Kênh ngân hàng đề">
          <button
            type="button"
            role="tab"
            aria-selected={channelTab === 'PUBLIC_CHALLENGE'}
            className={`segmented-item ${channelTab === 'PUBLIC_CHALLENGE' ? 'active' : ''}`}
            onClick={() => setChannelTab('PUBLIC_CHALLENGE')}
          >
            Thử thách công khai
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={channelTab === 'COMMUNITY_PACK'}
            className={`segmented-item ${channelTab === 'COMMUNITY_PACK' ? 'active' : ''}`}
            onClick={() => setChannelTab('COMMUNITY_PACK')}
          >
            Đề cộng đồng
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={channelTab === 'RECRUITER'}
            className={`segmented-item ${channelTab === 'RECRUITER' ? 'active' : ''}`}
            onClick={() => setChannelTab('RECRUITER')}
          >
            Cổng nhà tuyển dụng ({candidates.length})
          </button>
        </div>
      </div>

      {channelTab !== 'RECRUITER' ? (
        <div className="hairline-list">
          {filteredPacks.map((pack) => (
            <article key={pack.id} className="bank-row">
              <div className="bank-row-main">
                <div className="bank-row-meta">
                  <span>{pack.organization}</span>
                  <span>{pack.targetLevel}</span>
                  <span>{pack.languageLabel}</span>
                  <span>{pack.timeLimitMinutes} phút</span>
                  <span>Điểm chuẩn: {pack.passingScore}/100</span>
                </div>
                <h2 className="bank-row-title">{pack.title}</h2>
                <p className="bank-row-desc">{pack.summary}</p>
              </div>
              <div className="bank-row-action">
                <button
                  type="button"
                  className="btn-primary-cobalt"
                  onClick={() => onStartPack(pack)}
                >
                  Vào phỏng vấn
                </button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="recruiter-portal">
          <div className="recruiter-header-actions">
            <div>
              <h2 className="panel-heading">Ứng viên đã qua AI Screening & Judge0</h2>
              <p className="panel-lead">
                Xem bảng điểm Rubric, số test pass thực tế trên Judge0 và chỉ số chuyển tab ở chế độ Strict Mode.
              </p>
            </div>
            <button
              type="button"
              className="btn-primary-cobalt"
              onClick={() => setShowCreateForm((v) => !v)}
            >
              {showCreateForm ? 'Đóng biểu mẫu' : 'Tạo bộ đề mới'}
            </button>
          </div>

          {showCreateForm && (
            <form className="recruiter-create-form" onSubmit={handleCreateBankSubmit}>
              <div className="create-grid-2">
                <div className="form-group">
                  <label className="field-label">Tên bộ đề phỏng vấn</label>
                  <input
                    type="text"
                    className="studio-input"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="Ví dụ: Sàng lọc Backend Spring Cloud Middle"
                    required
                  />
                </div>
                <div className="form-group">
                  <label className="field-label">Tên công ty</label>
                  <input
                    type="text"
                    className="studio-input"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="create-grid-3">
                <div className="form-group">
                  <label className="field-label">Kênh phát hành</label>
                  <select
                    className="studio-select"
                    value={newVisibility}
                    onChange={(e) => setNewVisibility(e.target.value as BankVisibility)}
                  >
                    <option value="PUBLIC_CHALLENGE">Thử thách công khai</option>
                    <option value="PRIVATE_INVITE">Sàng lọc riêng tư (Invite Code)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="field-label">Cấp độ</label>
                  <select
                    className="studio-select"
                    value={newLevel}
                    onChange={(e) => setNewLevel(e.target.value as TargetLevelKind)}
                  >
                    <option value="Fresher">Fresher</option>
                    <option value="Junior">Junior</option>
                    <option value="Middle">Middle</option>
                    <option value="Senior">Senior</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="field-label">Điểm đạt chuẩn</label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    className="studio-input"
                    value={newPassingScore}
                    onChange={(e) => setNewPassingScore(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="field-label">Câu hỏi mở đầu & Yêu cầu đề bài</label>
                <textarea
                  className="interview-textarea"
                  rows={2}
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                  placeholder="Nhập tình huống thực tế hoặc đề bài Live Coding cho ứng viên..."
                  required
                />
              </div>

              <div className="form-submit-row">
                <button type="submit" className="btn-primary-cobalt">
                  Xuất bản bộ đề
                </button>
              </div>
            </form>
          )}

          <div className="recruiter-table-wrap">
            <table className="studio-table">
              <thead>
                <tr>
                  <th>Ứng viên</th>
                  <th>Bộ đề</th>
                  <th>Điểm AI</th>
                  <th>Judge0 Tests</th>
                  <th>Chuyển tab</th>
                  <th>Trạng thái tuyển dụng</th>
                </tr>
              </thead>
              <tbody>
                {candidates.map((cand) => (
                  <tr
                    key={cand.id}
                    className={selectedCandidateId === cand.id ? 'selected-row' : ''}
                    onClick={() => setSelectedCandidateId(cand.id)}
                  >
                    <td>
                      <div className="table-primary">{cand.fullName}</div>
                      <div className="table-secondary">{cand.email}</div>
                    </td>
                    <td>
                      <div className="table-primary">{cand.packTitle}</div>
                      <div className="table-secondary">{cand.submittedAt}</div>
                    </td>
                    <td className="tabular-val">{cand.overallScore}/100</td>
                    <td className="tabular-val">
                      {cand.judge0Passed}/{cand.judge0Total} pass
                    </td>
                    <td className="tabular-val">
                      <span className={cand.tabSwitches >= 3 ? 'text-warn' : ''}>
                        {cand.tabSwitches} lần
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <select
                        className="studio-select studio-select-compact"
                        value={cand.hrStage}
                        onChange={(e) =>
                          onUpdateCandidateStage(cand.id, e.target.value as HrStageKind)
                        }
                        aria-label={`Trạng thái của ${cand.fullName}`}
                      >
                        {HR_STAGES.map((stage) => (
                          <option key={stage} value={stage}>
                            {stage}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {selectedCandidate && (
            <div className="candidate-detail-strip">
              <div className="subheading">
                Nhận xét tổng hợp cho {selectedCandidate.fullName}
              </div>
              <p className="page-lead">{selectedCandidate.summary}</p>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
