import Editor from '@monaco-editor/react';
import React, { useEffect, useMemo, useState } from 'react';
import { IdeCodeEditor } from '../../components/ide/IdeCodeEditor';
import { MarkdownRenderer } from '../../components/reading/MarkdownRenderer';
import {
  filterMarkdownByLevel,
  parseMarkdownBlocks,
  type ReadingDifficultyFilter,
} from '../../utils/markdownParser';
import { initMonacoEnvironment, MINERAL_DARK_THEME } from '../../utils/monacoSetup';

initMonacoEnvironment();
import type {
  AdminCourseRecord,
  AdminExerciseRecord,
  AdminLessonRecord,
  AdminQuizQuestion,
  ExecutionEngine,
  VideoStatus,
} from '../types/admin';

interface ContentStudioPageProps {
  lessons: AdminLessonRecord[];
  courses: AdminCourseRecord[];
  onSaveLesson: (
    lesson: AdminLessonRecord,
    isNew: boolean
  ) => Promise<AdminLessonRecord | null> | AdminLessonRecord | void;
}

type StudioTab = 'reading' | 'exercises' | 'quizzes';

const JUDGE0_LANGUAGES = [
  { id: 62, label: 'Java 21 (Judge0 OpenJDK)' },
  { id: 74, label: 'TypeScript (tsc + Node)' },
  { id: 63, label: 'JavaScript (Node.js)' },
  { id: 82, label: 'PostgreSQL / SQL' },
];

const PREVIEW_LEVELS: ReadingDifficultyFilter[] = [
  'Tất cả',
  'Beginner',
  'Intermediate',
  'Advanced',
  'Expert',
];

function createEmptyLesson(): AdminLessonRecord {
  const suffix = Date.now().toString().slice(-4);
  return {
    id: `lesson-custom-${suffix}`,
    slug: `bai-hoc-moi-${suffix}`,
    trackLabel: '2-backend',
    title: 'Bài học mới trên Cổng Quản trị',
    contentSource: 'ADMIN_MANAGED',
    sourceFilePath: 'Tạo trực tiếp trên Admin Console',
    markdownContent:
      '# Bài học mới\n\n> Mục tiêu bài học: Ghi chú mục tiêu cốt lõi tại đây.\n\n## Level 1: Beginner\nNội dung giải thích và code mẫu:\n\n```java\npublic class Demo {\n  public static void main(String[] args) {\n    System.out.println("Hello Admin CMS");\n  }\n}\n```\n',
    originalKbMarkdown: '',
    videoStatus: 'COMING_SOON',
    videoUrl: '',
    exercises: [],
    quizzes: [],
    linkedCourseIds: [],
    updatedAt: 'Vừa tạo',
  };
}

