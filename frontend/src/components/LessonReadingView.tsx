import React, { useMemo, useState } from 'react';
import type { CourseStepNode, StudyCourse } from '../data/demoData';
import type { LessonDetailDto, StudyNoteDto } from '../types/api';
import { highlightCodeToHtml } from '../utils/syntaxHighlighter';

export type ReadingLevelFilter = 'Tất cả' | 'Beginner' | 'Intermediate' | 'Advanced' | 'Expert';

interface LessonReadingViewProps {
  course: StudyCourse;
  step: CourseStepNode;
  lesson: LessonDetailDto;
  isCompleted: boolean;
  nextExerciseStep: CourseStepNode | null;
  levelFilter: ReadingLevelFilter;
  onLevelFilterChange: (lvl: ReadingLevelFilter) => void;
  selectedQuizAnswers: Record<string, number>;
  onSelectQuizAnswer: (quizId: string, optionIdx: number) => void;
  notes: StudyNoteDto[];
  noteInput: string;
  onNoteInputChange: (val: string) => void;
  onAddNote: (e: React.FormEvent) => void;
  videoUrlInput: string;
  onVideoUrlInputChange: (val: string) => void;
  onSaveVideoSource: (e: React.FormEvent) => void;
  onToggleCompleted: () => void;
  onOpenExercise: (step: CourseStepNode) => void;
  onSyncKnowledgeBase: () => void;
}

const READING_LEVELS: ReadingLevelFilter[] = [
  'Tất cả',
  'Beginner',
  'Intermediate',
  'Advanced',
  'Expert',
];

