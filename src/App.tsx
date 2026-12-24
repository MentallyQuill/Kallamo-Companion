import { useEffect, useMemo, useState } from 'react';
import { ConnectionScreen } from './features/connection/ConnectionScreen';
import { WorkspacePicker } from './features/workspaces/WorkspacePicker';
import { createCompanionClient } from './lib/api-client';
import { createSessionStore } from './lib/session-store';

function savedConnection() {
  try { return JSON.parse(localStorage.getItem('kallamo.companion.connection') || 'null'); }
  catch { return null; }
}

export default function App() {
  const [connection, setConnection] = useState(savedConnection);
  const [selectedWorkspace, setSelectedWorkspace] = useState<string | null>(null);
  const client = useMemo(() => connection
    ? createCompanionClient({ baseUrl: `http://${connection.host}:${connection.port}`, token: connection.token })
    : createCompanionClient({ baseUrl: 'http://127.0.0.1:47343', token: '' }), [connection]);
  const store = useMemo(() => createSessionStore(client), [client]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);

  useEffect(() => {
    if (!connection) return;
    store.connect().then(result => setWorkspaces(result.workspaces)).catch(error => { store.error = error; });
  }, [connection, store]);

  async function connected(next: any) {
    localStorage.setItem('kallamo.companion.connection', JSON.stringify(next));
    setConnection(next);
  }

  async function selectWorkspace(workspaceId: string) {
    const result = await store.activateWorkspace(workspaceId);
    if (!result.error) setSelectedWorkspace(workspaceId);
  }

  if (!connection) return <ConnectionScreen client={client} onConnected={connected} />;
  if (selectedWorkspace) {
    return <main className="min-h-screen bg-surface-canvas p-6 text-text-primary">
      <button type="button" onClick={() => setSelectedWorkspace(null)} className="text-sm text-accent">← Workspaces</button>
      <h1 className="mt-4 text-2xl font-bold">{selectedWorkspace}</h1>
      <p className="mt-2 text-text-muted">Chat and Roleplay are being prepared.</p>
    </main>;
  }
  return <WorkspacePicker workspaces={workspaces} error={store.error} onSelect={selectWorkspace} />;
}
