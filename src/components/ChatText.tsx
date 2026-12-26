import type { ReactNode } from 'react';

/** Bold and inline code only. Everything else stays plain text; no HTML is ever injected. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*\n]+\*\*|`[^`\n]+`)/).map((part, i) => {
    if (/^\*\*[^*\n]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (/^`[^`\n]+`$/.test(part)) return <code key={i}>{part.slice(1, -1)}</code>;
    return part;
  });
}

type Block = { kind: 'p' | 'ul' | 'ol'; lines: string[]; start?: number };

export function parseReply(text: string): Block[] {
  const blocks: Block[] = [];
  let open: Block | null = null;
  let gap = false;
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) { gap = true; continue; }
    const bullet = line.match(/^[*•-]\s+(.+)$/);
    const number = line.match(/^(\d{1,3})[.)]\s+(.+)$/);
    const kind = bullet ? 'ul' : number ? 'ol' : 'p';
    const value = bullet?.[1] ?? number?.[2] ?? line.replace(/^#{1,6}\s+/, '');
    // Blank lines end a paragraph, but models often leave them between list items.
    if (open && open.kind === kind && (kind !== 'p' || !gap)) open.lines.push(value);
    else blocks.push(open = { kind, lines: [value], ...(number ? { start: Number(number[1]) } : {}) });
    gap = false;
  }
  return blocks;
}

export function ChatText({ text }: { text: string }) {
  return <div className="chat-text">{parseReply(text).map((block, i) => {
    if (block.kind === 'ul') return <ul key={i}>{block.lines.map((line, j) => <li key={j}>{inline(line)}</li>)}</ul>;
    if (block.kind === 'ol') return <ol key={i} start={block.start}>{block.lines.map((line, j) => <li key={j}>{inline(line)}</li>)}</ol>;
    return <p key={i}>{inline(block.lines.join('\n'))}</p>;
  })}</div>;
}
