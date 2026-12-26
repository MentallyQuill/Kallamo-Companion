export interface PMNode {
  type: string;
  attrs?: Record<string, any>;
  content?: PMNode[];
  marks?: Array<{ type: string; attrs?: Record<string, any> }>;
  text?: string;
}

export function extractText(node?: PMNode | null): string {
  if (!node || typeof node !== 'object') return '';
  if (typeof node.text === 'string') return node.text;
  if (!Array.isArray(node.content)) return '';
  const join = ['doc', 'blockquote', 'bulletList', 'orderedList', 'table', 'tableRow'].includes(node.type) ? '\n' : '';
  return node.content.map(extractText).join(join);
}

export function countDocumentWords(doc?: PMNode | null): number {
  const text = extractText(doc).trim();
  return text ? text.split(/\s+/).filter(Boolean).length : 0;
}

export function hasRichDesktopNodes(node?: PMNode | null): boolean {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'table') return true;
  if (Array.isArray(node.marks) && node.marks.some(m => m.type === 'entityRef' || m.type === 'textStyle')) return true;
  return Array.isArray(node.content) && node.content.some(hasRichDesktopNodes);
}

function serializeInline(nodes?: PMNode[]): string {
  if (!Array.isArray(nodes)) return '';
  return nodes.map(node => {
    if (node.type === 'hardBreak') return '\n';
    if (node.type !== 'text') return serializeInline(node.content);
    let out = node.text || '';
    for (const mark of node.marks || []) {
      if (mark.type === 'code') out = `\`${out}\``;
      else if (mark.type === 'bold') out = `**${out}**`;
      else if (mark.type === 'italic') out = `*${out}*`;
      else if (mark.type === 'strike') out = `~~${out}~~`;
    }
    return out;
  }).join('');
}

export function proseMirrorToMarkdown(doc?: PMNode | null): string {
  if (!doc || !Array.isArray(doc.content)) return '';
  const blocks: string[] = [];
  for (const node of doc.content) {
    if (node.type === 'heading') {
      const level = Math.max(1, Math.min(3, Number(node.attrs?.level) || 2));
      blocks.push(`${'#'.repeat(level)} ${serializeInline(node.content)}`);
    } else if (node.type === 'paragraph') {
      blocks.push(serializeInline(node.content));
    } else if (node.type === 'blockquote') {
      const inner = proseMirrorToMarkdown(node).split('\n').map(l => `> ${l}`).join('\n');
      blocks.push(inner);
    } else if (node.type === 'bulletList') {
      const lines = (node.content || []).map(item => `- ${proseMirrorToMarkdown(item).replace(/\n+/g, ' ')}`);
      blocks.push(lines.join('\n'));
    } else if (node.type === 'orderedList') {
      const lines = (node.content || []).map((item, idx) => `${idx + 1}. ${proseMirrorToMarkdown(item).replace(/\n+/g, ' ')}`);
      blocks.push(lines.join('\n'));
    } else if (node.type === 'horizontalRule') {
      blocks.push('---');
    } else if (node.type === 'codeBlock') {
      blocks.push(`\`\`\`\n${extractText(node)}\n\`\`\``);
    } else {
      const text = extractText(node).trim();
      if (text) blocks.push(text);
    }
  }
  return blocks.join('\n\n').trim();
}

function parseInlineMarkdown(text: string): PMNode[] {
  if (!text) return [];
  const nodes: PMNode[] = [];
  const pattern = /`([^`\n]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|~~([^~\n]+)~~/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > cursor) nodes.push({ type: 'text', text: text.slice(cursor, index) });
    if (match[1] !== undefined) nodes.push({ type: 'text', text: match[1], marks: [{ type: 'code' }] });
    else if (match[2] !== undefined) nodes.push({ type: 'text', text: match[2], marks: [{ type: 'bold' }] });
    else if (match[3] !== undefined) nodes.push({ type: 'text', text: match[3], marks: [{ type: 'italic' }] });
    else if (match[4] !== undefined) nodes.push({ type: 'text', text: match[4], marks: [{ type: 'strike' }] });
    cursor = index + match[0].length;
  }
  if (cursor < text.length) nodes.push({ type: 'text', text: text.slice(cursor) });
  return nodes;
}

export function markdownToProseMirror(markdown: string): PMNode {
  const normalized = String(markdown || '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) return { type: 'doc', content: [{ type: 'paragraph' }] };
  const rawBlocks = normalized.split(/\n{2,}/);
  const content: PMNode[] = [];
  for (const raw of rawBlocks) {
    const block = raw.trim();
    if (!block) continue;
    if (/^(?:---|___|\*\*\*)$/.test(block)) {
      content.push({ type: 'horizontalRule' });
      continue;
    }
    if (block === '* * *') {
      content.push({ type: 'paragraph', attrs: { textAlign: 'center' }, content: [{ type: 'text', text: '* * *' }] });
      continue;
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(block);
    if (heading) {
      content.push({ type: 'heading', attrs: { level: heading[1].length }, content: parseInlineMarkdown(heading[2]) });
      continue;
    }
    const lines = block.split('\n');
    if (lines.every(l => /^>\s?/.test(l))) {
      const inner = lines.map(l => l.replace(/^>\s?/, '')).join('\n');
      content.push({ type: 'blockquote', content: [{ type: 'paragraph', content: parseInlineMarkdown(inner) }] });
      continue;
    }
    if (lines.every(l => /^[-*]\s+/.test(l))) {
      content.push({
        type: 'bulletList',
        content: lines.map(l => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: parseInlineMarkdown(l.replace(/^[-*]\s+/, '')) }],
        })),
      });
      continue;
    }
    if (lines.every(l => /^\d+\.\s+/.test(l))) {
      content.push({
        type: 'orderedList',
        content: lines.map(l => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: parseInlineMarkdown(l.replace(/^\d+\.\s+/, '')) }],
        })),
      });
      continue;
    }
    const inlineNodes: PMNode[] = [];
    lines.forEach((line, idx) => {
      if (idx > 0) inlineNodes.push({ type: 'hardBreak' });
      inlineNodes.push(...parseInlineMarkdown(line));
    });
    content.push({ type: 'paragraph', ...(inlineNodes.length ? { content: inlineNodes } : {}) });
  }
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] };
}

export function isLightHex(hex?: string | null): boolean {
  if (!hex || typeof hex !== 'string') return true;
  const clean = hex.replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(clean)) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 140;
}