export function LessonReadingView({
  course,
  step,
  lesson,
  isCompleted,
  nextExerciseStep,
  levelFilter,
  onLevelFilterChange,
  selectedQuizAnswers,
  onSelectQuizAnswer,
  notes,
  noteInput,
  onNoteInputChange,
  onAddNote,
  videoUrlInput,
  onVideoUrlInputChange,
  onSaveVideoSource,
  onToggleCompleted,
  onOpenExercise,
  onSyncKnowledgeBase,
}: LessonReadingViewProps) {
  const [showVideoForm, setShowVideoForm] = useState<boolean>(false);

  const markdownBlocks = useMemo(() => {
    const blocks = lesson.readingMarkdown.split('\n\n');
    if (levelFilter === 'Tất cả') return blocks;
    const needle = levelFilter.toLowerCase();
    const matchedSectionStart = blocks.findIndex(
      (b) => b.startsWith('#') && b.toLowerCase().includes(needle)
    );
    if (matchedSectionStart === -1) return blocks;
    return [blocks[0], ...blocks.slice(matchedSectionStart)];
  }, [lesson.readingMarkdown, levelFilter]);

  return (
    <div className="reading-page-scroll">
      {/* Top Video Slot: Ready embed or clean COMING_SOON placeholder */}
      <section className="reading-video-stage" aria-label="Video bài giảng">
        {lesson.videoStatus === 'READY' && lesson.videoUrl ? (
          <div className="reading-video-embed-wrap">
            <iframe
              title={step.title}
              src={lesson.videoUrl}
              className="reading-video-iframe"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="reading-video-placeholder">
            <div className="reading-video-copy">
              <h2 className="reading-video-title">Video bài giảng (sẽ bổ sung sau)</h2>
              <p className="reading-video-desc">
                Bài đọc lý thuyết bên dưới đã sẵn sàng từ Knowledge Base. Khi bạn quay hoặc tải video lên YouTube / Supabase Storage, hãy gắn URL vào đây để phát trực tiếp.
              </p>
              <div className="reading-video-actions">
                <button
                  type="button"
                  className="btn-secondary-surface"
                  onClick={() => setShowVideoForm((v) => !v)}
                >
                  {showVideoForm ? 'Đóng khung gắn URL' : 'Gắn liên kết video'}
                </button>
              </div>
            </div>

            {showVideoForm && (
              <form
                onSubmit={(e) => {
                  onSaveVideoSource(e);
                  setShowVideoForm(false);
                }}
                className="reading-video-form"
              >
                <label htmlFor="reading-video-url" className="visually-hidden">
                  URL video bài giảng
                </label>
                <input
                  id="reading-video-url"
                  type="url"
                  className="studio-input"
                  value={videoUrlInput}
                  onChange={(e) => onVideoUrlInputChange(e.target.value)}
                  placeholder="https://www.youtube.com/embed/... hoặc Supabase Storage URL"
                />
                <button type="submit" className="btn-primary-cobalt">
                  Lưu nguồn video
                </button>
              </form>
            )}
          </div>
        )}
      </section>

      {/* Main Editorial Reading Body */}
      <div className="reading-content-body">
        <header className="reading-header-row">
          <div className="reading-header-main">
            <div className="reading-breadcrumb">
              {course.title} · {step.lessonItem.chapterTitle}
            </div>
            <h1 className="reading-page-title">
              {step.stepNumberLabel} {step.lessonItem.title}
            </h1>
            <div className="kb-source-line">
              <span>Tài liệu nguồn:</span>
              <code>{lesson.sourcePath}</code>
            </div>
          </div>

          <div className="reading-header-actions">
            <button
              type="button"
              className="btn-secondary-surface"
              onClick={onToggleCompleted}
            >
              {isCompleted ? '✓ Đã đọc xong' : 'Đánh dấu đã đọc'}
            </button>
            {nextExerciseStep && (
              <button
                type="button"
                className="btn-primary-cobalt"
                onClick={() => onOpenExercise(nextExerciseStep)}
              >
                Làm bài tập IDE ({nextExerciseStep.stepNumberLabel}) →
              </button>
            )}
          </div>
        </header>

        <div className="level-filter-wrap">
          <div
            className="segmented-row segmented-compact"
            role="radiogroup"
            aria-label="Lọc cấp độ đọc Knowledge Base"
          >
            {READING_LEVELS.map((lvl) => (
              <button
                key={lvl}
                type="button"
                role="radio"
                aria-checked={levelFilter === lvl}
                className={`segmented-item ${levelFilter === lvl ? 'active' : ''}`}
                onClick={() => onLevelFilterChange(lvl)}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>

        <article className="markdown-view">
          {markdownBlocks.map((block, i) => {
            if (block.startsWith('# ')) {
              return <h1 key={i}>{block.slice(2)}</h1>;
            }
            if (block.startsWith('## ')) {
              return <h2 key={i}>{block.slice(3)}</h2>;
            }
            if (block.startsWith('### ')) {
              return <h3 key={i}>{block.slice(4)}</h3>;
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
          <section className="section-block reading-section-divider">
            <h2 className="panel-heading">Kiểm tra nhanh (Active Recall)</h2>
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
                          onClick={() => onSelectQuizAnswer(q.id, idx)}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {picked !== undefined && (
                    <div className="quiz-explanation">{q.explanation}</div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        <section className="section-block reading-section-divider">
          <h2 className="panel-heading">Ghi chú cá nhân ({notes.length})</h2>
          <p className="panel-lead">
            Lưu lại điểm cần nhớ cho bài {step.lessonItem.title}, đồng bộ theo tài khoản người học.
          </p>
          <form onSubmit={onAddNote} className="inline-form-row">
            <label htmlFor="reading-note-input" className="visually-hidden">
              Ghi chú bài học
            </label>
            <input
              id="reading-note-input"
              type="text"
              className="studio-input"
              value={noteInput}
              onChange={(e) => onNoteInputChange(e.target.value)}
              placeholder="Nhập ghi chú quan trọng cho bài đọc này..."
            />
            <button type="submit" className="btn-primary-cobalt">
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
        </section>

        <div className="reading-sync-row">
          <button
            type="button"
            className="btn-secondary-surface"
            onClick={onSyncKnowledgeBase}
          >
            Đồng bộ lại thư mục Knowledge Base
          </button>
          {nextExerciseStep && (
            <button
              type="button"
              className="btn-primary-cobalt"
              onClick={() => onOpenExercise(nextExerciseStep)}
            >
              Chuyển sang {nextExerciseStep.title} →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
