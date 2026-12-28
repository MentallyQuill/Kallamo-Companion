import { useLayoutEffect, useRef, useState } from 'react';
import { Check, Monitor, Pencil, Smartphone } from 'lucide-react';
import { KallamoBrandLockup, KallamoContourBackdrop } from '../../components/KallamoLogo';
import type { createCompanionClient } from '../../lib/api-client';
import { pairConnection } from '../../lib/connection';
import { isDesktopBrowser } from '../../lib/install-prompt';
import { useVisibleViewport } from '../../lib/use-visible-viewport';

export type PairingBlocks = [string, string, string];

export function cleanPairingText(value: string) {
  return value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

export function splitPairingCode(value: string): PairingBlocks {
  const clean = cleanPairingText(value).slice(0, 12);
  return [clean.slice(0, 4), clean.slice(4, 8), clean.slice(8, 12)];
}

export function applyPairingBlockInput(blocks: PairingBlocks, index: number, rawValue: string, isPaste = false): { blocks: PairingBlocks; nextFocus: number } {
  const cleaned = cleanPairingText(rawValue);
  if (isPaste || cleaned.length > 4) {
    // Full-code paste (or multi-block paste with spaces/dashes) fills across all 3 blocks seamlessly.
    if (cleaned.length >= 8 || /[\s-]/.test(rawValue) || (isPaste && cleaned.length > 4)) {
      const next = splitPairingCode(cleaned);
      const nextFocus = cleaned.length >= 12 ? 2 : Math.min(2, Math.floor(cleaned.length / 4));
      return { blocks: next, nextFocus };
    }
    // Single-block overflow (typing past the 4th char) carries into the following block(s).
    const next: PairingBlocks = [...blocks] as PairingBlocks;
    let cursor = index;
    let remaining = cleaned;
    while (remaining && cursor < 3) {
      next[cursor] = remaining.slice(0, 4);
      remaining = remaining.slice(4);
      if (next[cursor].length === 4 && cursor < 2) cursor++;
      else break;
    }
    return { blocks: next, nextFocus: Math.min(2, cursor) };
  }
  const next: PairingBlocks = [...blocks] as PairingBlocks;
  next[index] = cleaned;
  const nextFocus = cleaned.length === 4 && index < 2 ? index + 1 : index;
  return { blocks: next, nextFocus };
}

export function applyPairingBackspace(blocks: PairingBlocks, index: number, selectionStart: number | null, selectionEnd: number | null): { blocks: PairingBlocks; nextFocus: number; handled: boolean } {
  if (index <= 0) return { blocks, nextFocus: index, handled: false };
  if (blocks[index].length === 0) {
    const next: PairingBlocks = [...blocks] as PairingBlocks;
    next[index - 1] = next[index - 1].slice(0, -1);
    return { blocks: next, nextFocus: index - 1, handled: true };
  }
  if (selectionStart === 0 && selectionEnd === 0) {
    return { blocks, nextFocus: index - 1, handled: true };
  }
  return { blocks, nextFocus: index, handled: false };
}

function browserName() {
  const agent = globalThis.navigator?.userAgent || '';
  if (/iPhone/.test(agent)) return 'iPhone';
  if (/iPad/.test(agent)) return 'iPad';
  if (/Android/.test(agent)) return /Mobile/.test(agent) ? 'Android phone' : 'Android tablet';
  const browser = /Edg\//.test(agent) ? 'Edge'
    : /Firefox\//.test(agent) ? 'Firefox'
    : /Chrome\//.test(agent) ? 'Chrome'
    : /Safari\//.test(agent) ? 'Safari'
    : '';
  const os = /Windows/.test(agent) ? 'Windows'
    : /Macintosh|Mac OS X/.test(agent) ? 'macOS'
    : /Linux/.test(agent) ? 'Linux'
    : '';
  if (browser && os) return `${browser} on ${os}`;
  return browser || 'Web browser';
}

export function ConnectionScreen({ client, onConnected }: {
  client: ReturnType<typeof createCompanionClient>;
  onConnected: (connection: Awaited<ReturnType<typeof pairConnection>>) => void | Promise<void>;
}) {
  const frame = useVisibleViewport<HTMLElement>();
  const [blocks, setBlocks] = useState<PairingBlocks>(['', '', '']);
  const blockRefs = useRef<Array<HTMLInputElement | null>>([null, null, null]);
  const [deviceName, setDeviceName] = useState(browserName);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const code = blocks.join('');

  function focusBlock(targetIndex: number) {
    const input = blockRefs.current[targetIndex];
    if (!input) return;
    input.focus();
    const end = input.value.length;
    try { input.setSelectionRange(end, end); } catch { /* ignore unsupported selection */ }
  }

  // Commit the new values and move focus before another keystroke can land.
  const pendingFocus = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (pendingFocus.current === null) return;
    focusBlock(pendingFocus.current);
    pendingFocus.current = null;
  }, [blocks]);

  function handleBlockChange(index: number, rawValue: string) {
    const result = applyPairingBlockInput(blocks, index, rawValue, false);
    setBlocks(result.blocks);
    setError('');
    if (result.nextFocus !== index) {
      pendingFocus.current = result.nextFocus;
    }
  }

  function handleBlockPaste(index: number, event: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = event.clipboardData?.getData('text') || '';
    if (!pasted) return;
    event.preventDefault();
    const result = applyPairingBlockInput(blocks, index, pasted, true);
    setBlocks(result.blocks);
    setError('');
    pendingFocus.current = result.nextFocus;
  }

  function handleBlockKeyDown(index: number, event: React.KeyboardEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    if (event.key === 'Backspace') {
      const result = applyPairingBackspace(blocks, index, input.selectionStart, input.selectionEnd);
      if (result.handled) {
        event.preventDefault();
        setBlocks(result.blocks);
        setError('');
        pendingFocus.current = result.nextFocus;
      }
      return;
    }
    if (event.key === 'ArrowLeft' && index > 0 && input.selectionStart === 0 && input.selectionEnd === 0) {
      event.preventDefault();
      focusBlock(index - 1);
      return;
    }
    if (event.key === 'ArrowRight' && index < 2 && input.selectionStart === input.value.length && input.selectionEnd === input.value.length) {
      event.preventDefault();
      focusBlock(index + 1);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const incomplete = blocks.findIndex(block => block.length !== 4);
    if (incomplete !== -1) {
      setError('Enter all 12 characters, or paste the entire code into any box.');
      focusBlock(incomplete);
      return;
    }
    setBusy(true);
    setError('');
    try {
      const connection = await pairConnection(client, { code, deviceName: deviceName.trim() || browserName() });
      await onConnected(connection);
    } catch (cause) {
      if ((cause as { code?: string })?.code === 'invalid_pairing_code') {
        setError('This code is no longer valid. Select Pair new device in Kallamo, then paste the latest code here. Each code works once for five minutes.');
        focusBlock(0);
        blockRefs.current[0]?.select();
      } else setError(cause instanceof Error ? cause.message : 'Could not connect to Kallamo.');
    } finally { setBusy(false); }
  }

  return <main ref={frame} className="workspace-frame ws-page relative flex flex-col overflow-x-hidden overflow-y-auto">
    <KallamoContourBackdrop />
    <div className="relative z-10 mx-auto my-auto w-full max-w-[26rem] shrink-0 px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <header className="mb-7 flex flex-col items-center">
        <h1 className="sr-only">Kallamo Companion</h1>
        <KallamoBrandLockup size="md" />
      </header>
      <form onSubmit={submit} className="rounded-card border border-border-subtle bg-surface-rail/92 p-5 shadow-overlay ring-1 ring-inset ring-tint/10 backdrop-blur-md">
        <h2 className="font-semibold text-text-primary">Pair this browser</h2>
        <p className="mt-1 text-sm leading-snug text-text-secondary">
          In the Kallamo desktop app, open <strong className="font-medium whitespace-nowrap text-text-primary">Settings → Companion</strong> in Kallamo and select <strong className="font-medium text-text-primary">Pair new device</strong>.
        </p>
        <div className="mt-4">
          <label htmlFor="pairing-code-0" className="eyebrow block">Pairing code</label>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {blocks.map((value, index) => (
              <input
                key={index}
                ref={element => { blockRefs.current[index] = element; }}
                id={index === 0 ? 'pairing-code-0' : undefined}
                aria-label={index === 0 ? undefined : `Pairing code part ${index + 1} of 3`}
                required={index === 0}
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint={index === 2 ? 'go' : 'next'}
                placeholder="XXXX"
                value={value}
                onChange={event => handleBlockChange(index, event.target.value)}
                onPaste={event => handleBlockPaste(index, event)}
                onKeyDown={event => handleBlockKeyDown(index, event)}
                onCopy={event => {
                  const selected = window.getSelection()?.toString() || value;
                  event.clipboardData?.setData('text/plain', cleanPairingText(selected));
                  event.preventDefault();
                }}
                className="field-input min-h-12 w-full min-w-0 px-1.5 text-center font-mono text-lg tracking-[0.12em]"
              />
            ))}
          </div>
        </div>
        <div className="my-2 flex min-h-11 items-center gap-2 text-sm text-text-secondary">
          {isDesktopBrowser() ? <Monitor size={16} className="shrink-0 text-text-muted" /> : <Smartphone size={16} className="shrink-0 text-text-muted" />}
          {editing ? <>
            <input autoFocus aria-label="Device name" maxLength={100} value={deviceName}
              onChange={event => setDeviceName(event.target.value)} placeholder={browserName()}
              className="field-input min-h-10 min-w-0 flex-1 px-2 text-base" />
            <button type="button" aria-label="Done editing device name" onClick={() => setEditing(false)}
              className="grid size-11 place-items-center text-accent"><Check size={18} /></button>
          </> : <button type="button" aria-label="Edit device name" onClick={() => setEditing(true)}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
            <span className="truncate">{deviceName.trim() || browserName()}</span>
            <Pencil size={14} className="shrink-0 text-text-muted" />
          </button>}
        </div>
        {error && <p role="alert" className="mb-3 text-sm text-status-danger">{error}</p>}
        <button type="submit" disabled={!code || busy} className="min-h-11 w-full rounded-control bg-accent text-sm font-semibold text-on-accent disabled:opacity-60">
          {busy ? 'Pairing…' : 'Pair and connect'}
        </button>
      </form>
    </div>
  </main>;
}
