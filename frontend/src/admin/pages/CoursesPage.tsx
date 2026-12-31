import React, { useMemo, useState } from 'react';
import type {
  AdminCourseRecord,
  AdminLessonRecord,
  CourseCategory,
  CourseCurriculumItem,
  CoursePublishStatus,
} from '../types/admin';

const COURSE_LEVEL_OPTIONS = [
  'Fresher',
  'Junior',
  'Middle',
  'Senior',
  'Fresher -> Junior',
  'Fresher -> Middle',
  'Junior -> Middle',
  'Junior -> Senior',
  'Middle -> Senior',
  'All Levels',
];

interface CoursesPageProps {
  courses: AdminCourseRecord[];
  lessons: AdminLessonRecord[];
  pendingCompanyCoursesCount?: number;
  onOpenCompanyCourseReview?: () => void;
  onSaveCourse: (course: AdminCourseRecord, isNew: boolean) => Promise<void> | void;
  onChangePublishStatus: (courseId: string, nextStatus: CoursePublishStatus) => Promise<void> | void;
}

const PUBLISH_LABELS: Record<CoursePublishStatus, string> = {
  PUBLISHED: 'Đã xuất bản',
  DRAFT: 'Bản nháp',
  ARCHIVED: 'Lưu trữ',
};

const CATEGORY_LABELS: Record<CourseCategory, string> = {
  ROLE: 'Theo vị trí',
  LANGUAGE: 'Theo ngôn ngữ',
  COMPANY: 'Doanh nghiệp',
};

function isSystemCourse(course: AdminCourseRecord): boolean {
  return course.category !== 'COMPANY' && course.visibility === 'CORE';
}

function createEmptyCourse(): AdminCourseRecord {
  const id = `course-custom-${Date.now()}`;
  return {
    id,
    slug: `khoa-on-moi-${Date.now().toString().slice(-4)}`,
    title: 'Khóa ôn tập hệ thống mới',
    summary: 'Mô tả mục tiêu kiến thức và kỹ năng đầu ra của khóa ôn.',
    category: 'ROLE',
    visibility: 'CORE',
    targetRole: 'Backend Engineer',
    primaryLanguage: 'Java 21',
    level: 'Junior',
    estimatedHours: 12,
    publishStatus: 'DRAFT',
    reviewStatus: 'APPROVED',
    outcomes: ['Nắm vững kiến thức nền tảng và hoàn thành bài Lab Web IDE'],
    curriculum: [],
    updatedAt: 'Vừa tạo',
  };
}

