import type { Judge0RunReport } from '../../data/demoData';
import { IdeCodeEditor } from './IdeCodeEditor';
import { IdeFileExplorer } from './IdeFileExplorer';
import { IdeTerminalPanel } from './IdeTerminalPanel';
import { IdeToolbar } from './IdeToolbar';
import type { TerminalLogLine, TerminalTabKind } from './types';

interface WebIdeWorkspaceProps {
  lessonSlug: string;
  files: Record<string, string>;
  activeFile: string;
  saveIndicator: string;
  judge0LanguageId: number;
  terminalHeightPx: number;
  isDraggingRow: boolean;
  terminalTab: TerminalTabKind;
  terminalLogs: TerminalLogLine[];
  workingDirectory: string;
  customStdin: string;
  lastJudge0Report: Judge0RunReport | null;
  backendLive: boolean;
  onSelectFile: (filePath: string) => void;
  onCreateFile: (fileName: string) => void;
  onChangeCode: (nextCode: string) => void;
  onSaveFile: () => void;
  onChangeLanguage: (languageId: number) => void;
  onRunJudge0: () => void;
  onStartDraggingRow: () => void;
  onChangeTerminalTab: (tab: TerminalTabKind) => void;
  onChangeCustomStdin: (nextStdin: string) => void;
  onExecuteCommand: (command: string) => void;
}

export function WebIdeWorkspace({
  lessonSlug,
  files,
  activeFile,
  saveIndicator,
  judge0LanguageId,
  terminalHeightPx,
  isDraggingRow,
  terminalTab,
  terminalLogs,
  workingDirectory,
  customStdin,
  lastJudge0Report,
  backendLive,
  onSelectFile,
  onCreateFile,
  onChangeCode,
  onSaveFile,
  onChangeLanguage,
  onRunJudge0,
  onStartDraggingRow,
  onChangeTerminalTab,
  onChangeCustomStdin,
  onExecuteCommand,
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
        />

        <IdeCodeEditor
          lessonSlug={lessonSlug}
          activeFile={activeFile}
          code={activeCode}
          onChangeCode={onChangeCode}
          onSaveFile={onSaveFile}
        />
      </div>

      <IdeTerminalPanel
        terminalHeightPx={terminalHeightPx}
        isDraggingRow={isDraggingRow}
        onStartDraggingRow={onStartDraggingRow}
        terminalTab={terminalTab}
        onChangeTerminalTab={onChangeTerminalTab}
        terminalLogs={terminalLogs}
        workingDirectory={workingDirectory}
        customStdin={customStdin}
        onChangeCustomStdin={onChangeCustomStdin}
        lastJudge0Report={lastJudge0Report}
        backendLive={backendLive}
        onExecuteCommand={onExecuteCommand}
      />
    </section>
  );
}
