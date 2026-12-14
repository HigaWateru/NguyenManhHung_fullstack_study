import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  generateAiFollowUp,
  generateStructuredScorecard,
  type InterviewModeKind,
  type Judge0RunReport,
  type QuestionBankPack,
  type StructuredScorecard,
  type TargetLevelKind,
} from '../data/demoData';
import type { FlashcardDto, TrackDto } from '../types/api';

interface ChatMessageItem {
  id: string;
  role: 'assistant' | 'user' | 'tool';
  content: string;
  citationSlug?: string;
  citationLabel?: string;
}

interface InterviewPanelProps {
  tracks: TrackDto[];
  activePack: QuestionBankPack | null;
  onClearActivePack: () => void;
  onRunJudge0: () => Promise<Judge0RunReport>;
  lastJudge0Report: Judge0RunReport | null;
  onOpenKbLesson: (lessonSlug: string) => void;
  onAddFlashcards: (cards: FlashcardDto[]) => void;
  onApplyToCompany: (pack: QuestionBankPack, scorecard: StructuredScorecard, tabSwitches: number) => void;
  onRecordHistory: (entry: {
    title: string;
    mode: string;
    level: TargetLevelKind;
    score: number;
    recommendation: string;
  }) => void;
}

const LEVEL_OPTIONS: TargetLevelKind[] = ['Fresher', 'Junior', 'Middle', 'Senior'];
const MODE_OPTIONS: Array<{ value: InterviewModeKind; label: string }> = [
  { value: 'THEORY_QA', label: 'Lý thuyết' },
  { value: 'LIVE_CODING', label: 'Live Coding' },
  { value: 'SYSTEM_DESIGN', label: 'System Design' },
  { value: 'MIXED_FULL_LOOP', label: 'Tổng hợp' },
];

