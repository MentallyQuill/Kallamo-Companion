import { draftStream } from './shared-drafts.ts';

export type CompanionEvent = {
  id: string;
  epoch: string;
  type: string;
  workspaceId: string;
  runId?: string;
  revision: number;
  timestamp: string;
  data: Record<string, unknown>;
  area?: string;
};

export function parseEventStreamChunk(chunk: string): CompanionEvent[] {
  return parseEventBlocks(chunk.split(/\r?\n\r?\n/));
}

function parseEventBlocks(blocks: string[]): CompanionEvent[] {
  const events: CompanionEvent[] = [];
  for (const block of blocks) {
    if (!block.trim()) continue;
    let id = '';
    let type = '';
    const data: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('id:')) id = line.slice(3).trim();
      else if (line.startsWith('event:')) type = line.slice(6).trim();
      else if (line.startsWith('data:')) data.push(line.slice(5).trim());
    }
    if (!data.length) continue;
    try {
      const payload = JSON.parse(data.join('\n'));
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) continue;
      const event = { ...payload, id: id || payload.id, type: type || payload.type };
      if (event.type === 'resync') {
        event.epoch = payload.epoch || payload.data?.epoch || event.epoch;
        event.data = payload.data || { epoch: event.epoch };
      }
      events.push(event);
    } catch {
      // A malformed frame must not terminate the event stream or discard the
      // valid frames that follow it.
    }
  }
  return events;
}

function eventStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

