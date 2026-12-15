import React, { useMemo, useState } from 'react';
import type {
  AdminCourseRecord,
  AdminLessonRecord,
  CourseCategory,
  CourseCurriculumItem,
  CoursePublishStatus,
  CourseVisibility,
  TargetLevel,
} from '../types/admin';

interface CoursesPageProps {
  courses: AdminCourseRecord[];
  lessons: AdminLessonRecord[];
  onSaveCourse: (course: AdminCourseRecord, isNew: boolean) => void;
  onChangePublishStatus: (courseId: string, nextStatus: CoursePublishStatus) => void;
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

const VISIBILITY_LABELS: Record<CourseVisibility, string> = {
  CORE: 'Cốt lõi',
  COMPANY_PUBLIC: 'Công khai',
  COMPANY_PRIVATE: 'Nội bộ',
};

function createEmptyCourse(): AdminCourseRecord {
  const id = `course-custom-${Date.now()}`;
  return {
    id,
    slug: 'khoa-on-moi',
    title: 'Khóa ôn tập mới',
    summary: 'Mô tả mục tiêu kiến thức và kỹ năng đầu ra của khóa ôn.',
    category: 'ROLE',
    visibility: 'CORE',
    targetRole: 'Backend',
    primaryLanguage: 'Java',
    level: 'Junior',
    estimatedHours: 12,
    publishStatus: 'DRAFT',
    outcomes: ['Nắm vững kiến thức nền tảng và hoàn thành bài Lab Web IDE'],
    curriculum: [],
    updatedAt: 'Vừa tạo',
  };
}

export function CoursesPage({
  courses,
  lessons,
  onSaveCourse,
  onChangePublishStatus,
}: CoursesPageProps) {
  const [search, setSearch] = useState<string>('');
  const [publishFilter, setPublishFilter] = useState<'ALL' | CoursePublishStatus>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | CourseCategory>('ALL');

  const [editingCourse, setEditingCourse] = useState<AdminCourseRecord | null>(null);
  const [isCreatingNew, setIsCreatingNew] = useState<boolean>(false);
  const [newOutcomeText, setNewOutcomeText] = useState<string>('');
  const [lessonToAddId, setLessonToAddId] = useState<string>(lessons[0]?.id || '');

  const filteredCourses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (publishFilter !== 'ALL' && c.publishStatus !== publishFilter) return false;
      if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.targetCompany || '').toLowerCase().includes(q)
      );
    });
  }, [courses, search, publishFilter, categoryFilter]);

  function startCreate() {
    setEditingCourse(createEmptyCourse());
    setIsCreatingNew(true);
    setNewOutcomeText('');
  }

  function startEdit(course: AdminCourseRecord) {
    setEditingCourse({
      ...course,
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
    onSaveCourse(editingCourse, isCreatingNew);
    setEditingCourse(null);
    setIsCreatingNew(false);
  }

  return (
    <div className="admin-section-stack">
      <div className="toolbar-row">
        <input
          type="search"
          className="toolbar-search"
          placeholder="Tìm khóa ôn theo tiêu đề, slug hoặc công ty..."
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
          onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | CourseCategory)}
          aria-label="Lọc theo phân loại"
        >
          <option value="ALL">Mọi phân loại</option>
          <option value="ROLE">Theo Vị trí</option>
          <option value="LANGUAGE">Theo Ngôn ngữ</option>
          <option value="COMPANY">Từ Doanh nghiệp</option>
        </select>
        <button type="button" className="btn-primary-sm" onClick={startCreate}>
          + Tạo khóa ôn mới
        </button>
      </div>

      <div className={editingCourse ? 'split-with-drawer has-wide-drawer' : ''}>
        <section className="panel-card table-card">
          <div className="table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Khóa ôn tập</th>
                  <th>Phân loại & Hiển thị</th>
                  <th>Cấp độ</th>
                  <th>Giáo trình</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredCourses.map((course) => (
                  <tr key={course.id}>
                    <td>
                      <div className="cell-primary">{course.title}</div>
                      <div className="cell-secondary mono-text">{course.slug}</div>
                    </td>
                    <td>
                      <div className="cell-primary">
                        {CATEGORY_LABELS[course.category]} · {VISIBILITY_LABELS[course.visibility]}
                      </div>
                      <div className="cell-secondary">
                        {course.targetCompany
                          ? `Công ty: ${course.targetCompany}`
                          : `${course.targetRole || 'Chung'} · ${course.primaryLanguage || 'Đa ngôn ngữ'}`}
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
                            onClick={() => onChangePublishStatus(course.id, 'PUBLISHED')}
                          >
                            Xuất bản
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn-ghost-sm"
                            onClick={() => onChangePublishStatus(course.id, 'ARCHIVED')}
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
                  {isCreatingNew ? 'Tạo khóa ôn mới' : 'Chỉnh sửa Khóa ôn & Giáo trình'}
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
                  <label className="field-label" htmlFor="course-visibility">
                    Phạm vi hiển thị
                  </label>
                  <select
                    id="course-visibility"
                    className="field-input"
                    value={editingCourse.visibility}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        visibility: e.target.value as CourseVisibility,
                      })
                    }
                  >
                    <option value="CORE">Khóa hệ thống chính</option>
                    <option value="COMPANY_PUBLIC">Doanh nghiệp công khai</option>
                    <option value="COMPANY_PRIVATE">Nội bộ (ẩn khỏi Người học)</option>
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
                        level: e.target.value as TargetLevel,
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

              <div className="two-col-fields">
                <div className="field-group">
                  <label className="field-label" htmlFor="course-category">
                    Nhóm danh mục
                  </label>
                  <select
                    id="course-category"
                    className="field-input"
                    value={editingCourse.category}
                    onChange={(e) =>
                      setEditingCourse({
                        ...editingCourse,
                        category: e.target.value as CourseCategory,
                      })
                    }
                  >
                    <option value="ROLE">Theo Vị trí</option>
                    <option value="LANGUAGE">Theo Ngôn ngữ</option>
                    <option value="COMPANY">Doanh nghiệp</option>
                  </select>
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
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="course-summary">
                  Tóm tắt khóa ôn
                </label>
                <textarea
                  id="course-summary"
                  rows={2}
                  className="field-textarea"
                  value={editingCourse.summary}
                  onChange={(e) => setEditingCourse({ ...editingCourse, summary: e.target.value })}
                />
              </div>

              <div className="field-group">
                <div className="field-label">Sắp xếp Giáo trình</div>
                <div className="curriculum-list">
                  {editingCourse.curriculum.map((unit, idx) => (
                    <div key={unit.lessonId} className="curriculum-item-row">
                      <div className="curriculum-order">{unit.sortOrder}</div>
                      <div className="curriculum-info">
                        <input
                          type="text"
                          className="field-input-compact"
                          value={unit.chapterTitle}
                          onChange={(e) => {
                            const updated = editingCourse.curriculum.map((c, cIdx) =>
                              cIdx === idx ? { ...c, chapterTitle: e.target.value } : c
                            );
                            setEditingCourse({ ...editingCourse, curriculum: updated });
                          }}
                        />
                        <div className="cell-secondary">{unit.lessonTitle}</div>
                      </div>
                      <div className="curriculum-btns">
                        <button
                          type="button"
                          className="btn-ghost-sm"
                          disabled={idx === 0}
                          onClick={() => handleMoveUnit(idx, -1)}
                        >
                          Lên
                        </button>
                        <button
                          type="button"
                          className="btn-ghost-sm"
                          disabled={idx === editingCourse.curriculum.length - 1}
                          onClick={() => handleMoveUnit(idx, 1)}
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
                  {editingCourse.curriculum.length === 0 && (
                    <div className="cell-secondary">Chưa có bài học nào trong giáo trình.</div>
                  )}
                </div>

                <div className="inline-add-row">
                  <select
                    className="field-input"
                    value={lessonToAddId}
                    onChange={(e) => setLessonToAddId(e.target.value)}
                    aria-label="Chọn bài học thêm vào giáo trình"
                  >
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} ({l.slug})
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

              <div className="field-group">
                <div className="field-label">Kết quả đầu ra (Outcomes)</div>
                <div className="outcomes-list">
                  {editingCourse.outcomes.map((out, idx) => (
                    <div key={idx} className="outcome-row">
                      <span>{out}</span>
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
                    type="text"
                    className="field-input"
                    value={newOutcomeText}
                    onChange={(e) => setNewOutcomeText(e.target.value)}
                    placeholder="Thêm mục tiêu đầu ra mới..."
                  />
                  <button
                    type="button"
                    className="btn-secondary-sm"
                    onClick={() => {
                      if (!newOutcomeText.trim()) return;
                      setEditingCourse({
                        ...editingCourse,
                        outcomes: [...editingCourse.outcomes, newOutcomeText.trim()],
                      });
                      setNewOutcomeText('');
                    }}
                  >
                    + Thêm
                  </button>
                </div>
              </div>

              <div className="drawer-actions">
                <button type="submit" className="btn-primary">
                  {isCreatingNew ? 'Tạo khóa ôn' : 'Lưu khóa ôn & Giáo trình'}
                </button>
              </div>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}
