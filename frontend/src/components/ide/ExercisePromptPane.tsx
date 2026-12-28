import { useMemo } from 'react';
import type { CourseStepNode } from '../../data/demoData';
import { resolveExerciseHints } from '../../data/exerciseHintsDemo';
import type { SubmissionResultDto } from '../../types/api';
import { ExerciseHintsPanel } from './ExerciseHintsPanel';

interface ExercisePromptPaneProps {
  step: CourseStepNode;
  activeChecks: string[];
  passStates: Array<boolean | null>;
  currentScore: number | null;
  isCompleted: boolean;
  isRunning?: boolean;
  executionMode?: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX';
  submission: SubmissionResultDto | null;
  onBackToReading: () => void;
  onRunTestsAndSubmit: () => void;
  onResetStarter?: () => void;
  onToggleCompleted: () => void;
  onInsertHintCode?: (snippet: string, language?: string | null) => void;
}

export function ExercisePromptPane({
  step,
  activeChecks,
  passStates,
  currentScore,
  isCompleted,
  isRunning = false,
  executionMode = 'JUDGE0_EXECUTION',
  submission,
  onBackToReading,
  onRunTestsAndSubmit,
  onResetStarter,
  onToggleCompleted,
  onInsertHintCode,
}: ExercisePromptPaneProps) {
  const isDevops =
    executionMode === 'DEVOPS_PTY_SANDBOX' ||
    step.exerciseItem?.executionMode === 'DEVOPS_PTY_SANDBOX';
  const resolvedMode = isDevops ? 'DEVOPS_PTY_SANDBOX' : 'JUDGE0_EXECUTION';

  const failedChecks = useMemo(
    () => activeChecks.filter((_, idx) => passStates[idx] === false),
    [activeChecks, passStates]
  );

  const hints = useMemo(
    () =>
      resolveExerciseHints({
        lessonSlug: step.lessonItem.lessonSlug,
        exerciseId: step.exerciseItem?.id || null,
        exerciseTitle: step.title,
        activeChecks,
        passStates,
        executionMode: resolvedMode,
        languageLabel: step.exerciseItem?.languageLabel || step.lessonItem.languageLabel,
      }),
    [
      step.lessonItem.lessonSlug,
      step.lessonItem.languageLabel,
      step.exerciseItem?.id,
      step.exerciseItem?.languageLabel,
      step.title,
      activeChecks,
      passStates,
      resolvedMode,
    ]
  );

  return (
    <div className="panel-body-scroll">
      <div className="exercise-pane-header">
        <div className="exercise-breadcrumb-row">
          <span>
            {step.stepNumberLabel} · {step.lessonItem.chapterTitle}
          </span>
          <button type="button" className="btn-text-action" onClick={onBackToReading}>
            ← Quay lại bài đọc
          </button>
        </div>
        <div className="lesson-meta-line">
          <span>{step.exerciseItem?.languageLabel || step.lessonItem.languageLabel}</span>
          <span className="engine-mode-label">
            {isDevops ? 'Linux Terminal + Linter' : 'Judge0 CE + Linux Shell'}
          </span>
          <span
            className={`score-text ${
              currentScore === 100 ? 'perfect' : currentScore !== null ? 'partial' : ''
            }`}
          >
            {currentScore !== null ? `Điểm: ${currentScore}/100` : 'Chưa chấm'}
          </span>
        </div>
      </div>

      <h1 className="panel-heading">{step.title}</h1>
      <p className="panel-lead">{step.exerciseItem?.summary || step.lessonItem.summary}</p>

      <ul className="checklist-list">
        {activeChecks.map((item, idx) => {
          const st = passStates[idx];
          const mark = st === true ? '✓' : st === false ? '×' : '·';
          const cls =
            st === true
              ? 'checklist-row pass'
              : st === false
                ? 'checklist-row fail'
                : 'checklist-row';
          return (
            <li key={idx} className={cls}>
              <span aria-hidden="true">{mark}</span>
              <span>{item}</span>
            </li>
          );
        })}
      </ul>

      <div className="lab-actions-row">
        <button
          type="button"
          className="btn-primary-cobalt"
          disabled={isRunning}
          onClick={onRunTestsAndSubmit}
        >
          {isRunning
            ? 'Đang chạy kiểm thử...'
            : isDevops
              ? 'Chạy Linux Verify & Chấm bài'
              : 'Chạy Judge0 và chấm bài'}
        </button>
        {onResetStarter && (
          <button type="button" className="btn-secondary-surface" onClick={onResetStarter}>
            Khôi phục mẫu
          </button>
        )}
        <button type="button" className="btn-secondary-surface" onClick={onToggleCompleted}>
          {isCompleted ? '✓ Đã hoàn thành' : 'Đánh dấu hoàn thành'}
        </button>
      </div>

      {submission && (
        <div className={`submission-summary ${submission.allPassed ? 'passed' : 'failed'}`}>
          <div className="submission-summary-title">
            Kết quả chấm: {submission.score}/100 điểm
          </div>
          <ul className="test-result-list">
            {submission.testResults.map((tr, i) => (
              <li key={i}>
                <span className={tr.passed ? 'tc-pass-mark' : 'tc-fail-mark'}>
                  {tr.passed ? 'PASS' : 'FAIL'}
                </span>
                <span>
                  {tr.name}
                  {tr.message ? ` (${tr.message})` : ''}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ExerciseHintsPanel
        stepKey={step.stepKey}
        hints={hints}
        failedChecks={failedChecks}
        onInsertSnippet={onInsertHintCode}
      />
    </div>
  );
}
