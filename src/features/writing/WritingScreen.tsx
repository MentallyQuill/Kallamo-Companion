import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen, Check, ChevronDown, ChevronRight, Edit3, FileText, Folder, FolderPlus,
  ListChecks, MoreHorizontal, Plus, ScrollText, Sparkles, StickyNote, Sun, Moon, Target, Trash2, X,
} from 'lucide-react';
import { AnchoredMenu } from '../../components/AnchoredMenu';
import { Dialog } from '../../components/Dialog';
import { MessageMarkdown } from '../chat/MessageMarkdown';
import { useOverlayBack } from '../../lib/use-overlay-back';
import {
  countDocumentWords, hasRichDesktopNodes, isLightHex, markdownToProseMirror,
  proseMirrorToMarkdown, type PMNode,
} from './prose';

type PanelKind = 'notes' | 'analyses' | 'directives' | 'goal' | null;

function renderProseNode(
  node: PMNode,
  key: number,
  onEntityTap: (entity: { id: string; name: string; type: string }) => void,
): ReactNode {
  if (node.type === 'text') {
    let content: ReactNode = node.text || '';
    for (const mark of node.marks || []) {
      if (mark.type === 'bold') content = <strong>{content}</strong>;
      else if (mark.type === 'italic') content = <em>{content}</em>;
      else if (mark.type === 'underline') content = <u>{content}</u>;
      else if (mark.type === 'strike') content = <s>{content}</s>;
      else if (mark.type === 'code') content = <code>{content}</code>;
      else if (mark.type === 'link' && mark.attrs?.href) {
        content = <a href={mark.attrs.href} target="_blank" rel="noopener noreferrer">{content}</a>;
      } else if (mark.type === 'entityRef' && mark.attrs?.entityId) {
        const info = {
          id: String(mark.attrs.entityId),
          name: String(mark.attrs.entityName || node.text || ''),
          type: String(mark.attrs.entityType || 'Concept'),
        };
        content = (
          <button
            type="button"
            className="wd-entity-ref inline bg-transparent p-0 text-left font-inherit text-inherit"
            data-entity-type={info.type}
            onClick={() => onEntityTap(info)}
          >{content}</button>
        );
      }
    }
    return <Fragment key={key}>{content}</Fragment>;
  }
  if (node.type === 'hardBreak') return <br key={key} />;
  const children = (node.content || []).map((child, idx) => renderProseNode(child, idx, onEntityTap));
  const align = node.attrs?.textAlign ? { textAlign: node.attrs.textAlign } : undefined;
  switch (node.type) {
    case 'doc': return <Fragment key={key}>{children}</Fragment>;
    case 'heading': {
      const level = Math.max(1, Math.min(3, Number(node.attrs?.level) || 2));
      const Tag = (`h${level}`) as 'h1' | 'h2' | 'h3';
      return <Tag key={key} style={align}>{children}</Tag>;
    }
    case 'paragraph': return <p key={key} style={align}>{children.length ? children : '\u00A0'}</p>;
    case 'blockquote': return <blockquote key={key}>{children}</blockquote>;
    case 'bulletList': return <ul key={key}>{children}</ul>;
    case 'orderedList': return <ol key={key}>{children}</ol>;
    case 'listItem': return <li key={key}>{children}</li>;
    case 'horizontalRule': return <hr key={key} />;
    case 'codeBlock': return <pre key={key}><code>{children}</code></pre>;
    case 'table': return <div key={key} className="my-3 overflow-x-auto"><table><tbody>{children}</tbody></table></div>;
    case 'tableRow': return <tr key={key}>{children}</tr>;
    case 'tableHeader': return <th key={key}>{children}</th>;
    case 'tableCell': return <td key={key}>{children}</td>;
    default: return <div key={key}>{children}</div>;
  }
}

