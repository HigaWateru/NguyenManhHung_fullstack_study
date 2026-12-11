import { useCallback, useEffect, useRef, useState } from 'react';

export function useSplitPaneResize() {
  const [leftWidthPercent, setLeftWidthPercent] = useState<number>(() => {
    const saved = Number(localStorage.getItem('fs_left_width_pct'));
    return Number.isFinite(saved) && saved >= 24 && saved <= 72 ? saved : 42;
  });
  const [isDraggingCol, setIsDraggingCol] = useState<boolean>(false);

  const [terminalHeightPx, setTerminalHeightPx] = useState<number>(() => {
    const saved = Number(localStorage.getItem('fs_terminal_height_px'));
    return Number.isFinite(saved) && saved >= 120 && saved <= 480 ? saved : 210;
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
        const nextHeight = Math.min(480, Math.max(120, window.innerHeight - e.clientY));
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

  return {
    leftWidthPercent,
    isDraggingCol,
    startDraggingCol,
    terminalHeightPx,
    isDraggingRow,
    startDraggingRow,
    isDragging: isDraggingCol || isDraggingRow,
    splitContainerRef,
  };
}
