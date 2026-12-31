import React, { useEffect, useMemo, useState } from 'react';
import { IdeCodeViewer } from '../../components/ide/IdeCodeViewer';
import type {
  CandidateStage,
  RecruiterCandidateReport,
  RecruiterQuestionBank,
} from '../types/recruiter';

interface RecruiterCandidatesPageProps {
  banks: RecruiterQuestionBank[];
  candidates: RecruiterCandidateReport[];
  onUpdateCandidateDecision: (
    candidateId: string,
    stage: CandidateStage,
    hrNote: string
  ) => void;
}

const STAGE_LABEL: Record<CandidateStage, string> = {
  NEW: 'Mới nộp',
  SHORTLISTED: 'Vào danh sách ngắn',
  INTERVIEW_NEXT: 'Mời phỏng vấn Tech Lead',
  REJECTED: 'Chưa phù hợp',
};

export function RecruiterCandidatesPage({
  banks,
  candidates,
  onUpdateCandidateDecision,
}: RecruiterCandidatesPageProps) {
  const [bankFilter, setBankFilter] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<'ALL' | CandidateStage>('ALL');
  const [selectedId, setSelectedId] = useState<string>(candidates[0]?.id || '');

  const visibleCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (bankFilter !== 'ALL' && c.bankId !== bankFilter) return false;
      if (stageFilter !== 'ALL' && c.stage !== stageFilter) return false;
      return true;
    });
  }, [candidates, bankFilter, stageFilter]);

  const activeCandidate = useMemo(
    () =>
      visibleCandidates.find((c) => c.id === selectedId) || visibleCandidates[0] || null,
    [visibleCandidates, selectedId]
  );

  const [draftStage, setDraftStage] = useState<CandidateStage>(
    activeCandidate?.stage || 'NEW'
  );
  const [draftNote, setDraftNote] = useState<string>(activeCandidate?.hrNote || '');

  useEffect(() => {
    if (!activeCandidate) return;
    setDraftStage(activeCandidate.stage);
    setDraftNote(activeCandidate.hrNote);
  }, [activeCandidate?.id, activeCandidate?.stage, activeCandidate?.hrNote]);

  function selectCandidate(cand: RecruiterCandidateReport) {
    setSelectedId(cand.id);
    setDraftStage(cand.stage);
    setDraftNote(cand.hrNote);
  }

  function handleSaveDecision(e: React.FormEvent) {
    e.preventDefault();
    if (!activeCandidate) return;
    onUpdateCandidateDecision(activeCandidate.id, draftStage, draftNote.trim());
  }

  return (
    <div className="admin-section-stack">
      <div className="inline-alert is-info">
        Danh sách dưới đây chỉ gồm bài nộp từ các bộ đề của doanh nghiệp; kết quả tự luyện cá nhân
        của người học luôn được giữ riêng tư.
      </div>

      <div className="toolbar-row">
        <select
          className="toolbar-select"
          value={bankFilter}
          onChange={(e) => setBankFilter(e.target.value)}
          aria-label="Lọc theo bộ đề"
        >
          <option value="ALL">Tất cả bộ đề ({candidates.length})</option>
          {banks.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>

        <select
          className="toolbar-select"
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value as 'ALL' | CandidateStage)}
          aria-label="Lọc theo trạng thái tuyển dụng"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="NEW">Mới nộp</option>
          <option value="SHORTLISTED">Danh sách ngắn</option>
          <option value="INTERVIEW_NEXT">Mời phỏng vấn tiếp</option>
          <option value="REJECTED">Chưa phù hợp</option>
        </select>
      </div>

      <div className={activeCandidate ? 'split-with-drawer has-wide-drawer' : ''}>
        <section className="panel-card table-card">
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ứng viên</th>
                  <th>Bộ đề & Mã mời</th>
                  <th>Điểm tổng</th>
                  <th>Judge0 Test</th>
                  <th>Trạng thái HR</th>
                </tr>
              </thead>
              <tbody>
                {visibleCandidates.map((cand) => {
                  const selected = activeCandidate?.id === cand.id;
                  return (
                    <tr
                      key={cand.id}
                      onClick={() => selectCandidate(cand)}
                      style={{
                        cursor: 'pointer',
                        background: selected ? 'var(--accent-soft)' : undefined,
                      }}
                    >
                      <td>
                        <div className="cell-primary">{cand.candidateName}</div>
                        <div className="cell-secondary mono-text">{cand.candidateEmail}</div>
                      </td>
                      <td>
                        <div className="cell-primary">{cand.bankTitle}</div>
                        <div className="cell-secondary mono-text">
                          {cand.inviteToken ? `Mã mời: ${cand.inviteToken}` : 'Public Challenge'}
                        </div>
                      </td>
                      <td className="tabular-cell">
                        <span className="badge-pill is-accent">{cand.overallScore}/100</span>
                      </td>
                      <td className="tabular-cell">
                        {cand.judge0Summary.passedTests}/{cand.judge0Summary.totalTests} tests
                        <div className="cell-secondary">{cand.submittedAt}</div>
                      </td>
                      <td>
                        <span
                          className={`badge-pill ${
                            cand.stage === 'INTERVIEW_NEXT'
                              ? 'is-success'
                              : cand.stage === 'SHORTLISTED'
                                ? 'is-info'
                                : cand.stage === 'REJECTED'
                                  ? 'is-danger'
                                  : 'is-neutral'
                          }`}
                        >
                          {STAGE_LABEL[cand.stage]}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {visibleCandidates.length === 0 && (
                  <tr>
                    <td colSpan={5} className="empty-table-cell">
                      Không có ứng viên nào khớp bộ lọc hiện tại.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {activeCandidate && (
          <aside className="panel-card drawer-card">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">{activeCandidate.candidateName}</h2>
                <p className="panel-subtitle mono-text">{activeCandidate.candidateEmail}</p>
              </div>
              <span className="badge-pill is-accent tabular-cell">
                {activeCandidate.overallScore}/100
              </span>
            </div>

            <div className="drawer-form">
              <div className="field-group">
                <div className="field-label">Rubric Đánh giá 5 Trục (AI + Judge0)</div>
                <div className="rubric-bar-list">
                  {(
                    [
                      ['Nền tảng lý thuyết', activeCandidate.rubric.fundamentals],
                      ['Thiết kế hệ thống', activeCandidate.rubric.systemDesign],
                      ['Thực hành Coding', activeCandidate.rubric.coding],
                      ['Giải quyết vấn đề', activeCandidate.rubric.problemSolving],
                      ['Giao tiếp kỹ thuật', activeCandidate.rubric.communication],
                    ] as const
                  ).map(([label, score]) => (
                    <div key={label} className="rubric-bar-row">
                      <span>{label}</span>
                      <div className="rubric-bar-track">
                        <div
                          className={`rubric-bar-fill ${score >= 80 ? 'is-strong' : ''}`}
                          style={{ width: `${score}%` }}
                        />
                      </div>
                      <span className="rubric-bar-score">{score}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="company-meta-grid">
                <div>
                  <span className="meta-k">Judge0 Execution</span>
                  <span className="meta-v tabular-cell">
                    {activeCandidate.judge0Summary.passedTests}/
                    {activeCandidate.judge0Summary.totalTests} tests ·{' '}
                    {activeCandidate.judge0Summary.runtimeMs}ms
                  </span>
                </div>
                <div>
                  <span className="meta-k">Môi trường</span>
                  <span className="meta-v">{activeCandidate.judge0Summary.languageLabel}</span>
                </div>
              </div>

              <div className="field-group">
                <div className="field-label">Code Snapshot của ứng viên</div>
                {(() => {
                  const lbl = (activeCandidate.judge0Summary.languageLabel || '').toLowerCase();
                  const lang = lbl.includes('type')
                    ? 'typescript'
                    : lbl.includes('java')
                      ? 'java'
                      : lbl.includes('sql') || lbl.includes('postgres')
                        ? 'sql'
                        : lbl.includes('docker')
                          ? 'dockerfile'
                          : lbl.includes('script')
                            ? 'javascript'
                            : 'java';
                  const file =
                    lang === 'typescript'
                      ? 'solution.ts'
                      : lang === 'javascript'
                        ? 'solution.js'
                        : lang === 'sql'
                          ? 'query.sql'
                          : lang === 'dockerfile'
                            ? 'Dockerfile'
                            : 'Solution.java';
                  return (
                    <IdeCodeViewer
                      code={activeCandidate.codeSnapshot}
                      language={lang}
                      fileName={file}
                      breadcrumb={`candidate / ${activeCandidate.candidateName}`}
                      maxHeightPx={320}
                      compact
                    />
                  );
                })()}
              </div>

              <div className="integrity-banner">
                <strong>Tín hiệu phiên làm bài (tham khảo)</strong>
                <span>
                  Chuyển tab: {activeCandidate.integritySignals.tabSwitchCount} · Dán đoạn mã lớn:{' '}
                  {activeCandidate.integritySignals.largePasteCount}
                </span>
                <span className="cell-secondary">{activeCandidate.integritySignals.note}</span>
              </div>

              <div className="field-group">
                <div className="field-label">Trích đoạn hỏi đáp cùng AI Interviewer</div>
                <div className="transcript-list">
                  {activeCandidate.transcriptExcerpt.map((turn, idx) => (
                    <div key={idx} className="transcript-turn">
                      <strong>{turn.speaker === 'AI' ? 'AI Interviewer:' : 'Ứng viên:'}</strong>{' '}
                      {turn.content}
                    </div>
                  ))}
                </div>
              </div>

              <form className="drawer-form" onSubmit={handleSaveDecision}>
                <div className="field-group">
                  <label className="field-label" htmlFor="cand-stage-select">
                    Quyết định vòng tuyển dụng
                  </label>
                  <select
                    id="cand-stage-select"
                    className="field-input"
                    value={draftStage}
                    onChange={(e) => setDraftStage(e.target.value as CandidateStage)}
                  >
                    <option value="NEW">Mới nộp</option>
                    <option value="SHORTLISTED">Vào danh sách ngắn</option>
                    <option value="INTERVIEW_NEXT">Mời phỏng vấn tiếp</option>
                    <option value="REJECTED">Chưa phù hợp</option>
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="cand-hr-note">
                    Ghi chú nội bộ HR
                  </label>
                  <textarea
                    id="cand-hr-note"
                    rows={2}
                    className="field-textarea"
                    value={draftNote}
                    onChange={(e) => setDraftNote(e.target.value)}
                    placeholder="Ghi chú cho Technical Lead hoặc vòng phỏng vấn tiếp theo..."
                  />
                </div>

                <div className="drawer-actions">
                  <button type="submit" className="btn-primary-sm">
                    Lưu Đánh giá HR
                  </button>
                </div>
              </form>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
