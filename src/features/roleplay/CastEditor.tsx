export function CastEditor({ characters, scene, onAdd, onRemove, onPresence }: {
  characters: any[];
  scene: any;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onPresence: (id: string, presence: 'participating' | 'nearby') => void;
}) {
  const present = new Set([...(scene.participantIds || []), ...(scene.nearbyIds || [])]);
  return (
    <section aria-label="Scene cast" className="flex flex-col gap-3">
      <div className="flex items-center justify-between"><h3 className="font-semibold">In scene</h3><span className="text-xs text-text-muted">{present.size} present</span></div>
      <div className="flex flex-col gap-2">
        {characters.map(character => <div key={character.id} className="flex items-center gap-2 rounded-control border border-border-subtle p-2">
          <span className="min-w-0 flex-1 truncate text-sm">{character.canonicalName}</span>
          <button type="button" onClick={() => onPresence(character.id, 'nearby')} className="text-xs text-text-muted">Nearby</button>
          <button type="button" onClick={() => onRemove(character.id)} className="text-xs text-status-danger">Remove</button>
        </div>)}
      </div>
      <button type="button" onClick={() => onAdd(characters.find(character => !present.has(character.id))?.id)} className="rounded-control border border-accent/40 p-2 text-sm text-accent">+ Add character</button>
    </section>
  );
}
