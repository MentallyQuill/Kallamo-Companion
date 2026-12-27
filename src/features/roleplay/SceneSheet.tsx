import { useState } from 'react';
import { Check, CheckCircle2, ChevronDown, CircleAlert, Clapperboard, DoorOpen, LandPlot, LoaderCircle, Map as MapIcon, MapPin, RefreshCw, Search, Store, X } from 'lucide-react';
import { CastEditor } from './CastEditor';
import { TurnTimeline, type TimelinePaging } from './TurnTimeline';
import { MediaImage } from '../../components/MediaImage';

const LOCATION_SIZE_ORDER: Record<string, number> = { spot: 0, place: 1, area: 2, region: 3 };
const LOCATION_SIZE_LABEL: Record<string, string> = { spot: 'Spot', place: 'Place', area: 'Area', region: 'Region' };
const LOCATION_SIZE_ICON: Record<string, typeof MapPin> = { spot: DoorOpen, place: Store, area: LandPlot, region: MapIcon };

export function filterAndSortLocations(locations: any[], query: string, currentLocationId?: string | null) {
  const needle = query.trim().toLowerCase();
  return [...locations]
    .filter(item => {
      if (!needle) return true;
      const sizeLabel = LOCATION_SIZE_LABEL[String(item.size || '').toLowerCase()] || '';
      return [item.canonicalName, ...(item.aliases || []), sizeLabel]
        .some(value => String(value || '').toLowerCase().includes(needle));
    })
    .sort((a, b) => {
      const aCurrent = a.id === currentLocationId ? 0 : 1;
      const bCurrent = b.id === currentLocationId ? 0 : 1;
      if (aCurrent !== bCurrent) return aCurrent - bCurrent;
      const aOrder = LOCATION_SIZE_ORDER[String(a.size || '').toLowerCase()] ?? 4;
      const bOrder = LOCATION_SIZE_ORDER[String(b.size || '').toLowerCase()] ?? 4;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return String(a.canonicalName || '').localeCompare(String(b.canonicalName || ''));
    });
}

type NarrativeCallSummary = {
  stage: string;
  mode?: string | null;
  elapsedMs?: number | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  error?: string | null;
  retried?: boolean;
  reasoningRetried?: boolean;
  fallbackReason?: string | null;
  emptyAfterReasoning?: boolean;
  responsePreview?: string | null;
};

type NarrativeDiagnostics = {
  debugEnabled?: boolean;
  sceneModel?: string | null;
  storyModel?: string | null;
  stage?: string | null;
  elapsedMs?: number | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  structuredOutputMode?: string | null;
  hint?: string | null;
  calls?: NarrativeCallSummary[];
};

function formatDuration(ms?: number | null) {
  if (!Number.isFinite(Number(ms)) || Number(ms) <= 0) return null;
  const value = Number(ms);
  return value >= 1000 ? `${(value / 1000).toFixed(1)}s` : `${Math.round(value)}ms`;
}

function formatTokens(input?: number | null, output?: number | null) {
  const parts: string[] = [];
  if (Number.isFinite(Number(input)) && Number(input) > 0) parts.push(`${Number(input).toLocaleString()} in`);
  if (Number.isFinite(Number(output)) && Number(output) > 0) parts.push(`${Number(output).toLocaleString()} out`);
  return parts.length ? parts.join(' / ') : null;
}

