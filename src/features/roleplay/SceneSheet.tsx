import { CastEditor } from './CastEditor';
import { TurnTimeline } from './TurnTimeline';

export function SceneSheet({ scene, characters, turns, status, onAdd, onRemove, onPresence, onPatch }: {
  scene: any;
  characters: any[];
  turns: any[];
  status: any;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onPresence: (id: string, presence: 'participating' | 'nearby') => void;
  onPatch: (patch: Record<string, unknown>) => void;
}) {
  const complete = status?.allModelCallsComplete;
  const pending = status?.pendingReviewCount || 0;
  return (
    <section aria-label="Scene and changes" className="flex min-h-0 flex-col gap-5 overflow-y-auto rounded-t-[1.125rem] border border-border-default bg-surface-panel p-5">
      <div className="flex items-center justify-between"><h2 className="text-lg font-bold">Scene / Changes</h2><span className={complete ? 'text-status-success' : 'text-accent'}>{complete ? 'All model calls complete' : 'Updating Narrative State…'}</span></div>
      {pending > 0 && <p role="status" className="rounded-control bg-status-warning/10 p-2 text-sm text-text-secondary">{pending} {pending === 1 ? 'change needs' : 'changes need'} review</p>}
      <CastEditor characters={characters} scene={scene} onAdd={onAdd} onRemove={onRemove} onPresence={onPresence} />
      <section><h3 className="mb-2 font-semibold">Recent turns</h3><TurnTimeline turns={turns} /></section>
      <button type="button" onClick={() => onPatch({ locationId: null })} className="text-left text-xs text-text-muted">Clear current location</button>
    </section>
  );
}
