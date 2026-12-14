import Editor, { type OnMount } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getMonacoLanguageLabel,
  initMonacoEnvironment,
  MINERAL_DARK_THEME,
  resolveMonacoLanguage,
} from '../../utils/monacoSetup';

initMonacoEnvironment();

interface IdeCodeEditorProps {
  lessonSlug: string;
  activeFile: string;
  code: string;
  judge0LanguageId?: number;
  workspaceFiles?: Record<string, string>;
  onChangeCode: (nextCode: string) => void;
  onSaveFile: () => void;
  onRunCode?: () => void;
}

export function IdeCodeEditor({
  lessonSlug,
  activeFile,
  code,
  judge0LanguageId,
  workspaceFiles,
  onChangeCode,
  onSaveFile,
  onRunCode,
}: IdeCodeEditorProps) {
  const [cursorMeta, setCursorMeta] = useState<{ line: number; col: number }>({
    line: 1,
    col: 1,
  });

  const onSaveRef = useRef(onSaveFile);
  onSaveRef.current = onSaveFile;

  const onRunRef = useRef(onRunCode);
  onRunRef.current = onRunCode;

  const cursorDisposableRef = useRef<monaco.IDisposable | null>(null);

  const monacoLanguage = useMemo(
    () => resolveMonacoLanguage(activeFile, judge0LanguageId),
    [activeFile, judge0LanguageId]
  );

  const languageLabel = useMemo(
    () => getMonacoLanguageLabel(monacoLanguage, activeFile),
    [monacoLanguage, activeFile]
  );

  const modelPath = useMemo(() => {
    const cleanFile = (activeFile || 'Main.java').replace(/^\/+/, '');
    return `file:///workspace/${lessonSlug}/${cleanFile}`;
  }, [lessonSlug, activeFile]);

  // Đồng bộ các file khác trong workspace vào Monaco để wordBasedSuggestions & TS cross-file hiểu đầy đủ ngữ cảnh
  useEffect(() => {
    if (!workspaceFiles) return;
    for (const [filePath, fileContent] of Object.entries(workspaceFiles)) {
      if (filePath === activeFile) continue;
      const cleanPath = filePath.replace(/^\/+/, '');
      const uri = monaco.Uri.parse(`file:///workspace/${lessonSlug}/${cleanPath}`);
      const lang = resolveMonacoLanguage(filePath, judge0LanguageId);
      const existing = monaco.editor.getModel(uri);
      if (!existing) {
        monaco.editor.createModel(fileContent, lang, uri);
      } else if (existing.getValue() !== fileContent) {
        existing.setValue(fileContent);
      }
    }
  }, [workspaceFiles, activeFile, lessonSlug, judge0LanguageId]);

  useEffect(() => {
    setCursorMeta({ line: 1, col: 1 });
  }, [modelPath]);

  useEffect(() => {
    return () => {
      cursorDisposableRef.current?.dispose();
      cursorDisposableRef.current = null;
    };
  }, []);

  const handleEditorMount: OnMount = (editor, monacoInstance) => {
    cursorDisposableRef.current?.dispose();
    const pos = editor.getPosition();
    if (pos) {
      setCursorMeta({ line: pos.lineNumber, col: pos.column });
    }

    cursorDisposableRef.current = editor.onDidChangeCursorPosition((evt) => {
      setCursorMeta({
        line: evt.position.lineNumber,
        col: evt.position.column,
      });
    });

    editor.addCommand(
      monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.KeyS,
      () => {
        onSaveRef.current();
      }
    );

    editor.addCommand(
      monacoInstance.KeyMod.CtrlCmd | monacoInstance.KeyCode.Enter,
      () => {
        onRunRef.current?.();
      }
    );
  };

  return (
    <div className="ide-editor-container">
      <div className="editor-breadcrumb">
        workspace / {lessonSlug} / <strong>{activeFile}</strong>
      </div>

      <div className="monaco-editor-host">
        <Editor
          height="100%"
          width="100%"
          path={modelPath}
          language={monacoLanguage}
          theme={MINERAL_DARK_THEME}
          value={code}
          loading={<div className="monaco-loading-state">Đang nạp trình soạn thảo Monaco...</div>}
          onChange={(val) => onChangeCode(val ?? '')}
          onMount={handleEditorMount}
          options={{
            fontFamily: "'JetBrains Mono', 'Consolas', monospace",
            fontSize: 13.5,
            lineHeight: 22,
            letterSpacing: 0,
            fontLigatures: false,
            minimap: { enabled: false },
            automaticLayout: true,
            fixedOverflowWidgets: true,
            scrollBeyondLastLine: false,
            tabSize: monacoLanguage === 'java' ? 4 : 2,
            insertSpaces: true,
            wordWrap: 'off',
            quickSuggestions: { other: true, comments: false, strings: false },
            quickSuggestionsDelay: 120,
            suggestOnTriggerCharacters: true,
            acceptSuggestionOnCommitCharacter: false,
            acceptSuggestionOnEnter: 'smart',
            tabCompletion: 'on',
            wordBasedSuggestions: 'allDocuments',
            parameterHints: { enabled: true },
            bracketPairColorization: { enabled: true },
            autoClosingBrackets: 'languageDefined',
            autoClosingQuotes: 'languageDefined',
            padding: { top: 10, bottom: 10 },
            renderLineHighlight: 'line',
            smoothScrolling: true,
          }}
        />
      </div>

      <div className="editor-status-bar">
        <span>
          Ln {cursorMeta.line}, Col {cursorMeta.col}
        </span>
        <span>{languageLabel}</span>
        <span>Monaco IntelliSense</span>
        <span>Ctrl+Space: Gợi ý code</span>
        {onRunCode && <span>Ctrl+Enter: Chạy kiểm thử</span>}
      </div>
    </div>
  );
}
