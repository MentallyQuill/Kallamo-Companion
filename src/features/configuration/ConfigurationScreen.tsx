import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AlertTriangle, ArrowLeft, BookOpen, Check, ChevronRight, Clapperboard,
  Cpu, Layers, Palette, RefreshCw, Sliders, Sparkles, X,
} from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import { useMediaQuery } from '../../lib/use-media-query';
import { useOverlayBack } from '../../lib/use-overlay-back';

type SectionKey = 'hub' | 'profiles' | 'context' | 'roleplay' | 'writing' | 'appearance';

const CONTEXT_PRESETS = [8192, 32768, 65536, 128000];
const ARCHIVE_PRESETS = [16000, 32000, 60000, 100000];
const WD_PRESETS = [4096, 8192, 16384, 32768];

const CREATION_GROUPS: Array<{ label: string; keys: Array<{ key: string; label: string }> }> = [
  { label: 'People', keys: [{ key: 'characters', label: 'Characters' }, { key: 'races', label: 'Races' }] },
  { label: 'Creatures', keys: [{ key: 'creatures', label: 'Named creatures' }, { key: 'species', label: 'Species' }] },
  { label: 'Items', keys: [{ key: 'namedItems', label: 'Unique items' }, { key: 'ordinaryItems', label: 'Item types' }] },
  { label: 'Locations', keys: [{ key: 'spots', label: 'Spots' }, { key: 'places', label: 'Places' }, { key: 'areas', label: 'Areas' }, { key: 'regions', label: 'Regions' }] },
  { label: 'Factions', keys: [{ key: 'factions', label: 'Factions' }] },
];

function formatTokens(n: number) {
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return String(n);
}

