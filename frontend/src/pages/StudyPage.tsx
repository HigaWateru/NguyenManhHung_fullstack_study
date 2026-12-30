import React, { useEffect, useRef, useState } from 'react';
import { CourseCurriculumSidebar } from '../components/CourseCurriculumSidebar';
import { CoursePlayerFooter } from '../components/CoursePlayerFooter';
import { ExercisePromptPane } from '../components/ide/ExercisePromptPane';
import type { TerminalLogLine, TerminalTabKind } from '../components/ide/types';
import { WebIdeWorkspace } from '../components/ide/WebIdeWorkspace';
import { SplitWorkspaceLayout } from '../components/layout/SplitWorkspaceLayout';
import { LessonReadingView, type ReadingLevelFilter } from '../components/LessonReadingView';
import type { CourseStepNode, Judge0RunReport, StudyCourse } from '../data/demoData';
import type {
  BatchTestCaseInputDto,
  Judge0BatchRunResponseDto,
  LessonDetailDto,
  SandboxExecutionHistoryDto,
  SandboxRuntimeStatusDto,
  StudyNoteDto,
  SubmissionResultDto,
  TerminalCommandResponse,
} from '../types/api';

interface StudyPageProps {
  course: StudyCourse;
  steps: CourseStepNode[];
  activeStepIndex: number;
  activeStep: CourseStepNode;
  lesson: LessonDetailDto;
  completedStepKeys: string[];
  sidebarOpen: boolean;
  levelFilter: ReadingLevelFilter;
  selectedQuizAnswers: Record<string, number>;
  notes: StudyNoteDto[];
  noteInput: string;
  videoUrlInput: string;
  // Split & IDE props
  sandboxId?: string | null;
  splitContainerRef: React.RefObject<HTMLElement>;
  leftWidthPercent: number;
  isDraggingCol: boolean;
  terminalHeightPx: number;
  isDraggingRow: boolean;
  isTerminalExpanded?: boolean;
  files: Record<string, string>;
  activeFile: string;
  saveIndicator: string;
  judge0LanguageId: number;
  executionMode: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX';
  isRunning: boolean;
  terminalTab: TerminalTabKind;
  terminalLogs: TerminalLogLine[];
  workingDirectory: string;
  customStdin: string;
  expectedOutput: string;
  linuxQuickCommands: string[];
  commandHistory: string[];
  executionHistory: SandboxExecutionHistoryDto[];
  runtimeStatus: SandboxRuntimeStatusDto | null;
  lastJudge0Report: Judge0RunReport | null;
  lastBatchReport?: Judge0BatchRunResponseDto | null;
  backendLive: boolean;
  activeChecks: string[];
  passStates: Array<boolean | null>;
  currentScore: number | null;
  submission: SubmissionResultDto | null;
  // Callbacks
  onSelectStep: (course: StudyCourse, step: CourseStepNode) => void;
  onCloseSidebar: () => void;
  onToggleSidebar: () => void;
  onBackToCatalog: (courseId: string) => void;
  onLevelFilterChange: (filter: ReadingLevelFilter) => void;
  onSelectQuizAnswer: (quizId: string, optionIdx: number) => void;
  onNoteInputChange: (val: string) => void;
  onAddNote: (e: React.FormEvent) => void;
  onVideoUrlInputChange: (val: string) => void;
  onSaveVideoSource: (e: React.FormEvent) => void;
  onToggleCompleted: (stepKey: string) => void;
  onSyncKnowledgeBase: () => void;
  onStartDraggingCol: () => void;
  onStartDraggingRow: () => void;
  onToggleTerminalExpand?: () => void;
  onSelectFile: (filePath: string) => void;
  onCreateFile: (fileName: string) => void;
  onDeleteFile?: (filePath: string) => void;
  onChangeCode: (nextCode: string) => void;
  onSaveFile: () => void;
  onChangeLanguage: (languageId: number) => void;
  onRunTestsAndSubmit: () => void;
  onRunBatchTests?: (testCases: BatchTestCaseInputDto[]) => void;
  onResetStarter: () => void;
  onChangeTerminalTab: (tab: TerminalTabKind) => void;
  onChangeCustomStdin: (nextStdin: string) => void;
  onExecuteCommand: (command: string) => void;
  onPtyPayload?: (res: TerminalCommandResponse) => void;
  onFallbackPtyCommand?: (command: string) => Promise<TerminalCommandResponse>;
}

