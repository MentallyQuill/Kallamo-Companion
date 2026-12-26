import { useEffect, useState, useRef } from 'react';
import { AnchoredMenu } from '../../components/AnchoredMenu';
import { Activity, ChevronDown, ChevronUp } from 'lucide-react';
import { parseDebugNotice } from './message-content';
import { useDiagnosticsPreference } from '../../lib/diagnostics-preference';

function diagnosticSections(debug: any) {
  if (!debug) return [];
  return [
    ['Tokens', debug.usage || debug.tokens],
    ['Retrieval', debug.retrieval || debug.standardRagContextGathered],
    ['Agentic trace', debug.agentic || debug.agenticRagResponse || debug.agenticTrajectory],
    ['Request', debug.generation?.requests],
    ['Workflow', debug.legacyText || debug.workflowStatus],
    ['Scene plan', debug.generation?.scenePlan],
    ['Narrative state', debug.narrativeState],
    ['Model calls', debug.narrativeCalls],
  ].filter(([, value]) => value !== undefined && value !== null && value !== '');
}

export function MessageDiagnostics({ message, workspaceId, client }: { message: any; workspaceId: string; client: any }) {
  const diagnosticsEnabled = useDiagnosticsPreference();
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState<any>(null);
  const anchor = useRef<HTMLButtonElement>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  const shown = parseDebugNotice(message.debugNotice);
  useEffect(() => {
    if (!diagnosticsEnabled || !open || !shown?.omitted || full || !client?.getMessageDiagnostics) return;
    let active = true;
    setFailed(false);
    client.getMessageDiagnostics(workspaceId, message.id).then((result: any) => {
      const detail = parseDebugNotice(result?.debugNotice);
      if (!detail) throw new Error("Missing diagnostics");
      if (active) setFull(detail);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [diagnosticsEnabled, open, attempt, shown?.omitted, full, client, workspaceId, message.id]);
  useEffect(() => { if (!diagnosticsEnabled) setOpen(false); }, [diagnosticsEnabled]);
  const debug = full || shown;
  const sections = diagnosticSections(debug);
  if (!diagnosticsEnabled || !debug || (!sections.length && !debug.omitted)) return null;
  return <div className="relative text-left">
    <button ref={anchor} type="button" aria-label="Diagnostics" aria-expanded={open} onClick={() => setOpen(value => !value)} className="chat-action">
      <Activity size={14} />Diagnostics{open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
    </button>
    {open && <AnchoredMenu anchor={anchor} close={() => setOpen(false)} dialogLabel="Reply diagnostics">
      {failed && <button className="chat-action" onClick={() => retry(n => n + 1)}>Retry diagnostics</button>}
      {!failed && full === null && shown?.omitted && <p className="text-xs text-text-muted">Loading diagnostics…</p>}
      {sections.map(([label, value]) => <details key={String(label)} className="mb-2 rounded-control border border-border-subtle p-2">
        <summary className="cursor-pointer text-xs font-semibold">{String(label)}</summary>
        <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap text-xs text-text-muted">{typeof value === 'string' ? value : JSON.stringify(value, null, 2)}</pre>
      </details>)}
      {debug.omitted && <p className="text-xs text-text-muted">Some large diagnostics were omitted from the message page.</p>}
    </AnchoredMenu>}
  </div>;
}
