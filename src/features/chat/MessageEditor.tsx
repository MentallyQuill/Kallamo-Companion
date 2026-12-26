import { useLayoutEffect, useState } from 'react';
import { useVisibleViewport } from '../../lib/use-visible-viewport';

export function MessageEditor({ message, onClose, onSave }: {
  message: { id: string; role: string; content: string };
  onClose: () => void;
  onSave: (content: string) => void | Promise<void>;
}) {
  const dialog = useVisibleViewport<HTMLDialogElement>();
  const [text, setText] = useState(message.content ?? '');
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    element.querySelector('textarea')!.focus({ preventScroll: true });
    return () => element.close();
  }, [dialog]);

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

  return <dialog ref={dialog} aria-label="Edit message" onCancel={event => {
    event.preventDefault();
    if (!saving) onClose();
  }} className="message-editor fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-surface-panel p-0 text-text-primary open:flex open:flex-col">
    <textarea aria-label={`Edit ${message.role === 'user' ? '' : 'AI '}message ${message.id}`}
      value={text} readOnly={saving} onChange={event => setText(event.target.value)}
      className="min-h-0 w-full flex-1 resize-none overflow-y-auto overscroll-contain bg-transparent p-4 text-base leading-relaxed caret-accent outline-none" />
    <div className="shrink-0 border-t border-border-subtle px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-sm">
      {failed && <p role="alert" className="mb-1 text-xs text-status-danger">Couldn’t save changes. Try again.</p>}
      <div className="flex justify-end gap-3">
        <button type="button" disabled={saving} className="chat-action text-text-secondary" onClick={onClose}>Cancel</button>
        <button type="button" disabled={saving || !text.trim() || text === message.content} onClick={save}
          className="min-h-11 rounded-control bg-accent px-5 font-medium text-on-accent disabled:opacity-45">Save</button>
      </div>
    </div>
  </dialog>;
}
