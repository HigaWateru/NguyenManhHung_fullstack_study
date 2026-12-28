import React, { useMemo, useState } from 'react';
import {
  courseMatchesLevel,
  flattenCourseSteps,
  getUnitExercises,
  matchesLearnerPreferences,
  type CourseStepKind,
  type LearnerPreferences,
  type StudyCourse,
  type StudyCourseCategory,
} from '../data/demoData';
import { getCourseCoverImage } from '../utils/courseCovers';

interface CourseCatalogViewProps {
  courses: StudyCourse[];
  selectedCourseId: string | null;
  activeCourseId: string;
  completedCourseLessons: string[];
  preferences: LearnerPreferences | null;
  onEditPreferences: () => void;
  onSelectCourse: (courseId: string | null) => void;
  onStartLesson: (course: StudyCourse, lessonIndex: number, initialKind?: CourseStepKind) => void;
  onStartCapstoneExam: (course: StudyCourse) => void;
}

type AxisFilter = 'RECOMMENDED' | 'ALL' | 'ROLE' | 'LANGUAGE';
type LevelFilter = 'ALL' | 'Fresher' | 'Junior' | 'Middle' | 'Senior';

const CATEGORY_LABELS: Record<StudyCourseCategory, string> = {
  ROLE: 'Theo vị trí',
  LANGUAGE: 'Theo ngôn ngữ',
  COMPANY: 'Công khai từ doanh nghiệp',
};

function getCourseTargetLabel(course: StudyCourse, includeLevel = true): string {
  const levelSuffix = includeLevel ? ` · ${course.level}` : '';
  if (course.visibility === 'COMPANY_PUBLIC' && course.targetCompany) {
    return `${course.targetCompany} · ${course.primaryLanguage}${levelSuffix}`;
  }
  if (course.category === 'ROLE' && course.targetRole) {
    return `${CATEGORY_LABELS.ROLE} · ${course.targetRole}${levelSuffix}`;
  }
  return `${CATEGORY_LABELS.LANGUAGE} · ${course.primaryLanguage}${levelSuffix}`;
}

