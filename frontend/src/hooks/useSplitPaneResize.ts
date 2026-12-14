import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_TERMINAL_HEIGHT_PX = 240;
const EXPANDED_TERMINAL_HEIGHT_PX = 380;
const MIN_TERMINAL_HEIGHT_PX = 140;
const MAX_TERMINAL_HEIGHT_PX = 520;

export function useSplitPaneResize() {
  const [leftWidthPercent, setLeftWidthPercent] = useState<number>(() => {
    const saved = Number(localStorage.getItem('fs_left_width_pct'));
    return Number.isFinite(saved) && saved >= 24 && saved <= 72 ? saved : 42;
  });
  const [isDraggingCol, setIsDraggingCol] = useState<boolean>(false);

  const [terminalHeightPx, setTerminalHeightPx] = useState<number>(() => {
    const saved = Number(localStorage.getItem('fs_terminal_height_px'));
    return Number.isFinite(saved) &&
      saved >= MIN_TERMINAL_HEIGHT_PX &&
      saved <= MAX_TERMINAL_HEIGHT_PX
      ? saved
      : DEFAULT_TERMINAL_HEIGHT_PX;
  });
  const [isDraggingRow, setIsDraggingRow] = useState<boolean>(false);

  const splitContainerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!isDraggingCol && !isDraggingRow) return;

    function handleMouseMove(e: MouseEvent) {
      if (isDraggingCol && splitContainerRef.current) {
        const rect = splitContainerRef.current.getBoundingClientRect();
        const nextPercent = Math.min(72, Math.max(24, ((e.clientX - rect.left) / rect.width) * 100));
        setLeftWidthPercent(nextPercent);
        localStorage.setItem('fs_left_width_pct', String(Math.round(nextPercent)));
      }
      if (isDraggingRow) {
        const bottomEdge = splitContainerRef.current
          ? splitContainerRef.current.getBoundingClientRect().bottom
          : window.innerHeight;
        const nextHeight = Math.min(
          MAX_TERMINAL_HEIGHT_PX,
          Math.max(MIN_TERMINAL_HEIGHT_PX, bottomEdge - e.clientY)
        );
        setTerminalHeightPx(nextHeight);
        localStorage.setItem('fs_terminal_height_px', String(Math.round(nextHeight)));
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

  const startDraggingCol = useCallback(() => setIsDraggingCol(true), []);
  const startDraggingRow = useCallback(() => setIsDraggingRow(true), []);

  const ensureTerminalVisible = useCallback(() => {
    setTerminalHeightPx((prev) => {
      const next = prev < DEFAULT_TERMINAL_HEIGHT_PX ? DEFAULT_TERMINAL_HEIGHT_PX : prev;
      localStorage.setItem('fs_terminal_height_px', String(Math.round(next)));
      return next;
    });
  }, []);

  const isTerminalExpanded = terminalHeightPx >= 340;

  const toggleTerminalExpanded = useCallback(() => {
    setTerminalHeightPx((prev) => {
      const next = prev >= 340 ? DEFAULT_TERMINAL_HEIGHT_PX : EXPANDED_TERMINAL_HEIGHT_PX;
      localStorage.setItem('fs_terminal_height_px', String(Math.round(next)));
      return next;
    });
  }, []);

  return {
    leftWidthPercent,
    isDraggingCol,
    startDraggingCol,
    terminalHeightPx,
    isDraggingRow,
    startDraggingRow,
    isDragging: isDraggingCol || isDraggingRow,
    isTerminalExpanded,
    ensureTerminalVisible,
    toggleTerminalExpanded,
    splitContainerRef,
  };
}
