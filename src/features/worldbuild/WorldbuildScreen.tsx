import { Fragment, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft, Backpack, BookOpen, Calendar, Check, ChevronRight, Compass, Edit3, Eye,
  Globe, HeartHandshake, Info, MapPin, Plus, Search, ShieldAlert, Sparkles, Trash2, Users, X,
} from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import { MediaImage } from '../../components/MediaImage';
import { useOverlayBack } from '../../lib/use-overlay-back';

const ENTITY_TYPES = ['Characters', 'Locations', 'Factions', 'Items', 'Races', 'Creatures', 'Events', 'System'] as const;

const TYPE_COLOR: Record<string, string> = {
  Characters: 'var(--theme-entity-character)',
  Locations: 'var(--theme-entity-location)',
  Factions: 'var(--theme-entity-faction)',
  Items: 'var(--theme-entity-item)',
  Races: 'var(--theme-entity-race)',
  Creatures: 'var(--theme-entity-creature)',
  Events: 'var(--theme-entity-event)',
  System: 'var(--theme-entity-concept)',
};

type SurfaceTab = 'entities' | 'calendar' | 'facts' | 'overview';
type DetailTab = 'review' | 'data' | 'connections' | 'inventory' | 'knowledge';

function initials(name: string) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() || '').join('') || '?';
}

function SpoilerText({ text }: { text: string }) {
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const parts = String(text || '').split(/(\|\|[^|]+\|\|)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('||') && part.endsWith('||') && part.length > 4) {
          const inner = part.slice(2, -2);
          if (revealed[idx]) return <span key={idx} className="rounded bg-surface-hover px-1">{inner}</span>;
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setRevealed(prev => ({ ...prev, [idx]: true }))}
              className="mx-0.5 inline-flex items-center gap-1 rounded bg-surface-hover px-1.5 py-0.5 text-xs font-medium text-text-muted"
            >
              <Eye size={12} aria-hidden="true" />Spoiler
            </button>
          );
        }
        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </>
  );
}

function FieldCard({ label, value, hidden }: { label: string; value: string; hidden?: boolean }) {
  const [shown, setShown] = useState(!hidden);
  if (!value) return null;
  return (
    <div className="rounded-card border border-border-subtle bg-surface-panel p-3.5">
      <p className="eyebrow mb-1">{label}</p>
      {shown ? (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-primary"><SpoilerText text={value} /></p>
      ) : (
        <button type="button" onClick={() => setShown(true)} className="flex min-h-10 items-center gap-1.5 rounded-control bg-surface-input px-3 text-xs font-medium text-text-muted">
          <Eye size={14} />Tap to reveal spoiler
        </button>
      )}
    </div>
  );
}

