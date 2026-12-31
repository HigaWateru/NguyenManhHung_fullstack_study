import { useMemo, useState } from 'react';
import { highlightCodeLines } from '../../utils/syntaxHighlighter';
import './ideCodeViewer.css';

interface IdeCodeViewerProps {
  code: string;
  language?: string;
  fileName?: string;
  breadcrumb?: string;
  maxHeightPx?: number;
  compact?: boolean;
}

const LANG_DISPLAY: Record<string, string> = {
  java: 'Java 21',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  tsx: 'React TSX',
  js: 'JavaScript',
  javascript: 'JavaScript',
  sql: 'PostgreSQL SQL',
  yml: 'YAML Config',
  yaml: 'YAML Config',
  dockerfile: 'Dockerfile',
  bash: 'Shell',
  sh: 'Shell',
  powershell: 'PowerShell',
  json: 'JSON',
  groovy: 'Gradle Groovy',
  kotlin: 'Gradle Kotlin',
  xml: 'XML',
  nginx: 'Nginx Conf',
  text: 'Plain Text',
};

const DEFAULT_FILENAMES: Record<string, string> = {
  java: 'Snippet.java',
  ts: 'snippet.ts',
  typescript: 'snippet.ts',
  tsx: 'Component.tsx',
  js: 'snippet.js',
  javascript: 'snippet.js',
  sql: 'query.sql',
  yml: 'application.yml',
  yaml: 'application.yml',
  dockerfile: 'Dockerfile',
  bash: 'script.sh',
  sh: 'script.sh',
  powershell: 'script.ps1',
  json: 'snapshot.json',
  groovy: 'build.gradle',
  kotlin: 'build.gradle.kts',
  xml: 'pom.xml',
  nginx: 'nginx.conf',
};

export function IdeCodeViewer({
  code,
  language = '',
  fileName,
  breadcrumb,
  maxHeightPx,
  compact = false,
}: IdeCodeViewerProps) {
  const [copied, setCopied] = useState<boolean>(false);
  const normLang = language.trim().toLowerCase();
  const displayLang = LANG_DISPLAY[normLang] || (normLang ? normLang.toUpperCase() : 'Code');
  const resolvedFile = fileName || DEFAULT_FILENAMES[normLang] || 'snippet.txt';

  const lines = useMemo(() => highlightCodeLines(code), [code]);

  function handleCopy() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      });
    }
  }

  return (
    <div className={`ide-viewer-shell ${compact ? 'is-compact' : ''}`}>
      <div className="ide-viewer-topbar">
        <div className="ide-viewer-path">
          <span className="ide-viewer-dot" aria-hidden="true" />
          {breadcrumb && <span className="ide-viewer-breadcrumb">{breadcrumb} /</span>}
          <span className="ide-viewer-filename">{resolvedFile}</span>
        </div>

        <div className="ide-viewer-actions">
          <button type="button" className="ide-viewer-copy-btn" onClick={handleCopy}>
            {copied ? 'Đã sao chép' : 'Sao chép'}
          </button>
        </div>
      </div>

      <div
        className="ide-viewer-scroll"
        style={maxHeightPx ? { maxHeight: `${maxHeightPx}px` } : undefined}
      >
        <table className="ide-viewer-table" role="presentation">
          <tbody>
            {lines.map((lineHtml, idx) => (
              <tr key={idx}>
                <td className="ide-viewer-line-num">{idx + 1}</td>
                <td
                  className="ide-viewer-line-code"
                  dangerouslySetInnerHTML={{ __html: lineHtml }}
                />
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ide-viewer-statusbar">
        <span>{lines.length} dòng</span>
        <span>{displayLang}</span>
        <span>UTF-8</span>
        <span>Chỉ đọc</span>
      </div>
    </div>
  );
}
