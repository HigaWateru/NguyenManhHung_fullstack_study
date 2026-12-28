import React, { useEffect, useRef, useState } from 'react';
import type { Judge0RunReport } from '../../data/demoData';
import type {
  BatchTestCaseInputDto,
  Judge0BatchRunResponseDto,
  SandboxExecutionHistoryDto,
  SandboxRuntimeStatusDto,
  TerminalCommandResponse,
} from '../../types/api';
import type { TerminalLogLine, TerminalTabKind } from './types';
import { XtermPtyTerminal, type QueuedPtyCommand } from './XtermPtyTerminal';

interface IdeTerminalPanelProps {
  sandboxId?: string | null;
  executionMode?: 'JUDGE0_EXECUTION' | 'DEVOPS_PTY_SANDBOX';
  files?: Record<string, string>;
  activeFile?: string;
  languageId?: number;
  terminalHeightPx: number;
  isDraggingRow: boolean;
  onStartDraggingRow: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  isRunning?: boolean;
  terminalTab: TerminalTabKind;
  onChangeTerminalTab: (tab: TerminalTabKind) => void;
  terminalLogs: TerminalLogLine[];
  workingDirectory: string;
  customStdin: string;
  expectedOutput?: string;
  linuxQuickCommands?: string[];
  commandHistory?: string[];
  executionHistory?: SandboxExecutionHistoryDto[];
  runtimeStatus?: SandboxRuntimeStatusDto | null;
  onChangeCustomStdin: (nextStdin: string) => void;
  lastJudge0Report: Judge0RunReport | null;
  lastBatchReport?: Judge0BatchRunResponseDto | null;
  backendLive: boolean;
  onExecuteCommand: (command: string) => void;
  onRunBatchTests?: (testCases: BatchTestCaseInputDto[]) => void;
  onPtyPayload?: (res: TerminalCommandResponse) => void;
  onFallbackPtyCommand?: (command: string) => Promise<TerminalCommandResponse>;
}