export function StudyPage({
  sandboxId = null,
  course,
  steps,
  activeStepIndex,
  activeStep,
  lesson,
  completedStepKeys,
  sidebarOpen,
  levelFilter,
  selectedQuizAnswers,
  notes,
  noteInput,
  videoUrlInput,
  splitContainerRef,
  leftWidthPercent,
  isDraggingCol,
  terminalHeightPx,
  isDraggingRow,
  isTerminalExpanded = false,
  files,
  activeFile,
  saveIndicator,
  judge0LanguageId,
  executionMode,
  isRunning,
  terminalTab,
  terminalLogs,
  workingDirectory,
  customStdin,
  expectedOutput,
  linuxQuickCommands,
  commandHistory,
  executionHistory,
  runtimeStatus,
  lastJudge0Report,
  lastBatchReport = null,
  backendLive,
  activeChecks,
  passStates,
  currentScore,
  submission,
  onSelectStep,
  onCloseSidebar,
  onToggleSidebar,
  onBackToCatalog,
  onLevelFilterChange,
  onSelectQuizAnswer,
  onNoteInputChange,
  onAddNote,
  onVideoUrlInputChange,
  onSaveVideoSource,
  onToggleCompleted,
  onSyncKnowledgeBase,
  onStartDraggingCol,
  onStartDraggingRow,
  onToggleTerminalExpand,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onChangeCode,
  onSaveFile,
  onChangeLanguage,
  onRunTestsAndSubmit,
  onRunBatchTests,
  onResetStarter,
  onChangeTerminalTab,
  onChangeCustomStdin,
  onExecuteCommand,
  onPtyPayload,
  onFallbackPtyCommand,
}: StudyPageProps) {
  const isCompleted = completedStepKeys.includes(activeStep.stepKey);
  const DEFAULT_SIDEBAR_WIDTH_PX = 340;
  const MIN_SIDEBAR_WIDTH_PX = 260;
  const MAX_SIDEBAR_WIDTH_PX = 480;
  const SIDEBAR_WIDTH_STORAGE_KEY = 'fs_curriculum_sidebar_width_v1';

  const playerBodyRef = useRef<HTMLDivElement>(null);
  const [sidebarWidthPx, setSidebarWidthPx] = useState<number>(() => {
    const saved = Number(localStorage.getItem(SIDEBAR_WIDTH_STORAGE_KEY));
    if (Number.isFinite(saved) && saved >= MIN_SIDEBAR_WIDTH_PX && saved <= MAX_SIDEBAR_WIDTH_PX) {
      return saved;
    }
    return DEFAULT_SIDEBAR_WIDTH_PX;
  });
  const [isResizingSidebar, setIsResizingSidebar] = useState<boolean>(false);

  useEffect(() => {
    if (!isResizingSidebar) return;

    const prevCursor = document.body.style.cursor;
    const prevUserSelect = document.body.style.userSelect;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    function handleMouseMove(e: MouseEvent) {
      const rect = playerBodyRef.current?.getBoundingClientRect();
      const rightEdge = rect ? rect.right : window.innerWidth;
      const totalWidth = rect ? rect.width : window.innerWidth;
      const maxAllowed = Math.min(
        MAX_SIDEBAR_WIDTH_PX,
        Math.max(MIN_SIDEBAR_WIDTH_PX, Math.floor(totalWidth * 0.45))
      );
      const nextWidth = Math.round(
        Math.min(maxAllowed, Math.max(MIN_SIDEBAR_WIDTH_PX, rightEdge - e.clientX))
      );
      setSidebarWidthPx(nextWidth);
      localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(nextWidth));
    }

    function handleMouseUp() {
      setIsResizingSidebar(false);
    }

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevUserSelect;
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingSidebar]);

  function handleResetSidebarWidth() {
    setSidebarWidthPx(DEFAULT_SIDEBAR_WIDTH_PX);
    localStorage.setItem(SIDEBAR_WIDTH_STORAGE_KEY, String(DEFAULT_SIDEBAR_WIDTH_PX));
  }

  return (
    <div className="course-player-shell">
      <div className="course-player-body" ref={playerBodyRef}>
        <div className="course-player-stage">
          {activeStep.kind === 'READING' ? (
            <LessonReadingView
              course={course}
              step={activeStep}
              lesson={lesson}
              isCompleted={isCompleted}
              nextExerciseStep={
                steps.find((s) => s.unitId === activeStep.unitId && s.kind === 'EXERCISE') || null
              }
              levelFilter={levelFilter}
              onLevelFilterChange={onLevelFilterChange}
              selectedQuizAnswers={selectedQuizAnswers}
              onSelectQuizAnswer={onSelectQuizAnswer}
              notes={notes}
              noteInput={noteInput}
              onNoteInputChange={onNoteInputChange}
              onAddNote={onAddNote}
              videoUrlInput={videoUrlInput}
              onVideoUrlInputChange={onVideoUrlInputChange}
              onSaveVideoSource={onSaveVideoSource}
              onToggleCompleted={() => onToggleCompleted(activeStep.stepKey)}
              onOpenExercise={(exStep) => onSelectStep(course, exStep)}
              onSyncKnowledgeBase={onSyncKnowledgeBase}
            />
          ) : (
            <SplitWorkspaceLayout
              splitContainerRef={splitContainerRef}
              leftWidthPercent={leftWidthPercent}
              isDraggingCol={isDraggingCol}
              onStartDraggingCol={onStartDraggingCol}
              leftPane={
                <ExercisePromptPane
                  step={activeStep}
                  activeChecks={activeChecks}
                  passStates={passStates}
                  currentScore={currentScore}
                  isCompleted={isCompleted}
                  isRunning={isRunning}
                  executionMode={executionMode}
                  submission={submission}
                  onBackToReading={() => {
                    const readingStep = steps.find(
                      (s) => s.unitId === activeStep.unitId && s.kind === 'READING'
                    );
                    if (readingStep) {
                      onSelectStep(course, readingStep);
                    }
                  }}
                  onRunTestsAndSubmit={onRunTestsAndSubmit}
                  onResetStarter={onResetStarter}
                  onToggleCompleted={() => onToggleCompleted(activeStep.stepKey)}
                  onInsertHintCode={(snippet, lang) => {
                    const normalizedLang = (lang || '').toLowerCase();
                    const commentPrefix =
                      normalizedLang === 'sql'
                        ? '-- '
                        : normalizedLang === 'yaml' || normalizedLang === 'bash'
                          ? '# '
                          : '// ';
                    const currentCode = files[activeFile] ?? '';
                    const separator = currentCode.endsWith('\n')
                      ? '\n'
                      : currentCode.length > 0
                        ? '\n\n'
                        : '';
                    const nextCode = `${currentCode}${separator}${commentPrefix}--- Gợi ý tham khảo ---\n${snippet}\n`;
                    onChangeCode(nextCode);
                  }}
                />
              }
              rightPane={
                <WebIdeWorkspace
                  sandboxId={sandboxId}
                  lessonSlug={lesson.slug}
                  files={files}
                  activeFile={activeFile}
                  saveIndicator={saveIndicator}
                  judge0LanguageId={judge0LanguageId}
                  executionMode={executionMode}
                  isRunning={isRunning}
                  terminalHeightPx={terminalHeightPx}
                  isDraggingRow={isDraggingRow}
                  isTerminalExpanded={isTerminalExpanded}
                  onToggleTerminalExpand={onToggleTerminalExpand}
                  terminalTab={terminalTab}
                  terminalLogs={terminalLogs}
                  workingDirectory={workingDirectory}
                  customStdin={customStdin}
                  expectedOutput={expectedOutput}
                  linuxQuickCommands={linuxQuickCommands}
                  commandHistory={commandHistory}
                  executionHistory={executionHistory}
                  runtimeStatus={runtimeStatus}
                  lastJudge0Report={lastJudge0Report}
                  lastBatchReport={lastBatchReport}
                  backendLive={backendLive}
                  onSelectFile={onSelectFile}
                  onCreateFile={onCreateFile}
                  onDeleteFile={onDeleteFile}
                  onChangeCode={onChangeCode}
                  onSaveFile={onSaveFile}
                  onChangeLanguage={onChangeLanguage}
                  onRunJudge0={onRunTestsAndSubmit}
                  onRunBatchTests={onRunBatchTests}
                  onStartDraggingRow={onStartDraggingRow}
                  onChangeTerminalTab={onChangeTerminalTab}
                  onChangeCustomStdin={onChangeCustomStdin}
                  onExecuteCommand={onExecuteCommand}
                  onPtyPayload={onPtyPayload}
                  onFallbackPtyCommand={onFallbackPtyCommand}
                />
              }
            />
          )}
        </div>

        {sidebarOpen && (
          <CourseCurriculumSidebar
            course={course}
            steps={steps}
            activeStepKey={activeStep.stepKey}
            completedStepKeys={completedStepKeys}
            widthPx={sidebarWidthPx}
            isResizing={isResizingSidebar}
            onStartResizing={() => setIsResizingSidebar(true)}
            onResetWidth={handleResetSidebarWidth}
            onSelectStep={(step) => onSelectStep(course, step)}
            onCloseSidebar={onCloseSidebar}
          />
        )}
      </div>

      <CoursePlayerFooter
        course={course}
        steps={steps}
        activeStepIndex={activeStepIndex}
        activeStep={activeStep}
        sidebarOpen={sidebarOpen}
        onBackToCatalog={onBackToCatalog}
        onSelectStep={onSelectStep}
        onToggleSidebar={onToggleSidebar}
      />
    </div>
  );
}
