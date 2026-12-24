import { MediaImage } from '../../components/MediaImage';

export function CastEditor({ characters, scene, onAdd, onRemove, onPresence, client, workspaceId }: {
  characters: any[];
  scene: any;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onPresence: (id: string, presence: 'participating' | 'nearby') => void;
  client?: any;
  workspaceId?: string;
}) {
  const present = new Set([...(scene.participantIds || []), ...(scene.nearbyIds || [])]);
  return (
    <section aria-label="Scene cast" className="flex flex-col gap-3">
      <div className="flex items-center justify-between"><h3 className="font-semibold">In scene</h3><span className="text-xs text-text-muted">{present.size} present</span></div>
      <div className="flex flex-col gap-2">
        {characters.map(character => <div key={character.id} className="flex items-center gap-2 rounded-control border border-border-subtle p-2">
          {client && workspaceId && <MediaImage mediaId={`portrait:${workspaceId}:${character.id}`} client={client} alt={character.canonicalName} className="h-10 w-10 shrink-0" />}
          <span className="min-w-0 flex-1 truncate text-sm">{character.canonicalName}</span>
          <button type="button" onClick={() => onPresence(character.id, 'nearby')} className="flex min-h-11 items-center text-xs text-text-muted">Nearby</button>
          <button type="button" onClick={() => onRemove(character.id)} className="flex min-h-11 items-center text-xs text-status-danger">Remove</button>
        </div>)}
      </div>
      <button type="button" onClick={() => onAdd(characters.find(character => !present.has(character.id))?.id)} className="flex min-h-11 items-center justify-center rounded-control border border-accent/40 p-2 text-sm text-accent">+ Add character</button>
    </section>
  );
}
