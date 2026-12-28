import { useCallback, useEffect, useState } from 'react';
import {
  Backpack, Check, CheckCircle2, ChevronDown, CircleAlert, Clapperboard, Clock3,
  DoorOpen, LandPlot, LoaderCircle, Map as MapIcon, MapPin, Minus, Plus, RefreshCw,
  Search, Shield, Store, X,
} from 'lucide-react';
import { MediaImage } from '../components/MediaImage';
import { CastEditor } from '../features/roleplay/CastEditor';
import { filterAndSortLocations } from '../features/roleplay/SceneSheet';
import { TurnTimeline, type TimelinePaging } from '../features/roleplay/TurnTimeline';

const LOCATION_SIZE_LABEL: Record<string, string> = { spot: 'Spot', place: 'Place', area: 'Area', region: 'Region' };
const LOCATION_SIZE_ICON: Record<string, typeof MapPin> = { spot: DoorOpen, place: Store, area: LandPlot, region: MapIcon };

export function DesktopRoleplayRail({
  busy,
  reprocessing = false,
  scene,
  characters,
  locations = [],
  timeline,
  turns,
  status,
  error,
  onRefresh,
  onReprocess,
  onOpenSettings,
  onAdd,
  onRemove,
  onPresence,
  onPatch,
  onClose,
  onOpenReview,
  client,
  workspaceId,
}: {
  busy?: boolean;
  reprocessing?: boolean;
  scene: any;
  characters: any[];
  locations?: any[];
  timeline?: TimelinePaging;
  turns: any[];
  status: any;
  error?: any;
  onRefresh?: () => void;
  onReprocess?: (originId?: string | null) => void | Promise<void>;
  onOpenSettings?: () => void;
  onAdd: (id: string) => void;
  onRemove: (id: string) => void;
  onPresence: (id: string, presence: 'participating' | 'nearby' | 'observer') => void;
  onPatch: (patch: Record<string, unknown>) => void;
  onClose?: () => void;
  onOpenReview?: () => void;
  client?: any;
  workspaceId?: string;
}) {
  const [tab, setTab] = useState<'scene' | 'inventory'>('scene');
  const [statusOpen, setStatusOpen] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState('');
  const [overview, setOverview] = useState<any>(null);
  const [railBusy, setRailBusy] = useState(false);

  const loadOverview = useCallback(async (signal?: AbortSignal) => {
    if (!client?.getRoleplayOverview || !workspaceId) return;
    try {
      const next = await client.getRoleplayOverview(workspaceId, signal);
      if (!signal?.aborted && next) setOverview(next);
    } catch { /* older bridges don't expose /roleplay/overview */ }
  }, [client, workspaceId]);

  useEffect(() => {
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview, scene?.revision, scene?.playerEntityId, scene?.locationId, turns?.length]);

  const complete = !reprocessing && status?.allModelCallsComplete;
  const pending = status?.pendingReviewCount || 0;
  const currentTurn = turns.find(turn => turn.turnNumber)?.turnNumber;
  const location = locations.find(item => item.id === scene.locationId);
  const matchingLocations = filterAndSortLocations(locations, locationQuery, scene.locationId);
  const rawPasses: [string, any][] = [
    ['Reply', status?.generation],
    ['Scene', reprocessing ? 'running' : status?.scenePass],
    ['Story', reprocessing && status?.storyPass === 'failed' ? 'pending' : status?.storyPass],
  ];
  const passes = rawPasses.filter(([, value]) => value && value !== 'not_applicable');
  const working = reprocessing || Boolean(passes.find(([, value]) => ['queued', 'processing', 'running'].includes(value)));
  const attention = !reprocessing && (status?.attentionRequired || status?.generation === 'failed');
  const targetOriginId = status?.originId || turns.find(turn => turn.originId)?.originId || null;
  const canReprocess = Boolean(onReprocess && targetOriginId && !working && status?.generation !== 'generating');

  const statusLabel = reprocessing ? 'Updating Narrative State…'
    : attention ? 'Narrative State needs attention'
    : status?.generation === 'generating' ? 'Generating reply'
    : working ? 'Updating Narrative State…'
    : complete ? 'All model calls complete' : 'Ready';

  const playerEntity = characters.find(c => c.id === scene.playerEntityId);
  const playerResources: any[] = (scene.playerEntityId && overview?.resources?.[scene.playerEntityId]) || [];
  const inventory: any[] = overview?.inventory || [];
  const equipped = inventory.filter(item => item.equipped);
  const carried = inventory.filter(item => !item.equipped);
  const clockLabel = typeof overview?.clockFormatted === 'string'
    ? overview.clockFormatted
    : overview?.clockFormatted?.formatted || overview?.clockFormatted?.time || null;

  async function toggleEquipped(item: any) {
    if (!client?.setRoleplayEquipped || !workspaceId || !scene.playerEntityId || railBusy) return;
    setRailBusy(true);
    try {
      const res = await client.setRoleplayEquipped(workspaceId, {
        entityId: scene.playerEntityId,
        itemId: item.itemId || item.id,
        equipped: !item.equipped,
      });
      if (res?.inventory) setOverview((prev: any) => prev ? { ...prev, inventory: res.inventory } : prev);
      else await loadOverview();
    } catch { /* ignore */ } finally {
      setRailBusy(false);
    }
  }

  async function stepResource(resItem: any, delta: number) {
    if (!client?.setRoleplayResourceValue || !workspaceId || !scene.playerEntityId || railBusy) return;
    const current = Number(resItem.currentValue ?? resItem.value ?? 0);
    const min = Number.isFinite(Number(resItem.minValue)) ? Number(resItem.minValue) : 0;
    const max = Number.isFinite(Number(resItem.maxValue ?? resItem.max)) ? Number(resItem.maxValue ?? resItem.max) : Number.MAX_SAFE_INTEGER;
    const next = Math.max(min, Math.min(max, current + delta));
    if (next === current) return;
    setRailBusy(true);
    try {
      const res = await client.setRoleplayResourceValue(workspaceId, {
        definitionId: resItem.definitionId || resItem.id,
        targetType: 'entity',
        targetId: scene.playerEntityId,
        value: next,
      });
      if (res?.resources) {
        setOverview((prev: any) => prev ? { ...prev, resources: { ...(prev.resources || {}), [scene.playerEntityId]: res.resources } } : prev);
      } else {
        await loadOverview();
      }
    } catch { /* ignore */ } finally {
      setRailBusy(false);
    }
  }

  return (
    <section aria-label="Roleplay scene details" className="scene-panel flex h-full flex-col text-text-primary">
      <header className="ws-head flex h-12 shrink-0 items-center gap-2 border-b border-border-subtle pl-4 pr-2">
        <Clapperboard size={16} aria-hidden="true" className="shrink-0 text-accent" />
        <h2 className="shrink-0 text-xs font-bold tracking-[0.16em] text-accent uppercase">Roleplay</h2>
        {currentTurn && <span className="truncate text-xs font-medium text-text-muted tabular-nums">Turn {currentTurn}</span>}
        {onClose && (
          <button
            type="button"
            aria-label="Close scene"
            onClick={onClose}
            className="ml-auto grid size-9 shrink-0 place-items-center rounded-md text-text-secondary hover:bg-tint/5 hover:text-text-primary"
          >
            <X size={18} />
          </button>
        )}
      </header>

      <div data-scene-scroll className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pt-3 pb-6">
        {/* Live status strip */}
        <div role="status" className={`rounded-card border text-xs ${attention ? 'border-status-warning/40 bg-status-warning/10' : 'border-border-subtle bg-surface-panel/75'}`}>
          <div className="flex items-center gap-2 px-3 py-2">
            <button type="button" aria-expanded={statusOpen} onClick={() => setStatusOpen(v => !v)} className="flex min-h-7 min-w-0 flex-1 items-center gap-2 text-left">
              {attention ? <CircleAlert size={15} className="shrink-0 text-status-warning" aria-hidden="true" />
                : complete ? <CheckCircle2 size={15} className="shrink-0 text-status-success" aria-hidden="true" />
                : <LoaderCircle size={15} className="shrink-0 text-accent motion-safe:animate-spin" aria-hidden="true" />}
              <span className={`min-w-0 flex-1 truncate font-medium ${attention ? 'text-status-warning' : complete ? 'text-status-success' : 'text-text-secondary'}`}>
                {statusLabel}
              </span>
            </button>
            {pending > 0 && (
              onOpenReview ? (
                <button type="button" onClick={onOpenReview} className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-accent hover:bg-accent/25">
                  {pending} waiting
                </button>
              ) : (
                <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">{pending} waiting</span>
              )
            )}
            <button type="button" aria-label="Toggle narrative status details" onClick={() => setStatusOpen(v => !v)} className="grid size-6 shrink-0 place-items-center text-text-muted">
              <ChevronDown size={14} className={`transition-transform ${statusOpen ? 'rotate-180' : ''}`} />
            </button>
          </div>
          {statusOpen && (
            <div className="space-y-2 border-t border-border-subtle px-3 py-2.5">
              {passes.length > 0 && (
                <dl className="grid grid-cols-3 gap-1.5 text-center">
                  {passes.map(([label, state]) => (
                    <div key={label} className="rounded-control bg-surface-input/70 px-1.5 py-1">
                      <dt className="text-[0.625rem] uppercase tracking-wider text-text-muted">{label}</dt>
                      <dd className="text-[0.6875rem] font-semibold capitalize text-text-primary">{state}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <div className="flex flex-wrap gap-1.5">
                {canReprocess && (
                  <button type="button" onClick={() => void onReprocess?.(targetOriginId)} className="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-default bg-surface-input px-2.5 text-xs font-medium text-text-primary hover:bg-surface-hover">
                    <RefreshCw size={13} />Reprocess turn
                  </button>
                )}
                {onRefresh && (
                  <button type="button" onClick={onRefresh} className="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-subtle px-2.5 text-xs font-medium text-text-secondary hover:bg-tint/5">
                    Refresh
                  </button>
                )}
                {onOpenSettings && (
                  <button type="button" onClick={onOpenSettings} className="ml-auto inline-flex h-8 items-center rounded-control px-2 text-xs text-text-muted hover:text-text-primary">
                    Diagnostics
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Story Clock pill (when calendar/clock exists) */}
        {clockLabel && (
          <div className="flex items-center gap-2.5 rounded-card border border-border-subtle bg-surface-panel/75 px-3 py-2 text-xs">
            <Clock3 size={15} className="shrink-0 text-accent" aria-hidden="true" />
            <span className="font-semibold text-text-primary tabular-nums">{clockLabel}</span>
          </div>
        )}

        {/* Scene | Inventory segmented tabs matching RoleplayQuickPanel */}
        <div role="tablist" aria-label="Roleplay sections" className="grid grid-cols-2 gap-1 rounded-control border border-border-subtle bg-surface-input p-1">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'scene'}
            onClick={() => setTab('scene')}
            className={`min-h-8 rounded-md text-xs font-semibold transition-colors ${tab === 'scene' ? 'bg-accent text-on-accent shadow-xs' : 'text-text-muted hover:text-text-primary'}`}
          >
            Scene
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'inventory'}
            onClick={() => setTab('inventory')}
            className={`flex min-h-8 items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition-colors ${tab === 'inventory' ? 'bg-accent text-on-accent shadow-xs' : 'text-text-muted hover:text-text-primary'}`}
          >
            <Backpack size={13} aria-hidden="true" />
            Inventory{inventory.length ? ` (${inventory.length})` : ''}
          </button>
        </div>

        {error && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-status-warning/40 bg-status-warning/10 p-3 text-xs text-text-secondary">
            <span>{error.message || 'Scene could not be updated.'}</span>
            {onRefresh && <button type="button" onClick={onRefresh} className="font-semibold text-accent">Reload</button>}
          </div>
        )}

        {tab === 'scene' ? (
          <>
            {/* Location Hero Card */}
            <div className="relative overflow-hidden rounded-card border border-border-subtle bg-surface-panel">
              {scene.backgroundMediaId && client && (
                <>
                  <MediaImage mediaId={scene.backgroundMediaId} client={client} alt="" className="absolute inset-0 size-full object-cover opacity-35" />
                  <div aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-surface-panel/90 via-surface-panel/75 to-surface-panel/50" />
                </>
              )}
              <button
                type="button"
                aria-label="Current location"
                aria-expanded={locationPickerOpen}
                disabled={busy}
                onClick={() => { setLocationPickerOpen(open => !open); setLocationQuery(''); }}
                className="relative flex w-full items-center gap-3 px-3 py-3 text-left transition-colors hover:bg-tint/5 disabled:opacity-50"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-entity-location/15 text-entity-location">
                  <MapPin size={17} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[0.6875rem] font-medium text-entity-location">Current location</span>
                  <span className="block truncate text-sm font-semibold text-text-primary">{location?.canonicalName || 'Choose a location'}</span>
                </span>
                <ChevronDown size={16} className={`shrink-0 text-text-muted transition-transform ${locationPickerOpen ? 'rotate-180' : ''}`} />
              </button>
              {locationPickerOpen && (
                <div className="relative border-t border-border-subtle bg-surface-panel/95 p-2">
                  <div className="mb-1.5 flex items-center gap-2 rounded-control border border-border-subtle bg-surface-input px-2.5">
                    <Search size={14} className="shrink-0 text-text-muted" aria-hidden="true" />
                    <input
                      autoFocus
                      aria-label="Search locations"
                      placeholder="Search locations…"
                      value={locationQuery}
                      onChange={e => setLocationQuery(e.target.value)}
                      className="min-h-9 min-w-0 flex-1 bg-transparent text-xs text-text-primary focus:outline-none"
                    />
                  </div>
                  <div className="max-h-56 space-y-0.5 overflow-y-auto">
                    {matchingLocations.map((loc: any) => {
                      const SizeIcon = LOCATION_SIZE_ICON[String(loc.size || '').toLowerCase()] || MapPin;
                      const active = loc.id === scene.locationId;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => { setLocationPickerOpen(false); onPatch({ locationId: loc.id }); }}
                          className={`flex min-h-9 w-full items-center gap-2 rounded-control px-2 text-left text-xs transition-colors hover:bg-tint/5 ${active ? 'bg-accent/15 text-accent font-semibold' : 'text-text-secondary'}`}
                        >
                          <SizeIcon size={14} className="shrink-0 opacity-75" aria-hidden="true" />
                          <span className="min-w-0 flex-1 truncate">{loc.canonicalName}</span>
                          {loc.size && <span className="text-[0.625rem] text-text-muted">{LOCATION_SIZE_LABEL[String(loc.size).toLowerCase()] || loc.size}</span>}
                          {active && <Check size={14} className="shrink-0" />}
                        </button>
                      );
                    })}
                    {!matchingLocations.length && <p className="px-2 py-3 text-center text-xs text-text-muted">No matching locations.</p>}
                  </div>
                </div>
              )}
            </div>

            {/* Player Resources (when playing a character with resources) */}
            {playerEntity && playerResources.length > 0 && (
              <div className="rounded-card border border-border-subtle bg-surface-panel/80 p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="eyebrow flex items-center gap-1.5 text-accent">
                    <Shield size={12} aria-hidden="true" />
                    {playerEntity.canonicalName} · Vitals
                  </span>
                </div>
                <div className="space-y-2.5">
                  {playerResources.map((res: any) => {
                    const current = Number(res.currentValue ?? res.value ?? 0);
                    const max = Number(res.maxValue ?? res.max ?? 0);
                    const pct = max > 0 ? Math.max(0, Math.min(100, Math.round((current / max) * 100))) : 100;
                    return (
                      <div key={res.definitionId || res.id || res.name} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="truncate font-medium text-text-primary">{res.name}</span>
                          <div className="flex items-center gap-1">
                            <button type="button" disabled={railBusy} aria-label={`Decrease ${res.name}`} onClick={() => void stepResource(res, -1)}
                              className="grid size-6 place-items-center rounded bg-surface-input text-text-muted hover:text-text-primary disabled:opacity-40"><Minus size={12} /></button>
                            <span className="min-w-12 text-center font-semibold text-text-secondary tabular-nums">
                              {max > 0 ? `${current} / ${max}` : current}
                            </span>
                            <button type="button" disabled={railBusy} aria-label={`Increase ${res.name}`} onClick={() => void stepResource(res, 1)}
                              className="grid size-6 place-items-center rounded bg-surface-input text-text-muted hover:text-text-primary disabled:opacity-40"><Plus size={12} /></button>
                          </div>
                        </div>
                        {max > 0 && (
                          <div className="h-1.5 overflow-hidden rounded-full bg-surface-input">
                            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Cast Editor */}
            <fieldset disabled={busy} aria-busy={busy} className="min-w-0">
              <CastEditor
                scene={scene}
                characters={characters}
                onAdd={onAdd}
                onRemove={onRemove}
                onPresence={onPresence}
                onPlayer={playerEntityId => onPatch({ playerEntityId })}
                client={client}
                workspaceId={workspaceId}
              />
            </fieldset>

            {/* Recent Turn Changes */}
            <TurnTimeline
              {...timeline}
              turns={turns}
              names={new Map([...characters, ...locations].map((item: any) => [item.id, item.canonicalName]))}
            />
          </>
        ) : (
          /* Inventory Tab */
          <div className="space-y-4">
            {!scene.playerEntityId ? (
              <p className="rounded-card border border-border-subtle bg-surface-panel p-4 text-center text-xs text-text-muted">
                Assign a character as “Playing” in the Scene tab to view their equipped and carried inventory.
              </p>
            ) : !inventory.length ? (
              <p className="rounded-card border border-border-subtle bg-surface-panel p-4 text-center text-xs text-text-muted">
                {playerEntity ? `${playerEntity.canonicalName} isn’t carrying any tracked items yet.` : 'No tracked inventory items yet.'}
              </p>
            ) : (
              <>
                <div>
                  <h3 className="eyebrow mb-2">Equipped ({equipped.length})</h3>
                  <div className="space-y-1.5">
                    {equipped.map(item => (
                      <div key={item.itemId || item.id} className="flex items-center justify-between gap-2 rounded-card border border-accent/35 bg-accent/5 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-text-primary">{item.itemName || item.name}</div>
                          {item.quantity > 1 && <div className="text-[0.6875rem] text-text-muted">Qty {item.quantity}</div>}
                        </div>
                        <button type="button" disabled={railBusy} onClick={() => void toggleEquipped(item)}
                          className="min-h-8 shrink-0 rounded-control border border-border-default bg-surface-panel px-2.5 text-[0.6875rem] font-semibold text-text-secondary hover:text-text-primary">
                          Unequip
                        </button>
                      </div>
                    ))}
                    {!equipped.length && <p className="text-xs text-text-muted">Nothing equipped.</p>}
                  </div>
                </div>
                <div>
                  <h3 className="eyebrow mb-2">Carried ({carried.length})</h3>
                  <div className="space-y-1.5">
                    {carried.map(item => (
                      <div key={item.itemId || item.id} className="flex items-center justify-between gap-2 rounded-card border border-border-subtle bg-surface-panel px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-semibold text-text-primary">{item.itemName || item.name}</div>
                          {item.quantity > 1 && <div className="text-[0.6875rem] text-text-muted">Qty {item.quantity}</div>}
                        </div>
                        <button type="button" disabled={railBusy} onClick={() => void toggleEquipped(item)}
                          className="min-h-8 shrink-0 rounded-control bg-accent/15 px-2.5 text-[0.6875rem] font-semibold text-accent hover:bg-accent/25">
                          Equip
                        </button>
                      </div>
                    ))}
                    {!carried.length && <p className="text-xs text-text-muted">Nothing else carried.</p>}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
