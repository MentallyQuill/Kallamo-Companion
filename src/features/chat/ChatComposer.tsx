import { memo, useRef, useState } from 'react';
import { Check, ChevronDown, LoaderCircle, Search, SendHorizontal, SpellCheck, Square, Workflow, X } from 'lucide-react';
import { AnchoredMenu } from '../../components/AnchoredMenu';
import { useSpellcheckPreference, writeSpellcheckPreference } from '../../lib/spellcheck-preference';

// Touch keyboards keep Enter as a newline. With a mouse and physical keyboard,
// Enter (or Ctrl/Cmd+Enter) sends and Shift+Enter inserts a newline.
export function isComposerSubmitKey(event?: { key: string; shiftKey: boolean; ctrlKey?: boolean; metaKey?: boolean; nativeEvent?: { isComposing?: boolean } }, desktopInput = false) {
  if (!event || event.key !== 'Enter' || event.nativeEvent?.isComposing) return false;
  if (event.ctrlKey || event.metaKey) return true;
  return desktopInput && !event.shiftKey;
}

function hasDesktopInput() {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

export function filterReplyTargets(targets: any[], query: string) {
  const needle = query.trim().toLowerCase();
  if (!needle) return targets;
  return targets.filter(target => [target.name, target.model, target.provider, target.type]
    .some(value => String(value || '').toLowerCase().includes(needle)));
}

export const ChatComposer = memo(function ChatComposer({ draft, draftStatus, onChange, onSend, onCancel, isGenerating, sending = false, targets = [], targetId, onTarget, offline = false }: {
  draft: string;
  draftStatus?: React.ReactNode;
  onChange: (value: string) => void;
  onSend: () => void;
  onCancel: () => void;
  isGenerating: boolean;
  sending?: boolean;
  targets?: any[];
  targetId?: string | null;
  onTarget?: (id: string) => void;
  offline?: boolean;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const spellCheck = useSpellcheckPreference();
  const showStop = isGenerating && !sending;
  const activeTarget = targets.find(t => t.id === targetId);
  const matches = filterReplyTargets(targets, query);
  const closePicker = () => { setPickerOpen(false); setQuery(''); };

  return (
    <div className="ws-composer rounded-[1.125rem] border border-border-default py-1.5 pl-3.5 pr-2 focus-within:border-accent/50">
      <textarea aria-label="Message" value={draft} spellCheck={spellCheck} onChange={event => onChange(event.target.value)} rows={2} onKeyDown={event => {
        if (!isComposerSubmitKey(event, hasDesktopInput())) return;
        event.preventDefault();
        if (!offline && !sending && !showStop && draft.trim() && targetId) onSend();
      }} className="block w-full resize-none bg-transparent py-2 text-text-primary focus:outline-none" placeholder="Write a message…" />
      <div className="flex min-w-0 items-center gap-2">
        {targets.length > 0 && <>
          <button ref={triggerRef} type="button" aria-label="Reply target" aria-haspopup="dialog" aria-expanded={pickerOpen}
            onClick={() => { setPickerOpen(open => !open); setQuery(''); }}
            className="inline-flex min-h-11 min-w-0 items-center gap-1.5 rounded-control pr-1 text-xs font-medium text-text-secondary hover:text-text-primary">
            {activeTarget?.type === 'workflow'
              ? <Workflow size={13} aria-hidden="true" className="shrink-0 text-accent" />
              : activeTarget && <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ backgroundColor: activeTarget.color || 'var(--app-accent)' }} />}
            <span className="truncate">{activeTarget?.name || 'Reply target'}</span>
            <ChevronDown size={15} className={`shrink-0 text-text-muted transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
          </button>
          {pickerOpen && <AnchoredMenu anchor={triggerRef} align="left" dialogLabel="Choose reply profile" close={closePicker}>
            <div className="flex items-center gap-2 border-b border-border-subtle px-2 text-text-muted">
              <Search aria-hidden="true" size={15} />
              <input aria-label="Search profiles" placeholder="Search profiles" value={query}
                onChange={event => setQuery(event.target.value)}
                className="min-h-11 min-w-0 flex-1 bg-transparent text-[16px] text-text-primary focus:outline-none" />
              <button type="button" aria-label="Close profile picker" onClick={closePicker}
                className="grid size-11 shrink-0 place-items-center text-text-muted hover:text-text-primary"><X size={16} /></button>
            </div>
            <div className="max-h-60 overflow-y-auto overscroll-contain pt-1">
              {matches.map(target => {
                const selected = target.id === targetId;
                const detail = target.type === 'workflow' ? 'Workflow' : target.model || target.provider || '';
                return <button key={target.id} type="button" aria-label={`Select ${target.name}`}
                  onClick={() => { closePicker(); onTarget?.(target.id); }}
                  className={`flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left text-xs font-medium wrap-anywhere hover:bg-tint/5 ${selected ? 'bg-tint/[0.06]' : ''}`}>
                  {target.type === 'workflow'
                    ? <Workflow size={15} aria-hidden="true" className="shrink-0 text-accent" />
                    : <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: target.color || 'var(--app-accent)' }} />}
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug text-text-primary">{target.name}</span>
                    {detail && <span className="block truncate text-[0.6875rem] font-normal text-text-muted">{detail}</span>}
                  </span>
                  {selected && <Check size={15} aria-hidden="true" className="shrink-0 text-accent" />}
                </button>;
              })}
              {!matches.length && <p className="p-2 text-xs text-text-muted">No matching profiles.</p>}
            </div>
          </AnchoredMenu>}
        </>}
        {!targets.length && <span className="text-xs text-text-muted">No reply target configured</span>}
        <span className="flex-1" />
        {draftStatus}
        <button
          type="button"
          aria-label={spellCheck ? 'Browser spell check: On' : 'Browser spell check: Off'}
          aria-pressed={spellCheck}
          onClick={() => writeSpellcheckPreference(!spellCheck)}
          className={`grid size-10 shrink-0 place-items-center rounded-full transition-colors [&>svg]:transition-opacity hover:bg-tint/5 ${spellCheck ? 'text-text-primary' : 'text-text-muted [&>svg]:opacity-45 hover:[&>svg]:opacity-85 hover:text-text-primary'}`}
        >
          <SpellCheck size={17} aria-hidden="true" />
        </button>
        <button type="button" disabled={offline || sending || (!showStop && (!draft.trim() || !targetId))} aria-label={showStop ? 'Stop generating' : sending ? 'Sending message' : 'Send message'} onClick={showStop ? onCancel : onSend} className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent disabled:opacity-45">
          {showStop ? <Square size={16} fill="currentColor" /> : sending ? <LoaderCircle size={18} className="motion-safe:animate-spin" /> : <SendHorizontal size={20} />}
        </button>
      </div>
    </div>
  );
});
