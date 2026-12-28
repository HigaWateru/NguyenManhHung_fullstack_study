import React, { useState } from 'react';

interface IdeFileExplorerProps {
  fileNames: string[];
  activeFile: string;
  onSelectFile: (filePath: string) => void;
  onCreateFile: (fileName: string) => void;
  onDeleteFile?: (filePath: string) => void;
}

// Áp dụng React.memo để tránh re-render danh sách file khi đang gõ code
const FileTreeItem = React.memo(function FileTreeItem({
  filePath,
  selected,
  canDelete,
  onSelect,
  onDelete,
}: {
  filePath: string;
  selected: boolean;
  canDelete: boolean;
  onSelect: (path: string) => void;
  onDelete?: (path: string) => void;
}) {
  const isTs = filePath.endsWith('.ts') || filePath.endsWith('.tsx') || filePath.endsWith('.js');
  const isJava = filePath.endsWith('.java');
  const isSql = filePath.endsWith('.sql');
  const icon = isTs ? 'TS' : isJava ? 'JV' : isSql ? 'SQL' : 'CFG';
  const iconCls = isTs ? 'ts' : isJava ? 'jv' : 'yml';

  return (
    <li
      className={`file-tree-item ${selected ? 'selected' : ''}`}
      onClick={() => onSelect(filePath)}
    >
      <span className={`file-icon ${iconCls}`}>{icon}</span>
      <span className="file-name">{filePath}</span>
      {canDelete && onDelete && (
        <button
          type="button"
          className="file-delete-btn"
          aria-label={`Xóa tệp ${filePath}`}
          title={`Xóa tệp ${filePath}`}
          onClick={(e) => {
            e.stopPropagation();
            onDelete(filePath);
          }}
        >
          ×
        </button>
      )}
    </li>
  );
});

export function IdeFileExplorer({
  fileNames,
  activeFile,
  onSelectFile,
  onCreateFile,
  onDeleteFile,
}: IdeFileExplorerProps) {
  const [showNewFileInput, setShowNewFileInput] = useState<boolean>(false);
  const [newFileName, setNewFileName] = useState<string>('');
  const canDelete = fileNames.length > 1 && Boolean(onDeleteFile);

  function handleAddFileSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newFileName.trim();
    if (!trimmed) return;
    onCreateFile(trimmed);
    setNewFileName('');
    setShowNewFileInput(false);
  }

  return (
    <aside className="ide-sidebar">
      <div className="sidebar-header">
        <span>Tệp dự án</span>
        <button
          type="button"
          className="btn-icon-plus"
          onClick={() => setShowNewFileInput((v) => !v)}
          title="Tạo file mới"
        >
          +
        </button>
      </div>
      {showNewFileInput && (
        <form onSubmit={handleAddFileSubmit} className="new-file-form">
          <input
            type="text"
            className="studio-input"
            value={newFileName}
            onChange={(e) => setNewFileName(e.target.value)}
            placeholder="Helper.java"
            autoFocus
          />
        </form>
      )}
      <ul className="file-tree">
        {fileNames.map((filePath) => (
          <FileTreeItem
            key={filePath}
            filePath={filePath}
            selected={activeFile === filePath}
            canDelete={canDelete}
            onSelect={onSelectFile}
            onDelete={onDeleteFile}
          />
        ))}
      </ul>
    </aside>
  );
}
