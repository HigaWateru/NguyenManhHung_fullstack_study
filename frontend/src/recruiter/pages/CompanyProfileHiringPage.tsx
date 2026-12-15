import React, { useState } from 'react';
import type {
  HiringProfileApprovalStatus,
  RecruiterCompanyProfile,
  RecruiterHiringProfile,
  TargetLevel,
} from '../types/recruiter';

interface CompanyProfileHiringPageProps {
  company: RecruiterCompanyProfile;
  hiringProfiles: RecruiterHiringProfile[];
  onSaveCompany: (updated: RecruiterCompanyProfile) => void;
  onSaveHiringProfile: (profile: RecruiterHiringProfile, isNew: boolean) => void;
}

const APPROVAL_LABEL: Record<HiringProfileApprovalStatus, string> = {
  DRAFT: 'Bản nháp',
  PENDING_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
};

function createEmptyHiringProfile(): RecruiterHiringProfile {
  return {
    id: `hp-${Date.now()}`,
    positionTitle: 'Backend Java Engineer',
    targetLevel: 'Junior',
    minPassScore: 72,
    weights: {
      fundamentals: 25,
      systemDesign: 20,
      coding: 25,
      problemSolving: 15,
      communication: 15,
    },
    mustHaveSkills: ['Java 21', 'Spring Boot 3', 'PostgreSQL'],
    niceToHaveSkills: ['Docker', 'Redis'],
    approvalStatus: 'DRAFT',
    submittedAt: 'Chưa gửi',
  };
}