export function CourseCatalogView({
  courses,
  selectedCourseId,
  activeCourseId,
  completedCourseLessons,
  preferences,
  onEditPreferences,
  onSelectCourse,
  onStartLesson,
  onStartCapstoneExam,
}: CourseCatalogViewProps) {
  const [axisFilter, setAxisFilter] = useState<AxisFilter>(
    preferences ? 'RECOMMENDED' : 'ALL'
  );
  const [levelFilter, setLevelFilter] = useState<LevelFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const completedSet = useMemo(() => new Set(completedCourseLessons), [completedCourseLessons]);

  const coreCourses = useMemo(
    () => courses.filter((c) => c.visibility === 'CORE'),
    [courses]
  );

  const publishedCompanyCourses = useMemo(
    () => courses.filter((c) => c.visibility === 'COMPANY_PUBLIC'),
    [courses]
  );

  const countsByAxis = useMemo(() => {
    return {
      RECOMMENDED: coreCourses.filter((c) => matchesLearnerPreferences(c, preferences)).length,
      ALL: coreCourses.length,
      ROLE: coreCourses.filter((c) => c.category === 'ROLE').length,
      LANGUAGE: coreCourses.filter((c) => c.category === 'LANGUAGE').length,
    };
  }, [coreCourses, preferences]);

  function matchesSearchAndLevel(course: StudyCourse): boolean {
    if (!courseMatchesLevel(course.level, levelFilter)) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      course.title.toLowerCase().includes(q) ||
      course.summary.toLowerCase().includes(q) ||
      course.level.toLowerCase().includes(q) ||
      (course.targetRole ? course.targetRole.toLowerCase().includes(q) : false) ||
      course.primaryLanguage.toLowerCase().includes(q) ||
      (course.targetCompany ? course.targetCompany.toLowerCase().includes(q) : false)
    );
  }

  const filteredCoreCourses = useMemo(() => {
    return coreCourses.filter((c) => {
      if (axisFilter === 'RECOMMENDED' && !matchesLearnerPreferences(c, preferences)) {
        return false;
      }
      if ((axisFilter === 'ROLE' || axisFilter === 'LANGUAGE') && c.category !== axisFilter) {
        return false;
      }
      return matchesSearchAndLevel(c);
    });
  }, [coreCourses, axisFilter, preferences, levelFilter, searchQuery]);

  const filteredPublicCompanyCourses = useMemo(
    () => publishedCompanyCourses.filter(matchesSearchAndLevel),
    [publishedCompanyCourses, levelFilter, searchQuery]
  );

  const selectedCourse = useMemo(() => {
    if (!selectedCourseId) return null;
    const found = courses.find((c) => c.id === selectedCourseId) || null;
    if (!found || found.visibility === 'COMPANY_PRIVATE') return null;
    return found;
  }, [courses, selectedCourseId]);

  function getCourseProgress(course: StudyCourse) {
    const steps = flattenCourseSteps(course);
    const total = steps.length;
    const completed = steps.filter((s) => completedSet.has(s.stepKey)).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    const firstPendingStep = steps.find((s) => !completedSet.has(s.stepKey));
    return {
      completed,
      total,
      percent,
      nextUnitIndex: firstPendingStep ? firstPendingStep.unitIndex : 0,
      nextKind: firstPendingStep ? firstPendingStep.kind : ('READING' as CourseStepKind),
    };
  }

  function renderCourseCard(course: StudyCourse) {
    const prog = getCourseProgress(course);
    const isActive = course.id === activeCourseId;
    const coverSrc = getCourseCoverImage(course);

    return (
      <article key={course.id} className={`course-card ${isActive ? 'is-active' : ''}`}>
        <div className="course-card-cover">
          <img
            src={coverSrc}
            alt={course.title}
            className="course-card-cover-img"
            loading="lazy"
          />
          <span className="course-card-level-tag">{course.level}</span>
        </div>

        <div className="course-card-body">
          <div className="course-card-meta">{getCourseTargetLabel(course, false)}</div>
          <h2 className="course-card-title">{course.title}</h2>

          <div className="course-card-progress">
            <div className="course-card-stats">
              <span>
                {course.lessons.length} bài ôn ({prog.total} mục) · {course.estimatedHours} giờ
              </span>
              <span className="course-card-ratio">
                {prog.completed}/{prog.total}
              </span>
            </div>
            <div className="course-progress-track" aria-hidden="true">
              <div className="course-progress-fill" style={{ width: `${prog.percent}%` }} />
            </div>
          </div>

          <div className="course-card-footer">
            <button
              type="button"
              className="btn-secondary-surface"
              onClick={() => onSelectCourse(course.id)}
            >
              Xem lộ trình
            </button>
            <button
              type="button"
              className="btn-primary-cobalt"
              onClick={() => onStartLesson(course, prog.nextUnitIndex, prog.nextKind)}
            >
              Vào học ngay
            </button>
          </div>
        </div>
      </article>
    );
  }

  if (selectedCourse) {
    const prog = getCourseProgress(selectedCourse);
    const courseSteps = flattenCourseSteps(selectedCourse);

    return (
      <div className="studio-page-container">
        <div className="course-detail-nav">
          <button
            type="button"
            className="btn-text-action"
            onClick={() => onSelectCourse(null)}
          >
            ← Quay lại danh mục khóa ôn
          </button>
          <span className="course-meta-inline">
            {getCourseTargetLabel(selectedCourse)} · {selectedCourse.level} ·{' '}
            {selectedCourse.estimatedHours} giờ
          </span>
        </div>

        <header className="course-detail-header">
          <div className="course-detail-main">
            <h1 className="page-display-title">{selectedCourse.title}</h1>
            <p className="page-lead">{selectedCourse.summary}</p>
          </div>

          <div className="course-detail-actions">
            <button
              type="button"
              className="btn-primary-cobalt"
              onClick={() => onStartLesson(selectedCourse, prog.nextUnitIndex, prog.nextKind)}
            >
              {prog.completed > 0 && prog.completed < prog.total
                ? `Tiếp tục (${prog.completed}/${prog.total} mục)`
                : 'Vào học ngay'}
            </button>
            <button
              type="button"
              className="btn-secondary-surface"
              onClick={() => onStartCapstoneExam(selectedCourse)}
            >
              Thi thử AI cuối khóa
            </button>
          </div>
        </header>

        <div className="course-progress-strip">
          <div className="course-progress-label">
            <span>Tiến độ hoàn thành khóa ôn</span>
            <strong>
              {prog.completed}/{prog.total} mục ({prog.percent}%)
            </strong>
          </div>
          <div className="course-progress-track" aria-hidden="true">
            <div className="course-progress-fill" style={{ width: `${prog.percent}%` }} />
          </div>
        </div>

        <section className="course-outcomes-section">
          <h2 className="section-heading">Mục tiêu đầu ra</h2>
          <ul className="course-outcomes-list">
            {selectedCourse.outcomes.map((outcome, idx) => (
              <li key={idx}>{outcome}</li>
            ))}
          </ul>
        </section>

        <section className="course-syllabus-section">
          <h2 className="section-heading">
            Giáo trình bài ôn ({selectedCourse.lessons.length} bài ôn · {courseSteps.length} trang học)
          </h2>
          <div className="course-syllabus-list">
            {selectedCourse.lessons.map((item, idx) => {
              const exercises = getUnitExercises(item);
              const unitSteps = courseSteps.filter((s) => s.unitId === item.id);
              const doneUnitSteps = unitSteps.filter((s) => completedSet.has(s.stepKey)).length;
              const isUnitDone = doneUnitSteps === unitSteps.length && unitSteps.length > 0;
              const orderLabel = String(idx + 1).padStart(2, '0');

              return (
                <article key={item.id} className="syllabus-row">
                  <div className="syllabus-order" aria-hidden="true">
                    {orderLabel}
                  </div>
                  <div className="syllabus-info">
                    <div className="syllabus-chapter">
                      {item.chapterTitle} · 1 bài đọc · {exercises.length} bài tập IDE ·{' '}
                      {item.durationMinutes} phút
                    </div>
                    <h3 className="syllabus-title">{item.title}</h3>
                    <p className="syllabus-summary">{item.summary}</p>
                  </div>
                  <div className="syllabus-action-col">
                    <span className={`syllabus-status ${isUnitDone ? 'done' : ''}`}>
                      {doneUnitSteps}/{unitSteps.length} mục xong
                    </span>
                    <div className="syllabus-btn-pair">
                      <button
                        type="button"
                        className="btn-secondary-surface"
                        onClick={() => onStartLesson(selectedCourse, idx, 'READING')}
                      >
                        Đọc bài
                      </button>
                      <button
                        type="button"
                        className="btn-primary-cobalt"
                        onClick={() => onStartLesson(selectedCourse, idx, 'EXERCISE')}
                      >
                        Bài tập IDE ({exercises.length})
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="studio-page-container">
      <div className="studio-page-header">
        <div>
          <h1 className="page-display-title">Khóa ôn tập theo mục tiêu</h1>
          <p className="page-lead">
            Sắp xếp lộ trình ôn tập từ Knowledge Base theo vị trí ứng tuyển và ngôn ngữ công nghệ bạn đã chọn.
          </p>
        </div>

        {preferences && (
          <div className="goal-summary-bar">
            <span className="goal-summary-text">
              Mục tiêu: <strong>{preferences.targetRole}</strong> ·{' '}
              {preferences.preferredLanguages.join(', ')} · {preferences.targetLevel}
            </span>
            <button
              type="button"
              className="btn-secondary-surface"
              onClick={onEditPreferences}
            >
              Đổi mục tiêu
            </button>
          </div>
        )}
      </div>

      <div className="course-filter-toolbar">
        <div className="segmented-row segmented-compact" role="tablist" aria-label="Phân loại khóa ôn">
          <button
            type="button"
            role="tab"
            aria-selected={axisFilter === 'RECOMMENDED'}
            className={`segmented-item ${axisFilter === 'RECOMMENDED' ? 'active' : ''}`}
            onClick={() => setAxisFilter('RECOMMENDED')}
          >
            Đề xuất cho bạn ({countsByAxis.RECOMMENDED})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={axisFilter === 'ALL'}
            className={`segmented-item ${axisFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setAxisFilter('ALL')}
          >
            Tất cả ({countsByAxis.ALL})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={axisFilter === 'ROLE'}
            className={`segmented-item ${axisFilter === 'ROLE' ? 'active' : ''}`}
            onClick={() => setAxisFilter('ROLE')}
          >
            Theo vị trí ({countsByAxis.ROLE})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={axisFilter === 'LANGUAGE'}
            className={`segmented-item ${axisFilter === 'LANGUAGE' ? 'active' : ''}`}
            onClick={() => setAxisFilter('LANGUAGE')}
          >
            Theo ngôn ngữ ({countsByAxis.LANGUAGE})
          </button>
        </div>

        <div className="course-search-controls">
          <label htmlFor="course-search-input" className="visually-hidden">
            Tìm kiếm khóa ôn
          </label>
          <input
            id="course-search-input"
            type="search"
            className="studio-input"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo vị trí hoặc ngôn ngữ..."
          />

          <label htmlFor="course-level-select" className="visually-hidden">
            Lọc cấp độ khóa ôn
          </label>
          <select
            id="course-level-select"
            className="studio-select"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as LevelFilter)}
          >
            <option value="ALL">Tất cả cấp độ</option>
            <option value="Fresher">Fresher</option>
            <option value="Junior">Junior</option>
            <option value="Middle">Middle</option>
            <option value="Senior">Senior</option>
          </select>
        </div>
      </div>

      {filteredCoreCourses.length === 0 ? (
        <div className="course-empty-state">
          <p className="panel-lead">
            Không tìm thấy khóa ôn khớp với bộ lọc hiện tại. Bạn có thể chuyển sang tab Tất cả hoặc cập nhật mục tiêu.
          </p>
          <button
            type="button"
            className="btn-secondary-surface"
            onClick={() => {
              setAxisFilter('ALL');
              setLevelFilter('ALL');
              setSearchQuery('');
            }}
          >
            Xem tất cả khóa ôn
          </button>
        </div>
      ) : (
        <div className="course-grid">{filteredCoreCourses.map(renderCourseCard)}</div>
      )}

      {filteredPublicCompanyCourses.length > 0 && (
        <section className="company-public-section">
          <div className="company-public-header">
            <h2 className="section-heading">Khóa ôn công khai từ doanh nghiệp</h2>
            <p className="panel-lead">
              Chỉ hiển thị các lộ trình được doanh nghiệp chủ động công khai cho người học ôn luyện trước khi ứng tuyển.
            </p>
          </div>
          <div className="course-grid">{filteredPublicCompanyCourses.map(renderCourseCard)}</div>
        </section>
      )}
    </div>
  );
}
