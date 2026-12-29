import type { DraftStatus } from './shared-drafts';
import './draft-cloud.css';

const outline = 'M7 21a5.5 5.5 0 0 1-.7-10.96A8 8 0 0 1 21.8 9 6 6 0 0 1 22 21Z';

function compare(local: string, shared: string) {
  if (!local) return 'This message box is empty. The shared draft still contains text.';
  if (!shared) return 'The shared draft is empty. This device still has unsent text.';
  let index = 0;
  while (index < local.length && local[index] === shared[index]) index++;
  if (index === local.length && index === shared.length) return 'Both drafts now match.';
  const lines = local.slice(0, index).split('\n');
  const column = Array.from(lines[lines.length - 1]).length + 1;
  return `The drafts first differ on line ${lines.length}, character ${column}.`;
}

export function DraftCloud({ sync, resolve, local, desktop = false }: {
  sync: DraftStatus; resolve: (local: boolean) => void; local: string; desktop?: boolean;
}) {
  if (!sync.label || sync.label === 'Local draft') return null;
  const conflict = sync.remote !== undefined;
  const state = conflict ? 'conflict' : sync.label.startsWith('Offline') ? 'offline'
    : sync.quiet || sync.label === 'Syncing…' ? 'saving' : 'saved';
  const summary = conflict ? compare(local, sync.remote!) : '';
  const label = conflict ? summary + ' Sharing is paused. Click to compare and choose which version to keep.' : sync.label;
  const icon = (
      <svg width="21" height="21" viewBox="0 0 30 26" fill="none" stroke="currentColor" strokeWidth="2"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="draft-track" d={outline} />
        <path className="draft-mark" pathLength="1" d={conflict ? 'M15 9v4.5m0 3v.1' : state === 'offline'
          ? 'M10.5 17l8-8' : 'M11.5 13l2.5 2.5 5-5'} />
      </svg>
  );
  if (desktop && !conflict) {
    return <span className="draft-cloud draft-indicator" data-state={state}
      role="img" aria-label={label} tabIndex={0}>{icon}</span>;
  }
  return <>
    <button type="button" className="draft-cloud" data-state={state} title={label}
      aria-label={label} popoverTarget={conflict ? 'draft-status' : undefined} onClick={event => {
        const box = event.currentTarget.getBoundingClientRect();
        const panel = document.getElementById('draft-status')!;
        if (!conflict) {
          if (panel.matches(':popover-open')) panel.hidePopover();
          panel.showPopover();
        }
        const width = conflict ? 336 : panel.getBoundingClientRect().width;
        panel.style.left = Math.max(12, Math.min(innerWidth - width - 12, box.left + box.width / 2 - width / 2)) + 'px';
        panel.style.bottom = (innerHeight - box.top + 6) + 'px';
      }}>
      {icon}
    </button>
    {conflict ? (
      <div key="comparison" id="draft-status" popover="auto" className="draft-panel" aria-label="Draft comparison">
        <strong>Draft sharing paused</strong>
        <p>{summary}</p>
        <strong>This device</strong>
        <pre>{local || '(Empty)'}</pre>
        <strong>Shared across devices</strong>
        <pre>{sync.remote || '(Empty)'}</pre>
        <p>Choose which version to keep. The other will be replaced. Close this panel to decide later.</p>
        <button type="button" onClick={event => {
          event.currentTarget.closest('div')?.hidePopover();
          resolve(false);
        }}>Use shared</button>
        <button type="button" onClick={event => {
          event.currentTarget.closest('div')?.hidePopover();
          resolve(true);
        }}>Replace shared with mine</button>
      </div>
    ) : (
      <span key="notice" id="draft-status" popover="manual" role="status" className="draft-notice"
        onAnimationEnd={event => event.currentTarget.hidePopover()}>{label}</span>
    )}
  </>;
}
