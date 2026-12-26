import { useEffect, useState } from 'react';
import { Activity, X } from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import { parseDebugNotice } from './message-content';
import { useDiagnosticsPreference } from '../../lib/diagnostics-preference';
import { useOverlayBack } from '../../lib/use-overlay-back';

type Row = [string, string];

function formatNumber(value: unknown) {
  const num = Number(value);
  return Number.isFinite(num) ? num.toLocaleString() : null;
}

function compactTokens(value: unknown) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return '';
  return num >= 1000 ? `${(num / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(num);
}

function tokenRows(debug: any): Row[] {
  const rows: Row[] = [];
  const usage = debug?.usage;
  const tokens = debug?.tokens;
  if (typeof tokens === 'number' || typeof tokens === 'string') {
    rows.push(['Total', formatNumber(tokens) || String(tokens)]);
    return rows;
  }
  const total = usage?.total;
  if (total && typeof total === 'object') {
    const t = formatNumber(total.total);
    const i = formatNumber(total.input);
    const o = formatNumber(total.output);
    if (t) rows.push(['Total', t]);
    if (i || o) rows.push(['Input / Output', `${i || '0'} / ${o || '0'}`]);
  }
  const main = usage?.main;
  if (main && typeof main === 'object') {
    const parts = [
      main.systemInstructions ? `System ${formatNumber(main.systemInstructions)}` : null,
      main.narrativeContext ? `Narrative ${formatNumber(main.narrativeContext)}` : null,
      main.chatHistory ? `History ${formatNumber(main.chatHistory)}` : null,
      main.output ? `Output ${formatNumber(main.output)}` : null,
    ].filter(Boolean);
    if (parts.length) rows.push(['Main reply', parts.join(' · ')]);
  } else if (tokens && typeof tokens === 'object') {
    const inp = formatNumber(tokens.totalInput);
    const out = formatNumber(tokens.output);
    if (inp || out) rows.push(['Input / Output', `${inp || '0'} / ${out || '0'}`]);
    if (tokens.chatHistory) rows.push(['Chat history', formatNumber(tokens.chatHistory)!]);
    if (tokens.knowledgeBase) rows.push(['Knowledge base', formatNumber(tokens.knowledgeBase)!]);
  }
  if (usage?.narrativeState?.total) {
    rows.push(['Narrative state', `${formatNumber(usage.narrativeState.total)} (${formatNumber(usage.narrativeState.input) || '0'} in / ${formatNumber(usage.narrativeState.output) || '0'} out)`]);
  }
  if (usage?.agentic?.total) {
    rows.push(['Agentic search', `${formatNumber(usage.agentic.total)} (${formatNumber(usage.agentic.input) || '0'} in / ${formatNumber(usage.agentic.output) || '0'} out)`]);
  }
  if (usage?.cache?.active && usage.cache.savedTokens) {
    rows.push(['Cache saved', formatNumber(usage.cache.savedTokens)!]);
  }
  if (usage?.tokenizer) {
    rows.push(['Tokenizer', usage.accuracy ? `${usage.tokenizer} (${usage.accuracy})` : String(usage.tokenizer)]);
  }
  return rows;
}

function contextRows(debug: any): Row[] {
  const rows: Row[] = [];
  const ctx = debug?.context;
  if (ctx && typeof ctx === 'object') {
    if (ctx.historySent != null) {
      rows.push(['History messages', `${formatNumber(ctx.historySent) || ctx.historySent}${ctx.historyDropped ? ` (${formatNumber(ctx.historyDropped)} dropped)` : ''}`]);
    }
    if (ctx.payloadLimit?.limit) {
      rows.push(['Context budget', formatNumber(ctx.payloadLimit.limit)!]);
    }
    if (ctx.retrievalPath) rows.push(['Retrieval path', String(ctx.retrievalPath)]);
    if (ctx.retrievalGateReason) rows.push(['Retrieval note', String(ctx.retrievalGateReason)]);
    if (ctx.retrievalOmitted) rows.push(['Omitted passages', formatNumber(ctx.retrievalOmitted)!]);
    if (ctx.indexStale) rows.push(['Index', 'Stale']);
    if (ctx.searchFailure) rows.push(['Search error', String(ctx.searchFailure)]);
  }
  if (debug?.generation?.profileName) rows.push(['Profile', String(debug.generation.profileName)]);
  if (debug?.workflowStatus) rows.push(['Workflow', String(debug.workflowStatus)]);
  if (debug?.narrativeState?.status) {
    const ms = debug.narrativeState.elapsedMs ? ` (${(Number(debug.narrativeState.elapsedMs) / 1000).toFixed(1)}s)` : '';
    rows.push(['Narrative state', `${debug.narrativeState.status}${ms}`]);
  }
  return rows;
}

function rawSections(debug: any) {
  if (!debug) return [];
  return [
    ['Usage details', debug.usage || debug.tokens],
    ['Context', debug.context],
    ['Retrieval', debug.retrieval || debug.standardRagContextGathered],
    ['Agentic trace', debug.agentic || debug.agenticRagResponse || debug.agenticTrajectory],
    ['Request', debug.generation?.requests],
    ['Scene plan', debug.generation?.scenePlan],
    ['Narrative state', debug.narrativeState],
    ['Model calls', debug.narrativeCalls],
    ['Workflow', debug.legacyText || debug.workflowStatus],
  ].filter(([, value]) => value !== undefined && value !== null && value !== '');
}

function MetricCard({ title, rows }: { title: string; rows: Row[] }) {
  if (!rows.length) return null;
  return <section>
    <h3 className="eyebrow mb-2">{title}</h3>
    <dl className="card-surface divide-y divide-border-subtle px-3 text-xs">
      {rows.map(([label, value]) => <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 py-2">
        <dt className="shrink-0 text-text-muted">{label}</dt>
        <dd className="min-w-0 text-right font-medium text-text-primary wrap-anywhere tabular-nums">{value}</dd>
      </div>)}
    </dl>
  </section>;
}

export function MessageDiagnostics({ message, workspaceId, client }: { message: any; workspaceId: string; client: any }) {
  const diagnosticsEnabled = useDiagnosticsPreference();
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const shown = parseDebugNotice(message.debugNotice);
  useOverlayBack(open, () => setOpen(false));

  useEffect(() => {
    if (!diagnosticsEnabled || !open || !shown?.omitted || full || !client?.getMessageDiagnostics) return;
    let active = true;
    setFailed(false);
    client.getMessageDiagnostics(workspaceId, message.id).then((result: any) => {
      const detail = parseDebugNotice(result?.debugNotice);
      if (!detail) throw new Error('Missing diagnostics');
      if (active) setFull(detail);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [diagnosticsEnabled, open, attempt, shown?.omitted, full, client, workspaceId, message.id]);

  useEffect(() => { if (!diagnosticsEnabled) setOpen(false); }, [diagnosticsEnabled]);

  const debug = full || shown;
  const tokens = tokenRows(debug);
  const context = contextRows(debug);
  const raw = rawSections(debug);
  if (!diagnosticsEnabled || !debug || (!tokens.length && !context.length && !raw.length && !debug.omitted)) return null;

  const badge = compactTokens(debug.usage?.total?.total ?? debug.tokens?.totalInput ?? (typeof debug.tokens === 'number' ? debug.tokens : 0));

  return <div className="shrink-0 text-left">
    <button type="button" aria-label="Diagnostics" aria-expanded={open} onClick={() => setOpen(true)}
      className="inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-border-subtle bg-surface-panel px-2.5 py-0.5 text-xs font-medium text-text-secondary hover:border-accent/40 hover:text-text-primary">
      <Activity size={13} aria-hidden="true" className="text-accent" />
      <span>Diagnostics</span>
      {badge && <span className="text-text-muted tabular-nums">· {badge}</span>}
    </button>
    {open && <Dialog label="Reply diagnostics" onClose={() => setOpen(false)} className="surface-rail max-h-[85dvh] max-w-lg">
      <header className="ws-head sticky top-0 z-10 flex min-h-12 items-center gap-2 border-b pl-4 pr-1.5">
        <Activity size={18} aria-hidden="true" className="shrink-0 text-accent" />
        <h2 className="text-xs font-bold tracking-[0.16em] text-accent uppercase">Reply diagnostics</h2>
        <button type="button" aria-label="Close reply diagnostics" onClick={() => setOpen(false)}
          className="ml-auto grid size-11 place-items-center rounded-control text-text-secondary hover:bg-tint/5"><X size={20} /></button>
      </header>
      <div className="space-y-4 px-4 pt-4">
        {failed && <div role="alert" className="card-surface flex items-center justify-between gap-3 px-3 py-2.5 text-xs text-status-danger">
          <span>Couldn’t load full diagnostics.</span>
          <button type="button" className="min-h-10 shrink-0 font-semibold text-accent" onClick={() => retry(n => n + 1)}>Retry diagnostics</button>
        </div>}
        {!failed && full === null && shown?.omitted && <p role="status" className="text-xs text-text-muted">Loading full diagnostics…</p>}
        <MetricCard title="Tokens" rows={tokens} />
        <MetricCard title="Context & generation" rows={context} />
        {raw.length > 0 && <section>
          <h3 className="eyebrow mb-2">Raw payload</h3>
          <div className="space-y-2">
            {raw.map(([label, value]) => <details key={String(label)} className="card-surface px-3 text-xs">
              <summary className="flex min-h-11 cursor-pointer items-center justify-between font-semibold text-text-secondary">{String(label)}</summary>
              <pre className="mt-1 mb-3 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-control bg-surface-input p-2.5 font-mono text-[0.7rem] leading-relaxed text-text-muted">
                {typeof value === 'string' ? value : JSON.stringify(value, null, 2)}
              </pre>
            </details>)}
          </div>
        </section>}
        {debug.omitted && !full && !failed && <p className="text-xs text-text-muted">Some large diagnostics were omitted from the initial message page.</p>}
      </div>
    </Dialog>}
  </div>;
}
