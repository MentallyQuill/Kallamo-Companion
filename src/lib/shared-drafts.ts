type Change = [number, number, string];
type Hint = { key?: string; revision?: string };
const streams = new Set<AbortController>();
const listeners = new Set<(hint: Hint) => void>();
export const draftStream = {
  open(stream: AbortController) { streams.add(stream); this.hint({}); },
  close(stream: AbortController) { streams.delete(stream); this.hint({}); },
  hint(data: Hint) { for (const listener of listeners) listener(data); },
};

// One replacement covers typing, paste, selection edits and deletion.
// Offsets use the same UTF-16 units as textarea selection ranges.
function difference(before: string, after: string): Change {
  let start = 0, suffix = 0;
  const limit = Math.min(before.length, after.length);
  while (start < limit && before[start] === after[start]) start++;
  while (suffix < limit - start && before[before.length - suffix - 1] === after[after.length - suffix - 1]) suffix++;
  return [start, before.length - start - suffix, after.slice(start, after.length - suffix)];
}

type Snapshot = { accepted?: boolean; change?: Change; enabled: boolean; epoch: string; revision: string; text?: string };
type Transport = (request: object) => Promise<Snapshot>;
type Cache = { text: string; revision: string; epoch?: string; dirty: boolean; private?: boolean };
export type DraftStatus = { quiet?: boolean; label: string; remote?: string };

