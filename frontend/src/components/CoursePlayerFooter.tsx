import type { CourseStepNode, StudyCourse } from '../data/demoData';

interface CoursePlayerFooterProps {
  course: StudyCourse;
  steps: CourseStepNode[];
  activeStepIndex: number;
  activeStep: CourseStepNode;
  sidebarOpen: boolean;
  onBackToCatalog: (courseId: string) => void;
  onStartCapstoneExam: (course: StudyCourse) => void;
  onSelectStep: (course: StudyCourse, step: CourseStepNode) => void;
  onToggleSidebar: () => void;
}

export function CoursePlayerFooter({
  course,
  steps,
  activeStepIndex,
  activeStep,
  sidebarOpen,
  onBackToCatalog,
  onStartCapstoneExam,
  onSelectStep,
  onToggleSidebar,
}: CoursePlayerFooterProps) {
  return (
    <footer className="course-player-footer">
      <div className="player-footer-left">
        <button
          type="button"
          className="btn-text-action"
          onClick={() => onBackToCatalog(course.id)}
        >
          ← Lộ trình khóa ôn
        </button>
        <button
          type="button"
          className="btn-text-action"
          onClick={() => onStartCapstoneExam(course)}
        >
          Thi thử AI cuối khóa
        </button>
      </div>

      <div className="player-footer-nav">
        <button
          type="button"
          className="btn-secondary-surface btn-sm-inline"
          disabled={activeStepIndex <= 0}
          onClick={() => {
            const prevStep = steps[activeStepIndex - 1];
            if (prevStep) onSelectStep(course, prevStep);
          }}
        >
          ← Bài trước
        </button>
        <button
          type="button"
          className="btn-primary-cobalt btn-sm-inline"
          disabled={activeStepIndex >= steps.length - 1}
          onClick={() => {
            const nextStep = steps[activeStepIndex + 1];
            if (nextStep) onSelectStep(course, nextStep);
          }}
        >
          Bài tiếp theo →
        </button>
      </div>

      <div className="player-footer-right">
        <span className="player-footer-chapter">
          {activeStep.stepNumberLabel} · {activeStep.lessonItem.chapterTitle}
        </span>
        <button
          type="button"
          className="btn-secondary-surface btn-sm-inline"
          onClick={onToggleSidebar}
        >
          {sidebarOpen ? 'Ẩn danh sách bài' : 'Mở danh sách bài'}
        </button>
      </div>
    </footer>
  );
}
