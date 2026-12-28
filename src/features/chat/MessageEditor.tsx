import { Fragment, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import { useVisibleViewport } from '../../lib/use-visible-viewport';
import { useSpellcheckPreference } from '../../lib/spellcheck-preference';

// Mirror MessageMarkdown's dialogue markers while preserving exact raw text
// metrics so the backdrop stays aligned with the transparent textarea.
function highlightQuotes(text: string): ReactNode {
  const pattern = /`[^`\n]+`|\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^\s)]+\)|["“„‟][^"“”„‟\n]+["”]|«[^«»\n]+»/g;
  const nodes: ReactNode[] = [];
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    const token = match[0];
    const index = match.index;
    if (index > cursor) nodes.push(text.slice(cursor, index));
    if (token.startsWith('`') || token.startsWith('[')) {
      nodes.push(token);
    } else {
      nodes.push(<span key={index} className="dialogue" data-mark={token[0] === '«' ? 'guillemets' : 'quotes'}>{token}</span>);
    }
    cursor = index + token.length;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

function highlightLine(line: string): ReactNode {
  return line.split(/(`[^`]*`|\[[^\]]+\]\((?:https?:\/\/|mailto:)[^\s)]+\))/).map((part, index) => {
    if (index % 2) return <Fragment key={index}>{part}</Fragment>;
    const lead = index === 0 && /^(\s*[—–]\s*)(.*)$/.exec(part);
    if (lead) {
      return <Fragment key={index}>{lead[1]}{lead[2].split(/(\s[—–](?=\s|$)\s*)/).map((piece, i) =>
        i % 4 === 0 && piece.trim() ? <span key={i} className="dialogue" data-mark="dash">{highlightQuotes(piece)}</span>
          : <Fragment key={i}>{highlightQuotes(piece)}</Fragment>)}</Fragment>;
    }
    return <Fragment key={index}>{part.split(/((?<=^|\s)[—–][^—–]+[—–](?=\s|[.,;:!?…]|$))/).map((piece, i) =>
      i % 2 ? <Fragment key={i}>{piece[0]}<span className="dialogue" data-mark="dash">{highlightQuotes(piece.slice(1, -1))}</span>{piece.at(-1)}</Fragment>
        : <Fragment key={i}>{highlightQuotes(piece)}</Fragment>)}</Fragment>;
  });
}

function highlightDialogue(raw: string): ReactNode {
  const text = raw.replace(/\r\n?/g, '\n');
  const chunks = text.split(/(```[\s\S]*?```)/);
  const rendered = chunks.map((chunk, chunkIndex) => {
    if (chunkIndex % 2) return <Fragment key={chunkIndex}>{chunk}</Fragment>;
    const lines = chunk.split('\n');
    return <Fragment key={chunkIndex}>{lines.map((line, i) => <Fragment key={i}>{i > 0 && '\n'}{highlightLine(line)}</Fragment>)}</Fragment>;
  });
  return text.endsWith('\n') ? <>{rendered}{'\u200b'}</> : rendered;
}

export function MessageEditor({ message, onClose, onSave }: {
  message: { id: string; role: string; content: string };
  onClose: () => void;
  onSave: (content: string) => void | Promise<void>;
}) {
  const dialog = useVisibleViewport<HTMLDialogElement>();
  const backdrop = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(message.content ?? '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const spellCheck = useSpellcheckPreference();
  const highlighted = useMemo(() => highlightDialogue(text), [text]);

  const syncBackdrop = () => {
    const mirror = backdrop.current;
    const input = textarea.current;
    if (!mirror || !input) return;
    mirror.style.width = input.clientWidth + 'px';
    mirror.scrollTop = input.scrollTop;
    mirror.scrollLeft = input.scrollLeft;
  };

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    textarea.current?.focus({ preventScroll: true });
    syncBackdrop();
    const input = textarea.current;
    const observer = input ? new ResizeObserver(syncBackdrop) : null;
    if (input && observer) observer.observe(input);
    return () => {
      observer?.disconnect();
      element.close();
    };
  }, [dialog]);

  useLayoutEffect(syncBackdrop, [text]);

  async function save() {
    if (saving || !text.trim()) return;
    setSaving(true);
    setFailed(false);
    try {
      await onSave(text);
      onClose();
    } catch {
      setFailed(true);
      setSaving(false);
    }
  }

  return <dialog ref={dialog} aria-label="Edit message" onClick={event => {
    if (event.target === event.currentTarget && !saving) onClose();
  }} onCancel={event => {
    event.preventDefault();
    if (!saving) onClose();
  }} className="message-editor fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-surface-panel p-0 text-text-primary open:flex open:flex-col md:bg-surface-overlay/70 md:p-6 md:open:items-center md:open:justify-center">
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface-panel md:h-[min(82dvh,48rem)] md:w-full md:max-w-3xl md:flex-none md:rounded-[1.125rem] md:border md:border-border-default md:shadow-overlay">
    <div className="message-editor-surface relative min-h-0 flex-1 overflow-hidden">
      <div ref={backdrop} aria-hidden="true"
        className="message-editor-layer message-editor-backdrop pointer-events-none absolute inset-y-0 left-0 text-text-primary">
        {highlighted}
      </div>
      <textarea ref={textarea} aria-label={`Edit ${message.role === 'user' ? '' : 'AI '}message ${message.id}`}
        value={text} readOnly={saving} spellCheck={spellCheck} onChange={event => setText(event.target.value)}
        onKeyDown={event => {
          if ((event.ctrlKey || event.metaKey) && event.key === 'Enter' && text.trim() && text !== message.content) {
            event.preventDefault();
            void save();
          }
        }}
        onScroll={syncBackdrop}
        className="message-editor-layer message-editor-input relative block size-full resize-none overflow-y-auto overscroll-contain bg-transparent caret-accent outline-none selection:bg-accent/30" />
    </div>
    <div className="message-editor-footer shrink-0 border-t border-border-subtle">
      {failed && <p role="alert" className="mb-1 text-xs text-status-danger">Couldn’t save changes. Try again.</p>}
      <div className="message-editor-actions flex items-center justify-end">
        {saving && <p role="status" className="mr-auto flex items-center gap-2 text-xs font-medium text-accent">
          <LoaderCircle size={15} aria-hidden="true" className="shrink-0 motion-safe:animate-spin" />
          Applying to workspace…
        </p>}
        <button type="button" disabled={saving} onClick={onClose}
          className="message-editor-btn inline-flex items-center justify-center rounded-control border border-border-default bg-surface-panel/70 text-xs font-semibold tracking-wide text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary disabled:opacity-45">Cancel</button>
        <button type="button" disabled={saving || !text.trim() || text === message.content} onClick={save}
          className="message-editor-btn inline-flex items-center justify-center rounded-control bg-accent/90 text-xs font-semibold tracking-wide text-on-accent transition-colors hover:bg-accent disabled:opacity-45">Save</button>
      </div>
    </div>
    </div>
  </dialog>;
}
