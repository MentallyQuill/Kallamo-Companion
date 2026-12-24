import { useState } from 'react';

export function TurnTimeline({ turns }: { turns: any[] }) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <ol className="flex flex-col gap-2">
      {turns.map(turn => <li key={turn.key} className="rounded-card border border-border-subtle p-3">
        <button type="button" onClick={() => setExpanded(expanded === turn.key ? null : turn.key)} className="flex w-full items-center justify-between text-left">
          <span className="text-sm font-semibold">Turn {turn.turnNumber || '—'}</span>
          <span className="text-xs text-text-muted">{turn.changes.length} {turn.changes.length === 1 ? 'change' : 'changes'}</span>
        </button>
        {expanded === turn.key && <ul className="mt-2 flex flex-col gap-1 text-xs text-text-secondary">{turn.changes.map((change: any) => <li key={change.id}><span className="capitalize">{change.kind}</span> · {change.status}</li>)}</ul>}
      </li>)}
    </ol>
  );
}
