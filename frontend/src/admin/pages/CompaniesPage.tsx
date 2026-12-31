import React, { useMemo, useState } from 'react';
import { IdeCodeViewer } from '../../components/ide/IdeCodeViewer';
import { MarkdownRenderer } from '../../components/reading/MarkdownRenderer';
import { parseMarkdownBlocks } from '../../utils/markdownParser';
import type {
  AdminCompanyRecord,
  AdminCourseRecord,
  AdminHiringProfileRecord,
  AdminLessonRecord,
  CompanyVerificationStatus,
  CourseReviewStatus,
  HiringProfileApprovalStatus,
} from '../types/admin';

interface CompaniesPageProps {
  companies: AdminCompanyRecord[];
  hiringProfiles: AdminHiringProfileRecord[];
  courses: AdminCourseRecord[];
  lessons: AdminLessonRecord[];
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
  onReviewCompanyCourse: (
    courseId: string,
    status: Extract<CourseReviewStatus, 'APPROVED' | 'REJECTED'>,
    reason: string
  ) => Promise<void> | void;
}

type ReviewTab = 'companies' | 'hiring-profiles' | 'company-courses';
type PreviewSubTab = 'reading' | 'exercises';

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

const COURSE_REVIEW_STATUS_LABEL: Record<CourseReviewStatus, string> = {
  PENDING_REVIEW: 'Chờ duyệt',
  APPROVED: 'Đã duyệt',
  REJECTED: 'Từ chối',
};

function inferStarterLanguage(fileName: string, engine: string, judge0LangId?: number): string {
  if (engine === 'DEVOPS_PTY_SANDBOX') {
    if (fileName.toLowerCase().includes('dockerfile')) return 'dockerfile';
    if (fileName.endsWith('.yml') || fileName.endsWith('.yaml')) return 'yaml';
    if (fileName.endsWith('.conf')) return 'nginx';
    return 'bash';
  }
  if (fileName.endsWith('.ts') || fileName.endsWith('.tsx')) return 'typescript';
  if (fileName.endsWith('.js')) return 'javascript';
  if (fileName.endsWith('.sql')) return 'sql';
  if (fileName.endsWith('.java')) return 'java';
  if (judge0LangId === 74) return 'typescript';
  if (judge0LangId === 82) return 'sql';
  if (judge0LangId === 63) return 'javascript';
  return 'java';
}

