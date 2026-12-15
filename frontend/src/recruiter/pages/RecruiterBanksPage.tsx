import React, { useMemo, useState } from 'react';
import type {
  BankVisibility,
  RecruiterQuestionBank,
  RecruiterQuestionItem,
  TargetLevel,
} from '../types/recruiter';

interface RecruiterBanksPageProps {
  banks: RecruiterQuestionBank[];
  onSaveBank: (bank: RecruiterQuestionBank, isNew: boolean) => void;
  onTogglePublish: (bankId: string) => void;
}

function createEmptyBank(): RecruiterQuestionBank {
  return {
    id: `bank-${Date.now()}`,
    title: 'Bộ đề Phỏng vấn Kỹ thuật Mới',
    description: 'Bộ câu hỏi đánh giá kiến thức backend và khả năng xử lý bài toán thực tế.',
    visibility: 'PRIVATE_INVITE',
    targetRole: 'Backend',
    targetLevel: 'Junior',
    durationMinutes: 45,
    status: 'DRAFT',
    updatedAt: 'Vừa tạo',
    questions: [
      {
        id: `q-${Date.now()}`,
        title: 'Câu hỏi mẫu 1: Xử lý giao dịch an toàn',
        topic: 'PostgreSQL / Concurrency',
        difficulty: 'Junior',
        judge0LanguageLabel: 'Java 21 (Judge0)',
        prompt: 'Mô tả yêu cầu giải quyết xung đột dữ liệu khi nhiều request cập nhật cùng lúc.',
        expectedKeyPoints: ['Áp dụng Optimistic hoặc Pessimistic Lock đúng ngữ cảnh'],
        hiddenTestCases: ['Kiểm tra rollback khi giao dịch xung đột'],
      },
    ],
  };
}

