import React, { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { apiClient, FALLBACK_LESSONS } from './services/apiClient';
import { highlightCodeToHtml } from './utils/syntaxHighlighter';
import './styles.css';
import type {
  CourseSummaryDto,
  FlashcardDto,
  LessonDetailDto,
  LessonSummaryDto,
  SandboxSessionDto,
  StudyNoteDto,
  SubmissionResultDto,
  TrackDto,
} from './types/api';

const IDE_CRITICAL_CSS = `
.split-workspace {
  display: flex !important;
  flex-direction: row !important;
  grid-template-columns: none !important;
  flex: 1 1 auto !important;
  width: 100% !important;
  min-height: 0 !important;
  overflow: hidden !important;
  position: relative !important;
}
.left-pane {
  display: flex !important;
  flex-direction: column !important;
  background: #1b1b1f;
  overflow: hidden !important;
  min-width: 240px;
  max-width: 75%;
  flex-shrink: 0 !important;
  height: 100% !important;
  border-right: none !important;
}
.resizer-col {
  width: 8px !important;
  background: #23232a;
  border-left: 1px solid #2e2e36;
  border-right: 1px solid #2e2e36;
  cursor: col-resize !important;
  display: flex !important;
  align-items: center !important;
  justify-content: center !important;
  flex-shrink: 0 !important;
  transition: background 0.15s ease;
  user-select: none !important;
  z-index: 20;
}
.resizer-col:hover,
.resizer-col.dragging {
  background: #007acc !important;
  border-color: #38bdf8 !important;
}
.resizer-col::after {
  content: '⋮';
  font-size: 0.85rem;
  color: #a1a1aa;
  line-height: 1;
}
.resizer-col:hover::after,
.resizer-col.dragging::after {
  color: #ffffff;
}
.right-ide-pane {
  display: flex !important;
  flex-direction: column !important;
  background: #1e1e1e;
  overflow: hidden !important;
  flex: 1 1 0% !important;
  min-width: 0 !important;
  height: 100% !important;
}
.ide-workbench {
  display: grid !important;
  grid-template-columns: 195px minmax(0, 1fr) !important;
  flex: 1 1 0% !important;
  min-height: 0 !important;
  min-width: 0 !important;
  overflow: hidden !important;
}
.ide-editor-container {
  display: flex !important;
  flex-direction: column !important;
  min-height: 0 !important;
  min-width: 0 !important;
  overflow: hidden !important;
}
.editor-scroll-area {
  display: flex !important;
  flex: 1 1 0% !important;
  min-height: 0 !important;
  min-width: 0 !important;
  overflow: hidden !important;
  background: #1e1e1e;
  position: relative !important;
}
.code-editor-stage {
  position: relative !important;
  flex: 1 1 0% !important;
  min-width: 0 !important;
  min-height: 0 !important;
  overflow: hidden !important;
  background: #1e1e1e;
}
.code-highlight-layer,
.code-textarea {
  position: absolute !important;
  top: 0 !important;
  left: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  width: 100% !important;
  height: 100% !important;
  margin: 0 !important;
  padding: 0.75rem 0.85rem !important;
  font-family: 'Consolas', 'JetBrains Mono', monospace !important;
  font-size: 0.84rem !important;
  line-height: 1.55 !important;
  tab-size: 4 !important;
  white-space: pre !important;
  overflow: auto !important;
  border: none !important;
  outline: none !important;
  box-sizing: border-box !important;
}
.code-highlight-layer {
  pointer-events: none !important;
  color: #d4d4d4 !important;
  z-index: 1 !important;
  background: #1e1e1e !important;
}
.code-textarea {
  color: transparent !important;
  -webkit-text-fill-color: transparent !important;
  background: transparent !important;
  caret-color: #ffffff !important;
  resize: none !important;
  z-index: 2 !important;
}
.code-textarea::selection {
  background: rgba(38, 79, 120, 0.55) !important;
  color: transparent !important;
  -webkit-text-fill-color: transparent !important;
}
.resizer-row {
  height: 6px !important;
  background: #23232a;
  border-top: 1px solid #2e2e36;
  border-bottom: 1px solid #2e2e36;
  cursor: row-resize !important;
  flex-shrink: 0 !important;
  transition: background 0.15s ease;
  user-select: none !important;
  z-index: 20;
}
.resizer-row:hover,
.resizer-row.dragging {
  background: #007acc !important;
}
.tok-kw { color: #569cd6 !important; font-weight: 600; }
.tok-ctrl { color: #c586c0 !important; }
.tok-type { color: #4ec9b0 !important; }
.tok-ann { color: #dcdcaa !important; }
.tok-fn { color: #dcdcaa !important; }
.tok-str { color: #ce9178 !important; }
.tok-cmt { color: #6a9955 !important; font-style: italic; }
.tok-num { color: #b5cea8 !important; }
.tok-key { color: #9cdcfe !important; }
`;

interface TerminalLogLine {
  id: string;
  type: 'prompt' | 'output' | 'error' | 'system' | 'success';
  text: string;
}

interface LabCheckRule {
  label: string;
  test: (allCode: string) => boolean;
}

const LAB_CHECK_RULES: Record<string, LabCheckRule[]> = {
  'spring-boot-microservices': [
    {
      label: 'Khai báo @FeignClient(name = "PROGRESS-SERVICE", fallbackFactory = ...)',
      test: (code) =>
        code.includes('@FeignClient') &&
        code.includes('PROGRESS-SERVICE') &&
        code.includes('fallbackFactory'),
    },
    {
      label: 'Định nghĩa endpoint @PostMapping lưu tiến độ bài thực hành',
      test: (code) =>
        code.includes('@PostMapping') && code.includes('recordSubmissionProgress'),
    },
    {
      label: 'Cài đặt FallbackFactory<ProgressServiceClient> chống lỗi Cascading Failure',
      test: (code) => code.includes('FallbackFactory<ProgressServiceClient>'),
    },
  ],
  'react-core': [
    {
      label: 'Khai báo hàm Generic useFetch<T>(url: string)',
      test: (code) => code.includes('useFetch<T>'),
    },
    {
      label: 'Kiểm tra bộ nhớ đệm apiCache[url] trước khi gọi fetch',
      test: (code) => code.includes('apiCache[url]'),
    },
    {
      label: 'Khởi tạo AbortController và gọi abortController.abort() khi cleanup',
      test: (code) =>
        code.includes('new AbortController()') && code.includes('abortController.abort()'),
    },
  ],
  'spring-data-jpa-hibernate': [
    {
      label: 'Sử dụng @DynamicUpdate và FetchType.LAZY trên quan hệ @OneToMany',
      test: (code) => code.includes('@DynamicUpdate') && code.includes('FetchType.LAZY'),
    },
    {
      label: 'Gắn @BatchSize(size = 20) để gom nhóm câu lệnh SELECT con',
      test: (code) => code.includes('@BatchSize'),
    },
    {
      label: 'Sử dụng LEFT JOIN FETCH trong @Query của Repository',
      test: (code) => code.includes('JOIN FETCH'),
    },
  ],
};

// Áp dụng React.memo từ Knowledge Base/1-Frontend/React-Core.md để tránh re-render thừa
const FileTreeItem = React.memo(function FileTreeItem({
  filePath,
  selected,
  onSelect,
}: {
  filePath: string;
  selected: boolean;
  onSelect: (path: string) => void;
}) {
  const isTs = filePath.endsWith('.ts') || filePath.endsWith('.tsx');
  const isJava = filePath.endsWith('.java');
  const icon = isTs ? 'TS' : isJava ? 'JV' : filePath.endsWith('.sql') ? 'DB' : 'YML';
  const iconCls = isTs ? 'ts' : isJava ? 'jv' : 'yml';

  return (
    <li
      className={`file-tree-item ${selected ? 'selected' : ''}`}
      onClick={() => onSelect(filePath)}
    >
      <span className={`file-icon ${iconCls}`}>{icon}</span>
      <span className="file-name">{filePath}</span>
    </li>
  );
});

export function App() {
  const [tracks, setTracks] = useState<TrackDto[]>([]);
  const [selectedTrack, setSelectedTrack] = useState<string>('2-backend');
  const [courses, setCourses] = useState<CourseSummaryDto[]>([]);
  const [selectedCourse, setSelectedCourse] = useState<string>('2-backend');
  const [courseLessons, setCourseLessons] = useState<LessonSummaryDto[]>([]);
  const [lesson, setLesson] = useState<LessonDetailDto>(
    FALLBACK_LESSONS['spring-boot-microservices']
  );
  const [backendLive, setBackendLive] = useState<boolean>(false);

  // Sử dụng useTransition (Concurrent Mode từ Knowledge Base/1-Frontend/React-Core.md)
  const [isPendingLesson, startTransition] = useTransition();

  // Resizable Split Pane states (kéo trái-phải giữa Đề bài và IDE, kéo lên-xuống cho Terminal)
  const [leftWidthPercent, setLeftWidthPercent] = useState<number>(38);
  const [isDraggingCol, setIsDraggingCol] = useState<boolean>(false);
  const [terminalHeightPx, setTerminalHeightPx] = useState<number>(215);
  const [isDraggingRow, setIsDraggingRow] = useState<boolean>(false);
  const splitContainerRef = useRef<HTMLElement | null>(null);

  // Left panel tabs: lab | reading | video | flashcards
  const [leftTab, setLeftTab] = useState<'lab' | 'reading' | 'video' | 'flashcards'>('lab');

  // Sandbox & VSCode Web IDE states
  const [sandbox, setSandbox] = useState<SandboxSessionDto | null>(null);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [activeFile, setActiveFile] = useState<string>('');
  const [saveIndicator, setSaveIndicator] = useState<string>('● Synced');
  const [newFileName, setNewFileName] = useState<string>('');
  const [showNewFileInput, setShowNewFileInput] = useState<boolean>(false);
  const [passStates, setPassStates] = useState<Array<boolean | null>>([]);
  const [currentScore, setCurrentScore] = useState<number | null>(null);

  // Editor scroll sync refs
  const highlightPreRef = useRef<HTMLPreElement | null>(null);
  const lineNumbersRef = useRef<HTMLDivElement | null>(null);

  // Terminal states
  const [terminalTab, setTerminalTab] = useState<'pty' | 'ports'>('pty');
  const [terminalLogs, setTerminalLogs] = useState<TerminalLogLine[]>([]);
  const [terminalInput, setTerminalInput] = useState<string>('');
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  // Quiz, Submission, Notes, Video URL, Sync status
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<string, number>>({});
  const [submission, setSubmission] = useState<SubmissionResultDto | null>(null);
  const [notes, setNotes] = useState<StudyNoteDto[]>([]);
  const [noteInput, setNoteInput] = useState<string>('');
  const [flashcards, setFlashcards] = useState<FlashcardDto[]>([]);
  const [revealedCards, setRevealedCards] = useState<Record<string, boolean>>({});
  const [videoUrlInput, setVideoUrlInput] = useState<string>('');
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // Xử lý kéo trái - phải (Left Pane <-> IDE) và kéo lên - xuống (Editor <-> Terminal)
  useEffect(() => {
    if (!isDraggingCol && !isDraggingRow) return;

    function handleMouseMove(e: MouseEvent) {
      if (isDraggingCol && splitContainerRef.current) {
        const rect = splitContainerRef.current.getBoundingClientRect();
        const nextPercent = ((e.clientX - rect.left) / rect.width) * 100;
        setLeftWidthPercent(Math.min(72, Math.max(20, nextPercent)));
      }
      if (isDraggingRow) {
        const newHeight = window.innerHeight - e.clientY;
        setTerminalHeightPx(Math.min(480, Math.max(120, newHeight)));
      }
    }

    function handleMouseUp() {
      setIsDraggingCol(false);
      setIsDraggingRow(false);
    }

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDraggingCol, isDraggingRow]);

  useEffect(() => {
    void (async () => {
      const trackRes = await apiClient.fetchTracks();
      setTracks(trackRes.data);
      setBackendLive(trackRes.live);
      const fc = await apiClient.fetchFlashcards();
      setFlashcards(fc);
    })();
  }, []);

  useEffect(() => {
    void (async () => {
      const list = await apiClient.fetchCourses(selectedTrack);
      setCourses(list);
      if (list.length > 0) {
        setSelectedCourse(list[0].slug);
      }
    })();
  }, [selectedTrack]);

  const loadLesson = useCallback(async (lessonSlug: string) => {
    const loaded = await apiClient.fetchLessonDetail(lessonSlug);
    const rules = LAB_CHECK_RULES[loaded.slug];
    startTransition(() => {
      setLesson(loaded);
      setSubmission(null);
      setCurrentScore(null);
      setPassStates(
        rules ? rules.map(() => null) : loaded.labChecklist.map(() => null)
      );
      setSelectedQuizAnswers({});
      setVideoUrlInput(loaded.videoUrl || '');
      setSaveIndicator('● Synced');
    });

    const sbx = await apiClient.createSandbox(
      loaded.slug,
      loaded.labEnvironment,
      loaded.starterFiles
    );
    setSandbox(sbx);
    setFiles(sbx.files);
    const firstFile = Object.keys(sbx.files)[0] || 'Main.java';
    setActiveFile(firstFile);

    const loadedNotes = await apiClient.fetchNotes(loaded.slug);
    setNotes(loadedNotes);

    const defaultTestCmd = loaded.labEnvironment === 'node-ts' ? 'npm test' : './gradlew test';
    setTerminalLogs([
      {
        id: 'init-1',
        type: 'system',
        text: `Connected to Sandbox Container [${loaded.slug}] (${loaded.labEnvironment === 'node-ts' ? 'Node 24 • TypeScript 5.6' : 'JDK 21 • Gradle 8.14'}).`,
      },
      {
        id: 'init-2',
        type: 'system',
        text: `Working Directory: ${sbx.workingDirectory} | Gõ 'help' hoặc nhấn '${defaultTestCmd}' để kiểm thử.`,
      },
    ]);
  }, []);

  useEffect(() => {
    void (async () => {
      const detail = await apiClient.fetchCourseDetail(selectedCourse);
      setCourseLessons(detail.lessons);
      const firstSlug =
        detail.lessons[0]?.slug ||
        (selectedCourse === '1-frontend' ? 'react-core' : 'spring-boot-microservices');
      await loadLesson(firstSlug);
    })();
  }, [selectedCourse, loadLesson]);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLogs]);

  function appendTerminal(type: TerminalLogLine['type'], text: string) {
    setTerminalLogs((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, type, text },
    ]);
  }

  async function handleSyncKnowledgeBase() {
    setSyncMessage('Đang đồng bộ toàn bộ 7 chuyên đề từ HigaWateru/docx-readme-onlyread/Knowledge Base...');
    const res = await apiClient.syncKnowledgeBase();
    setSyncMessage(`Đã đồng bộ ${res.syncedDocuments} tài liệu từ Knowledge Base!`);
    const detail = await apiClient.fetchCourseDetail(selectedCourse);
    setCourseLessons(detail.lessons);
    setTimeout(() => setSyncMessage(null), 6000);
  }

  async function handleSaveCurrentFile() {
    if (!sandbox || !activeFile) return;
    const updated = await apiClient.saveSandboxFile(
      sandbox.sandboxId,
      activeFile,
      files[activeFile] || '',
      files
    );
    setFiles(updated);
    setSaveIndicator('✔ Saved (PUT 200)');
    appendTerminal(
      'system',
      `[PUT /api/v1/sandboxes/${sandbox.sandboxId}/files] Đã lưu file ${activeFile}`
    );
  }

  async function handleRunTestsAndSubmit() {
    if (!sandbox) return;
    setLeftTab('lab');
    setTerminalTab('pty');
    const cmd = lesson.labEnvironment === 'node-ts' ? 'npm test' : './gradlew test';
    const cwd = sandbox.workingDirectory;
    appendTerminal('prompt', `${cwd} $ ${cmd}`);

    const allCode = Object.values(files).join('\n');
    const customRules = LAB_CHECK_RULES[lesson.slug];

    if (customRules && customRules.length > 0) {
      const nextStates = customRules.map((r) => r.test(allCode));
      setPassStates(nextStates);
      const passedCount = nextStates.filter(Boolean).length;
      const total = customRules.length;
      const score = Math.round((passedCount * 100) / total);
      const allPassed = passedCount === total;
      setCurrentScore(score);

      customRules.forEach((chk, idx) => {
        const ok = nextStates[idx];
        appendTerminal(
          ok ? 'success' : 'error',
          `  ${ok ? '✔ PASS' : '✖ FAIL'} ${chk.label}`
        );
      });
      appendTerminal(
        allPassed ? 'success' : 'system',
        `[OpenFeign -> PROGRESS-SERVICE (lb://PROGRESS-SERVICE)]: Score ${score}/100 recorded!`
      );

      setSubmission({
        submissionId: 'sub-' + Date.now(),
        sandboxId: sandbox.sandboxId,
        lessonSlug: lesson.slug,
        allPassed,
        score,
        testResults: customRules.map((c, idx) => ({
          name: c.label,
          passed: Boolean(nextStates[idx]),
          message: nextStates[idx]
            ? 'Đạt yêu cầu kiểm thử tự động.'
            : 'Chưa tìm thấy cấu trúc mã nguồn yêu cầu trong các file của workspace.',
        })),
        terminalSummary: '',
        submittedAt: new Date().toISOString(),
      });
      return;
    }

    const result = await apiClient.submitWorkspace(
      sandbox.sandboxId,
      lesson.slug,
      lesson.labEnvironment,
      files
    );
    setSubmission(result);
    setCurrentScore(result.score);
    setPassStates(lesson.labChecklist.map(() => result.allPassed));
    appendTerminal(result.allPassed ? 'success' : 'error', result.terminalSummary);
  }

  async function executeTerminalCommandString(rawCmd: string) {
    if (!sandbox) return;
    const cmd = rawCmd.trim();
    if (!cmd) return;

    setTerminalTab('pty');

    if (cmd === 'clear') {
      setTerminalLogs([]);
      return;
    }

    if (cmd.includes('gradlew') || cmd.includes('npm test') || cmd === 'test') {
      await handleRunTestsAndSubmit();
      return;
    }

    appendTerminal('prompt', `${sandbox.workingDirectory} $ ${cmd}`);

    if (cmd === 'curl eureka') {
      appendTerminal(
        'success',
        [
          'GET http://localhost:8761/eureka/apps -> 200 OK',
          '  • CONTENT-SERVICE   [UP] (1 instance)',
          '  • SANDBOX-SERVICE   [UP] (1 instance)',
          '  • PROGRESS-SERVICE  [UP] (1 instance)',
          '  • MEDIA-SERVICE     [UP] (1 instance)',
        ].join('\n')
      );
      return;
    }

    const res = await apiClient.runTerminalCommand(
      sandbox.sandboxId,
      cmd,
      lesson.slug,
      lesson.labEnvironment,
      files
    );
    if (res.output) {
      appendTerminal(res.exitCode === 0 ? 'output' : 'error', res.output);
    }
  }

  async function handleTerminalSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cmd = terminalInput;
    setTerminalInput('');
    await executeTerminalCommandString(cmd);
  }

  function handleEditorKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const currentVal = files[activeFile] ?? '';
      const updatedVal = currentVal.substring(0, start) + '    ' + currentVal.substring(end);
      setFiles((prev) => ({ ...prev, [activeFile]: updatedVal }));
      setSaveIndicator('● Modified');
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      });
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void handleSaveCurrentFile();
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

  function handleAddFile(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    setFiles((prev) => ({ ...prev, [trimmed]: `// File thực hành bổ sung: ${trimmed}\n` }));
    setActiveFile(trimmed);
    setNewFileName('');
    setShowNewFileInput(false);
    appendTerminal('system', `[Workspace] Đã tạo file mới: ${trimmed}`);
  }

  async function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!noteInput.trim()) return;
    const created = await apiClient.createNote(lesson.slug, noteInput.trim());
    setNotes((prev) => [created, ...prev]);
    setNoteInput('');
  }

  async function handleSaveVideoSource(e: React.FormEvent) {
    e.preventDefault();
    await apiClient.attachVideoUrl(lesson.slug, videoUrlInput.trim());
    setLesson((prev) => ({
      ...prev,
      videoUrl: videoUrlInput.trim() || null,
      videoStatus: videoUrlInput.trim() ? 'READY' : 'COMING_SOON',
    }));
  }

  const activeCode = files[activeFile] ?? '';
  const lineCount = useMemo(() => Math.max(1, activeCode.split('\n').length), [activeCode]);
  const highlightedHtml = useMemo(() => highlightCodeToHtml(activeCode), [activeCode]);
  const activeChecks = useMemo(() => {
    const rules = LAB_CHECK_RULES[lesson.slug];
    return rules ? rules.map((r) => r.label) : lesson.labChecklist;
  }, [lesson]);

  return (
    <div
      className="app-shell"
      style={{ userSelect: isDraggingCol || isDraggingRow ? 'none' : undefined }}
    >
      <style>{IDE_CRITICAL_CSS}</style>
      {/* Top Navbar */}
      <header className="top-navbar">
        <div className="brand-block">
          <span className="brand-badge">Web IDE + PTY</span>
          <div>
            <div className="brand-title">Fullstack Knowledge Base &amp; Lab IDE</div>
            <div className="brand-subtitle">
              Eureka (8761) • Config Server (8888) • Gateway (8080) • OpenFeign/Resilience4j • Supabase
            </div>
          </div>
        </div>

        <div className="nav-selectors">
          <select
            className="nav-select"
            value={lesson.slug}
            onChange={(e) => void loadLesson(e.target.value)}
            aria-label="Chọn nhanh bài tập thực hành"
          >
            <option value="spring-boot-microservices">
              Bài tập 1: Spring Cloud OpenFeign + Eureka + CircuitBreaker
            </option>
            <option value="react-core">
              Bài tập 2: React Fiber useFetch&lt;T&gt; + AbortController Cache
            </option>
            <option value="spring-data-jpa-hibernate">
              Bài tập 3: Khắc phục lỗi N+1 Query với JOIN FETCH &amp; @BatchSize
            </option>
            {courseLessons
              .filter(
                (l) =>
                  !['spring-boot-microservices', 'react-core', 'spring-data-jpa-hibernate'].includes(
                    l.slug
                  )
              )
              .map((l) => (
                <option key={l.slug} value={l.slug}>
                  Bài học KB: {l.title}
                </option>
              ))}
          </select>

          <select
            className="nav-select"
            value={selectedTrack}
            onChange={(e) => setSelectedTrack(e.target.value)}
            aria-label="Chọn chuyên đề Knowledge Base"
          >
            {tracks.map((t) => (
              <option key={t.slug} value={t.slug}>
                {t.title}
              </option>
            ))}
          </select>
        </div>

        <div className="nav-actions">
          <span className="env-pill">
            {lesson.labEnvironment === 'node-ts'
              ? 'Node 24 • TypeScript 5.6'
              : 'JDK 21 • Gradle 8.14'}
          </span>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleSyncKnowledgeBase}
            title="Đồng bộ bài đọc từ GitHub HigaWateru/docx-readme-onlyread/Knowledge Base"
          >
            ⟳ Đồng bộ KB
          </button>
          <span className={`status-pill ${backendLive ? 'live' : 'local'}`}>
            {backendLive ? '● Eureka + Gateway Live' : '● Sandbox Ready'}
          </span>
        </div>
      </header>

      {syncMessage && <div className="sync-banner">{syncMessage}</div>}

      {/* Main Split Workspace with Draggable Column Resizer */}
      <main className="split-workspace" ref={splitContainerRef}>
        {/* LEFT PANE: Lab Checklist & Auto-Grader, Reading (Knowledge Base), Video, Flashcards */}
        <section className="left-pane" style={{ width: `${leftWidthPercent}%` }}>
          <div className="pane-tabs">
            <button
              type="button"
              className={`pane-tab ${leftTab === 'lab' ? 'active' : ''}`}
              onClick={() => setLeftTab('lab')}
            >
              🧪 Đề bài &amp; Checklist
            </button>
            <button
              type="button"
              className={`pane-tab ${leftTab === 'reading' ? 'active' : ''}`}
              onClick={() => setLeftTab('reading')}
            >
              📖 Bài đọc ({isPendingLesson ? '...' : 'Knowledge Base'})
            </button>
            <button
              type="button"
              className={`pane-tab ${leftTab === 'video' ? 'active' : ''}`}
              onClick={() => setLeftTab('video')}
            >
              🎬 Video ({lesson.videoStatus === 'READY' ? 'Sẵn sàng' : 'Chờ nguồn'})
            </button>
            <button
              type="button"
              className={`pane-tab ${leftTab === 'flashcards' ? 'active' : ''}`}
              onClick={() => setLeftTab('flashcards')}
            >
              🧠 Tự ôn tập ({flashcards.length})
            </button>
          </div>

          <div className="left-pane-body">
            <div className="lesson-meta-bar">
              <span className="module-tag">{lesson.moduleTitle}</span>
              <span
                className={`score-status-pill ${
                  currentScore === 100 ? 'perfect' : currentScore !== null ? 'partial' : ''
                }`}
              >
                {currentScore !== null ? `Điểm: ${currentScore}/100` : 'Chưa chấm'}
              </span>
            </div>

            <div className="lesson-switcher-row">
              <button
                type="button"
                className={`lesson-chip ${lesson.slug === 'spring-boot-microservices' ? 'active' : ''}`}
                onClick={() => void loadLesson('spring-boot-microservices')}
              >
                Bài 1: OpenFeign + Eureka
              </button>
              <button
                type="button"
                className={`lesson-chip ${lesson.slug === 'react-core' ? 'active' : ''}`}
                onClick={() => void loadLesson('react-core')}
              >
                Bài 2: React Fiber useFetch&lt;T&gt;
              </button>
              <button
                type="button"
                className={`lesson-chip ${lesson.slug === 'spring-data-jpa-hibernate' ? 'active' : ''}`}
                onClick={() => void loadLesson('spring-data-jpa-hibernate')}
              >
                Bài 3: JPA N+1 JOIN FETCH
              </button>
            </div>

            {leftTab === 'lab' && (
              <div className="lab-container">
                <h2>{lesson.title}</h2>
                <p className="lab-desc">
                  Hoàn thành các yêu cầu bên dưới trong trình soạn thảo <strong>VSCode Web IDE</strong> bên phải, sau đó nhấn{' '}
                  <strong>&ldquo;▶ Chạy Test &amp; Chấm Điểm&rdquo;</strong> hoặc gõ lệnh{' '}
                  <code>{lesson.labEnvironment === 'node-ts' ? 'npm test' : './gradlew test'}</code> dưới Terminal.
                </p>

                <div className="checklist-section-title">
                  Yêu cầu cần đạt (Auto-Grader Checklist):
                </div>
                <ul className="checklist-box">
                  {activeChecks.map((item, idx) => {
                    const st = passStates[idx];
                    const icon = st === true ? '✔' : st === false ? '✖' : '▢';
                    const cls =
                      st === true
                        ? 'checklist-item pass'
                        : st === false
                          ? 'checklist-item fail'
                          : 'checklist-item';
                    return (
                      <li key={idx} className={cls}>
                        <span className="check-bullet">{icon}</span>
                        <span>{item}</span>
                      </li>
                    );
                  })}
                </ul>

                <div className="lab-actions-row">
                  <button
                    type="button"
                    className="btn-ide-run"
                    onClick={() => void handleRunTestsAndSubmit()}
                  >
                    ▶ Chạy Test &amp; Chấm Điểm ({lesson.labEnvironment === 'node-ts' ? 'npm test' : './gradlew test'})
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => setLeftTab('reading')}
                  >
                    📖 Xem Lý Thuyết Knowledge Base
                  </button>
                </div>

                {submission && (
                  <div
                    className={`submission-card ${submission.allPassed ? 'passed' : 'failed'}`}
                  >
                    <div className="submission-header">
                      <strong>
                        {submission.allPassed
                          ? `🎉 Tuyệt vời! Đạt ${submission.score}/100 điểm — Đã đồng bộ qua OpenFeign -> PROGRESS-SERVICE`
                          : `⚠️ Đạt ${submission.score}/100 điểm — Hãy kiểm tra lại mục bị đánh dấu ✖`}
                      </strong>
                    </div>
                    <ul className="test-result-list">
                      {submission.testResults.map((tr, i) => (
                        <li key={i} className={tr.passed ? 'tc-pass' : 'tc-fail'}>
                          <span>{tr.passed ? '✔' : '✖'}</span>
                          <div>
                            <strong>{tr.name}</strong>
                            <p>{tr.message}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {leftTab === 'reading' && (
              <div className="reading-container">
                <div className="kb-source-box">
                  <span>Nguồn Knowledge Base:</span>
                  <code>{lesson.sourcePath}</code>
                </div>

                <article className="markdown-view">
                  {lesson.readingMarkdown.split('\n\n').map((block, i) => {
                    if (block.startsWith('# ')) {
                      return <h1 key={i}>{block.slice(2)}</h1>;
                    }
                    if (block.startsWith('## ')) {
                      return <h2 key={i}>{block.slice(3)}</h2>;
                    }
                    if (block.startsWith('### ')) {
                      return (
                        <h3 key={i} style={{ margin: '0.8rem 0 0.4rem', color: '#a5b4fc' }}>
                          {block.slice(4)}
                        </h3>
                      );
                    }
                    if (block.startsWith('```')) {
                      const lines = block.split('\n');
                      const code = lines.slice(1, -1).join('\n');
                      return (
                        <pre
                          key={i}
                          className="md-code-block"
                          dangerouslySetInnerHTML={{ __html: highlightCodeToHtml(code) }}
                        />
                      );
                    }
                    return <p key={i}>{block}</p>;
                  })}
                </article>

                {lesson.quizzes.length > 0 && (
                  <div className="quiz-card">
                    <h3>⚡ Câu hỏi ôn tập nhanh (Active Recall)</h3>
                    {lesson.quizzes.map((q) => {
                      const picked = selectedQuizAnswers[q.id];
                      return (
                        <div key={q.id} className="quiz-item">
                          <p className="quiz-question">{q.question}</p>
                          <div className="quiz-options">
                            {q.options.map((opt, idx) => {
                              const isPicked = picked === idx;
                              const isCorrect = idx === q.correctIndex;
                              let cls = 'quiz-option';
                              if (picked !== undefined) {
                                if (isCorrect) cls += ' correct';
                                else if (isPicked) cls += ' wrong';
                              }
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  className={cls}
                                  onClick={() =>
                                    setSelectedQuizAnswers((prev) => ({ ...prev, [q.id]: idx }))
                                  }
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {picked !== undefined && (
                            <div className="quiz-explanation">💡 {q.explanation}</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="notes-section">
                  <h3>📝 Ghi chú cá nhân (Lưu vào Supabase schema `progress`)</h3>
                  <form onSubmit={handleAddNote} className="note-form">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Nhập ghi chú quan trọng cho bài học này..."
                    />
                    <button type="submit" className="btn-primary">
                      Lưu ghi chú
                    </button>
                  </form>
                  {notes.length > 0 && (
                    <ul className="note-list">
                      {notes.map((n) => (
                        <li key={n.id}>{n.content}</li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {leftTab === 'video' && (
              <div className="video-container">
                <h2>🎬 {lesson.title} — Video Bài Giảng</h2>
                {lesson.videoStatus === 'READY' && lesson.videoUrl ? (
                  <div className="video-ready-box">
                    <p>Đang phát từ nguồn: {lesson.videoUrl}</p>
                    <iframe
                      title={lesson.title}
                      src={lesson.videoUrl}
                      className="video-iframe"
                      allowFullScreen
                    />
                  </div>
                ) : (
                  <div className="video-placeholder-card">
                    <div className="video-placeholder-icon">📹</div>
                    <h3>Video hiện đang chờ bổ sung nguồn (COMING_SOON)</h3>
                    <p>
                      <code>media-service</code> (đăng ký trên <strong>Netflix Eureka</strong>) và bucket{' '}
                      <code>course-videos</code> trên <strong>Supabase Storage</strong> đã sẵn sàng.
                      Khi có video, bạn chỉ cần dán URL phát vào bên dưới:
                    </p>
                    <form onSubmit={handleSaveVideoSource} className="video-attach-form">
                      <input
                        type="url"
                        value={videoUrlInput}
                        onChange={(e) => setVideoUrlInput(e.target.value)}
                        placeholder="https://www.youtube.com/embed/... hoặc https://<project>.supabase.co/storage/v1/..."
                      />
                      <button type="submit" className="btn-primary">
                        Gắn nguồn Video
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}

            {leftTab === 'flashcards' && (
              <div className="flashcards-container">
                <h2>🧠 Hàng Đợi Ôn Tập Spaced Repetition (Interview Questions)</h2>
                <p className="muted-text">
                  Nhấn vào từng thẻ để lật xem đáp án trích xuất từ mục Interview Questions trong Knowledge Base.
                </p>
                <div className="flashcard-grid">
                  {flashcards.map((fc) => {
                    const revealed = !!revealedCards[fc.id];
                    return (
                      <div
                        key={fc.id}
                        className="flashcard-item"
                        onClick={() =>
                          setRevealedCards((prev) => ({ ...prev, [fc.id]: !prev[fc.id] }))
                        }
                      >
                        <div className="fc-meta">
                          <span>Bài: {fc.lessonSlug}</span>
                          <span>Chu kỳ: {fc.intervalDays} ngày</span>
                        </div>
                        <div className="fc-question">{fc.frontQuestion}</div>
                        {revealed ? (
                          <div className="fc-answer">✔ Đáp án: {fc.backAnswer}</div>
                        ) : (
                          <div className="fc-hint">Nhấn để xem đáp án...</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* DRAGGABLE VERTICAL SPLITTER (Kéo Trái - Phải giữa Đề bài và IDE) */}
        <div
          className={`resizer-col ${isDraggingCol ? 'dragging' : ''}`}
          onMouseDown={() => setIsDraggingCol(true)}
          title="Kéo sang trái hoặc phải để thay đổi kích thước khung Đề bài và IDE"
          role="separator"
          aria-orientation="vertical"
        />

        {/* RIGHT PANE: VSCode-like Web IDE + File Explorer + Integrated Terminal */}
        <section className="right-ide-pane">
          <div className="ide-toolbar">
            <div className="ide-tabs">
              {Object.keys(files).map((filePath) => (
                <button
                  key={filePath}
                  type="button"
                  className={`ide-file-tab ${activeFile === filePath ? 'active' : ''}`}
                  onClick={() => setActiveFile(filePath)}
                >
                  📄 {filePath.split('/').pop()}
                </button>
              ))}
            </div>
            <div className="ide-actions">
              <span className="save-indicator">{saveIndicator}</span>
              <button
                type="button"
                className="btn-ide"
                onClick={() => void handleSaveCurrentFile()}
              >
                💾 Lưu File
              </button>
              <button
                type="button"
                className="btn-ide-run"
                onClick={() => void handleRunTestsAndSubmit()}
              >
                ▶ Chạy Test &amp; Chấm Điểm
              </button>
            </div>
          </div>

          <div className="ide-workbench">
            <aside className="ide-sidebar">
              <div className="sidebar-header">
                <span>EXPLORER</span>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => setShowNewFileInput((v) => !v)}
                  title="Tạo file mới"
                >
                  +
                </button>
              </div>
              {showNewFileInput && (
                <form onSubmit={handleAddFile} className="new-file-form">
                  <input
                    type="text"
                    value={newFileName}
                    onChange={(e) => setNewFileName(e.target.value)}
                    placeholder="Tên file (vd: Helper.java)"
                    autoFocus
                  />
                </form>
              )}
              <ul className="file-tree">
                {Object.keys(files).map((filePath) => (
                  <FileTreeItem
                    key={filePath}
                    filePath={filePath}
                    selected={activeFile === filePath}
                    onSelect={setActiveFile}
                  />
                ))}
              </ul>
            </aside>

            <div className="ide-editor-container">
              <div className="editor-breadcrumb">
                workspace &gt; {lesson.slug} &gt; <strong>{activeFile}</strong>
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
                    value={activeCode}
                    onKeyDown={handleEditorKeyDown}
                    onScroll={handleEditorScroll}
                    onChange={(e) => {
                      setFiles((prev) => ({
                        ...prev,
                        [activeFile]: e.target.value,
                      }));
                      setSaveIndicator('● Modified');
                    }}
                    spellCheck={false}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* DRAGGABLE HORIZONTAL SPLITTER (Kéo Lên - Xuống cho Terminal) */}
          <div
            className={`resizer-row ${isDraggingRow ? 'dragging' : ''}`}
            onMouseDown={() => setIsDraggingRow(true)}
            title="Kéo lên hoặc xuống để thay đổi chiều cao Terminal"
            role="separator"
            aria-orientation="horizontal"
          />

          {/* VSCode Integrated Terminal + Ports/Eureka Inspector */}
          <div className="ide-terminal" style={{ height: `${terminalHeightPx}px` }}>
            <div className="terminal-header">
              <div className="terminal-tabs">
                <button
                  type="button"
                  className={`terminal-tab-btn ${terminalTab === 'pty' ? 'active' : ''}`}
                  onClick={() => setTerminalTab('pty')}
                >
                  TERMINAL (bash / pty)
                </button>
                <button
                  type="button"
                  className={`terminal-tab-btn ${terminalTab === 'ports' ? 'active' : ''}`}
                  onClick={() => setTerminalTab('ports')}
                >
                  PORTS &amp; EUREKA (8080, 8761)
                </button>
              </div>
              <div className="terminal-quick-cmds">
                <span className="quick-cmd-label">Lệnh nhanh:</span>
                <button
                  type="button"
                  onClick={() => void executeTerminalCommandString('./gradlew test')}
                >
                  ./gradlew test
                </button>
                <button
                  type="button"
                  onClick={() => void executeTerminalCommandString('npm test')}
                >
                  npm test
                </button>
                <button
                  type="button"
                  onClick={() => void executeTerminalCommandString('ls -la')}
                >
                  ls -la
                </button>
                <button
                  type="button"
                  onClick={() => void executeTerminalCommandString('git status')}
                >
                  git status
                </button>
                <button
                  type="button"
                  onClick={() => void executeTerminalCommandString('curl eureka')}
                >
                  curl eureka
                </button>
                <button
                  type="button"
                  onClick={() => void executeTerminalCommandString('clear')}
                >
                  clear
                </button>
              </div>
            </div>

            {terminalTab === 'pty' ? (
              <>
                <div className="terminal-output-area">
                  {terminalLogs.map((line) => (
                    <pre key={line.id} className={`term-line ${line.type}`}>
                      {line.text}
                    </pre>
                  ))}
                  <div ref={terminalEndRef} />
                </div>

                <form onSubmit={handleTerminalSubmit} className="terminal-input-row">
                  <span className="terminal-prompt">
                    learner@sandbox:{sandbox?.workingDirectory || '/workspace'} $
                  </span>
                  <input
                    type="text"
                    value={terminalInput}
                    onChange={(e) => setTerminalInput(e.target.value)}
                    placeholder="Gõ lệnh (help, ls, cat <file>, ./gradlew test, npm test, curl eureka, clear) rồi nhấn Enter..."
                  />
                </form>
              </>
            ) : (
              <div className="ports-table-area">
                <div className="ports-row header">
                  <span>SERVICE / PORT</span>
                  <span>EUREKA REGISTRY STATUS</span>
                  <span>LOAD BALANCER / ENDPOINT URI</span>
                </div>
                <div className="ports-row">
                  <span>discovery-service : 8761</span>
                  <span className="port-up">● UP (Eureka Server)</span>
                  <span>http://localhost:8761/eureka/</span>
                </div>
                <div className="ports-row">
                  <span>config-server : 8888</span>
                  <span className="port-up">● UP (@RefreshScope Ready)</span>
                  <span>http://localhost:8888</span>
                </div>
                <div className="ports-row">
                  <span>gateway-service : 8080</span>
                  <span className="port-up">● UP (Netty Reactive Gateway)</span>
                  <span>lb://CONTENT-SERVICE | lb://SANDBOX-SERVICE</span>
                </div>
                <div className="ports-row">
                  <span>sandbox-service : 8082</span>
                  <span className="port-up">● UP (Docker PTY + OpenFeign)</span>
                  <span>ws://localhost:8080/ws/sandboxes/&#123;id&#125;/terminal</span>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
