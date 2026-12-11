import { JUDGE0_LANGUAGES } from '../../data/demoData';

interface IdeToolbarProps {
  fileNames: string[];
  activeFile: string;
  onSelectFile: (filePath: string) => void;
  judge0LanguageId: number;
  onChangeLanguage: (languageId: number) => void;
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
  saveIndicator,
  onSaveFile,
  onRunJudge0,
}: IdeToolbarProps) {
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
          onClick={onRunJudge0}
        >
          Chạy Judge0
        </button>
      </div>
    </div>
  );
}