export function IdeTerminalPanel({
  sandboxId = null,
  executionMode = 'JUDGE0_EXECUTION',
  files = {},
  activeFile = '',
  languageId = 91,
  terminalHeightPx,
  isDraggingRow,
  onStartDraggingRow,
  isExpanded = false,
  onToggleExpand,
  isRunning = false,
  terminalTab,
  onChangeTerminalTab,
  terminalLogs,
  workingDirectory,
  customStdin,
  expectedOutput = '',
  linuxQuickCommands = ['judge0 run', 'ls -la', 'curl eureka', 'verify'],
  commandHistory = [],
  executionHistory = [],
  runtimeStatus = null,
  onChangeCustomStdin,
  lastJudge0Report,
  lastBatchReport = null,
  backendLive,
  onExecuteCommand,
  onRunBatchTests,
  onPtyPayload,
  onFallbackPtyCommand,
}: IdeTerminalPanelProps) {
  const [terminalInput, setTerminalInput] = useState<string>('');
  const [batchInput, setBatchInput] = useState<string>('2 3 => 5\n---\n10 -4 => 6');
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [useInteractivePty, setUseInteractivePty] = useState<boolean>(
    executionMode === 'DEVOPS_PTY_SANDBOX'
  );
  const [queuedPtyCmd, setQueuedPtyCmd] = useState<QueuedPtyCommand | null>(null);
  const outputAreaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setUseInteractivePty(executionMode === 'DEVOPS_PTY_SANDBOX');
  }, [executionMode, sandboxId]);

  useEffect(() => {
    if (outputAreaRef.current && terminalTab === 'pty' && !useInteractivePty) {
      outputAreaRef.current.scrollTop = outputAreaRef.current.scrollHeight;
    }
  }, [terminalLogs, terminalTab, isRunning, useInteractivePty]);

  function handleQuickCommand(cmd: string) {
    if (terminalTab === 'pty' && useInteractivePty && onFallbackPtyCommand) {
      setQueuedPtyCmd({ id: Date.now() + Math.random(), command: cmd });
      return;
    }
    onExecuteCommand(cmd);
  }

  function handleTerminalSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cmd = terminalInput;
    setTerminalInput('');
    setHistoryCursor(-1);
    onExecuteCommand(cmd);
  }

  function handleTerminalKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (commandHistory.length === 0) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const nextIdx =
        historyCursor === -1 ? commandHistory.length - 1 : Math.max(0, historyCursor - 1);
      setHistoryCursor(nextIdx);
      setTerminalInput(commandHistory[nextIdx] || '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyCursor === -1) return;
      const nextIdx = historyCursor + 1;
      if (nextIdx >= commandHistory.length) {
        setHistoryCursor(-1);
        setTerminalInput('');
      } else {
        setHistoryCursor(nextIdx);
        setTerminalInput(commandHistory[nextIdx] || '');
      }
    }
  }

  const ptyAvailable = Boolean(onPtyPayload && onFallbackPtyCommand);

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
              className={`terminal-tab-btn ${terminalTab === 'pty' && !useInteractivePty ? 'active' : ''}`}
              onClick={() => {
                setUseInteractivePty(false);
                onChangeTerminalTab('pty');
              }}
            >
              Output Console
            </button>
            {ptyAvailable && (
              <button
                type="button"
                className={`terminal-tab-btn ${terminalTab === 'pty' && useInteractivePty ? 'active' : ''}`}
                onClick={() => {
                  setUseInteractivePty(true);
                  onChangeTerminalTab('pty');
                }}
              >
                PTY Terminal (xterm.js)
              </button>
            )}
            <button
              type="button"
              className={`terminal-tab-btn ${terminalTab === 'judge0' ? 'active' : ''}`}
              onClick={() => onChangeTerminalTab('judge0')}
            >
              Chi tiết Judge0
            </button>
            <button
              type="button"
              className={`terminal-tab-btn ${terminalTab === 'stdin' ? 'active' : ''}`}
              onClick={() => onChangeTerminalTab('stdin')}
            >
              Input (stdin)
            </button>
            <button
              type="button"
              className={`terminal-tab-btn ${terminalTab === 'ports' ? 'active' : ''}`}
              onClick={() => onChangeTerminalTab('ports')}
            >
              Dịch vụ &amp; Runtime
            </button>
          </div>

          <div className="terminal-quick-cmds">
            {isRunning && <span className="terminal-status-text">Đang thực thi...</span>}
            {linuxQuickCommands.slice(0, 4).map((quickCmd) => (
              <button
                key={quickCmd}
                type="button"
                onClick={() => handleQuickCommand(quickCmd)}
              >
                {quickCmd}
              </button>
            ))}
            {onToggleExpand && (
              <button type="button" onClick={onToggleExpand}>
                {isExpanded ? 'Thu gọn' : 'Mở rộng'}
              </button>
            )}
            <button type="button" onClick={() => handleQuickCommand('clear')}>
              clear
            </button>
          </div>
        </div>

        {lastJudge0Report && (terminalTab === 'pty' || terminalTab === 'judge0') && !useInteractivePty && (
          <div
            className={`judge0-metric-strip ${lastJudge0Report.statusId !== 3 ? 'error' : ''}`}
          >
            Judge0 ({lastJudge0Report.engineMode || 'EVAL'}): {lastJudge0Report.statusLabel} |
            Tests: {lastJudge0Report.passedCases}/{lastJudge0Report.totalCases} | Thời gian:{' '}
            {lastJudge0Report.timeMs}ms | Bộ nhớ: {Math.round(lastJudge0Report.memoryKb / 1024)}MB
          </div>
        )}

        {terminalTab === 'pty' && useInteractivePty && onPtyPayload && onFallbackPtyCommand && (
          <XtermPtyTerminal
            sandboxId={sandboxId}
            workingDirectory={workingDirectory}
            files={files}
            activeFile={activeFile}
            languageId={languageId}
            stdin={customStdin}
            expectedOutput={expectedOutput}
            queuedCommand={queuedPtyCmd}
            onPtyPayload={onPtyPayload}
            onFallbackCommand={onFallbackPtyCommand}
          />
        )}

        {terminalTab === 'pty' && !useInteractivePty && (
          <>
            <div className="terminal-output-area" ref={outputAreaRef}>
              {terminalLogs.length === 0 && !isRunning ? (
                <div className="term-line system">
                  Chưa có kết quả thực thi. Nhấn "Chạy Judge0" hoặc gõ lệnh bên dưới rồi nhấn Enter.
                </div>
              ) : (
                terminalLogs.map((line) => (
                  <pre key={line.id} className={`term-line ${line.type}`}>
                    {line.text}
                  </pre>
                ))
              )}
              {isRunning && (
                <div className="term-line system">
                  Đang biên dịch &amp; thực thi trong Sandbox...
                </div>
              )}
            </div>

            <form onSubmit={handleTerminalSubmit} className="terminal-input-row">
              <span className="terminal-prompt">learner@sandbox:{workingDirectory} $</span>
              <input
                type="text"
                value={terminalInput}
                onChange={(e) => setTerminalInput(e.target.value)}
                onKeyDown={handleTerminalKeyDown}
                placeholder="Gõ lệnh Linux (ls -la, cat, grep, touch, hadolint, nginx -t, act -n, verify, judge0 run)..."
              />
            </form>
          </>
        )}

        {terminalTab === 'judge0' && (
          <div className="judge0-report-area">
            {lastJudge0Report ? (
              <div className="judge0-detail-card">
                <div className="judge0-detail-meta">
                  <span>Trạng thái: {lastJudge0Report.statusLabel}</span>
                  <span>Engine: {lastJudge0Report.engineMode || 'JUDGE0_FALLBACK'}</span>
                  <span>
                    Pass: {lastJudge0Report.passedCases}/{lastJudge0Report.totalCases}
                  </span>
                </div>
                {lastJudge0Report.compileOutput && (
                  <div className="judge0-stream-box is-error">
                    <div className="judge0-stream-title">Compile Output</div>
                    <pre>{lastJudge0Report.compileOutput}</pre>
                  </div>
                )}
                {lastJudge0Report.stdout && (
                  <div className="judge0-stream-box">
                    <div className="judge0-stream-title">Stdout</div>
                    <pre>{lastJudge0Report.stdout}</pre>
                  </div>
                )}
                {lastJudge0Report.stderr && (
                  <div className="judge0-stream-box is-error">
                    <div className="judge0-stream-title">Stderr</div>
                    <pre>{lastJudge0Report.stderr}</pre>
                  </div>
                )}
              </div>
            ) : (
              <div className="judge0-empty-msg">
                Chưa có lần chạy Judge0 nào trong phiên này. Nhấn "Chạy Judge0" hoặc gõ
                "judge0 run" trong Output Console.
              </div>
            )}

            {executionHistory.length > 0 && (
              <div className="judge0-history-list">
                <div className="judge0-stream-title">Lịch sử thực thi gần đây</div>
                {executionHistory.slice(0, 6).map((item) => (
                  <div key={item.executionId} className="judge0-history-row">
                    <span className={item.statusId === 3 ? 'port-up' : 'port-warn'}>
                      {item.statusLabel}
                    </span>
                    <span>{item.engineMode}</span>
                    <span>
                      {item.passedCases}/{item.totalCases} checks
                    </span>
                    <span>{item.timeMs}ms</span>
                  </div>
                ))}
              </div>
            )}
          </div>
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
            {expectedOutput && (
              <div className="expected-output-box">
                <div className="field-label">Đầu ra kỳ vọng tham khảo (Expected Output)</div>
                <pre>{expectedOutput}</pre>
              </div>
            )}

            {onRunBatchTests && executionMode !== 'DEVOPS_PTY_SANDBOX' && (
              <div className="batch-runner-section">
                <div className="stdin-header-row">
                  <label htmlFor="judge0-batch-input" className="field-label">
                    Chạy Batch Test Cases (tách case bằng `---`, dạng `stdin =&gt; expected`)
                  </label>
                  <button
                    type="button"
                    className="btn-secondary-surface btn-sm-inline"
                    disabled={isRunning}
                    onClick={() => {
                      const blocks = batchInput
                        .split(/\r?\n---\r?\n/)
                        .map((b) => b.trim())
                        .filter(Boolean);
                      const parsed: BatchTestCaseInputDto[] = blocks.map((block, idx) => {
                        const arrowIdx = block.indexOf('=>');
                        if (arrowIdx >= 0) {
                          return {
                            name: `Case ${idx + 1}`,
                            stdin: `${block.slice(0, arrowIdx).trim()}\n`,
                            expectedOutput: block.slice(arrowIdx + 2).trim(),
                          };
                        }
                        return {
                          name: `Case ${idx + 1}`,
                          stdin: `${block}\n`,
                          expectedOutput: '',
                        };
                      });
                      onRunBatchTests(parsed);
                    }}
                  >
                    {isRunning ? 'Đang chạy...' : 'Chạy Batch Test'}
                  </button>
                </div>
                <textarea
                  id="judge0-batch-input"
                  className="stdin-textarea"
                  value={batchInput}
                  onChange={(e) => setBatchInput(e.target.value)}
                  placeholder="2 3 => 5&#10;---&#10;10 -4 => 6"
                />
                {lastBatchReport && (
                  <div className="batch-results-list">
                    <div className="field-label">
                      Kết quả Batch ({lastBatchReport.engineMode}): {lastBatchReport.passedCases}/
                      {lastBatchReport.totalCases} ({lastBatchReport.score}/100)
                    </div>
                    {lastBatchReport.cases.map((tc, i) => (
                      <div key={`${tc.name}-${i}`} className="batch-result-row">
                        <span className={tc.passed ? 'tc-pass-mark' : 'tc-fail-mark'}>
                          {tc.passed ? 'PASS' : 'FAIL'}
                        </span>
                        <span>{tc.name}</span>
                        <span className="batch-result-io">
                          out: {tc.stdout || '(empty)'}
                          {tc.expectedOutput ? ` / exp: ${tc.expectedOutput}` : ''}
                        </span>
                        <span>{tc.timeMs}ms</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {terminalTab === 'ports' && (
          <div className="ports-table-area">
            <div className="ports-row header">
              <span>Dịch vụ / Engine</span>
              <span>Trạng thái</span>
              <span>Định tuyến / Ghi chú</span>
            </div>
            <div className="ports-row">
              <span>Judge0 CE : 2358</span>
              <span className={runtimeStatus?.judge0Reachable ? 'port-up' : 'port-warn'}>
                {runtimeStatus?.judge0Reachable ? 'Live Isolate' : 'Fallback Mode'}
              </span>
              <span>Biên dịch Java, TS, JS, SQL (batch + callback, cpu &lt;= 5s)</span>
            </div>
            <div className="ports-row">
              <span>Local JDK 21 Sandbox</span>
              <span className={runtimeStatus?.localJdk21Available ? 'port-up' : 'port-warn'}>
                {runtimeStatus?.localJdk21Available ? 'Sẵn sàng' : 'Chưa bật'}
              </span>
              <span>Biên dịch javac/java cô lập khi Judge0 WSL2 chưa sẵn sàng</span>
            </div>
            <div className="ports-row">
              <span>DevOps PTY (xterm.js + Sysbox)</span>
              <span className={runtimeStatus?.sysboxPtyAvailable ? 'port-up' : 'port-warn'}>
                {runtimeStatus?.sysboxPtyAvailable ? 'Sysbox Live' : 'POSIX Fallback'}
              </span>
              <span>
                Runtime {runtimeStatus?.sysboxRuntime || 'sysbox-runc'} (không privileged, tự hủy sau{' '}
                {runtimeStatus?.idleTimeoutMinutes ?? 20} phút idle)
              </span>
            </div>
            <div className="ports-row">
              <span>SQL H2 PG / JS Worker</span>
              <span className="port-up">Sẵn sàng</span>
              <span>Thực thi SQL PostgreSQL-mode &amp; JS/TS Web Worker tắt mạng</span>
            </div>
            <div className="ports-row">
              <span>sandbox-service : 8082</span>
              <span className="port-up">{backendLive ? 'Đã nối Backend' : 'Local Mode'}</span>
              <span>
                WebSocket PTY /ws/sandboxes/*/terminal ({runtimeStatus?.activeSessionsCount ?? 0} phiên)
              </span>
            </div>
            <div className="ports-row">
              <span>gateway-service : 8080</span>
              <span className="port-up">Sẵn sàng</span>
              <span>JWKS Filter + lb:// routing + PostgreSQL (:5433)</span>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
