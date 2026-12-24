import { useEffect, useMemo, useState } from 'react';
import { ConnectionScreen } from './features/connection/ConnectionScreen';
import { WorkspacePicker } from './features/workspaces/WorkspacePicker';
import { WorkspaceShell } from './features/workspace/WorkspaceShell';
import { activateArea } from './features/workspace/area';
import { ChatScreen } from './features/chat/ChatScreen';
import { SceneSheet } from './features/roleplay/SceneSheet';
import { SceneStore } from './features/roleplay/scene-store';
import { CompanionSettings } from './features/settings/CompanionSettings';
import { createCompanionClient } from './lib/api-client';
import { createSessionStore } from './lib/session-store';

function savedConnection() {
  try { return JSON.parse(localStorage.getItem('kallamo.companion.connection') || 'null'); }
  catch { return null; }
}

export default function App() {
  const [connection, setConnection] = useState(savedConnection);
  const [selectedWorkspace, setSelectedWorkspace] = useState<string | null>(null);
  const [area, setArea] = useState('roleplay');
  const [sceneOpen, setSceneOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sceneState, setSceneState] = useState<any>({ scene: {}, characters: [], turns: [], status: {} });
  const client = useMemo(() => connection
    ? createCompanionClient({ baseUrl: `http://${connection.host}:${connection.port}`, token: connection.token })
    : createCompanionClient({ baseUrl: 'http://127.0.0.1:47343', token: '' }), [connection]);
  const store = useMemo(() => createSessionStore(client), [client]);
  const sceneStore = useMemo(() => selectedWorkspace ? new SceneStore({ client, workspaceId: selectedWorkspace }) : null, [client, selectedWorkspace]);
  const [workspaces, setWorkspaces] = useState<any[]>([]);

  useEffect(() => {
    if (!connection) return;
    store.connect().then(result => setWorkspaces(result.workspaces)).catch(error => { store.error = error; });
  }, [connection, store]);

  useEffect(() => {
    if (!sceneStore) return;
    sceneStore.load().then(setSceneState).catch(error => { sceneStore.error = error; });
  }, [sceneStore]);

  async function connected(next: any) {
    localStorage.setItem('kallamo.companion.connection', JSON.stringify(next));
    setConnection(next);
  }

  async function selectWorkspace(workspaceId: string) {
    const result = await store.activateWorkspace(workspaceId);
    if (!result.error) {
      setSelectedWorkspace(workspaceId);
      setArea('roleplay');
    }
  }

  async function changeArea(nextArea: string) {
    if (!selectedWorkspace) return;
    await activateArea(client, selectedWorkspace, nextArea);
    setArea(nextArea);
  }

  async function updateScene(action: () => Promise<any>) {
    if (!sceneStore) return;
    await action();
    setSceneState(await sceneStore.load());
  }

  if (!connection) return <ConnectionScreen client={client} onConnected={connected} />;
  if (selectedWorkspace) {
    return <>
      <WorkspaceShell workspaceId={selectedWorkspace} area={area} onAreaChange={changeArea} onBack={() => setSelectedWorkspace(null)} onScene={() => setSceneOpen(true)} onSettings={() => setSettingsOpen(true)}>
        {area === 'chat' || area === 'roleplay'
          ? <ChatScreen client={client} workspaceId={selectedWorkspace} thread={area} />
          : <section className="m-6 rounded-card border border-border-default bg-surface-panel p-6 text-text-secondary">This area is available in desktop Kallamo. The Companion MVP provides navigation and read-only status.</section>}
      </WorkspaceShell>
      {sceneOpen && sceneStore && <div className="fixed inset-0 z-50 flex items-end justify-center bg-surface-overlay/70 p-0 sm:p-6">
        <div className="max-h-[92vh] w-full max-w-2xl overflow-hidden rounded-t-[1.125rem]">
          <SceneSheet
            scene={sceneState.scene}
            characters={sceneState.characters}
            turns={sceneState.turns}
            status={sceneState.status}
            onAdd={id => updateScene(() => sceneStore.addCharacter(id))}
            onRemove={id => updateScene(() => sceneStore.removeCharacter(id))}
            onPresence={(id, presence) => updateScene(() => sceneStore.setPresence(id, presence))}
            onPatch={patch => updateScene(() => sceneStore.patch(patch))}
            onClose={() => setSceneOpen(false)}
            client={client}
            workspaceId={selectedWorkspace}
          />
        </div>
      </div>}
      {settingsOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-surface-overlay/70 p-4">
        <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto">
          <CompanionSettings client={client} onConnectionChange={next => { setConnection(next); setSettingsOpen(false); }} />
          <button type="button" onClick={() => setSettingsOpen(false)} className="mt-3 min-h-11 w-full rounded-control border border-border-default text-sm">Close connection settings</button>
        </div>
      </div>}
    </>;
  }
  return <WorkspacePicker workspaces={workspaces} error={store.error} onSelect={selectWorkspace} client={client} />;
}
