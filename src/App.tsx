import { lazy, Suspense, useLayoutEffect, useSyncExternalStore, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ShieldAlert, Sparkles, Upload } from 'lucide-react';
import { ConnectionScreen } from './features/connection/ConnectionScreen';
import { WorkspacePicker } from './features/workspaces/WorkspacePicker';
import { WorkspaceShell } from './features/workspace/WorkspaceShell';
import { ChatScreen, type ChatEventHandlers } from './features/chat/ChatScreen';
import { SceneSheet } from './features/roleplay/SceneSheet';
import { SceneStore } from './features/roleplay/scene-store';
import { CompanionSettings } from './features/settings/CompanionSettings';

const WritingScreen = lazy(() => import('./features/writing/WritingScreen').then(m => ({ default: m.WritingScreen })));
const WorldbuildScreen = lazy(() => import('./features/worldbuild/WorldbuildScreen').then(m => ({ default: m.WorldbuildScreen })));
const MemoryScreen = lazy(() => import('./features/memory/MemoryScreen').then(m => ({ default: m.MemoryScreen })));
const FilesScreen = lazy(() => import('./features/files/FilesScreen').then(m => ({ default: m.FilesScreen })));
const ConfigurationScreen = lazy(() => import('./features/configuration/ConfigurationScreen').then(m => ({ default: m.ConfigurationScreen })));
const DesktopDashboard = lazy(() => import('./desktop/DesktopDashboard').then(m => ({ default: m.DesktopDashboard })));
const DesktopWorkspaceShell = lazy(() => import('./desktop/DesktopWorkspaceShell').then(m => ({ default: m.DesktopWorkspaceShell })));
const DesktopRoleplayRail = lazy(() => import('./desktop/DesktopRoleplayRail').then(m => ({ default: m.DesktopRoleplayRail })));
const DesktopLibraryScreen = lazy(() => import('./desktop/DesktopLibraryScreen').then(m => ({ default: m.DesktopLibraryScreen })));
import { Dialog } from './components/Dialog';
import { LaunchSplash } from './components/LaunchSplash';
import {
  parseAppPath, threadForArea, workspacePath,
  WORKSPACE_AREAS, type WorkspaceArea,
} from './app/routes';
import { createCompanionClient } from './lib/api-client';
import { createSessionStore } from './lib/session-store';
import { createEventClient } from './lib/events';
import { useAppearance } from './lib/use-appearance';
import { useMediaQuery } from './lib/use-media-query';
import { useViewMode } from './lib/view-mode';
import { AppearanceSheet } from './features/settings/AppearanceSheet';
import { connectionBaseUrl, forgetConnection, pageEndpoint, rememberConnection, savedConnection } from './lib/connection';
import { readWorkspaceCache, writeWorkspaceCache } from './lib/workspace-cache';

function shouldShowColdSplash() {
  if (typeof window === 'undefined') return false;
  const standalone = Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: minimal-ui)')?.matches ||
    (window.navigator as { standalone?: boolean } | undefined)?.standalone,
  );
  if (!standalone) return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

