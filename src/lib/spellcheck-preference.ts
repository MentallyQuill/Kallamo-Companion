import { useSyncExternalStore } from 'react';

export const SPELLCHECK_PREFERENCE_KEY = 'kallamo.companion.spellcheck.enabled';
const SPELLCHECK_CHANGE_EVENT = 'kallamo:spellcheck-preference';

let fallback = false;

export function readSpellcheckPreference() {
  try {
    const value = globalThis.localStorage?.getItem(SPELLCHECK_PREFERENCE_KEY);
    return value === null || value === undefined ? fallback : value === 'true';
  } catch {
    return fallback;
  }
}

export function writeSpellcheckPreference(enabled: boolean) {
  fallback = enabled;
  try {
    globalThis.localStorage?.setItem(SPELLCHECK_PREFERENCE_KEY, String(enabled));
  } catch {
    // Keep the in-memory preference when browser storage is unavailable.
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SPELLCHECK_CHANGE_EVENT));
  return enabled;
}

function subscribe(callback: () => void) {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === SPELLCHECK_PREFERENCE_KEY) callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(SPELLCHECK_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(SPELLCHECK_CHANGE_EVENT, callback);
  };
}

export function useSpellcheckPreference() {
  return useSyncExternalStore(subscribe, readSpellcheckPreference, readSpellcheckPreference);
}
