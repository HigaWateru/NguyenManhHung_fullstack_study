import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { CourseStepNode, StudyCourse } from '../data/demoData';

interface CourseCurriculumSidebarProps {
  course: StudyCourse;
  steps: CourseStepNode[];
  activeStepKey: string;
  completedStepKeys: string[];
  onSelectStep: (step: CourseStepNode) => void;
  onCloseSidebar: () => void;
  onStartCapstoneExam: (course: StudyCourse) => void;
}

export function CourseCurriculumSidebar({
  course,
  steps,
  activeStepKey,
  completedStepKeys,
  onSelectStep,
  onCloseSidebar,
  onStartCapstoneExam,
}: CourseCurriculumSidebarProps) {
  const [searchTerm, setSearchTerm] = useState<string>('');
  const activeStepRef = useRef<HTMLButtonElement | null>(null);

  const completedSet = useMemo(() => new Set(completedStepKeys), [completedStepKeys]);
  const activeStep = useMemo(
    () => steps.find((s) => s.stepKey === activeStepKey) || steps[0] || null,
    [steps, activeStepKey]
  );

  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    course.lessons.forEach((unit, idx) => {
      initial[unit.id] = activeStep ? unit.id === activeStep.unitId : idx === 0;
    });
    return initial;
  });

  useEffect(() => {
    if (!activeStep) return;
    setExpandedUnitIds((prev) => ({
      ...prev,
      [activeStep.unitId]: true,
    }));
  }, [activeStep?.unitId, course.id]);

  const groupedUnits = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    return course.lessons
      .map((unit, idx) => {
        const unitSteps = steps.filter((s) => s.unitId === unit.id);
        const filteredSteps = needle
          ? unitSteps.filter(
              (s) =>
                s.title.toLowerCase().includes(needle) ||
                s.stepNumberLabel.includes(needle) ||
                unit.chapterTitle.toLowerCase().includes(needle)
            )
          : unitSteps;
        const doneCount = unitSteps.filter((s) => completedSet.has(s.stepKey)).length;
        const totalDuration = unitSteps.reduce((sum, s) => sum + s.durationMinutes, 0);
        return {
          unit,
          unitNumber: idx + 1,
          allSteps: unitSteps,
          visibleSteps: filteredSteps,
          doneCount,
          totalDuration,
        };
      })
      .filter((group) => !needle || group.visibleSteps.length > 0);
  }, [course.lessons, steps, searchTerm, completedSet]);

  const totalCompleted = useMemo(
    () => steps.filter((s) => completedSet.has(s.stepKey)).length,
    [steps, completedSet]
  );

  function toggleUnit(unitId: string) {
    setExpandedUnitIds((prev) => ({ ...prev, [unitId]: !prev[unitId] }));
  }

  function handleJumpToActive() {
    if (!activeStep) return;
    setSearchTerm('');
    setExpandedUnitIds((prev) => ({ ...prev, [activeStep.unitId]: true }));
    requestAnimationFrame(() => {
      activeStepRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  return (
    <aside className="curriculum-sidebar" aria-label="Danh sách bài ôn khóa học">
      <div className="curriculum-header">
        <div className="curriculum-header-main">
          <h2 className="curriculum-heading">Nội dung khóa ôn</h2>
          <span className="curriculum-counter">
            {totalCompleted}/{steps.length} mục hoàn thành
          </span>
        </div>
        <button
          type="button"
          className="btn-text-action"
          onClick={onCloseSidebar}
          title="Thu gọn danh sách bài ôn"
        >
          Thu gọn
        </button>
      </div>

      <div className="curriculum-search-wrap">
        <label htmlFor="curriculum-search-input" className="visually-hidden">
          Tìm theo tên bài học
        </label>
        <input
          id="curriculum-search-input"
          type="search"
          className="studio-input"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Tìm theo tên bài học..."
        />
      </div>

      <div className="curriculum-scroll">
        {groupedUnits.length === 0 ? (
          <div className="curriculum-empty">
            Không có bài học khớp từ khóa. Thử xóa tìm kiếm để xem lại toàn bộ bài ôn.
          </div>
        ) : (
          groupedUnits.map((group) => {
            const isSearching = searchTerm.trim().length > 0;
            const isExpanded = isSearching || Boolean(expandedUnitIds[group.unit.id]);

            return (
              <div key={group.unit.id} className="curriculum-unit-group">
                <button
                  type="button"
                  className="curriculum-unit-btn"
                  aria-expanded={isExpanded}
                  onClick={() => toggleUnit(group.unit.id)}
                >
                  <div className="curriculum-unit-text">
                    <span className="curriculum-unit-title">
                      {group.unitNumber}. {group.unit.chapterTitle}
                    </span>
                    <span className="curriculum-unit-meta">
                      {group.doneCount}/{group.allSteps.length} · {group.totalDuration} phút
                    </span>
                  </div>
                  <span className="curriculum-chevron" aria-hidden="true">
                    {isExpanded ? '▾' : '▸'}
                  </span>
                </button>

                {isExpanded && (
                  <ul className="curriculum-step-list">
                    {group.visibleSteps.map((step) => {
                      const isActive = step.stepKey === activeStepKey;
                      const isDone = completedSet.has(step.stepKey);

                      return (
                        <li key={step.stepKey}>
                          <button
                            ref={isActive ? activeStepRef : undefined}
                            type="button"
                            className={`curriculum-step-btn ${isActive ? 'active' : ''}`}
                            onClick={() => onSelectStep(step)}
                          >
                            <div className="curriculum-step-body">
                              <span className="curriculum-step-title">
                                {step.stepNumberLabel} {step.title}
                              </span>
                              <span className="curriculum-step-meta">
                                {step.kind === 'READING' ? 'Bài đọc (Video chờ)' : 'Bài tập Web IDE'} ·{' '}
                                {step.durationMinutes} phút
                                {isActive ? ' · Đang học' : ''}
                              </span>
                            </div>
                            <span
                              className={`curriculum-check ${isDone ? 'done' : ''}`}
                              aria-label={isDone ? 'Đã hoàn thành' : 'Chưa hoàn thành'}
                            >
                              {isDone ? '✓' : '·'}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="curriculum-footer">
        {activeStep && (
          <button type="button" className="btn-text-action" onClick={handleJumpToActive}>
            Về bài đang học ({activeStep.stepNumberLabel})
          </button>
        )}
        <button
          type="button"
          className="btn-secondary-surface"
          onClick={() => onStartCapstoneExam(course)}
        >
          Thi thử AI cuối khóa
        </button>
      </div>
    </aside>
  );
}