export function InterviewPanel({
  tracks,
  activePack,
  onClearActivePack,
  onRunJudge0,
  lastJudge0Report,
  onOpenKbLesson,
  onAddFlashcards,
  onApplyToCompany,
  onRecordHistory,
}: InterviewPanelProps) {
  const [stage, setStage] = useState<'setup' | 'active' | 'scorecard'>('setup');
  const [selectedTrack, setSelectedTrack] = useState<string>('2-backend');
  const [level, setLevel] = useState<TargetLevelKind>('Middle');
  const [mode, setMode] = useState<InterviewModeKind>('MIXED_FULL_LOOP');

  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [draft, setDraft] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [streamingText, setStreamingText] = useState<string>('');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(30 * 60);
  const [tabSwitches, setTabSwitches] = useState<number>(0);
  const [scorecard, setScorecard] = useState<StructuredScorecard | null>(null);
  const [flashcardsSynced, setFlashcardsSynced] = useState<boolean>(false);
  const [appliedCompany, setAppliedCompany] = useState<boolean>(false);
  const [latestSessionJudge0, setLatestSessionJudge0] = useState<Judge0RunReport | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const streamTimerRef = useRef<number | null>(null);

  // Tự động mở phòng phỏng vấn khi người dùng chọn một bộ đề từ Ngân hàng đề
  useEffect(() => {
    if (!activePack) return;
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setSelectedTrack(activePack.trackSlug);
    setLevel(activePack.targetLevel);
    setMode(activePack.mode);
    setRemainingSeconds(activePack.timeLimitMinutes * 60);
    setTabSwitches(0);
    setScorecard(null);
    setFlashcardsSynced(false);
    setAppliedCompany(false);
    setLatestSessionJudge0(null);
    setIsStreaming(false);
    setStreamingText('');
    setMessages([
      {
        id: `ai-pack-${Date.now()}`,
        role: 'assistant',
        content: activePack.initialQuestion,
        citationSlug: activePack.lessonSlug,
        citationLabel: activePack.citationLabel,
      },
    ]);
    setStage('active');
  }, [activePack]);

  // Đồng hồ đếm ngược phiên phỏng vấn & đếm số lần chuyển tab ở Strict Mode
  useEffect(() => {
    if (stage !== 'active') return;
    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    function handleVisibility() {
      if (document.hidden) {
        setTabSwitches((count) => count + 1);
      }
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [stage]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText]);

  useEffect(() => {
    return () => {
      if (streamTimerRef.current) {
        window.clearInterval(streamTimerRef.current);
      }
    };
  }, []);

  const userTurnCount = useMemo(
    () => messages.filter((m) => m.role === 'user').length,
    [messages]
  );

  function streamAssistantReply(
    fullReply: string,
    citationSlug?: string,
    citationLabel?: string
  ) {
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
    }
    setIsStreaming(true);
    setStreamingText('');
    const words = fullReply.split(' ');
    let cursor = 0;

    streamTimerRef.current = window.setInterval(() => {
      cursor += 3;
      if (cursor >= words.length) {
        if (streamTimerRef.current) {
          window.clearInterval(streamTimerRef.current);
          streamTimerRef.current = null;
        }
        setIsStreaming(false);
        setStreamingText('');
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            content: fullReply,
            citationSlug,
            citationLabel,
          },
        ]);
      } else {
        setStreamingText(words.slice(0, cursor).join(' '));
      }
    }, 35);
  }

  function handleStartFreeInterview() {
    onClearActivePack();
    const trackMeta = tracks.find((t) => t.slug === selectedTrack);
    const introSlug = selectedTrack === '1-frontend' ? 'react-core' : 'spring-boot-microservices';
    const opener =
      mode === 'LIVE_CODING'
        ? `Chào bạn, chúng ta bắt đầu phiên Live Coding cấp độ ${level} cho chuyên đề ${trackMeta?.title || selectedTrack}. Hãy xem lại đoạn code ở Web IDE bên phải, giải thích luồng xử lý và tối ưu edge cases rồi nhấn "Nhờ AI chấm code IDE".`
        : `Chào bạn, chúng ta bắt đầu phiên phỏng vấn ${MODE_OPTIONS.find((m) => m.value === mode)?.label} cấp độ ${level}. Câu hỏi đầu tiên về ${trackMeta?.title || selectedTrack}: Khi thiết kế hệ thống chịu tải cao và phụ thuộc lẫn nhau, bạn áp dụng những cơ chế nào để ngăn lỗi dây chuyền?`;

    setRemainingSeconds(30 * 60);
    setTabSwitches(0);
    setScorecard(null);
    setFlashcardsSynced(false);
    setAppliedCompany(false);
    setLatestSessionJudge0(null);
    setMessages([
      {
        id: `ai-init-${Date.now()}`,
        role: 'assistant',
        content: opener,
        citationSlug: introSlug,
        citationLabel:
          introSlug === 'react-core'
            ? '1-Frontend/React-Core.md'
            : '2-Backend/Spring-Boot-Microservices.md',
      },
    ]);
    setStage('active');
  }

  function handleSendAnswer(e: React.FormEvent) {
    e.preventDefault();
    const text = draft.trim();
    if (!text || isStreaming) return;

    setDraft('');
    setMessages((prev) => [
      ...prev,
      { id: `usr-${Date.now()}`, role: 'user', content: text },
    ]);

    const followUp = generateAiFollowUp({
      trackSlug: selectedTrack,
      level,
      mode,
      turnCount: userTurnCount,
      userAnswer: text,
      judge0Report: null,
    });
    streamAssistantReply(followUp.reply, followUp.citationSlug, followUp.citationLabel);
  }

  function handleAskHint() {
    if (isStreaming) return;
    streamAssistantReply(
      'Gợi ý: Hãy tách rõ 3 lớp xử lý gồm Timeout chặn request treo, Circuit Breaker tự ngắt khi tỷ lệ lỗi vượt ngưỡng và Fallback trả dữ liệu an toàn từ cache.',
      selectedTrack === '1-frontend' ? 'react-core' : 'spring-boot-microservices',
      selectedTrack === '1-frontend'
        ? '1-Frontend/React-Core.md'
        : '2-Backend/Spring-Boot-Microservices.md'
    );
  }

  async function handleAiReviewIdeCode() {
    if (isStreaming) return;
    const report = await onRunJudge0();
    setLatestSessionJudge0(report);

    setMessages((prev) => [
      ...prev,
      {
        id: `tool-${Date.now()}`,
        role: 'tool',
        content: `@Tool read_workspace_files + execute_code_with_judge0 -> ${report.statusLabel} (${report.passedCases}/${report.totalCases} tests, ${report.timeMs}ms, ${Math.round(report.memoryKb / 1024)}MB)`,
      },
    ]);

    const followUp = generateAiFollowUp({
      trackSlug: selectedTrack,
      level,
      mode,
      turnCount: userTurnCount,
      userAnswer: '',
      judge0Report: report,
    });
    streamAssistantReply(followUp.reply, followUp.citationSlug, followUp.citationLabel);
  }

  function handleFinishSession() {
    if (streamTimerRef.current) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    setIsStreaming(false);
    setStreamingText('');

    const generated = generateStructuredScorecard({
      turnCount: userTurnCount,
      judge0Report: latestSessionJudge0 ?? lastJudge0Report,
      trackSlug: selectedTrack,
    });
    setScorecard(generated);
    setStage('scorecard');
    onRecordHistory({
      title: activePack ? activePack.title : `Phỏng vấn ${selectedTrack}`,
      mode: MODE_OPTIONS.find((m) => m.value === mode)?.label || mode,
      level,
      score: generated.overallScore,
      recommendation: generated.recommendation,
    });
  }

  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');

  if (stage === 'setup') {
    return (
      <div className="panel-body-scroll">
        <div className="interview-setup">
          <h2 className="panel-heading">Phỏng vấn kỹ thuật với AI</h2>
          <p className="panel-lead">
            AI truy xuất trực tiếp kiến thức từ Knowledge Base qua RAG và kiểm tra code thực tế trên Web IDE bằng Judge0.
          </p>

          <div className="form-group">
            <label htmlFor="ai-track-select" className="field-label">
              Chuyên đề Knowledge Base
            </label>
            <select
              id="ai-track-select"
              className="studio-select"
              value={selectedTrack}
              onChange={(e) => setSelectedTrack(e.target.value)}
            >
              {tracks.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <span className="field-label">Cấp độ ứng viên</span>
            <div className="segmented-row" role="radiogroup" aria-label="Cấp độ phỏng vấn">
              {LEVEL_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  role="radio"
                  aria-checked={level === item}
                  className={`segmented-item ${level === item ? 'active' : ''}`}
                  onClick={() => setLevel(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <span className="field-label">Hình thức phỏng vấn</span>
            <div className="segmented-row" role="radiogroup" aria-label="Hình thức phỏng vấn">
              {MODE_OPTIONS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  role="radio"
                  aria-checked={mode === item.value}
                  className={`segmented-item ${mode === item.value ? 'active' : ''}`}
                  onClick={() => setMode(item.value)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="btn-primary-cobalt" onClick={handleStartFreeInterview}>
            Bắt đầu phiên phỏng vấn
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'scorecard' && scorecard) {
    const canOptInApply =
      activePack &&
      activePack.visibility === 'PUBLIC_CHALLENGE' &&
      scorecard.overallScore >= activePack.passingScore;

    return (
      <div className="panel-body-scroll">
        <div className="scorecard-view">
          <div className="scorecard-summary-row">
            <div>
              <h2 className="panel-heading">Bảng điểm Rubric</h2>
              <p className="panel-lead">
                {activePack ? activePack.title : `Chuyên đề ${selectedTrack}`} ({level})
              </p>
            </div>
            <div className="scorecard-total-block">
              <span className="scorecard-number">{scorecard.overallScore}/100</span>
              <span className="scorecard-rec">{scorecard.recommendation}</span>
            </div>
          </div>

          <div className="hairline-list">
            {scorecard.rubric.map((item) => (
              <div key={item.name} className="rubric-row">
                <div className="rubric-row-head">
                  <span>{item.name}</span>
                  <span className="tabular-val">
                    {item.score}/{item.maxScore}
                  </span>
                </div>
                <div className="rubric-bar-track">
                  <div
                    className="rubric-bar-fill"
                    style={{ width: `${(item.score / item.maxScore) * 100}%` }}
                  />
                </div>
                <p className="rubric-comment">{item.comment}</p>
              </div>
            ))}
          </div>

          <div className="section-block">
            <h3 className="subheading">Kiến thức cần ôn lại (Knowledge Gaps)</h3>
            <div className="hairline-list">
              {scorecard.knowledgeGaps.map((gap) => (
                <div key={gap.topic} className="gap-row">
                  <div>
                    <div className="gap-title">{gap.topic}</div>
                    <div className="gap-advice">{gap.advice}</div>
                  </div>
                  <button
                    type="button"
                    className="btn-text-action"
                    onClick={() => onOpenKbLesson(gap.lessonSlug)}
                  >
                    Mở bài KB
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="scorecard-actions">
            <button
              type="button"
              className="btn-secondary-surface"
              disabled={flashcardsSynced}
              onClick={() => {
                onAddFlashcards(scorecard.weakFlashcards);
                setFlashcardsSynced(true);
              }}
            >
              {flashcardsSynced
                ? 'Đã thêm 2 thẻ vào SM-2 Flashcards'
                : 'Thêm câu yếu vào Flashcards SM-2'}
            </button>

            {canOptInApply && (
              <button
                type="button"
                className="btn-primary-cobalt"
                disabled={appliedCompany}
                onClick={() => {
                  onApplyToCompany(activePack, scorecard, tabSwitches);
                  setAppliedCompany(true);
                }}
              >
                {appliedCompany
                  ? `Đã nộp kết quả cho ${activePack.organization}`
                  : `Nộp kết quả cho ${activePack.organization}`}
              </button>
            )}

            <button
              type="button"
              className="btn-text-action"
              onClick={() => {
                onClearActivePack();
                setStage('setup');
              }}
            >
              Tạo phiên phỏng vấn mới
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="interview-active-wrap">
      <div className="interview-context-bar">
        <div className="interview-context-title">
          {activePack ? activePack.title : `Phỏng vấn AI (${level})`}
        </div>
        <div className="interview-context-meta">
          <span>
            Còn lại: {mins}:{secs}
          </span>
          {activePack?.visibility === 'PRIVATE_INVITE' && (
            <span>Chuyển tab: {tabSwitches}</span>
          )}
        </div>
      </div>

      <div className="interview-chat-scroll">
        {messages.map((msg) => (
          <div key={msg.id} className={`chat-turn chat-${msg.role}`}>
            <div className="chat-role-label">
              {msg.role === 'assistant'
                ? 'AI Interviewer'
                : msg.role === 'tool'
                  ? 'Sandbox & Judge0 Tool'
                  : 'Bạn'}
            </div>
            <div className="chat-content">{msg.content}</div>
            {msg.citationSlug && msg.citationLabel && (
              <button
                type="button"
                className="chat-citation-link"
                onClick={() => onOpenKbLesson(msg.citationSlug!)}
              >
                Nguồn KB: {msg.citationLabel}
              </button>
            )}
          </div>
        ))}

        {isStreaming && (
          <div className="chat-turn chat-assistant">
            <div className="chat-role-label">AI Interviewer</div>
            <div className="chat-content">{streamingText || 'Đang phân tích câu trả lời...'}</div>
          </div>
        )}
        <div ref={chatEndRef} />
      </div>

      <div className="interview-composer-area">
        <div className="interview-tool-bar">
          <button
            type="button"
            className="btn-text-action"
            disabled={isStreaming}
            onClick={handleAskHint}
          >
            Xin gợi ý
          </button>
          <button
            type="button"
            className="btn-secondary-surface"
            disabled={isStreaming}
            onClick={() => void handleAiReviewIdeCode()}
          >
            Nhờ AI chấm code IDE
          </button>
          <button type="button" className="btn-danger-subtle" onClick={handleFinishSession}>
            Kết thúc và chấm điểm
          </button>
        </div>

        <form className="interview-input-form" onSubmit={handleSendAnswer}>
          <textarea
            className="interview-textarea"
            rows={2}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nhập câu trả lời hoặc giải thích kiến trúc của bạn..."
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendAnswer(e);
              }
            }}
          />
          <button
            type="submit"
            className="btn-primary-cobalt"
            disabled={!draft.trim() || isStreaming}
          >
            Gửi trả lời
          </button>
        </form>
      </div>
    </div>
  );
}
