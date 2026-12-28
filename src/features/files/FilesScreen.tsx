import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Code2, Download, FileAudio, FileText, FileVideo, Grid2x2, Image as ImageIcon,
  List, MoreHorizontal, Pin, Search, Trash2, Upload, X,
} from 'lucide-react';
import { AnchoredMenu } from '../../components/AnchoredMenu';
import { Dialog } from '../../components/Dialog';
import { MediaImage } from '../../components/MediaImage';
import { MessageMarkdown } from '../chat/MessageMarkdown';
import { fileToBase64 } from '../../lib/file-transfer';
import { useOverlayBack } from '../../lib/use-overlay-back';

const CodeBlock = lazy(() => import('../chat/CodeBlock'));

type CategoryFilter = 'all' | 'images' | 'videos' | 'audio' | 'documents' | 'code';

function formatBytes(bytes: number) {
  if (!bytes) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function CategoryIcon({ category }: { category: string }) {
  if (category === 'images') return <ImageIcon size={20} />;
  if (category === 'videos') return <FileVideo size={20} />;
  if (category === 'audio') return <FileAudio size={20} />;
  if (category === 'code') return <Code2 size={20} />;
  return <FileText size={20} />;
}

export function FilesScreen({
  client, workspaceId, uploadOpen = false, onUploadClose, refreshKey = 0,
}: {
  client: any;
  workspaceId: string;
  uploadOpen?: boolean;
  onUploadClose?: () => void;
  refreshKey?: number;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [query, setQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [busy, setBusy] = useState(false);

  // Preview state
  const [previewItem, setPreviewItem] = useState<any | null>(null);
  const [previewData, setPreviewData] = useState<any | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Menu & delete confirmation
  const [menuFile, setMenuFile] = useState<any | null>(null);
  const menuAnchorRef = useRef<HTMLButtonElement | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<any | null>(null);
  const [draggingOver, setDraggingOver] = useState(false);
  const dragDepthRef = useRef(0);

  // Upload sheet state
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [uploadMemoryMode, setUploadMemoryMode] = useState<'none' | 'searchable' | 'always'>('none');
  const [uploadError, setUploadError] = useState<string | null>(null);

  useOverlayBack(Boolean(previewItem), () => { setPreviewItem(null); setPreviewData(null); });

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    try {
      const res = await client.listFiles(workspaceId, signal);
      if (!signal?.aborted) setItems(res?.items || []);
    } catch (err: any) {
      if (signal?.aborted || err?.name === 'AbortError') return;
      setError(err?.message || 'Could not load workspace files.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [client, workspaceId]);

  useEffect(() => {
    setLoading(true);
    setPreviewItem(null);
    setPreviewData(null);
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

  async function openPreview(item: any) {
    setPreviewItem(item);
    setPreviewData(null);
    if (item.source === 'ai') {
      setPreviewData({ name: item.name, category: 'images', streamUrl: item.url, downloadUrl: item.url });
      return;
    }
    setPreviewLoading(true);
    try {
      const data = await client.previewFile(workspaceId, item.name);
      setPreviewData(data);
    } catch (err: any) {
      setError(err?.message || 'Could not preview file.');
    } finally {
      setPreviewLoading(false);
    }
  }

  async function togglePin(item: any) {
    setBusy(true);
    try {
      await client.updateFile(workspaceId, item.name, { pinned: !item.isPinned });
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not update pin state.');
    } finally {
      setBusy(false);
    }
  }

  async function downloadFile(item: any) {
    try {
      const data = item.source === 'ai' ? { downloadUrl: item.url } : await client.previewFile(workspaceId, item.name);
      if (!data?.downloadUrl) return;
      const href = data.downloadUrl.startsWith('http') || data.downloadUrl.startsWith('data:')
        ? data.downloadUrl
        : new URL(data.downloadUrl, client.baseUrl).toString();
      const link = document.createElement('a');
      link.href = href;
      link.download = item.name;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err: any) {
      setError(err?.message || 'Could not start download.');
    }
  }

  async function performDelete(item: any) {
    setBusy(true);
    try {
      await client.deleteFile(workspaceId, item.name);
      setConfirmDelete(null);
      if (previewItem?.id === item.id) { setPreviewItem(null); setPreviewData(null); }
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not delete file.');
    } finally {
      setBusy(false);
    }
  }

  async function submitUpload(replace = false) {
    if (!pendingFile) return;
    setBusy(true);
    setUploadError(null);
    try {
      const buffer = await pendingFile.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      const contentBase64 = btoa(binary);
      await client.uploadFile(workspaceId, {
        name: pendingFile.name,
        contentBase64,
        mimeType: pendingFile.type || 'application/octet-stream',
        memoryMode: uploadMemoryMode,
        replace,
      });
      setPendingFile(null);
      setUploadMemoryMode('none');
      onUploadClose?.();
      await load();
    } catch (err: any) {
      setUploadError(err?.code === 'duplicate_file' ? 'A file with this name already exists. Tap Replace to overwrite it.' : (err?.message || 'Upload failed.'));
    } finally {
      setBusy(false);
    }
  }

  const needle = query.trim().toLowerCase();
  const filtered = items.filter(item => {
    if (category !== 'all' && item.category !== category) return false;
    if (needle && !item.name.toLowerCase().includes(needle)) return false;
    return true;
  });

  const effectiveMode = (category === 'documents' || category === 'code') ? 'list' : viewMode;
  const resolvedStreamUrl = previewData?.streamUrl
    ? (previewData.streamUrl.startsWith('http') || previewData.streamUrl.startsWith('data:')
        ? previewData.streamUrl
        : new URL(previewData.streamUrl, client.baseUrl).toString())
    : null;
  const resolvedDownloadUrl = previewData?.downloadUrl
    ? (previewData.downloadUrl.startsWith('http') || previewData.downloadUrl.startsWith('data:')
        ? previewData.downloadUrl
        : new URL(previewData.downloadUrl, client.baseUrl).toString())
    : null;

  if (loading && !items.length) {
    return <p role="status" className="p-4 text-sm text-text-muted">Loading files…</p>;
  }

  async function uploadDropped(fileList: FileList) {
    if (!fileList.length || busy) return;
    setBusy(true);
    setError(null);
    try {
      for (const file of Array.from(fileList)) {
        const contentBase64 = await fileToBase64(file);
        await client.uploadFile(workspaceId, { name: file.name, contentBase64, mimeType: file.type || undefined });
      }
      await load();
    } catch (err: any) {
      setError(err?.message || 'Could not upload dropped file.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Workspace files"
      className="relative flex min-h-0 flex-1 flex-col"
      onDragEnter={e => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        dragDepthRef.current += 1;
        setDraggingOver(true);
      }}
      onDragOver={e => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
      }}
      onDragLeave={e => {
        if (!e.dataTransfer.types.includes('Files')) return;
        dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
        if (dragDepthRef.current === 0) setDraggingOver(false);
      }}
      onDrop={e => {
        if (!e.dataTransfer.files?.length) return;
        e.preventDefault();
        dragDepthRef.current = 0;
        setDraggingOver(false);
        void uploadDropped(e.dataTransfer.files);
      }}
    >
      {draggingOver && (
        <div className="pointer-events-none absolute inset-4 z-40 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-accent/55 bg-scrim/75 backdrop-blur-xs">
          <Upload size={34} className="text-accent" aria-hidden="true" />
          <span className="text-sm font-bold text-text-primary">Drop files here to upload</span>
        </div>
      )}
      <div className="ws-clear shrink-0 border-b border-gray-800/80 bg-surface-canvas/35 px-4 py-3 lg:flex lg:items-center lg:justify-between lg:gap-4 lg:px-5 lg:py-4">
        <div className="flex flex-wrap gap-1.5 overflow-x-auto pb-2 lg:pb-0">
          {([
            { id: 'all', label: 'All' },
            { id: 'images', label: 'Images' },
            { id: 'videos', label: 'Videos' },
            { id: 'audio', label: 'Audio' },
            { id: 'documents', label: 'Documents' },
            { id: 'code', label: 'Code' },
          ] as const).map(pill => (
            <button
              key={pill.id}
              type="button"
              aria-pressed={category === pill.id}
              onClick={() => setCategory(pill.id)}
              className={`min-h-9 shrink-0 rounded-lg border px-3 text-xs font-semibold transition-all lg:min-h-0 lg:py-1.5 lg:text-[0.625rem] lg:font-bold lg:tracking-wider lg:uppercase ${
                category === pill.id
                  ? 'border-accent/40 bg-accent/20 text-accent shadow-md shadow-accent/5'
                  : 'border-gray-800 bg-transparent text-gray-400 hover:border-gray-700 hover:text-text-primary'
              }`}
            >{pill.label}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 lg:w-auto">
          <div className="relative min-w-0 flex-1 lg:w-64 lg:flex-none">
            <Search size={14} className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-gray-500" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search workspace files..."
              aria-label="Search workspace files"
              className="ws-well field-input min-h-11 py-2 pr-3 pl-8 text-[16px] lg:min-h-0 lg:rounded-xl lg:py-1.5 lg:text-xs"
            />
          </div>
          <button
            type="button"
            aria-label={viewMode === 'grid' ? 'Switch to list view' : 'Switch to grid view'}
            onClick={() => setViewMode(v => v === 'grid' ? 'list' : 'grid')}
            className="grid size-11 shrink-0 place-items-center rounded-control border border-border-default bg-surface-input text-text-secondary lg:size-8"
          >
            {viewMode === 'grid' ? <List size={15} /> : <Grid2x2 size={15} />}
          </button>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:p-6">
        {error && <div role="alert" className="mb-3 rounded-control border border-status-warning/40 bg-status-warning/10 p-3 text-xs text-text-secondary">{error}</div>}
        {!filtered.length ? (
          <div className="rounded-card border border-border-subtle bg-surface-panel p-6 text-center text-sm text-text-muted">
            {items.length ? 'No files match this filter.' : 'No files in this workspace yet. Drop files here or use Upload to add photos or documents.'}
          </div>
        ) : effectiveMode === 'grid' ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 lg:gap-4 xl:grid-cols-6">
            {filtered.map(item => (
              <div key={item.id} className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-gray-800/80 bg-surface-panel/45 shadow-md transition-all hover:border-accent/30 lg:aspect-[4/5]">
                <button type="button" onClick={() => void openPreview(item)} className="relative aspect-[4/3] w-full flex-1 overflow-hidden bg-surface-abyss/20 text-left lg:aspect-auto">
                  {item.category === 'images' ? (
                    item.source === 'ai'
                      ? <img src={item.url} alt={item.name} className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" />
                      : <MediaImage mediaId={item.mediaId} client={client} alt={item.name} label={item.name} className="h-full w-full rounded-none border-0" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <div className="rounded-full border border-gray-800/40 bg-surface-canvas/50 p-4 text-text-muted">
                        <CategoryIcon category={item.category} />
                      </div>
                    </div>
                  )}
                  <div className="absolute top-2 left-2 z-10 flex flex-col gap-1">
                    {item.isPinned && (
                      <span className="rounded border border-accent/30 bg-accent/15 px-1.5 py-0.5 font-sans text-[0.5rem] font-bold tracking-wider text-accent uppercase" aria-label="Pinned">Pinned</span>
                    )}
                    {item.source === 'ai' && (
                      <span className="rounded border border-cyan-500/25 bg-cyan-500/10 px-1.5 py-0.5 font-sans text-[0.5rem] font-bold tracking-wider text-cyan-400 uppercase">AI Generated</span>
                    )}
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1 border-t border-gray-800/80 bg-surface-canvas/70 px-2.5 py-2 lg:px-3 lg:py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-gray-200 lg:text-[0.6875rem] lg:font-bold lg:tracking-wide" title={item.name}>{item.name}</p>
                    <p className="mt-0.5 flex items-center justify-between font-mono text-[0.625rem] text-gray-500 uppercase">
                      <span>{item.extension || item.category}</span>
                      <span>{item.source === 'ai' ? 'AI' : formatBytes(item.size)}</span>
                    </p>
                  </div>
                  {item.source !== 'ai' && (
                    <button
                      type="button"
                      aria-label={`Actions for ${item.name}`}
                      onClick={e => { menuAnchorRef.current = e.currentTarget; setMenuFile(item); }}
                      className="grid size-9 shrink-0 place-items-center rounded-control text-text-muted hover:bg-tint/5 lg:size-7"
                    >
                      <MoreHorizontal size={15} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {filtered.map(item => (
              <div key={item.id} className="flex items-center gap-3 rounded-card border border-border-subtle bg-surface-panel px-3 py-2.5 transition-colors hover:border-border-default">
                <button type="button" onClick={() => void openPreview(item)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="grid size-10 shrink-0 place-items-center rounded-control bg-surface-input text-text-muted">
                    <CategoryIcon category={item.category} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-text-primary">{item.name}</span>
                    <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                      <span>{item.source === 'ai' ? 'AI image' : formatBytes(item.size)}</span>
                      {item.isPinned && <span className="text-accent">Pinned</span>}
                      {item.memoryMode !== 'none' && <span className="rounded-full bg-mode-searchable/15 px-2 py-0.5 text-[0.6875rem] font-semibold capitalize text-mode-searchable">{item.memoryMode}</span>}
                    </span>
                  </span>
                </button>
                {item.source !== 'ai' && (
                  <button
                    type="button"
                    aria-label={`Actions for ${item.name}`}
                    onClick={e => { menuAnchorRef.current = e.currentTarget; setMenuFile(item); }}
                    className="grid size-11 shrink-0 place-items-center rounded-control text-text-muted hover:bg-tint/5"
                  >
                    <MoreHorizontal size={18} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {menuFile && (
        <AnchoredMenu anchor={menuAnchorRef} menuLabel="File actions" close={() => setMenuFile(null)}>
          <button type="button" role="menuitem" onClick={() => { const item = menuFile; setMenuFile(null); void togglePin(item); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
            <Pin size={15} />{menuFile.isPinned ? 'Unpin file' : 'Pin file'}
          </button>
          <button type="button" role="menuitem" onClick={() => { const item = menuFile; setMenuFile(null); void downloadFile(item); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
            <Download size={15} />Download
          </button>
          <div className="my-1 border-t border-border-subtle" />
          <button type="button" role="menuitem" onClick={() => { const item = menuFile; setMenuFile(null); setConfirmDelete(item); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-status-danger hover:bg-surface-danger">
            <Trash2 size={15} />Delete
          </button>
        </AnchoredMenu>
      )}

      {confirmDelete && (
        <Dialog label="Confirm delete file" onClose={() => setConfirmDelete(null)} className="surface-rail max-w-md border border-border-default p-4">
          <h3 className="text-base font-semibold">Delete "{confirmDelete.name}"?</h3>
          <p className="mt-1.5 text-sm text-text-muted">This removes the file from disk and clears any searchable memory chunks indexed from it.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmDelete(null)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void performDelete(confirmDelete)} className="min-h-11 rounded-control bg-danger-solid px-4 text-xs font-semibold text-on-danger">Delete</button>
          </div>
        </Dialog>
      )}

      {previewItem && (
        <Dialog label={`Preview ${previewItem.name}`} onClose={() => { setPreviewItem(null); setPreviewData(null); }} className="surface-rail max-h-[88dvh] max-w-2xl border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-text-primary">{previewItem.name}</h3>
            {resolvedDownloadUrl && (
              <a href={resolvedDownloadUrl} download={previewItem.name} className="grid size-11 shrink-0 place-items-center rounded-control text-accent" aria-label="Download file">
                <Download size={18} />
              </a>
            )}
            <button type="button" aria-label="Close preview" onClick={() => { setPreviewItem(null); setPreviewData(null); }} className="grid size-11 shrink-0 place-items-center"><X size={20} /></button>
          </div>
          <div className="max-h-[68dvh] overflow-y-auto">
            {previewLoading && <p role="status" className="text-sm text-text-muted">Loading preview…</p>}
            {!previewLoading && previewData && (
              <>
                {previewData.category === 'images' && resolvedStreamUrl && (
                  <img src={resolvedStreamUrl} alt={previewItem.name} className="mx-auto max-h-[60dvh] rounded-control object-contain" />
                )}
                {previewData.category === 'videos' && resolvedStreamUrl && (
                  <video src={resolvedStreamUrl} controls playsInline className="mx-auto max-h-[60dvh] w-full rounded-control" />
                )}
                {previewData.category === 'audio' && resolvedStreamUrl && (
                  <audio src={resolvedStreamUrl} controls className="w-full" />
                )}
                {previewData.textPreview !== null && previewData.textPreview !== undefined && (
                  previewData.extension === '.md'
                    ? <MessageMarkdown content={previewData.textPreview} />
                    : <Suspense fallback={<pre className="overflow-x-auto text-xs">{previewData.textPreview}</pre>}>
                        <CodeBlock language={previewData.extension?.replace('.', '') || ''} code={previewData.textPreview} />
                      </Suspense>
                )}
                {previewData.truncated && <p className="caption mt-2">Preview truncated at 64 KB. Download the file to view it in full.</p>}
                {!['images', 'videos', 'audio'].includes(previewData.category) && previewData.textPreview === null && (
                  <div className="rounded-card border border-border-subtle bg-surface-panel p-5 text-center">
                    <p className="text-sm text-text-secondary">Inline preview is not available for {previewData.extension || 'this'} file.</p>
                    {resolvedDownloadUrl && (
                      <a href={resolvedDownloadUrl} download={previewItem.name} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent">
                        <Download size={16} />Download file
                      </a>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </Dialog>
      )}

      {uploadOpen && onUploadClose && (
        <Dialog label="Upload file to workspace" onClose={() => { setPendingFile(null); setUploadError(null); onUploadClose(); }} className="surface-rail border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-base font-semibold"><Upload size={18} className="text-accent" />Upload file</h3>
            <button type="button" aria-label="Close upload" onClick={() => { setPendingFile(null); setUploadError(null); onUploadClose(); }} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <div className="space-y-3">
            <label className="flex min-h-20 cursor-pointer flex-col items-center justify-center rounded-card border border-dashed border-border-strong bg-surface-input p-4 text-center">
              <span className="text-xs font-semibold text-accent">{pendingFile ? pendingFile.name : 'Choose a photo or file (up to 15 MB)'}</span>
              {pendingFile && <span className="mt-0.5 text-xs text-text-muted">{formatBytes(pendingFile.size)}</span>}
              <input type="file" onChange={e => { setPendingFile(e.target.files?.[0] || null); setUploadError(null); }} className="sr-only" />
            </label>
            <div>
              <p className="eyebrow mb-1.5">Destination</p>
              <div className="grid grid-cols-3 gap-1.5">
                {([
                  { id: 'none', label: 'Files only' },
                  { id: 'searchable', label: 'Searchable' },
                  { id: 'always', label: 'Always on' },
                ] as const).map(opt => (
                  <button key={opt.id} type="button" aria-pressed={uploadMemoryMode === opt.id} onClick={() => setUploadMemoryMode(opt.id)} className={`min-h-11 rounded-control border text-xs font-semibold ${uploadMemoryMode === opt.id ? 'border-accent bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-muted'}`}>
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            {uploadError && <p role="alert" className="rounded-control bg-status-warning/10 p-2.5 text-xs text-text-secondary">{uploadError}</p>}
            <div className="flex justify-end gap-2">
              {uploadError?.includes('already exists') && (
                <button type="button" disabled={busy} onClick={() => void submitUpload(true)} className="min-h-11 rounded-control border border-accent px-4 text-xs font-semibold text-accent">Replace</button>
              )}
              <button type="button" disabled={busy || !pendingFile} onClick={() => void submitUpload(false)} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40">
                {busy ? 'Uploading…' : 'Upload'}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </section>
  );
}