export function SceneSheet({ busy, reprocessing = false, scene, characters, locations = [], timeline, turns, status, error, onRefresh, onReprocess, onOpenSettings, onAdd, onRemove, onPresence, onPatch, onClose, onOpenReview, client, workspaceId }: {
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
  const [statusOpen, setStatusOpen] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState('');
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
  const workingPass = passes.find(([, value]) => ['queued', 'processing', 'running'].includes(value));
  const passFailed = !reprocessing && (['failed', 'stalled'].includes(status?.scenePass) || ['failed', 'stalled'].includes(status?.storyPass));
  const passPending = !passFailed && !working && (status?.scenePass === 'pending' || status?.storyPass === 'pending');
  const attention = !reprocessing && (status?.attentionRequired || status?.generation === 'failed');
  const targetOriginId = status?.originId || turns.find(turn => turn.originId)?.originId || null;
  const canReprocess = Boolean(onReprocess && targetOriginId && !working && status?.generation !== 'generating');
  const statusLabel = reprocessing ? 'Updating Narrative State…'
    : attention ? 'Narrative State needs attention'
    : status?.generation === 'generating' ? 'Generating reply'
    : status?.generation === 'cancelled' ? 'Generation cancelled'
    : workingPass ? `${workingPass[0]} pass ${workingPass[1]}`
    : passPending && targetOriginId ? 'Turn hasn’t been read yet'
    : complete ? 'All model calls complete' : 'Updating Narrative State…';
  const StatusIcon = attention ? CircleAlert : complete ? CheckCircle2 : LoaderCircle;
  const names = new Map([...characters, ...locations].map(entity => [entity.id, entity.canonicalName]));
  const passErrors = reprocessing ? [] : [
    status?.sceneError ? `Scene: ${status.sceneError}` : '',
    status?.storyError ? `Story: ${status.storyError}` : '',
  ].filter(Boolean);
  const diagnostics: NarrativeDiagnostics | null = status?.narrativeDiagnostics || null;
  const calls = Array.isArray(diagnostics?.calls) ? diagnostics.calls : [];
  const tokenSummary = formatTokens(diagnostics?.inputTokens, diagnostics?.outputTokens);
  const durationSummary = formatDuration(diagnostics?.elapsedMs);
  const showDiagnostics = !reprocessing && Boolean(
    diagnostics && (passFailed || attention || calls.length > 0 || diagnostics.hint),
  );
  return <section aria-label="Scene and changes content" className="scene-panel flex h-full min-w-0 flex-col pt-[env(safe-area-inset-top)]">
    <header className="ws-head flex min-h-12 shrink-0 items-center gap-2.5 border-b pl-4 pr-1.5">
      <Clapperboard size={18} className="shrink-0 text-accent" />
      <h2 className="text-xs font-bold tracking-[0.16em] text-accent uppercase">Roleplay</h2>
      {currentTurn && <span className="min-w-0 border-l border-border-default pl-2.5 text-xs font-medium text-text-muted tabular-nums">Turn {currentTurn}</span>}
      {onClose && <button type="button" aria-label="Close scene" onClick={onClose} className="ml-auto grid min-h-11 min-w-11 shrink-0 place-items-center rounded-control text-text-secondary hover:bg-tint/5"><X size={20} /></button>}
    </header>
    <div data-scene-scroll className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className={`border-b text-xs ${attention || pending || (passPending && targetOriginId) ? 'border-accent/15 bg-accent/[0.06] text-accent' : 'border-border-subtle text-text-secondary'}`}>
        <div className="flex min-h-10 items-center gap-1 pr-2">
          <button type="button" aria-expanded={statusOpen} onClick={() => setStatusOpen(!statusOpen)} className="flex min-h-10 min-w-0 flex-1 items-center gap-2 py-1.5 pl-4 pr-2 text-left">
            <StatusIcon aria-hidden="true" size={15} className={`shrink-0 ${!attention && !complete ? 'motion-safe:animate-spin text-accent' : complete && !attention ? 'text-status-success' : ''}`} />
            <span className="min-w-0 flex-1" aria-live="polite">{statusLabel}</span>
            {pending > 0 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">
              <span aria-hidden="true">{pending}<span className="waiting-label"> waiting</span></span><span className="sr-only">{pending} {pending === 1 ? 'change needs' : 'changes need'} review</span>
            </span>}
            <ChevronDown size={15} className={`shrink-0 ${statusOpen ? 'rotate-180' : ''}`} />
          </button>
          {canReprocess && (passFailed || passPending || attention) && (
            <button type="button" onClick={() => void onReprocess?.(targetOriginId)} className="inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-control bg-accent/90 px-2.5 py-1 text-xs font-semibold text-on-accent hover:bg-accent">
              <RefreshCw size={13} aria-hidden="true" />
              {passFailed || attention ? 'Retry' : 'Update'}
            </button>
          )}
        </div>
        {statusOpen && <div className="px-4 pb-3 text-text-secondary">
          {passes.map(([label, value]) => <div key={label} className="flex justify-between gap-2 py-0.5"><span>{label}</span>
            <span className={`capitalize ${['failed', 'stalled'].includes(value) ? 'text-status-warning' : ''}`}>{String(value).replaceAll('_', ' ')}</span></div>)}
          {passErrors.map((detail, index) => <p key={index} role="alert" className="mt-1.5 rounded-control bg-status-danger/10 px-2.5 py-1.5 text-status-danger">{detail}</p>)}
          {showDiagnostics && diagnostics && <div className="mt-2 space-y-2 rounded-control border border-border-subtle bg-surface-panel/70 p-2.5 text-[0.75rem]">
            {diagnostics.hint && <p className="leading-relaxed text-text-primary">{diagnostics.hint}</p>}
            <dl className="space-y-1 text-[0.6875rem]">
              {diagnostics.sceneModel && <div className="flex justify-between gap-2"><dt className="text-text-muted">Model</dt><dd className="min-w-0 text-right font-medium text-text-primary wrap-anywhere">{diagnostics.sceneModel}</dd></div>}
              {diagnostics.storyModel && <div className="flex justify-between gap-2"><dt className="text-text-muted">Story model</dt><dd className="min-w-0 text-right font-medium text-text-primary wrap-anywhere">{diagnostics.storyModel}</dd></div>}
              {diagnostics.stage && <div className="flex justify-between gap-2"><dt className="text-text-muted">Last stage</dt><dd className="text-right font-medium text-text-primary">{diagnostics.stage}</dd></div>}
              {(tokenSummary || durationSummary) && <div className="flex justify-between gap-2"><dt className="text-text-muted">Usage</dt><dd className="text-right font-medium text-text-primary tabular-nums">{[tokenSummary, durationSummary].filter(Boolean).join(' · ')}</dd></div>}
              {diagnostics.structuredOutputMode && diagnostics.structuredOutputMode !== 'schema' && <div className="flex justify-between gap-2"><dt className="text-text-muted">JSON mode</dt><dd className="text-right font-medium text-text-primary">{diagnostics.structuredOutputMode}</dd></div>}
            </dl>
            {calls.length > 0 && <div className="space-y-1.5 border-t border-border-subtle pt-2">
              <div className="text-[0.625rem] font-semibold tracking-wider text-text-muted uppercase">Model calls</div>
              {calls.map((call, index) => {
                const callMeta = [formatTokens(call.inputTokens, call.outputTokens), formatDuration(call.elapsedMs)].filter(Boolean).join(' · ');
                const callBadge = call.error ? 'Error'
                  : call.emptyAfterReasoning ? 'Reasoning only'
                  : call.reasoningRetried ? 'Reasoning retry'
                  : call.retried ? 'Retried' : 'OK';
                const badgeTone = call.error || call.emptyAfterReasoning ? 'text-status-danger' : call.reasoningRetried || call.retried ? 'text-status-warning' : 'text-status-success';
                return <div key={`${call.stage}-${index}`} className="rounded bg-surface-base/70 px-2 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-text-primary">{call.stage}</span>
                    <span className={`shrink-0 text-[0.6875rem] font-semibold ${badgeTone}`}>{callBadge}</span>
                  </div>
                  {callMeta && <div className="mt-0.5 text-[0.6875rem] text-text-muted tabular-nums">{callMeta}</div>}
                  {call.error && <p className="mt-1 text-[0.6875rem] text-status-danger wrap-anywhere">{call.error}</p>}
                  {call.fallbackReason && <p className="mt-1 text-[0.6875rem] text-status-warning wrap-anywhere">Fallback: {call.fallbackReason}</p>}
                  {call.responsePreview && <pre className="mt-1 max-h-24 overflow-auto whitespace-pre-wrap rounded bg-surface-panel px-1.5 py-1 font-mono text-[0.625rem] text-text-secondary wrap-anywhere">{call.responsePreview}</pre>}
                </div>;
              })}
            </div>}
            {(passFailed || attention) && !diagnostics.debugEnabled && <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2 text-[0.6875rem] text-text-muted">
              <span>Turn on Narrative State diagnostics to capture prompts and raw model replies on retry.</span>
              {onOpenSettings && <button type="button" onClick={onOpenSettings} className="font-semibold text-accent">Open Settings</button>}
            </div>}
          </div>}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
            {canReprocess && <button type="button" onClick={() => void onReprocess?.(targetOriginId)} className="inline-flex min-h-10 items-center gap-1.5 font-semibold text-accent">
              <RefreshCw size={13} aria-hidden="true" />
              {passFailed || attention ? 'Retry Narrative State' : 'Update scene from latest turn'}
            </button>}
            {(attention || pending > 0) && (onOpenReview
              ? <button type="button" onClick={onOpenReview} className="min-h-10 font-semibold text-accent">Open Worldbuild review</button>
              : <p className="text-text-muted">Review in desktop Kallamo.</p>)}
            {onRefresh && <button type="button" className="min-h-10 font-semibold text-accent" onClick={onRefresh}>Refresh status</button>}
          </div>
        </div>}
      </div>
      <div className="space-y-2.5 px-3 pt-3">
        {error && <div role="alert" className="rounded-control bg-status-warning/10 px-3 py-2 text-xs text-text-secondary">
          <p>{error.code === 'scene_conflict' ? 'The scene changed on desktop. Reload it before editing again.' : error.message || 'The scene edit could not be saved.'}</p>
          {onRefresh && <button type="button" onClick={onRefresh} className="min-h-10 text-accent">Reload scene</button>}
        </div>}
        <div className="space-y-1.5">
          <button type="button" disabled={busy} aria-label="Current location" aria-expanded={locationPickerOpen}
            onClick={() => { setLocationPickerOpen(open => !open); setLocationQuery(''); }}
            className="relative flex min-h-16 w-full items-end overflow-hidden rounded-card border border-entity-location/25 bg-linear-to-br from-entity-location/12 to-transparent p-2.5 text-left focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-60">
            {client && scene.backgroundMediaId && <MediaImage mediaId={scene.backgroundMediaId} client={client} alt="" fallback={null} className="absolute inset-0 h-full w-full opacity-35" />}
            <span className="relative flex min-w-0 flex-1 items-center gap-2.5">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-entity-location/30 bg-entity-location/15 text-entity-location"><MapPin size={17} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.6875rem] font-medium text-entity-location">Current location</span>
                <span className="mt-0.5 block text-sm font-semibold leading-snug wrap-anywhere">{location?.canonicalName || (scene.locationId ? 'Unknown location' : 'Choose a location')}</span>
              </span>
              <ChevronDown size={16} className={`shrink-0 text-text-secondary transition-transform ${locationPickerOpen ? 'rotate-180' : ''}`} />
            </span>
          </button>
          {locationPickerOpen && <div className="ws-well rounded-card border p-1.5">
            <div className="flex items-center gap-2 border-b border-border-subtle px-2 text-text-muted">
              <Search aria-hidden="true" size={15} />
              <input autoFocus aria-label="Search locations" placeholder="Search locations" value={locationQuery}
                onChange={event => setLocationQuery(event.target.value)}
                className="min-h-11 min-w-0 flex-1 bg-transparent text-[16px] text-text-primary focus:outline-none" />
              <button type="button" aria-label="Close location picker"
                onClick={() => { setLocationPickerOpen(false); setLocationQuery(''); }}
                className="grid size-11 shrink-0 place-items-center text-text-muted hover:text-text-primary"><X size={16} /></button>
            </div>
            <div className="max-h-56 overflow-y-auto overscroll-contain">
              {matchingLocations.map(item => {
                const isCurrent = item.id === scene.locationId;
                const sizeKey = String(item.size || '').toLowerCase();
                const SizeIcon = LOCATION_SIZE_ICON[sizeKey] || MapPin;
                const sizeLabel = LOCATION_SIZE_LABEL[sizeKey];
                return <button key={item.id} type="button" disabled={busy || isCurrent}
                  aria-label={`Set location to ${item.canonicalName}`}
                  onClick={() => { setLocationPickerOpen(false); setLocationQuery(''); onPatch({ locationId: item.id }); }}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1 text-left text-xs font-medium wrap-anywhere hover:bg-tint/5 disabled:opacity-75">
                  <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-lg border ${isCurrent ? 'border-accent/40 bg-accent/10 text-accent' : 'border-entity-location/25 bg-entity-location/10 text-entity-location'}`}>
                    <SizeIcon size={15} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block leading-snug text-text-primary">{item.canonicalName}</span>
                    {sizeLabel && <span className="block text-[0.6875rem] font-normal text-text-muted">{sizeLabel}</span>}
                  </span>
                  {isCurrent && <span className="inline-flex shrink-0 items-center gap-1 text-[0.6875rem] font-semibold text-accent"><Check size={14} aria-hidden="true" />Current</span>}
                </button>;
              })}
              {!matchingLocations.length && <p className="p-2 text-xs text-text-muted">{locations.length ? 'No matching locations.' : 'No locations in this workspace.'}</p>}
              {scene.locationId && !locationQuery.trim() && <button type="button" disabled={busy}
                onClick={() => { setLocationPickerOpen(false); setLocationQuery(''); onPatch({ locationId: null }); }}
                className="mt-1 flex min-h-11 w-full items-center gap-2 border-t border-border-subtle px-2 text-left text-xs font-medium text-text-muted hover:bg-tint/5 hover:text-text-primary">
                <X size={14} aria-hidden="true" />Clear current location
              </button>}
            </div>
          </div>}
        </div>
        <fieldset disabled={busy} aria-busy={busy} className="min-w-0">
          <CastEditor onPlayer={playerEntityId => onPatch({ playerEntityId })} characters={characters} scene={scene} onAdd={onAdd} onRemove={onRemove} onPresence={onPresence} client={client} workspaceId={workspaceId} />
        </fieldset>
        <TurnTimeline {...timeline} turns={turns} names={names} />
      </div>
    </div>
  </section>;
}