function ToggleSwitch({ checked, onChange, label, disabled }: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors disabled:opacity-40 ${
        checked ? 'border-accent bg-accent' : 'border-border-default bg-surface-input'
      }`}
    >
      <span className={`inline-block size-5 rounded-full transition-transform ${
        checked ? 'translate-x-6 bg-on-accent' : 'translate-x-1 bg-text-muted'
      }`} />
    </button>
  );
}

export function ConfigurationScreen({
  client, workspaceId, experienceMode, onExperienceModeChange, onOpenScene, onOpenWorldbuild, onOpenMemory, onOpenAppearance, refreshKey = 0,
}: {
  client: any;
  workspaceId: string;
  experienceMode: 'standard' | 'roleplay';
  onExperienceModeChange?: (mode: 'standard' | 'roleplay') => void;
  onOpenScene?: () => void;
  onOpenWorldbuild?: () => void;
  onOpenMemory?: () => void;
  onOpenAppearance?: () => void;
  refreshKey?: number;
}) {
  const [config, setConfig] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [section, setSection] = useState<SectionKey>('hub');
  const [creationOpen, setCreationOpen] = useState(false);
  const [profileQuery, setProfileQuery] = useState('');
  const [archiveThread, setArchiveThread] = useState<'chat' | 'roleplay'>('chat');
  const [scenarioName, setScenarioName] = useState('');
  const [scenarioSummary, setScenarioSummary] = useState('');
  const wide = useMediaQuery('(min-width: 1024px)');
  const sliderTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useOverlayBack(!wide && section !== 'hub', () => setSection('hub'));

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    try {
      const next = await client.getConfiguration(workspaceId, signal);
      if (signal?.aborted) return;
      setConfig(next);
      setScenarioName(next?.roleplay?.scenarioName || '');
      setScenarioSummary(next?.roleplay?.scenarioSummary || '');
    } catch (err: any) {
      if (signal?.aborted || err?.name === 'AbortError') return;
      setError(err?.message || 'Could not load workspace configuration.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [client, workspaceId]);

  useEffect(() => {
    setLoading(true);
    setSection('hub');
    const controller = new AbortController();
    void load(controller.signal);
    return () => {
      controller.abort();
      clearTimeout(sliderTimerRef.current);
    };
  }, [load, workspaceId]);

  useEffect(() => {
    if (!refreshKey) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [refreshKey, load]);

  async function savePatch(patch: Record<string, unknown>) {
    setSaving(true);
    setError(null);
    try {
      const next = await client.patchConfiguration(workspaceId, patch);
      setConfig(next);
    } catch (err: any) {
      setError(err?.message || 'Could not save setting.');
    } finally {
      setSaving(false);
    }
  }

  function scheduleAppearanceSave(nextAppearance: Record<string, number>) {
    setConfig((prev: any) => prev ? { ...prev, appearance: { ...prev.appearance, ...nextAppearance } } : prev);
    clearTimeout(sliderTimerRef.current);
    sliderTimerRef.current = setTimeout(() => {
      void savePatch({ appearance: nextAppearance });
    }, 280);
  }

  async function resolveApproval(approvalId: string, kind: string, action: 'approve' | 'reject') {
    setSaving(true);
    setError(null);
    try {
      const result = await client.resolveApproval(workspaceId, approvalId, { action, kind });
      if (result?.configuration) setConfig(result.configuration);
      else await load();
    } catch (err: any) {
      setError(err?.message || 'Could not update approval.');
    } finally {
      setSaving(false);
    }
  }

  if (loading && !config) {
    return <p role="status" className="p-4 text-sm text-text-muted">Loading configuration…</p>;
  }

  if (!config) {
    return (
      <div className="m-4 rounded-card border border-status-warning/40 bg-status-warning/10 p-4 text-sm text-text-secondary">
        <p>{error || 'Configuration could not be loaded.'}</p>
        <button type="button" onClick={() => { setLoading(true); void load(); }} className="mt-2 min-h-11 font-semibold text-accent">Retry</button>
      </div>
    );
  }

  const activeProfiles = (config.profiles || []).filter((p: any) => p.active);
  const activeWorkflows = (config.workflows || []).filter((w: any) => w.active);
  const pendingApprovals = config.roleplay?.pendingApprovals || [];
  const mode = config.experienceMode || experienceMode;
  const stats = archiveThread === 'roleplay' ? config.context?.roleplayStats : config.context?.chatStats;
  const archiveThreshold = config.context?.archiveThreshold || 60000;
  const archiveRatio = Math.min(100, Math.round(((stats?.estimatedTokens || 0) / archiveThreshold) * 100));

  const cards: Array<{ id: SectionKey; icon: any; title: string; subtitle: string; badge?: string }> = [
    {
      id: 'profiles',
      icon: Cpu,
      title: 'Profiles & Workflows',
      subtitle: `${activeProfiles.length} active ${activeProfiles.length === 1 ? 'profile' : 'profiles'} · ${activeWorkflows.length} ${activeWorkflows.length === 1 ? 'workflow' : 'workflows'}`,
    },
    {
      id: 'context',
      icon: Layers,
      title: 'Context & Memory',
      subtitle: `${formatTokens(config.context.maxContext)} payload · ${formatTokens(config.context.archiveThreshold)} archive threshold`,
    },
    ...(mode === 'roleplay' ? [{
      id: 'roleplay' as SectionKey,
      icon: Clapperboard,
      title: 'Roleplay & Narrative State',
      subtitle: `Policy: ${config.roleplay.autoApplyAll ? 'Apply everything' : config.roleplay.defaultUpdatePolicy}`,
      badge: pendingApprovals.length ? `${pendingApprovals.length} waiting` : undefined,
    }] : []),
    {
      id: 'writing',
      icon: BookOpen,
      title: 'Writing Desk',
      subtitle: `${formatTokens(config.writingDesk.wdContextWindow)} reading · History: ${config.writingDesk.wdHistorySource}`,
    },
    {
      id: 'appearance',
      icon: Palette,
      title: 'Workspace Appearance',
      subtitle: `Bubbles ${config.appearance.userBubbleOpacity}% / ${config.appearance.aiBubbleOpacity}%`,
    },
  ];

  const activeSection: SectionKey =
    section === 'roleplay' && mode !== 'roleplay'
      ? (wide ? 'profiles' : 'hub')
      : (wide && section === 'hub' ? 'profiles' : section);

  const wrapSection = (content: ReactNode) => {
    if (!wide) return <>{content}</>;
    return (
      <div aria-label="Workspace configuration" className="opaque-view ws-clear flex min-h-0 flex-1 overflow-hidden bg-surface-canvas">
        <aside aria-label="Configuration sections" className="ws-rail flex w-62 shrink-0 select-none flex-col gap-0.5 overflow-y-auto border-r border-border-subtle bg-surface-sidebar/70 px-3 py-5">
          <span className="px-2.5 pb-3 text-[0.9375rem] font-bold text-text-primary">Configuration</span>
          <nav className="flex flex-col gap-0.5" aria-label="Configuration menu">
            {cards.map(card => {
              const Icon = card.icon;
              const active = activeSection === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setSection(card.id)}
                  className={`flex h-8.5 w-full items-center gap-2.5 rounded-control px-2.5 text-left text-[0.8125rem] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                    active
                      ? 'bg-accent/13 font-semibold text-text-primary shadow-[inset_3px_0_0_var(--app-accent)] [&>svg]:text-accent'
                      : 'font-medium text-text-muted hover:bg-surface-hover/60 hover:text-text-primary'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{card.title}</span>
                  {card.badge && (
                    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-status-warning/14 px-1.5 text-xs font-semibold tabular-nums text-status-warning">
                      {pendingApprovals.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {onExperienceModeChange && (
            <div className="mt-5 border-t border-border-subtle pt-4">
              <span className="eyebrow block px-2.5 pb-2">Experience mode</span>
              <div role="group" aria-label="Experience mode" className="flex gap-1 rounded-[0.5625rem] border border-border-subtle bg-surface-input p-[3px]">
                {(['standard', 'roleplay'] as const).map(opt => (
                  <button
                    key={opt}
                    type="button"
                    aria-pressed={mode === opt}
                    onClick={() => onExperienceModeChange(opt)}
                    className={`flex-1 rounded-[0.4375rem] py-1 text-xs font-semibold capitalize transition-colors ${
                      mode === opt ? 'bg-accent/[0.13] text-accent ring-1 ring-inset ring-accent/45' : 'text-text-subtle hover:text-text-secondary'
                    }`}
                  >{opt}</button>
                ))}
              </div>
            </div>
          )}

          <p className="caption mt-auto px-2 pt-5 text-[0.6875rem] leading-relaxed text-text-subtle">
            API keys, provider endpoints, and Companion server settings stay in desktop Kallamo.
          </p>
        </aside>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {content}
        </div>
      </div>
    );
  };

  const renderHeader = (title: string) => (
    <div className={`shrink-0 ${wide ? 'px-6 pt-6 pb-2 lg:px-12' : 'border-b border-border-subtle px-3 py-2'}`}>
      <div className={`mx-auto flex w-full items-center gap-2 ${wide ? 'max-w-[55rem]' : 'max-w-3xl'}`}>
        {!wide && (
          <button type="button" aria-label="Back to configuration" onClick={() => setSection('hub')} className="grid size-11 place-items-center rounded-control text-text-secondary hover:bg-tint/5">
            <ArrowLeft size={20} />
          </button>
        )}
        <h2 className={`min-w-0 flex-1 truncate font-bold tracking-tight text-text-primary ${wide ? 'text-xl' : 'text-base font-semibold'}`}>{title}</h2>
        {saving && <span className="text-xs text-text-muted">Saving…</span>}
      </div>
    </div>
  );

  if (activeSection === 'profiles') {
    const query = profileQuery.trim().toLowerCase();
    const filteredProfiles = (config.profiles || []).filter((p: any) => !query || p.name.toLowerCase().includes(query));
    const toggleProfile = (id: string) => {
      const current = new Set<string>(activeProfiles.map((p: any) => p.id));
      if (current.has(id)) current.delete(id);
      else current.add(id);
      void savePatch({ activeProfiles: [...current] });
    };
    const toggleWorkflow = (id: string) => {
      const current = new Set<string>(activeWorkflows.map((w: any) => w.id));
      if (current.has(id)) current.delete(id);
      else current.add(id);
      void savePatch({ activeWorkflows: [...current] });
    };
    return wrapSection(
      <section className="flex min-h-0 flex-1 flex-col">
        {renderHeader('Profiles & Workflows')}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-3xl space-y-4">
          {error && <div role="alert" className="rounded-control bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}
          <input
            type="search"
            value={profileQuery}
            onChange={e => setProfileQuery(e.target.value)}
            placeholder="Filter AI profiles…"
            aria-label="Filter AI profiles"
            className="field-input min-h-11 px-3 py-2 text-[16px]"
          />
          <div>
            <h3 className="eyebrow mb-2">AI Profiles ({activeProfiles.length} active)</h3>
            <div className="space-y-2">
              {filteredProfiles.map((profile: any) => (
                <div key={profile.id} className="flex min-h-14 items-center gap-3 rounded-card border border-border-subtle bg-surface-panel px-3 py-2.5">
                  <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: profile.color || 'var(--app-accent)' }} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text-primary">{profile.name}</p>
                    <p className="truncate text-xs text-text-muted">
                      {profile.needsSetup
                        ? <span className="text-status-setup">Needs setup on desktop</span>
                        : [profile.provider, profile.model].filter(Boolean).join(' · ') || 'Ready'}
                    </p>
                  </div>
                  <ToggleSwitch checked={Boolean(profile.active)} onChange={() => toggleProfile(profile.id)} label={`Toggle ${profile.name}`} disabled={saving} />
                </div>
              ))}
              {!filteredProfiles.length && <p className="text-sm text-text-muted">No profiles match that search.</p>}
            </div>
          </div>
          <div>
            <h3 className="eyebrow mb-2">Workflows ({activeWorkflows.length} active)</h3>
            <div className="space-y-2">
              {(config.workflows || []).map((wf: any) => (
                <div key={wf.id} className="flex min-h-14 items-center gap-3 rounded-card border border-border-subtle bg-surface-panel px-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-text-primary">{wf.name}</p>
                    <p className="text-xs text-text-muted">{wf.stepCount} {wf.stepCount === 1 ? 'step' : 'steps'}</p>
                  </div>
                  <ToggleSwitch checked={Boolean(wf.active)} onChange={() => toggleWorkflow(wf.id)} label={`Toggle ${wf.name}`} disabled={saving} />
                </div>
              ))}
              {!(config.workflows || []).length && <p className="text-sm text-text-muted">No workflows defined in Library yet.</p>}
            </div>
          </div>
          <p className="caption">Create and edit AI profiles, system prompts, and workflows in Library. API keys and provider endpoints stay in desktop Kallamo.</p>
          </div>
        </div>
      </section>
    );
  }

  if (activeSection === 'context') {
    return wrapSection(
      <section className="flex min-h-0 flex-1 flex-col">
        {renderHeader('Context & Memory')}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-3xl space-y-5">
          {error && <div role="alert" className="rounded-control bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}
          <div className="rounded-card border border-border-subtle bg-surface-panel p-4">
            <h3 className="text-sm font-semibold text-text-primary">Max API payload</h3>
            <p className="caption mt-0.5">Maximum token budget sent per request in this workspace.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {CONTEXT_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => void savePatch({ context: { maxContext: preset } })}
                  className={`min-h-11 rounded-control border px-3 text-xs font-semibold tabular-nums ${
                    config.context.maxContext === preset ? 'border-accent bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary'
                  }`}
                >{formatTokens(preset)}</button>
              ))}
            </div>
            <label className="mt-3 block">
              <span className="eyebrow">Custom tokens</span>
              <input
                type="number"
                min={4096}
                max={2000000}
                step={1024}
                defaultValue={config.context.maxContext}
                onBlur={e => {
                  const val = Number(e.target.value);
                  if (Number.isFinite(val) && val >= 4096 && val !== config.context.maxContext) {
                    void savePatch({ context: { maxContext: val } });
                  }
                }}
                className="field-input mt-1 min-h-11 px-3 py-2 text-[16px] tabular-nums"
              />
            </label>
          </div>

          {mode === 'roleplay' && (
            <div className="space-y-3 rounded-card border border-border-subtle bg-surface-panel p-4">
              <h3 className="text-sm font-semibold text-text-primary">Roleplay history in Chat</h3>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-text-secondary">Send roleplay history to Chat</span>
                <ToggleSwitch checked={Boolean(config.context.chatReadsRoleplay)} onChange={val => void savePatch({ context: { chatReadsRoleplay: val } })} label="Send roleplay history to Chat" />
              </div>
              {config.context.chatReadsRoleplay && <>
                <label className="block">
                  <div className="flex justify-between text-xs text-text-muted">
                    <span>Roleplay share</span>
                    <span className="tabular-nums text-text-primary">{config.context.chatRoleplayShare}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={config.context.chatRoleplayShare}
                    onChange={e => setConfig((prev: any) => ({ ...prev, context: { ...prev.context, chatRoleplayShare: Number(e.target.value) } }))}
                    onPointerUp={e => void savePatch({ context: { chatRoleplayShare: Number((e.target as HTMLInputElement).value) } })}
                    className="setting-range mt-2"
                    style={{ '--range-value': `${config.context.chatRoleplayShare}%` } as any}
                  />
                </label>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm text-text-secondary">Include roleplay summaries</span>
                  <ToggleSwitch checked={Boolean(config.context.chatRoleplaySummaries)} onChange={val => void savePatch({ context: { chatRoleplaySummaries: val } })} label="Include roleplay summaries" />
                </div>
              </>}
            </div>
          )}

          <div className="space-y-3 rounded-card border border-border-subtle bg-surface-panel p-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-text-primary">Conversation archive</h3>
              {mode === 'roleplay' && (
                <div className="flex rounded-control border border-border-default bg-surface-input p-0.5 text-xs">
                  {(['chat', 'roleplay'] as const).map(t => (
                    <button key={t} type="button" onClick={() => setArchiveThread(t)} className={`min-h-9 rounded-md px-2.5 font-medium capitalize ${archiveThread === t ? 'bg-accent text-on-accent' : 'text-text-muted'}`}>{t}</button>
                  ))}
                </div>
              )}
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-text-muted">
                <span>{stats?.count || 0} active messages</span>
                <span className="tabular-nums">{(stats?.estimatedTokens || 0).toLocaleString()} / {archiveThreshold.toLocaleString()} tok</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-input">
                <div
                  className={`h-full rounded-full ${archiveRatio >= 95 ? 'bg-status-danger' : archiveRatio >= 75 ? 'bg-status-warning' : 'bg-accent'}`}
                  style={{ width: `${archiveRatio}%` }}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {ARCHIVE_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => void savePatch({ context: { archiveThreshold: preset } })}
                  className={`min-h-11 rounded-control border px-3 text-xs font-semibold tabular-nums ${
                    archiveThreshold === preset ? 'border-accent bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary'
                  }`}
                >{formatTokens(preset)}</button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-sm text-text-secondary">Summarize automatically</span>
              <ToggleSwitch checked={Boolean(config.context.autoSummarize)} onChange={val => void savePatch({ context: { autoSummarize: val } })} label="Summarize automatically" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-text-secondary">Context meter in composer</span>
              <ToggleSwitch checked={Boolean(config.context.showContextBar)} onChange={val => void savePatch({ context: { showContextBar: val } })} label="Context meter in composer" />
            </div>
            {onOpenMemory && (
              <button type="button" onClick={onOpenMemory} className="min-h-11 w-full rounded-control border border-border-default bg-surface-input px-3 text-xs font-semibold text-accent hover:bg-surface-hover">
                Open Memory & Archived Summaries ({(config.context.summaries || []).length})
              </button>
            )}
          </div>
          </div>
        </div>
      </section>
    );
  }

  if (activeSection === 'roleplay') {
    const policy = config.roleplay.autoApplyAll ? 'apply_all' : (config.roleplay.defaultUpdatePolicy || 'review');
    const selectPolicy = (next: string) => {
      if (next === 'apply_all') void savePatch({ roleplay: { defaultUpdatePolicy: 'automatic', autoApplyAll: true } });
      else void savePatch({ roleplay: { defaultUpdatePolicy: next, autoApplyAll: false } });
    };
    const creationPolicy = config.roleplay.entityCreationPolicy || {};
    return wrapSection(
      <section className="flex min-h-0 flex-1 flex-col">
        {renderHeader('Roleplay & Narrative State')}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-3xl space-y-4">
          {error && <div role="alert" className="rounded-control bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}
          <div className="flex flex-wrap gap-2">
            {onOpenScene && (
              <button type="button" onClick={onOpenScene} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-control border border-accent/40 bg-accent/10 px-3 text-xs font-semibold text-accent">
                <Clapperboard size={16} />Open Scene Panel
              </button>
            )}
            {onOpenWorldbuild && (
              <button type="button" onClick={onOpenWorldbuild} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-control border border-border-default bg-surface-panel px-3 text-xs font-semibold text-text-secondary">
                <Sparkles size={16} />Worldbuild ({config.roleplay.rulesSummary?.resources || 0} rules)
              </button>
            )}
          </div>

          <div className="space-y-3 rounded-card border border-border-subtle bg-surface-panel p-4">
            <h3 className="text-sm font-semibold text-text-primary">Opening scenario</h3>
            <label className="block">
              <span className="eyebrow">Scenario name</span>
              <input type="text" value={scenarioName} onChange={e => setScenarioName(e.target.value)} className="field-input mt-1 min-h-11 px-3 py-2 text-[16px]" placeholder="Optional title" />
            </label>
            <label className="block">
              <span className="eyebrow">Summary</span>
              <textarea rows={3} value={scenarioSummary} onChange={e => setScenarioSummary(e.target.value)} className="field-input mt-1 px-3 py-2 text-[16px]" placeholder="Describe how the story begins…" />
            </label>
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePatch({ roleplay: { scenarioName, scenarioSummary } })}
              className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40"
            >Save opening scenario</button>
          </div>

          <div className="space-y-2.5 rounded-card border border-border-subtle bg-surface-panel p-4">
            <h3 className="text-sm font-semibold text-text-primary">Narrative State update policy</h3>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'manual', label: 'Manual', desc: 'Only update when asked' },
                { id: 'review', label: 'Review', desc: 'Queue updates for approval' },
                { id: 'automatic', label: 'Automatic', desc: 'Apply safe updates live' },
                { id: 'apply_all', label: 'Apply everything', desc: 'Auto-apply all changes' },
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={policy === opt.id}
                  onClick={() => selectPolicy(opt.id)}
                  className={`min-h-14 rounded-control border p-2.5 text-left ${
                    policy === opt.id ? 'border-accent bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary'
                  }`}
                >
                  <span className="block text-xs font-semibold">{opt.label}</span>
                  <span className="mt-0.5 block text-[0.6875rem] opacity-75">{opt.desc}</span>
                </button>
              ))}
            </div>
            <button type="button" onClick={() => setCreationOpen(true)} className="mt-2 flex min-h-11 w-full items-center justify-between rounded-control border border-border-default bg-surface-input px-3 text-xs font-semibold text-text-primary">
              <span>What Narrative State may create</span>
              <ChevronRight size={16} className="text-text-muted" />
            </button>
          </div>

          <div className="space-y-2 rounded-card border border-border-subtle bg-surface-panel p-4">
            <h3 className="text-sm font-semibold text-text-primary">Waiting for approval ({pendingApprovals.length})</h3>
            {!pendingApprovals.length && <p className="caption">No pending roleplay changes right now.</p>}
            {pendingApprovals.map((item: any) => (
              <div key={item.id} className="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface-input p-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold capitalize text-text-primary">{item.kind}</p>
                  <p className="truncate text-xs text-text-muted">{item.summary}</p>
                </div>
                <button type="button" aria-label={`Reject ${item.kind}`} disabled={saving} onClick={() => void resolveApproval(item.id, item.kind, 'reject')} className="grid size-11 place-items-center rounded-control border border-border-default text-text-muted">
                  <X size={16} />
                </button>
                <button type="button" aria-label={`Approve ${item.kind}`} disabled={saving} onClick={() => void resolveApproval(item.id, item.kind, 'approve')} className="grid size-11 place-items-center rounded-control bg-accent text-on-accent">
                  <Check size={16} />
                </button>
              </div>
            ))}
          </div>
          </div>
        </div>

        {creationOpen && (
          <Dialog label="Entity creation policy" onClose={() => setCreationOpen(false)} className="surface-rail max-h-[80dvh] border border-border-default p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold">What it may create</h3>
              <button type="button" aria-label="Close" onClick={() => setCreationOpen(false)} className="grid size-11 place-items-center"><X size={20} /></button>
            </div>
            <div className="space-y-4 overflow-y-auto pr-1">
              {CREATION_GROUPS.map(group => (
                <div key={group.label}>
                  <h4 className="eyebrow mb-2">{group.label}</h4>
                  <div className="space-y-2">
                    {group.keys.map(entry => {
                      const val = creationPolicy[entry.key] || 'review';
                      return (
                        <div key={entry.key} className="flex items-center justify-between gap-2 rounded-control border border-border-subtle bg-surface-panel px-3 py-2">
                          <span className="text-xs font-medium text-text-primary">{entry.label}</span>
                          <div className="flex rounded-control border border-border-default bg-surface-input p-0.5 text-[0.6875rem]">
                            {(['off', 'review', 'automatic'] as const).map(opt => (
                              <button
                                key={opt}
                                type="button"
                                onClick={() => void savePatch({ roleplay: { entityCreationPolicy: { ...creationPolicy, [entry.key]: opt } } })}
                                className={`min-h-8 rounded px-2 font-semibold capitalize ${val === opt ? 'bg-accent text-on-accent' : 'text-text-muted'}`}
                              >{opt === 'automatic' ? 'Auto' : opt}</button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </Dialog>
        )}
      </section>
    );
  }

  if (activeSection === 'writing') {
    const wd = config.writingDesk;
    const sources: Array<{ id: string; label: string }> = [
      { id: 'none', label: 'None' },
      { id: 'chat', label: 'Chat' },
      ...(mode === 'roleplay' || wd.wdHistorySource === 'roleplay' || wd.wdHistorySource === 'both'
        ? [{ id: 'roleplay', label: 'Roleplay' }, { id: 'both', label: 'Both' }]
        : []),
    ];
    return wrapSection(
      <section className="flex min-h-0 flex-1 flex-col">
        {renderHeader('Writing Desk')}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-3xl space-y-4">
          {error && <div role="alert" className="rounded-control bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}
          <div className="rounded-card border border-border-subtle bg-surface-panel p-4">
            <h3 className="text-sm font-semibold text-text-primary">Reading size</h3>
            <p className="caption mt-0.5">Context budget used when invoking AI on a chapter.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              {WD_PRESETS.map(preset => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => void savePatch({ writingDesk: { wdContextWindow: preset } })}
                  className={`min-h-11 rounded-control border px-3 text-xs font-semibold tabular-nums ${
                    wd.wdContextWindow === preset ? 'border-accent bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary'
                  }`}
                >{formatTokens(preset)}</button>
              ))}
            </div>
          </div>

          <div className="space-y-3 rounded-card border border-border-subtle bg-surface-panel p-4">
            <h3 className="text-sm font-semibold text-text-primary">Conversation history source</h3>
            <div className="grid grid-cols-2 gap-2">
              {sources.map(src => (
                <button
                  key={src.id}
                  type="button"
                  aria-pressed={wd.wdHistorySource === src.id}
                  onClick={() => void savePatch({ writingDesk: { wdHistorySource: src.id } })}
                  className={`min-h-11 rounded-control border px-3 text-xs font-semibold ${
                    wd.wdHistorySource === src.id ? 'border-accent bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary'
                  }`}
                >{src.label}</button>
              ))}
            </div>
            {wd.wdHistorySource !== 'none' && <>
              <label className="block pt-1">
                <div className="flex justify-between text-xs text-text-muted">
                  <span>Share of reading size</span>
                  <span className="tabular-nums text-text-primary">{wd.wdHistoryShare}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={wd.wdHistoryShare}
                  onChange={e => setConfig((prev: any) => ({ ...prev, writingDesk: { ...prev.writingDesk, wdHistoryShare: Number(e.target.value) } }))}
                  onPointerUp={e => void savePatch({ writingDesk: { wdHistoryShare: Number((e.target as HTMLInputElement).value) } })}
                  className="setting-range mt-2"
                  style={{ '--range-value': `${wd.wdHistoryShare}%` } as any}
                />
              </label>
              {wd.wdHistorySource === 'both' && (
                <label className="block">
                  <div className="flex justify-between text-xs text-text-muted">
                    <span>Roleplay / Chat split</span>
                    <span className="tabular-nums text-text-primary">{wd.wdHistorySplit}% / {100 - wd.wdHistorySplit}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={wd.wdHistorySplit}
                    onChange={e => setConfig((prev: any) => ({ ...prev, writingDesk: { ...prev.writingDesk, wdHistorySplit: Number(e.target.value) } }))}
                    onPointerUp={e => void savePatch({ writingDesk: { wdHistorySplit: Number((e.target as HTMLInputElement).value) } })}
                    className="setting-range mt-2"
                    style={{ '--range-value': `${wd.wdHistorySplit}%` } as any}
                  />
                </label>
              )}
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-text-secondary">Include summaries</span>
                <ToggleSwitch checked={Boolean(wd.wdHistorySummaries)} onChange={val => void savePatch({ writingDesk: { wdHistorySummaries: val } })} label="Include summaries" />
              </div>
            </>}
          </div>
          </div>
        </div>
      </section>
    );
  }

  if (activeSection === 'appearance') {
    const app = config.appearance;
    return wrapSection(
      <section className="flex min-h-0 flex-1 flex-col">
        {renderHeader('Workspace Appearance')}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto w-full max-w-3xl space-y-4">
          {error && <div role="alert" className="rounded-control bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}
          <div className="relative overflow-hidden rounded-card border border-border-default bg-surface-editor p-4">
            <div className="space-y-2.5">
              <div className="ml-auto max-w-[80%] rounded-card px-3 py-2 text-xs text-text-primary" style={{ backgroundColor: `color-mix(in srgb, var(--theme-bubble-user) ${app.userBubbleOpacity}%, transparent)` }}>
                We should cross before dusk.
              </div>
              <div className="max-w-[85%] rounded-card px-3 py-2 text-xs text-text-secondary" style={{ backgroundColor: `color-mix(in srgb, var(--theme-surface-panel) ${app.aiBubbleOpacity}%, transparent)` }}>
                The ridge path holds until nightfall, if the mist stays low.
              </div>
            </div>
          </div>

          <div className="space-y-4 rounded-card border border-border-subtle bg-surface-panel p-4">
            {[
              { key: 'backdropOpacity', label: 'Background dimming', value: app.backdropOpacity },
              { key: 'userBubbleOpacity', label: 'Your message bubble opacity', value: app.userBubbleOpacity },
              { key: 'aiBubbleOpacity', label: 'AI message bubble opacity', value: app.aiBubbleOpacity },
            ].map(slider => (
              <label key={slider.key} className="block">
                <div className="flex justify-between text-xs text-text-muted">
                  <span>{slider.label}</span>
                  <span className="tabular-nums text-text-primary">{slider.value}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={slider.value}
                  onChange={e => scheduleAppearanceSave({ [slider.key]: Number(e.target.value) })}
                  className="setting-range mt-2"
                  style={{ '--range-value': `${slider.value}%` } as any}
                />
              </label>
            ))}
            {app.hasBackgroundImage && (
              <button type="button" onClick={() => void savePatch({ appearance: { removeBackgroundImage: true } })} className="min-h-11 w-full rounded-control border border-status-danger/40 text-xs font-semibold text-status-danger">
                Remove workspace background image
              </button>
            )}
          </div>
          {onOpenAppearance && (
            <button type="button" onClick={onOpenAppearance} className="min-h-11 w-full rounded-control border border-border-default bg-surface-panel px-3 text-xs font-semibold text-accent hover:bg-surface-hover">
              Adjust reading typography for this browser
            </button>
          )}
          </div>
        </div>
      </section>
    );
  }

  // Mobile Hub view
  return (
    <section aria-label="Workspace configuration" className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-3xl space-y-4">
        {error && (
          <div role="alert" className="flex items-center justify-between gap-2 rounded-control border border-status-warning/40 bg-status-warning/10 p-3 text-xs text-text-secondary">
            <span>{error}</span>
            <button type="button" onClick={() => void load()} className="min-h-10 font-semibold text-accent"><RefreshCw size={15} /></button>
          </div>
        )}

        <div className="rounded-card border border-border-subtle bg-surface-panel p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-text-primary">Experience mode</h2>
              <p className="caption mt-0.5">Roleplay adds scene state, turn tracking, and world rules.</p>
            </div>
            <Sliders size={18} className="shrink-0 text-text-muted" aria-hidden="true" />
          </div>
          {onExperienceModeChange && (
            <div role="group" aria-label="Experience mode" className="mt-3 flex gap-2">
              {(['standard', 'roleplay'] as const).map(opt => (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={mode === opt}
                  onClick={() => onExperienceModeChange(opt)}
                  className={`min-h-11 flex-1 rounded-control border px-3 text-xs font-semibold capitalize ${
                    mode === opt ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-muted'
                  }`}
                >{opt}</button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          {cards.map(card => {
            const Icon = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setSection(card.id)}
                className="flex min-h-16 w-full items-center gap-3 rounded-card border border-border-subtle bg-surface-panel px-4 py-3 text-left transition-colors hover:bg-surface-hover"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-control border border-border-default bg-surface-input text-accent">
                  <Icon size={18} aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-text-primary">{card.title}</span>
                  <span className="mt-0.5 block truncate text-xs text-text-muted">{card.subtitle}</span>
                </span>
                {card.badge && <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-accent">{card.badge}</span>}
                <ChevronRight size={18} className="shrink-0 text-text-subtle" aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <div className="flex items-start gap-2.5 rounded-card border border-border-subtle bg-surface-inset p-3.5 text-xs text-text-muted">
          <AlertTriangle size={16} className="mt-0.5 shrink-0 text-text-subtle" aria-hidden="true" />
          <p>Global API connections, AI profile prompts, workflow steps, variables, and database backups stay in desktop Kallamo.</p>
        </div>
      </div>
    </section>
  );
}
