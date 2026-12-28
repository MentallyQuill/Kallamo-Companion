import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, PanelsTopLeft, SlidersHorizontal } from 'lucide-react';
import { WORKSPACE_AREA_META } from '../components/glyphs';
import { MediaImage } from '../components/MediaImage';
import { areaCapability } from '../features/workspace/area';
import type { createCompanionClient } from '../lib/api-client';
import { DesktopTitleBar } from './DesktopTitleBar';

const RAIL_WIDTH_KEY = 'kallamo.companion.desktopRoleplayWidth';
const RAIL_MIN = 288;
const RAIL_MAX = 480;
const RAIL_DEFAULT = 360;

function readRailWidth() {
  try {
    const raw = Number(localStorage.getItem(RAIL_WIDTH_KEY));
    if (Number.isFinite(raw) && raw >= RAIL_MIN && raw <= RAIL_MAX) return Math.round(raw);
  } catch { /* ignore */ }
  return RAIL_DEFAULT;
}

export function DesktopWorkspaceShell({
  previewing,
  workspaceId,
  workspaceTitle,
  area,
  experienceMode = 'standard',
  onAreaChange,
  onBack,
  children,
  onScene,
  onSettings,
  onOpenLibrary,
  capabilities,
  error,
  onRetry,
  connectionStatus = 'connected',
  sceneEnabled = true,
  sceneOpen = false,
  sidePanel,
  backdropMediaId,
  fallbackBackdropMediaId,
  backdropOpacity = 75,
  client,
}: {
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
  onOpenLibrary?: () => void;
  capabilities?: any;
  error?: any;
  onRetry?: () => void;
  connectionStatus?: 'connected' | 'reconnecting' | 'offline';
  sceneEnabled?: boolean;
  sceneOpen?: boolean;
  headerAction?: React.ReactNode;
  sidePanel?: React.ReactNode;
  backdropMediaId?: string | null;
  fallbackBackdropMediaId?: string | null;
  backdropOpacity?: number;
  client?: ReturnType<typeof createCompanionClient>;
}) {
  const [railWidth, setRailWidth] = useState(readRailWidth);
  const draggingRef = useRef(false);

  const startResize = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    draggingRef.current = true;
    const startX = event.clientX;
    const startWidth = railWidth;
    const onMove = (moveEvent: PointerEvent) => {
      if (!draggingRef.current) return;
      const next = Math.max(RAIL_MIN, Math.min(RAIL_MAX, Math.round(startWidth + (startX - moveEvent.clientX))));
      setRailWidth(next);
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  }, [railWidth]);

  useEffect(() => {
    if (draggingRef.current) return;
    try { localStorage.setItem(RAIL_WIDTH_KEY, String(railWidth)); } catch { /* ignore */ }
  }, [railWidth]);

  const primaryTabs = WORKSPACE_AREA_META.filter(item =>
    item.group === 'primary' && (item.id !== 'roleplay' || experienceMode === 'roleplay' || area === 'roleplay'),
  );
  const configCap = capabilities?.areas?.configuration || areaCapability('configuration');
  const hasBackdrop = Boolean(client && (backdropMediaId || fallbackBackdropMediaId));
  const veilOpacity = Math.max(0.2, Math.min(0.96, (area === 'memory' ? 75 : backdropOpacity) / 100));
  const showSceneToggle = !sidePanel && sceneEnabled && area === 'roleplay';

  return (
    <main className={`workspace-frame ws-page relative flex min-h-0 flex-col overflow-hidden bg-surface-canvas text-text-primary ${hasBackdrop ? 'has-backdrop' : ''}`}>
      <DesktopTitleBar onHome={onBack} onOpenLibrary={onOpenLibrary} onSettings={onSettings} />

      {hasBackdrop && client && (
        <>
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
            <MediaImage
              key={backdropMediaId || fallbackBackdropMediaId}
              mediaId={backdropMediaId || fallbackBackdropMediaId!}
              fallbackMediaId={backdropMediaId ? fallbackBackdropMediaId || undefined : undefined}
              client={client}
              alt=""
              className="size-full object-cover"
            />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 bg-surface-canvas"
            style={{ opacity: veilOpacity }}
          />
        </>
      )}

      {/* Official Kallamo desktop workspace header (exact match to ChatWorkspaceView.jsx:1263):
          top 40px runs cleanly under DesktopTitleBar; bottom 56px holds Back + plain title,
          the single centered expanding area pill bar, and Configuration on the right. */}
      <div
        inert={previewing}
        className="ws-head relative z-10 h-24 shrink-0 overflow-x-auto border-b border-gray-800/80 bg-surface-canvas/80 pt-10 backdrop-blur-md"
      >
        <div className="flex h-full min-w-max items-center justify-between gap-4 px-4 lg:w-full lg:min-w-0 lg:px-6">
          <div className="mr-2 flex min-w-0 flex-1 items-center gap-2">
            <button
              type="button"
              aria-label="Back to workspaces"
              title="Back to workspaces"
              onClick={onBack}
              className="mr-1 shrink-0 rounded-md p-1.5 text-gray-400 transition-colors hover:bg-tint/10 hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
            >
              <ArrowLeft className="h-[1.125rem] w-[1.125rem]" />
            </button>
            <h1 className="min-w-0 truncate text-sm font-semibold text-text-primary" title={workspaceTitle || workspaceId}>
              {workspaceTitle || workspaceId}
            </h1>
          </div>

          <nav
            aria-label="Workspace areas"
            className="ws-well z-10 flex min-w-0 shrink-0 items-center gap-0.5 rounded-lg border border-border-subtle bg-surface-input/80 p-1 select-none"
          >
            {primaryTabs.map(item => {
              const Icon = item.icon;
              const active = area === item.id;
              const cap = capabilities?.areas?.[item.id] || areaCapability(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  aria-label={item.label}
                  disabled={cap === 'unsupported'}
                  onClick={() => onAreaChange(item.id)}
                  className={`group inline-flex h-8 shrink-0 items-center overflow-hidden rounded-md text-xs font-semibold transition-[max-width,padding,background-color,color,box-shadow] duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-40 ${
                    active
                      ? 'max-w-36 bg-accent px-3 text-on-accent shadow-sm'
                      : 'max-w-8 px-2 text-text-muted hover:max-w-36 hover:bg-tint/5 hover:px-3 hover:text-text-primary focus-visible:max-w-36 focus-visible:px-3'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span
                    className={`whitespace-nowrap transition-[max-width,margin,opacity] duration-300 ease-out ${
                      active
                        ? 'ml-1.5 max-w-24 opacity-100'
                        : 'ml-0 max-w-0 opacity-0 group-hover:ml-1.5 group-hover:max-w-24 group-hover:opacity-100 group-focus-visible:ml-1.5 group-focus-visible:max-w-24 group-focus-visible:opacity-100'
                    }`}
                  >
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="ml-2 flex flex-1 shrink-0 items-center justify-end gap-1">
            {showSceneToggle && (
              <button
                type="button"
                aria-label="Scene / changes"
                aria-pressed={sceneOpen}
                onClick={onScene}
                className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                  sceneOpen
                    ? 'bg-accent/10 text-accent'
                    : 'text-text-muted hover:bg-tint/5 hover:text-text-primary'
                }`}
              >
                <PanelsTopLeft className="h-4 w-4" />
                <span>Scene</span>
              </button>
            )}
            <button
              type="button"
              aria-current={area === 'configuration' ? 'page' : undefined}
              disabled={configCap === 'unsupported'}
              onClick={() => onAreaChange('configuration')}
              className={`inline-flex min-h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-40 ${
                area === 'configuration'
                  ? 'bg-accent/10 text-accent'
                  : 'text-text-muted hover:bg-tint/5 hover:text-text-primary'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Configuration</span>
            </button>
          </div>
        </div>
      </div>

      {connectionStatus !== 'connected' && (
        <div role="status" className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-status-warning/30 bg-surface-panel/90 px-6 py-1.5 text-xs text-status-warning">
          <span>{connectionStatus === 'offline' ? 'Connection to desktop Kallamo paused.' : 'Reconnecting to desktop Kallamo…'}</span>
          {onRetry && <button type="button" onClick={onRetry} className="font-semibold text-accent hover:underline">Retry</button>}
        </div>
      )}

      {error && (
        <div role="alert" className="relative z-10 mx-6 mt-3 flex shrink-0 items-center justify-between gap-3 rounded-control border border-status-warning/40 bg-status-warning/10 px-4 py-2 text-xs text-text-secondary">
          <span className="min-w-0 truncate">{error.message || 'Could not reach desktop Kallamo.'}</span>
          {onRetry && <button type="button" onClick={onRetry} className="shrink-0 font-semibold text-accent hover:underline">Retry</button>}
        </div>
      )}

      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          {children}
        </div>
        {sidePanel && (
          <aside
            aria-label="Scene and changes"
            style={{ width: `${railWidth}px` }}
            className="glass-rail glass-dense relative flex min-h-0 shrink-0 flex-col border-l border-border-subtle"
          >
            <div
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize roleplay panel"
              onPointerDown={startResize}
              className="group absolute inset-y-0 -left-1.5 z-20 w-3 cursor-col-resize"
            >
              <div className="mx-auto h-full w-px bg-transparent transition-colors group-hover:bg-accent/60" />
            </div>
            {sidePanel}
          </aside>
        )}
      </div>
    </main>
  );
}
