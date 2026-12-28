import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { apiClient } from '../services/apiClient';
import type { KnowledgeSearchHitDto, KnowledgeSearchMode } from '../types/api';
import './knowledgeSearch.css';

interface KnowledgeSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectLesson: (lessonSlug: string) => void;
}

const MODE_OPTIONS: Array<{ id: KnowledgeSearchMode; label: string }> = [
  { id: 'hybrid', label: 'Kết hợp (Hybrid)' },
  { id: 'fulltext', label: 'Toàn văn (Full-text)' },
  { id: 'semantic', label: 'Ngữ nghĩa (Semantic)' },
];

const QUICK_SUGGESTIONS = [
  'tránh xung đột trừ tiền đồng thời',
  'lỗi truy vấn lặp hibernate',
  'JWT RS256 JWKS',
  'AbortController useEffect',
  'Docker multi-stage non-root',
];

function getEngineDisplayLabel(engine: string): string {
  switch (engine) {
    case 'POSTGRES_TSVECTOR_PGVECTOR':
      return 'PostgreSQL tsvector + pgvector';
    case 'H2_HYBRID_VECTOR':
      return 'H2 Hybrid Vector';
    default:
      return 'Tìm kiếm cục bộ';
  }
}

function getMatchTypeLabel(matchType: string): string {
  switch (matchType.toUpperCase()) {
    case 'FULLTEXT':
      return 'Khớp toàn văn';
    case 'SEMANTIC':
      return 'Khớp ngữ nghĩa';
    default:
      return 'Khớp kết hợp';
  }
}

export function KnowledgeSearchModal({
  isOpen,
  onClose,
  onSelectLesson,
}: KnowledgeSearchModalProps) {
  const [query, setQuery] = useState<string>('');
  const [mode, setMode] = useState<KnowledgeSearchMode>('hybrid');
  const [hits, setHits] = useState<KnowledgeSearchHitDto[]>([]);
  const [engineLabel, setEngineLabel] = useState<string>('');
  const [totalChunks, setTotalChunks] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const trimmed = query.trim();
    if (!trimmed) {
      setHits([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    const timer = window.setTimeout(() => {
      void apiClient
        .searchKnowledgeBase(trimmed, mode, undefined, 10, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setHits(res.hits);
          setEngineLabel(res.engine);
          setTotalChunks(res.totalChunksIndexed);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setHits([]);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [isOpen, query, mode]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      className="kb-search-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Tìm kiếm tài liệu Knowledge Base"
      onClick={onClose}
    >
      <div className="kb-search-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="kb-search-input-row">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="kb-search-icon"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <line x1="20" y1="20" x2="16.2" y2="16.2" />
          </svg>
          <input
            ref={inputRef}
            type="search"
            className="kb-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm toàn văn hoặc theo ý nghĩa câu hỏi (ví dụ: tránh xung đột trừ tiền đồng thời)..."
            aria-label="Từ khóa tìm kiếm Knowledge Base"
          />
          <button type="button" className="kb-search-close-btn" onClick={onClose}>
            Esc
          </button>
        </div>

        <div className="kb-search-modes-row">
          <div className="kb-search-mode-pills" role="tablist" aria-label="Chế độ tìm kiếm">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={mode === opt.id}
                className={`kb-mode-pill ${mode === opt.id ? 'is-active' : ''}`}
                onClick={() => setMode(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {engineLabel && (
            <span className="kb-engine-label">
              {getEngineDisplayLabel(engineLabel)}
              {totalChunks > 0 ? ` · ${totalChunks} mục` : ''}
            </span>
          )}
        </div>

        <div className="kb-search-results">
          {!query.trim() ? (
            <div className="kb-search-state">
              <p>Nhập từ khóa kỹ thuật hoặc mô tả vấn đề bằng tiếng Việt / tiếng Anh để tìm bài đọc nhanh.</p>
              <div className="kb-search-suggestions">
                {QUICK_SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="kb-suggest-chip"
                    onClick={() => setQuery(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : isLoading ? (
            <div className="kb-search-state">Đang tìm kiếm trong Knowledge Base...</div>
          ) : hits.length === 0 ? (
            <div className="kb-search-state">
              Không tìm thấy đoạn tài liệu khớp với &ldquo;{query.trim()}&rdquo;. Hãy thử chuyển sang chế độ Ngữ nghĩa (Semantic) hoặc rút gọn từ khóa.
            </div>
          ) : (
            hits.map((hit) => (
              <button
                key={hit.chunkId}
                type="button"
                className="kb-hit-btn"
                onClick={() => {
                  onSelectLesson(hit.lessonSlug);
                  onClose();
                }}
              >
                <div className="kb-hit-top">
                  <span className="kb-hit-title">{hit.lessonTitle}</span>
                  <span className="kb-hit-score">{Math.round(hit.score * 100)}%</span>
                </div>
                <span className="kb-hit-section">{hit.sectionHeading}</span>
                <p className="kb-hit-snippet">{hit.snippet}</p>
                <div className="kb-hit-foot">
                  <span>{hit.sourcePath}</span>
                  <span>{getMatchTypeLabel(hit.matchType)}</span>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
