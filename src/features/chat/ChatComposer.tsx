import { memo } from 'react';
import { ChevronDown, LoaderCircle, SendHorizontal, Square } from 'lucide-react';

export function isComposerSubmitKey(_event?: { key: string; shiftKey: boolean; nativeEvent?: { isComposing?: boolean } }) {
  return false;
}

export const ChatComposer = memo(function ChatComposer({ draft, onChange, onSend, onCancel, isGenerating, sending = false, targets = [], targetId, onTarget, offline = false }: {
  draft: string;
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
  const showStop = isGenerating && !sending;
  return (
    <div className="ws-composer rounded-[1.125rem] border border-border-default py-1.5 pl-3.5 pr-2 focus-within:border-accent/50">
      <textarea aria-label="Message" value={draft} onChange={event => onChange(event.target.value)} rows={2} className="block w-full resize-none bg-transparent py-2 text-text-primary focus:outline-none" placeholder="Write a message…" />
      <div className="flex min-w-0 items-center gap-2">
        {targets.length > 0 && <label className="relative inline-flex min-h-11 min-w-0 items-center gap-1 text-xs font-medium text-text-secondary">
          <span className="truncate">{targets.find(t => t.id === targetId)?.name || 'Reply target'}</span><ChevronDown size={15} className="shrink-0 text-text-muted" />
          <select aria-label="Reply target" value={targetId || ''} onChange={event => onTarget?.(event.target.value)} className="absolute inset-0 h-full w-full opacity-0">
          {targets.map(target => <option key={target.id} value={target.id}>{target.name}</option>)}
          </select>
        </label>}
        {!targets.length && <span className="text-xs text-text-muted">No reply target configured</span>}
        <span className="flex-1" />
        <button type="button" disabled={offline || sending || (!showStop && (!draft.trim() || !targetId))} aria-label={showStop ? 'Stop generating' : sending ? 'Sending message' : 'Send message'} onClick={showStop ? onCancel : onSend} className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-on-accent disabled:opacity-45">
          {showStop ? <Square size={16} fill="currentColor" /> : sending ? <LoaderCircle size={18} className="motion-safe:animate-spin" /> : <SendHorizontal size={20} />}
        </button>
      </div>
    </div>
  );
});