export function createEventClient({ baseUrl, token, onEvent, onStatus, onOpen, onResync, onUnauthorized, desktop = false, scope = 'default' }: {
  baseUrl: string;
  token: string;
  onEvent: (event: CompanionEvent) => void;
  onStatus: (status: 'connected' | 'reconnecting' | 'offline') => void;
  /** True when the caller started a fresh snapshot after this subscription opened. */
  onOpen?: () => boolean;
  onResync?: (event: CompanionEvent) => void;
  onUnauthorized?: () => void;
  desktop?: boolean;
  scope?: string;
}) {
  let stopped = false;
  const storage = eventStorage();
  const storageKey = `kallamo.companion.events:${baseUrl}:${scope}`;
  let lastEventId = '';
  let lastEpoch = '';
  try {
    lastEventId = storage?.getItem(`${storageKey}:id`) || '';
    lastEpoch = storage?.getItem(`${storageKey}:epoch`) || '';
  } catch { /* Restricted browser storage. Keep a memory-only cursor. */ }
  // Reconnect from memory immediately. Avoid synchronous storage writes for
  // every token, and flush the latest cursor when the tab is backgrounded.
  let checkpoint: ReturnType<typeof setTimeout> | undefined;
  let savedEpoch = lastEpoch;
  const flush = () => {
    if (checkpoint === undefined) return;
    clearTimeout(checkpoint);
    checkpoint = undefined;
    try {
      if (lastEventId) storage?.setItem(`${storageKey}:id`, lastEventId);
      else storage?.removeItem(`${storageKey}:id`);
      if (lastEpoch !== savedEpoch) storage?.setItem(`${storageKey}:epoch`, lastEpoch);
      savedEpoch = lastEpoch;
    } catch { /* storage is optional */ }
  };
  const remember = (event: CompanionEvent) => {
    if (event.type === 'resync') {
      lastEventId = '';
      lastEpoch = String(event.epoch || event.data?.epoch || lastEpoch);
    } else {
      if (!event.id) return;
      lastEventId = event.id;
      lastEpoch = String(event.epoch || event.data?.epoch || lastEpoch);
    }
    checkpoint ??= setTimeout(flush, 1000);
    if (event.type !== 'generation.token' && event.type !== 'generation.progress') flush();
  };
  let controller: AbortController | null = null;
  let resyncTimer: ReturnType<typeof setTimeout> | null = null;
  let resyncVersion = 0;
  let wakeRetry: (() => void) | undefined;
  let connected = false;
  const notifyResync = async (event: CompanionEvent) => {
    if (stopped || !connected) return;
    const version = ++resyncVersion;
    if (resyncTimer) clearTimeout(resyncTimer);
    resyncTimer = null;
    onStatus('reconnecting');
    try {
      await onResync?.(event);
      if (!stopped && connected && version === resyncVersion) onStatus('connected');
    } catch {
      if (stopped || version !== resyncVersion) return;
      onStatus('offline');
      resyncTimer = setTimeout(resync, 3000);
    }
  };
  const resync = () => {
    void notifyResync({
      id: '', type: 'resync', epoch: lastEpoch, workspaceId: '__bridge__',
      timestamp: new Date().toISOString(), revision: 0, data: { epoch: lastEpoch },
    });
  };
  let deadline = 0;
  let lastActivityAt = 0;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const checkStream = () => {
    if (stopped || !controller || controller.signal.aborted) return;
    const remaining = deadline - Date.now();
    if (remaining <= 0) controller.abort();
    else watchdog = setTimeout(checkStream, remaining);
  };
  const resume = () => {
    if (stopped) return;
    if (wakeRetry) wakeRetry();
    else if (!connected || Date.now() >= deadline) controller?.abort();
    else if (lastActivityAt > 0 && Date.now() - lastActivityAt >= 18000) controller?.abort();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener('pageshow', resume);
    window.addEventListener('online', resume);
  }
  const visibility = () => {
    if (document.visibilityState === 'visible') {
      resume();
    } else flush();
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', visibility);

  async function connect() {
    let retryDelay = 1000;
    let opened = false;
    while (!stopped) {
      controller = new AbortController();
      deadline = Date.now() + 15000;
      checkStream();
      try {
        const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/v1/events${desktop ? '?desktop=1' : ''}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            ...(lastEventId ? { 'Last-Event-ID': lastEventId } : {}),
            ...(lastEpoch ? { 'X-Kallamo-Epoch': lastEpoch } : {}),
          },
          signal: controller.signal,
        });
        if (stopped) return;
        if (response.status === 401) {
          close();
          onStatus('offline');
          onUnauthorized?.();
          return;
        }
        if (!response.ok || !response.body) throw new Error(`SSE connection failed: ${response.status}`);
        connected = true;
        draftStream.open(controller);
        lastActivityAt = Date.now();
        deadline = lastActivityAt + 40000;
        let initialSnapshot = onOpen?.() ?? false;
        if (opened || (onOpen && !initialSnapshot)) {
          resync();
          initialSnapshot = true;
        } else onStatus('connected');
        opened = true;
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        const consume = (text: string, final = false) => {
          buffer += text;
          const parts = buffer.split(/\r?\n\r?\n/);
          buffer = final ? '' : parts.pop() || '';
          for (const event of parseEventBlocks(parts)) {
            if (stopped) return;
            if (event.type === 'draft.changed') { draftStream.hint(event.data); continue; }
            if (event.type === 'desktop.progress') { onEvent(event); continue; }
            remember(event);
            if (event.type === 'resync') {
              if (!initialSnapshot || event.data?.reason !== 'snapshot_required') void notifyResync(event);
            } else onEvent(event);
            initialSnapshot = false;
          }
        };
        while (!stopped) {
          const { done, value } = await reader.read();
          if (stopped) return;
          if (done) {
            consume(decoder.decode(), true);
            break;
          }
          lastActivityAt = Date.now();
          deadline = lastActivityAt + 40000;
          retryDelay = 1000;
          consume(decoder.decode(value, { stream: true }));
        }
      } catch (error) {
        if (!stopped) onStatus('offline');
      } finally {
        draftStream.close(controller);
        clearTimeout(watchdog);
        controller.abort();
      }
      connected = false;
      if (resyncTimer) clearTimeout(resyncTimer);
      resyncVersion++;
      if (!stopped) {
        onStatus('reconnecting');
        await new Promise<void>(resolve => {
          const timer = setTimeout(resolve, retryDelay * (0.8 + Math.random() * 0.2));
          wakeRetry = () => { clearTimeout(timer); resolve(); };
        });
        wakeRetry = undefined;
        retryDelay = Math.min(retryDelay * 2, 15000);
      }
    }
  }

  function close() {
    stopped = true;
    clearTimeout(watchdog);
    if (typeof window !== 'undefined') {
      window.removeEventListener('pageshow', resume);
      window.removeEventListener('online', resume);
    }
    connected = false;
    controller?.abort();
    wakeRetry?.();
    if (resyncTimer) clearTimeout(resyncTimer);
    flush();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', visibility);
  }

  return { connect, close };
}