export function CompaniesPage({
  companies,
  hiringProfiles,
  courses,
  lessons,
  onVerifyCompany,
  onReviewHiringProfile,
  onReviewCompanyCourse,
}: CompaniesPageProps) {
  const [activeTab, setActiveTab] = useState<ReviewTab>('companies');
  const [filterStatus, setFilterStatus] = useState<'ALL' | CompanyVerificationStatus>('ALL');
  const [reasonByCompany, setReasonByCompany] = useState<Record<string, string>>({});
  const [errorByCompany, setErrorByCompany] = useState<Record<string, string>>({});

  const [profileFilter, setProfileFilter] = useState<'ALL' | HiringProfileApprovalStatus>('ALL');
  const [reasonByProfile, setReasonByProfile] = useState<Record<string, string>>({});
  const [errorByProfile, setErrorByProfile] = useState<Record<string, string>>({});

  const [courseFilter, setCourseFilter] = useState<'ALL' | CourseReviewStatus>('ALL');
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [reasonByCourse, setReasonByCourse] = useState<Record<string, string>>({});
  const [errorByCourse, setErrorByCourse] = useState<Record<string, string>>({});

  const [previewCourseId, setPreviewCourseId] = useState<string | null>(null);
  const [previewLessonSlug, setPreviewLessonSlug] = useState<string>('');
  const [previewSubTab, setPreviewSubTab] = useState<PreviewSubTab>('reading');

  // Chỉ hiển thị khóa doanh nghiệp CÔNG KHAI để kiểm duyệt (khóa nội bộ doanh nghiệp tự chốt).
  const publicCompanyCourses = useMemo(
    () => courses.filter((c) => c.visibility === 'COMPANY_PUBLIC'),
    [courses]
  );

  const pendingCompaniesCount = companies.filter((c) => c.verificationStatus === 'PENDING').length;
  const pendingProfilesCount = hiringProfiles.filter(
    (p) => p.approvalStatus === 'PENDING_REVIEW'
  ).length;
  const pendingCoursesCount = publicCompanyCourses.filter(
    (c) => (c.reviewStatus || 'APPROVED') === 'PENDING_REVIEW'
  ).length;

  const visibleCompanies = useMemo(() => {
    if (filterStatus === 'ALL') return companies;
    return companies.filter((c) => c.verificationStatus === filterStatus);
  }, [companies, filterStatus]);

  const visibleProfiles = useMemo(() => {
    if (profileFilter === 'ALL') return hiringProfiles;
    return hiringProfiles.filter((p) => p.approvalStatus === profileFilter);
  }, [hiringProfiles, profileFilter]);

  const visibleCompanyCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return publicCompanyCourses.filter((c) => {
      const status = c.reviewStatus || 'APPROVED';
      if (courseFilter !== 'ALL' && status !== courseFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.targetCompany || '').toLowerCase().includes(q)
      );
    });
  }, [publicCompanyCourses, courseFilter, courseSearch]);

  const previewCourse = useMemo(
    () => publicCompanyCourses.find((c) => c.id === previewCourseId) || null,
    [publicCompanyCourses, previewCourseId]
  );

  const previewLesson = useMemo(() => {
    if (!previewCourse) return null;
    const unit =
      previewCourse.curriculum.find((u) => u.lessonSlug === previewLessonSlug) ||
      previewCourse.curriculum[0];
    if (!unit) return null;
    return (
      lessons.find((l) => l.slug === unit.lessonSlug || l.id === unit.lessonId) || null
    );
  }, [previewCourse, previewLessonSlug, lessons]);

  const previewBlocks = useMemo(
    () => (previewLesson ? parseMarkdownBlocks(previewLesson.markdownContent) : []),
    [previewLesson]
  );

  function openCoursePreview(course: AdminCourseRecord) {
    setPreviewCourseId(course.id);
    setPreviewLessonSlug(course.curriculum[0]?.lessonSlug || '');
    setPreviewSubTab('reading');
  }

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

  function handleCourseDecision(
    courseId: string,
    status: Extract<CourseReviewStatus, 'APPROVED' | 'REJECTED'>
  ) {
    const reason = (reasonByCourse[courseId] || '').trim();
    if (reason.length < 5) {
      setErrorByCourse((prev) => ({
        ...prev,
        [courseId]: 'Vui lòng nhập lý do phê duyệt hoặc từ chối (tối thiểu 5 ký tự).',
      }));
      return;
    }
    setErrorByCourse((prev) => {
      const next = { ...prev };
      delete next[courseId];
      return next;
    });
    void onReviewCompanyCourse(courseId, status, reason);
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
            onClick={() => {
              setActiveTab('companies');
              setPreviewCourseId(null);
            }}
          >
            <span>Xác minh Doanh nghiệp</span>
            <span className="ops-tab-badge">{pendingCompaniesCount}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'hiring-profiles'}
            className={`ops-tab-btn ${activeTab === 'hiring-profiles' ? 'is-active' : ''}`}
            onClick={() => {
              setActiveTab('hiring-profiles');
              setPreviewCourseId(null);
            }}
          >
            <span>Tiêu chí Tuyển dụng</span>
            <span className="ops-tab-badge">{pendingProfilesCount}</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'company-courses'}
            className={`ops-tab-btn ${activeTab === 'company-courses' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('company-courses')}
          >
            <span>Khóa học Doanh nghiệp</span>
            <span className="ops-tab-badge">{pendingCoursesCount}</span>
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
        ) : activeTab === 'hiring-profiles' ? (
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
        ) : (
          <select
            className="toolbar-select"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value as 'ALL' | CourseReviewStatus)}
            aria-label="Lọc trạng thái duyệt khóa học công khai"
          >
            <option value="ALL">Tất cả khóa công khai ({publicCompanyCourses.length})</option>
            <option value="PENDING_REVIEW">Chờ duyệt ({pendingCoursesCount})</option>
            <option value="APPROVED">
              Đã duyệt (
              {
                publicCompanyCourses.filter((c) => (c.reviewStatus || 'APPROVED') === 'APPROVED')
                  .length
              }
              )
            </option>
            <option value="REJECTED">
              Từ chối (
              {
                publicCompanyCourses.filter((c) => (c.reviewStatus || 'APPROVED') === 'REJECTED')
                  .length
              }
              )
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

      {activeTab === 'company-courses' && (
        <section className="admin-section-stack">
          <div className="inline-alert is-info">
            Chỉ duyệt khóa học <strong>công khai</strong> của doanh nghiệp trước khi hiển thị cho
            người học. Các khóa <strong>nội bộ</strong> dùng cho mã mời riêng do doanh nghiệp tự
            chốt và phát hành.
          </div>

          <div className="toolbar-row">
            <input
              type="search"
              className="toolbar-search"
              placeholder="Tìm khóa học công khai theo tiêu đề, slug hoặc tên doanh nghiệp..."
              value={courseSearch}
              onChange={(e) => setCourseSearch(e.target.value)}
            />
          </div>

          <div className={previewCourse ? 'split-with-drawer has-wide-drawer' : ''}>
            <div className="company-grid">
              {visibleCompanyCourses.map((course) => {
                const status: CourseReviewStatus = course.reviewStatus || 'APPROVED';
                const isPreviewing = previewCourse?.id === course.id;
                return (
                  <article
                    key={course.id}
                    className={`panel-card company-card ${isPreviewing ? 'is-preview-selected' : ''}`}
                  >
                    <div className="company-card-top">
                      <div>
                        <h2 className="panel-title">{course.title}</h2>
                        <div className="cell-secondary mono-text">{course.slug}</div>
                      </div>
                      <span
                        className={`badge-pill ${
                          status === 'APPROVED'
                            ? 'is-success'
                            : status === 'REJECTED'
                              ? 'is-danger'
                              : 'is-warning'
                        }`}
                      >
                        {COURSE_REVIEW_STATUS_LABEL[status]}
                      </span>
                    </div>

                    <div className="company-meta-grid">
                      <div>
                        <span className="meta-k">Doanh nghiệp</span>
                        <span className="meta-v">{course.targetCompany || 'Chưa rõ'}</span>
                      </div>
                      <div>
                        <span className="meta-k">Cấp độ & Thời lượng</span>
                        <span className="meta-v tabular-cell">
                          {course.level} · {course.estimatedHours} giờ
                        </span>
                      </div>
                      <div>
                        <span className="meta-k">Nội dung đính kèm</span>
                        <span className="meta-v tabular-cell">
                          {course.curriculum.length} bài đọc & bài tập
                        </span>
                      </div>
                      <div>
                        <span className="meta-k">Trạng thái hiển thị</span>
                        <span className="meta-v">
                          {status === 'APPROVED' ? 'Đang công khai' : 'Đang ẩn khỏi người học'}
                        </span>
                      </div>
                    </div>

                    <p className="panel-subtitle">{course.summary}</p>

                    {course.curriculum.length > 0 && (
                      <div className="field-group">
                        <span className="meta-k">Bài học trong khóa</span>
                        <div className="preview-unit-tags">
                          {course.curriculum.map((u) => (
                            <span key={u.lessonId} className="preview-unit-chip">
                              {u.lessonTitle}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {course.reviewedReason && (
                      <div className="inline-alert is-info">
                        Nhận xét trước đó: {course.reviewedReason}
                      </div>
                    )}

                    {errorByCourse[course.id] && (
                      <div className="inline-alert is-danger">{errorByCourse[course.id]}</div>
                    )}

                    <div className="field-group">
                      <label htmlFor={`cc-reason-${course.id}`} className="field-label">
                        Nhận xét kiểm duyệt
                      </label>
                      <input
                        id={`cc-reason-${course.id}`}
                        type="text"
                        className="field-input"
                        value={reasonByCourse[course.id] || ''}
                        onChange={(e) =>
                          setReasonByCourse((prev) => ({
                            ...prev,
                            [course.id]: e.target.value,
                          }))
                        }
                        placeholder="Ví dụ: Nội dung rõ ràng, đạt chuẩn công khai cho người học."
                      />
                    </div>

                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn-secondary-sm"
                        onClick={() => openCoursePreview(course)}
                      >
                        Xem trước nội dung ({course.curriculum.length} bài)
                      </button>
                      {status === 'APPROVED' ? (
                        <>
                          <button
                            type="button"
                            className="btn-danger-outline"
                            onClick={() => handleCourseDecision(course.id, 'REJECTED')}
                          >
                            Thu hồi / Tạm ẩn
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn-primary-sm"
                            onClick={() => handleCourseDecision(course.id, 'APPROVED')}
                          >
                            Phê duyệt công khai
                          </button>
                          <button
                            type="button"
                            className="btn-danger-outline"
                            onClick={() => handleCourseDecision(course.id, 'REJECTED')}
                          >
                            Từ chối
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
              {visibleCompanyCourses.length === 0 && (
                <div className="empty-state-box">
                  Không có khóa học công khai nào khớp bộ lọc.
                </div>
              )}
            </div>

            {previewCourse && (
              <aside className="panel-card drawer-card course-preview-drawer">
                <div className="panel-header">
                  <div>
                    <h2 className="panel-title">Xem trước: {previewCourse.title}</h2>
                    <p className="panel-subtitle">
                      {previewCourse.targetCompany} · {previewCourse.curriculum.length} bài học
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => setPreviewCourseId(null)}
                  >
                    Đóng xem trước
                  </button>
                </div>

                {previewCourse.curriculum.length > 0 ? (
                  <>
                    <div className="preview-lesson-pills">
                      {previewCourse.curriculum.map((unit, idx) => {
                        const isActive =
                          (previewLessonSlug || previewCourse.curriculum[0]?.lessonSlug) ===
                          unit.lessonSlug;
                        return (
                          <button
                            key={unit.lessonId}
                            type="button"
                            className={`preview-lesson-btn ${isActive ? 'is-active' : ''}`}
                            onClick={() => {
                              setPreviewLessonSlug(unit.lessonSlug);
                              setPreviewSubTab('reading');
                            }}
                          >
                            {idx + 1}. {unit.lessonTitle}
                          </button>
                        );
                      })}
                    </div>

                    <div className="studio-tabs-row">
                      <button
                        type="button"
                        className={`studio-tab-btn ${previewSubTab === 'reading' ? 'is-active' : ''}`}
                        onClick={() => setPreviewSubTab('reading')}
                      >
                        Bài đọc Markdown
                      </button>
                      <button
                        type="button"
                        className={`studio-tab-btn ${previewSubTab === 'exercises' ? 'is-active' : ''}`}
                        onClick={() => setPreviewSubTab('exercises')}
                      >
                        Bài tập IDE & Quiz (
                        {(previewLesson?.exercises.length || 0) +
                          (previewLesson?.quizzes.length || 0)}
                        )
                      </button>
                    </div>

                    {previewLesson ? (
                      previewSubTab === 'reading' ? (
                        <div className="preview-markdown-body">
                          <MarkdownRenderer blocks={previewBlocks} hideDuplicateTopH1={false} />
                        </div>
                      ) : (
                        <div className="preview-exercises-stack">
                          {previewLesson.exercises.map((ex) => (
                            <div key={ex.id} className="preview-exercise-card">
                              <div className="panel-title">{ex.title}</div>
                              <p className="panel-subtitle">{ex.prompt}</p>
                              {ex.checklist.length > 0 && (
                                <ul className="preview-checklist">
                                  {ex.checklist.map((chk, idx) => (
                                    <li key={idx}>{chk}</li>
                                  ))}
                                </ul>
                              )}
                              {Object.entries(ex.starterFiles).map(([fileName, fileContent]) => (
                                <IdeCodeViewer
                                  key={fileName}
                                  code={fileContent}
                                  language={inferStarterLanguage(
                                    fileName,
                                    ex.engine,
                                    ex.judge0LanguageId
                                  )}
                                  fileName={fileName}
                                  breadcrumb={`preview / ${previewLesson.slug}`}
                                  maxHeightPx={220}
                                  compact
                                />
                              ))}
                            </div>
                          ))}

                          {previewLesson.quizzes.length > 0 && (
                            <div className="preview-exercise-card">
                              <div className="panel-title">
                                Câu hỏi Quiz ({previewLesson.quizzes.length})
                              </div>
                              {previewLesson.quizzes.map((qz, qIdx) => (
                                <div key={qz.id} className="preview-quiz-item">
                                  <div className="cell-primary">
                                    Câu {qIdx + 1}: {qz.question}
                                  </div>
                                  <div className="cell-secondary">
                                    Đáp án đúng: {qz.options[qz.correctIndex] || 'Chưa chọn'}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {previewLesson.exercises.length === 0 &&
                            previewLesson.quizzes.length === 0 && (
                              <div className="empty-state-box">
                                Bài học này chỉ có nội dung bài đọc, chưa gắn bài tập IDE hoặc Quiz.
                              </div>
                            )}
                        </div>
                      )
                    ) : (
                      <div className="empty-state-box">
                        Chưa tìm thấy nội dung chi tiết cho bài học này trong kho bài học hiện tại.
                      </div>
                    )}
                  </>
                ) : (
                  <div className="empty-state-box">
                    Khóa học này chưa đính kèm bài học nào để xem trước.
                  </div>
                )}
              </aside>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
