export interface LocalWorkerRunResult {
  executed: boolean;
  stdout: string;
  stderr: string;
  timeMs: number;
}

function hasExternalModuleImport(code: string): boolean {
  return (
    /\bimport\s+[\s\S]*?\bfrom\s+['"][^'"]+['"]/.test(code) ||
    /\brequire\s*\(\s*['"][^'"]+['"]\s*\)/.test(code)
  );
}

/**
 * Gỡ bỏ nhẹ cú pháp chỉ có ở TypeScript (interface, type alias, visibility modifier, type annotations đơn giản)
 * để có thể chạy nhanh đoạn mã JS/TS thuần trong Web Worker cục bộ.
 */
function transpileSimpleTypeScript(source: string): string {
  return source
    .replace(/^\s*export\s+(?=(?:async\s+)?function\b|class\b|const\b|let\b|var\b|interface\b|type\b)/gm, '')
    .replace(/^\s*export\s+default\s+/gm, '')
    .replace(/^\s*interface\s+\w+[^{]*\{[\s\S]*?^\}/gm, '')
    .replace(/^\s*type\s+\w+\s*=[^;]+;/gm, '')
    .replace(/\b(private|public|protected|readonly)\s+/g, '')
    .replace(/\b(function\s+[A-Za-z_]\w*)\s*<[^>{}()]+>\s*\(/g, '$1(')
    .replace(/\b(class\s+[A-Za-z_]\w*)\s*<[^>{}()]+>/g, '$1')
    .replace(/(\b(?:const|let|var)\s+[A-Za-z_]\w*)\s*:\s*[^=;\n]+=/g, '$1 =')
    .replace(/\(([^()]*)\)\s*:\s*[A-Za-z_][\w<>\[\]|\s&?,]*(?=\s*\{)/g, '($1)')
    .replace(/\(([^()]*)\)/g, (_, params: string) => {
      const cleaned = params
        .split(',')
        .map((part) => part.replace(/^(\s*[A-Za-z_]\w*)\??\s*:\s*[^=,]+/, '$1'))
        .join(',');
      return `(${cleaned})`;
    })
    .replace(/\s+as\s+[A-Za-z_][\w<>\[\]|]*/g, '');
}

export async function runLocalJsTsInWorker(
  sourceCode: string,
  activeFile: string,
  timeoutMs = 1500
): Promise<LocalWorkerRunResult> {
  if (!sourceCode || !sourceCode.trim() || typeof Worker === 'undefined') {
    return { executed: false, stdout: '', stderr: '', timeMs: 0 };
  }

  if (hasExternalModuleImport(sourceCode)) {
    return { executed: false, stdout: '', stderr: '', timeMs: 0 };
  }

  const isTs = activeFile.toLowerCase().endsWith('.ts') || activeFile.toLowerCase().endsWith('.tsx');
  const runnableCode = isTs ? transpileSimpleTypeScript(sourceCode) : sourceCode;

  const workerBootstrap = `
    self.onmessage = async (event) => {
      const code = event.data;
      const out = [];
      const err = [];
      const formatArg = (arg) => {
        if (typeof arg === 'string') return arg;
        if (arg instanceof Error) return arg.stack || arg.message;
        try { return JSON.stringify(arg); } catch { return String(arg); }
      };
      const fakeConsole = {
        log: (...args) => out.push(args.map(formatArg).join(' ')),
        info: (...args) => out.push(args.map(formatArg).join(' ')),
        warn: (...args) => err.push('[warn] ' + args.map(formatArg).join(' ')),
        error: (...args) => err.push(args.map(formatArg).join(' ')),
        table: (data) => out.push(formatArg(data)),
      };
      const blocked = () => { throw new Error('Network & worker imports disabled in Sandbox'); };
      try {
        const AsyncFn = Object.getPrototypeOf(async function(){}).constructor;
        const fn = new AsyncFn('console', 'fetch', 'XMLHttpRequest', 'WebSocket', 'importScripts', code);
        await fn(fakeConsole, blocked, undefined, undefined, blocked);
        await new Promise((resolve) => setTimeout(resolve, 25));
        self.postMessage({ stdout: out.join('\\n'), stderr: err.join('\\n') });
      } catch (e) {
        self.postMessage({
          stdout: out.join('\\n'),
          stderr: [err.join('\\n'), e && e.message ? (e.name + ': ' + e.message) : String(e)]
            .filter(Boolean)
            .join('\\n')
        });
      }
    };
  `;

  const start = performance.now();
  const blob = new Blob([workerBootstrap], { type: 'application/javascript' });
  const blobUrl = URL.createObjectURL(blob);

  return new Promise((resolve) => {
    let settled = false;
    const worker = new Worker(blobUrl);

    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(blobUrl);
    };

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({
        executed: true,
        stdout: '',
        stderr: `TimeoutError: Thời gian thực thi vượt quá ${timeoutMs}ms (nghi ngờ vòng lặp vô hạn).`,
        timeMs: Math.round(performance.now() - start),
      });
    }, timeoutMs);

    worker.onmessage = (evt: MessageEvent<{ stdout: string; stderr: string }>) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve({
        executed: true,
        stdout: evt.data?.stdout || '',
        stderr: evt.data?.stderr || '',
        timeMs: Math.max(4, Math.round(performance.now() - start)),
      });
    };

    worker.onerror = (evt) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      cleanup();
      resolve({
        executed: true,
        stdout: '',
        stderr: evt.message || 'SyntaxError trong mã JavaScript/TypeScript.',
        timeMs: Math.max(4, Math.round(performance.now() - start)),
      });
    };

    worker.postMessage(runnableCode);
  });
}
