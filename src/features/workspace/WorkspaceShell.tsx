import { AreaSwitcher } from './AreaSwitcher';

export function WorkspaceShell({ workspaceId, area, onAreaChange, onBack, children, onScene, onSettings }: {
  workspaceId: string;
  area: string;
  onAreaChange: (area: string) => void;
  onBack: () => void;
  children: React.ReactNode;
  onScene: () => void;
  onSettings?: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col bg-surface-canvas text-text-primary">
      <header className="flex items-center gap-3 border-b border-border-subtle p-4">
        <button type="button" onClick={onBack} className="text-sm text-accent">← Workspaces</button>
        <h1 className="min-w-0 flex-1 truncate text-lg font-bold">{workspaceId}</h1>
        <button type="button" onClick={onScene} className="rounded-control border border-border-default px-3 py-2 text-xs">Scene / Changes</button>
        {onSettings && <button type="button" onClick={onSettings} className="rounded-control border border-border-default px-3 py-2 text-xs">Connection</button>}
      </header>
      <div className="p-3"><AreaSwitcher active={area} onChange={onAreaChange} /></div>
      <div className="flex min-h-0 flex-1 flex-col">{children}</div>
    </main>
  );
}
