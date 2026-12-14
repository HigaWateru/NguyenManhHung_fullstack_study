import { JUDGE0_LANGUAGES } from '../../data/demoData';

interface IdeToolbarProps {
  fileNames: string[];
  activeFile: string;
  onSelectFile: (filePath: string) => void;
  judge0LanguageId: number;
  onChangeLanguage: (languageId: number) => void;
  executionMode?: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX';
  isRunning?: boolean;
  saveIndicator: string;
  onSaveFile: () => void;
  onRunJudge0: () => void;
}

export function IdeToolbar({
  fileNames,
  activeFile,
  onSelectFile,
  judge0LanguageId,
  onChangeLanguage,
  executionMode = 'JUDGE0_EXECUTION',
  isRunning = false,
  saveIndicator,
  onSaveFile,
  onRunJudge0,
}: IdeToolbarProps) {
  const isDevops = executionMode === 'DEVOPS_PTY_SANDBOX';

  return (
    <div className="ide-toolbar">
      <div className="ide-tabs">
        {fileNames.map((filePath) => (
          <button
            key={filePath}
            type="button"
            className={`ide-file-tab ${activeFile === filePath ? 'active' : ''}`}
            onClick={() => onSelectFile(filePath)}
          >
            {filePath.split('/').pop()}
          </button>
        ))}
      </div>

      <div className="ide-actions">
        {isDevops ? (
          <span className="judge0-lang-badge">Linux Sandbox</span>
        ) : (
          <select
            className="judge0-lang-select"
            value={judge0LanguageId}
            onChange={(e) => onChangeLanguage(Number(e.target.value))}
            aria-label="Chọn ngôn ngữ biên dịch Judge0"
          >
            {JUDGE0_LANGUAGES.map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.label}
              </option>
            ))}
          </select>
        )}
        <span className="save-indicator">{saveIndicator}</span>
        <button
          type="button"
          className="btn-secondary-surface btn-sm-inline"
          onClick={onSaveFile}
        >
          Lưu
        </button>
        <button
          type="button"
          className="btn-primary-cobalt btn-sm-inline"
          disabled={isRunning}
          onClick={onRunJudge0}
        >
          {isRunning ? 'Đang chạy...' : isDevops ? 'Chạy Verify' : 'Chạy Judge0'}
        </button>
      </div>
    </div>
  );
}
