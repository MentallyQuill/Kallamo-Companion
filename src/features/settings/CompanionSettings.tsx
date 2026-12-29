import { useEffect, useState } from 'react';
import { CheckCircle2, ChevronRight, Download, SlidersHorizontal, KeyRound, LayoutTemplate, Monitor, MonitorSmartphone, Palette, Quote, Smartphone, Type, Unplug, X } from 'lucide-react';
import type { createCompanionClient } from '../../lib/api-client';
import { useDiagnosticsPreference, writeDiagnosticsPreference } from '../../lib/diagnostics-preference';
import { useSpellcheckPreference, writeSpellcheckPreference } from '../../lib/spellcheck-preference';
import { installGuide, isDesktopBrowser, useInstallPrompt } from '../../lib/install-prompt';
import { validHexColor } from '../../lib/theme';
import { useViewMode, type ViewModePreference } from '../../lib/view-mode';

type Device = { deviceId: string; name: string; createdAt: string; lastUsedAt?: string; revokedAt?: string };
type Appearance = {
  accentColor?: string; fontFamily?: string; fontSize?: string; layout?: string; blur?: boolean;
  codeTheme?: string; lineNumbers?: boolean;
  coloredDialogue?: boolean; dialogueMarkers?: string[]; dialogueColor?: string;
};
type Action = 'rotate' | 'disconnect';

function shortDate(value?: string) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  return new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });
}

