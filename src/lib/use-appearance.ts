import { useCallback, useLayoutEffect, useState } from 'react';
import { readAppearance, resolveAppearance, type AppearanceOverrides } from './appearance';
import { applyInterfacePreferences, desktopSize } from './theme';

// Measure before changing the typography so the same paragraph stays in view.
function readingAnchor() {
  const scroller = document.querySelector<HTMLElement>('.conversation > div');
  if (!scroller) return;
  const top = scroller.getBoundingClientRect().top;
  if (scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 48) {
    return () => { scroller.scrollTop = scroller.scrollHeight; };
  }
  const item = Array.from(scroller.querySelectorAll<HTMLElement>('.message-content p, .message-content li, .message-actions'))
    .find(node => node.getBoundingClientRect().bottom > top);
  if (!item) return;
  const offset = item.getBoundingClientRect().top - top;
  return () => {
    scroller.scrollTop += item.getBoundingClientRect().top - scroller.getBoundingClientRect().top - offset;
  };
}

export function useAppearance(preferences: any, workspace: unknown, area: string) {
  const [saved, setSaved] = useState(() => readAppearance());
  const [draft, change] = useState<AppearanceOverrides | null>(null);
  const close = useCallback((value?: AppearanceOverrides) => {
    if (value) setSaved(value);
    change(null);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('.ws-head [aria-label="Connection settings"]')?.focus({ preventScroll: true }));
  }, []);
  useLayoutEffect(() => { change(null); }, [workspace, area]);
  const desktopPx = desktopSize(preferences);
  const chosen = draft ?? saved;

  useLayoutEffect(() => {
    const restore = readingAnchor();
    applyInterfacePreferences(preferences);
    const root = document.documentElement;
    const metrics = resolveAppearance(chosen, { interfacePx: desktopPx, widthPx: 0 });
    root.style.setProperty('--interface-font-scale', String(metrics.interfacePx / 16));
    root.style.setProperty('--reading-font', chosen.messagePx ? chosen.messagePx / 16 + 'rem' : desktopPx * 0.875 / 16 + 'rem');
    root.style.setProperty('--reading-leading', chosen.lineHeightPx || chosen.messagePx
      ? String(metrics.lineHeightPx / metrics.messagePx) : '1.625');
    root.style.setProperty('--reading-width', chosen.widthPx ? chosen.widthPx + 'px' : '100%');
    root.toggleAttribute('data-reading-width', !!chosen.widthPx);
    root.toggleAttribute('data-interface-size', !!chosen.interfacePx);
    root.toggleAttribute('data-reading-size', !!(chosen.messagePx || chosen.lineHeightPx || chosen.interfacePx));
    root.toggleAttribute('data-adjusting', !!draft);
    restore?.();
  }, [preferences, chosen, desktopPx, draft]);

  return { desktopPx, draft, change, close, open: () => change(saved) };
}
