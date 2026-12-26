import { useLayoutEffect, useRef } from 'react';

// Let a menu hand its history entry to a confirmation in the same render.
let owner: symbol | null = null;
export function useOverlayBack(open: boolean, close: () => void) {
  const handler = useRef(close);
  handler.current = close;
  useLayoutEffect(() => {
    if (!open) return;
    const id = Symbol();
    owner = id;
    if (!history.state?.companionOverlay) history.pushState({ ...history.state, companionOverlay: true }, '');
    const back = (event: PopStateEvent) => {
      if (owner !== id) return;
      event.stopImmediatePropagation();
      owner = null;
      handler.current();
    };
    window.addEventListener('popstate', back, true);
    return () => {
      window.removeEventListener('popstate', back, true);
      if (owner !== id) return;
      owner = null;
      queueMicrotask(() => {
        if (!owner && history.state?.companionOverlay) history.back();
      });
    };
  }, [open]);
}
