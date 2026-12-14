export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string; id: string }
  | { type: 'code'; language: string; code: string; isDiagram: boolean }
  | { type: 'blockquote'; variant: 'goal' | 'note' | 'tip' | 'warning' | 'default'; lines: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'list'; ordered: boolean; items: Array<{ text: string; children: string[] }> }
  | { type: 'hr' }
  | { type: 'paragraph'; text: string };

export type ReadingDifficultyFilter =
  | 'Tất cả'
  | 'Beginner'
  | 'Intermediate'
  | 'Advanced'
  | 'Expert';

function slugifyHeading(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'section'
  );
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function classifyCalloutVariant(
  lines: string[]
): 'goal' | 'note' | 'tip' | 'warning' | 'default' {
  const joined = lines.join(' ').toLowerCase();
  if (joined.includes('mục tiêu')) return 'goal';
  if (
    joined.includes('[!warning]') ||
    joined.includes('[!caution]') ||
    joined.includes('cảnh báo') ||
    joined.includes('lưu ý')
  ) {
    return 'warning';
  }
  if (
    joined.includes('[!tip]') ||
    joined.includes('best practice') ||
    joined.includes('mẹo')
  ) {
    return 'tip';
  }
  if (joined.includes('[!note]')) return 'note';
  return 'default';
}

function isHorizontalRule(line: string): boolean {
  return /^(?:-{3,}|\*{3,}|_{3,})$/.test(line.trim());
}

function isOrderedItem(line: string): RegExpMatchArray | null {
  return line.match(/^(\s*)\d+\.\s+(.*)$/);
}

function isUnorderedItem(line: string): RegExpMatchArray | null {
  return line.match(/^(\s*)[-*+]\s+(.*)$/);
}

function isBlockStarter(lines: string[], idx: number): boolean {
  const line = lines[idx];
  const trimmed = line.trim();
  if (!trimmed) return true;
  if (/^#{1,4}\s+/.test(trimmed)) return true;
  if (trimmed.startsWith('```')) return true;
  if (trimmed.startsWith('>')) return true;
  if (isHorizontalRule(trimmed)) return true;
  if (isUnorderedItem(line) || isOrderedItem(line)) return true;
  if (
    trimmed.includes('|') &&
    idx + 1 < lines.length &&
    isTableSeparatorRow(lines[idx + 1])
  ) {
    return true;
  }
  return false;
}

export function parseMarkdownBlocks(rawMarkdown: string): MarkdownBlock[] {
  const normalized = (rawMarkdown || '').replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  const usedIds = new Map<string, number>();

  function uniqueHeadingId(text: string): string {
    const base = slugifyHeading(text);
    const count = usedIds.get(base) ?? 0;
    usedIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  }

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. Fenced code block (supports diagrams & syntax-highlighted code demos)
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim().toLowerCase();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length && lines[i].trim().startsWith('```')) {
        i += 1;
      }
      const code = codeLines.join('\n').replace(/\n+$/, '');
      const isDiagram =
        lang === 'text' ||
        lang === 'ascii' ||
        lang === 'diagram' ||
        /[┌┐└┘│─▼▲►◄├┤┬┴┼]/.test(code);
      blocks.push({ type: 'code', language: lang || 'text', code, isDiagram });
      continue;
    }

    // 2. Headings (# to ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4;
      const text = headingMatch[2].trim();
      blocks.push({ type: 'heading', level, text, id: uniqueHeadingId(text) });
      i += 1;
      continue;
    }

    // 3. Horizontal rule (--- / *** / ___)
    if (isHorizontalRule(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // 4. Multi-line blockquote / callout
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const cleaned = lines[i].trim().replace(/^>\s?/, '');
        if (cleaned.trim()) {
          quoteLines.push(cleaned);
        }
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({
          type: 'blockquote',
          variant: classifyCalloutVariant(quoteLines),
          lines: quoteLines,
        });
      }
      continue;
    }

    // 5. GFM Pipe Table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparatorRow(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      const rows: string[][] = [];
      i += 2;
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // 6. Ordered or Unordered Lists (with indented nested items)
    const unorderedStart = isUnorderedItem(line);
    const orderedStart = isOrderedItem(line);
    if (unorderedStart || orderedStart) {
      const ordered = Boolean(orderedStart);
      const baseIndent = (unorderedStart || orderedStart)![1].length;
      const items: Array<{ text: string; children: string[] }> = [];

      while (i < lines.length) {
        const cur = lines[i];
        if (!cur.trim()) {
          // Allow single blank line inside long list only if next non-blank line continues same list
          if (i + 1 < lines.length && (isUnorderedItem(lines[i + 1]) || isOrderedItem(lines[i + 1]))) {
            i += 1;
            continue;
          }
          break;
        }
        const mUn = isUnorderedItem(cur);
        const mOr = isOrderedItem(cur);
        const matched = mUn || mOr;
        if (!matched) {
          // Continuation line wrapped under previous item
          if (items.length > 0 && /^\s{2,}\S/.test(cur)) {
            items[items.length - 1].text += ' ' + cur.trim();
            i += 1;
            continue;
          }
          break;
        }

        const indent = matched[1].length;
        const itemText = matched[2].trim();
        if (indent > baseIndent && items.length > 0) {
          items[items.length - 1].children.push(itemText);
        } else {
          if (Boolean(mOr) !== ordered && items.length > 0) {
            break;
          }
          items.push({ text: itemText, children: [] });
        }
        i += 1;
      }

      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // 7. Paragraph: group contiguous prose lines until a blank line or another block starter
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length && lines[i].trim() !== '' && !isBlockStarter(lines, i)) {
      paraLines.push(lines[i].trim());
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return blocks;
}

export function filterMarkdownByLevel(
  blocks: MarkdownBlock[],
  levelFilter: ReadingDifficultyFilter
): MarkdownBlock[] {
  if (levelFilter === 'Tất cả') {
    return blocks;
  }

  const needle = levelFilter.toLowerCase();
  const matchIdx = blocks.findIndex(
    (b) => b.type === 'heading' && b.text.toLowerCase().includes(needle)
  );
  if (matchIdx === -1) {
    return blocks;
  }

  const matchedHeading = blocks[matchIdx] as Extract<MarkdownBlock, { type: 'heading' }>;
  const firstH2Idx = blocks.findIndex((b) => b.type === 'heading' && b.level === 2);
  const introEnd = firstH2Idx > 0 ? Math.min(firstH2Idx, matchIdx) : Math.min(matchIdx, 2);
  const intro = blocks.slice(0, introEnd);

  const sectionBlocks: MarkdownBlock[] = [matchedHeading];
  for (let i = matchIdx + 1; i < blocks.length; i += 1) {
    const cur = blocks[i];
    if (cur.type === 'heading' && cur.level <= matchedHeading.level) {
      break;
    }
    sectionBlocks.push(cur);
  }

  return [...intro, ...sectionBlocks];
}
