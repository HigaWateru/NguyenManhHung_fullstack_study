const TOKEN_REGEX = new RegExp(
  [
    // 1. Comments (//..., /*...*/, -- ... for SQL, or # ... for YAML/Shell)
    '(\\/\\/.*$|\\/\\*[\\s\\S]*?\\*\\/|--.*$|#.*$)',
    // 2. JSON property keys ("key":)
    '("(?:\\\\.|[^"\\\\])*"(?=\\s*:))',
    // 3. Strings ("...", '...', `...`)
    '("(?:\\\\.|[^"\\\\])*"|\'(?:\\\\.|[^\'\\\\])*\'|`(?:\\\\.|[^`\\\\])*`)',
    // 4. Java/Spring Annotations (@FeignClient, @Entity, etc.)
    '(@[A-Za-z_][A-Za-z0-9_]*)',
    // 5. YAML property keys at start of line
    '(^[ \\t]*[a-zA-Z0-9_-]+(?=\\s*:))',
    // 6. Control flow & SQL/Shell actions
    '\\b(import|from|export|package|return|if|else|for|while|try|catch|finally|throw|async|await|new|SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|ON|GROUP|BY|ORDER|LIMIT|CREATE|INDEX|TABLE|BEGIN|COMMIT|ROLLBACK|UPDATE|INSERT|INTO|VALUES|DELETE|SET|FOR|EXPLAIN|ANALYZE|AND|OR|NOT|EXISTS|AS|DESC|ASC|WORKDIR|COPY|RUN|USER|EXPOSE|CMD|ENTRYPOINT|ENV|ARG|docker|kubectl)\\b',
    // 7. Language keywords
    '\\b(public|private|protected|class|interface|record|enum|extends|implements|function|const|let|var|type|static|final|void|boolean|int|long|double|true|false|null|undefined)\\b',
    // 8. Standard Types / Classes (PascalCase identifiers or TS utility types)
    '\\b([A-Z][A-Za-z0-9_]*|unknown|string|number)\\b',
    // 9. Numbers
    '\\b(\\d+(?:\\.\\d+)?)\\b',
  ].join('|'),
  'gm'
);

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Single-pass VSCode Dark+ Syntax Highlighter cho Java, TypeScript, JSON, YAML, SQL và Dockerfile.
 */
export function highlightCodeToHtml(code: string): string {
  if (!code) return '';
  let result = '';
  let lastIndex = 0;

  TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = TOKEN_REGEX.exec(code)) !== null) {
    if (match.index > lastIndex) {
      result += escapeHtml(code.slice(lastIndex, match.index));
    }

    const full = match[0];
    const escaped = escapeHtml(full);

    if (match[1] !== undefined) {
      result += `<span class="tok-cmt">${escaped}</span>`;
    } else if (match[2] !== undefined) {
      result += `<span class="tok-key">${escaped}</span>`;
    } else if (match[3] !== undefined) {
      result += `<span class="tok-str">${escaped}</span>`;
    } else if (match[4] !== undefined) {
      result += `<span class="tok-ann">${escaped}</span>`;
    } else if (match[5] !== undefined) {
      result += `<span class="tok-key">${escaped}</span>`;
    } else if (match[6] !== undefined) {
      result += `<span class="tok-ctrl">${escaped}</span>`;
    } else if (match[7] !== undefined) {
      result += `<span class="tok-kw">${escaped}</span>`;
    } else if (match[8] !== undefined) {
      result += `<span class="tok-type">${escaped}</span>`;
    } else if (match[9] !== undefined) {
      result += `<span class="tok-num">${escaped}</span>`;
    } else {
      result += escaped;
    }

    lastIndex = TOKEN_REGEX.lastIndex;
  }

  if (lastIndex < code.length) {
    result += escapeHtml(code.slice(lastIndex));
  }

  // Giữ dòng trống cuối cùng khi người dùng nhấn Enter ở cuối file
  if (code.endsWith('\n')) {
    result += ' ';
  }

  return result;
}

/**
 * Splits highlighted HTML into per-line HTML strings so line-number gutters stay aligned 1:1
 * even when tokens (such as block comments or multi-line strings) span multiple lines.
 */
export function highlightCodeLines(code: string): string[] {
  const normalized = (code || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (!normalized) {
    return [''];
  }
  const highlighted = highlightCodeToHtml(normalized);
  const rawLines = highlighted.split('\n');
  const openTagRegex = /<span class="([^"]+)">|<\/span>/g;
  const openStack: string[] = [];

  return rawLines.map((line) => {
    const prefix = openStack.map((cls) => `<span class="${cls}">`).join('');
    openTagRegex.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = openTagRegex.exec(line)) !== null) {
      if (m[1]) {
        openStack.push(m[1]);
      } else if (openStack.length > 0) {
        openStack.pop();
      }
    }
    const suffix = '</span>'.repeat(openStack.length);
    const full = `${prefix}${line}${suffix}`;
    return full.length > 0 ? full : ' ';
  });
}
