import React from 'react';
import { CourseCurriculumSidebar } from '../components/CourseCurriculumSidebar';
import { CoursePlayerFooter } from '../components/CoursePlayerFooter';
import { ExercisePromptPane } from '../components/ide/ExercisePromptPane';
import type { TerminalLogLine, TerminalTabKind } from '../components/ide/types';
import { WebIdeWorkspace } from '../components/ide/WebIdeWorkspace';
import { SplitWorkspaceLayout } from '../components/layout/SplitWorkspaceLayout';
import { LessonReadingView, type ReadingLevelFilter } from '../components/LessonReadingView';
import type { CourseStepNode, Judge0RunReport, StudyCourse } from '../data/demoData';
import type { LessonDetailDto, StudyNoteDto, SubmissionResultDto } from '../types/api';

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
  splitContainerRef: React.RefObject<HTMLElement>;
  leftWidthPercent: number;
  isDraggingCol: boolean;
  terminalHeightPx: number;
  isDraggingRow: boolean;
  files: Record<string, string>;
  activeFile: string;
  saveIndicator: string;
  judge0LanguageId: number;
  terminalTab: TerminalTabKind;
  terminalLogs: TerminalLogLine[];
  workingDirectory: string;
  customStdin: string;
  lastJudge0Report: Judge0RunReport | null;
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
  onStartCapstoneExam: (course: StudyCourse) => void;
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
  onSelectFile: (filePath: string) => void;
  onCreateFile: (fileName: string) => void;
  onChangeCode: (nextCode: string) => void;
  onSaveFile: () => void;
  onChangeLanguage: (languageId: number) => void;
  onRunTestsAndSubmit: () => void;
  onChangeTerminalTab: (tab: TerminalTabKind) => void;
  onChangeCustomStdin: (nextStdin: string) => void;
  onExecuteCommand: (command: string) => void;
}

export function StudyPage({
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
  files,
  activeFile,
  saveIndicator,
  judge0LanguageId,
  terminalTab,
  terminalLogs,
  workingDirectory,
  customStdin,
  lastJudge0Report,
  backendLive,
  activeChecks,
  passStates,
  currentScore,
  submission,
  onSelectStep,
  onCloseSidebar,
  onToggleSidebar,
  onBackToCatalog,
  onStartCapstoneExam,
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
  onSelectFile,
  onCreateFile,
  onChangeCode,
  onSaveFile,
  onChangeLanguage,
  onRunTestsAndSubmit,
  onChangeTerminalTab,
  onChangeCustomStdin,
  onExecuteCommand,
}: StudyPageProps) {
  const isCompleted = completedStepKeys.includes(activeStep.stepKey);

  return (
    <div className="course-player-shell">
      <div className="course-player-body">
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
                  onToggleCompleted={() => onToggleCompleted(activeStep.stepKey)}
                />
              }
              rightPane={
                <WebIdeWorkspace
                  lessonSlug={lesson.slug}
                  files={files}
                  activeFile={activeFile}
                  saveIndicator={saveIndicator}
                  judge0LanguageId={judge0LanguageId}
                  terminalHeightPx={terminalHeightPx}
                  isDraggingRow={isDraggingRow}
                  terminalTab={terminalTab}
                  terminalLogs={terminalLogs}
                  workingDirectory={workingDirectory}
                  customStdin={customStdin}
                  lastJudge0Report={lastJudge0Report}
                  backendLive={backendLive}
                  onSelectFile={onSelectFile}
                  onCreateFile={onCreateFile}
                  onChangeCode={onChangeCode}
                  onSaveFile={onSaveFile}
                  onChangeLanguage={onChangeLanguage}
                  onRunJudge0={onRunTestsAndSubmit}
                  onStartDraggingRow={onStartDraggingRow}
                  onChangeTerminalTab={onChangeTerminalTab}
                  onChangeCustomStdin={onChangeCustomStdin}
                  onExecuteCommand={onExecuteCommand}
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
            onSelectStep={(step) => onSelectStep(course, step)}
            onCloseSidebar={onCloseSidebar}
            onStartCapstoneExam={onStartCapstoneExam}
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
        onStartCapstoneExam={onStartCapstoneExam}
        onSelectStep={onSelectStep}
        onToggleSidebar={onToggleSidebar}
      />
    </div>
  );
}
