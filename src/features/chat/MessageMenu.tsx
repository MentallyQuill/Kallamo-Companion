import { AnchoredMenu } from '../../components/AnchoredMenu';
import { useRef, useState } from 'react';
import { ChevronsDown, Eye, EyeOff, History, ListChecks, MessageSquare, MoreHorizontal, Trash2 } from 'lucide-react';

export function MessageMenu({ message, moveTo, onToggleExcluded, onMove, onRevert, onDelete, count = 1, expanded, onExpand, defaultOpen = false }: {
  message: any;
  moveTo?: 'chat' | 'roleplay';
  onToggleExcluded?: (message: any) => void;
  onMove?: (message: any, mode: 'after' | 'only' | 'choose') => void;
  onRevert?: (message: any) => void;
  onDelete?: (message: any) => void;
  expanded?: boolean;
  onExpand?: (open: boolean) => void;
  count?: number; defaultOpen?: boolean;
}) {

  const [local, setLocal] = useState(defaultOpen);
  const open = expanded ?? local;
  const setOpen = onExpand ?? setLocal;
  const anchor = useRef<HTMLButtonElement>(null);
  const excluded = Boolean(message.excluded);
  const row = (Icon: typeof Eye, title: string, action: () => void, note?: string, danger = false) =>
    <button type="button" role="menuitem" onClick={() => { setOpen(false); action(); }}
      className={`flex min-h-11 w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-surface-hover focus-visible:bg-surface-hover ${danger ? 'text-status-danger' : 'text-text-primary'}`}>
      <Icon aria-hidden="true" size={16} className={'mt-0.5 shrink-0 ' + (danger ? '' : 'text-text-muted')} />
      <span className="min-w-0 text-sm font-semibold">{title}
        {note && <span className="mt-0.5 block text-xs font-normal leading-snug text-text-muted">{note}</span>}
      </span>
    </button>;
  const separator = <div role="separator" className="mx-1 my-1.5 h-px bg-border-subtle" />;
  return <>
    <button data-message-trigger ref={anchor} type="button" aria-label="More actions" aria-haspopup="menu" aria-expanded={open}
      onClick={() => setOpen(!open)}
      className="chat-action size-11 justify-center aria-expanded:bg-tint/[0.08] aria-expanded:text-text-primary">
      <MoreHorizontal size={16} aria-hidden="true" /><span className="sr-only">More actions</span>
    </button>
    {open && <AnchoredMenu anchor={anchor} close={() => setOpen(false)}>
      {row(excluded ? Eye : EyeOff, excluded ? 'Restore to context' : 'Drop from context', () => onToggleExcluded?.(message),
        excluded ? 'The AI reads it again.' : 'Stays in the chat. The AI stops reading it.')}
      {moveTo && <>
        {separator}
        <p className="px-2.5 pb-1 pt-2 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-text-subtle">Move to {moveTo === 'chat' ? 'Chat' : 'Roleplay'}</p>
        {row(ChevronsDown, 'This and everything after', () => onMove?.(message, 'after'), `${count} ${count === 1 ? 'message' : 'messages'}, in the order they were written.`)}
        {row(MessageSquare, 'Only this message', () => onMove?.(message, 'only'))}
        {row(ListChecks, 'Choose messages…', () => onMove?.(message, 'choose'), moveTo === 'roleplay' ? 'Tick the ones that belong to the story.' : 'Tick the ones that were not the story.')}
      </>}
      {separator}
      {row(History, moveTo === 'chat' ? 'Revert roleplay here' : 'Revert chat here', () => onRevert?.(message), 'Deletes every message after this one.', true)}
      {row(Trash2, 'Delete message', () => onDelete?.(message), 'Removes it for good.', true)}
    </AnchoredMenu>}
  </>;
}
