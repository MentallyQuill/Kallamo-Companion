export function ChatComposer({ draft, onChange, onSend, onCancel, isGenerating, targets = [], targetId, onTarget }: {
  draft: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onCancel: () => void;
  isGenerating: boolean;
  targets?: any[];
  targetId?: string | null;
  onTarget?: (id: string) => void;
}) {
  return (
    <div className="glass-panel glass-dense rounded-[1.125rem] border border-border-default p-3">
      <textarea aria-label="Message" value={draft} onChange={event => onChange(event.target.value)} rows={2} className="w-full resize-none bg-transparent p-1 text-sm text-text-primary focus:outline-none" placeholder="Write a message…" />
      <div className="flex items-center gap-2">
        {targets.length > 0 && <select aria-label="Reply target" value={targetId || ''} onChange={event => onTarget?.(event.target.value)} className="rounded-control border border-border-default bg-surface-input p-2 text-xs">
          {targets.map(target => <option key={target.id} value={target.id}>{target.name}</option>)}
        </select>}
        <span className="flex-1" />
        <button type="button" aria-label={isGenerating ? 'Stop generating' : 'Send message'} onClick={isGenerating ? onCancel : onSend} className="flex min-h-11 min-w-11 items-center justify-center rounded-full bg-accent text-on-accent">{isGenerating ? '■' : '➤'}</button>
      </div>
    </div>
  );
}
