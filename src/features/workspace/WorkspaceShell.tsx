import { useState } from 'react';
import { useVisibleViewport } from '../../lib/use-visible-viewport';
import { useOverlayBack } from '../../lib/use-overlay-back';
import { ArrowLeft, ChevronDown, PanelsTopLeft, Settings, X } from 'lucide-react';
import { Dialog } from '../../components/Dialog';
import { areaMetaFor } from '../../components/glyphs';
import { AreaSwitcher } from './AreaSwitcher';

export function WorkspaceShell({ previewing, workspaceId, workspaceTitle, area, experienceMode = 'standard', onExperienceModeChange, onAreaChange, onBack, children, onScene, onSettings, capabilities, error, onRetry, connectionStatus = 'connected', sceneEnabled = true, sceneOpen = false, headerAction, sidePanel }: {
  previewing?: boolean;
  workspaceId: string;
  workspaceTitle?: string;
  area: string;
  experienceMode?: 'standard' | 'roleplay';
  onExperienceModeChange?: (mode: 'standard' | 'roleplay') => void;
  onAreaChange: (area: string) => void;
  onBack: () => void;
  children: React.ReactNode;
  onScene: () => void;
  onSettings?: () => void;
  capabilities?: any;
  error?: any;
  onRetry?: () => void;
  connectionStatus?: 'connected' | 'reconnecting' | 'offline';
  sceneEnabled?: boolean;
  sceneOpen?: boolean;
  headerAction?: React.ReactNode;
  sidePanel?: React.ReactNode;
}) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const shell = useVisibleViewport<HTMLElement>();
  useOverlayBack(optionsOpen, () => setOptionsOpen(false));
  const currentMeta = areaMetaFor(area);
  const ActiveAreaIcon = currentMeta.icon;
  return (
    <main ref={shell} className="workspace-frame ws-page flex min-h-0 flex-col overflow-hidden text-text-primary">
      <header inert={previewing} className="ws-head shrink-0 border-b">
        <div className="mx-auto flex w-full max-w-[116rem] items-center gap-1 px-1.5 py-1 lg:px-3">
          <button type="button" aria-label="Back to workspaces" onClick={onBack} className="grid size-11 shrink-0 place-items-center rounded-control text-text-secondary hover:bg-tint/5 hover:text-text-primary"><ArrowLeft size={21} /></button>
          <h1 className="min-w-0 flex-1">
            <button type="button" aria-label={`Workspace options: ${workspaceTitle || workspaceId}, ${area}`} aria-expanded={optionsOpen} aria-haspopup="dialog" onClick={() => setOptionsOpen(true)} className="flex min-h-11 w-full max-w-md flex-col justify-center rounded-control px-1.5 text-left hover:bg-tint/5">
              <span className="w-full truncate text-sm font-semibold">{workspaceTitle || workspaceId}</span>
              <span className="flex items-center gap-1.5 text-xs font-medium text-accent">
                <ActiveAreaIcon size={13} className="shrink-0" />
                <span>{currentMeta.label}</span>
                <ChevronDown size={14} className={`shrink-0 transition-transform ${optionsOpen ? 'rotate-180' : ''}`} />
              </span>
            </button>
          </h1>
          {headerAction !== undefined
            ? headerAction
            : <button type="button" aria-label="Scene / Changes" aria-pressed={sceneOpen} onClick={onScene} disabled={!sceneEnabled} title={!sceneEnabled ? 'Scene details require the Roleplay bridge capability' : undefined} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors hover:bg-tint/5 disabled:opacity-40 ${sceneOpen ? 'bg-accent/15 text-accent' : 'text-text-secondary hover:text-text-primary'}`}><PanelsTopLeft size={18} />Scene</button>}
          {onSettings && <button type="button" aria-label="Connection settings" onClick={onSettings} className="grid size-11 shrink-0 place-items-center rounded-control text-text-muted hover:bg-tint/5 hover:text-text-primary"><Settings size={19} /></button>}
        </div>
      </header>
      {connectionStatus !== 'connected' && <div role="status" className="mx-auto mt-3 w-[calc(100%-1.5rem)] max-w-[114rem] shrink-0 rounded-control bg-status-warning/10 p-3 text-sm text-text-secondary">{connectionStatus === 'offline' ? 'Offline — drafts are preserved. Reconnect to send.' : 'Reconnecting to Kallamo…'}</div>}
      {error && <div role="alert" className="mx-auto mt-3 flex w-[calc(100%-1.5rem)] max-w-[114rem] shrink-0 flex-wrap items-center justify-between gap-3 rounded-control border border-status-warning/40 bg-status-warning/10 p-3 text-sm text-text-secondary">
        <span>{error.code === 'session_conflict' ? 'The active session changed. Reload it before changing area again.' : error.message || 'The workspace could not be synchronized.'}</span>
        {onRetry && <button type="button" onClick={onRetry} className="min-h-11 shrink-0 rounded-control px-3 text-accent">Reload</button>}
      </div>}
      <div id={`workspace-panel-${area}`} role="region" aria-label={area} className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
      {optionsOpen && <Dialog placement="dropdown" label="Workspace options" onClose={() => setOptionsOpen(false)} className="surface-rail border border-border-default p-3.5">
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <div className="min-w-0">
            <p className="eyebrow text-text-muted">Workspace</p>
            <h2 className="truncate text-sm font-semibold text-text-primary">{workspaceTitle || workspaceId}</h2>
          </div>
          <button aria-label="Close workspace options" className="grid size-10 shrink-0 place-items-center rounded-control text-text-muted hover:bg-tint/5" onClick={() => setOptionsOpen(false)}><X size={18} /></button>
        </div>
        <AreaSwitcher active={area} onChange={next => { setOptionsOpen(false); onAreaChange(next); }} capabilities={capabilities} />
        {onExperienceModeChange && <div className="mt-3 border-t border-border-subtle pt-3">
          <h3 className="eyebrow mb-2 px-1 text-text-muted">Experience mode</h3>
          <div role="group" aria-label="Experience mode" className="grid grid-cols-2 gap-1.5 rounded-control border border-border-subtle bg-surface-input p-1">
            {(['standard', 'roleplay'] as const).map(mode => <button key={mode} type="button" aria-pressed={experienceMode === mode} onClick={() => onExperienceModeChange(mode)} className={`min-h-10 rounded-md px-3 text-xs font-semibold capitalize transition-colors ${experienceMode === mode ? 'bg-accent/15 text-accent ring-1 ring-accent/45' : 'text-text-muted hover:text-text-secondary'}`}>{mode}</button>)}
          </div>
        </div>}
      </Dialog>}
    </main>
  );
}
