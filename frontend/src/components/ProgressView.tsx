import React, { useState } from 'react';
import type { InterviewHistoryItem, SkillTrackStat } from '../data/demoData';
import type { FlashcardDto } from '../types/api';

interface ProgressViewProps {
  skillStats: SkillTrackStat[];
  flashcards: FlashcardDto[];
  interviewHistory: InterviewHistoryItem[];
  passedExercisesCount?: number;
  dueFlashcardsCount?: number;
  onRateFlashcard: (cardId: string, rating: 'again' | 'hard' | 'good' | 'easy') => void;
  onOpenKbLesson: (lessonSlug: string) => void;
}

export function ProgressView({
  skillStats,
  flashcards,
  interviewHistory,
  passedExercisesCount = 0,
  dueFlashcardsCount,
  onRateFlashcard,
  onOpenKbLesson,
}: ProgressViewProps) {
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const completedLessons = skillStats.reduce((sum, s) => sum + s.completedLessons, 0);
  const totalLessons = skillStats.reduce((sum, s) => sum + s.totalLessons, 0);
  const avgInterviewScore = interviewHistory.length
    ? Math.round(
        interviewHistory.reduce((sum, item) => sum + item.score, 0) / interviewHistory.length
      )
    : 0;

  // Tính tọa độ biểu đồ Radar 7 trục cho 7 chuyên đề Knowledge Base
  const center = 150;
  const radius = 104;
  const count = skillStats.length;

  function pointAt(index: number, ratio: number): [number, number] {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    return [center + Math.cos(angle) * radius * ratio, center + Math.sin(angle) * radius * ratio];
  }

  const gridRings = [0.25, 0.5, 0.75, 1];
  const radarPolygonPoints = skillStats
    .map((stat, idx) => {
      const [x, y] = pointAt(idx, stat.mastery / 100);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <main className="studio-page-container">
      <div className="studio-page-header">
        <div>
          <h1 className="page-display-title">Tiến độ ôn tập và kỹ năng</h1>
          <p className="page-lead">
            Theo dõi mức độ nắm vững 7 chuyên đề Knowledge Base, lịch ôn thẻ ghi nhớ SM-2 và điểm phỏng vấn AI.
          </p>
        </div>
      </div>

      <section className="kpi-strip" aria-label="Chỉ số học tập tổng hợp">
        <div className="kpi-cell">
          <div className="kpi-label">Bài học Knowledge Base</div>
          <div className="kpi-value">
            {completedLessons}/{totalLessons}
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Bài học đạt chuẩn / đã chấm</div>
          <div className="kpi-value">{passedExercisesCount}/{totalLessons}</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Điểm phỏng vấn trung bình</div>
          <div className="kpi-value">{avgInterviewScore}/100</div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-label">Thẻ SM-2 cần ôn / tổng</div>
          <div className="kpi-value">
            {dueFlashcardsCount !== undefined ? dueFlashcardsCount : flashcards.length}/{flashcards.length}
          </div>
        </div>
      </section>

      <div className="progress-two-col">
        <section className="progress-section">
          <h2 className="panel-heading">Bản đồ năng lực 7 chuyên đề</h2>
          <div className="radar-box">
            <svg viewBox="0 0 300 300" className="skill-radar-svg" role="img" aria-label="Biểu đồ năng lực 7 chuyên đề">
              {gridRings.map((ring) => {
                const pts = skillStats
                  .map((_, i) => {
                    const [x, y] = pointAt(i, ring);
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(' ');
                return (
                  <polygon
                    key={ring}
                    points={pts}
                    fill="none"
                    stroke="rgba(148, 163, 184, 0.18)"
                    strokeWidth="1"
                  />
                );
              })}

              {skillStats.map((_, i) => {
                const [x, y] = pointAt(i, 1);
                return (
                  <line
                    key={i}
                    x1={center}
                    y1={center}
                    x2={x}
                    y2={y}
                    stroke="rgba(148, 163, 184, 0.18)"
                    strokeWidth="1"
                  />
                );
              })}

              <polygon
                points={radarPolygonPoints}
                fill="rgba(37, 99, 235, 0.24)"
                stroke="#3b82f6"
                strokeWidth="2"
              />

              {skillStats.map((stat, i) => {
                const [lx, ly] = pointAt(i, 1.2);
                const [px, py] = pointAt(i, stat.mastery / 100);
                return (
                  <g key={stat.slug}>
                    <circle cx={px} cy={py} r="3.5" fill="#60a5fa" />
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#94a3b8"
                      fontSize="13"
                      fontWeight="600"
                    >
                      {stat.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="hairline-list">
            {skillStats.map((stat) => (
              <div key={stat.slug} className="skill-stat-row">
                <div>
                  <div className="table-primary">{stat.label}</div>
                  <div className="table-secondary">
                    Đã ôn {stat.completedLessons}/{stat.totalLessons} tài liệu
                  </div>
                </div>
                <div className="skill-stat-right">
                  <span className="tabular-val">{stat.mastery}%</span>
                  <button
                    type="button"
                    className="btn-text-action"
                    onClick={() => onOpenKbLesson(stat.lessonSlug)}
                  >
                    Ôn lại
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="progress-section">
          <h2 className="panel-heading">Hàng đợi ôn tập SM-2 Flashcards</h2>
          <p className="panel-lead">
            Nhấn vào thẻ để xem đáp án, sau đó đánh giá mức độ nhớ để hệ thống tính lại chu kỳ lặp lại.
          </p>

          <div className="hairline-list">
            {flashcards.map((fc) => {
              const revealed = Boolean(revealedIds[fc.id]);
              return (
                <article key={fc.id} className="flashcard-row">
                  <div className="flashcard-meta-line">
                    <span>Bài: {fc.lessonSlug}</span>
                    <span className="tabular-val">
                      Chu kỳ: {fc.intervalDays} ngày
                      {typeof fc.easinessFactor === 'number'
                        ? ` · EF ${fc.easinessFactor.toFixed(2)}`
                        : ''}
                      {fc.nextReviewDate ? ` · Ôn ${fc.nextReviewDate}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="flashcard-question-btn"
                    onClick={() =>
                      setRevealedIds((prev) => ({ ...prev, [fc.id]: !prev[fc.id] }))
                    }
                  >
                    {fc.frontQuestion}
                  </button>

                  {revealed ? (
                    <div className="flashcard-answer-block">
                      <p className="flashcard-answer-text">{fc.backAnswer}</p>
                      <div className="sm2-rating-row">
                        <button
                          type="button"
                          className="btn-text-action"
                          onClick={() => onRateFlashcard(fc.id, 'again')}
                        >
                          Quên (1 ngày)
                        </button>
                        <button
                          type="button"
                          className="btn-text-action"
                          onClick={() => onRateFlashcard(fc.id, 'hard')}
                        >
                          Khó
                        </button>
                        <button
                          type="button"
                          className="btn-secondary-surface"
                          onClick={() => onRateFlashcard(fc.id, 'good')}
                        >
                          Nhớ tốt
                        </button>
                        <button
                          type="button"
                          className="btn-primary-cobalt btn-sm-inline"
                          onClick={() => onRateFlashcard(fc.id, 'easy')}
                        >
                          Rất dễ
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flashcard-hint-line">Nhấn vào câu hỏi để lật đáp án</div>
                  )}
                </article>
              );
            })}
          </div>

          <div className="section-block">
            <h2 className="panel-heading">Lịch sử phỏng vấn AI gần đây</h2>
            <div className="hairline-list">
              {interviewHistory.map((item) => (
                <div key={item.id} className="history-row">
                  <div>
                    <div className="table-primary">{item.title}</div>
                    <div className="table-secondary">
                      {item.mode} · {item.level} · {item.dateLabel}
                    </div>
                  </div>
                  <div className="history-score-col">
                    <span className="tabular-val">{item.score}/100</span>
                    <span className="table-secondary">{item.recommendation}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
