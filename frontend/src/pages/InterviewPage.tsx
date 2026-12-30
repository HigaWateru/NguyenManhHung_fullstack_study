import React from 'react';
import type { TerminalLogLine, TerminalTabKind } from '../components/ide/types';
import { WebIdeWorkspace } from '../components/ide/WebIdeWorkspace';
import { InterviewPanel } from '../components/InterviewPanel';
import { SplitWorkspaceLayout } from '../components/layout/SplitWorkspaceLayout';
import type {
  Judge0RunReport,
  QuestionBankPack,
  StructuredScorecard,
  TargetLevelKind,
} from '../data/demoData';
import type {
  BatchTestCaseInputDto,
  FlashcardDto,
  Judge0BatchRunResponseDto,
  SandboxExecutionHistoryDto,
  SandboxRuntimeStatusDto,
  TerminalCommandResponse,
  TrackDto,
} from '../types/api';

interface InterviewPageProps {
  sandboxId?: string | null;
  tracks: TrackDto[];
  activePack: QuestionBankPack | null;
  lessonSlug: string;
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
  executionMode?: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX';
  isRunning?: boolean;
  terminalTab: TerminalTabKind;
  terminalLogs: TerminalLogLine[];
  workingDirectory: string;
  customStdin: string;
  expectedOutput?: string;
  linuxQuickCommands?: string[];
  commandHistory?: string[];
  executionHistory?: SandboxExecutionHistoryDto[];
  runtimeStatus?: SandboxRuntimeStatusDto | null;
  lastJudge0Report: Judge0RunReport | null;
  lastBatchReport?: Judge0BatchRunResponseDto | null;
  backendLive: boolean;
  onStartDraggingCol: () => void;
  onStartDraggingRow: () => void;
  onToggleTerminalExpand?: () => void;
  onClearActivePack: () => void;
  onRunJudge0: () => Promise<Judge0RunReport>;
  onOpenKbLesson: (lessonSlug: string) => void;
  onOpenCourses?: () => void;
  onOpenChallengeBank?: (bankId: string) => void;
  onAddFlashcards: (cards: FlashcardDto[]) => void;
  onApplyToCompany: (
    pack: QuestionBankPack,
    scorecard: StructuredScorecard,
    tabSwitches: number
  ) => void;
  onRecordHistory: (entry: {
    title: string;
    mode: string;
    level: TargetLevelKind;
    score: number;
    recommendation: string;
  }) => void;
  onInterviewCompleted?: () => void;
  onSelectFile: (filePath: string) => void;
  onCreateFile: (fileName: string) => void;
  onDeleteFile?: (filePath: string) => void;
  onChangeCode: (nextCode: string) => void;
  onSaveFile: () => void;
  onChangeLanguage: (languageId: number) => void;
  onRunBatchTests?: (testCases: BatchTestCaseInputDto[]) => void;
  onChangeTerminalTab: (tab: TerminalTabKind) => void;
  onChangeCustomStdin: (nextStdin: string) => void;
  onExecuteCommand: (command: string) => void;
  onPtyPayload?: (res: TerminalCommandResponse) => void;
  onFallbackPtyCommand?: (command: string) => Promise<TerminalCommandResponse>;
}

export function InterviewPage({
  sandboxId = null,
  tracks,
  activePack,
  lessonSlug,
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
  executionMode = 'JUDGE0_EXECUTION',
  isRunning = false,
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
  onStartDraggingCol,
  onStartDraggingRow,
  onToggleTerminalExpand,
  onClearActivePack,
  onRunJudge0,
  onOpenKbLesson,
  onOpenCourses,
  onOpenChallengeBank,
  onAddFlashcards,
  onApplyToCompany,
  onRecordHistory,
  onInterviewCompleted,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onChangeCode,
  onSaveFile,
  onChangeLanguage,
  onRunBatchTests,
  onChangeTerminalTab,
  onChangeCustomStdin,
  onExecuteCommand,
  onPtyPayload,
  onFallbackPtyCommand,
}: InterviewPageProps) {
  return (
    <SplitWorkspaceLayout
      splitContainerRef={splitContainerRef}
      leftWidthPercent={leftWidthPercent}
      isDraggingCol={isDraggingCol}
      onStartDraggingCol={onStartDraggingCol}
      leftPane={
        <InterviewPanel
          tracks={tracks}
          activePack={activePack}
          sandboxId={sandboxId}
          files={files}
          activeFile={activeFile}
          judge0LanguageId={judge0LanguageId}
          onClearActivePack={onClearActivePack}
          onRunJudge0={onRunJudge0}
          lastJudge0Report={lastJudge0Report}
          onOpenKbLesson={onOpenKbLesson}
          onOpenCourses={onOpenCourses}
          onOpenChallengeBank={onOpenChallengeBank}
          onChangeLanguage={onChangeLanguage}
          onAddFlashcards={onAddFlashcards}
          onApplyToCompany={onApplyToCompany}
          onRecordHistory={onRecordHistory}
          onInterviewCompleted={onInterviewCompleted}
        />
      }
      rightPane={
        <WebIdeWorkspace
          sandboxId={sandboxId}
          lessonSlug={lessonSlug}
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
          onRunJudge0={() => {
            void onRunJudge0();
          }}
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
  );
}