export function WorldbuildScreen({
  client, workspaceId, initialEntityId = null, initialReviewOpen = false, onReviewClosed, refreshKey = 0,
}: {
  client: any;
  workspaceId: string;
  initialEntityId?: string | null;
  initialReviewOpen?: boolean;
  onReviewClosed?: () => void;
  refreshKey?: number;
}) {
  const [world, setWorld] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [surface, setSurface] = useState<SurfaceTab>('entities');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [locationTreeMode, setLocationTreeMode] = useState(true);

  // Selected entity drill-down
  const [selectedId, setSelectedId] = useState<string | null>(initialEntityId);
  const [entity, setEntity] = useState<any>(null);
  const [entityLoading, setEntityLoading] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('data');

  // Calendar & Facts state
  const [calendarData, setCalendarData] = useState<any>(null);
  const [revealHiddenDates, setRevealHiddenDates] = useState(false);
  const [facts, setFacts] = useState<any[]>([]);
  const [factDialog, setFactDialog] = useState<any | null>(null);
  const [factTitle, setFactTitle] = useState('');
  const [factStatement, setFactStatement] = useState('');

  // Create / Edit / Delete / Review Queue dialogs
  const [createOpen, setCreateOpen] = useState(false);
  const [createType, setCreateType] = useState<string>('Characters');
  const [createName, setCreateName] = useState('');
  const [createLore, setCreateLore] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAliases, setEditAliases] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editLore, setEditLore] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [reviewOpen, setReviewOpen] = useState(initialReviewOpen);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewEntityDetail, setReviewEntityDetail] = useState<any>(null);

  useOverlayBack(Boolean(selectedId), () => { setSelectedId(null); setEntity(null); });

  const loadWorld = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    try {
      const next = await client.getWorldbuild(workspaceId, {}, signal);
      if (!signal?.aborted) setWorld(next);
    } catch (err: any) {
      if (signal?.aborted || err?.name === 'AbortError') return;
      setError(err?.message || 'Could not load Worldbuild.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [client, workspaceId]);

  const loadEntity = useCallback(async (entityId: string, signal?: AbortSignal) => {
    setEntityLoading(true);
    setError(null);
    try {
      const next = await client.getWorldbuildEntity(workspaceId, entityId, signal);
      if (signal?.aborted) return;
      setEntity(next);
      setDetailTab(next.status === 'proposed' || next.pendingUpdateCount > 0 ? 'review' : 'data');
    } catch (err: any) {
      if (signal?.aborted || err?.name === 'AbortError') return;
      setError(err?.message || 'Could not load entity sheet.');
    } finally {
      if (!signal?.aborted) setEntityLoading(false);
    }
  }, [client, workspaceId]);

  useEffect(() => {
    setLoading(true);
    setSelectedId(initialEntityId || null);
    setEntity(null);
    setCalendarData(null);
    const controller = new AbortController();
    void loadWorld(controller.signal);
    return () => controller.abort();
  }, [loadWorld, workspaceId, initialEntityId]);

  useEffect(() => {
    if (initialReviewOpen) { setReviewOpen(true); setReviewIndex(0); }
  }, [initialReviewOpen]);

  useEffect(() => {
    if (!selectedId) { setEntity(null); return; }
    const controller = new AbortController();
    void loadEntity(selectedId, controller.signal);
    return () => controller.abort();
  }, [selectedId, loadEntity]);

  useEffect(() => {
    if (surface === 'calendar' && !calendarData) {
      client.getWorldbuildCalendar(workspaceId).then(setCalendarData).catch(() => {});
    }
    if (surface === 'facts') {
      client.listWorldbuildFacts(workspaceId).then((res: any) => setFacts(res?.facts || [])).catch(() => {});
    }
  }, [surface, calendarData, client, workspaceId]);

  useEffect(() => {
    if (!refreshKey) return;
    const controller = new AbortController();
    void loadWorld(controller.signal);
    if (selectedId) void loadEntity(selectedId, controller.signal);
    return () => controller.abort();
  }, [refreshKey, loadWorld, loadEntity, selectedId]);

  const reviewItems = (world?.entities || []).filter((e: any) => e.status === 'proposed' || e.pendingUpdateCount > 0);
  const activeReviewSummary = reviewItems[reviewIndex] || reviewItems[0] || null;

  useEffect(() => {
    if (!reviewOpen || !activeReviewSummary) { setReviewEntityDetail(null); return; }
    const controller = new AbortController();
    client.getWorldbuildEntity(workspaceId, activeReviewSummary.id, controller.signal)
      .then((detail: any) => { if (!controller.signal.aborted) setReviewEntityDetail(detail); })
      .catch(() => {});
    return () => controller.abort();
  }, [reviewOpen, activeReviewSummary, client, workspaceId]);

  async function submitCreate() {
    if (!createName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const created = await client.createWorldbuildEntity(workspaceId, {
        type: createType, canonicalName: createName.trim(), lore: createLore.trim(),
      });
      setCreateOpen(false);
      setCreateName('');
      setCreateLore('');
      await loadWorld();
      setSelectedId(created.id);
    } catch (err: any) {
      setError(err?.message || 'Could not create entity.');
    } finally {
      setBusy(false);
    }
  }

  function openEditDialog() {
    if (!entity) return;
    setEditName(entity.canonicalName || '');
    setEditAliases((entity.aliases || []).join(', '));
    setEditDescription(entity.data?.description || entity.data?.appearance || '');
    setEditLore(entity.lore || '');
    setEditOpen(true);
  }

  async function submitEdit() {
    if (!entity || !editName.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const aliases = editAliases.split(',').map(a => a.trim()).filter(Boolean);
      const dataPatch = entity.type === 'Characters'
        ? { appearance: editDescription }
        : { description: editDescription };
      const updated = await client.updateWorldbuildEntity(workspaceId, entity.id, {
        canonicalName: editName.trim(),
        aliases,
        lore: editLore,
        data: dataPatch,
        expectedRevision: entity.revision,
      });
      setEntity(updated);
      setEditOpen(false);
      await loadWorld();
    } catch (err: any) {
      setError(err?.code === 'worldbuild_conflict'
        ? 'This entity changed elsewhere. Reload it before saving.'
        : (err?.message || 'Could not save entity.'));
    } finally {
      setBusy(false);
    }
  }

  async function changeAiPolicy(aiPolicy: string) {
    if (!entity) return;
    setBusy(true);
    try {
      const updated = await client.updateWorldbuildEntity(workspaceId, entity.id, { data: { aiPolicy } });
      setEntity(updated);
      await loadWorld();
    } catch (err: any) {
      setError(err?.message || 'Could not update AI policy.');
    } finally {
      setBusy(false);
    }
  }

  async function submitDelete() {
    if (!entity) return;
    setBusy(true);
    try {
      await client.deleteWorldbuildEntity(workspaceId, entity.id);
      setConfirmDelete(false);
      setSelectedId(null);
      setEntity(null);
      await loadWorld();
    } catch (err: any) {
      setError(err?.message || 'Could not delete entity.');
    } finally {
      setBusy(false);
    }
  }

  async function resolveReview(targetEntityId: string, action: string, fieldKey?: string) {
    setBusy(true);
    setError(null);
    try {
      await client.reviewWorldbuildEntity(workspaceId, targetEntityId, { action, ...(fieldKey ? { fieldKey } : {}) });
      await loadWorld();
      if (selectedId === targetEntityId) {
        if (action === 'dismiss_proposal') { setSelectedId(null); setEntity(null); }
        else await loadEntity(targetEntityId);
      }
      if (reviewOpen && reviewIndex >= Math.max(0, reviewItems.length - 1)) setReviewIndex(0);
    } catch (err: any) {
      setError(err?.message || 'Could not apply review decision.');
    } finally {
      setBusy(false);
    }
  }

  async function saveFact() {
    if (!factTitle.trim() || !factStatement.trim()) return;
    setBusy(true);
    try {
      const res = factDialog?.isNew
        ? await client.createWorldbuildFact(workspaceId, { title: factTitle.trim(), statement: factStatement.trim() })
        : await client.updateWorldbuildFact(workspaceId, factDialog.id, { title: factTitle.trim(), statement: factStatement.trim() });
      setFacts(res?.facts || []);
      setFactDialog(null);
    } catch (err: any) {
      setError(err?.message || 'Could not save fact.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteFact(factId: string) {
    setBusy(true);
    try {
      const res = await client.deleteWorldbuildFact(workspaceId, factId);
      setFacts(res?.facts || []);
      setFactDialog(null);
    } catch (err: any) {
      setError(err?.message || 'Could not delete fact.');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !world) {
    return <p role="status" className="p-4 text-sm text-text-muted">Loading Worldbuild…</p>;
  }

  // Entity Detail Drill-Down
  if (selectedId) {
    const color = TYPE_COLOR[entity?.type || 'System'] || 'var(--app-accent)';
    const spoilers = new Set<string>(entity?.spoilers || []);
    const pendingData = entity?.pendingUpdates?.data || {};
    const hasReview = Boolean(entity && (entity.status === 'proposed' || entity.pendingUpdateCount > 0));
    const outgoing = entity?.outgoingLinks || [];
    const incoming = entity?.incomingLinks || [];
    const inventoryLinks = outgoing.filter((l: any) => l.relType === 'has_item' || l.relType === 'owns');
    const relationLinks = outgoing.filter((l: any) => !['has_item', 'owns'].includes(l.relType));
    const detailTabs: Array<{ id: DetailTab; label: string }> = [
      ...(hasReview ? [{ id: 'review' as DetailTab, label: 'Review' }] : []),
      { id: 'data', label: 'Data' },
      { id: 'connections', label: `Connections (${relationLinks.length + incoming.length})` },
      ...(entity && ['Characters', 'Creatures'].includes(entity.type) ? [{ id: 'inventory' as DetailTab, label: `Inventory (${inventoryLinks.length})` }] : []),
      ...(entity?.knowledge ? [{ id: 'knowledge' as DetailTab, label: 'Knowledge' }] : []),
    ];

    const dataEntries: Array<[string, string, string]> = entity ? [
      ['lifeStatus', 'Status', entity.data?.lifeStatus],
      ['age', 'Age', entity.data?.age ? String(entity.data.age) : ''],
      ['gender', 'Gender', entity.data?.gender],
      ['size', 'Location size', entity.data?.size],
      ['locationType', 'Location type', entity.data?.locationType],
      ['category', 'Item category', entity.data?.category],
      ['abundance', 'Abundance', entity.data?.abundance],
      ['threat', 'Threat', entity.data?.threat],
      ['disposition', 'Disposition', entity.data?.disposition],
      ['description', 'Description', entity.data?.description],
      ['appearance', 'Appearance', entity.data?.appearance],
      ['personality', 'Personality', entity.data?.personality],
      ['abilities', 'Abilities', entity.data?.abilities],
      ['habitat', 'Habitat', entity.data?.habitat],
    ].filter(([, , val]) => Boolean(val)) as Array<[string, string, string]> : [];

    return (
      <section aria-label="Entity sheet" className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b border-border-subtle px-2.5 py-2">
          <button type="button" aria-label="Back to Worldbuild" onClick={() => { setSelectedId(null); setEntity(null); }} className="grid size-11 shrink-0 place-items-center text-text-secondary">
            <ArrowLeft size={20} />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-wider" style={{ color }}>{entity?.type || 'Entity'}</p>
            <h2 className="truncate text-sm font-semibold text-text-primary">{entity?.canonicalName || 'Loading…'}</h2>
          </div>
          {entity && (
            <>
              <button type="button" aria-label="Edit entity" onClick={openEditDialog} className="grid size-11 shrink-0 place-items-center text-accent"><Edit3 size={18} /></button>
              <button type="button" aria-label="Delete entity" onClick={() => setConfirmDelete(true)} className="grid size-11 shrink-0 place-items-center text-text-muted"><Trash2 size={18} /></button>
            </>
          )}
        </div>

        {entityLoading && !entity ? (
          <p role="status" className="p-4 text-sm text-text-muted">Loading entity…</p>
        ) : entity && (
          <>
            <div className="shrink-0 border-b border-border-subtle px-4 py-3" style={{ background: `linear-gradient(135deg, color-mix(in srgb, ${color} 14%, transparent), transparent 70%)` }}>
              <div className="flex items-center gap-3">
                {entity.portraitMediaId ? (
                  <MediaImage mediaId={entity.portraitMediaId} client={client} alt={entity.canonicalName} className="size-14 shrink-0 rounded-card" />
                ) : (
                  <span className="grid size-14 shrink-0 place-items-center rounded-card border border-border-default bg-surface-panel text-sm font-bold" style={{ color }}>
                    {initials(entity.canonicalName)}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-semibold text-text-primary">{entity.canonicalName}</h3>
                  {entity.aliases?.length > 0 && <p className="mt-0.5 truncate text-xs text-text-muted">Also: {entity.aliases.join(', ')}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {(['open', 'review', 'locked'] as const).map(pol => (
                      <button key={pol} type="button" disabled={busy} onClick={() => void changeAiPolicy(pol)} className={`rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold capitalize ${entity.aiPolicy === pol ? 'border-accent bg-accent/15 text-accent' : 'border-border-subtle bg-surface-input text-text-muted'}`}>
                        AI: {pol}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
                {detailTabs.map(tab => (
                  <button key={tab.id} type="button" aria-pressed={detailTab === tab.id} onClick={() => setDetailTab(tab.id)} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold ${detailTab === tab.id ? 'border-accent bg-accent text-on-accent' : 'border-border-default bg-surface-input text-text-secondary'}`}>
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
              {error && <div role="alert" className="rounded-control bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}

              {detailTab === 'review' && (
                <div className="space-y-3">
                  {entity.status === 'proposed' && (
                    <div className="rounded-card border border-accent/40 bg-accent/10 p-4">
                      <p className="text-sm font-semibold text-text-primary">Proposed by AI</p>
                      <p className="mt-1 text-xs text-text-secondary">Keep this entity in your world registry or dismiss it.</p>
                      <div className="mt-3 flex gap-2">
                        <button type="button" disabled={busy} onClick={() => void resolveReview(entity.id, 'dismiss_proposal')} className="min-h-11 flex-1 rounded-control border border-border-default bg-surface-panel text-xs font-semibold text-status-danger">Dismiss</button>
                        <button type="button" disabled={busy} onClick={() => void resolveReview(entity.id, 'accept_proposal')} className="min-h-11 flex-1 rounded-control bg-accent text-xs font-semibold text-on-accent">Keep as new</button>
                      </div>
                    </div>
                  )}
                  {(Object.keys(pendingData).length > 0 || entity.pendingUpdates?.lore) && (
                    <div className="space-y-2.5 rounded-card border border-border-default bg-surface-panel p-4">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold text-text-primary">Staged AI Updates</h4>
                        <div className="flex gap-1.5">
                          <button type="button" disabled={busy} onClick={() => void resolveReview(entity.id, 'reject_all')} className="min-h-9 rounded-control border border-border-default px-2.5 text-xs font-semibold text-text-muted">Reject all</button>
                          <button type="button" disabled={busy} onClick={() => void resolveReview(entity.id, 'accept_all')} className="min-h-9 rounded-control bg-accent px-2.5 text-xs font-semibold text-on-accent">Accept all</button>
                        </div>
                      </div>
                      {Object.entries(pendingData).map(([key, entry]: [string, any]) => {
                        const proposedVal = entry && typeof entry === 'object' && 'value' in entry ? entry.value : entry;
                        return (
                          <div key={key} className="rounded-control border border-border-subtle bg-surface-input p-3">
                            <p className="eyebrow">{key}</p>
                            <p className="mt-1 text-xs text-text-primary">{typeof proposedVal === 'string' ? proposedVal : JSON.stringify(proposedVal)}</p>
                            <div className="mt-2 flex justify-end gap-2">
                              <button type="button" disabled={busy} onClick={() => void resolveReview(entity.id, 'reject_field', key)} className="min-h-9 px-2.5 text-xs font-semibold text-text-muted">Reject</button>
                              <button type="button" disabled={busy} onClick={() => void resolveReview(entity.id, 'accept_field', key)} className="min-h-9 rounded-control bg-accent/15 px-3 text-xs font-semibold text-accent">Accept</button>
                            </div>
                          </div>
                        );
                      })}
                      {entity.pendingUpdates?.lore && (
                        <div className="rounded-control border border-border-subtle bg-surface-input p-3">
                          <p className="eyebrow">Lore</p>
                          <p className="mt-1 whitespace-pre-wrap text-xs text-text-primary">{typeof entity.pendingUpdates.lore === 'string' ? entity.pendingUpdates.lore : entity.pendingUpdates.lore.value}</p>
                          <div className="mt-2 flex justify-end gap-2">
                            <button type="button" disabled={busy} onClick={() => void resolveReview(entity.id, 'reject_field', 'lore')} className="min-h-9 px-2.5 text-xs font-semibold text-text-muted">Reject</button>
                            <button type="button" disabled={busy} onClick={() => void resolveReview(entity.id, 'accept_field', 'lore')} className="min-h-9 rounded-control bg-accent/15 px-3 text-xs font-semibold text-accent">Accept</button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {detailTab === 'data' && (
                <>
                  {entity.roleplayState && (
                    <div className="space-y-2.5 rounded-card border border-border-subtle bg-surface-panel p-3.5">
                      <p className="eyebrow text-accent">Roleplay State</p>
                      {(entity.roleplayState.resources || []).map((res: any) => (
                        <div key={res.id || res.name} className="space-y-1">
                          <div className="flex justify-between text-xs"><span className="text-text-secondary">{res.name}</span><span className="tabular-nums text-text-primary">{res.current} / {res.max}</span></div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-surface-input"><div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.round(((res.current || 0) / Math.max(1, res.max || 1)) * 100))}%` }} /></div>
                        </div>
                      ))}
                      {(entity.roleplayState.conditions || []).length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {entity.roleplayState.conditions.map((c: any) => <span key={c.id || c.name} className="rounded-full bg-status-warning/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-status-warning">{c.name || c.conditionId}</span>)}
                        </div>
                      )}
                    </div>
                  )}
                  {dataEntries.map(([key, label, value]) => <FieldCard key={key} label={label} value={value} hidden={spoilers.has(key)} />)}
                  {(entity.customFieldDefinitions || []).map((def: any) => {
                    const val = entity.data?.customFields?.[def.key];
                    if (val === undefined || val === null || val === '') return null;
                    return <FieldCard key={def.key} label={def.label} value={Array.isArray(val) ? val.join(', ') : String(val)} hidden={spoilers.has(`customFields.${def.key}`)} />;
                  })}
                  {entity.lore && <FieldCard label="Lore" value={entity.lore} hidden={spoilers.has('lore')} />}
                  {!dataEntries.length && !entity.lore && <p className="caption">No details recorded yet. Tap the edit button to fill in this sheet.</p>}
                </>
              )}

              {detailTab === 'connections' && (
                <div className="space-y-2.5">
                  {relationLinks.map((link: any) => {
                    const score = typeof link.label === 'object' && Number.isFinite(Number(link.label?.score)) ? Number(link.label.score) : null;
                    return (
                      <button key={link.id} type="button" onClick={() => setSelectedId(link.otherId)} className="block w-full rounded-card border border-border-subtle bg-surface-panel p-3.5 text-left hover:bg-surface-hover">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-text-primary">{link.otherName}</span>
                          <span className="text-xs capitalize text-text-muted">{link.relType.replaceAll('_', ' ')}</span>
                        </div>
                        {typeof link.label === 'object' && link.label?.role && <p className="mt-0.5 text-xs text-accent">{link.label.role}</p>}
                        {score !== null && (
                          <div className="mt-2 flex items-center gap-2 text-xs">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-input">
                              <div className={`h-full rounded-full ${score >= 0 ? 'bg-status-success' : 'bg-status-danger'}`} style={{ width: `${Math.min(100, Math.abs(score))}%` }} />
                            </div>
                            <span className="tabular-nums text-text-muted">{score > 0 ? `+${score}` : score}</span>
                          </div>
                        )}
                      </button>
                    );
                  })}
                  {incoming.length > 0 && (
                    <details className="pt-2">
                      <summary className="cursor-pointer text-xs font-semibold text-text-muted">Referenced by others ({incoming.length})</summary>
                      <div className="mt-2 space-y-2">
                        {incoming.map((link: any) => (
                          <button key={link.id} type="button" onClick={() => setSelectedId(link.otherId)} className="flex w-full items-center justify-between rounded-control border border-border-subtle bg-surface-input px-3 py-2.5 text-left text-xs">
                            <span className="font-semibold text-text-primary">{link.otherName}</span>
                            <span className="capitalize text-text-muted">{link.relType.replaceAll('_', ' ')}</span>
                          </button>
                        ))}
                      </div>
                    </details>
                  )}
                  {!relationLinks.length && !incoming.length && <p className="caption">No connections recorded yet.</p>}
                </div>
              )}

              {detailTab === 'inventory' && (
                <div className="space-y-2">
                  {inventoryLinks.map((link: any) => (
                    <button key={link.id} type="button" onClick={() => setSelectedId(link.otherId)} className="flex w-full items-center justify-between rounded-card border border-border-subtle bg-surface-panel p-3.5 text-left">
                      <span className="flex items-center gap-2.5">
                        <Backpack size={16} className="text-entity-item" />
                        <span className="text-sm font-medium text-text-primary">{link.otherName}</span>
                      </span>
                      {typeof link.label === 'object' && link.label?.quantity && <span className="text-xs text-text-muted tabular-nums">×{link.label.quantity}</span>}
                    </button>
                  ))}
                  {!inventoryLinks.length && <p className="caption">Inventory is empty.</p>}
                </div>
              )}

              {detailTab === 'knowledge' && entity.knowledge && (
                <div className="space-y-3">
                  {(entity.knowledge.cards || []).length > 0 && (
                    <div>
                      <p className="eyebrow mb-2">Subjects Known ({entity.knowledge.cards.length})</p>
                      <div className="space-y-1.5">
                        {entity.knowledge.cards.map((card: any) => (
                          <button key={card.targetId} type="button" onClick={() => setSelectedId(card.targetId)} className="flex w-full items-center justify-between rounded-control border border-border-subtle bg-surface-panel px-3 py-2.5 text-left text-xs">
                            <span className="font-semibold text-text-primary">{card.targetName}</span>
                            <span className="text-text-muted">{card.knownFields?.length || 0} fields</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {(entity.knowledge.entries || []).length > 0 && (
                    <div>
                      <p className="eyebrow mb-2">Statements & Memories</p>
                      <div className="space-y-2">
                        {entity.knowledge.entries.map((entry: any) => (
                          <div key={entry.id} className="rounded-control border border-border-subtle bg-surface-panel p-3 text-xs">
                            <span className="mb-1 inline-block rounded-full bg-surface-input px-2 py-0.5 text-[0.6875rem] font-semibold capitalize text-accent">{entry.kind}</span>
                            <p className="text-text-primary">{entry.statement}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {editOpen && entity && (
          <Dialog label={`Edit ${entity.canonicalName}`} onClose={() => setEditOpen(false)} className="surface-rail max-h-[86dvh] border border-border-default p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold">Edit {entity.canonicalName}</h3>
              <button type="button" aria-label="Close" onClick={() => setEditOpen(false)} className="grid size-11 place-items-center"><X size={20} /></button>
            </div>
            <div className="space-y-3 overflow-y-auto">
              <label className="block"><span className="eyebrow">Name</span><input type="text" value={editName} onChange={e => setEditName(e.target.value)} className="field-input mt-1 min-h-11 px-3 py-2 text-[16px]" /></label>
              <label className="block"><span className="eyebrow">Aliases (comma-separated)</span><input type="text" value={editAliases} onChange={e => setEditAliases(e.target.value)} className="field-input mt-1 min-h-11 px-3 py-2 text-[16px]" /></label>
              <label className="block"><span className="eyebrow">{entity.type === 'Characters' ? 'Appearance' : 'Description'}</span><textarea rows={3} value={editDescription} onChange={e => setEditDescription(e.target.value)} className="field-input mt-1 px-3 py-2 text-[16px]" /></label>
              <label className="block"><span className="eyebrow">Lore</span><textarea rows={4} value={editLore} onChange={e => setEditLore(e.target.value)} className="field-input mt-1 px-3 py-2 text-[16px]" /></label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setEditOpen(false)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
              <button type="button" disabled={busy || !editName.trim()} onClick={() => void submitEdit()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent">Save</button>
            </div>
          </Dialog>
        )}

        {confirmDelete && entity && (
          <Dialog label="Confirm delete entity" onClose={() => setConfirmDelete(false)} className="surface-rail max-w-md border border-border-default p-4">
            <h3 className="text-base font-semibold">Delete "{entity.canonicalName}"?</h3>
            <p className="mt-1.5 text-sm text-text-muted">This permanently deletes the entity and removes its links from the world.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
              <button type="button" disabled={busy} onClick={() => void submitDelete()} className="min-h-11 rounded-control bg-danger-solid px-4 text-xs font-semibold text-on-danger">Delete</button>
            </div>
          </Dialog>
        )}
      </section>
    );
  }

  // Worldbuild Hub View
  const needle = query.trim().toLowerCase();
  const entities = (world?.entities || []).filter((e: any) => {
    if (typeFilter !== 'All' && e.type !== typeFilter) return false;
    if (!needle) return true;
    return e.canonicalName.toLowerCase().includes(needle)
      || (e.aliases || []).some((a: string) => a.toLowerCase().includes(needle));
  });

  // Capped-indent Location Tree helper
  const renderLocationTree = (parentId: string | null, depth = 0): any[] => {
    const children = entities.filter((e: any) => e.type === 'Locations' && (e.parentLocationId || null) === parentId);
    const out: any[] = [];
    for (const loc of children) {
      out.push({ ...loc, _depth: Math.min(depth, 3) });
      out.push(...renderLocationTree(loc.id, depth + 1));
    }
    return out;
  };
  const displayEntities = typeFilter === 'Locations' && locationTreeMode && !needle
    ? (() => {
        const tree = renderLocationTree(null);
        const placed = new Set(tree.map(e => e.id));
        const orphans = entities.filter((e: any) => !placed.has(e.id)).map((e: any) => ({ ...e, _depth: 0 }));
        return [...tree, ...orphans];
      })()
    : entities;

  const calendarEntries = (calendarData?.entries || []).filter((entry: any) => revealHiddenDates || !entry.hidden);
  const hiddenDateCount = (calendarData?.entries || []).filter((entry: any) => entry.hidden).length;

  return (
    <section aria-label="Worldbuild workspace" className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 space-y-2.5 border-b border-border-subtle px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="relative min-w-0 flex-1">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-subtle" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search entities and aliases…"
              aria-label="Search Worldbuild"
              className="field-input min-h-11 py-2 pr-3 pl-9 text-[16px]"
            />
          </div>
          <button type="button" onClick={() => setCreateOpen(true)} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control bg-accent px-3.5 text-xs font-semibold text-on-accent">
            <Plus size={16} />New
          </button>
        </div>

        {(world?.reviewSummary?.total || 0) > 0 && (
          <button
            type="button"
            onClick={() => { setReviewIndex(0); setReviewOpen(true); }}
            className="flex min-h-12 w-full items-center justify-between gap-2 rounded-control border border-accent/40 bg-accent/10 px-3.5 text-left text-xs font-semibold text-accent"
          >
            <span className="flex items-center gap-2">
              <Sparkles size={16} />
              <span>{world.reviewSummary.total} {world.reviewSummary.total === 1 ? 'update' : 'updates'} waiting for review</span>
            </span>
            <ChevronRight size={16} />
          </button>
        )}

        <div className="grid grid-cols-4 gap-1 rounded-control border border-border-subtle bg-surface-input p-1">
          {([
            { id: 'entities', label: 'Entities', icon: Users },
            { id: 'calendar', label: 'Calendar', icon: Calendar },
            { id: 'facts', label: 'Facts', icon: BookOpen },
            { id: 'overview', label: 'Overview', icon: Compass },
          ] as const).map(tab => {
            const Icon = tab.icon;
            return (
              <button key={tab.id} type="button" aria-pressed={surface === tab.id} onClick={() => setSurface(tab.id)} className={`flex min-h-10 items-center justify-center gap-1 rounded-md text-xs font-semibold ${surface === tab.id ? 'bg-accent text-on-accent' : 'text-text-muted'}`}>
                <Icon size={14} aria-hidden="true" /><span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {error && <div role="alert" className="mb-3 rounded-control bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}

        {surface === 'entities' && (
          <div className="space-y-3">
            <div className="flex gap-1.5 overflow-x-auto pb-0.5">
              <button type="button" aria-pressed={typeFilter === 'All'} onClick={() => setTypeFilter('All')} className={`min-h-9 shrink-0 rounded-full border px-3 text-xs font-semibold ${typeFilter === 'All' ? 'border-accent bg-accent/15 text-accent' : 'border-border-subtle bg-surface-input text-text-muted'}`}>
                All ({(world?.entities || []).length})
              </button>
              {ENTITY_TYPES.map(t => (
                <button key={t} type="button" aria-pressed={typeFilter === t} onClick={() => setTypeFilter(t)} className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${typeFilter === t ? 'border-accent bg-accent/15 text-accent' : 'border-border-subtle bg-surface-input text-text-muted'}`}>
                  <span className="size-2 rounded-full" style={{ backgroundColor: TYPE_COLOR[t] }} aria-hidden="true" />
                  <span>{t} ({world?.typeCounts?.[t] || 0})</span>
                </button>
              ))}
            </div>

            {typeFilter === 'Locations' && (
              <div className="flex items-center justify-between text-xs text-text-muted">
                <span>Location view</span>
                <button type="button" onClick={() => setLocationTreeMode(v => !v)} className="min-h-9 font-semibold text-accent">
                  {locationTreeMode ? 'Switch to flat list' : 'Switch to tree view'}
                </button>
              </div>
            )}

            <div className="space-y-2">
              {displayEntities.map((item: any) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  style={item._depth ? { marginLeft: `${item._depth * 14}px` } : undefined}
                  className="flex min-h-14 w-full items-center gap-3 rounded-card border border-border-subtle bg-surface-panel px-3 py-2 text-left hover:bg-surface-hover"
                >
                  {item.portraitMediaId ? (
                    <MediaImage mediaId={item.portraitMediaId} client={client} alt={item.canonicalName} className="size-10 shrink-0 rounded-control" />
                  ) : (
                    <span className="grid size-10 shrink-0 place-items-center rounded-control border border-border-subtle bg-surface-input text-xs font-bold" style={{ color: TYPE_COLOR[item.type] }}>
                      {item.type === 'Locations' ? <MapPin size={16} /> : initials(item.canonicalName)}
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-text-primary">{item.canonicalName}</span>
                    <span className="block truncate text-xs text-text-muted">{[item.type, item.subtitle].filter(Boolean).join(' · ')}</span>
                  </span>
                  {item.status === 'proposed' && <span className="shrink-0 rounded-full bg-accent/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">Proposed</span>}
                  {item.pendingUpdateCount > 0 && <span className="shrink-0 rounded-full bg-status-info/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-status-info">{item.pendingUpdateCount}</span>}
                </button>
              ))}
              {!displayEntities.length && <p className="caption">No entities match this filter yet.</p>}
            </div>
          </div>
        )}

        {surface === 'calendar' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 rounded-card border border-border-subtle bg-surface-panel p-3.5">
              <div>
                <p className="eyebrow">{calendarData?.calendar?.name || 'Calendar'}</p>
                <p className="mt-0.5 text-sm font-semibold text-text-primary">
                  {calendarData?.storyClock?.formatted || 'No story date set'}
                </p>
              </div>
              {hiddenDateCount > 0 && (
                <button type="button" onClick={() => setRevealHiddenDates(v => !v)} className="min-h-10 rounded-control border border-border-default px-3 text-xs font-semibold text-accent">
                  {revealHiddenDates ? 'Hide spoilers' : `Reveal ${hiddenDateCount} hidden`}
                </button>
              )}
            </div>
            <div className="space-y-2">
              {calendarEntries.map((entry: any, idx: number) => (
                <button key={entry.id || idx} type="button" onClick={() => entry.entityId && setSelectedId(entry.entityId)} className="flex w-full items-center justify-between gap-2 rounded-card border border-border-subtle bg-surface-panel p-3.5 text-left">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-text-primary">{entry.title || entry.label || 'Event'}</p>
                    <p className="text-xs text-text-muted">{entry.dateLabel || entry.kind || ''}</p>
                  </div>
                  <ChevronRight size={16} className="shrink-0 text-text-subtle" />
                </button>
              ))}
              {!calendarEntries.length && <p className="caption">No calendar dates recorded yet. Customizing months, eras, and leap rules stays in desktop Kallamo.</p>}
            </div>
          </div>
        )}

        {surface === 'facts' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="eyebrow">World Facts ({facts.length})</h3>
              <button type="button" onClick={() => { setFactDialog({ isNew: true }); setFactTitle(''); setFactStatement(''); }} className="flex min-h-10 items-center gap-1 rounded-control bg-accent px-3 text-xs font-semibold text-on-accent">
                <Plus size={15} />Add fact
              </button>
            </div>
            <div className="space-y-2">
              {facts.map((fact: any) => (
                <button key={fact.id} type="button" onClick={() => { setFactDialog(fact); setFactTitle(fact.title || ''); setFactStatement(fact.statement || ''); }} className="block w-full rounded-card border border-border-subtle bg-surface-panel p-3.5 text-left hover:bg-surface-hover">
                  <p className="text-sm font-semibold text-text-primary">{fact.title}</p>
                  <p className="mt-1 text-xs text-text-secondary">{fact.statement}</p>
                </button>
              ))}
              {!facts.length && <p className="caption">No objective world facts recorded yet.</p>}
            </div>
          </div>
        )}

        {surface === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              {ENTITY_TYPES.map(t => (
                <button key={t} type="button" onClick={() => { setTypeFilter(t); setSurface('entities'); }} className="flex min-h-14 items-center justify-between rounded-card border border-border-subtle bg-surface-panel px-3.5 py-2.5 text-left">
                  <span className="flex items-center gap-2 text-xs font-semibold text-text-primary">
                    <span className="size-2.5 rounded-full" style={{ backgroundColor: TYPE_COLOR[t] }} />
                    {t}
                  </span>
                  <span className="text-sm font-bold tabular-nums text-text-secondary">{world?.typeCounts?.[t] || 0}</span>
                </button>
              ))}
            </div>
            <div>
              <h3 className="eyebrow mb-2">Recently changed</h3>
              <div className="space-y-1.5">
                {(world?.recentChanges || []).slice(0, 8).map((change: any, idx: number) => (
                  <button key={change.id || idx} type="button" onClick={() => change.entityId && setSelectedId(change.entityId)} className="flex w-full items-center justify-between rounded-control border border-border-subtle bg-surface-panel px-3 py-2.5 text-left text-xs">
                    <span className="truncate font-semibold text-text-primary">{change.entityName || 'Entity'}</span>
                    <span className="truncate text-text-muted">{change.summary || 'Updated'}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-start gap-2.5 rounded-card border border-border-subtle bg-surface-inset p-3.5 text-xs text-text-muted">
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <p>Entity Templates, bulk merge/cleanup, calendar customization, and `.klwb` package import/export stay in desktop Kallamo.</p>
            </div>
          </div>
        )}
      </div>

      {createOpen && (
        <Dialog label="Create Worldbuild entity" onClose={() => setCreateOpen(false)} className="surface-rail max-h-[85dvh] border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-semibold"><Globe size={18} className="text-accent" />New entity</h3>
            <button type="button" aria-label="Close" onClick={() => setCreateOpen(false)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-1.5">
              {ENTITY_TYPES.map(t => (
                <button key={t} type="button" aria-pressed={createType === t} onClick={() => setCreateType(t)} className={`flex min-h-10 items-center gap-2 rounded-control border px-3 text-xs font-semibold ${createType === t ? 'border-accent bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary'}`}>
                  <span className="size-2 rounded-full" style={{ backgroundColor: TYPE_COLOR[t] }} />{t}
                </button>
              ))}
            </div>
            <input type="text" value={createName} onChange={e => setCreateName(e.target.value)} placeholder="Canonical name" aria-label="Entity name" className="field-input min-h-11 px-3 py-2 text-[16px]" />
            <textarea rows={3} value={createLore} onChange={e => setCreateLore(e.target.value)} placeholder="Optional lore or summary…" aria-label="Entity lore" className="field-input px-3 py-2 text-[16px]" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
              <button type="button" disabled={busy || !createName.trim()} onClick={() => void submitCreate()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40">Create</button>
            </div>
          </div>
        </Dialog>
      )}

      {factDialog && (
        <Dialog label={factDialog.isNew ? 'Add world fact' : 'Edit world fact'} onClose={() => setFactDialog(null)} className="surface-rail border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">{factDialog.isNew ? 'Add world fact' : 'Edit world fact'}</h3>
            <button type="button" aria-label="Close" onClick={() => setFactDialog(null)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <div className="space-y-3">
            <input type="text" value={factTitle} onChange={e => setFactTitle(e.target.value)} placeholder="Short title" aria-label="Fact title" className="field-input min-h-11 px-3 py-2 text-[16px]" />
            <textarea rows={4} value={factStatement} onChange={e => setFactStatement(e.target.value)} placeholder="State the objective truth…" aria-label="Fact statement" className="field-input px-3 py-2 text-[16px]" />
            <div className="flex items-center justify-between gap-2">
              {!factDialog.isNew ? (
                <button type="button" disabled={busy} onClick={() => void deleteFact(factDialog.id)} className="min-h-11 rounded-control border border-status-danger/40 px-3 text-xs font-semibold text-status-danger">Delete</button>
              ) : <span />}
              <button type="button" disabled={busy || !factTitle.trim() || !factStatement.trim()} onClick={() => void saveFact()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40">Save fact</button>
            </div>
          </div>
        </Dialog>
      )}

      {reviewOpen && (
        <Dialog label="Worldbuild review queue" onClose={() => { setReviewOpen(false); onReviewClosed?.(); }} className="surface-rail max-h-[85dvh] border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold"><ShieldAlert size={18} className="text-accent" />Review Queue</h3>
              {reviewItems.length > 0 && <p className="text-xs text-text-muted">{Math.min(reviewIndex + 1, reviewItems.length)} of {reviewItems.length}</p>}
            </div>
            <button type="button" aria-label="Close review queue" onClick={() => { setReviewOpen(false); onReviewClosed?.(); }} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          {!activeReviewSummary ? (
            <div className="py-6 text-center">
              <HeartHandshake size={28} className="mx-auto mb-2 text-status-success" />
              <p className="text-sm font-semibold text-text-primary">All caught up</p>
              <p className="mt-1 text-xs text-text-muted">No pending Worldbuild proposals or staged updates.</p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-card border border-border-subtle bg-surface-panel p-3.5">
                <p className="eyebrow" style={{ color: TYPE_COLOR[activeReviewSummary.type] }}>{activeReviewSummary.type}</p>
                <h4 className="mt-0.5 text-base font-semibold text-text-primary">{activeReviewSummary.canonicalName}</h4>
                <p className="mt-1 text-xs text-text-muted">
                  {activeReviewSummary.status === 'proposed' ? 'Proposed new entity' : `${activeReviewSummary.pendingUpdateCount} staged AI updates`}
                </p>
                {reviewEntityDetail?.lore && <p className="mt-2 line-clamp-4 text-xs text-text-secondary">{reviewEntityDetail.lore}</p>}
                <button type="button" onClick={() => { setReviewOpen(false); onReviewClosed?.(); setSelectedId(activeReviewSummary.id); }} className="mt-2 min-h-10 text-xs font-semibold text-accent">
                  Inspect full sheet
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void resolveReview(activeReviewSummary.id, activeReviewSummary.status === 'proposed' ? 'dismiss_proposal' : 'reject_all')}
                  className="min-h-11 flex-1 rounded-control border border-status-danger/40 text-xs font-semibold text-status-danger"
                >{activeReviewSummary.status === 'proposed' ? 'Dismiss' : 'Reject all'}</button>
                {reviewItems.length > 1 && (
                  <button type="button" onClick={() => setReviewIndex(i => (i + 1) % reviewItems.length)} className="min-h-11 rounded-control border border-border-default px-3 text-xs font-semibold text-text-secondary">Skip</button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void resolveReview(activeReviewSummary.id, activeReviewSummary.status === 'proposed' ? 'accept_proposal' : 'accept_all')}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-control bg-accent text-xs font-semibold text-on-accent"
                ><Check size={15} />{activeReviewSummary.status === 'proposed' ? 'Keep' : 'Accept all'}</button>
              </div>
            </div>
          )}
        </Dialog>
      )}
    </section>
  );
}
