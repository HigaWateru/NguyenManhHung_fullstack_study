import React, { useMemo, useRef } from 'react';
import { highlightCodeToHtml } from '../../utils/syntaxHighlighter';

interface IdeCodeEditorProps {
  lessonSlug: string;
  activeFile: string;
  code: string;
  onChangeCode: (nextCode: string) => void;
  onSaveFile: () => void;
}

export function IdeCodeEditor({
  lessonSlug,
  activeFile,
  code,
  onChangeCode,
  onSaveFile,
}: IdeCodeEditorProps) {
  const highlightPreRef = useRef<HTMLPreElement | null>(null);
  const lineNumbersRef = useRef<HTMLDivElement | null>(null);

  const lineCount = useMemo(() => Math.max(1, code.split('\n').length), [code]);
  const highlightedHtml = useMemo(() => highlightCodeToHtml(code), [code]);

  function handleEditorKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updatedVal = code.substring(0, start) + '    ' + code.substring(end);
      onChangeCode(updatedVal);
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      onSaveFile();
    }
  }

  function handleEditorScroll(e: React.UIEvent<HTMLTextAreaElement>) {
    const { scrollTop, scrollLeft } = e.currentTarget;
    if (highlightPreRef.current) {
      highlightPreRef.current.scrollTop = scrollTop;
      highlightPreRef.current.scrollLeft = scrollLeft;
    }
    if (lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = scrollTop;
    }
  }

  return (
    <div className="ide-editor-container">
      <div className="editor-breadcrumb">
        workspace / {lessonSlug} / <strong>{activeFile}</strong>
      </div>
      <div className="editor-scroll-area">
        <div className="line-numbers" ref={lineNumbersRef} aria-hidden="true">
          {Array.from({ length: lineCount }, (_, idx) => (
            <div key={idx + 1}>{idx + 1}</div>
          ))}
        </div>
        <div className="code-editor-stage">
          <pre
            ref={highlightPreRef}
            className="code-highlight-layer"
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
          <textarea
            className="code-textarea"
            value={code}
            onKeyDown={handleEditorKeyDown}
            onScroll={handleEditorScroll}
            onChange={(e) => onChangeCode(e.target.value)}
            spellCheck={false}
            aria-label="Trình soạn thảo mã nguồn Web IDE"
          />
        </div>
      </div>
    </div>
  );
}
