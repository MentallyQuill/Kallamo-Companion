import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, BookOpen, Clock, Download, Drama, LibraryBig, MapPin, MessageSquare,
  MoreHorizontal, Pencil, Pin, PinOff, Plus, Search, Settings, Trash2, Users, X,
} from 'lucide-react';
import { AnchoredMenu } from '../components/AnchoredMenu';
import { Dialog } from '../components/Dialog';
import { WorldbuildGlyph, WritingGlyph } from '../components/glyphs';
import { KallamoLogo } from '../components/KallamoLogo';
import { MediaImage } from '../components/MediaImage';
import { ContourCover } from '../features/workspaces/ContourCover';
import type { createCompanionClient } from '../lib/api-client';
import { useInstallPrompt } from '../lib/install-prompt';
import { DesktopTitleBar } from './DesktopTitleBar';

type Client = ReturnType<typeof createCompanionClient>;
export type DesktopWorkspace = {
  id: string;
  title: string;
  description?: string;
  cover?: { mediaId?: string } | null;
  experienceMode?: string;
  updatedAt?: number | null;
  isPinned?: boolean;
  messageCount?: number;
  entityCount?: number;
  documentCount?: number;
  backdropOpacity?: number;
  roleplayScene?: {
    locationName?: string | null;
    backgroundMediaId?: string | null;
    time?: string | null;
    date?: string | null;
  } | null;
};

function timeAgo(timestamp: number | null | undefined, now: number) {
  if (!timestamp) return '';
  const minutes = Math.round((now - timestamp) / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: new Date(timestamp).getFullYear() === new Date(now).getFullYear() ? undefined : 'numeric',
  });
}

function plural(count: number, word: string, pluralWord = `${word}s`) {
  return `${count.toLocaleString()} ${count === 1 ? word : pluralWord}`;
}

function CoverMedia({ workspace, client, banner = false }: { workspace: DesktopWorkspace; client?: Client; banner?: boolean }) {
  const scene = workspace.experienceMode === 'roleplay' ? workspace.roleplayScene?.backgroundMediaId : null;
  const cover = workspace.cover?.mediaId;
  const fallback = <ContourCover title={workspace.title} banner={banner} />;
  if (!client || (!scene && !cover)) return fallback;
  return (
    <MediaImage
      key={scene || cover}
      mediaId={scene || cover!}
      fallbackMediaId={scene ? cover : undefined}
      client={client}
      alt=""
      className="absolute inset-0 size-full object-cover object-[center_40%]"
      fallback={fallback}
    />
  );
}

function RoleplayChip() {
  return (
    <span className="inline-flex h-6 items-center gap-1 rounded-full border border-roleplay/45 bg-roleplay-soft/65 px-2.5 text-xs font-semibold text-roleplay-text backdrop-blur-md">
      <Drama size={13} aria-hidden="true" />
      Roleplay
    </span>
  );
}

