import { useEffect, useRef, useState } from 'react';
import type { ExerciseHintItem } from '../../data/exerciseHintsDemo';
import { highlightCodeToHtml } from '../../utils/syntaxHighlighter';
import './exerciseHints.css';

interface ExerciseHintsPanelProps {
  stepKey: string;
  hints: ExerciseHintItem[];
  failedChecks: string[];
  onInsertSnippet?: (snippet: string, language?: string | null) => void;
}

function getHintFilename(lang?: string | null): string {
  switch ((lang || '').toLowerCase()) {
    case 'java':
      return 'hint.java';
    case 'typescript':
      return 'hint.ts';
    case 'sql':
      return 'hint.sql';
    case 'yaml':
      return 'hint.yml';
    case 'bash':
      return 'terminal.sh';
    default:
      return 'snippet.txt';
  }
}

function iconProps(size = 15) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'hint-icon',
    'aria-hidden': true as const,
  };
}

function LightbulbIcon() {
  return (
    <svg {...iconProps(16)}>
      <path d="M9 18h6" />
      <path d="M10 22h4" />
      <path d="M12 2a7 7 0 0 0-4 12.7c.7.5 1 1.2 1 2h6c0-.8.3-1.5 1-2A7 7 0 0 0 12 2z" />
    </svg>
  );
}

function CodeIcon() {
  return (
    <svg {...iconProps(14)}>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg {...iconProps(13)}>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg {...iconProps(13)}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function InsertIcon() {
  return (
    <svg {...iconProps(13)}>
      <path d="M12 5v14" />
      <path d="m19 12-7 7-7-7" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg {...iconProps(13)}>
      <path d="M17.94 17.94A10.9 10.9 0 0 1 12 20c-7 0-10-8-10-8a18.5 18.5 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A10.8 10.8 0 0 1 12 4c7 0 10 8 10 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function AlertIcon() {
  return (
    <svg {...iconProps(14)}>
      <circle cx="12" cy="12" r="9" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

export function ExerciseHintsPanel({
  stepKey,
  hints,
  failedChecks,
  onInsertSnippet,
}: ExerciseHintsPanelProps) {
  const [revealedCount, setRevealedCount] = useState<number>(0);
  const [copiedHintId, setCopiedHintId] = useState<string | null>(null);
  const [insertedHintId, setInsertedHintId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    setRevealedCount(0);
    setCopiedHintId(null);
    setInsertedHintId(null);
  }, [stepKey]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  function scheduleClear(setter: (val: string | null) => void, id: string) {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    setter(id);
    timerRef.current = window.setTimeout(() => {
      setter(null);
    }, 1800);
  }

  function handleCopy(hintId: string, code: string) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard
        .writeText(code)
        .then(() => scheduleClear(setCopiedHintId, hintId))
        .catch(() => scheduleClear(setCopiedHintId, hintId));
    } else {
      scheduleClear(setCopiedHintId, hintId);
    }
  }

  function handleInsert(hintId: string, code: string, language?: string | null) {
    if (!onInsertSnippet) return;
    onInsertSnippet(code, language);
    scheduleClear(setInsertedHintId, hintId);
  }

  if (hints.length === 0) return null;

  const hasMore = revealedCount < hints.length;
  const visibleHints = hints.slice(0, revealedCount);

  return (
    <section className="exercise-hints-panel" aria-label="Gợi ý từng bước cho bài tập">
      <div className="hints-header">
        <div className="hints-title-group">
          <span className="hints-icon-badge" aria-hidden="true">
            <LightbulbIcon />
          </span>
          <div>
            <h2 className="hints-title">Gợi ý từng bước</h2>
            <p className="hints-progress">
              Đã mở {revealedCount}/{hints.length} gợi ý
            </p>
          </div>
        </div>

        <div className="hints-header-actions">
          {revealedCount > 0 && (
            <button
              type="button"
              className="hints-btn-subtle"
              onClick={() => setRevealedCount(0)}
            >
              <EyeOffIcon />
              <span>Ẩn gợi ý</span>
            </button>
          )}
          {hasMore && (
            <button
              type="button"
              className="hints-btn-reveal"
              onClick={() => setRevealedCount((prev) => Math.min(hints.length, prev + 1))}
            >
              <LightbulbIcon />
              <span>Mở gợi ý cấp {revealedCount + 1}</span>
            </button>
          )}
        </div>
      </div>

      {failedChecks.length > 0 && (
        <div className="hints-fail-nudge" role="status">
          <AlertIcon />
          <span>
            Tiêu chí chưa đạt đầu tiên: <strong>{failedChecks[0]}</strong>
          </span>
        </div>
      )}

      {revealedCount === 0 ? (
        <p className="hints-empty-copy">
          Hãy thử tự giải trước. Khi bị kẹt, mở lần lượt gợi ý từ hướng tiếp cận đến khung mã tham khảo.
        </p>
      ) : (
        <ol className="hints-list">
          {visibleHints.map((hint) => {
            const codeLines = hint.codeSnippet ? hint.codeSnippet.split('\n') : [];
            const isCopied = copiedHintId === hint.id;
            const isInserted = insertedHintId === hint.id;

            return (
              <li key={hint.id} className={`hint-item level-${hint.level}`}>
                <div className="hint-item-head">
                  <span className={`hint-level-label level-${hint.level}`}>
                    {hint.levelLabel}
                  </span>
                  <h3 className="hint-item-title">{hint.title}</h3>
                </div>

                <p className="hint-item-body">{hint.body}</p>

                {hint.codeSnippet && (
                  <div className="hint-code-block">
                    <div className="hint-code-head">
                      <span className="hint-code-file">
                        <CodeIcon />
                        <span>{getHintFilename(hint.codeLanguage)}</span>
                      </span>
                      <div className="hint-code-actions">
                        <button
                          type="button"
                          className={`hint-code-btn ${isCopied ? 'is-done' : ''}`}
                          onClick={() => handleCopy(hint.id, hint.codeSnippet || '')}
                        >
                          {isCopied ? <CheckIcon /> : <CopyIcon />}
                          <span>{isCopied ? 'Đã chép' : 'Sao chép'}</span>
                        </button>
                        {onInsertSnippet && hint.codeLanguage !== 'bash' && (
                          <button
                            type="button"
                            className={`hint-code-btn is-insert ${isInserted ? 'is-done' : ''}`}
                            onClick={() =>
                              handleInsert(hint.id, hint.codeSnippet || '', hint.codeLanguage)
                            }
                          >
                            {isInserted ? <CheckIcon /> : <InsertIcon />}
                            <span>{isInserted ? 'Đã chèn' : 'Chèn vào IDE'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="hint-code-body">
                      <div className="hint-code-gutter" aria-hidden="true">
                        {codeLines.map((_, i) => (
                          <span key={i}>{i + 1}</span>
                        ))}
                      </div>
                      <pre className="hint-code-pre">
                        <code
                          dangerouslySetInnerHTML={{
                            __html: highlightCodeToHtml(hint.codeSnippet),
                          }}
                        />
                      </pre>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
