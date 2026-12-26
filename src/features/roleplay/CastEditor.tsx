import { Ellipsis, Eye, Gamepad2, MapPin, Plus, Search, Swords, UserMinus, X } from 'lucide-react';
import { AnchoredMenu } from '../../components/AnchoredMenu';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MediaImage } from '../../components/MediaImage';

const roles = {
  participating: { label: 'Participating', icon: Swords },
  nearby: { label: 'Nearby', icon: MapPin },
  observer: { label: 'Observer', icon: Eye },
};

export function CastEditor({ characters, scene, onPlayer, onAdd, onRemove, onPresence, client, workspaceId }: {
  characters: any[];
  scene: any;
  onPlayer: (id: string | null) => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onPresence: (id: string, presence: 'participating' | 'nearby' | 'observer') => void;
  client?: any;
  workspaceId?: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const [picker, setPicker] = useState<'add' | 'player' | null>(null);
  const adding = picker === 'add';
  const choosingPlayer = picker === 'player';
  function togglePicker(mode: 'add' | 'player') {
    setPicker(picker === mode ? null : mode);
    setQuery('');
    setOpen(null);
  }
  const [query, setQuery] = useState('');
  const present = new Set<string>([...(scene.participantIds || []), ...(scene.nearbyIds || []), ...(scene.possibleObserverIds || [])]);
  if (scene.playerEntityId) present.add(scene.playerEntityId);
  const known = new Map(characters.map(character => [character.id, character]));
  const available = characters.filter(character => (choosingPlayer || !present.has(character.id)) && character.status !== 'proposed');
  const matches = available.filter(character => [character.canonicalName, ...(character.aliases || [])]
    .some(name => String(name).toLowerCase().includes(query.trim().toLowerCase())));
  const presenceOf = (id: string) => scene.participantIds?.includes(id) ? 'participating' : scene.nearbyIds?.includes(id) ? 'nearby' : 'observer';
  // Keep ordinary rows stationary when their presence changes in the open panel.
  const order = useRef<string[]>([]);
  const stable = order.current.filter(id => present.has(id));
  const ids = [...new Set([...stable, ...present])].sort((a, b) => Number(b === scene.playerEntityId) - Number(a === scene.playerEntityId));
  useLayoutEffect(() => {
    order.current = ids;
    if (open && !present.has(open)) setOpen(null);
    if (choosingPlayer && !scene.canChangePlayer) setPicker(null);
  });
  if (choosingPlayer) matches.sort((a, b) =>
    Number(present.has(b.id)) - Number(present.has(a.id)) || a.canonicalName.localeCompare(b.canonicalName));
  return <section aria-label="Scene cast">
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 pl-1">
      <h3 className="eyebrow mr-auto">In scene <span className="ml-1.5 text-text-muted tabular-nums">{ids.length}</span></h3>
      {scene.canChangePlayer && !scene.playerEntityId && <button type="button" aria-expanded={choosingPlayer}
        onClick={() => togglePicker('player')}
        className="inline-flex min-h-11 items-center gap-1 px-1 text-xs font-semibold text-accent">
        <Gamepad2 size={15} />Play as
      </button>}
      <button type="button" aria-label={adding ? 'Close character picker' : 'Add character'} aria-expanded={adding}
        onClick={() => togglePicker('add')}
        className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-semibold text-accent">
        {adding ? <><X size={15} />Close</> : <><Plus size={15} />Add</>}
      </button>
    </div>
    {picker && <div className="ws-well mb-2 rounded-card border p-1.5">
      <div className="flex items-center gap-2 border-b border-border-subtle px-2 text-text-muted">
        <Search aria-hidden="true" size={15} /><input autoFocus aria-label="Search characters" placeholder="Search characters" value={query} onChange={e => setQuery(e.target.value)} className="min-h-11 min-w-0 flex-1 bg-transparent text-[16px] text-text-primary focus:outline-none" />
        {choosingPlayer && scene.playerEntityId && <button type="button" aria-label="Close character picker"
          className="grid size-11 shrink-0 place-items-center" onClick={() => setPicker(null)}><X size={16} /></button>}
      </div>
      <div className="max-h-48 overflow-y-auto overscroll-contain">
        {matches.map(character => <button key={character.id} type="button" aria-label={`${choosingPlayer ? 'Play as' : 'Add'} ${character.canonicalName}`}
          disabled={choosingPlayer && character.id === scene.playerEntityId}
          className="flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left text-xs font-medium wrap-anywhere hover:bg-tint/5"
          onClick={() => { setPicker(null); if (choosingPlayer) onPlayer(character.id); else onAdd(character.id); }}>
          <PickerPortrait character={character} client={client} workspaceId={workspaceId} />
          <span className="min-w-0 flex-1">{character.canonicalName}</span>
          {choosingPlayer ? character.id === scene.playerEntityId && <span className="text-accent">Playing</span>
            : <Plus size={15} className="shrink-0 text-accent" />}
        </button>)}
        {!matches.length && <p className="p-2 text-xs text-text-muted">{available.length ? 'No matching characters.' : 'No other characters available.'}</p>}
      </div>
    </div>}
    {!ids.length && <p className="px-1 py-2 text-xs text-text-muted">No characters in this scene.</p>}
    <div className="space-y-1">
      {ids.map(id => {
        const character = known.get(id);
        const name = character?.canonicalName || 'Unknown character';
        const player = id === scene.playerEntityId;
        const presence = presenceOf(id);
        const Icon = player ? Gamepad2 : roles[presence].icon;
        const expanded = open === id;
        const tone = player ? 'border-accent/40 bg-accent/10 text-accent' : character?.type === 'Creatures'
          ? 'border-entity-creature/25 bg-entity-creature/10 text-entity-creature'
          : 'border-entity-character/25 bg-entity-character/10 text-entity-character';
        return <div key={id} className={`rounded-control ${expanded ? 'bg-tint/[0.07]' : 'bg-tint/[0.035]'}`}>
          <div className="flex min-w-0 items-center gap-2.5 py-1.5 pr-1 pl-2">
            <span aria-hidden="true" className={`relative grid h-10 w-9 shrink-0 place-items-center overflow-hidden rounded-lg border text-xs font-bold uppercase ${tone}`}>
              <MediaImage mediaId={workspaceId ? `portrait:${workspaceId}:${id}` : undefined} client={client} alt="" fallback={initials(name)}
                className="absolute inset-0 h-full w-full" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.875rem] font-semibold leading-snug wrap-anywhere">{name}</span>
              <span className={`mt-0.5 flex items-center gap-1.5 text-[0.6875rem] font-medium ${player ? 'text-accent' : 'text-text-muted'}`}>
                <Icon size={12} aria-hidden="true" />{player ? 'Playing' : roles[presence].label}
              </span>
              {character?.status === 'proposed' && <span className="text-xs text-status-warning">Review</span>}
            </span>
            {(!player || scene.canChangePlayer) && <CharacterActions
              name={name} player={player} presence={presence} expanded={expanded}
              eligible={scene.canChangePlayer && !!character && character.status !== 'proposed'}
              toggle={() => { setOpen(expanded ? null : id); setPicker(null); }}
              close={() => setOpen(null)} change={() => togglePicker('player')}
              control={() => onPlayer(player ? null : id)} remove={() => onRemove(id)}
              move={next => onPresence(id, next)} />}
          </div>
        </div>;
      })}
    </div>
  </section>;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join('');
}