function DesktopWorkspaceCard({
  workspace,
  client,
  now,
  onOpen,
  onTogglePin,
  onEdit,
  onDelete,
}: {
  workspace: DesktopWorkspace;
  client?: Client;
  now: number;
  onOpen: (workspaceId: string) => void;
  onTogglePin: (workspace: DesktopWorkspace) => void;
  onEdit: (workspace: DesktopWorkspace) => void;
  onDelete: (workspace: DesktopWorkspace) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLButtonElement | null>(null);
  const roleplay = workspace.experienceMode === 'roleplay';
  const scene = roleplay ? workspace.roleplayScene : null;
  const hasScene = Boolean(scene && (scene.locationName || scene.time));
  const messages = workspace.messageCount ? plural(workspace.messageCount, 'message') : 'No messages yet';
  const updated = timeAgo(workspace.updatedAt, now);

  return (
    <div className="group relative h-56">
      <button
        type="button"
        onClick={() => onOpen(workspace.id)}
        className={`peer absolute inset-0 overflow-hidden rounded-2xl border bg-surface-panel text-left shadow-[0_10px_24px_color-mix(in_srgb,var(--theme-shade)_25%,transparent)] transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-[3px] hover:border-border-default hover:shadow-[0_22px_40px_color-mix(in_srgb,var(--theme-shade)_45%,transparent)] focus-visible:ring-2 focus-visible:ring-accent/50 ${
          menuOpen ? 'border-border-default' : 'border-border-subtle'
        }`}
      >
        <span aria-hidden="true" className="absolute inset-0 overflow-hidden rounded-[calc(1rem-1px)] [transform:translateZ(0)]">
          <span className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.06]">
            <CoverMedia workspace={workspace} client={client} />
            {hasScene && <span className="absolute inset-x-0 top-0 h-24 bg-linear-to-b from-scrim/70 to-transparent" />}
            <span className="absolute inset-0 bg-linear-to-t from-scrim/96 from-[8%] via-scrim/55 via-[48%] to-transparent to-[78%]" />
          </span>
        </span>
        {(workspace.isPinned || roleplay) && (
          <span className="absolute top-3 right-12 left-3 flex flex-col items-start gap-2">
            <span className="flex flex-wrap gap-1.5">
              {workspace.isPinned && (
                <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-tint/10 bg-surface-canvas/55 px-2.5 text-xs font-medium text-text-secondary backdrop-blur-md">
                  <Pin size={12} aria-hidden="true" className="text-accent" />
                  Pinned
                </span>
              )}
              {roleplay && <RoleplayChip />}
            </span>
            {hasScene && (
              <span className="flex max-w-full min-w-0 items-center gap-3 pl-0.5 text-xs font-medium text-text-primary [text-shadow:0_1px_3px_color-mix(in_srgb,var(--theme-shade)_85%,transparent)]">
                {scene?.locationName && (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <MapPin size={12} className="shrink-0 text-entity-location" aria-hidden="true" />
                    <span className="truncate">{scene.locationName}</span>
                  </span>
                )}
                {scene?.time && (
                  <span className="flex shrink-0 items-center gap-1 tabular-nums">
                    <Clock size={12} className="shrink-0 text-text-secondary" aria-hidden="true" />
                    {scene.time}
                  </span>
                )}
              </span>
            )}
          </span>
        )}
        <span className="absolute inset-x-4 bottom-3.5 flex flex-col gap-1.5">
          <span className="truncate text-[1.0625rem] leading-tight font-bold text-text-primary">{workspace.title}</span>
          <span className="truncate text-xs font-semibold text-accent tabular-nums">
            {messages}{updated ? ` · ${updated}` : ''}
          </span>
        </span>
      </button>

      <button
        ref={menuRef}
        type="button"
        aria-label={`Options for ${workspace.title}`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(open => !open)}
        className={`absolute top-2.5 right-2.5 inline-flex size-8 items-center justify-center rounded-lg border border-tint/10 bg-surface-canvas/60 text-text-secondary backdrop-blur-md transition-opacity hover:text-text-primary focus-visible:opacity-100 ${
          menuOpen ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <MoreHorizontal size={16} aria-hidden="true" />
      </button>

      {menuOpen && (
        <AnchoredMenu anchor={menuRef} menuLabel={`${workspace.title} options`} close={() => setMenuOpen(false)} compact>
          <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onTogglePin(workspace); }}
            className="flex min-h-10 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
            {workspace.isPinned ? <PinOff size={14} /> : <Pin size={14} />}
            {workspace.isPinned ? 'Unpin' : 'Pin to top'}
          </button>
          <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onEdit(workspace); }}
            className="flex min-h-10 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
            <Pencil size={14} />
            Edit workspace
          </button>
          <div className="my-1 border-t border-border-subtle" />
          <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onDelete(workspace); }}
            className="flex min-h-10 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-status-danger hover:bg-surface-danger">
            <Trash2 size={14} />
            Delete workspace
          </button>
        </AnchoredMenu>
      )}
    </div>
  );
}

export function DesktopDashboard({
  workspaces = [],
  error,
  loading = false,
  onSelect,
  onRetry,
  onSettings,
  onOpenLibrary,
  onWorkspacesChanged,
  client,
}: {
  workspaces: DesktopWorkspace[];
  error?: { code?: string; message?: string; current?: { workspaceId?: string } };
  loading?: boolean;
  onSelect: (workspaceId: string, area?: 'chat' | 'roleplay' | 'writing' | 'worldbuild') => void;
  onRetry?: () => void;
  onSettings?: () => void;
  onOpenLibrary?: () => void;
  onWorkspacesChanged?: () => void | Promise<void>;
  client?: Client;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<'Recent' | 'Name'>('Recent');
  const [now, setNow] = useState(Date.now);
  const installState = useInstallPrompt();
  const [installDismissed, setInstallDismissed] = useState(() => {
    try { return typeof sessionStorage !== 'undefined' && sessionStorage.getItem('kallamo.install.dismissed') === '1'; }
    catch { return false; }
  });

  // Create / Edit / Delete dialogs
  const [editor, setEditor] = useState<{ mode: 'create' | 'edit'; workspace?: DesktopWorkspace } | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [modeDraft, setModeDraft] = useState<'standard' | 'roleplay'>('roleplay');
  const [confirmDelete, setConfirmDelete] = useState<DesktopWorkspace | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      event.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const needle = query.trim().toLowerCase();
  const { featured, cards } = useMemo(() => {
    const matches = workspaces.filter(ws =>
      !needle
      || ws.title.toLowerCase().includes(needle)
      || ws.id.toLowerCase().includes(needle)
      || (ws.description || '').toLowerCase().includes(needle)
      || (ws.roleplayScene?.locationName || '').toLowerCase().includes(needle),
    );
    const hero = !needle && sort === 'Recent' ? matches[0] : undefined;
    const rest = hero ? matches.slice(1) : [...matches];
    const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true });
    rest.sort((a, b) => Number(!!b.isPinned) - Number(!!a.isPinned) || (sort === 'Name' ? collator.compare(a.title, b.title) : 0));
    return { featured: hero, cards: rest };
  }, [workspaces, needle, sort]);

  const openCreate = () => {
    setActionError('');
    setTitleDraft('');
    setDescDraft('');
    setModeDraft('roleplay');
    setEditor({ mode: 'create' });
  };

  const openEdit = (ws: DesktopWorkspace) => {
    setActionError('');
    setTitleDraft(ws.title);
    setDescDraft(ws.description || '');
    setModeDraft(ws.experienceMode === 'roleplay' ? 'roleplay' : 'standard');
    setEditor({ mode: 'edit', workspace: ws });
  };

  async function saveEditor(event: React.FormEvent) {
    event.preventDefault();
    if (!client || busy || !titleDraft.trim()) return;
    setBusy(true);
    setActionError('');
    try {
      if (editor?.mode === 'create') {
        const created = await client.createWorkspace({
          title: titleDraft.trim(),
          description: descDraft.trim(),
          experienceMode: modeDraft,
        });
        setEditor(null);
        await onWorkspacesChanged?.();
        if (created?.id) onSelect(created.id);
      } else if (editor?.workspace) {
        await client.updateWorkspace(editor.workspace.id, {
          title: titleDraft.trim(),
          description: descDraft.trim(),
          experienceMode: modeDraft,
        });
        setEditor(null);
        await onWorkspacesChanged?.();
      }
    } catch (err: any) {
      setActionError(err?.message || 'Could not save workspace.');
    } finally {
      setBusy(false);
    }
  }

  async function togglePin(ws: DesktopWorkspace) {
    if (!client || busy) return;
    setBusy(true);
    try {
      await client.updateWorkspace(ws.id, { isPinned: !ws.isPinned });
      await onWorkspacesChanged?.();
    } catch (err: any) {
      setActionError(err?.message || 'Could not update pin state.');
    } finally {
      setBusy(false);
    }
  }

  async function performDelete() {
    if (!client || !confirmDelete || busy) return;
    setBusy(true);
    setActionError('');
    try {
      await client.deleteWorkspace(confirmDelete.id);
      setConfirmDelete(null);
      await onWorkspacesChanged?.();
    } catch (err: any) {
      setActionError(err?.message || 'Could not delete workspace.');
    } finally {
      setBusy(false);
    }
  }

  const count = cards.length + Number(!!featured);

  return (
    <main className={`workspace-frame relative flex min-h-0 flex-col overflow-hidden text-text-primary ${featured ? 'bg-surface-canvas' : 'ws-page'}`}>
      <DesktopTitleBar onOpenLibrary={onOpenLibrary} onSettings={onSettings} />

      <div ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {/* Continue Hero — 1:1 match to official Kallamo's ContinueHero.jsx */}
        {featured && (
          <section className="relative h-[30rem] shrink-0 overflow-hidden">
            <CoverMedia workspace={featured} client={client} banner />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(90deg,color-mix(in_srgb,var(--theme-scrim)_94%,transparent)_0%,color-mix(in_srgb,var(--theme-scrim)_80%,transparent)_34%,color-mix(in_srgb,var(--theme-scrim)_30%,transparent)_66%,color-mix(in_srgb,var(--theme-scrim)_8%,transparent)_100%)]"
            />
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-[8.75rem] bg-gradient-to-b from-scrim/70 to-transparent" />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[11.25rem] bg-gradient-to-b from-transparent to-surface-canvas" />

            <div className="relative mx-auto flex h-full w-full max-w-[75rem] flex-col gap-4 px-8 pt-24 pb-10">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-text-secondary">
                  {featured.updatedAt ? `Last opened ${timeAgo(featured.updatedAt, now).toLowerCase()}` : 'Recent workspace'}
                </span>
                {featured.experienceMode === 'roleplay' && <RoleplayChip />}
                {featured.isPinned && (
                  <span className="inline-flex h-6 items-center gap-1 rounded-full border border-tint/10 bg-surface-canvas/45 px-2.5 text-xs font-medium text-text-secondary backdrop-blur-md">
                    <Pin size={12} className="text-accent" aria-hidden="true" />
                    Pinned
                  </span>
                )}
              </div>

              <h1 className="line-clamp-2 min-w-0 shrink-0 break-words pb-1 text-[3.5rem] leading-[1.1] font-extrabold tracking-[-0.03em] text-text-primary">
                {featured.title}
              </h1>

              {featured.experienceMode === 'roleplay' && (featured.roleplayScene?.locationName || featured.roleplayScene?.time) && (
                <div className="flex flex-wrap items-center gap-2">
                  {featured.roleplayScene?.locationName && (
                    <span className="inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-[0.625rem] border border-tint/[0.14] bg-scrim/55 px-3 text-[0.8125rem] font-semibold text-text-primary backdrop-blur-md">
                      <MapPin className="h-[0.9375rem] w-[0.9375rem] shrink-0 text-entity-location" aria-hidden="true" />
                      <span className="max-w-[16rem] truncate">{featured.roleplayScene.locationName}</span>
                    </span>
                  )}
                  {featured.roleplayScene?.time && (
                    <span className="inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-[0.625rem] border border-tint/[0.14] bg-scrim/55 px-3 text-[0.8125rem] font-semibold text-text-primary backdrop-blur-md tabular-nums">
                      <Clock className="h-[0.9375rem] w-[0.9375rem] shrink-0 text-text-secondary" aria-hidden="true" />
                      {featured.roleplayScene.time}
                      {featured.roleplayScene.date && <span className="font-medium text-text-muted">· {featured.roleplayScene.date}</span>}
                    </span>
                  )}
                </div>
              )}

              {featured.description && (
                <p className="line-clamp-4 max-w-[40rem] shrink-0 text-sm leading-relaxed text-text-secondary">
                  {featured.description}
                </p>
              )}

              <span className="flex-1" />

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  aria-label={`Continue ${featured.title}`}
                  onClick={() => onSelect(featured.id)}
                  className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-on-accent shadow-sm transition-[filter,transform] hover:brightness-110 active:scale-[0.98]"
                >
                  Continue
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onSelect(featured.id, 'worldbuild')}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-tint/10 bg-tint/[0.06] px-4 text-sm font-semibold text-text-primary backdrop-blur-md transition-colors hover:bg-tint/[0.1]"
                >
                  <WorldbuildGlyph size={17} />
                  Worldbuild
                </button>
                <button
                  type="button"
                  onClick={() => onSelect(featured.id, 'writing')}
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-tint/10 bg-tint/[0.06] px-4 text-sm font-semibold text-text-primary backdrop-blur-md transition-colors hover:bg-tint/[0.1]"
                >
                  <WritingGlyph size={17} />
                  Writing Desk
                </button>
                <div className="ml-4 flex flex-wrap items-center gap-4 text-xs text-text-secondary tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquare className="h-3.5 w-3.5 text-text-subtle" aria-hidden="true" />
                    {plural(featured.messageCount || 0, 'message')}
                  </span>
                  {featured.entityCount != null && (
                    <span className="inline-flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5 text-text-subtle" aria-hidden="true" />
                      {plural(featured.entityCount, 'entity', 'entities')}
                    </span>
                  )}
                  {featured.documentCount != null && (
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-text-subtle" aria-hidden="true" />
                      {plural(featured.documentCount, 'document')}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        <div className={`mx-auto flex w-full max-w-[75rem] flex-col gap-5 px-8 pb-24 ${featured ? 'pt-10' : 'pt-[4.75rem]'}`}>
          {installState.canPrompt && !installDismissed && (
            <div className="flex items-center gap-3 rounded-card border border-accent/35 bg-accent/10 px-4 py-2.5 text-xs">
              <Download size={16} aria-hidden="true" className="shrink-0 text-accent" />
              <span className="min-w-0 flex-1 text-text-primary">Install Kallamo Companion as a standalone desktop window without tabs or the address bar.</span>
              <button type="button" disabled={installState.installing} onClick={() => void installState.install()}
                className="min-h-8 shrink-0 rounded-control bg-accent px-3 font-semibold text-on-accent">Install</button>
              <button type="button" aria-label="Dismiss install banner" onClick={() => {
                setInstallDismissed(true);
                try { sessionStorage.setItem('kallamo.install.dismissed', '1'); } catch { /* ignore */ }
              }} className="grid size-8 shrink-0 place-items-center text-text-muted hover:text-text-primary"><X size={15} /></button>
            </div>
          )}

          {(error || actionError) && (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-control border border-status-warning/40 bg-status-warning/10 p-3.5 text-sm text-text-secondary">
              <p>{actionError || (error?.code === 'session_conflict' ? 'A newer session is available. Reload it before selecting another workspace.' : error?.message || 'Workspaces could not be loaded.')}</p>
              {onRetry && !actionError && <button type="button" onClick={onRetry} className="min-h-8 shrink-0 rounded-control px-3 font-semibold text-accent">Reload</button>}
            </div>
          )}

          {/* Toolbar above workspace grid — exact match to DashboardView.jsx:132-154 */}
          <header className="flex flex-wrap items-center gap-3">
            <h2 className="text-2xl font-extrabold tracking-[-0.02em] text-text-primary">Workspaces</h2>
            <span aria-live="polite" className="caption text-[0.8125rem] tabular-nums">
              {needle ? `${count} / ${workspaces.length}` : count}
            </span>
            <span className="flex-1" />
            <div className="relative w-60">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 z-10 h-3.5 w-3.5 -translate-y-1/2 text-text-subtle" />
              <input
                ref={searchRef}
                aria-label="Search workspaces"
                placeholder="Search workspaces"
                autoComplete="off"
                value={query}
                onChange={e => setQuery(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Escape') { setQuery(''); searchRef.current?.focus(); }
                }}
                className="h-9 w-full rounded-[0.625rem] border border-border-default bg-surface-inset/55 pr-8 pl-9 text-sm text-text-secondary placeholder:text-text-subtle focus:border-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/30"
              />
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => { setQuery(''); searchRef.current?.focus(); }}
                  className="absolute inset-y-0 right-0 grid w-8 place-items-center text-text-muted hover:text-text-primary"><X size={14} /></button>
              )}
            </div>
            <div role="group" aria-label="Sort workspaces" className="flex h-9 shrink-0 rounded-[0.625rem] border border-border-subtle bg-surface-input p-0.5">
              {(['Recent', 'Name'] as const).map(option => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={sort === option}
                  onClick={() => setSort(option)}
                  className="rounded-[0.45rem] px-3 text-xs font-semibold text-text-muted transition-colors hover:text-text-primary aria-pressed:bg-accent/15 aria-pressed:text-accent"
                >
                  {option}
                </button>
              ))}
            </div>
            <span aria-hidden="true" className="mx-1 h-[1.375rem] w-px bg-tint/10" />
            {onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="inline-flex h-9 items-center gap-2 rounded-[0.625rem] border border-border-default bg-surface-panel/70 px-3.5 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
              >
                <LibraryBig className="h-3.5 w-3.5" aria-hidden="true" />
                Library
              </button>
            )}
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex h-9 items-center gap-1.5 rounded-[0.625rem] bg-accent/90 px-3.5 text-xs font-semibold text-on-accent shadow-[0_0.375rem_1.125rem_-0.5rem] shadow-accent/50 transition-colors hover:bg-accent"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
              New workspace
            </button>
          </header>

          {loading && !count ? (
            <div className="flex flex-col items-center py-20 text-center">
              <KallamoLogo size={42} aria-hidden="true" />
              <p role="status" className="mt-4 text-xs font-medium tracking-wide text-text-muted">Loading workspaces…</p>
            </div>
          ) : !count && needle ? (
            <div className="rounded-2xl border border-border-subtle bg-surface-panel py-12 text-center text-sm text-text-muted">
              <p>No matching workspaces</p>
              <button type="button" onClick={() => setQuery('')} className="mt-2 min-h-10 px-4 font-semibold text-accent">Show all workspaces</button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {cards.map(ws => (
                <DesktopWorkspaceCard
                  key={ws.id}
                  workspace={ws}
                  client={client}
                  now={now}
                  onOpen={id => onSelect(id)}
                  onTogglePin={togglePin}
                  onEdit={openEdit}
                  onDelete={setConfirmDelete}
                />
              ))}
              {!needle && (
                <button
                  type="button"
                  onClick={openCreate}
                  className="group flex h-56 flex-col items-center justify-center gap-3 rounded-2xl border-[1.5px] border-dashed border-accent/35 bg-accent/[0.05] p-6 text-center text-text-secondary transition-colors hover:border-accent/60 hover:bg-accent/[0.09]"
                >
                  <span className="inline-flex size-11 items-center justify-center rounded-[0.875rem] bg-accent/90 text-on-accent shadow-[0_0.375rem_1.125rem_-0.5rem] shadow-accent/50 transition-colors group-hover:bg-accent">
                    <Plus size={20} aria-hidden="true" />
                  </span>
                  <span className="text-sm font-semibold text-accent">New workspace</span>
                  <span className="caption max-w-[13rem]">A story with its own chat, world, memory and writing.</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {editor && (
        <Dialog placement="center" label={editor.mode === 'create' ? 'New workspace' : 'Edit workspace'} onClose={() => !busy && setEditor(null)} className="surface-rail max-w-lg border border-border-default p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-text-primary">{editor.mode === 'create' ? 'New workspace' : 'Edit workspace'}</h2>
            <button type="button" aria-label="Close" onClick={() => !busy && setEditor(null)} className="grid size-9 place-items-center rounded-control text-text-muted hover:bg-tint/5"><X size={18} /></button>
          </div>
          <form onSubmit={saveEditor} className="space-y-4">
            <label className="block">
              <span className="eyebrow mb-1.5 block">Title</span>
              <input
                type="text"
                autoFocus
                required
                maxLength={200}
                value={titleDraft}
                onChange={e => setTitleDraft(e.target.value)}
                placeholder="The Last Train Home"
                className="field-input h-10 px-3 text-sm"
              />
            </label>
            <label className="block">
              <span className="eyebrow mb-1.5 block">Description (optional)</span>
              <textarea
                rows={3}
                maxLength={2000}
                value={descDraft}
                onChange={e => setDescDraft(e.target.value)}
                placeholder="Premise, setting, or notes shown on the dashboard banner…"
                className="field-input px-3 py-2 text-sm"
              />
            </label>
            <div>
              <span className="eyebrow mb-1.5 block">Experience mode</span>
              <div role="group" aria-label="Workspace experience mode" className="grid grid-cols-2 gap-2">
                {([
                  { id: 'roleplay', label: 'Roleplay', desc: 'Scene state, turn tracking & world rules' },
                  { id: 'standard', label: 'Standard', desc: 'Clean chat, writing & knowledge base' },
                ] as const).map(opt => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={modeDraft === opt.id}
                    onClick={() => setModeDraft(opt.id)}
                    className={`rounded-card border p-3 text-left transition-colors ${
                      modeDraft === opt.id ? 'border-accent/60 bg-accent/10 text-text-primary' : 'border-border-subtle bg-surface-input text-text-secondary hover:border-border-default'
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="mt-0.5 text-[0.6875rem] text-text-muted">{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>
            {actionError && <p role="alert" className="text-xs text-status-danger">{actionError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" disabled={busy} onClick={() => setEditor(null)} className="min-h-10 rounded-control px-4 text-xs font-semibold text-text-secondary hover:bg-tint/5">Cancel</button>
              <button type="submit" disabled={busy || !titleDraft.trim()} className="min-h-10 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-45">
                {busy ? 'Saving…' : editor.mode === 'create' ? 'Create workspace' : 'Save changes'}
              </button>
            </div>
          </form>
        </Dialog>
      )}

      {confirmDelete && (
        <Dialog placement="center" label="Delete workspace" onClose={() => !busy && setConfirmDelete(null)} className="surface-rail max-w-md border border-border-default p-5">
          <h2 className="text-base font-bold text-text-primary">Delete “{confirmDelete.title}”?</h2>
          <p className="mt-2 text-sm text-text-muted">This permanently deletes the workspace, its messages, writing chapters, worldbuild entries, and memory. This cannot be undone.</p>
          {actionError && <p role="alert" className="mt-2 text-xs text-status-danger">{actionError}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" disabled={busy} onClick={() => setConfirmDelete(null)} className="min-h-10 rounded-control px-4 text-xs font-semibold text-text-secondary hover:bg-tint/5">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void performDelete()} className="min-h-10 rounded-control bg-danger-solid px-4 text-xs font-semibold text-on-danger disabled:opacity-45">
              {busy ? 'Deleting…' : 'Delete permanently'}
            </button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