export function CompanyProfileHiringPage({
  company,
  hiringProfiles,
  onSaveCompany,
  onSaveHiringProfile,
}: CompanyProfileHiringPageProps) {
  const [companyDraft, setCompanyDraft] = useState<RecruiterCompanyProfile>(company);
  const [newStackTag, setNewStackTag] = useState<string>('');

  const [editingProfile, setEditingProfile] = useState<RecruiterHiringProfile | null>(null);
  const [isCreatingProfile, setIsCreatingProfile] = useState<boolean>(false);
  const [mustHaveInput, setMustHaveInput] = useState<string>('');
  const [niceToHaveInput, setNiceToHaveInput] = useState<string>('');

  function handleSaveCompanyForm(e: React.FormEvent) {
    e.preventDefault();
    onSaveCompany(companyDraft);
  }

  function startNewProfile() {
    setEditingProfile(createEmptyHiringProfile());
    setIsCreatingProfile(true);
    setMustHaveInput('');
    setNiceToHaveInput('');
  }

  function startEditProfile(profile: RecruiterHiringProfile) {
    setEditingProfile({
      ...profile,
      weights: { ...profile.weights },
      mustHaveSkills: [...profile.mustHaveSkills],
      niceToHaveSkills: [...profile.niceToHaveSkills],
    });
    setIsCreatingProfile(false);
    setMustHaveInput('');
    setNiceToHaveInput('');
  }

  const weightSum = editingProfile
    ? editingProfile.weights.fundamentals +
      editingProfile.weights.systemDesign +
      editingProfile.weights.coding +
      editingProfile.weights.problemSolving +
      editingProfile.weights.communication
    : 100;

  function submitProfileWithStatus(nextStatus: HiringProfileApprovalStatus) {
    if (!editingProfile) return;
    if (weightSum !== 100) return;
    onSaveHiringProfile(
      {
        ...editingProfile,
        approvalStatus: nextStatus,
        submittedAt:
          nextStatus === 'PENDING_REVIEW'
            ? new Date().toISOString().replace('T', ' ').slice(0, 16)
            : editingProfile.submittedAt,
      },
      isCreatingProfile
    );
    setEditingProfile(null);
    setIsCreatingProfile(false);
  }

  return (
    <div className="admin-section-stack">
      <section className="panel-card">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Hồ sơ Doanh nghiệp</h2>
            <p className="panel-subtitle">
              Thông tin hiển thị trên các khóa ôn công khai và trang thử thách tuyển dụng.
            </p>
          </div>
          <span
            className={`badge-pill ${
              company.verificationStatus === 'VERIFIED' ? 'is-success' : 'is-warning'
            }`}
          >
            {company.verificationStatus === 'VERIFIED' ? 'Đã xác minh' : 'Chờ xác minh'}
          </span>
        </div>

        <form className="drawer-form" onSubmit={handleSaveCompanyForm}>
          <div className="two-col-fields">
            <div className="field-group">
              <label className="field-label" htmlFor="comp-name-input">
                Tên doanh nghiệp
              </label>
              <input
                id="comp-name-input"
                className="field-input"
                value={companyDraft.name}
                onChange={(e) => setCompanyDraft({ ...companyDraft, name: e.target.value })}
              />
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="comp-domain-input">
                Tên miền xác thực
              </label>
              <input
                id="comp-domain-input"
                className="field-input mono-text"
                value={companyDraft.domain}
                disabled
              />
            </div>
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="comp-headline-input">
              Giới thiệu ngắn
            </label>
            <input
              id="comp-headline-input"
              className="field-input"
              value={companyDraft.headline}
              onChange={(e) => setCompanyDraft({ ...companyDraft, headline: e.target.value })}
            />
          </div>

          <div className="field-group">
            <label className="field-label" htmlFor="comp-culture-input">
              Tiêu chuẩn kỹ thuật & Văn hóa đội ngũ
            </label>
            <textarea
              id="comp-culture-input"
              rows={2}
              className="field-textarea"
              value={companyDraft.cultureSummary}
              onChange={(e) =>
                setCompanyDraft({ ...companyDraft, cultureSummary: e.target.value })
              }
            />
          </div>

          <div className="field-group">
            <div className="field-label">Tech Stack chính</div>
            <div className="skill-tag-row">
              {companyDraft.techStack.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="badge-pill is-neutral"
                  onClick={() =>
                    setCompanyDraft({
                      ...companyDraft,
                      techStack: companyDraft.techStack.filter((t) => t !== tag),
                    })
                  }
                  title="Nhấn để gỡ công nghệ"
                >
                  {tag} ×
                </button>
              ))}
            </div>
            <div className="inline-add-row">
              <input
                type="text"
                className="field-input"
                value={newStackTag}
                onChange={(e) => setNewStackTag(e.target.value)}
                placeholder="Thêm công nghệ (ví dụ: Kubernetes)..."
              />
              <button
                type="button"
                className="btn-secondary-sm"
                onClick={() => {
                  const cleaned = newStackTag.trim();
                  if (!cleaned || companyDraft.techStack.includes(cleaned)) return;
                  setCompanyDraft({
                    ...companyDraft,
                    techStack: [...companyDraft.techStack, cleaned],
                  });
                  setNewStackTag('');
                }}
              >
                + Thêm Stack
              </button>
            </div>
          </div>

          <div className="drawer-actions">
            <button type="submit" className="btn-primary-sm">
              Lưu Hồ sơ Doanh nghiệp
            </button>
          </div>
        </form>
      </section>

      <section className="admin-section-stack">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Tiêu chí Tuyển dụng theo Vị trí</h2>
            <p className="panel-subtitle">
              Cấu hình trọng số và kỹ năng yêu cầu; tiêu chí được Admin duyệt sẽ tham gia gợi ý vị
              trí phù hợp cho ứng viên.
            </p>
          </div>
          <button type="button" className="btn-primary-sm" onClick={startNewProfile}>
            + Thêm bộ tiêu chí vị trí
          </button>
        </div>

        <div className={editingProfile ? 'split-with-drawer has-wide-drawer' : ''}>
          <div className="company-grid">
            {hiringProfiles.map((hp) => (
              <article key={hp.id} className="panel-card company-card">
                <div className="company-card-top">
                  <div>
                    <h3 className="panel-title">{hp.positionTitle}</h3>
                    <div className="cell-secondary">
                      Level: <strong>{hp.targetLevel}</strong> · Ngưỡng đạt:{' '}
                      <strong className="tabular-cell">{hp.minPassScore}/100</strong>
                    </div>
                  </div>
                  <span
                    className={`badge-pill ${
                      hp.approvalStatus === 'APPROVED'
                        ? 'is-success'
                        : hp.approvalStatus === 'PENDING_REVIEW'
                          ? 'is-warning'
                          : hp.approvalStatus === 'REJECTED'
                            ? 'is-danger'
                            : 'is-neutral'
                    }`}
                  >
                    {APPROVAL_LABEL[hp.approvalStatus]}
                  </span>
                </div>

                <div className="company-meta-grid">
                  <div>
                    <span className="meta-k">Trọng số 5 tiêu chí (100%)</span>
                    <span className="meta-v tabular-cell">
                      Nền tảng {hp.weights.fundamentals}% · Thiết kế {hp.weights.systemDesign}% ·
                      Code {hp.weights.coding}% · Vấn đề {hp.weights.problemSolving}% · Giao tiếp{' '}
                      {hp.weights.communication}%
                    </span>
                  </div>
                  <div>
                    <span className="meta-k">Kỹ năng bắt buộc</span>
                    <span className="meta-v">{hp.mustHaveSkills.join(', ')}</span>
                  </div>
                </div>

                {hp.reviewedReason && (
                  <div className="inline-alert is-info">{hp.reviewedReason}</div>
                )}

                <div className="row-actions">
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => startEditProfile(hp)}
                  >
                    Chỉnh sửa & Gửi duyệt
                  </button>
                </div>
              </article>
            ))}
          </div>

          {editingProfile && (
            <aside className="panel-card drawer-card">
              <div className="panel-header">
                <div>
                  <h3 className="panel-title">
                    {isCreatingProfile ? 'Tạo tiêu chí tuyển dụng mới' : 'Chỉnh sửa tiêu chí tuyển dụng'}
                  </h3>
                  <p className="panel-subtitle">Tổng 5 trọng số bắt buộc phải đúng 100%.</p>
                </div>
                <button
                  type="button"
                  className="btn-ghost-sm"
                  onClick={() => setEditingProfile(null)}
                >
                  Đóng
                </button>
              </div>

              <div className="drawer-form">
                <div className="field-group">
                  <label className="field-label" htmlFor="hp-title-input">
                    Tên vị trí tuyển dụng
                  </label>
                  <input
                    id="hp-title-input"
                    className="field-input"
                    value={editingProfile.positionTitle}
                    onChange={(e) =>
                      setEditingProfile({ ...editingProfile, positionTitle: e.target.value })
                    }
                  />
                </div>

                <div className="two-col-fields">
                  <div className="field-group">
                    <label className="field-label" htmlFor="hp-level-select">
                      Cấp độ mục tiêu
                    </label>
                    <select
                      id="hp-level-select"
                      className="field-input"
                      value={editingProfile.targetLevel}
                      onChange={(e) =>
                        setEditingProfile({
                          ...editingProfile,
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
                  <div className="field-group">
                    <label className="field-label" htmlFor="hp-min-score">
                      Điểm tối thiểu đạt chuẩn
                    </label>
                    <input
                      id="hp-min-score"
                      type="number"
                      min={40}
                      max={95}
                      className="field-input tabular-cell"
                      value={editingProfile.minPassScore}
                      onChange={(e) =>
                        setEditingProfile({
                          ...editingProfile,
                          minPassScore: Number(e.target.value) || 70,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="field-group">
                  <div className="row-actions">
                    <span className="field-label">Phân bổ trọng số 5 trục</span>
                    <span
                      className={`weight-sum-pill ${
                        weightSum === 100 ? 'is-success' : 'is-danger'
                      }`}
                    >
                      Tổng: {weightSum}%
                    </span>
                  </div>

                  <div className="weight-grid">
                    {(
                      [
                        ['fundamentals', 'Nền tảng'],
                        ['systemDesign', 'Hệ thống'],
                        ['coding', 'Coding'],
                        ['problemSolving', 'Vấn đề'],
                        ['communication', 'Giao tiếp'],
                      ] as const
                    ).map(([key, label]) => (
                      <div key={key} className="field-group">
                        <label className="field-label" htmlFor={`w-${key}`}>
                          {label} (%)
                        </label>
                        <input
                          id={`w-${key}`}
                          type="number"
                          min={0}
                          max={100}
                          className="field-input-compact tabular-cell"
                          value={editingProfile.weights[key]}
                          onChange={(e) =>
                            setEditingProfile({
                              ...editingProfile,
                              weights: {
                                ...editingProfile.weights,
                                [key]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                              },
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="field-group">
                  <div className="field-label">Kỹ năng bắt buộc (Must-have)</div>
                  <div className="skill-tag-row">
                    {editingProfile.mustHaveSkills.map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        className="badge-pill is-accent"
                        onClick={() =>
                          setEditingProfile({
                            ...editingProfile,
                            mustHaveSkills: editingProfile.mustHaveSkills.filter((s) => s !== sk),
                          })
                        }
                      >
                        {sk} ×
                      </button>
                    ))}
                  </div>
                  <div className="inline-add-row">
                    <input
                      type="text"
                      className="field-input"
                      value={mustHaveInput}
                      onChange={(e) => setMustHaveInput(e.target.value)}
                      placeholder="Thêm kỹ năng bắt buộc..."
                    />
                    <button
                      type="button"
                      className="btn-secondary-sm"
                      onClick={() => {
                        const v = mustHaveInput.trim();
                        if (!v || editingProfile.mustHaveSkills.includes(v)) return;
                        setEditingProfile({
                          ...editingProfile,
                          mustHaveSkills: [...editingProfile.mustHaveSkills, v],
                        });
                        setMustHaveInput('');
                      }}
                    >
                      + Thêm
                    </button>
                  </div>
                </div>

                <div className="field-group">
                  <div className="field-label">Kỹ năng điểm cộng (Nice-to-have)</div>
                  <div className="skill-tag-row">
                    {editingProfile.niceToHaveSkills.map((sk) => (
                      <button
                        key={sk}
                        type="button"
                        className="badge-pill is-neutral"
                        onClick={() =>
                          setEditingProfile({
                            ...editingProfile,
                            niceToHaveSkills: editingProfile.niceToHaveSkills.filter(
                              (s) => s !== sk
                            ),
                          })
                        }
                      >
                        {sk} ×
                      </button>
                    ))}
                  </div>
                  <div className="inline-add-row">
                    <input
                      type="text"
                      className="field-input"
                      value={niceToHaveInput}
                      onChange={(e) => setNiceToHaveInput(e.target.value)}
                      placeholder="Thêm kỹ năng điểm cộng..."
                    />
                    <button
                      type="button"
                      className="btn-secondary-sm"
                      onClick={() => {
                        const v = niceToHaveInput.trim();
                        if (!v || editingProfile.niceToHaveSkills.includes(v)) return;
                        setEditingProfile({
                          ...editingProfile,
                          niceToHaveSkills: [...editingProfile.niceToHaveSkills, v],
                        });
                        setNiceToHaveInput('');
                      }}
                    >
                      + Thêm
                    </button>
                  </div>
                </div>

                {weightSum !== 100 && (
                  <div className="inline-alert is-danger">
                    Tổng trọng số hiện tại là {weightSum}%. Vui lòng điều chỉnh về đúng 100% trước
                    khi lưu.
                  </div>
                )}

                <div className="drawer-actions">
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    disabled={weightSum !== 100}
                    onClick={() => submitProfileWithStatus('DRAFT')}
                  >
                    Lưu bản nháp
                  </button>
                  <button
                    type="button"
                    className="btn-primary-sm"
                    disabled={weightSum !== 100}
                    onClick={() => submitProfileWithStatus('PENDING_REVIEW')}
                  >
                    Gửi Admin duyệt
                  </button>
                </div>
              </div>
            </aside>
          )}
        </div>
      </section>
    </div>
  );
}
