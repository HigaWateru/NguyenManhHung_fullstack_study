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
import type { FlashcardDto, TrackDto } from '../types/api';

interface InterviewPageProps {
  tracks: TrackDto[];
  activePack: QuestionBankPack | null;
  lessonSlug: string;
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
  onStartDraggingCol: () => void;
  onStartDraggingRow: () => void;
  onClearActivePack: () => void;
  onRunJudge0: () => Judge0RunReport;
  onOpenKbLesson: (lessonSlug: string) => void;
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
  onSelectFile: (filePath: string) => void;
  onCreateFile: (fileName: string) => void;
  onChangeCode: (nextCode: string) => void;
  onSaveFile: () => void;
  onChangeLanguage: (languageId: number) => void;
  onChangeTerminalTab: (tab: TerminalTabKind) => void;
  onChangeCustomStdin: (nextStdin: string) => void;
  onExecuteCommand: (command: string) => void;
}

export function InterviewPage({
  tracks,
  activePack,
  lessonSlug,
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
  onStartDraggingCol,
  onStartDraggingRow,
  onClearActivePack,
  onRunJudge0,
  onOpenKbLesson,
  onAddFlashcards,
  onApplyToCompany,
  onRecordHistory,
  onSelectFile,
  onCreateFile,
  onChangeCode,
  onSaveFile,
  onChangeLanguage,
  onChangeTerminalTab,
  onChangeCustomStdin,
  onExecuteCommand,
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
          onClearActivePack={onClearActivePack}
          onRunJudge0={onRunJudge0}
          lastJudge0Report={lastJudge0Report}
          onOpenKbLesson={onOpenKbLesson}
          onAddFlashcards={onAddFlashcards}
          onApplyToCompany={onApplyToCompany}
          onRecordHistory={onRecordHistory}
        />
      }
      rightPane={
        <WebIdeWorkspace
          lessonSlug={lessonSlug}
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
          onRunJudge0={() => {
            onRunJudge0();
          }}
          onStartDraggingRow={onStartDraggingRow}
          onChangeTerminalTab={onChangeTerminalTab}
          onChangeCustomStdin={onChangeCustomStdin}
          onExecuteCommand={onExecuteCommand}
        />
      }
    />
  );
}