export function ContentStudioPage({
  lessons,
  courses,
  onSaveLesson,
}: ContentStudioPageProps) {
  const [selectedLessonId, setSelectedLessonId] = useState<string>(lessons[0]?.id || '');
  const [draft, setDraft] = useState<AdminLessonRecord>(() =>
    lessons[0] ? structuredClone(lessons[0]) : createEmptyLesson()
  );
  const [isNewLesson, setIsNewLesson] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<StudioTab>('reading');
  const [previewLevel, setPreviewLevel] = useState<ReadingDifficultyFilter>('Tất cả');
  const [lessonSearch, setLessonSearch] = useState<string>('');
  const [courseSearch, setCourseSearch] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const [selectedExerciseIdx, setSelectedExerciseIdx] = useState<number>(0);
  const [selectedFileKey, setSelectedFileKey] = useState<string>('');
  const [newFileName, setNewFileName] = useState<string>('');
  const [newChecklistText, setNewChecklistText] = useState<string>('');

  useEffect(() => {
    if (isNewLesson) return;
    const found = lessons.find((l) => l.id === selectedLessonId) || lessons[0];
    if (found) {
      setDraft(structuredClone(found));
      setSelectedExerciseIdx(0);
      const firstEx = found.exercises[0];
      setSelectedFileKey(firstEx ? Object.keys(firstEx.starterFiles)[0] || '' : '');
    }
  }, [lessons, selectedLessonId, isNewLesson]);

  const filteredLessons = useMemo(() => {
    const q = lessonSearch.trim().toLowerCase();
    if (!q) return lessons;
    return lessons.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.slug.toLowerCase().includes(q) ||
        item.trackLabel.toLowerCase().includes(q)
    );
  }, [lessons, lessonSearch]);

  const parsedPreviewBlocks = useMemo(() => {
    const blocks = parseMarkdownBlocks(draft.markdownContent);
    return filterMarkdownByLevel(blocks, previewLevel);
  }, [draft.markdownContent, previewLevel]);

  const activeExercise: AdminExerciseRecord | null =
    draft.exercises[selectedExerciseIdx] || null;
  const starterFileNames = activeExercise ? Object.keys(activeExercise.starterFiles) : [];

  const systemCourses = useMemo(
    () => courses.filter((c) => c.category !== 'COMPANY' && c.visibility === 'CORE'),
    [courses]
  );

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return systemCourses.filter((c) => {
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.targetRole || '').toLowerCase().includes(q)
      );
    });
  }, [systemCourses, courseSearch]);

  const linkedCourseIds = draft.linkedCourseIds || [];

  function handleToggleLinkedCourse(courseId: string) {
    setDraft((prev) => {
      const current = prev.linkedCourseIds || [];
      const exists = current.includes(courseId);
      return {
        ...prev,
        linkedCourseIds: exists
          ? current.filter((id) => id !== courseId)
          : [...current, courseId],
      };
    });
  }

  function handleSelectLesson(id: string) {
    setIsNewLesson(false);
    setSelectedLessonId(id);
  }

  function handleCreateNewLesson() {
    const created = createEmptyLesson();
    setIsNewLesson(true);
    setDraft(created);
    setSelectedExerciseIdx(0);
    setSelectedFileKey('');
    setActiveTab('reading');
  }

  function updateExerciseAt(
    idx: number,
    updater: (prev: AdminExerciseRecord) => AdminExerciseRecord
  ) {
    setDraft((prev) => ({
      ...prev,
      exercises: prev.exercises.map((ex, i) => (i === idx ? updater(ex) : ex)),
    }));
  }

  function handleAddExercise() {
    const nextEx: AdminExerciseRecord = {
      id: `ex-${Date.now()}`,
      title: `Bài tập ${draft.exercises.length + 1}: Thực hành mới`,
      prompt: 'Mô tả yêu cầu đầu bài cho học viên.',
      engine: 'JUDGE0_EXECUTION',
      judge0LanguageId: 62,
      starterFiles: {
        'Main.java': 'public class Main {\n  public static void main(String[] args) {\n  }\n}\n',
      },
      checklist: ['Hoàn thiện chữ ký hàm theo đặc tả'],
    };
    setDraft((prev) => ({ ...prev, exercises: [...prev.exercises, nextEx] }));
    setSelectedExerciseIdx(draft.exercises.length);
    setSelectedFileKey('Main.java');
  }

  function handleAddStarterFile() {
    if (!activeExercise) return;
    const cleaned = newFileName.trim();
    if (!cleaned || activeExercise.starterFiles[cleaned] !== undefined) return;
    updateExerciseAt(selectedExerciseIdx, (ex) => ({
      ...ex,
      starterFiles: {
        ...ex.starterFiles,
        [cleaned]: `// ${cleaned}\n`,
      },
    }));
    setSelectedFileKey(cleaned);
    setNewFileName('');
  }

  function handleDeleteStarterFile(fileKey: string) {
    if (!activeExercise || starterFileNames.length <= 1) return;
    const nextFiles = { ...activeExercise.starterFiles };
    delete nextFiles[fileKey];
    updateExerciseAt(selectedExerciseIdx, (ex) => ({
      ...ex,
      starterFiles: nextFiles,
    }));
    setSelectedFileKey(Object.keys(nextFiles)[0] || '');
  }

  function handleAddQuizQuestion() {
    const newQuiz: AdminQuizQuestion = {
      id: `qz-${Date.now()}`,
      question: 'Câu hỏi kiểm tra Active Recall mới?',
      options: ['Phương án A', 'Phương án B', 'Phương án C', 'Phương án D'],
      correctIndex: 0,
      explanation: 'Giải thích lý do đáp án đúng.',
    };
    setDraft((prev) => ({ ...prev, quizzes: [...prev.quizzes, newQuiz] }));
  }

  async function handleSaveCurrentLesson() {
    const updated: AdminLessonRecord = {
      ...draft,
      slug: draft.slug.trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-'),
      contentSource: 'ADMIN_MANAGED',
      linkedCourseIds: draft.linkedCourseIds || [],
      updatedAt: 'Vừa lưu',
    };
    setIsSaving(true);
    try {
      const saved = await onSaveLesson(updated, isNewLesson);
      if (saved) {
        setIsNewLesson(false);
        setSelectedLessonId(saved.id);
        setDraft(structuredClone(saved));
      } else {
        setIsNewLesson(false);
        setSelectedLessonId(updated.id);
      }
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="studio-layout">
      <aside className="panel-card studio-sidebar">
        <div className="panel-header">
          <h2 className="panel-title">Danh sách Bài học ({filteredLessons.length})</h2>
          <button type="button" className="btn-primary-sm" onClick={handleCreateNewLesson}>
            + Tạo mới
          </button>
        </div>

        <input
          type="search"
          className="field-input studio-lesson-search"
          placeholder="Tìm nhanh bài học theo tên, slug, chuyên đề..."
          aria-label="Tìm nhanh bài học"
          value={lessonSearch}
          onChange={(e) => setLessonSearch(e.target.value)}
        />

        <div className="studio-lesson-list">
          {filteredLessons.length === 0 ? (
            <div className="studio-lesson-empty">
              Không tìm thấy bài học phù hợp với từ khóa "{lessonSearch.trim()}".
            </div>
          ) : (
            filteredLessons.map((item) => {
              const active = !isNewLesson && item.id === draft.id;
              const linkCount = item.linkedCourseIds?.length || 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`studio-lesson-btn ${active ? 'is-active' : ''}`}
                  onClick={() => handleSelectLesson(item.id)}
                >
                  <div className="studio-lesson-top">
                    <span
                      className={`badge-pill ${linkCount > 0 ? 'is-accent' : 'is-warning'}`}
                    >
                      {linkCount > 0 ? `${linkCount} khóa ôn` : 'Chưa gắn khóa'}
                    </span>
                    <span className="cell-secondary">{item.trackLabel}</span>
                  </div>
                  <div className="studio-lesson-title">{item.title}</div>
                  <div className="cell-secondary mono-text">{item.slug}</div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      <section className="studio-editor-area">
        <div className="panel-card studio-header-bar">
          <div className="studio-header-meta">
            <div className="studio-header-badges">
              <span
                className={`badge-pill ${linkedCourseIds.length > 0 ? 'is-accent' : 'is-warning'}`}
              >
                {linkedCourseIds.length > 0
                  ? `Đang gắn ${linkedCourseIds.length} khóa ôn`
                  : 'Chưa gắn khóa ôn'}
              </span>
              <span className="cell-secondary mono-text">{draft.slug}</span>
            </div>
            <p className="panel-subtitle">
              Lưu bài học sẽ cập nhật trực tiếp nội dung và danh sách bài trong các khóa ôn đã chọn.
            </p>
          </div>

          <div className="row-actions">
            <button
              type="button"
              className="btn-primary-sm"
              onClick={() => void handleSaveCurrentLesson()}
              disabled={isSaving}
            >
              {isSaving ? 'Đang lưu...' : 'Lưu bài học'}
            </button>
          </div>
        </div>

        <div className="studio-tabs-row">
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'reading' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('reading')}
          >
            Bài đọc Markdown & Video
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'exercises' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('exercises')}
          >
            Bài tập Web IDE ({draft.exercises.length})
          </button>
          <button
            type="button"
            className={`studio-tab-btn ${activeTab === 'quizzes' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('quizzes')}
          >
            Quiz Active Recall ({draft.quizzes.length})
          </button>
        </div>

        {activeTab === 'reading' && (
          <div className="panel-card studio-panel-body">
            <div className="three-col-fields">
              <div className="field-group">
                <label className="field-label" htmlFor="lesson-title-input">
                  Tiêu đề bài học
                </label>
                <input
                  id="lesson-title-input"
                  className="field-input"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="lesson-video-status">
                  Trạng thái Video
                </label>
                <select
                  id="lesson-video-status"
                  className="field-input"
                  value={draft.videoStatus}
                  onChange={(e) =>
                    setDraft({ ...draft, videoStatus: e.target.value as VideoStatus })
                  }
                >
                  <option value="COMING_SOON">Chờ gắn video</option>
                  <option value="READY">Sẵn sàng phát video</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="lesson-video-url">
                  Video URL (Supabase / YouTube Embed)
                </label>
                <input
                  id="lesson-video-url"
                  className="field-input"
                  value={draft.videoUrl}
                  onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
                  placeholder="https://www.youtube.com/embed/..."
                />
              </div>
            </div>

            {isNewLesson && (
              <div className="three-col-fields">
                <div className="field-group">
                  <label className="field-label" htmlFor="lesson-slug-input">
                    Đường dẫn bài học (slug)
                  </label>
                  <input
                    id="lesson-slug-input"
                    className="field-input mono-text"
                    value={draft.slug}
                    onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                    placeholder="vi-du-bai-hoc-moi"
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="lesson-track-input">
                    Chuyên đề
                  </label>
                  <select
                    id="lesson-track-input"
                    className="field-input"
                    value={draft.trackLabel}
                    onChange={(e) => setDraft({ ...draft, trackLabel: e.target.value })}
                  >
                    <option value="1-frontend">1-frontend</option>
                    <option value="2-backend">2-backend</option>
                    <option value="3-database">3-database</option>
                    <option value="4-system-design">4-system-design</option>
                    <option value="5-agile-scrum">5-agile-scrum</option>
                    <option value="6-devops">6-devops</option>
                    <option value="7-ai-integration">7-ai-integration</option>
                  </select>
                </div>
              </div>
            )}

            <div className="course-link-box">
              <div className="course-link-header">
                <div>
                  <div className="field-label">Gắn bài đọc vào khóa học hệ thống</div>
                  <div className="cell-secondary">
                    Đã chọn <strong>{linkedCourseIds.length}</strong> khóa hệ thống. Khóa học doanh
                    nghiệp do doanh nghiệp tự quản lý nội dung.
                  </div>
                </div>
                <input
                  type="search"
                  className="field-input-compact course-link-search"
                  placeholder="Tìm khóa hệ thống..."
                  value={courseSearch}
                  onChange={(e) => setCourseSearch(e.target.value)}
                  aria-label="Tìm khóa hệ thống để gắn bài học"
                />
              </div>

              <div className="course-link-grid">
                {filteredCourses.map((course) => {
                  const checked = linkedCourseIds.includes(course.id);
                  return (
                    <label
                      key={course.id}
                      className={`course-link-option ${checked ? 'is-checked' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => handleToggleLinkedCourse(course.id)}
                      />
                      <div className="course-link-option-body">
                        <div className="course-link-option-title">{course.title}</div>
                        <div className="cell-secondary">
                          {course.level} ·{' '}
                          {course.publishStatus === 'PUBLISHED'
                            ? 'Đã xuất bản'
                            : course.publishStatus === 'DRAFT'
                              ? 'Bản nháp'
                              : 'Lưu trữ'}
                        </div>
                      </div>
                    </label>
                  );
                })}
                {filteredCourses.length === 0 && (
                  <div className="cell-secondary">Không tìm thấy khóa ôn phù hợp.</div>
                )}
              </div>
            </div>

            <div className="split-markdown-grid">
              <div className="markdown-pane">
                <div className="pane-header">
                  <span>Soạn thảo Markdown (Monaco Editor)</span>
                  <span className="cell-secondary mono-text">{draft.slug}.md</span>
                </div>
                <div className="studio-markdown-monaco-host">
                  <Editor
                    height="100%"
                    width="100%"
                    path={`file:///cms/${draft.slug}.md`}
                    language="markdown"
                    theme={MINERAL_DARK_THEME}
                    value={draft.markdownContent}
                    onChange={(val) => setDraft({ ...draft, markdownContent: val ?? '' })}
                    loading={<div className="monaco-loading-state">Đang nạp trình soạn thảo Monaco...</div>}
                    options={{
                      fontFamily: "'JetBrains Mono', 'Consolas', monospace",
                      fontSize: 13.5,
                      lineHeight: 22,
                      fontLigatures: false,
                      minimap: { enabled: false },
                      automaticLayout: true,
                      scrollBeyondLastLine: false,
                      wordWrap: 'on',
                      padding: { top: 10, bottom: 10 },
                      renderLineHighlight: 'line',
                      smoothScrolling: true,
                    }}
                  />
                </div>
              </div>

              <div className="markdown-pane">
                <div className="pane-header">
                  <span>Xem trước giao diện Người học</span>
                  <select
                    className="field-input-compact"
                    value={previewLevel}
                    onChange={(e) => setPreviewLevel(e.target.value as ReadingDifficultyFilter)}
                    aria-label="Lọc cấp độ xem trước"
                  >
                    {PREVIEW_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        Cấp độ: {lvl}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="markdown-preview-scroll">
                  <MarkdownRenderer blocks={parsedPreviewBlocks} hideDuplicateTopH1={false} />
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'exercises' && (
          <div className="panel-card studio-panel-body">
            <div className="exercise-selector-bar">
              <div className="exercise-pill-list">
                {draft.exercises.map((ex, idx) => (
                  <button
                    key={ex.id}
                    type="button"
                    className={`exercise-tab-pill ${selectedExerciseIdx === idx ? 'is-active' : ''}`}
                    onClick={() => {
                      setSelectedExerciseIdx(idx);
                      setSelectedFileKey(Object.keys(ex.starterFiles)[0] || '');
                    }}
                  >
                    {ex.title}
                  </button>
                ))}
              </div>
              <button type="button" className="btn-secondary-sm" onClick={handleAddExercise}>
                + Thêm bài tập IDE
              </button>
            </div>

            {activeExercise ? (
              <div className="admin-section-stack">
                <div className="two-col-fields">
                  <div className="field-group">
                    <label className="field-label" htmlFor="ex-title-input">
                      Tên bài tập Web IDE
                    </label>
                    <input
                      id="ex-title-input"
                      className="field-input"
                      value={activeExercise.title}
                      onChange={(e) =>
                        updateExerciseAt(selectedExerciseIdx, (ex) => ({
                          ...ex,
                          title: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label className="field-label" htmlFor="ex-engine-select">
                      Engine thực thi
                    </label>
                    <select
                      id="ex-engine-select"
                      className="field-input"
                      value={activeExercise.engine}
                      onChange={(e) =>
                        updateExerciseAt(selectedExerciseIdx, (ex) => ({
                          ...ex,
                          engine: e.target.value as ExecutionEngine,
                        }))
                      }
                    >
                      <option value="JUDGE0_EXECUTION">
                        Trình biên dịch Code (Java / TS / JS / SQL)
                      </option>
                      <option value="DEVOPS_PTY_SANDBOX">
                        Terminal thực hành Linux & Docker
                      </option>
                    </select>
                  </div>
                </div>

                {activeExercise.engine === 'JUDGE0_EXECUTION' ? (
                  <div className="field-group">
                    <label className="field-label" htmlFor="ex-judge0-lang">
                      Ngôn ngữ Judge0 mặc định
                    </label>
                    <select
                      id="ex-judge0-lang"
                      className="field-input"
                      value={activeExercise.judge0LanguageId || 62}
                      onChange={(e) =>
                        updateExerciseAt(selectedExerciseIdx, (ex) => ({
                          ...ex,
                          judge0LanguageId: Number(e.target.value),
                        }))
                      }
                    >
                      {JUDGE0_LANGUAGES.map((lang) => (
                        <option key={lang.id} value={lang.id}>
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="field-group">
                    <label className="field-label" htmlFor="ex-verify-cmd">
                      Lệnh Verification Script (docker exec)
                    </label>
                    <input
                      id="ex-verify-cmd"
                      className="field-input mono-text"
                      value={activeExercise.verificationCommand || ''}
                      onChange={(e) =>
                        updateExerciseAt(selectedExerciseIdx, (ex) => ({
                          ...ex,
                          verificationCommand: e.target.value,
                        }))
                      }
                      placeholder="hadolint Dockerfile && docker build -t app-test ."
                    />
                  </div>
                )}

                <div className="field-group">
                  <label className="field-label" htmlFor="ex-prompt-input">
                    Đề bài hướng dẫn
                  </label>
                  <textarea
                    id="ex-prompt-input"
                    rows={2}
                    className="field-textarea"
                    value={activeExercise.prompt}
                    onChange={(e) =>
                      updateExerciseAt(selectedExerciseIdx, (ex) => ({
                        ...ex,
                        prompt: e.target.value,
                      }))
                    }
                  />
                </div>

                <div className="starter-files-box">
                  <div className="pane-header">
                    <span>Tệp mã nguồn khởi tạo (starterFiles)</span>
                    <div className="inline-add-row">
                      <input
                        type="text"
                        className="field-input-compact mono-text"
                        value={newFileName}
                        onChange={(e) => setNewFileName(e.target.value)}
                        placeholder="Ví dụ: src/Service.java"
                      />
                      <button
                        type="button"
                        className="btn-secondary-sm"
                        onClick={handleAddStarterFile}
                      >
                        + Thêm file
                      </button>
                    </div>
                  </div>

                  <div className="starter-file-tabs">
                    {starterFileNames.map((fileKey) => (
                      <div key={fileKey} className="starter-file-tab-group">
                        <button
                          type="button"
                          className={`starter-file-tab ${
                            selectedFileKey === fileKey ? 'is-active' : ''
                          }`}
                          onClick={() => setSelectedFileKey(fileKey)}
                        >
                          {fileKey}
                        </button>
                        {starterFileNames.length > 1 && (
                          <button
                            type="button"
                            className="starter-file-del"
                            onClick={() => handleDeleteStarterFile(fileKey)}
                            aria-label={`Xóa file ${fileKey}`}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {selectedFileKey && activeExercise.starterFiles[selectedFileKey] !== undefined && (
                    <div className="studio-monaco-ide-host">
                      <IdeCodeEditor
                        lessonSlug={`admin-cms-${draft.slug}`}
                        activeFile={selectedFileKey}
                        code={activeExercise.starterFiles[selectedFileKey]}
                        judge0LanguageId={
                          activeExercise.engine === 'DEVOPS_PTY_SANDBOX'
                            ? 46
                            : activeExercise.judge0LanguageId || 62
                        }
                        workspaceFiles={activeExercise.starterFiles}
                        onChangeCode={(nextCode) =>
                          updateExerciseAt(selectedExerciseIdx, (ex) => ({
                            ...ex,
                            starterFiles: {
                              ...ex.starterFiles,
                              [selectedFileKey]: nextCode,
                            },
                          }))
                        }
                        onSaveFile={() => void handleSaveCurrentLesson()}
                      />
                    </div>
                  )}
                </div>

                <div className="field-group">
                  <div className="field-label">Auto-Grader Checklist</div>
                  <div className="outcomes-list">
                    {activeExercise.checklist.map((item, cIdx) => (
                      <div key={cIdx} className="outcome-row">
                        <input
                          type="text"
                          className="field-input-compact"
                          value={item}
                          onChange={(e) =>
                            updateExerciseAt(selectedExerciseIdx, (ex) => ({
                              ...ex,
                              checklist: ex.checklist.map((c, i) =>
                                i === cIdx ? e.target.value : c
                              ),
                            }))
                          }
                        />
                        <button
                          type="button"
                          className="btn-ghost-sm"
                          onClick={() =>
                            updateExerciseAt(selectedExerciseIdx, (ex) => ({
                              ...ex,
                              checklist: ex.checklist.filter((_, i) => i !== cIdx),
                            }))
                          }
                        >
                          Xóa
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="inline-add-row">
                    <input
                      type="text"
                      className="field-input"
                      value={newChecklistText}
                      onChange={(e) => setNewChecklistText(e.target.value)}
                      placeholder="Thêm tiêu chí chấm điểm tự động..."
                    />
                    <button
                      type="button"
                      className="btn-secondary-sm"
                      onClick={() => {
                        if (!newChecklistText.trim()) return;
                        updateExerciseAt(selectedExerciseIdx, (ex) => ({
                          ...ex,
                          checklist: [...ex.checklist, newChecklistText.trim()],
                        }));
                        setNewChecklistText('');
                      }}
                    >
                      + Thêm tiêu chí
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="empty-state-box">
                Bài học này chưa có bài tập Web IDE. Nhấn "+ Thêm bài tập IDE" để khởi tạo.
              </div>
            )}
          </div>
        )}

        {activeTab === 'quizzes' && (
          <div className="panel-card studio-panel-body">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">Ngân hàng Câu hỏi Active Recall</h3>
                <p className="panel-subtitle">
                  Hiển thị ngay cuối trang Bài đọc để học viên tự kiểm tra kiến thức vừa học.
                </p>
              </div>
              <button type="button" className="btn-secondary-sm" onClick={handleAddQuizQuestion}>
                + Thêm câu hỏi Quiz
              </button>
            </div>

            <div className="quiz-builder-list">
              {draft.quizzes.map((qz, qIdx) => (
                <article key={qz.id} className="quiz-builder-card">
                  <div className="quiz-builder-top">
                    <span className="badge-pill is-info">Câu hỏi {qIdx + 1}</span>
                    <button
                      type="button"
                      className="btn-danger-sm"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          quizzes: prev.quizzes.filter((_, i) => i !== qIdx),
                        }))
                      }
                    >
                      Xóa câu
                    </button>
                  </div>

                  <div className="field-group">
                    <label className="field-label">Nội dung câu hỏi</label>
                    <input
                      type="text"
                      className="field-input"
                      value={qz.question}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          quizzes: prev.quizzes.map((item, i) =>
                            i === qIdx ? { ...item, question: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>

                  <div className="quiz-options-grid">
                    {qz.options.map((opt, oIdx) => (
                      <div key={oIdx} className="quiz-option-row">
                        <input
                          type="radio"
                          name={`quiz-correct-${qz.id}`}
                          checked={qz.correctIndex === oIdx}
                          onChange={() =>
                            setDraft((prev) => ({
                              ...prev,
                              quizzes: prev.quizzes.map((item, i) =>
                                i === qIdx ? { ...item, correctIndex: oIdx } : item
                              ),
                            }))
                          }
                          aria-label={`Đáp án đúng phương án ${oIdx + 1}`}
                        />
                        <input
                          type="text"
                          className="field-input"
                          value={opt}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              quizzes: prev.quizzes.map((item, i) =>
                                i === qIdx
                                  ? {
                                      ...item,
                                      options: item.options.map((o, idx) =>
                                        idx === oIdx ? e.target.value : o
                                      ),
                                    }
                                  : item
                              ),
                            }))
                          }
                        />
                      </div>
                    ))}
                  </div>

                  <div className="field-group">
                    <label className="field-label">Giải thích đáp án</label>
                    <input
                      type="text"
                      className="field-input"
                      value={qz.explanation}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          quizzes: prev.quizzes.map((item, i) =>
                            i === qIdx ? { ...item, explanation: e.target.value } : item
                          ),
                        }))
                      }
                    />
                  </div>
                </article>
              ))}
              {draft.quizzes.length === 0 && (
                <div className="empty-state-box">
                  Chưa có câu hỏi trắc nghiệm nào cho bài học này.
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
