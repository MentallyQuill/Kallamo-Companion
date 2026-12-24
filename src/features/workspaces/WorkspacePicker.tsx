import { MediaImage } from '../../components/MediaImage';

export function WorkspacePicker({ workspaces, error, onSelect, client }: {
  workspaces: Array<{ id: string; title: string; cover?: unknown; experienceMode?: string }>;
  error?: { code?: string; current?: { workspaceId?: string } };
  onSelect: (workspaceId: string) => void;
  client?: any;
}) {
  return (
    <section className="mx-auto flex min-h-screen max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-bold text-text-primary">Your workspaces</h1>
      {error?.code === 'session_conflict' && <p role="alert" className="rounded-card border border-status-warning/40 bg-status-warning/10 p-3 text-sm text-text-secondary">A newer session is available. Review it before selecting another workspace.</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {workspaces.map(workspace => (
          <button key={workspace.id} type="button" onClick={() => onSelect(workspace.id)} className="rounded-card border border-border-default bg-surface-panel p-4 text-left hover:border-accent/50">
            {client && (workspace.cover as any)?.mediaId && <MediaImage mediaId={(workspace.cover as any).mediaId} client={client} alt="" className="mb-3 h-24 w-full" />}
            <span className="block font-semibold text-text-primary">{workspace.title}</span>
            <span className="mt-1 block text-xs uppercase tracking-wider text-text-muted">{workspace.experienceMode || 'standard'}</span>
          </button>
        ))}
      </div>
      {!workspaces.length && <p className="text-sm text-text-muted">No workspaces are available.</p>}
    </section>
  );
}
