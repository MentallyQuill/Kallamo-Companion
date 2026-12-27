import { useOverlayBack } from '../lib/use-overlay-back';
import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useVisibleViewport } from '../lib/use-visible-viewport';

export function positionMenu(anchor: DOMRect, panel: DOMRect, viewport: DOMRect, align: 'left' | 'right' = 'right') {
  const above = anchor.top - viewport.top - 14;
  const below = viewport.bottom - anchor.bottom - 14;
  const up = below < panel.height && above > below;
  const maxHeight = Math.max(0, up ? above : below);
  const preferredLeft = align === 'left' ? anchor.left : anchor.right - panel.width;
  return {
    left: Math.max(viewport.left + 8, Math.min(preferredLeft, viewport.right - panel.width - 8)),
    top: up ? anchor.top - 6 - Math.min(panel.height, maxHeight) : anchor.bottom + 6,
    maxHeight,
    side: up ? 'top' as const : 'bottom' as const,
  };
}

export function AnchoredMenu({ anchor, close, children, dialogLabel, menuLabel = "Message actions", compact = false, align = 'right' }: {
  anchor: RefObject<HTMLButtonElement | null>;
  close: () => void;
  children: ReactNode;
  dialogLabel?: string;
  menuLabel?: string;
  compact?: boolean;
  align?: 'left' | 'right';
}) {
  useOverlayBack(true, close);
  const layer = useVisibleViewport<HTMLDivElement>();
  const panel = useRef<HTMLDivElement>(null);
  const dismiss = useRef(close);
  dismiss.current = close;
  useLayoutEffect(() => {
    const button = anchor.current, host = layer.current, menu = panel.current;
    if (!button || !host || !menu) return;
    const scroller = button.closest('[data-scene-scroll], .conversation > div');
    const fit = () => {
      const a = button.getBoundingClientRect();
      const clip = scroller?.getBoundingClientRect();
      if (!button.isConnected || (clip && (a.bottom <= clip.top || a.top >= clip.bottom))) {
        dismiss.current();
        return;
      }
      const bounds = host.getBoundingClientRect();
      const style = getComputedStyle(host);
      const top = parseFloat(style.paddingTop);
      const v = new DOMRect(bounds.left, bounds.top + top, bounds.width, bounds.height - top - parseFloat(style.paddingBottom));
      const size = menu.getBoundingClientRect();
      const p = positionMenu(a, new DOMRect(0, 0, size.width, menu.scrollHeight + 2), v, align);
      menu.dataset.side = p.side;
      Object.assign(menu.style, {
        left: p.left - v.left + 'px',
        top: p.top - bounds.top + 'px',
        maxHeight: p.maxHeight + 'px',
        transformOrigin: `${p.side === 'top' ? 'bottom' : 'top'} ${align}`,
      });
    };
    const outside = (e: PointerEvent) => {
      if ((e.target as Element).closest('[data-message-trigger]')) return;
      if (!button.contains(e.target as Node) && !menu.contains(e.target as Node)) dismiss.current();
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (!dialogLabel && e.key === 'Tab')) {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); }
        dismiss.current();
      }
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', keys, true);
    window.addEventListener('scroll', fit, true);
    const observer = new ResizeObserver(fit);
    observer.observe(host);
    observer.observe(button);
    observer.observe(menu);
    window.visualViewport?.addEventListener('scroll', fit);
    window.visualViewport?.addEventListener('resize', fit);
    fit();
    menu.querySelector<HTMLElement>('[role=menuitem]')?.focus({ preventScroll: true });
    return () => {
      observer.disconnect();
      window.visualViewport?.removeEventListener('scroll', fit);
      window.visualViewport?.removeEventListener('resize', fit);
      window.removeEventListener('scroll', fit, true);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', keys, true);
      if (button.isConnected) button.focus({ preventScroll: true });
    };
  }, [anchor, layer, align, dialogLabel]);
  const content = <div ref={panel} role={dialogLabel ? "dialog" : "menu"} aria-label={dialogLabel || menuLabel}
    onKeyDown={event => {
      if (dialogLabel || !['ArrowUp','ArrowDown'].includes(event.key)) return;
      event.preventDefault();
      const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role=menuitem]:not(:disabled)')];
      const index = items.indexOf(document.activeElement as HTMLElement);
      items[(index + items.length + (event.key === 'ArrowUp' ? -1 : 1)) % items.length]?.focus();
    }}
    className={`anchored-popover pointer-events-auto absolute ${compact ? 'w-60' : 'w-72'} max-w-[calc(100%-16px)] overflow-y-auto overscroll-contain rounded-card border border-border-default bg-surface-panel p-1.5 text-left shadow-2xl`}>
    {children}
  </div>;
  return typeof document === 'undefined' ? content : createPortal(
    <div ref={layer} className="pointer-events-none fixed inset-x-0 top-0 z-50 h-dvh"
      style={{ paddingBlock: 'env(safe-area-inset-top) env(safe-area-inset-bottom)', marginInline: 'env(safe-area-inset-left) env(safe-area-inset-right)' }}>{content}</div>, document.body);
}
