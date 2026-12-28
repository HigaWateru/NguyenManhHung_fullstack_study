import type { Judge0RunReport } from '../../data/demoData';
import type {
  BatchTestCaseInputDto,
  Judge0BatchRunResponseDto,
  SandboxExecutionHistoryDto,
  SandboxRuntimeStatusDto,
  TerminalCommandResponse,
} from '../../types/api';
import { IdeCodeEditor } from './IdeCodeEditor';
import { IdeFileExplorer } from './IdeFileExplorer';
import { IdeTerminalPanel } from './IdeTerminalPanel';
import { IdeToolbar } from './IdeToolbar';
import type { TerminalLogLine, TerminalTabKind } from './types';

interface WebIdeWorkspaceProps {
  sandboxId?: string | null;
  lessonSlug: string;
  files: Record<string, string>;
  activeFile: string;
  saveIndicator: string;
  judge0LanguageId: number;
  executionMode?: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX';
  isRunning?: boolean;
  terminalHeightPx: number;
  isDraggingRow: boolean;
  isTerminalExpanded?: boolean;
  onToggleTerminalExpand?: () => void;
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
  onSelectFile: (filePath: string) => void;
  onCreateFile: (fileName: string) => void;
  onDeleteFile?: (filePath: string) => void;
  onChangeCode: (nextCode: string) => void;
  onSaveFile: () => void;
  onChangeLanguage: (languageId: number) => void;
  onRunJudge0: () => void;
  onRunBatchTests?: (testCases: BatchTestCaseInputDto[]) => void;
  onStartDraggingRow: () => void;
  onChangeTerminalTab: (tab: TerminalTabKind) => void;
  onChangeCustomStdin: (nextStdin: string) => void;
  onExecuteCommand: (command: string) => void;
  onPtyPayload?: (res: TerminalCommandResponse) => void;
  onFallbackPtyCommand?: (command: string) => Promise<TerminalCommandResponse>;
}

export function WebIdeWorkspace({
  sandboxId = null,
  lessonSlug,
  files,
  activeFile,
  saveIndicator,
  judge0LanguageId,
  executionMode = 'JUDGE0_EXECUTION',
  isRunning = false,
  terminalHeightPx,
  isDraggingRow,
  isTerminalExpanded = false,
  onToggleTerminalExpand,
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
  onSelectFile,
  onCreateFile,
  onDeleteFile,
  onChangeCode,
  onSaveFile,
  onChangeLanguage,
  onRunJudge0,
  onRunBatchTests,
  onStartDraggingRow,
  onChangeTerminalTab,
  onChangeCustomStdin,
  onExecuteCommand,
  onPtyPayload,
  onFallbackPtyCommand,
}: WebIdeWorkspaceProps) {
  const fileNames = Object.keys(files);
  const activeCode = files[activeFile] ?? '';

  return (
    <section className="right-ide-pane">
      <IdeToolbar
        fileNames={fileNames}
        activeFile={activeFile}
        onSelectFile={onSelectFile}
        judge0LanguageId={judge0LanguageId}
        onChangeLanguage={onChangeLanguage}
        executionMode={executionMode}
        isRunning={isRunning}
        saveIndicator={saveIndicator}
        onSaveFile={onSaveFile}
        onRunJudge0={onRunJudge0}
      />

      <div className="ide-workbench">
        <IdeFileExplorer
          fileNames={fileNames}
          activeFile={activeFile}
          onSelectFile={onSelectFile}
          onCreateFile={onCreateFile}
          onDeleteFile={onDeleteFile}
        />

        <IdeCodeEditor
          lessonSlug={lessonSlug}
          activeFile={activeFile}
          code={activeCode}
          judge0LanguageId={judge0LanguageId}
          workspaceFiles={files}
          onChangeCode={onChangeCode}
          onSaveFile={onSaveFile}
          onRunCode={onRunJudge0}
        />
      </div>

      <IdeTerminalPanel
        sandboxId={sandboxId}
        executionMode={executionMode}
        files={files}
        activeFile={activeFile}
        languageId={judge0LanguageId}
        terminalHeightPx={terminalHeightPx}
        isDraggingRow={isDraggingRow}
        onStartDraggingRow={onStartDraggingRow}
        isExpanded={isTerminalExpanded}
        onToggleExpand={onToggleTerminalExpand}
        isRunning={isRunning}
        terminalTab={terminalTab}
        onChangeTerminalTab={onChangeTerminalTab}
        terminalLogs={terminalLogs}
        workingDirectory={workingDirectory}
        customStdin={customStdin}
        expectedOutput={expectedOutput}
        linuxQuickCommands={linuxQuickCommands}
        commandHistory={commandHistory}
        executionHistory={executionHistory}
        runtimeStatus={runtimeStatus}
        onChangeCustomStdin={onChangeCustomStdin}
        lastJudge0Report={lastJudge0Report}
        lastBatchReport={lastBatchReport}
        backendLive={backendLive}
        onExecuteCommand={onExecuteCommand}
        onRunBatchTests={onRunBatchTests}
        onPtyPayload={onPtyPayload}
        onFallbackPtyCommand={onFallbackPtyCommand}
      />
    </section>
  );
}