export function connectDraft(key: string, cacheKey: string, initial: string, exchange: Transport,
  display: (text: string) => void, status: (value: DraftStatus) => void,
  subscribe?: (listener: (data: Hint) => void) => () => void) {
  let local: Cache = { text: initial, revision: '0', dirty: !!initial };
  try { local = JSON.parse(localStorage.getItem(cacheKey) || 'null') || local; } catch { /* Memory only */ }
  let stopped = false, busy = false, rerun = false, ready = false;
  let uncertain: string | undefined;
  let base = local.dirty ? undefined : local.text;
  let pendingHint: string | undefined;
  let failures = 0;
  let lastStatus: DraftStatus | undefined;
  let conflict: Snapshot | undefined;
  let editTimer: ReturnType<typeof setTimeout> | undefined;
  let timer: ReturnType<typeof setTimeout>;
  let lastSaved: string | undefined;
  function save() {
    try {
      // An old controller may finish flushing after the same chat has reopened.
      if (stopped && localStorage.getItem(cacheKey) !== lastSaved) return;
      lastSaved = JSON.stringify(local);
      localStorage.setItem(cacheKey, lastSaved);
    } catch { /* Keep editing in memory */ }
  }
  let quietTimer: ReturnType<typeof setTimeout> | undefined;
  function report(label: string, remote?: string) {
    if (stopped || (lastStatus?.label === label && lastStatus.remote === remote)) return;
    clearTimeout(quietTimer);
    const quiet = label === 'Draft synced' && lastStatus?.label === 'Syncing…';
    status(lastStatus = { label, remote, quiet });
    if (quiet) quietTimer = setTimeout(() => {
      if (!stopped) status(lastStatus = { label, remote });
    }, 1200);
  }
  function schedule(delay: number) {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(sync, delay);
  }
  function accept(remote: Snapshot) {
    const changed = local.text !== remote.text;
    local = { text: remote.text!, revision: remote.revision, epoch: remote.epoch, dirty: false };
    base = local.text;
    conflict = undefined;
    save();
    if (changed && !stopped) display(local.text);
    report(changed ? 'Updated from another device' : 'Draft synced');
  }
  async function sync() {
    if (busy) { rerun = true; return; }
    busy = true;
    clearTimeout(timer);
    clearTimeout(editTimer);
    editTimer = undefined;
    // With live hints, reads are only a safety check for lost frames.
    let delay = document.visibilityState === 'hidden' ? 60000 : streams.size || subscribe ? 30000 : 1000;
    const write = ready && local.dirty && !conflict && !local.private;
    const sent = local.text;
    try {
      // Reconcile from the last confirmed text even with newer, unsent edits.
      // A changed epoch still requires a full comparison before uploading.
      const canPatch = base !== undefined && !local.private && !conflict;
      const change = write && base !== undefined && sent.length > 64 ? difference(base, sent) : undefined;
      const remote = await exchange({ key, ...(write ? {
        compact: true, revision: local.revision, epoch: local.epoch,
        ...(change && change[2].length + 24 < sent.length ? { change } : { text: sent }),
      } : canPatch ? { known: local.revision, base: local.revision, epoch: local.epoch }
        : conflict ? { known: conflict.revision } : {}) });
      if (stopped && !local.dirty) return;
      if (typeof remote?.enabled !== 'boolean') throw Error();
      failures = 0;
      if (remote.accepted && write) remote.text = sent;
      if (remote.change && base !== undefined) {
        const [start, remove, insert] = remote.change;
        remote.text = base.slice(0, start) + insert + base.slice(start + remove);
      }
      if (!remote.enabled) {
        if (!local.private) {
          local.private = true;
          save();
        }
        conflict = undefined;
        ready = false;
        report('Local draft');
        if (!streams.size && !subscribe) delay = 5000;
        return;
      }
      ready = true;
      if (remote.text === undefined) {
        if (conflict) { report('Draft differs', conflict.text); return; }
        if (!local.dirty) report('Draft synced');
        local.epoch = remote.epoch;
        if (local.dirty) delay = 25;
        return;
      }
      // A timeout can lose an acknowledgement after the host committed the edit.
      const acknowledged = write ? sent : uncertain;
      uncertain = undefined;
      if (acknowledged !== undefined && remote.text === acknowledged && acknowledged !== local.text && !local.private && remote.epoch === local.epoch) {
        base = acknowledged;
        local.revision = remote.revision;
        local.epoch = remote.epoch;
        save();
        delay = 25;
      } else if (remote.text === local.text || (!local.dirty && !local.private)) {
        accept(remote);
      } else if (local.private || (local.epoch && local.epoch !== remote.epoch) || remote.revision !== local.revision) {
        conflict = remote;
        report('Draft differs', remote.text);
      } else {
        local.epoch = remote.epoch;
        delay = 50;
      }
    } catch {
      clearTimeout(editTimer);
      editTimer = undefined;
      if (write) uncertain = sent;
      ready = false;
      report('Offline · local draft');
      delay = Math.min(15000, 1000 * 2 ** Math.min(4, failures++)) * (0.85 + Math.random() * 0.3);
      rerun = false;
    } finally {
      busy = false;
      if (pendingHint && pendingHint !== local.revision && pendingHint !== conflict?.revision && ready && !stopped) rerun = true;
      pendingHint = undefined;
      if (stopped && ready && local.dirty && !conflict && !local.private) rerun = true;
      if (rerun) { rerun = false; void sync(); }
      else schedule(delay);
    }
  }
  function edit(text: string) {
    local.text = text;
    local.dirty = true;
    save();
    if (!conflict && !failures) report(local.private ? 'Local draft' : 'Syncing…');
    // Bound the delay even when the user types continuously.
    if (!editTimer && !stopped && !conflict && !local.private && !failures) editTimer = setTimeout(() => {
      editTimer = undefined;
      void sync();
    }, 300);
    if (stopped) void sync();
  }
  function resolve(useLocal: boolean) {
    if (!conflict) return;
    if (!useLocal) return accept(conflict);
    base = conflict.text;
    local.revision = conflict.revision;
    local.epoch = conflict.epoch;
    local.private = false;
    conflict = undefined;
    edit(local.text);
    void sync();
  }
  function flush() { void sync(); }
  function hint({ key: changed, revision }: Hint) {
    if (stopped || (changed && changed !== key)) return;
    if (revision && (revision === local.revision || revision === conflict?.revision)) return;
    if (busy && revision) { pendingHint = revision; return; }
    if (!revision || document.visibilityState !== 'hidden') flush();
  }
  const unsubscribe = subscribe?.(hint);
  listeners.add(hint);
  display(local.text);
  window.addEventListener('online', flush);
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', flush);
  flush();
  return { edit, resolve, flush, sent(text: string) {
    if (local.text !== text) return;
    if (conflict) { accept(conflict); return; }
    edit('');
    flush();
  }, close() {
    stopped = true;
    clearTimeout(quietTimer);
    unsubscribe?.();
    listeners.delete(hint);
    clearTimeout(editTimer);
    clearTimeout(timer);
    window.removeEventListener('online', flush);
    window.removeEventListener('pagehide', flush);
    document.removeEventListener('visibilitychange', flush);
    if (local.dirty && !local.private && !conflict) flush();
  } };
}