function CharacterActions({ name, player, presence, eligible, expanded, toggle, close, control, change, move, remove }: {
  name: string;
  player: boolean;
  presence: keyof typeof roles;
  eligible: boolean;
  expanded: boolean;
  toggle: () => void;
  close: () => void;
  control: () => void;
  change: () => void;
  move: (next: keyof typeof roles) => void;
  remove: () => void;
}) {
  const anchor = useRef<HTMLButtonElement>(null);
  const label = 'Actions for ' + name;
  const item = (title: string, Icon: typeof Gamepad2, action: () => void, danger = false) =>
    <button type="button" role="menuitem" onClick={() => { close(); action(); }}
      className={`flex min-h-11 w-full items-center gap-2 rounded-control px-3 py-1 text-left text-sm hover:bg-tint/5 focus-visible:bg-tint/5 ${danger ? 'border-t border-border-subtle text-status-danger' : 'text-text-primary'}`}>
      <Icon size={16} aria-hidden="true" className="shrink-0" />{title}
    </button>;
  return <>
    <button ref={anchor} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={expanded}
      onClick={toggle} className="grid size-11 shrink-0 place-items-center rounded-control text-text-muted hover:bg-tint/5">
      <Ellipsis size={19} aria-hidden="true" />
    </button>
    {expanded && <AnchoredMenu compact anchor={anchor} close={close} menuLabel={label}>
      {player ? <>
        {item('Change player', Gamepad2, change)}
        {item('Remove player control', UserMinus, control)}
      </> : <>
        {eligible && item('Play as', Gamepad2, control)}
        {presence !== 'participating' && item('Bring into scene', Swords, () => move('participating'))}
        {presence !== 'nearby' && item('Move nearby', MapPin, () => move('nearby'))}
        {presence !== 'observer' && item('Make observer', Eye, () => move('observer'))}
        {item('Remove from scene', UserMinus, remove, true)}
      </>}
    </AnchoredMenu>}
  </>;
}

// Resolve media URLs only for portraits near the visible part of a long roster.
function PickerPortrait({ character, client, workspaceId }: {
  character: { id: string; canonicalName: string };
  client?: any;
  workspaceId?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!box.current || !window.IntersectionObserver) { setVisible(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  const fallback = initials(character.canonicalName);
  return <span ref={box} aria-hidden="true" className="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-tint/5 uppercase">
    {visible && workspaceId ? <MediaImage mediaId={`portrait:${workspaceId}:${character.id}`}
      client={client} alt="" fallback={fallback} className="absolute inset-0 h-full w-full" /> : fallback}
  </span>;
}
