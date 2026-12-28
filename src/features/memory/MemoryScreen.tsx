import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, BookMarked, Download, FileText, History, MoreHorizontal, Plus, Search, Sparkles, StickyNote, Trash2, Upload, X,
} from 'lucide-react';
import { AnchoredMenu } from '../../components/AnchoredMenu';
import { Dialog } from '../../components/Dialog';
import { MessageMarkdown } from '../chat/MessageMarkdown';
import { downloadBase64File, fileToBase64 } from '../../lib/file-transfer';
import { useOverlayBack } from '../../lib/use-overlay-back';

type ModeFilter = 'all' | 'always' | 'searchable' | 'history';

function ModeBadge({ mode }: { mode: string }) {
  const styles: Record<string, string> = {
    always: 'border-mode-always/35 bg-mode-always/12 text-mode-always',
    searchable: 'border-mode-searchable/35 bg-mode-searchable/12 text-mode-searchable',
    history: 'border-mode-history/35 bg-mode-history/12 text-mode-history',
    file: 'border-mode-searchable/35 bg-mode-searchable/12 text-mode-searchable',
  };
  const label = mode === 'always' ? 'Always on' : mode === 'searchable' ? 'Searchable' : mode === 'history' ? 'History' : 'File';
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[0.6875rem] font-semibold ${styles[mode] || styles.searchable}`}>{label}</span>;
}

export function MemoryScreen({
  client, workspaceId, experienceMode, recallOpen = false, onRecallClose, refreshKey = 0,
}: {
  client: any;
  workspaceId: string;
  experienceMode: 'standard' | 'roleplay';
  recallOpen?: boolean;
  onRecallClose?: () => void;
  refreshKey?: number;
}) {
  const [memory, setMemory] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ModeFilter>('all');
  const [historyThread, setHistoryThread] = useState<'all' | 'roleplay' | 'chat'>('all');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  // Drill-down states
  const [editingNote, setEditingNote] = useState<any | null>(null); // null | { isNew: true } | note
  const [viewingFile, setViewingFile] = useState<string | null>(null);
  const [chunks, setChunks] = useState<any[]>([]);
  const [chunksLoading, setChunksLoading] = useState(false);
  const [editingChunk, setEditingChunk] = useState<any | null>(null);
  const [chunkText, setChunkText] = useState('');

  const [viewingSummary, setViewingSummary] = useState<any | null>(null);
  const [summaryTab, setSummaryTab] = useState<'recap' | 'transcript'>('recap');
  const [renamingSummary, setRenamingSummary] = useState(false);
  const [summaryTitleDraft, setSummaryTitleDraft] = useState('');

  // Note editor form state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [noteMode, setNoteMode] = useState<'always' | 'searchable'>('always');
  const [noteKeywords, setNoteKeywords] = useState('');

  // Anchored menu state
  const [menuItem, setMenuItem] = useState<any | null>(null);
  const menuAnchorRef = useRef<HTMLButtonElement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<any | null>(null);

  // Recall search state
  const [recallQuery, setRecallQuery] = useState('');
  const [recallProfile, setRecallProfile] = useState('');
  const [recallResults, setRecallResults] = useState<any[] | null>(null);
  const [recallBusy, setRecallBusy] = useState(false);

  useOverlayBack(Boolean(viewingFile || viewingSummary), () => {
    setViewingFile(null);
    setViewingSummary(null);
  });

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    try {
      const next = await client.getMemory(workspaceId, signal);
      if (!signal?.aborted) setMemory(next);
    } catch (err: any) {
      if (signal?.aborted || err?.name === 'AbortError') return;
      setError(err?.message || 'Could not load workspace memory.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [client, workspaceId]);

  useEffect(() => {
    setLoading(true);
    setViewingFile(null);
    setViewingSummary(null);
    setEditingNote(null);
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, workspaceId]);

  useEffect(() => {
    if (!refreshKey) return;
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [refreshKey, load]);

  function openNewNote() {
    setEditingNote({ isNew: true });
    setNoteTitle('');
    setNoteContent('');
    setNoteMode(filter === 'searchable' ? 'searchable' : 'always');
    setNoteKeywords('');
  }

  function openEditNote(item: any) {
    setEditingNote(item);
    setNoteTitle(item.title || '');
    setNoteContent(item.content || '');
    setNoteMode(item.mode === 'searchable' ? 'searchable' : 'always');
    setNoteKeywords((item.keywords || []).join(', '));
  }

  async function saveNote() {
    if (!noteContent.trim()) return;
    setBusy(true);
    setError(null);
    const keywords = noteKeywords.split(',').map(k => k.trim()).filter(Boolean);
    try {
      const payload = { title: noteTitle.trim(), content: noteContent, mode: noteMode, keywords };
      const res = editingNote?.isNew
        ? await client.createMemoryNote(workspaceId, payload)
        : await client.updateMemoryNote(workspaceId, editingNote.id, payload);
      if (res?.memory) setMemory(res.memory);
      else await load();
      setEditingNote(null);
    } catch (err: any) {
      setError(err?.message || 'Could not save memory note.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleEnabled(item: any) {
    setBusy(true);
    setError(null);
    try {
      const res = item.kind === 'note'
        ? await client.updateMemoryNote(workspaceId, item.id, { enabled: !item.enabled })
        : await client.updateMemoryFile(workspaceId, item.name, { enabled: !item.enabled });
      if (res?.memory) setMemory(res.memory);
      else await load();
    } catch (err: any) {
      setError(err?.message || 'Could not update item.');
    } finally {
      setBusy(false);
    }
  }

  async function switchMode(item: any) {
    setBusy(true);
    setError(null);
    try {
      const res = item.kind === 'note'
        ? await client.updateMemoryNote(workspaceId, item.id, { mode: item.mode === 'always' ? 'searchable' : 'always' })
        : await client.updateMemoryFile(workspaceId, item.name, { strategy: item.mode === 'always' ? 'rag_search' : 'constant' });
      if (res?.memory) setMemory(res.memory);
      else await load();
    } catch (err: any) {
      setError(err?.message || 'Could not change memory mode.');
    } finally {
      setBusy(false);
    }
  }

  async function openFileChunks(fileName: string) {
    setViewingFile(fileName);
    setChunksLoading(true);
    try {
      const res = await client.listMemoryFileChunks(workspaceId, fileName);
      setChunks(res?.chunks || []);
    } catch (err: any) {
      setError(err?.message || 'Could not load file chunks.');
    } finally {
      setChunksLoading(false);
    }
  }

  async function saveChunk() {
    if (!editingChunk || !chunkText.trim()) return;
    setBusy(true);
    try {
      const updated = await client.updateMemoryChunk(workspaceId, editingChunk.id, { text: chunkText });
      setChunks(prev => prev.map(c => c.id === editingChunk.id ? { ...c, ...updated } : c));
      setEditingChunk(null);
    } catch (err: any) {
      setError(err?.message || 'Could not save chunk.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteChunk(chunkId: string) {
    setBusy(true);
    try {
      await client.deleteMemoryChunk(workspaceId, chunkId);
      setChunks(prev => prev.filter(c => c.id !== chunkId));
      setEditingChunk(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not delete chunk.');
    } finally {
      setBusy(false);
    }
  }

  async function openSummary(summaryId: string) {
    setBusy(true);
    setSummaryTab('recap');
    setRenamingSummary(false);
    try {
      const detail = await client.getMemorySummary(workspaceId, summaryId);
      setViewingSummary(detail);
      setSummaryTitleDraft(detail.title || '');
    } catch (err: any) {
      setError(err?.message || 'Could not open archived summary.');
    } finally {
      setBusy(false);
    }
  }

  async function saveSummaryTitle() {
    if (!viewingSummary || !summaryTitleDraft.trim()) return;
    setBusy(true);
    try {
      const updated = await client.updateMemorySummary(workspaceId, viewingSummary.id, { title: summaryTitleDraft.trim() });
      setViewingSummary(updated);
      setRenamingSummary(false);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not rename summary.');
    } finally {
      setBusy(false);
    }
  }

  async function performDelete(item: any) {
    setBusy(true);
    setError(null);
    try {
      if (item.kind === 'note') await client.deleteMemoryNote(workspaceId, item.id);
      else if (item.kind === 'summary') {
        await client.deleteMemorySummary(workspaceId, item.id);
        if (viewingSummary?.id === item.id) setViewingSummary(null);
      } else if (item.kind === 'file') {
        await client.deleteFile(workspaceId, item.name);
      }
      setConfirmDelete(null);
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not delete item.');
    } finally {
      setBusy(false);
    }
  }

  async function runRecallSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!recallQuery.trim()) return;
    setRecallBusy(true);
    try {
      const res = await client.searchMemory(workspaceId, { query: recallQuery.trim(), profileId: recallProfile || null });
      setRecallResults(res?.results || []);
    } catch (err: any) {
      setError(err?.message || 'Retrieval test failed.');
    } finally {
      setRecallBusy(false);
    }
  }

  if (loading && !memory) {
    return <p role="status" className="p-4 text-sm text-text-muted">Loading memory…</p>;
  }

  // Drill-down: Searchable file chunks
  if (viewingFile) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b border-border-subtle px-3 py-2">
          <button type="button" aria-label="Back to memory" onClick={() => setViewingFile(null)} className="grid size-11 place-items-center rounded-control text-text-secondary"><ArrowLeft size={20} /></button>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-semibold text-text-primary">{viewingFile}</h2>
            <p className="text-xs text-text-muted">{chunks.length} searchable {chunks.length === 1 ? 'chunk' : 'chunks'}</p>
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {chunksLoading && <p role="status" className="text-sm text-text-muted">Loading chunks…</p>}
          {!chunksLoading && !chunks.length && <p className="text-sm text-text-muted">No searchable chunks indexed for this file yet.</p>}
          {chunks.map(chunk => (
            <button
              key={chunk.id}
              type="button"
              onClick={() => { setEditingChunk(chunk); setChunkText(chunk.text); }}
              className="block w-full rounded-card border border-border-subtle bg-surface-panel p-3.5 text-left hover:bg-surface-hover"
            >
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-text-muted">
                <span className="font-semibold text-text-secondary">Chunk {chunk.index}</span>
                {chunk.manuallyEdited && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[0.6875rem] font-semibold text-accent">Edited</span>}
              </div>
              <p className="line-clamp-4 whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">{chunk.text}</p>
            </button>
          ))}
        </div>
        {editingChunk && (
          <Dialog label={`Edit chunk ${editingChunk.index}`} onClose={() => setEditingChunk(null)} className="surface-rail border border-border-default p-4">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold">Chunk {editingChunk.index}</h3>
              <button type="button" aria-label="Close" onClick={() => setEditingChunk(null)} className="grid size-11 place-items-center"><X size={20} /></button>
            </div>
            <textarea rows={7} value={chunkText} onChange={e => setChunkText(e.target.value)} className="field-input px-3 py-2 font-mono text-[16px]" />
            <div className="mt-3 flex items-center justify-between gap-2">
              <button type="button" disabled={busy} onClick={() => void deleteChunk(editingChunk.id)} className="min-h-11 rounded-control border border-status-danger/40 px-3 text-xs font-semibold text-status-danger">Delete</button>
              <button type="button" disabled={busy || !chunkText.trim()} onClick={() => void saveChunk()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40">Save chunk</button>
            </div>
          </Dialog>
        )}
      </section>
    );
  }

  // Drill-down: History summary viewer
  if (viewingSummary) {
    return (
      <section className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center gap-2 border-b border-border-subtle px-3 py-2">
          <button type="button" aria-label="Back to memory" onClick={() => setViewingSummary(null)} className="grid size-11 place-items-center rounded-control text-text-secondary"><ArrowLeft size={20} /></button>
          <div className="min-w-0 flex-1">
            {renamingSummary ? (
              <div className="flex items-center gap-1.5">
                <input type="text" value={summaryTitleDraft} onChange={e => setSummaryTitleDraft(e.target.value)} className="field-input min-h-10 px-2.5 text-[16px]" />
                <button type="button" onClick={() => void saveSummaryTitle()} className="min-h-10 rounded-control bg-accent px-3 text-xs font-semibold text-on-accent">Save</button>
              </div>
            ) : (
              <>
                <h2 className="truncate text-sm font-semibold text-text-primary">{viewingSummary.title}</h2>
                <p className="text-xs text-text-muted">{viewingSummary.messageCount} messages · {viewingSummary.tokens.toLocaleString()} tok</p>
              </>
            )}
          </div>
          {!renamingSummary && (
            <button type="button" onClick={() => setRenamingSummary(true)} className="min-h-11 px-2 text-xs font-semibold text-accent">Rename</button>
          )}
        </div>
        <div className="flex shrink-0 gap-1 border-b border-border-subtle px-4 py-2">
          {(['recap', 'transcript'] as const).map(tab => (
            <button key={tab} type="button" onClick={() => setSummaryTab(tab)} className={`min-h-10 flex-1 rounded-control text-xs font-semibold capitalize ${summaryTab === tab ? 'bg-accent text-on-accent' : 'bg-surface-input text-text-muted'}`}>
              {tab === 'recap' ? 'Recap' : `Transcript (${(viewingSummary.messages || []).length})`}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          {summaryTab === 'recap' ? (
            viewingSummary.recap ? <MessageMarkdown content={viewingSummary.recap} /> : <p className="text-sm text-text-muted">No recap text saved for this summary.</p>
          ) : (
            <div className="space-y-3">
              {!(viewingSummary.messages || []).length && <p className="text-sm text-text-muted">No archived transcript messages stored.</p>}
              {(viewingSummary.messages || []).map((msg: any) => (
                <div key={msg.id} className="space-y-1">
                  <p className="eyebrow">{msg.role === 'user' ? 'You' : (msg.aiName || 'AI')}</p>
                  <MessageMarkdown content={msg.content} />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  const maxContext = memory?.maxContext || 128000;
  const alwaysTokens = memory?.alwaysTokens || 0;
  const budgetPct = Math.min(100, Math.round((alwaysTokens / maxContext) * 100));
  const needle = query.trim().toLowerCase();
  const matchesQuery = (item: any) => !needle
    || String(item.title || '').toLowerCase().includes(needle)
    || String(item.content || item.recap || '').toLowerCase().includes(needle);

  const alwaysItems = (memory?.always || []).filter(matchesQuery);
  const searchableItems = (memory?.searchable || []).filter(matchesQuery);
  const historyItems = (memory?.history || [])
    .filter((item: any) => historyThread === 'all' || item.thread === historyThread)
    .filter(matchesQuery);

  const renderCard = (item: any) => (
    <div key={`${item.kind}:${item.id}`} className={`flex items-center gap-3 rounded-card border border-border-subtle bg-surface-panel px-3 py-2.5 ${item.enabled === false ? 'opacity-55' : ''}`}>
      <button
        type="button"
        onClick={() => {
          if (item.kind === 'note') openEditNote(item);
          else if (item.kind === 'file' && item.mode === 'searchable') void openFileChunks(item.name);
          else if (item.kind === 'summary') void openSummary(item.id);
        }}
        className="flex min-h-11 min-w-0 flex-1 items-start gap-2.5 text-left"
      >
        <span className="mt-0.5 shrink-0 text-text-muted">
          {item.kind === 'note' ? <StickyNote size={17} /> : item.kind === 'summary' ? <History size={17} /> : <FileText size={17} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-text-primary">{item.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
            <ModeBadge mode={item.kind === 'summary' ? 'history' : item.mode} />
            {item.kind === 'note' && <span className="tabular-nums">{item.tokens.toLocaleString()} tok</span>}
            {item.kind === 'file' && item.mode === 'searchable' && <span>{item.chunkCount} chunks</span>}
            {item.kind === 'summary' && <span>{item.messageCount} msgs · {item.thread}</span>}
          </span>
        </span>
      </button>
      {item.kind !== 'summary' && (
        <button
          type="button"
          role="switch"
          aria-checked={item.enabled !== false}
          aria-label={`Enable ${item.title}`}
          disabled={busy}
          onClick={() => void toggleEnabled(item)}
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border ${item.enabled !== false ? 'border-accent bg-accent' : 'border-border-default bg-surface-input'}`}
        >
          <span className={`inline-block size-4 rounded-full transition-transform ${item.enabled !== false ? 'translate-x-5 bg-on-accent' : 'translate-x-1 bg-text-muted'}`} />
        </button>
      )}
      <button
        type="button"
        aria-label={`Actions for ${item.title}`}
        onClick={e => { menuAnchorRef.current = e.currentTarget; setMenuItem(item); }}
        className="grid size-11 shrink-0 place-items-center rounded-control text-text-muted hover:bg-tint/5"
      >
        <MoreHorizontal size={18} />
      </button>
    </div>
  );

  return (
    <section aria-label="Workspace memory" className="flex min-h-0 flex-1 flex-row overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="shrink-0 space-y-3 border-b border-border-subtle px-4 py-3 lg:px-6 lg:pt-5 lg:pb-2.5">
          <div className="hidden items-start justify-between gap-4 lg:flex">
            <div className="min-w-0">
              <h2 className="text-lg font-bold tracking-tight text-text-primary">Memory &amp; Knowledge</h2>
              <p className="caption mt-0.5">What the AI always carries, what it looks up when relevant, and what it remembers from earlier.</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div className="relative w-60">
                <Search size={14} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-subtle" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search memory"
                  aria-label="Search memory"
                  className="field-input h-9 pr-3 pl-9 text-sm"
                />
              </div>
              {client.exportMemory && (
                <button
                  type="button"
                  disabled={busy}
                  title="Export memory notes (.klkb)"
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const res = await client.exportMemory(workspaceId);
                      if (res?.contentBase64) downloadBase64File(res.fileName || 'memory.klkb', res.mimeType, res.contentBase64);
                    } catch (err: any) { setError(err?.message || 'Could not export memory.'); }
                    finally { setBusy(false); }
                  }}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control border border-border-default bg-surface-panel/70 px-3 text-xs font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                >
                  <Download size={14} />Export
                </button>
              )}
              {client.importMemory && (
                <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-control border border-border-default bg-surface-panel/70 px-3 text-xs font-semibold text-text-secondary hover:bg-surface-hover hover:text-text-primary">
                  <Upload size={14} />Import
                  <input
                    type="file"
                    accept=".klkb,.json,application/json"
                    className="sr-only"
                    onChange={async event => {
                      const file = event.target.files?.[0];
                      event.currentTarget.value = '';
                      if (!file) return;
                      setBusy(true);
                      setError(null);
                      try {
                        const contentBase64 = await fileToBase64(file);
                        const res = await client.importMemory(workspaceId, { contentBase64 });
                        if (res?.memory) setMemory(res.memory);
                        else await load();
                      } catch (err: any) { setError(err?.message || 'Could not import .klkb file.'); }
                      finally { setBusy(false); }
                    }}
                  />
                </label>
              )}
              <button type="button" onClick={openNewNote} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-control bg-accent/90 px-3.5 text-xs font-semibold text-on-accent hover:bg-accent">
                <Plus size={14} />Add
              </button>
            </div>
          </div>

          <div className="space-y-1 lg:hidden">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-mode-always">Always-on budget</span>
              <span className="tabular-nums text-text-muted">{alwaysTokens.toLocaleString()} / {maxContext.toLocaleString()} tok</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-surface-input">
              <div className={`h-full rounded-full ${budgetPct >= 85 ? 'bg-status-danger' : budgetPct >= 60 ? 'bg-status-warning' : 'bg-mode-always'}`} style={{ width: `${budgetPct}%` }} />
            </div>
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <div className="relative min-w-0 flex-1">
              <Search size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-subtle" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder="Search notes, files, summaries…"
                aria-label="Search memory"
                className="field-input min-h-11 py-2 pr-3 pl-9 text-[16px]"
              />
            </div>
            <button type="button" onClick={openNewNote} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control bg-accent px-3.5 text-xs font-semibold text-on-accent">
              <Plus size={16} />Note
            </button>
          </div>
          <div role="tablist" aria-label="Memory mode" className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {([
              { id: 'all', label: 'All', count: alwaysItems.length + searchableItems.length + historyItems.length, dot: null },
              { id: 'always', label: 'Always on', count: alwaysItems.length, dot: 'bg-mode-always' },
              { id: 'searchable', label: 'Searchable', count: searchableItems.length, dot: 'bg-mode-searchable' },
              { id: 'history', label: 'History', count: historyItems.length, dot: 'bg-mode-history' },
            ] as const).map(tab => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filter === tab.id}
                aria-pressed={filter === tab.id}
                onClick={() => setFilter(tab.id)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors lg:text-sm ${
                  filter === tab.id ? 'bg-surface-hover text-text-primary' : 'text-text-muted hover:bg-tint/[0.03] hover:text-text-primary'
                }`}
              >
                {tab.dot && <span className={`h-[0.4375rem] w-[0.4375rem] rounded-full ${tab.dot}`} aria-hidden="true" />}
                {tab.label}
                <span className="text-xs text-text-subtle tabular-nums">{tab.count}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:px-6 lg:pt-4 lg:pb-16">
        {error && <div role="alert" className="rounded-control border border-status-warning/40 bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}

        {(filter === 'all' || filter === 'always') && (
          <div>
            <h3 className="eyebrow mb-2 text-mode-always">Always on · Sent every turn</h3>
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 2xl:grid-cols-3">
              {alwaysItems.map(renderCard)}
              {!alwaysItems.length && <p className="caption">No always-on notes or files.</p>}
            </div>
          </div>
        )}

        {(filter === 'all' || filter === 'searchable') && (
          <div>
            <h3 className="eyebrow mb-2 text-mode-searchable">Searchable · Retrieved when relevant</h3>
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 2xl:grid-cols-3">
              {searchableItems.map(renderCard)}
              {!searchableItems.length && <p className="caption">No searchable notes or indexed files.</p>}
            </div>
          </div>
        )}

        {(filter === 'all' || filter === 'history') && (
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="eyebrow text-mode-history">History · Archived conversations</h3>
              {experienceMode === 'roleplay' && (
                <div className="flex gap-1 text-[0.6875rem]">
                  {(['all', 'roleplay', 'chat'] as const).map(t => (
                    <button key={t} type="button" onClick={() => setHistoryThread(t)} className={`rounded px-2 py-1 font-semibold capitalize ${historyThread === t ? 'bg-mode-history/20 text-mode-history' : 'text-text-muted hover:text-text-secondary'}`}>{t}</button>
                  ))}
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2 2xl:grid-cols-3">
              {historyItems.map(renderCard)}
              {!historyItems.length && <p className="caption">No archived conversation summaries yet.</p>}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Docked right Memory rail on desktop (320px, matching ChatMemoryView.jsx / layout-model.js) */}
      <aside aria-label="Memory details and retrieval test" className="glass-rail hidden w-[20rem] shrink-0 flex-col gap-5 overflow-y-auto border-l border-border-subtle px-5 py-5 lg:flex">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="eyebrow">Always-on budget</span>
            <span className="tabular-nums text-text-muted">{alwaysTokens.toLocaleString()} / {maxContext.toLocaleString()}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-input">
            <div className={`h-full rounded-full ${budgetPct >= 85 ? 'bg-status-danger' : budgetPct >= 60 ? 'bg-status-warning' : 'bg-mode-always'}`} style={{ width: `${budgetPct}%` }} />
          </div>
        </div>

        <form onSubmit={runRecallSearch} className="space-y-3 border-t border-border-subtle pt-4">
          <h3 className="eyebrow">Retrieval test</h3>
          <p className="caption">See which memories a prompt would pull in.</p>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-text-secondary">Profile</span>
            <select
              value={recallProfile}
              onChange={e => setRecallProfile(e.target.value)}
              aria-label="Retrieval profile"
              className="field-input h-9 px-2.5 text-xs"
            >
              <option value="">No profile (standard retrieval)</option>
              {(memory?.profiles || []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-text-secondary">Prompt</span>
            <textarea
              rows={3}
              value={recallQuery}
              onChange={e => setRecallQuery(e.target.value)}
              placeholder="Who is the innkeeper?"
              aria-label="Retrieval test prompt"
              className="field-input px-3 py-2 text-xs"
            />
          </label>
          <button
            type="submit"
            disabled={recallBusy || !recallQuery.trim()}
            className="min-h-9 w-full rounded-control border border-border-default bg-surface-panel/70 px-3 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary disabled:opacity-45"
          >
            {recallBusy ? 'Testing…' : 'Run test'}
          </button>
          {recallResults && (
            <div className="space-y-2 pt-1">
              {!recallResults.length && <p className="caption">No matching memories found.</p>}
              {recallResults.map((res: any, idx: number) => (
                <div key={res.id || idx} className="rounded-control border border-border-subtle bg-surface-panel p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold text-text-primary">{res.source || res.title}</span>
                    {typeof res.score === 'number' && <span className="shrink-0 font-mono text-[0.6875rem] text-text-muted">{res.score.toFixed(2)}</span>}
                  </div>
                  <p className="mt-1 line-clamp-3 text-text-secondary">{res.excerpt || res.text}</p>
                </div>
              ))}
            </div>
          )}
        </form>
      </aside>

      {menuItem && (
        <AnchoredMenu anchor={menuAnchorRef} menuLabel="Memory item actions" close={() => setMenuItem(null)}>
          {menuItem.kind !== 'summary' && (
            <button type="button" role="menuitem" onClick={() => { const item = menuItem; setMenuItem(null); void switchMode(item); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
              <BookMarked size={15} />Move to {menuItem.mode === 'always' ? 'Searchable' : 'Always on'}
            </button>
          )}
          {menuItem.kind === 'file' && menuItem.mode === 'searchable' && (
            <button type="button" role="menuitem" onClick={() => { const item = menuItem; setMenuItem(null); void openFileChunks(item.name); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
              <FileText size={15} />Inspect chunks
            </button>
          )}
          {menuItem.kind === 'summary' && (
            <button type="button" role="menuitem" onClick={() => { const item = menuItem; setMenuItem(null); void openSummary(item.id); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
              <History size={15} />Read recap & transcript
            </button>
          )}
          <div className="my-1 border-t border-border-subtle" />
          <button type="button" role="menuitem" onClick={() => { const item = menuItem; setMenuItem(null); setConfirmDelete(item); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-status-danger hover:bg-surface-danger">
            <Trash2 size={15} />Delete
          </button>
        </AnchoredMenu>
      )}

      {confirmDelete && (
        <Dialog label="Confirm delete memory item" onClose={() => setConfirmDelete(null)} className="surface-rail max-w-md border border-border-default p-4">
          <h3 className="text-base font-semibold">Delete "{confirmDelete.title}"?</h3>
          <p className="mt-1.5 text-sm text-text-muted">This permanently removes the item and any searchable chunks linked to it.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmDelete(null)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void performDelete(confirmDelete)} className="min-h-11 rounded-control bg-danger-solid px-4 text-xs font-semibold text-on-danger">Delete</button>
          </div>
        </Dialog>
      )}

      {editingNote && (
        <Dialog label={editingNote.isNew ? 'New memory note' : 'Edit memory note'} onClose={() => setEditingNote(null)} className="surface-rail max-h-[88dvh] border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">{editingNote.isNew ? 'New memory note' : 'Edit memory note'}</h3>
            <button type="button" aria-label="Close" onClick={() => setEditingNote(null)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <div className="space-y-3 overflow-y-auto">
            <input type="text" value={noteTitle} onChange={e => setNoteTitle(e.target.value)} placeholder="Title" aria-label="Note title" className="field-input min-h-11 px-3 py-2 text-[16px]" />
            <div className="flex gap-2">
              {(['always', 'searchable'] as const).map(m => (
                <button key={m} type="button" aria-pressed={noteMode === m} onClick={() => setNoteMode(m)} className={`min-h-11 flex-1 rounded-control border text-xs font-semibold ${noteMode === m ? 'border-accent bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-muted'}`}>
                  {m === 'always' ? 'Always on' : 'Searchable'}
                </button>
              ))}
            </div>
            <textarea rows={6} value={noteContent} onChange={e => setNoteContent(e.target.value)} placeholder="Write facts, lore reminders, or instructions…" aria-label="Note content" className="field-input px-3 py-2 font-mono text-[16px]" />
            <input type="text" value={noteKeywords} onChange={e => setNoteKeywords(e.target.value)} placeholder="Keywords (comma-separated)" aria-label="Keywords" className="field-input min-h-11 px-3 py-2 text-[16px]" />
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setEditingNote(null)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
            <button type="button" disabled={busy || !noteContent.trim()} onClick={() => void saveNote()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40">Save note</button>
          </div>
        </Dialog>
      )}

      {recallOpen && onRecallClose && (
        <Dialog label="Test memory retrieval" onClose={onRecallClose} className="surface-rail max-h-[82dvh] border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-semibold"><Sparkles size={18} className="text-accent" />Recall Test</h3>
            <button type="button" aria-label="Close recall test" onClick={onRecallClose} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <form onSubmit={runRecallSearch} className="space-y-2.5">
            <input type="text" value={recallQuery} onChange={e => setRecallQuery(e.target.value)} placeholder="Ask what memory matches a phrase…" aria-label="Retrieval query" className="field-input min-h-11 px-3 py-2 text-[16px]" />
            {(memory?.profiles || []).length > 0 && (
              <select value={recallProfile} onChange={e => setRecallProfile(e.target.value)} aria-label="Scope to AI profile" className="field-input min-h-11 px-3 py-2 text-sm">
                <option value="">All active profiles</option>
                {(memory.profiles || []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            )}
            <button type="submit" disabled={recallBusy || !recallQuery.trim()} className="min-h-11 w-full rounded-control bg-accent text-xs font-semibold text-on-accent disabled:opacity-40">
              {recallBusy ? 'Searching…' : 'Test retrieval'}
            </button>
          </form>
          <div className="mt-4 max-h-72 space-y-2 overflow-y-auto">
            {recallResults && !recallResults.length && <p className="caption">No matching workspace memory items found.</p>}
            {(recallResults || []).map((hit: any) => (
              <div key={hit.id} className="rounded-control border border-border-subtle bg-surface-panel p-3">
                <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-semibold text-text-primary">{hit.source}</span>
                  <span className="tabular-nums text-accent">{Math.round(hit.score * 100)}%</span>
                </div>
                <p className="line-clamp-3 text-xs text-text-secondary">{hit.excerpt}</p>
              </div>
            ))}
          </div>
        </Dialog>
      )}
    </section>
  );
}