function DesktopAppearance({ settings }: { settings: Appearance }) {
  const accentColor = validHexColor(settings.accentColor, '#FBCB2D');
  const font = settings.fontFamily === 'serif' ? 'Merriweather'
    : ['mono', 'monospace'].includes(settings.fontFamily || '') ? 'JetBrains Mono' : 'Inter';
  const size = settings.fontSize === 'small' ? 'Small' : settings.fontSize === 'large' ? 'Large' : 'Medium';
  const markers = settings.coloredDialogue ? settings.dialogueMarkers || ['quotes', 'dash'] : [];
  const samples = [
    markers.includes('quotes') && '“Quotes”', markers.includes('dash') && '— Dash', markers.includes('guillemets') && '«Guillemets»',
  ].filter(Boolean).join(' · ');
  const dialogueColor = validHexColor(settings.dialogueColor, '#F9E29A');
  const rows = [
    { Icon: Palette, label: 'Accent', value: accentColor.toUpperCase(), swatch: accentColor, textColor: undefined },
    { Icon: Type, label: 'Font', value: font + ' · ' + size, swatch: undefined, textColor: undefined },
    { Icon: LayoutTemplate, label: 'Chat layout', value: settings.layout === 'document' ? 'Document' : 'Bubbles', swatch: undefined, textColor: undefined },
    { Icon: Quote, label: 'Dialogue', value: samples || 'Off', swatch: samples ? dialogueColor : undefined, textColor: samples ? dialogueColor : undefined },
  ];
  return <section>
    <h3 className="eyebrow mb-2">Appearance from desktop</h3>
    <dl className="card-surface divide-y divide-border-subtle px-3 text-xs">
      {rows.map(({ Icon, label, value, swatch, textColor }) => <div key={label} className="flex min-h-9 items-center justify-between gap-3 py-2">
        <dt className="flex shrink-0 items-center gap-2 text-text-muted"><Icon size={15} />{label}</dt>
        <dd className="flex items-center justify-end gap-1.5 text-right font-medium" style={textColor ? { color: textColor } : undefined}>
          {swatch && <span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-full ring-1 ring-inset ring-tint/20" style={{ backgroundColor: swatch }} />}
          <span>{value}</span>
        </dd>
      </div>)}
    </dl>
  </section>;
}

const ACCENT_PRESETS = [
  { hex: '#FBCB2D', label: 'Kallamo Gold' },
  { hex: '#F59E0B', label: 'Amber' },
  { hex: '#FB7185', label: 'Coral' },
  { hex: '#A78BFA', label: 'Violet' },
  { hex: '#38BDF8', label: 'Sky' },
  { hex: '#34D399', label: 'Emerald' },
];

function DesktopInterfaceEditor({ settings, disabled, onUpdate }: {
  settings: Appearance;
  disabled: boolean;
  onUpdate: (patch: Record<string, unknown>) => Promise<void> | void;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const accentColor = validHexColor(settings.accentColor, '#FBCB2D').toUpperCase();
  const fontFamily = settings.fontFamily === 'serif' ? 'serif'
    : ['mono', 'monospace'].includes(settings.fontFamily || '') ? 'monospace' : 'sans';
  const fontSize = settings.fontSize === 'small' ? 'small' : settings.fontSize === 'large' ? 'large' : 'medium';
  const layout = settings.layout === 'document' ? 'document' : 'bubbles';
  const coloredDialogue = Boolean(settings.coloredDialogue);
  const lineNumbers = settings.lineNumbers !== false;
  const presets = ACCENT_PRESETS.some(p => p.hex.toUpperCase() === accentColor)
    ? ACCENT_PRESETS
    : [...ACCENT_PRESETS, { hex: accentColor, label: 'Custom' }];

  async function apply(patch: Record<string, unknown>) {
    if (disabled || busy) return;
    setBusy(true);
    setErr('');
    try { await onUpdate(patch); }
    catch (error: any) { setErr(error?.message || 'Could not save interface setting.'); }
    finally { setBusy(false); }
  }

  return <section aria-label="Kallamo interface settings">
    <h3 className="eyebrow mb-2">Kallamo interface</h3>
    <div className="card-surface divide-y divide-border-subtle px-3 text-xs">
      <div className="py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-text-muted"><Palette size={15} />Accent</span>
          <span className="font-mono text-[11px] text-text-secondary">{accentColor}</span>
        </div>
        <div role="group" aria-label="Accent color" className="mt-2 flex flex-wrap gap-2">
          {presets.map(preset => {
            const active = preset.hex.toUpperCase() === accentColor;
            return <button
              key={preset.hex}
              type="button"
              aria-label={`Accent ${preset.label}`}
              aria-pressed={active}
              disabled={disabled || busy}
              onClick={() => void apply({ accentColor: preset.hex })}
              className={'size-7 rounded-full border-2 transition-transform disabled:opacity-50 ' + (active ? 'scale-110 border-text-primary' : 'border-transparent hover:scale-105')}
              style={{ backgroundColor: preset.hex }}
            />;
          })}
        </div>
      </div>

      <div className="py-2.5">
        <span className="flex items-center gap-2 text-text-muted"><Type size={15} />Font family</span>
        <div role="group" aria-label="Font family" className="mt-2 grid grid-cols-3 gap-1.5">
          {([
            { id: 'sans', label: 'Inter' },
            { id: 'serif', label: 'Merriweather' },
            { id: 'monospace', label: 'JetBrains Mono' },
          ] as const).map(opt => (
            <button key={opt.id} type="button" aria-pressed={fontFamily === opt.id} disabled={disabled || busy}
              onClick={() => void apply({ fontFamily: opt.id })}
              className={'min-h-8 rounded-control border px-2 text-xs font-medium transition-colors disabled:opacity-50 ' + (fontFamily === opt.id ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary hover:text-text-primary')}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="py-2.5">
        <span className="flex items-center gap-2 text-text-muted"><Type size={15} />Font size</span>
        <div role="group" aria-label="Font size" className="mt-2 grid grid-cols-3 gap-1.5">
          {([
            { id: 'small', label: 'Small' },
            { id: 'medium', label: 'Medium' },
            { id: 'large', label: 'Large' },
          ] as const).map(opt => (
            <button key={opt.id} type="button" aria-pressed={fontSize === opt.id} disabled={disabled || busy}
              onClick={() => void apply({ fontSize: opt.id })}
              className={'min-h-8 rounded-control border px-2 text-xs font-medium transition-colors disabled:opacity-50 ' + (fontSize === opt.id ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary hover:text-text-primary')}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="py-2.5">
        <span className="flex items-center gap-2 text-text-muted"><LayoutTemplate size={15} />Chat layout</span>
        <div role="group" aria-label="Chat layout" className="mt-2 grid grid-cols-2 gap-1.5">
          {([
            { id: 'bubbles', label: 'Bubbles' },
            { id: 'document', label: 'Document' },
          ] as const).map(opt => (
            <button key={opt.id} type="button" aria-pressed={layout === opt.id} disabled={disabled || busy}
              onClick={() => void apply({ layout: opt.id })}
              className={'min-h-8 rounded-control border px-2 text-xs font-medium transition-colors disabled:opacity-50 ' + (layout === opt.id ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border-default bg-surface-input text-text-secondary hover:text-text-primary')}>
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 py-2.5">
        <span className="flex items-center gap-2 text-text-secondary"><Quote size={15} className="text-text-muted" />Colored dialogue</span>
        <button type="button" role="switch" aria-label="Colored dialogue" aria-checked={coloredDialogue}
          disabled={disabled || busy}
          onClick={() => void apply({ coloredDialogue: !coloredDialogue })}
          className={'relative h-6 w-11 shrink-0 rounded-full border p-0.5 transition-colors disabled:opacity-50 ' + (coloredDialogue ? 'border-accent bg-accent' : 'border-border-strong bg-surface-input')}>
          <span className={'block size-4 rounded-full shadow transition-transform ' + (coloredDialogue ? 'translate-x-5 bg-on-accent' : 'translate-x-0 bg-text-secondary')} />
        </button>
      </div>

      <div className="flex items-center justify-between gap-3 py-2.5">
        <span className="text-text-secondary">Code line numbers</span>
        <button type="button" role="switch" aria-label="Code line numbers" aria-checked={lineNumbers}
          disabled={disabled || busy}
          onClick={() => void apply({ lineNumbers: !lineNumbers })}
          className={'relative h-6 w-11 shrink-0 rounded-full border p-0.5 transition-colors disabled:opacity-50 ' + (lineNumbers ? 'border-accent bg-accent' : 'border-border-strong bg-surface-input')}>
          <span className={'block size-4 rounded-full shadow transition-transform ' + (lineNumbers ? 'translate-x-5 bg-on-accent' : 'translate-x-0 bg-text-secondary')} />
        </button>
      </div>

      {err && <p role="alert" className="py-2 text-xs text-status-danger">{err}</p>}
    </div>
  </section>;
}

export function CompanionSettings({ onAppearance, client, currentDeviceId, status, preferences, diagnostics, onUpdateDiagnostics, onUpdateInterface, onClose, onRotate, onRevoke }: {
  onAppearance?: () => void;
  client: ReturnType<typeof createCompanionClient>;
  currentDeviceId?: string;
  status: 'connected' | 'reconnecting' | 'offline';
  preferences?: Appearance;
  diagnostics?: { narrativeStateDebug?: boolean };
  onUpdateDiagnostics?: (patch: { narrativeStateDebug: boolean }) => Promise<void>;
  onUpdateInterface?: (patch: Record<string, unknown>) => Promise<void> | void;
  onClose: () => void;
  onRotate: (token: string) => Promise<void>;
  onRevoke: () => void;
}) {
  const diagnosticsEnabled = useDiagnosticsPreference();
  const [sharing, setSharing] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    client.sharedDraft?.({ settings: true }).then(result => {
      if (active && typeof result?.enabled === 'boolean') setSharing(result.enabled);
    }).catch(() => {});
    return () => { active = false; };
  }, [client]);
  const spellCheckEnabled = useSpellcheckPreference();
  const narrativeStateDebug = Boolean(diagnostics?.narrativeStateDebug);
  const [diagBusy, setDiagBusy] = useState(false);
  const [diagError, setDiagError] = useState('');
  const installState = useInstallPrompt();
  const guide = installGuide(installState);
  const viewMode = useViewMode();
  const [devices, setDevices] = useState<Device[]>([]);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    if (status === 'offline') return () => { active = false; };
    client.listDevices().then(list => {
      if (!active || !Array.isArray(list)) return;
      setDevices(list.filter(device => !device.revokedAt));
      setError('');
    }).catch(() => {
      if (active && status === 'connected') setError('Could not refresh this browser’s details.');
    });
    return () => { active = false; };
  }, [client, status]);

  const current = devices.find(device => device.deviceId === currentDeviceId) || (devices.length === 1 ? devices[0] : undefined);
  const activeDeviceId = current?.deviceId || currentDeviceId;
  const paired = shortDate(current?.createdAt);

  async function toggleNarrativeStateDebug() {
    if (!onUpdateDiagnostics || diagBusy || status === 'offline') return;
    setDiagBusy(true);
    setDiagError('');
    try {
      await onUpdateDiagnostics({ narrativeStateDebug: !narrativeStateDebug });
    } catch (cause) {
      setDiagError(cause instanceof Error ? cause.message : 'Could not update Narrative State diagnostics.');
    } finally {
      setDiagBusy(false);
    }
  }

  async function confirm() {
    if (!activeDeviceId || !action || busy) return;
    setBusy(true);
    setError('');
    try {
      if (action === 'rotate') {
        const result = await client.rotateDevice(activeDeviceId);
        await onRotate(result.token);
        setMessage('Access key replaced.');
      } else {
        await client.revokeDevice(activeDeviceId);
        onRevoke();
      }
      setAction(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this device.');
    } finally { setBusy(false); }
  }

  return <section aria-label="Companion connection controls">
    <header className="ws-head sticky top-0 flex min-h-12 items-center gap-2 border-b pl-4 pr-1.5">
      <MonitorSmartphone size={18} className="shrink-0 text-accent" />
      <h2 className="text-xs font-bold tracking-[0.16em] text-accent uppercase">Companion</h2>
      <button type="button" aria-label="Close connection settings" onClick={onClose}
        className="ml-auto grid size-11 place-items-center rounded-control text-text-secondary hover:bg-tint/5"><X size={20} /></button>
    </header>
    <div className="space-y-4 px-4 pt-4">
      <section>
        <h3 className="eyebrow mb-2">This browser</h3>
        <div className="card-surface divide-y divide-border-subtle">
          <div className="flex flex-wrap items-center gap-2.5 px-3 py-2.5">
            <span className="grid size-9 place-items-center rounded-control bg-accent/10 text-accent">{isDesktopBrowser() ? <Monitor size={19} /> : <Smartphone size={19} />}</span>
            <div className="min-w-0 flex-1 basis-24">
              <div className="text-sm font-semibold [overflow-wrap:anywhere]">{current?.name || 'This browser'}</div>
              {paired && <p className="text-xs text-text-muted">Paired {paired}</p>}
            </div>
            <span role="status" className="flex items-center gap-1.5 text-xs font-medium text-text-secondary capitalize">
              <span className={'size-2 rounded-full ' + (status === 'connected' ? 'bg-status-success' : status === 'offline' ? 'bg-status-danger' : 'bg-status-warning')} />
              {status}
            </span>
          </div>
          {activeDeviceId && (action ? <div className="px-3 pt-2.5 text-xs">
            <p>{action === 'rotate' ? 'Replace this browser’s access key? The old key will stop working.' : 'Disconnect this browser? You’ll need a new pairing code to reconnect.'}</p>
            <div className="flex justify-end gap-4 font-semibold">
              <button type="button" disabled={busy} onClick={() => setAction(null)} className="min-h-11 text-text-secondary">Cancel</button>
              <button type="button" disabled={busy} onClick={confirm} className={action === 'rotate' ? 'min-h-11 text-accent' : 'min-h-11 text-status-danger'}>
                {action === 'rotate' ? 'Replace key' : 'Disconnect browser'}
              </button>
            </div>
          </div> : <div className="grid grid-cols-2 divide-x divide-border-subtle text-xs font-medium">
            <button type="button" onClick={() => { setAction('rotate'); setMessage(''); }}
              className="flex min-h-11 items-center justify-center gap-2 text-text-secondary hover:bg-tint/5"><KeyRound size={15} />Rotate key</button>
            <button type="button" onClick={() => { setAction('disconnect'); setMessage(''); }}
              className="flex min-h-11 items-center justify-center gap-2 text-status-danger hover:bg-tint/5"><Unplug size={15} />Disconnect</button>
          </div>)}
        </div>
        {message && <p role="status" className="mt-2 text-xs text-status-success">{message}</p>}
        {error && <p role="alert" className="mt-2 text-xs text-status-danger">{error}</p>}
      </section>
      <section aria-label="Interface layout">
        <h3 className="eyebrow mb-2">Interface layout</h3>
        <div className="card-surface px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Display mode</div>
              <p className="mt-0.5 text-xs text-text-muted">
                {viewMode.preference === 'auto'
                  ? `Automatic (using ${viewMode.resolved} layout)`
                  : `Forced to ${viewMode.resolved} layout on this browser`}
              </p>
            </div>
          </div>
          <div role="group" aria-label="Display mode" className="mt-2.5 grid grid-cols-3 gap-1 rounded-control border border-border-subtle bg-surface-input p-1">
            {([
              { id: 'auto', label: 'Auto' },
              { id: 'desktop', label: 'Desktop' },
              { id: 'mobile', label: 'Mobile' },
            ] as Array<{ id: ViewModePreference; label: string }>).map(option => (
              <button
                key={option.id}
                type="button"
                aria-pressed={viewMode.preference === option.id}
                onClick={() => viewMode.setPreference(option.id)}
                className={`min-h-9 rounded-md px-2 text-xs font-semibold transition-colors ${
                  viewMode.preference === option.id
                    ? 'bg-accent/15 text-accent ring-1 ring-accent/45'
                    : 'text-text-muted hover:text-text-secondary'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </section>
      {viewMode.isDesktop && <a href="/desktop/index.html" className="block rounded-control border border-border-default p-3 text-sm text-accent">
        Open desktop layout
      </a>}
      <section aria-label="Install app">
        <h3 className="eyebrow mb-2">App shortcut</h3>
        <div className="card-surface px-3 py-2.5">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-control bg-accent/10 text-accent" aria-hidden="true">
              {installState.isStandalone || installState.installed ? <CheckCircle2 size={17} /> : <Download size={17} />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">{guide.title}</div>
              <p className="mt-1 text-xs leading-relaxed text-text-muted">{guide.detail}</p>
              {installState.canPrompt && (
                <button
                  type="button"
                  disabled={installState.installing}
                  onClick={() => void installState.install()}
                  className="mt-2.5 inline-flex min-h-11 items-center gap-2 rounded-control bg-accent px-4 text-xs font-semibold text-on-accent disabled:opacity-50"
                >
                  <Download size={15} aria-hidden="true" />
                  {installState.installing ? 'Installing…' : 'Install app'}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
      <section aria-label="Reply details setting">
        <h3 className="eyebrow mb-2">Conversation</h3>
        <div className="card-surface divide-y divide-border-subtle">
          <div className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Reply details</div>
              <p className="mt-1 text-xs text-text-muted">Show token and context details on AI replies.</p>
            </div>
            <button type="button" role="switch" aria-label="Reply details" aria-checked={diagnosticsEnabled}
              onClick={() => writeDiagnosticsPreference(!diagnosticsEnabled)}
              className={'relative h-7 w-12 shrink-0 rounded-full border p-0.5 transition-colors ' + (diagnosticsEnabled
                ? 'border-accent bg-accent'
                : 'border-border-strong bg-surface-input')}>
              <span className={'block size-5 rounded-full shadow transition-transform ' + (diagnosticsEnabled
                ? 'translate-x-5 bg-on-accent'
                : 'translate-x-0 bg-text-secondary')} />
            </button>
          </div>
          {sharing !== null && (<div className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Shared drafts</div>
              <p className="mt-1 text-xs text-text-muted">Sync unsent text across Kallamo and all paired browsers. This changes the setting for everyone.</p>
            </div>
            <button type="button" role="switch" aria-label="Shared drafts" aria-checked={sharing}
              onClick={() => client.sharedDraft({ settings: true, enabled: !sharing })
                .then(result => setSharing(result.enabled)).catch(() => setError('Could not change shared drafts.'))}
              className={'relative h-7 w-12 shrink-0 rounded-full border p-0.5 transition-colors ' + (sharing
                ? 'border-accent bg-accent'
                : 'border-border-strong bg-surface-input')}>
              <span className={'block size-5 rounded-full shadow transition-transform ' + (sharing
                ? 'translate-x-5 bg-on-accent'
                : 'translate-x-0 bg-text-secondary')} />
            </button>
          </div>)}
          <div className="flex items-center justify-between gap-3 px-3 py-2.5">
            <div className="min-w-0">
              <div className="text-sm font-semibold">Browser spell check</div>
              <p className="mt-1 text-xs text-text-muted">Use your browser’s spell checker in chat, edits, and chapters on this browser.</p>
            </div>
            <button type="button" role="switch" aria-label="Browser spell check" aria-checked={spellCheckEnabled}
              onClick={() => writeSpellcheckPreference(!spellCheckEnabled)}
              className={'relative h-7 w-12 shrink-0 rounded-full border p-0.5 transition-colors ' + (spellCheckEnabled
                ? 'border-accent bg-accent'
                : 'border-border-strong bg-surface-input')}>
              <span className={'block size-5 rounded-full shadow transition-transform ' + (spellCheckEnabled
                ? 'translate-x-5 bg-on-accent'
                : 'translate-x-0 bg-text-secondary')} />
            </button>
          </div>
          <div className="px-3 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold">Narrative State diagnostics</div>
                <p className="mt-1 text-xs text-text-muted">Log prompts, raw replies, and call errors.</p>
              </div>
              <button type="button" role="switch" aria-label="Narrative State diagnostics" aria-checked={narrativeStateDebug}
                disabled={diagBusy || status === 'offline' || !onUpdateDiagnostics}
                onClick={() => void toggleNarrativeStateDebug()}
                className={'relative h-7 w-12 shrink-0 rounded-full border p-0.5 transition-colors disabled:opacity-50 ' + (narrativeStateDebug
                  ? 'border-accent bg-accent'
                  : 'border-border-strong bg-surface-input')}>
                <span className={'block size-5 rounded-full shadow transition-transform ' + (narrativeStateDebug
                  ? 'translate-x-5 bg-on-accent'
                  : 'translate-x-0 bg-text-secondary')} />
              </button>
            </div>
            {diagError && <p role="alert" className="mt-2 text-xs text-status-danger">{diagError}</p>}
          </div>
        </div>
      </section>
      {onAppearance && <button type="button" onClick={onAppearance}
        className="card-surface flex min-h-11 w-full items-center gap-3 px-3 text-sm font-medium">
        <SlidersHorizontal size={17} aria-hidden="true" className="text-accent" />Appearance
        <ChevronRight size={16} aria-hidden="true" className="ml-auto text-text-muted" />
      </button>}
      {preferences && (viewMode.isDesktop && onUpdateInterface
        ? <DesktopInterfaceEditor settings={preferences} disabled={status === 'offline'} onUpdate={onUpdateInterface} />
        : <DesktopAppearance settings={preferences} />)}
    </div>
  </section>;
}
