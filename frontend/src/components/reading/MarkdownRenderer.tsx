import React, { useState } from 'react';
import type { MarkdownBlock } from '../../utils/markdownParser';
import { highlightCodeToHtml } from '../../utils/syntaxHighlighter';

interface MarkdownRendererProps {
  blocks: MarkdownBlock[];
  hideDuplicateTopH1?: boolean;
}

const LANGUAGE_LABELS: Record<string, string> = {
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
};

const DIFFICULTY_CLASSES: Array<{ match: string; cls: string }> = [
  { match: 'beginner', cls: 'lvl-beginner' },
  { match: 'intermediate', cls: 'lvl-intermediate' },
  { match: 'advanced', cls: 'lvl-advanced' },
  { match: 'expert', cls: 'lvl-expert' },
];

function getHeadingDifficultyClass(text: string): string {
  const lower = text.toLowerCase();
  const found = DIFFICULTY_CLASSES.find((d) => lower.includes(d.match));
  return found ? found.cls : '';
}

function renderInlineMarkdown(text: string, keyPrefix = 'inl'): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const tokenPattern =
    /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]+)\))/g;

  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let tokenCounter = 0;

  while ((match = tokenPattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      nodes.push(text.slice(lastIdx, match.index));
    }

    const full = match[0];
    const key = `${keyPrefix}-${tokenCounter++}`;

    if (full.startsWith('`') && full.endsWith('`')) {
      nodes.push(
        <code key={key} className="md-inline-code">
          {full.slice(1, -1)}
        </code>
      );
    } else if (full.startsWith('**') && full.endsWith('**')) {
      nodes.push(
        <strong key={key} className="md-strong">
          {renderInlineMarkdown(full.slice(2, -2), `${key}-b`)}
        </strong>
      );
    } else if (full.startsWith('*') && full.endsWith('*')) {
      nodes.push(<em key={key}>{full.slice(1, -1)}</em>);
    } else if (match[2] !== undefined && match[3] !== undefined) {
      nodes.push(
        <a
          key={key}
          href={match[3]}
          target="_blank"
          rel="noopener noreferrer"
          className="md-link"
        >
          {match[2]}
        </a>
      );
    } else {
      nodes.push(full);
    }

    lastIdx = tokenPattern.lastIndex;
  }

  if (lastIdx < text.length) {
    nodes.push(text.slice(lastIdx));
  }

  return nodes;
}

function CodeDemoBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState<boolean>(false);
  const label = LANGUAGE_LABELS[language] || (language ? language.toUpperCase() : 'Code Demo');
  const lineCount = code ? code.split('\n').length : 0;

  function handleCopy() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(code).then(() => {
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      });
    }
  }

  return (
    <div className="md-code-card">
      <div className="md-code-header">
        <div className="md-code-lang">
          <span>{label}</span>
          <span className="md-code-lines">{lineCount} dòng</span>
        </div>
        <button type="button" className="md-code-copy-btn" onClick={handleCopy}>
          {copied ? 'Đã sao chép' : 'Sao chép'}
        </button>
      </div>
      <pre className="md-code-pre">
        <code dangerouslySetInnerHTML={{ __html: highlightCodeToHtml(code) }} />
      </pre>
    </div>
  );
}

function DiagramBlock({ code }: { code: string }) {
  return (
    <div className="md-diagram-card">
      <div className="md-diagram-header">Sơ đồ kiến trúc</div>
      <pre className="md-diagram-pre">{code}</pre>
    </div>
  );
}

export function MarkdownRenderer({
  blocks,
  hideDuplicateTopH1 = true,
}: MarkdownRendererProps) {
  return (
    <>
      {blocks.map((block, index) => {
        if (block.type === 'heading') {
          if (hideDuplicateTopH1 && index === 0 && block.level === 1) {
            return null;
          }
          if (block.level === 1) {
            return (
              <h1 key={index} id={block.id} className="md-h1">
                {renderInlineMarkdown(block.text, `h1-${index}`)}
              </h1>
            );
          }
          if (block.level === 2) {
            return (
              <h2 key={index} id={block.id} className="md-h2">
                {renderInlineMarkdown(block.text, `h2-${index}`)}
              </h2>
            );
          }
          if (block.level === 3) {
            const diffClass = getHeadingDifficultyClass(block.text);
            return (
              <h3 key={index} id={block.id} className={`md-h3 ${diffClass}`.trim()}>
                {renderInlineMarkdown(block.text, `h3-${index}`)}
              </h3>
            );
          }
          return (
            <h4 key={index} id={block.id} className="md-h4">
              {renderInlineMarkdown(block.text, `h4-${index}`)}
            </h4>
          );
        }

        if (block.type === 'hr') {
          return <hr key={index} className="md-divider" />;
        }

        if (block.type === 'blockquote') {
          return (
            <blockquote key={index} className={`md-callout md-callout-${block.variant}`}>
              {block.lines.map((line, lineIdx) => (
                <p key={lineIdx}>{renderInlineMarkdown(line, `q-${index}-${lineIdx}`)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.type === 'code') {
          return block.isDiagram ? (
            <DiagramBlock key={index} code={block.code} />
          ) : (
            <CodeDemoBlock key={index} language={block.language} code={block.code} />
          );
        }

        if (block.type === 'table') {
          return (
            <div key={index} className="md-table-wrap">
              <table className="md-table">
                <thead>
                  <tr>
                    {block.headers.map((header, hIdx) => (
                      <th key={hIdx}>{renderInlineMarkdown(header, `th-${index}-${hIdx}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      {block.headers.map((_, cIdx) => (
                        <td key={cIdx}>
                          {renderInlineMarkdown(row[cIdx] ?? '', `td-${index}-${rIdx}-${cIdx}`)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={index}
              className={`md-list ${block.ordered ? 'md-list-ordered' : ''}`.trim()}
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx} className="md-list-item">
                  <span>{renderInlineMarkdown(item.text, `li-${index}-${itemIdx}`)}</span>
                  {item.children.length > 0 && (
                    <ul className="md-sublist">
                      {item.children.map((child, childIdx) => (
                        <li key={childIdx}>
                          {renderInlineMarkdown(child, `sub-${index}-${itemIdx}-${childIdx}`)}
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ListTag>
          );
        }

        return (
          <p key={index} className="md-paragraph">
            {renderInlineMarkdown(block.text, `p-${index}`)}
          </p>
        );
      })}
    </>
  );
}