export function CoursesPage({
  courses,
  lessons,
  pendingCompanyCoursesCount = 0,
  onOpenCompanyCourseReview,
  onSaveCourse,
  onChangePublishStatus,
}: CoursesPageProps) {
  const [search, setSearch] = useState<string>('');
  const [publishFilter, setPublishFilter] = useState<'ALL' | CoursePublishStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | 'ROLE' | 'LANGUAGE'>('ALL');

  const [editingCourse, setEditingCourse] = useState<AdminCourseRecord | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);
  const [newOutcomeText, setNewOutcomeText] = useState<string>('');
  const [lessonToAddId, setLessonToAddId] = useState<string>(lessons[0]?.id || '');

  const systemCourses = useMemo(() => courses.filter(isSystemCourse), [courses]);

  const filteredSystemCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return systemCourses.filter((c) => {
      if (publishFilter !== 'ALL' && c.publishStatus !== publishFilter) return false;
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.targetRole || '').toLowerCase().includes(q) ||
        (c.primaryLanguage || '').toLowerCase().includes(q)
      );
    });
  }, [systemCourses, search, publishFilter, categoryFilter]);

  function startCreate() {
    setEditingCourse(createEmptyCourse());
    setIsCreatingNew(true);
    setNewOutcomeText('');
  }

  function startEdit(course: AdminCourseRecord) {
    if (!isSystemCourse(course)) return;
    setEditingCourse({
      ...course,
      visibility: 'CORE',
      outcomes: [...course.outcomes],
      curriculum: course.curriculum.map((item) => ({ ...item })),
    });
    setIsCreatingNew(false);
    setNewOutcomeText('');
  }

  function handleMoveUnit(index: number, direction: -1 | 1) {
    if (!editingCourse) return;
    const nextIdx = index + direction;
    if (nextIdx < 0 || nextIdx >= editingCourse.curriculum.length) return;
    const copy = [...editingCourse.curriculum];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIdx, 0, moved);
    const reindexed: CourseCurriculumItem[] = copy.map((item, i) => ({
      ...item,
      sortOrder: i + 1,
    }));
    setEditingCourse({ ...editingCourse, curriculum: reindexed });
  }

  function handleAddUnitToCourse() {
    if (!editingCourse || !lessonToAddId) return;
    const found = lessons.find((l) => l.id === lessonToAddId);
    if (!found) return;
    if (editingCourse.curriculum.some((c) => c.lessonId === found.id)) {
      return;
    }
    const nextSort = editingCourse.curriculum.length + 1;
    const nextItem: CourseCurriculumItem = {
      lessonId: found.id,
      lessonSlug: found.slug,
      lessonTitle: found.title,
      chapterTitle: `Chương ${nextSort}: ${found.title}`,
      sortOrder: nextSort,
    };
    setEditingCourse({
      ...editingCourse,
      curriculum: [...editingCourse.curriculum, nextItem],
    });
  }

  function handleRemoveUnit(lessonId: string) {
    if (!editingCourse) return;
    const remaining = editingCourse.curriculum
      .filter((c) => c.lessonId !== lessonId)
      .map((item, idx) => ({ ...item, sortOrder: idx + 1 }));
    setEditingCourse({ ...editingCourse, curriculum: remaining });
  }

  function handleSubmitCourse(e: React.FormEvent) {
    e.preventDefault();
    if (!editingCourse) return;
    void onSaveCourse(
      {
        ...editingCourse,
        visibility: 'CORE',
        category: editingCourse.category === 'LANGUAGE' ? 'LANGUAGE' : 'ROLE',
        reviewStatus: 'APPROVED',
      },
      isCreatingNew
    );
    setEditingCourse(null);
    setIsCreatingNew(false);
  }

  return (
    <div className="admin-section-stack">
      {pendingCompanyCoursesCount > 0 && onOpenCompanyCourseReview && (
        <div className="inline-alert is-info shortcut-alert-row">
          <span>
            Hiện có <strong>{pendingCompanyCoursesCount}</strong> khóa học công khai của doanh
            nghiệp đang chờ kiểm duyệt tại mục <strong>Kiểm duyệt Doanh nghiệp</strong>.
          </span>
          <button
            type="button"
            className="btn-secondary-sm"
            onClick={onOpenCompanyCourseReview}
          >
            Mở hàng đợi duyệt
          </button>
        </div>
      )}

      <div className="toolbar-row">
        <input
          type="search"
          className="toolbar-search"
          placeholder="Tìm khóa hệ thống theo tiêu đề, slug, vị trí hoặc ngôn ngữ..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="toolbar-select"
          value={publishFilter}
          onChange={(e) => setPublishFilter(e.target.value as 'ALL' | CoursePublishStatus)}
          aria-label="Lọc theo trạng thái xuất bản"
        >
          <option value="ALL">Mọi trạng thái</option>
          <option value="PUBLISHED">Đã xuất bản</option>
          <option value="DRAFT">Bản nháp</option>
          <option value="ARCHIVED">Lưu trữ</option>
        </select>
        <select
          className="toolbar-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | 'ROLE' | 'LANGUAGE')}
          aria-label="Lọc theo phân loại"
        >
          <option value="ALL">Mọi phân loại</option>
          <option value="ROLE">Theo Vị trí</option>
          <option value="LANGUAGE">Theo Ngôn ngữ</option>
        </select>
        <button type="button" className="btn-primary-sm" onClick={startCreate}>
          + Tạo khóa hệ thống
        </button>
      </div>

      <div className={editingCourse ? 'split-with-drawer has-wide-drawer' : ''}>
        <section className="panel-card table-card">
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Khóa ôn hệ thống</th>
                  <th>Phân loại</th>
                  <th>Cấp độ</th>
                  <th>Giáo trình</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredSystemCourses.map((course) => (
                  <tr key={course.id}>
                    <td>
                      <div className="cell-primary">{course.title}</div>
                      <div className="cell-secondary mono-text">{course.slug}</div>
                    </td>
                    <td>
                      <div className="cell-primary">{CATEGORY_LABELS[course.category]}</div>
                      <div className="cell-secondary">
                        {`${course.targetRole || 'Chung'} · ${course.primaryLanguage || 'Đa ngôn ngữ'}`}
                      </div>
                    </td>
                    <td>
                      <span className="badge-pill is-neutral">{course.level}</span>
                      <div className="cell-secondary">{course.estimatedHours} giờ</div>
                    </td>
                    <td className="tabular-cell">{course.curriculum.length} bài ôn</td>
                    <td>
                      <span
                        className={`badge-pill ${
                          course.publishStatus === 'PUBLISHED'
                            ? 'is-success'
                            : course.publishStatus === 'DRAFT'
                              ? 'is-warning'
                              : 'is-neutral'
                        }`}
                      >
                        {PUBLISH_LABELS[course.publishStatus]}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-secondary-sm"
                          onClick={() => startEdit(course)}
                        >
                          Sửa & Giáo trình
                        </button>
                        {course.publishStatus !== 'PUBLISHED' ? (
                          <button
                            type="button"
                            className="btn-primary-sm"
                            onClick={() => void onChangePublishStatus(course.id, 'PUBLISHED')}
                          >
                            Xuất bản
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-ghost-sm"
                            onClick={() => void onChangePublishStatus(course.id, 'ARCHIVED')}
                          >
                            Lưu trữ
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {editingCourse && (
          <aside className="panel-card drawer-card">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">
                  {isCreatingNew ? 'Tạo khóa hệ thống mới' : 'Chỉnh sửa Khóa hệ thống & Giáo trình'}
                </h2>
                <p className="panel-subtitle mono-text">{editingCourse.slug}</p>
              </div>
              <button
                type="button"
                className="btn-ghost-sm"
                onClick={() => setEditingCourse(null)}
              >
                Đóng
              </button>
            </div>

            <form className="drawer-form" onSubmit={handleSubmitCourse}>
              <div className="field-group">
                <label className="field-label" htmlFor="course-title">
                  Tiêu đề khóa ôn
                </label>
                <input
                  id="course-title"
                  className="field-input"
                  value={editingCourse.title}
                  onChange={(e) => setEditingCourse({ ...editingCourse, title: e.target.value })}
                  required
                />
              </div>

              <div className="two-col-fields">
                <div className="field-group">
                  <label className="field-label" htmlFor="course-slug">
                    Slug URL
                  </label>
                  <input
                    id="course-slug"
                    className="field-input mono-text"
                    value={editingCourse.slug}
                    onChange={(e) => setEditingCourse({ ...editingCourse, slug: e.target.value })}
                    required
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="course-hours">
                    Thời lượng (giờ)
                  </label>
                  <input
                    id="course-hours"
                    type="number"
                    min={1}
                    max={200}
                    className="field-input"
                    value={editingCourse.estimatedHours}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        estimatedHours: Number(e.target.value) || 1,
                      })
                    }
                  />
                </div>
              </div>

              <div className="two-col-fields">
                <div className="field-group">
                  <label className="field-label" htmlFor="course-category">
                    Nhóm danh mục
                  </label>
                  <select
                    id="course-category"
                    className="field-input"
                    value={editingCourse.category === 'LANGUAGE' ? 'LANGUAGE' : 'ROLE'}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        category: e.target.value as 'ROLE' | 'LANGUAGE',
                      })
                    }
                  >
                    <option value="ROLE">Theo Vị trí</option>
                    <option value="LANGUAGE">Theo Ngôn ngữ</option>
                  </select>
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="course-level">
                    Cấp độ mục tiêu
                  </label>
                  <select
                    id="course-level"
                    className="field-input"
                    value={editingCourse.level}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        level: e.target.value,
                      })
                    }
                  >
                    {COURSE_LEVEL_OPTIONS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                    {!COURSE_LEVEL_OPTIONS.includes(editingCourse.level) && (
                      <option value={editingCourse.level}>{editingCourse.level}</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="two-col-fields">
                <div className="field-group">
                  <label className="field-label" htmlFor="course-role">
                    Vị trí mục tiêu
                  </label>
                  <input
                    id="course-role"
                    className="field-input"
                    value={editingCourse.targetRole || ''}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, targetRole: e.target.value })
                    }
                    placeholder="Backend Engineer"
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="course-lang">
                    Ngôn ngữ chính
                  </label>
                  <input
                    id="course-lang"
                    className="field-input"
                    value={editingCourse.primaryLanguage || ''}
                    onChange={(e) =>
                      setEditingCourse({ ...editingCourse, primaryLanguage: e.target.value })
                    }
                    placeholder="Java 21"
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="course-publish-status">
                  Trạng thái xuất bản
                </label>
                <select
                  id="course-publish-status"
                  className="field-input"
                  value={editingCourse.publishStatus}
                  onChange={(e) =>
                    setEditingCourse({
                      ...editingCourse,
                      publishStatus: e.target.value as CoursePublishStatus,
                    })
                  }
                >
                  <option value="DRAFT">Bản nháp</option>
                  <option value="PUBLISHED">Đã xuất bản</option>
                  <option value="ARCHIVED">Lưu trữ</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="course-summary">
                  Mô tả ngắn
                </label>
                <textarea
                  id="course-summary"
                  className="field-textarea"
                  rows={3}
                  value={editingCourse.summary}
                  onChange={(e) =>
                    setEditingCourse({ ...editingCourse, summary: e.target.value })
                  }
                />
              </div>

              <div className="field-group">
                <div className="field-label">Mục tiêu đầu ra ({editingCourse.outcomes.length})</div>
                <div className="outcome-list">
                  {editingCourse.outcomes.map((item, idx) => (
                    <div key={`${item}-${idx}`} className="outcome-row">
                      <span>{item}</span>
                      <button
                        type="button"
                        className="btn-ghost-sm"
                        onClick={() =>
                          setEditingCourse({
                            ...editingCourse,
                            outcomes: editingCourse.outcomes.filter((_, i) => i !== idx),
                          })
                        }
                      >
                        Xóa
                      </button>
                    </div>
                  ))}
                </div>
                <div className="inline-add-row">
                  <input
                    className="field-input"
                    placeholder="Thêm mục tiêu đầu ra..."
                    value={newOutcomeText}
                    onChange={(e) => setNewOutcomeText(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => {
                      const trimmed = newOutcomeText.trim();
                      if (!trimmed) return;
                      setEditingCourse({
                        ...editingCourse,
                        outcomes: [...editingCourse.outcomes, trimmed],
                      });
                      setNewOutcomeText('');
                    }}
                  >
                    + Thêm
                  </button>
                </div>
              </div>

              <div className="field-group">
                <div className="field-label">
                  Giáo trình & Thứ tự bài ôn ({editingCourse.curriculum.length})
                </div>
                <div className="curriculum-builder">
                  {editingCourse.curriculum.map((unit, idx) => (
                    <div key={unit.lessonId} className="curriculum-unit-row">
                      <div className="curriculum-unit-meta">
                        <span className="unit-order-num">#{unit.sortOrder}</span>
                        <div>
                          <div className="cell-primary">{unit.lessonTitle}</div>
                          <div className="cell-secondary">{unit.chapterTitle}</div>
                        </div>
                      </div>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="btn-ghost-sm"
                          onClick={() => handleMoveUnit(idx, -1)}
                          disabled={idx === 0}
                        >
                          Lên
                        </button>
                        <button
                          type="button"
                          className="btn-ghost-sm"
                          onClick={() => handleMoveUnit(idx, 1)}
                          disabled={idx === editingCourse.curriculum.length - 1}
                        >
                          Xuống
                        </button>
                        <button
                          type="button"
                          className="btn-danger-sm"
                          onClick={() => handleRemoveUnit(unit.lessonId)}
                        >
                          Gỡ
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="inline-add-row">
                  <select
                    className="field-input"
                    value={lessonToAddId}
                    onChange={(e) => setLessonToAddId(e.target.value)}
                    aria-label="Chọn bài học để gắn vào giáo trình"
                  >
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={handleAddUnitToCourse}
                  >
                    + Gắn bài
                  </button>
                </div>
              </div>

              <div className="drawer-actions">
                <button type="submit" className="btn-primary">
                  {isCreatingNew ? 'Tạo khóa hệ thống' : 'Lưu cập nhật khóa ôn'}
                </button>
              </div>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
