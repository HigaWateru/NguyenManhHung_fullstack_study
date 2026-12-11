import React from 'react';

interface SplitWorkspaceLayoutProps {
  splitContainerRef: React.RefObject<HTMLElement>;
  leftWidthPercent: number;
  isDraggingCol: boolean;
  onStartDraggingCol: () => void;
  leftPane: React.ReactNode;
  rightPane: React.ReactNode;
}

export function SplitWorkspaceLayout({
  splitContainerRef,
  leftWidthPercent,
  isDraggingCol,
  onStartDraggingCol,
  leftPane,
  rightPane,
}: SplitWorkspaceLayoutProps) {
  return (
    <main className="split-workspace" ref={splitContainerRef}>
      <section className="left-pane" style={{ width: `${leftWidthPercent}%` }}>
        {leftPane}
      </section>

      <div
        className={`resizer-col ${isDraggingCol ? 'dragging' : ''}`}
        onMouseDown={onStartDraggingCol}
        title="Kéo sang trái hoặc phải để thay đổi tỷ lệ khung"
        role="separator"
        aria-orientation="vertical"
      />

      {rightPane}
    </main>
  );
}