export function RecruiterBanksPage({
  banks,
  onSaveBank,
  onTogglePublish,
}: RecruiterBanksPageProps) {
  const [visibilityFilter, setVisibilityFilter] = useState<'ALL' | BankVisibility>('ALL');
  const [editingBank, setEditingBank] = useState<RecruiterQuestionBank | null>(null);
  const [isNewBank, setIsNewBank] = useState<boolean>(false);
  const [selectedQIdx, setSelectedQIdx] = useState<number>(0);

  const visibleBanks = useMemo(() => {
    if (visibilityFilter === 'ALL') return banks;
    return banks.filter((b) => b.visibility === visibilityFilter);
  }, [banks, visibilityFilter]);

  function startCreate() {
    setEditingBank(createEmptyBank());
    setIsNewBank(true);
    setSelectedQIdx(0);
  }

  function startEdit(bank: RecruiterQuestionBank) {
    setEditingBank(structuredClone(bank));
    setIsNewBank(false);
    setSelectedQIdx(0);
  }

  function updateActiveQuestion(updater: (prev: RecruiterQuestionItem) => RecruiterQuestionItem) {
    if (!editingBank) return;
    setEditingBank({
      ...editingBank,
      questions: editingBank.questions.map((q, idx) => (idx === selectedQIdx ? updater(q) : q)),
    });
  }

  function handleAddQuestion() {
    if (!editingBank) return;
    const nextQ: RecruiterQuestionItem = {
      id: `q-${Date.now()}`,
      title: `Câu hỏi ${editingBank.questions.length + 1}: Tình huống mới`,
      topic: 'System & Coding',
      difficulty: editingBank.targetLevel,
      judge0LanguageLabel: 'Java 21 (Judge0)',
      prompt: 'Nhập đề bài phỏng vấn cho ứng viên tại đây.',
      expectedKeyPoints: ['Ý chính AI dùng để đối chiếu khi chấm điểm'],
      hiddenTestCases: ['Hidden test case chấm trên Judge0'],
    };
    setEditingBank({
      ...editingBank,
      questions: [...editingBank.questions, nextQ],
    });
    setSelectedQIdx(editingBank.questions.length);
  }

  function handleSubmitBank(e: React.FormEvent) {
    e.preventDefault();
    if (!editingBank) return;
    onSaveBank(
      {
        ...editingBank,
        updatedAt: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
      isNewBank
    );
    setEditingBank(null);
    setIsNewBank(false);
  }

  const activeQuestion = editingBank?.questions[selectedQIdx] || null;

  return (
    <div className="admin-section-stack">
      <div className="inline-alert is-info">
        Đáp án gợi ý và bộ kiểm thử ẩn chỉ dùng để AI và hệ thống chấm điểm phía máy chủ, không
        hiển thị cho ứng viên.
      </div>

      <div className="toolbar-row">
        <select
          className="toolbar-select"
          value={visibilityFilter}
          onChange={(e) => setVisibilityFilter(e.target.value as 'ALL' | BankVisibility)}
          aria-label="Lọc theo chế độ hiển thị bộ đề"
        >
          <option value="ALL">Tất cả bộ đề ({banks.length})</option>
          <option value="PRIVATE_INVITE">
            Mời riêng tư ({banks.filter((b) => b.visibility === 'PRIVATE_INVITE').length})
          </option>
          <option value="PUBLIC_CHALLENGE">
            Thử thách công khai ({banks.filter((b) => b.visibility === 'PUBLIC_CHALLENGE').length})
          </option>
        </select>

        <button type="button" className="btn-primary-sm" onClick={startCreate}>
          + Tạo Bộ đề Mới
        </button>
      </div>

      <div className={editingBank ? 'split-with-drawer has-wide-drawer' : ''}>
        <div className="company-grid">
          {visibleBanks.map((bank) => (
            <article key={bank.id} className="panel-card company-card">
              <div className="company-card-top">
                <div>
                  <h2 className="panel-title">{bank.title}</h2>
                  <div className="cell-secondary">
                    {bank.targetRole} · Cấp độ {bank.targetLevel} · {bank.durationMinutes} phút
                  </div>
                </div>
                <div className="row-actions">
                  <span
                    className={`badge-pill ${
                      bank.visibility === 'PRIVATE_INVITE' ? 'is-warning' : 'is-info'
                    }`}
                  >
                    {bank.visibility === 'PRIVATE_INVITE' ? 'Mời riêng tư' : 'Công khai'}
                  </span>
                  <span
                    className={`badge-pill ${
                      bank.status === 'PUBLISHED' ? 'is-success' : 'is-neutral'
                    }`}
                  >
                    {bank.status === 'PUBLISHED' ? 'Đã phát hành' : 'Bản nháp'}
                  </span>
                </div>
              </div>

              <p className="panel-subtitle">{bank.description}</p>

              <div className="company-meta-grid">
                <div>
                  <span className="meta-k">Số câu hỏi</span>
                  <span className="meta-v tabular-cell">{bank.questions.length} câu</span>
                </div>
                <div>
                  <span className="meta-k">Cập nhật gần nhất</span>
                  <span className="meta-v tabular-cell">{bank.updatedAt}</span>
                </div>
              </div>

              <div className="row-actions">
                <button
                  type="button"
                  className="btn-secondary-sm"
                  onClick={() => startEdit(bank)}
                >
                  Soạn câu hỏi & Rubric
                </button>
                <button
                  type="button"
                  className="btn-ghost-sm"
                  onClick={() => onTogglePublish(bank.id)}
                >
                  {bank.status === 'PUBLISHED' ? 'Chuyển về Nháp' : 'Phát hành Bộ đề'}
                </button>
              </div>
            </article>
          ))}
        </div>

        {editingBank && (
          <aside className="panel-card drawer-card">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">
                  {isNewBank ? 'Tạo Bộ đề Phỏng vấn Mới' : 'Chỉnh sửa Bộ đề & Câu hỏi'}
                </h2>
                <p className="panel-subtitle">
                  {editingBank.visibility === 'PRIVATE_INVITE'
                    ? 'Chỉ mở qua mã mời'
                    : 'Thử thách công khai'}
                </p>
              </div>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setEditingBank(null)}
              >
                Đóng
              </button>
            </div>

            <form className="drawer-form" onSubmit={handleSubmitBank}>
              <div className="field-group">
                <label className="field-label" htmlFor="bank-title">
                  Tên bộ đề
                </label>
                <input
                  id="bank-title"
                  className="field-input"
                  value={editingBank.title}
                  onChange={(e) => setEditingBank({ ...editingBank, title: e.target.value })}
                  required
                />
              </div>

              <div className="two-col-fields">
                <div className="field-group">
                  <label className="field-label" htmlFor="bank-vis">
                    Phạm vi truy cập
                  </label>
                  <select
                    id="bank-vis"
                    className="field-input"
                    value={editingBank.visibility}
                    onChange={(e) =>
                      setEditingBank({
                        ...editingBank,
                        visibility: e.target.value as BankVisibility,
                      })
                    }
                  >
                    <option value="PRIVATE_INVITE">Mời riêng tư (chỉ mở qua mã mời)</option>
                    <option value="PUBLIC_CHALLENGE">Thử thách công khai</option>
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="bank-level">
                    Cấp độ mục tiêu
                  </label>
                  <select
                    id="bank-level"
                    className="field-input"
                    value={editingBank.targetLevel}
                    onChange={(e) =>
                      setEditingBank({
                        ...editingBank,
                        targetLevel: e.target.value as TargetLevel,
                      })
                    }
                  >
                    <option value="Fresher">Fresher</option>
                    <option value="Junior">Junior</option>
                    <option value="Middle">Middle</option>
                    <option value="Senior">Senior</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="bank-desc">
                  Mô tả chiến dịch sàng lọc
                </label>
                <textarea
                  id="bank-desc"
                  rows={2}
                  className="field-textarea"
                  value={editingBank.description}
                  onChange={(e) =>
                    setEditingBank({ ...editingBank, description: e.target.value })
                  }
                />
              </div>

              <div className="exercise-selector-bar">
                <div className="exercise-pill-list">
                  {editingBank.questions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      className={`exercise-tab-pill ${selectedQIdx === idx ? 'is-active' : ''}`}
                      onClick={() => setSelectedQIdx(idx)}
                    >
                      Câu {idx + 1}
                    </button>
                  ))}
                </div>
                <button type="button" className="btn-secondary-sm" onClick={handleAddQuestion}>
                  + Thêm câu hỏi
                </button>
              </div>

              {activeQuestion && (
                <div className="quiz-builder-card">
                  <div className="field-group">
                    <label className="field-label">Tiêu đề câu hỏi</label>
                    <input
                      className="field-input"
                      value={activeQuestion.title}
                      onChange={(e) =>
                        updateActiveQuestion((q) => ({ ...q, title: e.target.value }))
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">Đề bài gửi ứng viên</label>
                    <textarea
                      rows={2}
                      className="field-textarea"
                      value={activeQuestion.prompt}
                      onChange={(e) =>
                        updateActiveQuestion((q) => ({ ...q, prompt: e.target.value }))
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">
                      Ý chính AI chấm điểm (ẩn với ứng viên)
                    </label>
                    <textarea
                      rows={2}
                      className="field-textarea mono-text"
                      value={activeQuestion.expectedKeyPoints.join('\n')}
                      onChange={(e) =>
                        updateActiveQuestion((q) => ({
                          ...q,
                          expectedKeyPoints: e.target.value
                            .split('\n')
                            .map((line) => line.trim())
                            .filter(Boolean),
                        }))
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label">
                      Test kiểm thử ẩn (ẩn với ứng viên)
                    </label>
                    <textarea
                      rows={2}
                      className="field-textarea mono-text"
                      value={activeQuestion.hiddenTestCases.join('\n')}
                      onChange={(e) =>
                        updateActiveQuestion((q) => ({
                          ...q,
                          hiddenTestCases: e.target.value
                            .split('\n')
                            .map((line) => line.trim())
                            .filter(Boolean),
                        }))
                      }
                    />
                  </div>
                </div>
              )}

              <div className="drawer-actions">
                <button type="submit" className="btn-primary">
                  {isNewBank ? 'Tạo Bộ đề' : 'Lưu Thay đổi Bộ đề'}
                </button>
              </div>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
