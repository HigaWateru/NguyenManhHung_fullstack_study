import { FitAddon } from '@xterm/addon-fit';
import { Terminal } from '@xterm/xterm';
import '@xterm/xterm/css/xterm.css';
import { useEffect, useRef, useState } from 'react';
import { getSandboxWebSocketUrl } from '../../services/apiClient';
import type { TerminalCommandResponse } from '../../types/api';
import './xtermPty.css';

export interface QueuedPtyCommand {
  id: number;
  command: string;
}

interface XtermPtyTerminalProps {
  sandboxId?: string | null;
  workingDirectory: string;
  files: Record<string, string>;
  activeFile: string;
  languageId: number;
  stdin: string;
  expectedOutput?: string;
  queuedCommand?: QueuedPtyCommand | null;
  onPtyPayload: (res: TerminalCommandResponse) => void;
  onFallbackCommand: (command: string) => Promise<TerminalCommandResponse>;
}

interface WsPtyFrame {
  type?: string;
  command?: string;
  data?: string;
  cwd?: string;
  exitCode?: number;
  engineMode?: string;
  updatedFiles?: Record<string, string>;
  submission?: TerminalCommandResponse['submission'];
  judge0Report?: TerminalCommandResponse['judge0Report'];
}

export function XtermPtyTerminal({
  sandboxId,
  workingDirectory,
  files,
  activeFile,
  languageId,
  stdin,
  expectedOutput,
  queuedCommand,
  onPtyPayload,
  onFallbackCommand,
}: XtermPtyTerminalProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const lineBufferRef = useRef<string>('');
  const historyRef = useRef<string[]>([]);
  const historyCursorRef = useRef<number>(-1);
  const cwdRef = useRef<string>(workingDirectory);
  const lastQueuedIdRef = useRef<number>(0);
  const contextRef = useRef({
    files,
    activeFile,
    languageId,
    stdin,
    expectedOutput,
    onPtyPayload,
    onFallbackCommand,
  });

  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [reconnectTick, setReconnectTick] = useState<number>(0);
  const [engineLabel, setEngineLabel] = useState<string>('STATEFUL_POSIX_SHELL');

  useEffect(() => {
    contextRef.current = {
      files,
      activeFile,
      languageId,
      stdin,
      expectedOutput,
      onPtyPayload,
      onFallbackCommand,
    };
  }, [files, activeFile, languageId, stdin, expectedOutput, onPtyPayload, onFallbackCommand]);

  useEffect(() => {
    cwdRef.current = workingDirectory;
  }, [workingDirectory]);

  function formatPrompt(): string {
    return `\x1b[38;2;16;185;129mlearner@sandbox\x1b[0m:\x1b[38;2;96;165;250m${cwdRef.current}\x1b[0m$ `;
  }

  function writePrompt(term: Terminal) {
    term.write(`\r\n${formatPrompt()}`);
  }

  function clearScreenAndPrompt(term: Terminal) {
    lineBufferRef.current = '';
    term.write(`\x1b[2J\x1b[3J\x1b[H${formatPrompt()}`);
  }

  function replaceCurrentLine(term: Terminal, nextText: string) {
    const prevLen = lineBufferRef.current.length;
    if (prevLen > 0) {
      term.write('\b \b'.repeat(prevLen));
    }
    lineBufferRef.current = nextText;
    if (nextText.length > 0) {
      term.write(nextText);
    }
  }

  async function dispatchCommand(rawCmd: string, echoCommand = false) {
    const term = termRef.current;
    if (!term) return;
    const cmd = rawCmd.trim();
    if (!cmd) {
      writePrompt(term);
      return;
    }

    if (historyRef.current[historyRef.current.length - 1] !== cmd) {
      historyRef.current.push(cmd);
    }
    historyCursorRef.current = -1;

    if (cmd === 'clear') {
      clearScreenAndPrompt(term);
      return;
    }

    if (echoCommand) {
      replaceCurrentLine(term, cmd);
      lineBufferRef.current = '';
    }

    term.write('\r\n');
    const ws = wsRef.current;
    const ctx = contextRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: 'command',
          command: cmd,
          activeFile: ctx.activeFile,
          languageId: ctx.languageId,
          stdin: ctx.stdin,
          expectedOutput: ctx.expectedOutput,
          files: ctx.files,
        })
      );
      return;
    }

    try {
      const res = await ctx.onFallbackCommand(cmd);
      if (res.cwd) cwdRef.current = res.cwd;
      if (res.engineMode) setEngineLabel(res.engineMode);
      const formatted = (res.output || '').replace(/\r?\n/g, '\r\n');
      if (formatted) {
        if (res.exitCode !== 0) {
          term.write(`\x1b[38;2;248;113;113m${formatted}\x1b[0m`);
        } else {
          term.write(formatted);
        }
      }
      ctx.onPtyPayload(res);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi thực thi lệnh PTY.';
      term.write(`\x1b[38;2;248;113;113m${msg}\x1b[0m`);
    }
    writePrompt(term);
  }

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const term = new Terminal({
      cursorBlink: true,
      convertEol: true,
      fontFamily: '"JetBrains Mono", Consolas, monospace',
      fontSize: 13,
      lineHeight: 1.45,
      allowProposedApi: false,
      theme: {
        background: '#0f1115',
        foreground: '#e2e8f0',
        cursor: '#2563eb',
        cursorAccent: '#0f1115',
        selectionBackground: 'rgba(37, 99, 235, 0.35)',
        black: '#14171e',
        red: '#f87171',
        green: '#10b981',
        yellow: '#f59e0b',
        blue: '#60a5fa',
        magenta: '#c084fc',
        cyan: '#22d3ee',
        white: '#e2e8f0',
        brightBlack: '#64748b',
        brightRed: '#fca5a5',
        brightGreen: '#34d399',
        brightYellow: '#fcd34d',
        brightBlue: '#93c5fd',
        brightMagenta: '#d8b4fe',
        brightCyan: '#67e8f9',
        brightWhite: '#f8fafc',
      },
    });
    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(container);
    fitAddon.fit();

    termRef.current = term;
    fitRef.current = fitAddon;
    lineBufferRef.current = '';

    term.writeln('\x1b[38;2;148;163;184mFullstack Study Interactive PTY (xterm.js + WebSocket)\x1b[0m');
    term.writeln('\x1b[38;2;148;163;184mGõ "help", "hadolint Dockerfile", "actionlint .github/workflows/ci.yml", "act -n", "verify" hoặc "judge0 run".\x1b[0m');
    term.write(`\x1b[38;2;16;185;129mlearner@sandbox\x1b[0m:\x1b[38;2;96;165;250m${cwdRef.current}\x1b[0m$ `);

    const disposable = term.onData((data) => {
      for (const ch of data) {
        if (ch === '\r') {
          const cmd = lineBufferRef.current;
          lineBufferRef.current = '';
          void dispatchCommand(cmd, false);
          return;
        }
        if (ch === '\u007f') {
          if (lineBufferRef.current.length > 0) {
            lineBufferRef.current = lineBufferRef.current.slice(0, -1);
            term.write('\b \b');
          }
          continue;
        }
        if (ch === '\u0003') {
          lineBufferRef.current = '';
          term.write('^C');
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'ctrl_c' }));
          } else {
            writePrompt(term);
          }
          return;
        }
        if (ch === '\u000c') {
          clearScreenAndPrompt(term);
          return;
        }
        if (data === '\x1b[A') {
          if (historyRef.current.length === 0) return;
          const nextIdx =
            historyCursorRef.current === -1
              ? historyRef.current.length - 1
              : Math.max(0, historyCursorRef.current - 1);
          historyCursorRef.current = nextIdx;
          replaceCurrentLine(term, historyRef.current[nextIdx] || '');
          return;
        }
        if (data === '\x1b[B') {
          if (historyCursorRef.current === -1) return;
          const nextIdx = historyCursorRef.current + 1;
          if (nextIdx >= historyRef.current.length) {
            historyCursorRef.current = -1;
            replaceCurrentLine(term, '');
          } else {
            historyCursorRef.current = nextIdx;
            replaceCurrentLine(term, historyRef.current[nextIdx] || '');
          }
          return;
        }
        if (ch >= ' ' && !data.startsWith('\x1b')) {
          lineBufferRef.current += ch;
          term.write(ch);
        }
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      try {
        fitAddon.fit();
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows })
          );
        }
      } catch {
        // Ignore transient resize errors while tab is hidden
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposable.dispose();
      resizeObserver.disconnect();
      term.dispose();
      termRef.current = null;
      fitRef.current = null;
    };
  }, []);

  useEffect(() => {
    const activeSandboxId = sandboxId || '';
    if (!activeSandboxId || activeSandboxId.startsWith('sbx-local')) {
      setWsConnected(false);
      return;
    }

    let closedByEffect = false;
    let socket: WebSocket | null = null;
    try {
      const wsUrl = getSandboxWebSocketUrl(activeSandboxId);
      socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        if (closedByEffect) return;
        setWsConnected(true);
        if (termRef.current) {
          socket?.send(
            JSON.stringify({
              type: 'resize',
              cols: termRef.current.cols,
              rows: termRef.current.rows,
            })
          );
        }
      };

      socket.onmessage = (event) => {
        if (closedByEffect || !termRef.current) return;
        const term = termRef.current;
        try {
          const frame = JSON.parse(String(event.data)) as WsPtyFrame;
          if (frame.type === 'pong' || frame.type === 'ack') {
            return;
          }
          if (frame.type === 'ready') {
            return;
          }
          if (frame.type === 'error') {
            term.writeln(`\x1b[38;2;248;113;113m${frame.data || 'PTY error'}\x1b[0m`);
            writePrompt(term);
            return;
          }
          if (frame.cwd) {
            cwdRef.current = frame.cwd;
          }
          if (frame.engineMode) {
            setEngineLabel(frame.engineMode);
          }
          const formatted = (frame.data || '').replace(/\r?\n/g, '\r\n');
          if (formatted) {
            if ((frame.exitCode ?? 0) !== 0) {
              term.write(`\x1b[38;2;248;113;113m${formatted}\x1b[0m`);
            } else {
              term.write(formatted);
            }
          }
          if (frame.updatedFiles || frame.submission || frame.judge0Report) {
            contextRef.current.onPtyPayload({
              command: frame.command || '',
              output: frame.data || '',
              exitCode: frame.exitCode ?? 0,
              cwd: frame.cwd || cwdRef.current,
              engineMode: frame.engineMode || null,
              updatedFiles: frame.updatedFiles || null,
              submission: frame.submission || null,
              judge0Report: frame.judge0Report || null,
              executedAt: new Date().toISOString(),
            });
          }
          writePrompt(term);
        } catch {
          term.write(String(event.data));
        }
      };

      socket.onerror = () => {
        if (!closedByEffect) {
          setWsConnected(false);
        }
      };

      socket.onclose = () => {
        if (!closedByEffect) {
          setWsConnected(false);
        }
      };
    } catch {
      setWsConnected(false);
    }

    return () => {
      closedByEffect = true;
      if (socket) {
        try {
          socket.close();
        } catch {
          // Ignore close errors
        }
      }
      if (wsRef.current === socket) {
        wsRef.current = null;
      }
    };
  }, [sandboxId, reconnectTick]);

  useEffect(() => {
    if (!queuedCommand || queuedCommand.id === lastQueuedIdRef.current) {
      return;
    }
    lastQueuedIdRef.current = queuedCommand.id;
    void dispatchCommand(queuedCommand.command, true);
  }, [queuedCommand]);

  return (
    <div className="xterm-pty-shell">
      <div className="xterm-pty-status-bar">
        <div className="xterm-pty-status-left">
          <span className={`xterm-pty-dot ${wsConnected ? 'is-live' : ''}`} />
          <span>{wsConnected ? 'Đã nối WebSocket PTY' : 'Chế độ cục bộ (REST fallback)'}</span>
          <span className="xterm-pty-status-meta">{engineLabel}</span>
        </div>
        {!wsConnected && sandboxId && !sandboxId.startsWith('sbx-local') && (
          <button
            type="button"
            className="xterm-pty-reconnect-btn"
            onClick={() => setReconnectTick((t) => t + 1)}
          >
            Kết nối lại
          </button>
        )}
      </div>
      <div className="xterm-pty-host" ref={hostRef} />
    </div>
  );
}
