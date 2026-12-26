import { useSyncExternalStore } from 'react';

export const DIAGNOSTICS_PREFERENCE_KEY = 'kallamo.companion.diagnostics.enabled';
const DIAGNOSTICS_CHANGE_EVENT = 'kallamo:diagnostics-preference';

let fallback = false;

export function readDiagnosticsPreference() {
  try {
    const value = globalThis.localStorage?.getItem(DIAGNOSTICS_PREFERENCE_KEY);
    return value === null || value === undefined ? fallback : value === 'true';
  } catch {
    return fallback;
  }
}

export function writeDiagnosticsPreference(enabled: boolean) {
  fallback = enabled;
  try {
    globalThis.localStorage?.setItem(DIAGNOSTICS_PREFERENCE_KEY, String(enabled));
  } catch {
    // Keep the in-memory preference when browser storage is unavailable.
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(DIAGNOSTICS_CHANGE_EVENT));
  return enabled;
}

function subscribe(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === DIAGNOSTICS_PREFERENCE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(DIAGNOSTICS_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(DIAGNOSTICS_CHANGE_EVENT, callback);
  };
}

export function useDiagnosticsPreference() {
  return useSyncExternalStore(subscribe, readDiagnosticsPreference, readDiagnosticsPreference);
}
