import { useEffect, useSyncExternalStore } from 'react';

export type ViewModePreference = 'auto' | 'desktop' | 'mobile';
export type ResolvedViewMode = 'desktop' | 'mobile';

export const VIEW_MODE_KEY = 'kallamo.companion.viewMode.v1';
const DESKTOP_MEDIA = '(min-width: 1024px) and (hover: hover) and (pointer: fine)';

const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

export function readViewModePreference(): ViewModePreference {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(VIEW_MODE_KEY) : null;
    if (raw === 'desktop' || raw === 'mobile' || raw === 'auto') return raw;
  } catch { /* ignore blocked storage */ }
  return 'auto';
}

export function writeViewModePreference(next: ViewModePreference) {
  try {
    if (typeof localStorage !== 'undefined') {
      if (next === 'auto') localStorage.removeItem(VIEW_MODE_KEY);
      else localStorage.setItem(VIEW_MODE_KEY, next);
    }
  } catch { /* ignore blocked storage */ }
  notify();
}

export function detectAutoViewMode(): ResolvedViewMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'mobile';
  return window.matchMedia(DESKTOP_MEDIA).matches ? 'desktop' : 'mobile';
}

export function resolveViewMode(preference: ViewModePreference, autoMode: ResolvedViewMode): ResolvedViewMode {
  return preference === 'auto' ? autoMode : preference;
}

function subscribePreference(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === VIEW_MODE_KEY) listener();
  };
  if (typeof window !== 'undefined') window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== 'undefined') window.removeEventListener('storage', onStorage);
  };
}

function subscribeAutoMode(listener: () => void) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia(DESKTOP_MEDIA);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

export function useViewMode() {
  const preference = useSyncExternalStore(subscribePreference, readViewModePreference, () => 'auto' as const);
  const autoMode = useSyncExternalStore(subscribeAutoMode, detectAutoViewMode, () => 'mobile' as const);
  const resolved = resolveViewMode(preference, autoMode);

  useEffect(() => {
    document.documentElement.dataset.uiMode = resolved;
  }, [resolved]);

  return {
    preference,
    autoMode,
    resolved,
    isDesktop: resolved === 'desktop',
    setPreference: writeViewModePreference,
  };
}
