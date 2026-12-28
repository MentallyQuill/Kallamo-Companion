import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowLeft, ArrowUp, Check, Download, Plus,
  Search, Trash2, Upload,
} from 'lucide-react';
import { Dialog } from '../components/Dialog';
import { KallamoLogo } from '../components/KallamoLogo';
import type { createCompanionClient } from '../lib/api-client';
import { downloadBase64File } from '../lib/file-transfer';
import { DesktopTitleBar } from './DesktopTitleBar';

type Client = ReturnType<typeof createCompanionClient>;
type LibraryTab = 'profiles' | 'workflows' | 'variables';

const PROFILE_COLORS = ['#FBCB2D', '#2DD4BF', '#60A5FA', '#F472B6', '#A78BFA', '#FB923C', '#34D399', '#F87171'];

export function DesktopLibraryScreen({
  client,
  onBack,
  onSettings,
}: {
  client: Client;
  onBack: () => void;
  onSettings?: () => void;
}) {
  const [tab, setTab] = useState<LibraryTab>('profiles');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [connections, setConnections] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [variables, setVariables] = useState<any[]>([]);

  // Profile editor
  const [profileQuery, setProfileQuery] = useState('');
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [profDraft, setProfDraft] = useState<any>(null);
  const [confirmDeleteProfile, setConfirmDeleteProfile] = useState<any>(null);

  // Workflow editor
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
  const [wfDraft, setWfDraft] = useState<any>(null);
  const [confirmDeleteWf, setConfirmDeleteWf] = useState<any>(null);

  // Variable editor
  const [varName, setVarName] = useState('');
  const [varKey, setVarKey] = useState('');
  const [varValue, setVarValue] = useState('');
  const [varDesc, setVarDesc] = useState('');
  const [editingVarId, setEditingVarId] = useState<string | null>(null);

  const loadAll = useCallback(async (signal?: AbortSignal) => {
    setError('');
    try {
      const [connRes, profRes, wfRes, varRes] = await Promise.all([
        client.listLibraryConnections(signal).catch(() => ({ items: [] })),
        client.listLibraryProfiles(signal).catch(() => ({ items: [] })),
        client.listLibraryWorkflows(signal).catch(() => ({ items: [] })),
        client.listLibraryVariables(signal).catch(() => ({ items: [] })),
      ]);
      if (signal?.aborted) return;
      const nextConns = connRes?.items || [];
      const nextProfs = profRes?.items || [];
      const nextWfs = wfRes?.items || [];
      const nextVars = varRes?.items || [];
      setConnections(nextConns);
      setProfiles(nextProfs);
      setWorkflows(nextWfs);
      setVariables(nextVars);
      setSelectedProfileId(cur => (cur && nextProfs.some((p: any) => p.id === cur) ? cur : nextProfs[0]?.id || null));
      setSelectedWorkflowId(cur => (cur && nextWfs.some((w: any) => w.id === cur) ? cur : nextWfs[0]?.id || null));
    } catch (err: any) {
      if (!signal?.aborted) setError(err?.message || 'Could not load Library.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    const controller = new AbortController();
    void loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  useEffect(() => {
    if (selectedProfileId === '__new__') return;
    const found = profiles.find(p => p.id === selectedProfileId);
    setProfDraft(found ? { ...found } : null);
  }, [selectedProfileId, profiles]);

  useEffect(() => {
    if (selectedWorkflowId === '__new__') return;
    const found = workflows.find(w => w.id === selectedWorkflowId);
    setWfDraft(found ? { ...found, steps: Array.isArray(found.steps) ? found.steps.map((s: any) => ({ ...s })) : [] } : null);
  }, [selectedWorkflowId, workflows]);

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(cur => (cur === msg ? '' : cur)), 3000);
  };

  const filteredProfiles = useMemo(() => {
    const q = profileQuery.trim().toLowerCase();
    return q ? profiles.filter(p => p.name.toLowerCase().includes(q) || (p.model || '').toLowerCase().includes(q)) : profiles;
  }, [profiles, profileQuery]);

  const selectedConnection = connections.find(c => c.id === profDraft?.apiProfileId) || null;
  const availableModels: string[] = selectedConnection?.models || [];

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    if (!profDraft?.name?.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: profDraft.name.trim(),
        description: profDraft.description || '',
        color: profDraft.color || '#FBCB2D',
        apiProfileId: profDraft.apiProfileId || null,
        model: profDraft.model || '',
        temperature: Number(profDraft.temperature ?? 0.7),
        maxTokens: Number(profDraft.maxTokens ?? 4096),
        systemPrompt: profDraft.systemPrompt || '',
      };
      const saved = selectedProfileId === '__new__'
        ? await client.createLibraryProfile(payload)
        : await client.updateLibraryProfile(profDraft.id, payload);
      await loadAll();
      if (saved?.id) setSelectedProfileId(saved.id);
      flash('AI profile saved.');
    } catch (err: any) {
      setError(err?.message || 'Could not save AI profile.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteProfile() {
    if (!confirmDeleteProfile || busy) return;
    setBusy(true);
    try {
      await client.deleteLibraryProfile(confirmDeleteProfile.id);
      setConfirmDeleteProfile(null);
      await loadAll();
      flash('AI profile deleted.');
    } catch (err: any) {
      setError(err?.message || 'Could not delete AI profile.');
    } finally {
      setBusy(false);
    }
  }

  function exportProfileJson(profile: any) {
    const payload = {
      format: 'kallamo-profile',
      version: 1,
      name: profile.name,
      description: profile.description || '',
      color: profile.color || '#FBCB2D',
      model: profile.model || '',
      temperature: profile.temperature ?? 0.7,
      maxTokens: profile.maxTokens ?? 4096,
      systemPrompt: profile.systemPrompt || '',
    };
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload, null, 2))));
    downloadBase64File(`${profile.name.replace(/[^a-zA-Z0-9._ -]/g, '').trim() || 'profile'}.klp`, 'application/json', b64);
  }

  async function importProfileFile(file: File) {
    setBusy(true);
    setError('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const created = await client.createLibraryProfile({
        name: parsed.name || file.name.replace(/\.(klp|json)$/i, ''),
        description: parsed.description || '',
        color: parsed.color || '#FBCB2D',
        model: parsed.model || '',
        temperature: parsed.temperature ?? 0.7,
        maxTokens: parsed.maxTokens ?? 4096,
        systemPrompt: parsed.systemPrompt || '',
      });
      await loadAll();
      if (created?.id) setSelectedProfileId(created.id);
      flash(`Imported profile “${created?.name || 'profile'}”.`);
    } catch (err: any) {
      setError(err?.message || 'Could not import .klp file.');
    } finally {
      setBusy(false);
    }
  }

  async function saveWorkflow(event: React.FormEvent) {
    event.preventDefault();
    if (!wfDraft?.name?.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      const payload = {
        name: wfDraft.name.trim(),
        entryProfileId: wfDraft.steps?.[0]?.profileId || wfDraft.entryProfileId || null,
        steps: wfDraft.steps || [],
      };
      const saved = selectedWorkflowId === '__new__'
        ? await client.createLibraryWorkflow(payload)
        : await client.updateLibraryWorkflow(wfDraft.id, payload);
      await loadAll();
      if (saved?.id) setSelectedWorkflowId(saved.id);
      flash('Workflow saved.');
    } catch (err: any) {
      setError(err?.message || 'Could not save workflow.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteWorkflow() {
    if (!confirmDeleteWf || busy) return;
    setBusy(true);
    try {
      await client.deleteLibraryWorkflow(confirmDeleteWf.id);
      setConfirmDeleteWf(null);
      await loadAll();
      flash('Workflow deleted.');
    } catch (err: any) {
      setError(err?.message || 'Could not delete workflow.');
    } finally {
      setBusy(false);
    }
  }

  async function submitVariable(event: React.FormEvent) {
    event.preventDefault();
    if (!varName.trim() || !varKey.trim() || busy) return;
    setBusy(true);
    setError('');
    try {
      await client.saveLibraryVariable({
        ...(editingVarId ? { id: editingVarId } : {}),
        name: varName.trim(),
        key: varKey.trim(),
        value: varValue,
        description: varDesc.trim(),
      });
      setEditingVarId(null);
      setVarName('');
      setVarKey('');
      setVarValue('');
      setVarDesc('');
      await loadAll();
      flash('Variable saved.');
    } catch (err: any) {
      setError(err?.message || 'Could not save variable.');
    } finally {
      setBusy(false);
    }
  }

  const startNewProfile = () => {
    setTab('profiles');
    setSelectedProfileId('__new__');
    const firstConn = connections.find(c => c.hasKey) || connections[0];
    setProfDraft({
      name: '',
      description: '',
      color: '#FBCB2D',
      apiProfileId: firstConn?.id || '',
      model: firstConn?.models?.[0] || '',
      temperature: 0.7,
      maxTokens: 4096,
      systemPrompt: '',
    });
  };

  const startNewWorkflow = () => {
    setTab('workflows');
    setSelectedWorkflowId('__new__');
    setWfDraft({ name: '', steps: [{ profileId: profiles[0]?.id || '', label: 'Step 1', instruction: '' }] });
  };

  const startNewVariable = () => {
    setTab('variables');
    setEditingVarId(null);
    setVarName('');
    setVarKey('');
    setVarValue('');
    setVarDesc('');
  };

  const filteredWorkflows = useMemo(() => {
    const q = profileQuery.trim().toLowerCase();
    return q ? workflows.filter(w => String(w.name || '').toLowerCase().includes(q)) : workflows;
  }, [workflows, profileQuery]);

  const filteredVariables = useMemo(() => {
    const q = profileQuery.trim().toLowerCase();
    return q ? variables.filter(v => `${v.name} ${v.key} ${v.value}`.toLowerCase().includes(q)) : variables;
  }, [variables, profileQuery]);

  const railAction = tab === 'profiles'
    ? { label: 'New profile', onNew: startNewProfile, canImport: true }
    : tab === 'workflows'
      ? { label: 'New workflow', onNew: startNewWorkflow, canImport: false }
      : { label: 'New variable', onNew: startNewVariable, canImport: false };

  return (
    <main aria-label="Library" className="workspace-frame relative flex min-h-0 flex-row overflow-hidden bg-surface-canvas text-text-primary">
      <DesktopTitleBar onHome={onBack} libraryActive onSettings={onSettings} />

      {/* Left LibraryRail — exact 1:1 match to LibraryInspector.jsx:12-49 */}
      <aside className="surface-rail flex w-[21.25rem] shrink-0 flex-col border-r border-tint/[0.05] px-4 pt-16 pb-4">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="inline-flex max-w-full items-center gap-1.5 self-start rounded-md px-1 text-[0.8125rem] font-semibold text-text-muted transition-colors hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        >
          <ArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">Workspaces</span>
        </button>

        <div className="mt-3 flex items-center gap-3 px-1">
          <KallamoLogo size={26} animated={false} className="shrink-0" aria-hidden="true" />
          <h1 className="text-[1.375rem] font-extrabold tracking-[-0.02em] text-text-primary">Library</h1>
        </div>

        <div role="tablist" aria-label="Library sections" className="mt-[1.125rem] flex gap-0.5 rounded-[0.5625rem] border border-border-subtle bg-surface-input p-[3px]">
          {([
            { id: 'profiles', label: 'AI profiles', count: profiles.length },
            { id: 'workflows', label: 'Workflows', count: workflows.length },
            { id: 'variables', label: 'Variables', count: variables.length },
          ] as const).map(item => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`flex-1 rounded-[0.4375rem] py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                  active ? 'bg-accent/[0.13] text-accent ring-1 ring-inset ring-accent/45' : 'text-text-subtle hover:text-text-secondary'
                }`}
              >
                {item.label} <span className={`tabular-nums ${active ? 'text-accent/70' : 'text-text-subtle'}`}>{item.count}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={railAction.onNew}
            className="inline-flex min-h-9 flex-[1.4] items-center justify-center gap-1.5 rounded-control bg-accent/90 px-3 text-xs font-semibold text-on-accent shadow-[0_0.375rem_1.125rem_-0.5rem] shadow-accent/50 transition-colors hover:bg-accent"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
            {railAction.label}
          </button>
          {railAction.canImport && (
            <label className="inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-control border border-border-default bg-surface-panel/70 px-3 text-xs font-semibold text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import
              <input type="file" accept=".klp,.json,application/json" className="sr-only" onChange={e => {
                const f = e.target.files?.[0];
                e.currentTarget.value = '';
                if (f) void importProfileFile(f);
              }} />
            </label>
          )}
        </div>

        <div className="relative mt-2.5">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-subtle" aria-hidden="true" />
          <input
            type="search"
            value={profileQuery}
            onChange={e => setProfileQuery(e.target.value)}
            placeholder="Search"
            aria-label="Search the library"
            className="h-8 w-full rounded-control border border-border-default bg-surface-input pr-3 pl-9 text-[0.8125rem] text-text-secondary placeholder:text-text-subtle focus:border-accent focus:outline-none"
          />
        </div>

        <div className="mt-2.5 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto pr-0.5">
          {tab === 'profiles' && (
            <>
              {filteredProfiles.map(prof => {
                const active = selectedProfileId === prof.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => setSelectedProfileId(prof.id)}
                    className={`flex w-full items-center gap-3 rounded-[0.625rem] px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                      active ? 'bg-accent/[0.13] shadow-[inset_3px_0_0_var(--app-accent)]' : 'hover:bg-tint/[0.035]'
                    }`}
                  >
                    <span
                      className="grid size-8 shrink-0 place-items-center rounded-[0.5625rem] border border-tint/10 bg-surface-panel text-xs font-bold"
                      style={{ color: prof.color || '#FBCB2D' }}
                      aria-hidden="true"
                    >
                      {(prof.name || 'P').slice(0, 1).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[0.8125rem] font-semibold ${active ? 'text-text-primary' : 'text-text-secondary'}`}>{prof.name}</span>
                      <span className="block truncate">
                        {prof.needsSetup
                          ? <span className="text-xs font-semibold text-status-setup">Needs a model</span>
                          : <span className="font-mono text-[0.6875rem] text-text-subtle">{prof.model || prof.connectionName || 'No model'}</span>}
                      </span>
                    </span>
                  </button>
                );
              })}
              {!filteredProfiles.length && <p className="caption px-2 py-3">No profiles yet.</p>}
            </>
          )}

          {tab === 'workflows' && (
            <>
              {filteredWorkflows.map(wf => {
                const active = selectedWorkflowId === wf.id;
                const count = (wf.steps || []).length;
                return (
                  <button
                    key={wf.id}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => setSelectedWorkflowId(wf.id)}
                    className={`flex w-full items-center gap-3 rounded-[0.625rem] px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                      active ? 'bg-accent/[0.13] shadow-[inset_3px_0_0_var(--app-accent)]' : 'hover:bg-tint/[0.035]'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[0.8125rem] font-semibold ${active ? 'text-text-primary' : 'text-text-secondary'}`}>{wf.name}</span>
                      <span className="caption block">{count} {count === 1 ? 'step' : 'steps'}</span>
                    </span>
                  </button>
                );
              })}
              {!filteredWorkflows.length && <p className="caption px-2 py-3">No workflows yet.</p>}
            </>
          )}

          {tab === 'variables' && (
            <>
              {filteredVariables.map(v => {
                const active = editingVarId === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => { setEditingVarId(v.id); setVarName(v.name); setVarKey(v.key); setVarValue(v.value); setVarDesc(v.description || ''); }}
                    className={`flex w-full items-center gap-3 rounded-[0.625rem] px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
                      active ? 'bg-accent/[0.13] shadow-[inset_3px_0_0_var(--app-accent)]' : 'hover:bg-tint/[0.035]'
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      <span className={`block truncate text-[0.8125rem] font-semibold ${active ? 'text-text-primary' : 'text-text-secondary'}`}>{v.name}</span>
                      <span className="block truncate font-mono text-[0.6875rem] text-accent">{`{{${v.key}}}`}</span>
                    </span>
                  </button>
                );
              })}
              {!filteredVariables.length && <p className="caption px-2 py-3">No variables yet.</p>}
            </>
          )}
        </div>
      </aside>

      {/* Right detail / editor pane */}
      <div className="surface-page flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto px-10 pt-14 pb-16">
        {notice && <div role="status" className="mx-auto mb-3 w-full max-w-3xl text-xs font-medium text-status-success">{notice}</div>}
        {error && (
          <div role="alert" className="mx-auto mb-4 w-full max-w-3xl rounded-control border border-status-warning/40 bg-status-warning/10 p-3 text-xs text-text-secondary">
            {error}
          </div>
        )}

        {loading ? (
          <p role="status" className="mx-auto w-full max-w-3xl text-sm text-text-muted">Loading Library…</p>
        ) : tab === 'profiles' ? (
          <section className="mx-auto w-full max-w-3xl">
            {!profDraft ? (
              <p className="text-sm text-text-muted">Select an AI profile or create a new one.</p>
            ) : (
              <form onSubmit={saveProfile} className="mx-auto max-w-3xl space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
                  <div>
                    <h2 className="text-lg font-bold text-text-primary">{selectedProfileId === '__new__' ? 'New AI Profile' : profDraft.name}</h2>
                    <p className="caption">Pick any connection already configured in Kallamo desktop. API keys stay on the host PC.</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedProfileId !== '__new__' && (
                      <>
                        <button type="button" onClick={() => exportProfileJson(profDraft)} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-border-default bg-surface-input px-3 text-xs font-semibold text-text-secondary hover:bg-surface-hover">
                          <Download size={14} />Export .klp
                        </button>
                        <button type="button" onClick={() => setConfirmDeleteProfile(profDraft)} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-status-danger/40 px-3 text-xs font-semibold text-status-danger hover:bg-surface-danger">
                          <Trash2 size={14} />Delete
                        </button>
                      </>
                    )}
                    <button type="submit" disabled={busy || !profDraft.name?.trim()} className="inline-flex h-9 items-center gap-1.5 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-45">
                      <Check size={14} />{busy ? 'Saving…' : 'Save profile'}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="block">
                    <span className="eyebrow mb-1.5 block">Profile name</span>
                    <input type="text" required value={profDraft.name} onChange={e => setProfDraft({ ...profDraft, name: e.target.value })} className="field-input h-10 px-3 text-sm" />
                  </label>
                  <div>
                    <span className="eyebrow mb-1.5 block">Accent color</span>
                    <div className="flex h-10 items-center gap-2">
                      {PROFILE_COLORS.map(hex => (
                        <button key={hex} type="button" aria-label={`Color ${hex}`} onClick={() => setProfDraft({ ...profDraft, color: hex })}
                          className={`size-6 rounded-full transition-transform ${profDraft.color === hex ? 'scale-115 ring-2 ring-text-primary ring-offset-2 ring-offset-surface-canvas' : ''}`}
                          style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 rounded-card border border-border-subtle bg-surface-panel p-4 md:grid-cols-2">
                  <label className="block">
                    <span className="eyebrow mb-1.5 block">Enabled provider connection</span>
                    <select
                      aria-label="Provider connection"
                      value={profDraft.apiProfileId || ''}
                      onChange={e => {
                        const nextId = e.target.value;
                        const conn = connections.find(c => c.id === nextId);
                        setProfDraft({
                          ...profDraft,
                          apiProfileId: nextId,
                          model: conn?.models?.includes(profDraft.model) ? profDraft.model : (conn?.models?.[0] || profDraft.model || ''),
                        });
                      }}
                      className="field-input h-10 px-3 text-xs"
                    >
                      <option value="">Select desktop connection…</option>
                      {connections.map(conn => (
                        <option key={conn.id} value={conn.id}>
                          {conn.name} ({conn.provider}){conn.hasKey ? '' : ' — needs key on desktop'}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="eyebrow mb-1.5 block">Model</span>
                    {availableModels.length > 0 ? (
                      <select
                        aria-label="Model"
                        value={availableModels.includes(profDraft.model) ? profDraft.model : ''}
                        onChange={e => setProfDraft({ ...profDraft, model: e.target.value })}
                        className="field-input h-10 px-3 text-xs"
                      >
                        <option value="">Choose model…</option>
                        {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
                      </select>
                    ) : (
                      <input type="text" aria-label="Model" value={profDraft.model || ''} onChange={e => setProfDraft({ ...profDraft, model: e.target.value })} placeholder="Model identifier…" className="field-input h-10 px-3 text-xs" />
                    )}
                  </label>
                  <label className="block">
                    <span className="eyebrow mb-1.5 block">Temperature ({Number(profDraft.temperature ?? 0.7).toFixed(2)})</span>
                    <input type="range" min={0} max={2} step={0.05} value={Number(profDraft.temperature ?? 0.7)} onChange={e => setProfDraft({ ...profDraft, temperature: Number(e.target.value) })} className="setting-range mt-2" />
                  </label>
                  <label className="block">
                    <span className="eyebrow mb-1.5 block">Max output tokens</span>
                    <input type="number" min={128} max={128000} step={256} value={Number(profDraft.maxTokens ?? 4096)} onChange={e => setProfDraft({ ...profDraft, maxTokens: Number(e.target.value) })} className="field-input h-10 px-3 text-xs tabular-nums" />
                  </label>
                </div>

                <label className="block">
                  <span className="eyebrow mb-1.5 block">Description</span>
                  <input type="text" value={profDraft.description || ''} onChange={e => setProfDraft({ ...profDraft, description: e.target.value })} placeholder="Short summary of this profile’s role…" className="field-input h-10 px-3 text-xs" />
                </label>

                <label className="block">
                  <span className="eyebrow mb-1.5 block">System prompt</span>
                  <textarea rows={12} value={profDraft.systemPrompt || ''} onChange={e => setProfDraft({ ...profDraft, systemPrompt: e.target.value })} placeholder="Instructions, tone, rules, and character guidance…" className="field-input px-3.5 py-2.5 font-mono text-xs leading-relaxed" />
                </label>
              </form>
            )}
          </section>
        ) : tab === 'workflows' ? (
          <section className="mx-auto w-full max-w-3xl">
            {!wfDraft ? (
              <p className="text-sm text-text-muted">Select a workflow or create a new one.</p>
            ) : (
              <form onSubmit={saveWorkflow} className="mx-auto max-w-3xl space-y-5">
                <div className="flex items-center justify-between gap-3 border-b border-border-subtle pb-4">
                  <h2 className="text-lg font-bold text-text-primary">{selectedWorkflowId === '__new__' ? 'New Workflow' : wfDraft.name}</h2>
                  <div className="flex items-center gap-2">
                    {selectedWorkflowId !== '__new__' && (
                      <button type="button" onClick={() => setConfirmDeleteWf(wfDraft)} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-status-danger/40 px-3 text-xs font-semibold text-status-danger hover:bg-surface-danger">
                        <Trash2 size={14} />Delete
                      </button>
                    )}
                    <button type="submit" disabled={busy || !wfDraft.name?.trim()} className="inline-flex h-9 items-center gap-1.5 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-45">
                      <Check size={14} />{busy ? 'Saving…' : 'Save workflow'}
                    </button>
                  </div>
                </div>
                <label className="block">
                  <span className="eyebrow mb-1.5 block">Workflow name</span>
                  <input type="text" required value={wfDraft.name} onChange={e => setWfDraft({ ...wfDraft, name: e.target.value })} className="field-input h-10 px-3 text-sm" />
                </label>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="eyebrow">Steps ({(wfDraft.steps || []).length})</span>
                    <button
                      type="button"
                      onClick={() => setWfDraft({ ...wfDraft, steps: [...(wfDraft.steps || []), { profileId: profiles[0]?.id || '', label: `Step ${(wfDraft.steps || []).length + 1}`, instruction: '' }] })}
                      className="inline-flex h-8 items-center gap-1 rounded-control bg-accent/15 px-3 text-xs font-semibold text-accent"
                    >
                      <Plus size={13} />Add step
                    </button>
                  </div>
                  {(wfDraft.steps || []).map((step: any, index: number) => (
                    <div key={index} className="space-y-2.5 rounded-card border border-border-subtle bg-surface-panel p-3.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-accent">#{index + 1}</span>
                        <select
                          aria-label={`Step ${index + 1} profile`}
                          value={step.profileId || ''}
                          onChange={e => {
                            const next = [...wfDraft.steps];
                            next[index] = { ...step, profileId: e.target.value };
                            setWfDraft({ ...wfDraft, steps: next });
                          }}
                          className="field-input h-9 flex-1 px-2.5 text-xs"
                        >
                          <option value="">Choose AI profile…</option>
                          {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                        <button type="button" disabled={index === 0} aria-label="Move step up" onClick={() => {
                          const next = [...wfDraft.steps];
                          [next[index - 1], next[index]] = [next[index], next[index - 1]];
                          setWfDraft({ ...wfDraft, steps: next });
                        }} className="grid size-8 place-items-center rounded text-text-muted hover:bg-tint/5 disabled:opacity-30"><ArrowUp size={14} /></button>
                        <button type="button" disabled={index === wfDraft.steps.length - 1} aria-label="Move step down" onClick={() => {
                          const next = [...wfDraft.steps];
                          [next[index + 1], next[index]] = [next[index], next[index + 1]];
                          setWfDraft({ ...wfDraft, steps: next });
                        }} className="grid size-8 place-items-center rounded text-text-muted hover:bg-tint/5 disabled:opacity-30"><ArrowDown size={14} /></button>
                        <button type="button" aria-label="Remove step" onClick={() => {
                          setWfDraft({ ...wfDraft, steps: wfDraft.steps.filter((_: any, i: number) => i !== index) });
                        }} className="grid size-8 place-items-center rounded text-status-danger hover:bg-surface-danger"><Trash2 size={14} /></button>
                      </div>
                      <input
                        type="text"
                        value={step.instruction || step.prompt || ''}
                        onChange={e => {
                          const next = [...wfDraft.steps];
                          next[index] = { ...step, instruction: e.target.value };
                          setWfDraft({ ...wfDraft, steps: next });
                        }}
                        placeholder="Optional step instruction…"
                        className="field-input h-9 px-3 text-xs"
                      />
                    </div>
                  ))}
                </div>
              </form>
            )}
          </section>
        ) : (
          <section className="mx-auto w-full max-w-3xl space-y-6">
            <form onSubmit={submitVariable} className="space-y-3 rounded-card border border-border-subtle bg-surface-panel p-4">
              <h2 className="text-sm font-bold text-text-primary">{editingVarId ? 'Edit variable' : 'Add global variable'}</h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <input type="text" required value={varName} onChange={e => setVarName(e.target.value)} placeholder="Display name" aria-label="Variable name" className="field-input h-9 px-3 text-xs" />
                <input type="text" required value={varKey} onChange={e => setVarKey(e.target.value)} placeholder="Key (used as {{key}})" aria-label="Variable key" className="field-input h-9 px-3 font-mono text-xs" />
              </div>
              <textarea rows={2} value={varValue} onChange={e => setVarValue(e.target.value)} placeholder="Value…" aria-label="Variable value" className="field-input px-3 py-2 text-xs" />
              <div className="flex items-center justify-end gap-2">
                {editingVarId && <button type="button" onClick={() => { setEditingVarId(null); setVarName(''); setVarKey(''); setVarValue(''); setVarDesc(''); }} className="h-9 rounded-control px-3 text-xs text-text-secondary">Cancel</button>}
                <button type="submit" disabled={busy || !varName.trim() || !varKey.trim()} className="h-9 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-45">
                  {editingVarId ? 'Update variable' : 'Save variable'}
                </button>
              </div>
            </form>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {variables.map(v => (
                <div key={v.id} className="rounded-card border border-border-subtle bg-surface-panel p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-text-primary">{v.name}</div>
                      <code className="text-xs text-accent">{`{{${v.key}}}`}</code>
                    </div>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => { setEditingVarId(v.id); setVarName(v.name); setVarKey(v.key); setVarValue(v.value); setVarDesc(v.description || ''); }} className="rounded px-2 py-1 text-xs font-semibold text-accent hover:bg-tint/5">Edit</button>
                      <button type="button" onClick={async () => { await client.deleteLibraryVariable(v.id); await loadAll(); }} className="rounded px-2 py-1 text-xs font-semibold text-status-danger hover:bg-surface-danger">Delete</button>
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-xs text-text-secondary">{v.value}</p>
                </div>
              ))}
              {!variables.length && <p className="caption">No global variables defined yet.</p>}
            </div>
          </section>
        )}
      </div>

      {confirmDeleteProfile && (
        <Dialog placement="center" label="Delete AI profile" onClose={() => setConfirmDeleteProfile(null)} className="surface-rail max-w-md border border-border-default p-5">
          <h3 className="text-base font-bold">Delete “{confirmDeleteProfile.name}”?</h3>
          <p className="mt-1.5 text-sm text-text-muted">This removes the AI profile from your Kallamo library.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmDeleteProfile(null)} className="min-h-10 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void deleteProfile()} className="min-h-10 rounded-control bg-danger-solid px-4 text-xs font-semibold text-on-danger">Delete</button>
          </div>
        </Dialog>
      )}

      {confirmDeleteWf && (
        <Dialog placement="center" label="Delete workflow" onClose={() => setConfirmDeleteWf(null)} className="surface-rail max-w-md border border-border-default p-5">
          <h3 className="text-base font-bold">Delete “{confirmDeleteWf.name}”?</h3>
          <p className="mt-1.5 text-sm text-text-muted">This removes the workflow from your Kallamo library.</p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmDeleteWf(null)} className="min-h-10 rounded-control px-4 text-xs font-semibold text-text-secondary">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void deleteWorkflow()} className="min-h-10 rounded-control bg-danger-solid px-4 text-xs font-semibold text-on-danger">Delete</button>
          </div>
        </Dialog>
      )}
    </main>
  );
}