export function WritingScreen({
  client, workspaceId, chaptersOpen = false, onChaptersClose, onOpenChapters, onOpenEntity, refreshKey = 0,
}: {
  client: any;
  workspaceId: string;
  chaptersOpen?: boolean;
  onChaptersClose?: () => void;
  onOpenChapters?: () => void;
  onOpenEntity?: (entityId: string) => void;
  refreshKey?: number;
}) {
  const [overview, setOverview] = useState<any>(null);
  const [activeDocId, setActiveDocId] = useState<string | null>(null);
  const [doc, setDoc] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [docLoading, setDocLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Reader vs Editor mode
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [markdownDraft, setMarkdownDraft] = useState('');
  const [useDarkReader, setUseDarkReader] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Bottom sheets
  const [panel, setPanel] = useState<PanelKind>(null);
  const [entityPeek, setEntityPeek] = useState<{ id: string; name: string; type: string } | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [directiveInput, setDirectiveInput] = useState('');
  const [goalInput, setGoalInput] = useState('0');

  // Chapter drawer states
  const [expandedFolders, setExpandedFolders] = useState<Record<string, boolean>>({});
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderNameInput, setFolderNameInput] = useState('');
  const [menuTarget, setMenuTarget] = useState<{ kind: 'doc' | 'folder'; item: any } | null>(null);
  const menuAnchorRef = useRef<HTMLButtonElement | null>(null);
  const [renameTarget, setRenameTarget] = useState<{ kind: 'doc' | 'folder'; item: any } | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [moveDoc, setMoveDoc] = useState<any | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ kind: 'doc' | 'folder'; item: any } | null>(null);

  useOverlayBack(editing, () => setEditing(false));

  const loadOverview = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    try {
      const next = await client.getWriting(workspaceId, signal);
      if (signal?.aborted) return;
      setOverview(next);
      setActiveDocId(prev => {
        if (prev && (next.documents || []).some((d: any) => d.id === prev)) return prev;
        return next.lastDocumentId || next.documents?.[0]?.id || null;
      });
    } catch (err: any) {
      if (signal?.aborted || err?.name === 'AbortError') return;
      setError(err?.message || 'Could not load Writing workspace.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [client, workspaceId]);

  const loadDocument = useCallback(async (documentId: string, signal?: AbortSignal) => {
    setDocLoading(true);
    setError(null);
    try {
      const next = await client.getWritingDocument(workspaceId, documentId, signal);
      if (signal?.aborted) return;
      setDoc(next);
      setGoalInput(String(next.wordGoal || 0));
    } catch (err: any) {
      if (signal?.aborted || err?.name === 'AbortError') return;
      setError(err?.message || 'Could not load chapter.');
    } finally {
      if (!signal?.aborted) setDocLoading(false);
    }
  }, [client, workspaceId]);

  useEffect(() => {
    setLoading(true);
    setActiveDocId(null);
    setDoc(null);
    setEditing(false);
    const controller = new AbortController();
    void loadOverview(controller.signal);
    return () => controller.abort();
  }, [loadOverview, workspaceId]);

  useEffect(() => {
    if (!activeDocId) { setDoc(null); return; }
    const controller = new AbortController();
    void loadDocument(activeDocId, controller.signal);
    return () => controller.abort();
  }, [activeDocId, loadDocument]);

  useEffect(() => {
    if (!refreshKey) return;
    const controller = new AbortController();
    void loadOverview(controller.signal);
    if (activeDocId && !editing) void loadDocument(activeDocId, controller.signal);
    return () => controller.abort();
  }, [refreshKey, loadOverview, loadDocument, activeDocId, editing]);

  function startEditing() {
    if (!doc) return;
    setTitleDraft(doc.title || '');
    setMarkdownDraft(proseMirrorToMarkdown(doc.content));
    setEditing(true);
  }

  function applyFormat(prefix: string, suffix = '') {
    const el = textareaRef.current;
    if (!el) {
      setMarkdownDraft(prev => `${prev}${prev && !prev.endsWith('\n') ? '\n\n' : ''}${prefix}${suffix}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = markdownDraft.slice(start, end);
    const next = `${markdownDraft.slice(0, start)}${prefix}${selected}${suffix}${markdownDraft.slice(end)}`;
    setMarkdownDraft(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  }

  async function saveDocument() {
    if (!doc) return;
    setBusy(true);
    setError(null);
    try {
      const content = markdownToProseMirror(markdownDraft);
      const updated = await client.updateWritingDocument(workspaceId, doc.id, {
        title: titleDraft.trim() || 'Untitled chapter',
        content,
        expectedRevision: doc.revision,
      });
      setDoc(updated);
      setEditing(false);
      await loadOverview();
    } catch (err: any) {
      setError(err?.code === 'writing_conflict'
        ? 'This chapter was updated elsewhere. Reload it before saving.'
        : (err?.message || 'Could not save chapter.'));
    } finally {
      setBusy(false);
    }
  }

  async function createChapter(folderId: string | null = null) {
    setBusy(true);
    setError(null);
    try {
      const created = await client.createWritingDocument(workspaceId, { title: 'Untitled chapter', folderId });
      await loadOverview();
      setActiveDocId(created.id);
      setDoc(created);
      onChaptersClose?.();
      setTitleDraft(created.title);
      setMarkdownDraft('');
      setEditing(true);
    } catch (err: any) {
      setError(err?.message || 'Could not create chapter.');
    } finally {
      setBusy(false);
    }
  }

  async function createFolder() {
    if (!folderNameInput.trim()) return;
    setBusy(true);
    try {
      await client.createWritingFolder(workspaceId, { name: folderNameInput.trim() });
      setFolderNameInput('');
      setCreatingFolder(false);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not create folder.');
    } finally {
      setBusy(false);
    }
  }

  async function submitRename() {
    if (!renameTarget || !renameDraft.trim()) return;
    setBusy(true);
    try {
      if (renameTarget.kind === 'doc') {
        const updated = await client.updateWritingDocument(workspaceId, renameTarget.item.id, { title: renameDraft.trim() });
        if (doc?.id === updated.id) setDoc(updated);
      } else {
        await client.updateWritingFolder(workspaceId, renameTarget.item.id, { name: renameDraft.trim() });
      }
      setRenameTarget(null);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not rename.');
    } finally {
      setBusy(false);
    }
  }

  async function submitMove(folderId: string | null) {
    if (!moveDoc) return;
    setBusy(true);
    try {
      const updated = await client.updateWritingDocument(workspaceId, moveDoc.id, { folderId });
      if (doc?.id === updated.id) setDoc(updated);
      setMoveDoc(null);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not move chapter.');
    } finally {
      setBusy(false);
    }
  }

  async function submitDelete() {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      if (confirmDelete.kind === 'doc') {
        await client.deleteWritingDocument(workspaceId, confirmDelete.item.id);
        if (activeDocId === confirmDelete.item.id) { setActiveDocId(null); setDoc(null); setEditing(false); }
      } else {
        await client.deleteWritingFolder(workspaceId, confirmDelete.item.id);
      }
      setConfirmDelete(null);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not delete.');
    } finally {
      setBusy(false);
    }
  }

  async function addNote(body = noteInput, source: 'manual' | 'ai' = 'manual', excerpt: string | null = null) {
    if (!doc || !body.trim()) return;
    setBusy(true);
    try {
      await client.createWritingNote(workspaceId, doc.id, { body: body.trim(), source, excerpt });
      if (source === 'manual') setNoteInput('');
      await loadDocument(doc.id);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not add note.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleNoteStatus(note: any) {
    if (!doc) return;
    setBusy(true);
    try {
      await client.updateWritingNote(workspaceId, doc.id, note.id, { status: note.status === 'resolved' ? 'open' : 'resolved' });
      await loadDocument(doc.id);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not update note.');
    } finally {
      setBusy(false);
    }
  }

  async function removeNote(noteId: string) {
    if (!doc) return;
    setBusy(true);
    try {
      await client.deleteWritingNote(workspaceId, doc.id, noteId);
      await loadDocument(doc.id);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not delete note.');
    } finally {
      setBusy(false);
    }
  }

  async function addDirective() {
    if (!directiveInput.trim()) return;
    setBusy(true);
    try {
      await client.createWritingDirective(workspaceId, { text: directiveInput.trim(), enabled: true });
      setDirectiveInput('');
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not add directive.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleDirective(d: any) {
    setBusy(true);
    try {
      await client.updateWritingDirective(workspaceId, d.id, { enabled: !d.enabled });
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not update directive.');
    } finally {
      setBusy(false);
    }
  }

  async function removeDirective(id: string) {
    setBusy(true);
    try {
      await client.deleteWritingDirective(workspaceId, id);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not delete directive.');
    } finally {
      setBusy(false);
    }
  }

  async function saveWordGoal() {
    if (!doc) return;
    const goal = Math.max(0, Math.round(Number(goalInput) || 0));
    setBusy(true);
    try {
      const updated = await client.updateWritingDocument(workspaceId, doc.id, { wordGoal: goal });
      setDoc(updated);
      setPanel(null);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not save word goal.');
    } finally {
      setBusy(false);
    }
  }

  async function resolveSuggestion(action: 'accept' | 'reject') {
    if (!doc?.pendingSuggestion) return;
    setBusy(true);
    try {
      const updated = await client.resolveWritingSuggestion(workspaceId, doc.id, doc.pendingSuggestion.id, { action });
      setDoc(updated);
      await loadOverview();
    } catch (err: any) {
      setError(err?.message || 'Could not resolve suggestion.');
    } finally {
      setBusy(false);
    }
  }

  if (loading && !overview) {
    return <p role="status" className="p-4 text-sm text-text-muted">Loading Writing workspace…</p>;
  }

  const folders = overview?.folders || [];
  const documents = overview?.documents || [];
  const directives = overview?.directives || [];
  const openNotes = (doc?.notes || []).filter((n: any) => n.status !== 'resolved');
  const resolvedNotes = (doc?.notes || []).filter((n: any) => n.status === 'resolved');
  const liveWordCount = editing ? countDocumentWords(markdownToProseMirror(markdownDraft)) : (doc?.wordCount || 0);
  const goalPct = doc?.wordGoal > 0 ? Math.min(100, Math.round((liveWordCount / doc.wordGoal) * 100)) : 0;

  const paperStyle = !useDarkReader && doc?.sheetColor
    ? { backgroundColor: doc.sheetColor, color: isLightHex(doc.sheetColor) ? '#1c2128' : '#f3f4f6' }
    : undefined;

  const renderFolderTree = (parentId: string | null, depth = 0): ReactNode => {
    const childFolders = folders.filter((f: any) => (f.parentId || null) === parentId);
    const childDocs = documents.filter((d: any) => (d.folderId || null) === parentId);
    const pad = Math.min(depth, 3) * 14;
    return (
      <>
        {childFolders.map((folder: any) => {
          const isOpen = expandedFolders[folder.id] !== false;
          return (
            <div key={folder.id}>
              <div style={{ paddingLeft: `${pad + 8}px` }} className="flex min-h-11 items-center gap-1 pr-1">
                <button type="button" onClick={() => setExpandedFolders(prev => ({ ...prev, [folder.id]: !isOpen }))} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left text-xs font-semibold text-text-secondary">
                  {isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  <Folder size={15} className="shrink-0 text-accent" />
                  <span className="truncate">{folder.name}</span>
                </button>
                <button type="button" aria-label={`Actions for folder ${folder.name}`} onClick={e => { menuAnchorRef.current = e.currentTarget; setMenuTarget({ kind: 'folder', item: folder }); }} className="grid size-10 shrink-0 place-items-center text-text-muted">
                  <MoreHorizontal size={16} />
                </button>
              </div>
              {isOpen && renderFolderTree(folder.id, depth + 1)}
            </div>
          );
        })}
        {childDocs.map((item: any) => (
          <div key={item.id} style={{ paddingLeft: `${pad + 12}px` }} className={`flex min-h-11 items-center gap-1 rounded-control pr-1 ${item.id === activeDocId ? 'bg-accent/15 text-accent' : 'text-text-secondary'}`}>
            <button type="button" onClick={() => { setActiveDocId(item.id); setEditing(false); onChaptersClose?.(); }} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left text-xs font-medium">
              {item.inWorldItemId ? <ScrollText size={15} className="shrink-0 text-entity-item" /> : <FileText size={15} className="shrink-0 opacity-70" />}
              <span className="min-w-0 flex-1 truncate">{item.title}</span>
              {item.hasPendingSuggestion && <span className="shrink-0 rounded-full bg-accent/20 px-1.5 py-0.5 text-[0.625rem] font-semibold text-accent">Review</span>}
            </button>
            <button type="button" aria-label={`Actions for chapter ${item.title}`} onClick={e => { menuAnchorRef.current = e.currentTarget; setMenuTarget({ kind: 'doc', item }); }} className="grid size-10 shrink-0 place-items-center text-text-muted">
              <MoreHorizontal size={16} />
            </button>
          </div>
        ))}
      </>
    );
  };

  return (
    <section aria-label="Writing workspace" className="flex min-h-0 flex-1 flex-col">
      {error && (
        <div role="alert" className="mx-3 mt-2 flex shrink-0 items-center justify-between gap-2 rounded-control border border-status-warning/40 bg-status-warning/10 p-3 text-xs text-text-secondary">
          <span>{error}</span>
          {activeDocId && <button type="button" onClick={() => { setEditing(false); void loadDocument(activeDocId); }} className="min-h-10 font-semibold text-accent">Reload</button>}
        </div>
      )}

      {!doc && !docLoading ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center p-6 text-center">
          <BookOpen size={36} className="mb-3 text-accent opacity-80" aria-hidden="true" />
          <h2 className="text-base font-semibold text-text-primary">No chapters yet</h2>
          <p className="mt-1 max-w-xs text-sm text-text-muted">Create your first chapter or open the chapter drawer to manage folders and directives.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button type="button" disabled={busy} onClick={() => void createChapter(null)} className="flex min-h-11 items-center gap-1.5 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent">
              <Plus size={16} />New chapter
            </button>
            <button type="button" onClick={() => setPanel('directives')} className="min-h-11 rounded-control border border-border-default bg-surface-panel px-4 text-xs font-semibold text-text-secondary">
              Directives ({directives.filter((d: any) => d.enabled).length})
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex shrink-0 items-center gap-2 border-b border-border-subtle px-3 py-2">
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-sm font-semibold text-text-primary">{doc?.title || 'Loading…'}</h2>
              <p className="text-xs text-text-muted tabular-nums">
                {liveWordCount.toLocaleString()} {liveWordCount === 1 ? 'word' : 'words'}
                {doc?.wordGoal > 0 ? ` · ${goalPct}% of ${doc.wordGoal.toLocaleString()}` : ''}
                {doc?.inWorldText?.itemName ? ` · In-world: ${doc.inWorldText.itemName}` : ''}
              </p>
            </div>
            {!editing && (
              <>
                <button
                  type="button"
                  aria-label={useDarkReader ? 'Use chapter paper theme' : 'Use dark reader theme'}
                  onClick={() => setUseDarkReader(v => !v)}
                  className="grid size-11 shrink-0 place-items-center rounded-control text-text-muted hover:bg-tint/5"
                >
                  {useDarkReader ? <Sun size={18} /> : <Moon size={18} />}
                </button>
                <button
                  type="button"
                  disabled={!doc || Boolean(doc.pendingSuggestion)}
                  onClick={startEditing}
                  className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-control bg-accent px-3.5 text-xs font-semibold text-on-accent disabled:opacity-40"
                >
                  <Edit3 size={15} />Edit
                </button>
              </>
            )}
          </div>

          {editing ? (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto p-4">
                <input
                  type="text"
                  value={titleDraft}
                  onChange={e => setTitleDraft(e.target.value)}
                  placeholder="Chapter title"
                  aria-label="Chapter title"
                  className="field-input min-h-11 px-3 py-2 text-base font-semibold"
                />
                {hasRichDesktopNodes(doc?.content) && (
                  <p className="rounded-control border border-border-subtle bg-surface-inset px-3 py-2 text-xs text-text-muted">
                    Editing in mobile Markdown mode. Desktop tables and inline entity links can be refined in desktop Kallamo.
                  </p>
                )}
                <textarea
                  ref={textareaRef}
                  value={markdownDraft}
                  onChange={e => setMarkdownDraft(e.target.value)}
                  placeholder="Write your chapter…"
                  aria-label="Chapter content"
                  className="field-input min-h-60 flex-1 resize-none px-3.5 py-3 font-serif text-[16px] leading-relaxed"
                />
              </div>
              <div className="shrink-0 border-t border-border-subtle bg-surface-rail px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                <div className="mb-2 flex gap-1.5 overflow-x-auto pb-0.5">
                  {[
                    { label: 'H2', pre: '## ', suf: '' },
                    { label: 'Bold', pre: '**', suf: '**' },
                    { label: 'Italic', pre: '*', suf: '*' },
                    { label: 'Quote', pre: '> ', suf: '' },
                    { label: 'Scene Break', pre: '\n\n* * *\n\n', suf: '' },
                  ].map(btn => (
                    <button key={btn.label} type="button" onClick={() => applyFormat(btn.pre, btn.suf)} className="min-h-9 shrink-0 rounded-control border border-border-default bg-surface-input px-2.5 text-xs font-semibold text-text-secondary">
                      {btn.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button type="button" onClick={() => setEditing(false)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
                  <button type="button" disabled={busy} onClick={() => void saveDocument()} className="flex min-h-11 items-center gap-1.5 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40">
                    <Check size={15} />{busy ? 'Saving…' : 'Save chapter'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5" style={paperStyle}>
                {docLoading && !doc ? (
                  <p role="status" className="text-sm text-text-muted">Loading chapter…</p>
                ) : (
                  <article className="writing-prose mx-auto max-w-2xl font-serif text-base leading-relaxed">
                    {renderProseNode(doc?.content, 0, entity => setEntityPeek(entity))}
                    {doc?.pendingSuggestion && (
                      <div className="mt-5 rounded-card border border-status-success/40 bg-surface-panel p-4 font-sans text-text-primary">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="eyebrow text-status-success">Pending AI {doc.pendingSuggestion.channel}</span>
                          {doc.pendingSuggestion.status === 'flagged' && <span className="text-xs font-semibold text-status-warning">Truncated</span>}
                        </div>
                        {doc.pendingSuggestion.originalText && (
                          <p className="wd-diff-removed mb-2 px-2 py-1 text-xs">{doc.pendingSuggestion.originalText}</p>
                        )}
                        <div className="wd-diff-block-added text-sm">
                          <div className="wd-diff-block-tag">Proposed text</div>
                          <p className="whitespace-pre-wrap">{doc.pendingSuggestion.proposedText}</p>
                        </div>
                        <div className="mt-3 flex justify-end gap-2">
                          <button type="button" disabled={busy} onClick={() => void resolveSuggestion('reject')} className="min-h-11 rounded-control border border-border-default px-4 text-xs font-semibold text-text-secondary">Reject</button>
                          <button type="button" disabled={busy} onClick={() => void resolveSuggestion('accept')} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent">Accept</button>
                        </div>
                      </div>
                    )}
                  </article>
                )}
              </div>

              <div className="flex shrink-0 items-center justify-around gap-1 border-t border-border-subtle bg-surface-rail px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]">
                {onOpenChapters && (
                  <button type="button" onClick={onOpenChapters} className="flex min-h-11 flex-1 flex-col items-center justify-center rounded-control text-[0.6875rem] font-medium text-text-secondary">
                    <BookOpen size={16} /><span>Chapters</span>
                  </button>
                )}
                <button type="button" onClick={() => setPanel('notes')} className="flex min-h-11 flex-1 flex-col items-center justify-center rounded-control text-[0.6875rem] font-medium text-text-secondary">
                  <StickyNote size={16} /><span>Notes ({openNotes.length})</span>
                </button>
                <button type="button" onClick={() => setPanel('analyses')} className="flex min-h-11 flex-1 flex-col items-center justify-center rounded-control text-[0.6875rem] font-medium text-text-secondary">
                  <Sparkles size={16} /><span>Analyses ({(doc?.analyses || []).length})</span>
                </button>
                <button type="button" onClick={() => setPanel('directives')} className="flex min-h-11 flex-1 flex-col items-center justify-center rounded-control text-[0.6875rem] font-medium text-text-secondary">
                  <ListChecks size={16} /><span>Directives ({directives.filter((d: any) => d.enabled).length})</span>
                </button>
                <button type="button" onClick={() => setPanel('goal')} className="flex min-h-11 flex-1 flex-col items-center justify-center rounded-control text-[0.6875rem] font-medium text-text-secondary">
                  <Target size={16} /><span>Goal</span>
                </button>
              </div>
            </>
          )}
        </>
      )}

      {chaptersOpen && onChaptersClose && (
        <Dialog sidebar label="Chapters and folders" onClose={onChaptersClose}>
          <section className="flex h-full flex-col pt-[env(safe-area-inset-top)]">
            <header className="ws-head flex min-h-12 shrink-0 items-center justify-between border-b pl-4 pr-1.5">
              <h2 className="text-xs font-bold tracking-[0.14em] text-accent uppercase">Chapters</h2>
              <button type="button" aria-label="Close chapters" onClick={onChaptersClose} className="grid size-11 place-items-center text-text-secondary"><X size={20} /></button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto p-2">
              {renderFolderTree(null)}
              {!documents.length && !folders.length && <p className="p-3 text-xs text-text-muted">No chapters or folders yet.</p>}
              {creatingFolder && (
                <div className="mt-2 flex items-center gap-1.5 px-2">
                  <input type="text" value={folderNameInput} onChange={e => setFolderNameInput(e.target.value)} placeholder="Folder name" aria-label="New folder name" className="field-input min-h-10 px-2.5 text-[16px]" />
                  <button type="button" disabled={busy || !folderNameInput.trim()} onClick={() => void createFolder()} className="min-h-10 rounded-control bg-accent px-3 text-xs font-semibold text-on-accent">Add</button>
                </div>
              )}
            </div>
            <footer className="flex shrink-0 gap-2 border-t border-border-subtle p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <button type="button" disabled={busy} onClick={() => void createChapter(null)} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-control bg-accent text-xs font-semibold text-on-accent">
                <Plus size={15} />Chapter
              </button>
              <button type="button" onClick={() => setCreatingFolder(v => !v)} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-control border border-border-default bg-surface-input text-xs font-semibold text-text-secondary">
                <FolderPlus size={15} />Folder
              </button>
            </footer>
          </section>
        </Dialog>
      )}

      {menuTarget && (
        <AnchoredMenu anchor={menuAnchorRef} menuLabel="Chapter actions" close={() => setMenuTarget(null)}>
          <button type="button" role="menuitem" onClick={() => { const t = menuTarget; setMenuTarget(null); setRenameTarget(t); setRenameDraft(t.kind === 'doc' ? t.item.title : t.item.name); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
            <Edit3 size={15} />Rename
          </button>
          {menuTarget.kind === 'doc' && (
            <button type="button" role="menuitem" onClick={() => { const item = menuTarget.item; setMenuTarget(null); setMoveDoc(item); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-text-primary hover:bg-surface-hover">
              <Folder size={15} />Move to folder…
            </button>
          )}
          <div className="my-1 border-t border-border-subtle" />
          <button type="button" role="menuitem" onClick={() => { const t = menuTarget; setMenuTarget(null); setConfirmDelete(t); }} className="flex min-h-11 w-full items-center gap-2 rounded-control px-3 text-left text-xs font-medium text-status-danger hover:bg-surface-danger">
            <Trash2 size={15} />Delete
          </button>
        </AnchoredMenu>
      )}

      {renameTarget && (
        <Dialog label="Rename item" onClose={() => setRenameTarget(null)} className="surface-rail max-w-md border border-border-default p-4">
          <h3 className="mb-3 text-base font-semibold">Rename {renameTarget.kind === 'doc' ? 'chapter' : 'folder'}</h3>
          <input type="text" value={renameDraft} onChange={e => setRenameDraft(e.target.value)} className="field-input min-h-11 px-3 py-2 text-[16px]" />
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setRenameTarget(null)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
            <button type="button" disabled={busy || !renameDraft.trim()} onClick={() => void submitRename()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent">Save</button>
          </div>
        </Dialog>
      )}

      {moveDoc && (
        <Dialog label="Move chapter to folder" onClose={() => setMoveDoc(null)} className="surface-rail max-w-md border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">Move "{moveDoc.title}"</h3>
            <button type="button" aria-label="Close" onClick={() => setMoveDoc(null)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <div className="space-y-1.5">
            <button type="button" onClick={() => void submitMove(null)} className={`flex min-h-11 w-full items-center gap-2 rounded-control border px-3 text-xs font-semibold ${!moveDoc.folderId ? 'border-accent bg-accent/15 text-accent' : 'border-border-subtle bg-surface-panel text-text-secondary'}`}>Top level (no folder)</button>
            {folders.map((f: any) => (
              <button key={f.id} type="button" onClick={() => void submitMove(f.id)} className={`flex min-h-11 w-full items-center gap-2 rounded-control border px-3 text-xs font-semibold ${moveDoc.folderId === f.id ? 'border-accent bg-accent/15 text-accent' : 'border-border-subtle bg-surface-panel text-text-secondary'}`}>
                <Folder size={15} />{f.name}
              </button>
            ))}
          </div>
        </Dialog>
      )}

      {confirmDelete && (
        <Dialog label="Confirm delete" onClose={() => setConfirmDelete(null)} className="surface-rail max-w-md border border-border-default p-4">
          <h3 className="text-base font-semibold">Delete {confirmDelete.kind === 'doc' ? `"${confirmDelete.item.title}"` : `folder "${confirmDelete.item.name}"`}?</h3>
          <p className="mt-1.5 text-sm text-text-muted">{confirmDelete.kind === 'folder' ? 'All nested folders and chapters inside will also be permanently deleted.' : 'This permanently deletes the chapter and its notes.'}</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmDelete(null)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void submitDelete()} className="min-h-11 rounded-control bg-danger-solid px-4 text-xs font-semibold text-on-danger">Delete</button>
          </div>
        </Dialog>
      )}

      {entityPeek && (
        <Dialog label={entityPeek.name} onClose={() => setEntityPeek(null)} className="surface-rail max-w-md border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <p className="eyebrow">{entityPeek.type}</p>
              <h3 className="text-base font-semibold text-text-primary">{entityPeek.name}</h3>
            </div>
            <button type="button" aria-label="Close" onClick={() => setEntityPeek(null)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          {onOpenEntity && (
            <button type="button" onClick={() => { const id = entityPeek.id; setEntityPeek(null); onOpenEntity(id); }} className="min-h-11 w-full rounded-control bg-accent text-xs font-semibold text-on-accent">
              Open in Worldbuild
            </button>
          )}
        </Dialog>
      )}

      {panel === 'notes' && doc && (
        <Dialog label="Chapter notes" onClose={() => setPanel(null)} className="surface-rail max-h-[80dvh] border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">Notes</h3>
            <button type="button" aria-label="Close notes" onClick={() => setPanel(null)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <div className="mb-3 flex gap-2">
            <input type="text" value={noteInput} onChange={e => setNoteInput(e.target.value)} placeholder="Add a revision note…" aria-label="New note" className="field-input min-h-11 flex-1 px-3 py-2 text-[16px]" />
            <button type="button" disabled={busy || !noteInput.trim()} onClick={() => void addNote()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40">Add</button>
          </div>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {openNotes.map((note: any) => (
              <div key={note.id} className="rounded-card border border-border-subtle bg-surface-panel p-3">
                {note.excerpt && <p className="mb-1.5 border-l-2 border-accent/60 pl-2 text-xs italic text-text-muted">"{note.excerpt}"</p>}
                <p className="whitespace-pre-wrap text-xs text-text-primary">{note.body}</p>
                <div className="mt-2 flex justify-end gap-2">
                  <button type="button" onClick={() => void toggleNoteStatus(note)} className="min-h-9 px-2 text-xs font-semibold text-status-success">Resolve</button>
                  <button type="button" onClick={() => void removeNote(note.id)} className="min-h-9 px-2 text-xs font-semibold text-status-danger">Delete</button>
                </div>
              </div>
            ))}
            {!openNotes.length && <p className="caption">No open notes for this chapter.</p>}
            {resolvedNotes.length > 0 && (
              <details className="pt-2">
                <summary className="cursor-pointer text-xs font-semibold text-text-muted">Resolved ({resolvedNotes.length})</summary>
                <div className="mt-2 space-y-2">
                  {resolvedNotes.map((note: any) => (
                    <div key={note.id} className="rounded-card border border-border-subtle bg-surface-input p-3 opacity-70">
                      <p className="text-xs text-text-secondary line-through">{note.body}</p>
                      <button type="button" onClick={() => void toggleNoteStatus(note)} className="mt-1 min-h-9 text-xs font-semibold text-accent">Reopen</button>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        </Dialog>
      )}

      {panel === 'analyses' && doc && (
        <Dialog label="Chapter AI analyses" onClose={() => setPanel(null)} className="surface-rail max-h-[80dvh] border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">AI Analyses</h3>
            <button type="button" aria-label="Close analyses" onClick={() => setPanel(null)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <div className="max-h-80 space-y-3 overflow-y-auto">
            {!(doc.analyses || []).length && <p className="caption">No AI analyses saved for this chapter yet.</p>}
            {(doc.analyses || []).map((analysis: any) => (
              <div key={analysis.id} className="rounded-card border border-border-subtle bg-surface-panel p-3">
                {analysis.instruction && <p className="mb-1.5 text-xs font-semibold text-accent">{analysis.instruction}</p>}
                {analysis.excerpt && <p className="mb-2 border-l-2 border-border-strong pl-2 text-xs italic text-text-muted">"{analysis.excerpt}"</p>}
                <MessageMarkdown content={analysis.body} />
                <div className="mt-2 flex justify-end">
                  <button type="button" disabled={busy} onClick={() => void addNote(analysis.body, 'ai', analysis.excerpt || null)} className="min-h-10 rounded-control border border-border-default px-3 text-xs font-semibold text-accent">Save as note</button>
                </div>
              </div>
            ))}
          </div>
        </Dialog>
      )}

      {panel === 'directives' && (
        <Dialog label="Writing directives" onClose={() => setPanel(null)} className="surface-rail max-h-[80dvh] border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">Pinned Directives</h3>
            <button type="button" aria-label="Close directives" onClick={() => setPanel(null)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <p className="caption mb-3">Always sent to the AI during Writing Desk invocations in this workspace.</p>
          <div className="mb-3 flex gap-2">
            <input type="text" value={directiveInput} onChange={e => setDirectiveInput(e.target.value)} placeholder="Add a style or continuity rule…" aria-label="New directive" className="field-input min-h-11 flex-1 px-3 py-2 text-[16px]" />
            <button type="button" disabled={busy || !directiveInput.trim()} onClick={() => void addDirective()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-40">Add</button>
          </div>
          <div className="max-h-72 space-y-2 overflow-y-auto">
            {directives.map((d: any) => (
              <div key={d.id} className={`flex items-center gap-2.5 rounded-card border border-border-subtle bg-surface-panel p-3 ${!d.enabled ? 'opacity-55' : ''}`}>
                <p className="min-w-0 flex-1 text-xs text-text-primary">{d.text}</p>
                <button
                  type="button"
                  role="switch"
                  aria-checked={d.enabled}
                  aria-label="Toggle directive"
                  onClick={() => void toggleDirective(d)}
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border ${d.enabled ? 'border-accent bg-accent' : 'border-border-default bg-surface-input'}`}
                >
                  <span className={`inline-block size-4 rounded-full transition-transform ${d.enabled ? 'translate-x-5 bg-on-accent' : 'translate-x-1 bg-text-muted'}`} />
                </button>
                <button type="button" aria-label="Delete directive" onClick={() => void removeDirective(d.id)} className="grid size-10 shrink-0 place-items-center text-status-danger"><Trash2 size={15} /></button>
              </div>
            ))}
            {!directives.length && <p className="caption">No pinned directives yet.</p>}
          </div>
        </Dialog>
      )}

      {panel === 'goal' && doc && (
        <Dialog label="Chapter word goal" onClose={() => setPanel(null)} className="surface-rail max-w-md border border-border-default p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-base font-semibold">Word Goal</h3>
            <button type="button" aria-label="Close" onClick={() => setPanel(null)} className="grid size-11 place-items-center"><X size={20} /></button>
          </div>
          <input type="number" min={0} step={250} value={goalInput} onChange={e => setGoalInput(e.target.value)} aria-label="Target words" className="field-input min-h-11 px-3 py-2 text-[16px] tabular-nums" />
          <p className="caption mt-2">Set to 0 to clear the goal. Print page setup, PDF pagination, and book export stay in desktop Kallamo.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setPanel(null)} className="min-h-11 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void saveWordGoal()} className="min-h-11 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent">Save goal</button>
          </div>
        </Dialog>
      )}
    </section>
  );
}