export default function App() {
  const initialRouteRef = useRef(parseAppPath(typeof window !== 'undefined' ? window.location.pathname : '/'));
  const initialRoute = initialRouteRef.current;
  const initialWorkspace = initialRoute?.kind === 'workspace' ? initialRoute : null;
  const [connection, setConnection] = useState(savedConnection);
  const [selectedWorkspace, setSelectedWorkspace] = useState<string | null>(initialWorkspace?.workspaceId || null);
  const [area, setArea] = useState<WorkspaceArea>(initialWorkspace?.area || 'roleplay');
  const [openStore, setOpenStore] = useState<SceneStore | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(initialRoute?.kind === 'settings');
  const [sceneSnapshot, setSceneState] = useState<any>({ scene: {}, characters: [], turns: [], status: {} });
  const [sceneError, setSceneError] = useState<any>(null);
  const [workspaces, setWorkspaces] = useState<any[]>(() => {
    try { return readWorkspaceCache(connection ? connectionBaseUrl(connection) : ''); }
    catch { return []; }
  });
  const [workspacesLoading, setWorkspacesLoading] = useState(Boolean(connection));
  const [workspaceError, setWorkspaceError] = useState<any>(null);
  const [capabilityError, setCapabilityError] = useState<any>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const viewMode = useViewMode();
  const [capabilities, setCapabilities] = useState<any>(null);
  useEffect(() => {
    if (connection && capabilities?.desktopRenderer && viewMode.isDesktop && !settingsOpen && sessionReady) {
      location.replace('/desktop/index.html');
    }
  }, [connection, capabilities, viewMode.isDesktop, settingsOpen, sessionReady]);
  const [preferences, setPreferences] = useState<any>(null);
  const [bridgeStatus, setBridgeStatus] = useState<'connected' | 'reconnecting' | 'offline'>('reconnecting');
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [desktopChaptersOpen, setDesktopChaptersOpen] = useState(true);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const wideDesktop = useMediaQuery('(min-width: 1024px)');
  const wideScene = useMediaQuery('(min-width: 1400px)');
  const dockScene = viewMode.isDesktop && wideScene;
  const roleplayDismissedRef = useRef<Set<string>>(new Set());
  const [worldbuildReviewOpen, setWorldbuildReviewOpen] = useState(false);
  const [worldbuildEntityId, setWorldbuildEntityId] = useState<string | null>(null);
  const [recallOpen, setRecallOpen] = useState(false);
  const [filesUploadOpen, setFilesUploadOpen] = useState(false);
  const [areaRefresh, setAreaRefresh] = useState({ writing: 0, worldbuild: 0, memory: 0, files: 0, configuration: 0 });
  const [coldSplash, setColdSplash] = useState<'show' | 'fade' | 'done'>(() => shouldShowColdSplash() ? 'show' : 'done');
  const [coldSplashMinElapsed, setColdSplashMinElapsed] = useState(false);

  useEffect(() => {
    if (coldSplash !== 'show') return;
    const minTimer = window.setTimeout(() => setColdSplashMinElapsed(true), 850);
    const maxTimer = window.setTimeout(() => setColdSplash('fade'), 1400);
    return () => { window.clearTimeout(minTimer); window.clearTimeout(maxTimer); };
  }, [coldSplash]);

  useEffect(() => {
    if (coldSplash !== 'show' || !coldSplashMinElapsed) return;
    if (!connection || sessionReady || workspaces.length > 0) setColdSplash('fade');
  }, [coldSplash, coldSplashMinElapsed, connection, sessionReady, workspaces.length]);

  useEffect(() => {
    if (coldSplash !== 'fade') return;
    const doneTimer = window.setTimeout(() => setColdSplash('done'), 320);
    return () => window.clearTimeout(doneTimer);
  }, [coldSplash]);

  const client = useMemo(() => createCompanionClient({
    baseUrl: connectionBaseUrl(pageEndpoint()),
    token: connection?.token || '',
  }), [connection]);
  const store = useMemo(() => createSessionStore(client), [client]);
  const session = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const [snapshotClient, setSnapshotClient] = useState<typeof client | null>(null);
  const sceneStore = useMemo(() => selectedWorkspace ? new SceneStore({ client, workspaceId: selectedWorkspace }) : null, [client, selectedWorkspace]);
  const chatEvents = useRef<ChatEventHandlers | null>(null);
  const selectedWorkspaceRef = useRef(selectedWorkspace);
  const sceneOpen = !!sceneStore && sceneStore === openStore && session?.workspaceId === selectedWorkspace;
  const sceneState = sceneSnapshot.owner === sceneStore ? sceneSnapshot
    : { scene: {}, characters: [], locations: [], turns: [], status: {} };
  const sceneStoreRef = useRef(sceneStore);
  const [pendingScene, setPendingScene] = useState<typeof sceneStore>(null);
  const [reprocessingScene, setReprocessingScene] = useState<typeof sceneStore>(null);
  const sessionStoreRef = useRef(store);
  const clientRef = useRef(client);
  const selectionPendingRef = useRef(false);
  const pendingSelectionRef = useRef<{ workspaceId: string; area: string; thread: string } | null>(null);
  const selectionVersionRef = useRef(0);
  const sceneLoadVersionRef = useRef(0);
  selectedWorkspaceRef.current = selectedWorkspace;
  sceneStoreRef.current = sceneOpen ? sceneStore : null;
  sessionStoreRef.current = store;
  clientRef.current = client;

  const libraryRequest = useRef<AbortController | null>(null);
  const refreshSessionAndWorkspaces = useCallback(async (includeLibrary = true) => {
    if (includeLibrary) {
      libraryRequest.current?.abort();
      const request = new AbortController();
      libraryRequest.current = request;
      setWorkspacesLoading(true);
      setWorkspaceError(null);
      const current = () => !request.signal.aborted && sessionStoreRef.current === store;
      void store.listAllWorkspaces(page => {
        if (current()) setWorkspaces(page);
      }, request.signal).then(items => {
        if (current()) writeWorkspaceCache(client.baseUrl, items);
      }).catch(error => {
        if (current() && !handleUnauthorized(error)) setWorkspaceError(error);
      }).finally(() => { if (current()) setWorkspacesLoading(false); });
    }
    const result = await store.refreshSession();
    return sessionStoreRef.current === store ? result : null;
  }, [store, client]);

  useEffect(() => () => libraryRequest.current?.abort(), [store]);

  const loadScene = useCallback(async () => {
    const sceneStore = sceneStoreRef.current;
    if (!sceneStore || clientRef.current !== client) return null;
    const version = ++sceneLoadVersionRef.current;
    try {
      const next = await sceneStore.load(snapshot => {
        if (version === sceneLoadVersionRef.current) setSceneState({ ...snapshot, owner: sceneStore });
      });
      if (!next || version !== sceneLoadVersionRef.current) return null;
      setSceneState({ ...next, owner: sceneStore });
      setSceneError(null);
      return next;
    } catch (error) {
      if (version !== sceneLoadVersionRef.current) throw error;
      handleUnauthorized(error);
      setSceneError(error);
      throw error;
    }
  }, [client]);

  const preferenceRequest = useRef(0);
  const refreshPreferences = useCallback(async () => {
    const request = ++preferenceRequest.current;
    try {
      const next = await client.getPreferences();
      if (clientRef.current !== client || request !== preferenceRequest.current) return;
      setPreferences(next);
    } catch (error) {
      if (clientRef.current !== client || request !== preferenceRequest.current) return null;
      handleUnauthorized(error);
      throw error;
    }
  }, [client]);

  const appearance = useAppearance(preferences, sceneStore, area);

  useEffect(() => {
    if (!connection || snapshotClient !== client) return;
    let active = true;
    setSessionReady(false);
    setWorkspacesLoading(true);
    refreshSessionAndWorkspaces().then(result => {
      if (!active || !result) return;
      const route = parseAppPath(window.location.pathname);
      if (!route) window.history.replaceState({}, '', '/workspaces');
      if (route?.kind !== 'workspace' && route?.kind !== 'dashboard' && result.session?.workspaceId) {
        setSelectedWorkspace(result.session.workspaceId);
        setArea(WORKSPACE_AREAS.includes(result.session.area as WorkspaceArea) ? result.session.area as WorkspaceArea : 'roleplay');
        const path = workspacePath(result.session.workspaceId, result.session.area);
            if (window.location.pathname !== path) window.history.replaceState({}, '', path);
      }
      setSessionReady(true);
    }).catch(error => {
      if (!active) return;
      if (handleUnauthorized(error)) return;
      setWorkspaceError(error);
      setSessionReady(true);
    });
    client.getCapabilities().then(value => {
      if (!active) return;
      setCapabilities(value);
      setCapabilityError(value?.apiVersion && value.apiVersion !== 'v1'
        ? { code: 'incompatible_api', message: `Companion supports API v1; Kallamo returned ${value.apiVersion}.` }
        : null);
    }).catch(error => { if (active) handleUnauthorized(error); });
    refreshPreferences().catch(() => {});
    return () => { active = false; };
  }, [connection, client, snapshotClient, store, refreshSessionAndWorkspaces, refreshPreferences]);

  useEffect(() => {
    if (!connection || snapshotClient !== client || !sessionReady || !selectedWorkspace) return;
    if (store.session?.workspaceId === selectedWorkspace && store.session?.area === area &&
        store.session.thread === threadForArea(area, store.session.thread === 'roleplay' ? 'roleplay' : 'chat')) return;
    let active = true;
    const thread = threadForArea(area, store.session?.thread === 'roleplay' ? 'roleplay' : 'chat');
    const version = ++selectionVersionRef.current;
    pendingSelectionRef.current = { workspaceId: selectedWorkspace, area, thread };
    selectionPendingRef.current = true;
    store.activateWorkspace(selectedWorkspace, area, thread).then(result => {
      if (!active || version !== selectionVersionRef.current) return;
      if (result.error) setWorkspaceError(result.error);
      else {
        setWorkspaceError(null);
        setArea(WORKSPACE_AREAS.includes(result.area as WorkspaceArea) ? result.area as WorkspaceArea : area);
        window.history.replaceState({}, '', workspacePath(selectedWorkspace, result.area || area));
      }
    }).finally(() => {
      if (version === selectionVersionRef.current) {
        selectionPendingRef.current = false;
        pendingSelectionRef.current = null;
      }
    });
    return () => { active = false; };
  }, [connection, snapshotClient, client, sessionReady, selectedWorkspace, area, store]);

  useLayoutEffect(() => {
    setOpenStore(null);
    setSceneError(null);
    setChaptersOpen(false);
    setWorldbuildReviewOpen(false);
    setWorldbuildEntityId(null);
    setRecallOpen(false);
    setFilesUploadOpen(false);
  }, [sceneStore]);

  useEffect(() => {
    if (!sceneOpen || !sceneStore) return;
    setSceneState({ scene: {}, characters: [], turns: [], status: {} });
    setSceneError(null);
    loadScene().catch(() => {});
    return () => {
      sceneLoadVersionRef.current += 1;
      sceneStore.cancelLoad();
    };
  }, [sceneOpen, sceneStore, loadScene]);

  useEffect(() => {
    if (sceneOpen && (capabilities?.areas?.roleplay === 'shell' || capabilities?.areas?.roleplay === 'unsupported')) setOpenStore(null);
  }, [sceneOpen, capabilities]);

  useEffect(() => {
    if (!selectedWorkspace || !sessionReady || snapshotClient !== client || workspaces.some(item => item.id === selectedWorkspace)) return;
    let active = true;
    client.getWorkspace(selectedWorkspace).then(workspace => {
      if (!active || workspace?.id !== selectedWorkspace) return;
      setWorkspaces(previous => {
        const exists = previous.some(item => item.id === workspace.id);
        return exists ? previous.map(item => item.id === workspace.id ? { ...item, ...workspace } : item) : [...previous, workspace];
      });
    }).catch(() => {});
    return () => { active = false; };
  }, [client, snapshotClient, selectedWorkspace, sessionReady, workspaces]);

  useEffect(() => {
    if (!connection) return;
    // A single turn can emit several change notifications in quick succession.
    // Group the expensive snapshots, while delivering chat deltas immediately.
    let sceneTimer: ReturnType<typeof setTimeout> | undefined;
    let workspaceTimer: ReturnType<typeof setTimeout> | undefined;
    const dirty = new Set<string>();
    let refreshing = false;
    let disposed = false;
    const scheduleSummary = (id: string) => {
      dirty.add(id);
      if (workspaceTimer || refreshing || disposed) return;
      workspaceTimer = setTimeout(async () => {
        workspaceTimer = undefined;
        refreshing = true;
        const ids = [...dirty];
        dirty.clear();
        try {
          const updates = await Promise.all(ids.map(id => client.getWorkspace(id)));
          if (disposed) return;
          setWorkspaces(previous => {
            const rows = new Map(previous.map(item => [item.id, item]));
            for (const item of updates) {
              if (!item?.id) continue;
              // Only persist summary fields, never the full workspace response.
              const { activeProfiles, activeWorkflows, memoryBlocks, knowledgeFiles, ...summary } = item;
              rows.set(item.id, { ...rows.get(item.id), ...summary });
            }
            return [...rows.values()].sort((a,b) => (b.updatedAt || 0) - (a.updatedAt || 0));
          });
        } catch (error: any) {
          if (!disposed && !handleUnauthorized(error) && error.status === 404) {
            void refreshSessionAndWorkspaces().catch(setWorkspaceError);
          }
        } finally {
          refreshing = false;
          if (dirty.size) scheduleSummary([...dirty][0]);
        }
      }, 80);
    };
    // Subscribe before taking the initial snapshot so a change cannot slip
    // through the gap. A slow or unavailable stream must not block HTTP reads.
    let started = false;
    const startSnapshot = () => {
      if (started) return false;
      started = true;
      setSnapshotClient(client);
      return true;
    };
    const fallback = setTimeout(startSnapshot, 1200);
    const events = createEventClient({
      baseUrl: client.baseUrl,
      token: client.token,
      scope: 'app',
      onOpen: startSnapshot,
      onStatus: setBridgeStatus,
      onUnauthorized: () => { handleUnauthorized({ status: 401 }); },
      onResync: () => {
        const sessionRefresh = refreshSessionAndWorkspaces(!selectedWorkspaceRef.current).then(result => {
          if (!result) return;
          if (selectionPendingRef.current || parseAppPath(window.location.pathname)?.kind === 'dashboard') {
            setSessionReady(true);
            return;
          }
          if (result.session?.workspaceId) {
            setSelectedWorkspace(result.session.workspaceId);
            setArea(WORKSPACE_AREAS.includes(result.session.area as WorkspaceArea) ? result.session.area as WorkspaceArea : 'roleplay');
            window.history.replaceState({}, '', workspacePath(result.session.workspaceId, result.session.area));
          } else if (!result.session?.workspaceId) {
            setSelectedWorkspace(null);
            setOpenStore(null);
            if (window.location.pathname !== '/workspaces') window.history.pushState({}, '', '/workspaces');
          }
          setSessionReady(true);
        }).catch(error => {
          if (!handleUnauthorized(error)) setWorkspaceError(error);
          throw error;
        });
        const sceneRefresh = loadScene().catch(() => {});
        const preferenceRefresh = refreshPreferences().catch(() => {});
        const chatRefresh = chatEvents.current?.onResync();
        setAreaRefresh(prev => ({
          writing: prev.writing + 1, worldbuild: prev.worldbuild + 1,
          memory: prev.memory + 1, files: prev.files + 1, configuration: prev.configuration + 1,
        }));
        return Promise.all([sessionRefresh, sceneRefresh, preferenceRefresh, chatRefresh]);
      },
      onEvent: event => {
        if (event.type === 'preferences.changed') {
          if (event.workspaceId && event.workspaceId !== '__bridge__') {
            scheduleSummary(event.workspaceId);
          } else refreshPreferences().catch(() => {});
          return;
        }
        if (event.type === 'session.changed') {
          if (!store.handleSessionEvent(event)) return;
          const next = store.session;
          const pending = pendingSelectionRef.current;
          const matchesPending = pending && next?.workspaceId === pending.workspaceId && next.area === pending.area && next.thread === pending.thread;
          // The bridge can echo our selection before POST /session returns.
          // Let the original navigation push its entry so Back restores the list.
          if (matchesPending) return;
          if (pending) {
            setWorkspaceError({ code: 'session_conflict', current: next, message: 'The active session changed while this selection was being prepared. Reload it before trying again.' });
            setSessionReady(true);
            return;
          }
          setWorkspaceError(null);
          setSessionReady(true);
          if (next?.workspaceId) {
            setSelectedWorkspace(next.workspaceId);
            setArea(WORKSPACE_AREAS.includes(next.area as WorkspaceArea) ? next.area as WorkspaceArea : 'roleplay');
            window.history.replaceState({}, '', workspacePath(next.workspaceId, next.area));
          } else {
            setSelectedWorkspace(null);
            setOpenStore(null);
            if (window.location.pathname !== '/workspaces') window.history.pushState({}, '', '/workspaces');
          }
          return;
        }
        if (!event.workspaceId) return;
        if (event.workspaceId !== '__bridge__' && ['workspace.changed', 'messages.changed', 'generation.completed', 'scene.changed'].includes(event.type)) {
          scheduleSummary(event.workspaceId);
        }
        if (selectedWorkspaceRef.current && event.workspaceId !== selectedWorkspaceRef.current) return;
        chatEvents.current?.onEvent(event);
        if (sceneStoreRef.current && !sceneTimer && ['workspace.changed', 'scene.changed', 'changes.changed', 'narrative.status', 'generation.completed', 'generation.failed', 'generation.cancelled', 'run.error', 'run.overflow', 'messages.changed'].includes(event.type)) {
          sceneTimer = setTimeout(() => {
            sceneTimer = undefined;
            if (sceneStoreRef.current) loadScene().catch(() => {});
          }, 80);
        }
        if (event.type === 'writing.changed') setAreaRefresh(prev => ({ ...prev, writing: prev.writing + 1 }));
        if (event.type === 'worldbuild.changed' || event.type === 'changes.changed') setAreaRefresh(prev => ({ ...prev, worldbuild: prev.worldbuild + 1 }));
        if (event.type === 'memory.changed') setAreaRefresh(prev => ({ ...prev, memory: prev.memory + 1 }));
        if (event.type === 'files.changed') setAreaRefresh(prev => ({ ...prev, files: prev.files + 1 }));
        if (event.type === 'configuration.changed' || event.type === 'workspace.changed') setAreaRefresh(prev => ({ ...prev, configuration: prev.configuration + 1 }));
      },
    });
    events.connect();
    return () => {
      clearTimeout(fallback);
      clearTimeout(sceneTimer);
      disposed = true;
      clearTimeout(workspaceTimer);
      events.close();
    };
  }, [client, store, refreshSessionAndWorkspaces, loadScene, refreshPreferences]);

  useEffect(() => {
    const restore = () => {
      selectionVersionRef.current++;
      pendingSelectionRef.current = null;
      selectionPendingRef.current = false;
      const route = parseAppPath(window.location.pathname);
      if (route?.kind === 'workspace') {
        setWorkspaceError(null);
        setSelectedWorkspace(route.workspaceId);
        setArea(route.area);
        setSettingsOpen(false);
      } else if (route?.kind === 'dashboard' || route?.kind === 'root') {
        setWorkspaceError(null);
        setSelectedWorkspace(null);
        setSettingsOpen(false);
      } else if (route?.kind === 'settings') setSettingsOpen(true);
      else if (!route) {
        setSelectedWorkspace(null);
        setSettingsOpen(false);
      }
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);

  async function connected(next: any) {
    const normalized = rememberConnection(next);
    try { connectionBaseUrl(normalized); }
    catch (error) { forgetConnection(normalized); throw error; }
    if (!connection) {
      selectionVersionRef.current += 1;
      selectionPendingRef.current = false;
      pendingSelectionRef.current = null;
      const currentRoute = parseAppPath(window.location.pathname);
      if (currentRoute?.kind === 'settings') {
        setSettingsOpen(false);
        window.history.replaceState({}, '', '/workspaces');
      }
      const route = currentRoute || initialRouteRef.current;
      setSelectedWorkspace(route?.kind === 'workspace' ? route.workspaceId : null);
      setArea(route?.kind === 'workspace' ? route.area : 'roleplay');
      setWorkspaces(readWorkspaceCache(connectionBaseUrl(normalized)));
      setCapabilities(null);
      setPreferences(null);
      setOpenStore(null);
    }
    setCapabilityError(null);
    setWorkspaceError(null);
    setBridgeStatus('reconnecting');
    setSessionReady(false);
    setConnection(normalized);
  }

  function handleUnauthorized(error: any) {
    if (error?.status !== 401) return false;
    if (clientRef.current !== client) return true;
    forgetConnection(connection);
    selectionVersionRef.current += 1;
    selectionPendingRef.current = false;
    pendingSelectionRef.current = null;
    setBridgeStatus('offline');
    setSnapshotClient(null);
    setConnection(null);
    setSelectedWorkspace(null);
    setOpenStore(null);
    setSettingsOpen(false);
    setWorkspaceError(null);
    return true;
  }

  async function selectWorkspace(workspaceId: string, requestedArea?: WorkspaceArea) {
    const mode = workspaces.find(workspace => workspace.id === workspaceId)?.experienceMode;
    const defaultArea = mode === 'standard' ? 'chat' : 'roleplay';
    const target = requestedArea && WORKSPACE_AREAS.includes(requestedArea) ? requestedArea : defaultArea;
    const thread = threadForArea(target, mode === 'standard' ? 'chat' : 'roleplay');
    const version = ++selectionVersionRef.current;
    pendingSelectionRef.current = { workspaceId, area: target, thread };
    selectionPendingRef.current = true;
    try {
      const result = await store.activateWorkspace(workspaceId, target, thread);
      if (version !== selectionVersionRef.current) return;
      if (!result.error) {
        setSelectedWorkspace(workspaceId);
        setArea(result.area || target);
        setWorkspaceError(null);
        window.history.pushState({}, '', workspacePath(workspaceId, result.area || target));
      } else if (!handleUnauthorized(result.error)) setWorkspaceError(result.error);
    } finally {
      if (version === selectionVersionRef.current) {
        selectionPendingRef.current = false;
        pendingSelectionRef.current = null;
      }
    }
  }

  async function changeArea(nextArea: string) {
    if (!selectedWorkspace) return;
    const version = ++selectionVersionRef.current;
    const next = WORKSPACE_AREAS.includes(nextArea as WorkspaceArea) ? nextArea as WorkspaceArea : 'roleplay';
    const thread = threadForArea(next, store.session?.thread === 'roleplay' ? 'roleplay' : 'chat');
    pendingSelectionRef.current = { workspaceId: selectedWorkspace, area: next, thread };
    if (capabilities?.areas?.[next] === 'unsupported') {
      pendingSelectionRef.current = null;
      selectionPendingRef.current = false;
      setWorkspaceError({ code: 'area_unavailable', message: `${next} is not available through this Kallamo bridge.` });
      return;
    }
    selectionPendingRef.current = true;
    try {
      const result = await store.activateWorkspace(selectedWorkspace, next, thread);
      if (version !== selectionVersionRef.current) return;
      if (result.error) {
        if (!handleUnauthorized(result.error)) setWorkspaceError(result.error);
        return;
      }
      setArea(result.area || next);
      setChaptersOpen(false);
      setRecallOpen(false);
      setFilesUploadOpen(false);
      if ((result.area || next) !== 'worldbuild') {
        setWorldbuildReviewOpen(false);
        setWorldbuildEntityId(null);
      }
      setWorkspaceError(null);
      window.history.pushState({}, '', workspacePath(selectedWorkspace, result.area || next));
    } finally {
      if (version === selectionVersionRef.current) {
        selectionPendingRef.current = false;
        pendingSelectionRef.current = null;
      }
    }
  }

  async function changeExperienceMode(mode: 'standard' | 'roleplay') {
    if (!selectedWorkspace) return;
    try {
      await client.setExperienceMode(selectedWorkspace, mode);
      setWorkspaces(previous => previous.map(workspace => workspace.id === selectedWorkspace ? { ...workspace, experienceMode: mode } : workspace));
      setWorkspaceError(null);
    } catch (error) { if (!handleUnauthorized(error)) setWorkspaceError(error); }
  }

  function backToWorkspaces() {
    selectionVersionRef.current += 1;
    selectionPendingRef.current = false;
    pendingSelectionRef.current = null;
    setSelectedWorkspace(null);
    setOpenStore(null);
    setSettingsOpen(false);
    setWorkspaceError(null);
    store.error = null;
    window.history.pushState({}, '', '/workspaces');
  }

  function openSettings() {
    setOpenStore(null);
    setSettingsOpen(true);
    refreshPreferences().catch(() => {});
    window.history.pushState({}, '', '/settings');
  }

  function openScene() {
    setSettingsOpen(false);
    setSceneError(null);
    if (selectedWorkspace) roleplayDismissedRef.current.delete(selectedWorkspace);
    setOpenStore(sceneStore);
  }

  function closeScene() {
    if (selectedWorkspace) roleplayDismissedRef.current.add(selectedWorkspace);
    setOpenStore(null);
  }

  function toggleScene() {
    if (sceneOpen && dockScene) {
      closeScene();
      return;
    }
    openScene();
  }

  // On wide desktop displays in Roleplay mode, open the docked Roleplay rail by default
  // (matching official desktop Kallamo) unless the user closed it for this workspace.
  useEffect(() => {
    if (!dockScene || area !== 'roleplay' || !sceneStore || !selectedWorkspace) return;
    if (!sessionReady || session?.workspaceId !== selectedWorkspace) return;
    if (capabilities?.areas?.roleplay !== 'full') return;
    if (roleplayDismissedRef.current.has(selectedWorkspace)) return;
    setOpenStore(current => current === sceneStore ? current : sceneStore);
  }, [dockScene, area, sceneStore, selectedWorkspace, sessionReady, session?.workspaceId, capabilities?.areas?.roleplay]);

  function closeSettings() {
    setSettingsOpen(false);
    window.history.replaceState({}, '', selectedWorkspace ? workspacePath(selectedWorkspace, area) : '/workspaces');
  }

  async function retrySession() {
    selectionVersionRef.current += 1;
    selectionPendingRef.current = false;
    pendingSelectionRef.current = null;
    try {
      const result = await refreshSessionAndWorkspaces();
      if (!result) return;
      if (result.session?.workspaceId) {
        setSelectedWorkspace(result.session.workspaceId);
        setArea(WORKSPACE_AREAS.includes(result.session.area as WorkspaceArea) ? result.session.area as WorkspaceArea : 'roleplay');
      } else {
        setSelectedWorkspace(null);
        if (window.location.pathname !== '/workspaces') window.history.pushState({}, '', '/workspaces');
      }
      setWorkspaceError(null);
    } catch (error) { if (!handleUnauthorized(error)) setWorkspaceError(error); }
  }

  async function updateScene(action: () => Promise<any>) {
    if (!sceneStore || sceneStoreRef.current !== sceneStore || pendingScene === sceneStore) return;
    setPendingScene(sceneStore);
    try {
      const result = await action();
      if (sceneStoreRef.current !== sceneStore) return result;
      if (result?.error) {
        const current = result.error.current;
        if (current) setSceneState((previous: any) => ({ ...previous, scene: current }));
        setSceneError(result.error);
        return result;
      }
      if (result?.scene) setSceneState((previous: any) => ({ ...previous, scene: result.scene }));
      setSceneError(null);
      await loadScene();
      return result;
    } catch (error) {
      if (sceneStoreRef.current !== sceneStore) return { error };
      handleUnauthorized(error);
      setSceneError(error);
      return { error };
    } finally {
      setPendingScene(current => current === sceneStore ? null : current);
    }
  }

  async function reprocessNarrative(originId?: string | null) {
    if (!sceneStore || !selectedWorkspace || sceneStoreRef.current !== sceneStore || reprocessingScene === sceneStore) return;
    setReprocessingScene(sceneStore);
    setSceneError(null);
    try {
      const result = await client.reprocessNarrativeTurn(selectedWorkspace, originId ? { originId } : {});
      if (sceneStoreRef.current !== sceneStore) return;
      if (result?.scene) setSceneState((previous: any) => ({ ...previous, scene: result.scene }));
      await loadScene();
    } catch (error) {
      if (sceneStoreRef.current !== sceneStore) return;
      handleUnauthorized(error);
      setSceneError(error);
    } finally {
      setReprocessingScene(current => current === sceneStore ? null : current);
    }
  }

  const updateDiagnostics = useCallback(async (patch: { narrativeStateDebug: boolean }) => {
    const next = await client.patchPreferences({ diagnostics: patch });
    if (clientRef.current === client && next) setPreferences(next);
    if (sceneStoreRef.current) loadScene().catch(() => {});
  }, [client, loadScene]);

  const updateInterface = useCallback(async (patch: Record<string, unknown>) => {
    const next = await client.patchPreferences({ interface: patch });
    if (clientRef.current === client && next) setPreferences(next);
  }, [client]);

  const settingsDialog = settingsOpen && connection ? <Dialog label="Companion connection settings" onClose={closeSettings} className="surface-rail max-w-lg">
    <CompanionSettings client={client} status={bridgeStatus} preferences={preferences?.interface}
      diagnostics={preferences?.diagnostics} onUpdateDiagnostics={updateDiagnostics} onUpdateInterface={updateInterface}
      onAppearance={selectedWorkspace && (area === 'chat' || area === 'roleplay') && sessionReady && session?.workspaceId === selectedWorkspace
        ? () => { closeSettings(); appearance.open(); } : undefined}
      currentDeviceId={connection.deviceId} onClose={closeSettings}
      onRevoke={() => handleUnauthorized({ status: 401 })} onRotate={token => connected({ ...connection, token })} />
  </Dialog> : null;

  const splashOverlay = coldSplash !== 'done'
    ? <LaunchSplash overlay fading={coldSplash === 'fade'} status={connection ? 'Opening Kallamo…' : ''} />
    : null;

  if (!connection) return <><ConnectionScreen client={client} onConnected={connected} />{splashOverlay}</>;
  if (libraryOpen && viewMode.isDesktop) {
    return <>
      <Suspense fallback={<LaunchSplash status="Loading Library…" />}>
        <DesktopLibraryScreen client={client} onBack={() => setLibraryOpen(false)} onSettings={openSettings} />
      </Suspense>
      {settingsDialog}
      {splashOverlay}
    </>;
  }
  if (selectedWorkspace) {
    const workspace = workspaces.find(item => item.id === selectedWorkspace);
    const chatThread = threadForArea(area, session?.thread === 'roleplay' ? 'roleplay' : 'chat');
    const awaitingActivation = (area === 'chat' || area === 'roleplay') &&
      (session?.workspaceId !== selectedWorkspace || session.area !== area || session.thread !== chatThread);
    const areaFull = (name: WorkspaceArea) => capabilities?.areas?.[name] === 'full';
    const chaptersVisible = wideDesktop ? desktopChaptersOpen : chaptersOpen;
    const headerAction = area === 'writing' && areaFull('writing')
      ? <button type="button" aria-label="Chapters" aria-pressed={wideDesktop ? desktopChaptersOpen : undefined} onClick={() => wideDesktop ? setDesktopChaptersOpen(v => !v) : setChaptersOpen(true)} className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium transition-colors hover:bg-tint/5 ${wideDesktop && desktopChaptersOpen ? 'bg-accent/15 text-accent' : 'text-text-secondary hover:text-text-primary'}`}><BookOpen size={18} />Chapters</button>
      : area === 'worldbuild' && areaFull('worldbuild')
      ? <button type="button" aria-label="Review queue" onClick={() => setWorldbuildReviewOpen(true)} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium text-text-secondary hover:bg-tint/5 hover:text-text-primary"><ShieldAlert size={18} />Review</button>
      : area === 'memory' && areaFull('memory')
      ? <button type="button" aria-label="Recall test" onClick={() => setRecallOpen(true)} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium text-text-secondary hover:bg-tint/5 hover:text-text-primary"><Sparkles size={18} />Recall</button>
      : area === 'files' && areaFull('files')
      ? <button type="button" aria-label="Upload file" onClick={() => setFilesUploadOpen(true)} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-xs font-medium text-text-secondary hover:bg-tint/5 hover:text-text-primary"><Upload size={18} />Upload</button>
      : undefined;
    const sceneSheetProps = {
      busy: pendingScene === sceneStore,
      reprocessing: reprocessingScene === sceneStore,
      scene: sceneState.scene,
      characters: sceneState.characters,
      locations: sceneState.locations || [],
      turns: sceneState.turns,
      timeline: {
        recent: sceneState.recent, moreAll: sceneState.moreAll, moreChanged: sceneState.moreChanged,
        onMore: async (all: boolean) => {
          try {
            const next = await sceneStore!.moreTurns(all);
            if (next && sceneStoreRef.current === sceneStore) {
              setSceneState((prev: any) => ({ ...prev, ...next }));
              setSceneError(null);
            }
          } catch (error) {
            if (sceneStoreRef.current === sceneStore && (error as Error).name !== 'AbortError') setSceneError(error);
          }
        },
      },
      status: sceneState.status,
      error: sceneError,
      onRefresh: () => { loadScene().catch(() => {}); },
      onReprocess: reprocessNarrative,
      onOpenSettings: () => { closeScene(); openSettings(); },
      onAdd: (id: string) => updateScene(() => sceneStore!.addCharacter(id)),
      onRemove: (id: string) => updateScene(() => sceneStore!.removeCharacter(id)),
      onPresence: (id: string, presence: 'participating' | 'nearby' | 'observer') => updateScene(() => sceneStore!.setPresence(id, presence)),
      onPatch: (patch: Record<string, unknown>) => updateScene(() => sceneStore!.patch(patch)),
      onClose: closeScene,
      onOpenReview: capabilities?.areas?.worldbuild === 'full' ? () => { closeScene(); setWorldbuildReviewOpen(true); void changeArea('worldbuild'); } : undefined,
      client,
      workspaceId: selectedWorkspace,
    };
    const sceneSheetNode = sceneOpen && sceneStore ? (
      dockScene
        ? <Suspense fallback={<p role="status" className="p-4 text-xs text-text-muted">Loading Roleplay…</p>}><DesktopRoleplayRail {...sceneSheetProps} /></Suspense>
        : <SceneSheet {...sceneSheetProps} />
    ) : null;
    const workspaceBody = <>
        {!sessionReady || snapshotClient !== client || awaitingActivation ? <LaunchSplash status="Loading workspace…" />
          : area === 'chat' || area === 'roleplay'
          ? <ChatScreen previewing={!!appearance.draft} eventHandlers={chatEvents} key={`${selectedWorkspace}:${chatThread}`} client={client} workspaceId={selectedWorkspace} thread={chatThread} roleplayEnabled={workspace ? workspace.experienceMode === 'roleplay' : chatThread === 'roleplay'} offline={bridgeStatus !== 'connected'}
              userBubbleOpacity={workspace?.userBubbleOpacity} aiBubbleOpacity={workspace?.aiBubbleOpacity} />
          : area === 'writing' && areaFull('writing')
          ? <Suspense fallback={<p role="status" className="p-4 text-sm text-text-muted">Loading Writing…</p>}><WritingScreen key={selectedWorkspace} client={client} workspaceId={selectedWorkspace} chaptersOpen={chaptersVisible} onChaptersClose={() => wideDesktop ? setDesktopChaptersOpen(false) : setChaptersOpen(false)} onOpenChapters={() => wideDesktop ? setDesktopChaptersOpen(true) : setChaptersOpen(true)}
              onOpenEntity={entityId => { setWorldbuildEntityId(entityId); void changeArea('worldbuild'); }} refreshKey={areaRefresh.writing} /></Suspense>
          : area === 'worldbuild' && areaFull('worldbuild')
          ? <Suspense fallback={<p role="status" className="p-4 text-sm text-text-muted">Loading Worldbuild…</p>}><WorldbuildScreen key={selectedWorkspace} client={client} workspaceId={selectedWorkspace} initialEntityId={worldbuildEntityId} initialReviewOpen={worldbuildReviewOpen}
              onReviewClosed={() => setWorldbuildReviewOpen(false)} refreshKey={areaRefresh.worldbuild} /></Suspense>
          : area === 'memory' && areaFull('memory')
          ? <Suspense fallback={<p role="status" className="p-4 text-sm text-text-muted">Loading Memory…</p>}><MemoryScreen key={selectedWorkspace} client={client} workspaceId={selectedWorkspace} experienceMode={workspace?.experienceMode || 'standard'} recallOpen={recallOpen} onRecallClose={() => setRecallOpen(false)} refreshKey={areaRefresh.memory} /></Suspense>
          : area === 'files' && areaFull('files')
          ? <Suspense fallback={<p role="status" className="p-4 text-sm text-text-muted">Loading Files…</p>}><FilesScreen key={selectedWorkspace} client={client} workspaceId={selectedWorkspace} uploadOpen={filesUploadOpen} onUploadClose={() => setFilesUploadOpen(false)} refreshKey={areaRefresh.files} /></Suspense>
          : area === 'configuration' && areaFull('configuration')
          ? <Suspense fallback={<p role="status" className="p-4 text-sm text-text-muted">Loading Configuration…</p>}><ConfigurationScreen key={selectedWorkspace} client={client} workspaceId={selectedWorkspace} experienceMode={workspace?.experienceMode || 'standard'} onExperienceModeChange={changeExperienceMode}
              onOpenScene={capabilities?.areas?.roleplay === 'full' ? openScene : undefined}
              onOpenWorldbuild={areaFull('worldbuild') ? () => void changeArea('worldbuild') : undefined}
              onOpenMemory={areaFull('memory') ? () => void changeArea('memory') : undefined}
              onOpenAppearance={() => appearance.open()} refreshKey={areaRefresh.configuration} /></Suspense>
          : <section className="m-6 min-h-0 flex-1 overflow-y-auto rounded-card border border-border-default bg-surface-panel p-6 text-text-secondary">This area is available in desktop Kallamo. The Companion MVP provides navigation and read-only status.</section>}
        {appearance.draft && !awaitingActivation && sessionReady && snapshotClient === client &&
          <AppearanceSheet {...appearance} draft={appearance.draft} />}
      </>;
    const shellProps = {
      previewing: !!appearance.draft,
      workspaceId: selectedWorkspace,
      workspaceTitle: workspace?.title,
      area,
      experienceMode: (workspace?.experienceMode || 'standard') as 'standard' | 'roleplay',
      onExperienceModeChange: changeExperienceMode,
      capabilities,
      error: workspaceError || capabilityError,
      onAreaChange: changeArea,
      onBack: backToWorkspaces,
      onScene: toggleScene,
      onSettings: openSettings,
      onRetry: retrySession,
      connectionStatus: bridgeStatus,
      sceneEnabled: capabilities?.areas?.roleplay !== 'shell' && capabilities?.areas?.roleplay !== 'unsupported',
      sceneOpen,
      headerAction,
    };
    return <>
      {viewMode.isDesktop ? (
        <Suspense fallback={<LaunchSplash status="Loading workspace…" />}>
          <DesktopWorkspaceShell
            {...shellProps}
            onOpenLibrary={() => setLibraryOpen(true)}
            sidePanel={dockScene ? sceneSheetNode : undefined}
            backdropMediaId={workspace?.experienceMode === 'roleplay' ? (sceneState.scene?.backgroundMediaId || workspace?.roleplayScene?.backgroundMediaId || workspace?.cover?.mediaId) : workspace?.cover?.mediaId}
            fallbackBackdropMediaId={workspace?.cover?.mediaId}
            backdropOpacity={workspace?.backdropOpacity ?? 75}
            client={client}
          >
            {workspaceBody}
          </DesktopWorkspaceShell>
        </Suspense>
      ) : (
        <WorkspaceShell {...shellProps}>
          {workspaceBody}
        </WorkspaceShell>
      )}
      {!dockScene && sceneSheetNode && <Dialog sidebar key={selectedWorkspace} label="Scene and changes" onClose={closeScene}>
        {sceneSheetNode}
      </Dialog>}
      {settingsDialog}
      {splashOverlay}
    </>;
  }
  return <>
    {viewMode.isDesktop ? (
      <Suspense fallback={<LaunchSplash status="Loading workspaces…" />}>
        <DesktopDashboard
          workspaces={workspaces}
          error={workspaceError || capabilityError || store.error}
          loading={workspacesLoading}
          onSelect={selectWorkspace}
          onRetry={retrySession}
          onSettings={openSettings}
          onOpenLibrary={() => setLibraryOpen(true)}
          onWorkspacesChanged={() => { refreshSessionAndWorkspaces().catch(() => {}); }}
          client={client}
        />
      </Suspense>
    ) : (
      <WorkspacePicker
        workspaces={workspaces}
        error={workspaceError || capabilityError || store.error}
        loading={workspacesLoading}
        onSelect={selectWorkspace}
        onRetry={retrySession}
        onSettings={openSettings}
        client={client}
      />
    )}
    {settingsDialog}
    {splashOverlay}
  </>;
}
