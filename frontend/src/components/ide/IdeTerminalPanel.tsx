import React, { useEffect, useRef, useState } from 'react';
import type { Judge0RunReport } from '../../data/demoData';
import type { TerminalLogLine, TerminalTabKind } from './types';

interface IdeTerminalPanelProps {
  terminalHeightPx: number;
  isDraggingRow: boolean;
  onStartDraggingRow: () => void;
  terminalTab: TerminalTabKind;
  onChangeTerminalTab: (tab: TerminalTabKind) => void;
  terminalLogs: TerminalLogLine[];
  workingDirectory: string;
  customStdin: string;
  onChangeCustomStdin: (nextStdin: string) => void;
  lastJudge0Report: Judge0RunReport | null;
  backendLive: boolean;
  onExecuteCommand: (command: string) => void;
}

export function IdeTerminalPanel({
  terminalHeightPx,
  isDraggingRow,
  onStartDraggingRow,
  terminalTab,
  onChangeTerminalTab,
  terminalLogs,
  workingDirectory,
  customStdin,
  onChangeCustomStdin,
  lastJudge0Report,
  backendLive,
  onExecuteCommand,
}: IdeTerminalPanelProps) {
  const [terminalInput, setTerminalInput] = useState<string>('');
  const terminalEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [terminalLogs]);

  function handleTerminalSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cmd = terminalInput;
    setTerminalInput('');
    onExecuteCommand(cmd);
  }

  return (
    <>
      <div
        className={`resizer-row ${isDraggingRow ? 'dragging' : ''}`}
        onMouseDown={onStartDraggingRow}
        title="Kéo lên hoặc xuống để chỉnh chiều cao Terminal"
        role="separator"
        aria-orientation="horizontal"
      />

      <div className="ide-terminal" style={{ height: `${terminalHeightPx}px` }}>
        <div className="terminal-header">
          <div className="terminal-tabs">
            <button
              type="button"
              className={`terminal-tab-btn ${terminalTab === 'pty' ? 'active' : ''}`}
              onClick={() => onChangeTerminalTab('pty')}
            >
              Output &amp; Terminal
            </button>
            <button
              type="button"
              className={`terminal-tab-btn ${terminalTab === 'stdin' ? 'active' : ''}`}
              onClick={() => onChangeTerminalTab('stdin')}
            >
              Custom Input (stdin)
            </button>
            <button
              type="button"
              className={`terminal-tab-btn ${terminalTab === 'ports' ? 'active' : ''}`}
              onClick={() => onChangeTerminalTab('ports')}
            >
              Dịch vụ &amp; Eureka
            </button>
          </div>

          <div className="terminal-quick-cmds">
            <button type="button" onClick={() => onExecuteCommand('run')}>
              judge0 run
            </button>
            <button type="button" onClick={() => onExecuteCommand('ls -la')}>
              ls -la
            </button>
            <button type="button" onClick={() => onExecuteCommand('curl eureka')}>
              curl eureka
            </button>
            <button type="button" onClick={() => onExecuteCommand('clear')}>
              clear
            </button>
          </div>
        </div>

        {lastJudge0Report && terminalTab === 'pty' && (
          <div
            className={`judge0-metric-strip ${lastJudge0Report.statusId !== 3 ? 'error' : ''}`}
          >
            Judge0: {lastJudge0Report.statusLabel} | Tests: {lastJudge0Report.passedCases}/
            {lastJudge0Report.totalCases} | Thời gian: {lastJudge0Report.timeMs}ms | Bộ nhớ:{' '}
            {Math.round(lastJudge0Report.memoryKb / 1024)}MB
          </div>
        )}

        {terminalTab === 'pty' && (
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
              <span className="terminal-prompt">sandbox:{workingDirectory} $</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                placeholder="Gõ lệnh (run, ls, cat <file>, curl eureka, clear) rồi nhấn Enter..."
              />
            </form>
          </>
        )}

        {terminalTab === 'stdin' && (
          <div className="stdin-area">
            <label htmlFor="judge0-stdin" className="field-label">
              Dữ liệu đầu vào tùy chỉnh cho Judge0 (stdin)
            </label>
            <textarea
              id="judge0-stdin"
              className="stdin-textarea"
              value={customStdin}
              onChange={(e) => onChangeCustomStdin(e.target.value)}
              placeholder="Nhập dữ liệu stdin muốn truyền vào chương trình khi nhấn Chạy Judge0..."
            />
          </div>
        )}

        {terminalTab === 'ports' && (
          <div className="ports-table-area">
            <div className="ports-row header">
              <span>Dịch vụ / Cổng</span>
              <span>Trạng thái</span>
              <span>Định tuyến / Ghi chú</span>
            </div>
            <div className="ports-row">
              <span>auth-service : 8086</span>
              <span className="port-up">Sẵn sàng</span>
              <span>JWT RS256 + OAuth2 Google/GitHub</span>
            </div>
            <div className="ports-row">
              <span>gateway-service : 8080</span>
              <span className="port-up">Sẵn sàng</span>
              <span>JWKS Filter + lb:// routing</span>
            </div>
            <div className="ports-row">
              <span>discovery-service : 8761</span>
              <span className="port-up">Sẵn sàng</span>
              <span>Netflix Eureka Registry</span>
            </div>
            <div className="ports-row">
              <span>sandbox-service : 8082</span>
              <span className="port-up">Sẵn sàng</span>
              <span>Web IDE + Judge0 CE Adapter (:2358)</span>
            </div>
            <div className="ports-row">
              <span>PostgreSQL + pgvector : 5433</span>
              <span className="port-up">{backendLive ? 'Đã nối Backend' : 'Local Demo'}</span>
              <span>6 schemas (auth, content, sandbox, progress, media, interview)</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
