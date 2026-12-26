import { useEffect, useRef, type ReactNode } from 'react';
import { useVisibleViewport } from '../lib/use-visible-viewport';

const FOCUSABLE = 'button:not([disabled]), summary, [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Dialog({ label, onClose, children, className = '', sidebar = false, placement = 'sheet' }: {
  label: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  sidebar?: boolean;
  placement?: 'sheet' | 'dropdown' | 'center';
}) {
  const overlay = useVisibleViewport<HTMLDivElement>();
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;
    const focusable = () => Array.from(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) || [])
      .filter(element => element.offsetParent !== null || element === document.activeElement);
    const first = focusable()[0] || panel;
    first?.focus();
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = focusable();
      if (!panel.contains(document.activeElement)) {
        event.preventDefault();
        const target = event.shiftKey ? items[items.length - 1] || panel : items[0] || panel;
        target.focus();
        return;
      }
      if (!items.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const firstItem = items[0];
      const lastItem = items[items.length - 1];
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      document.removeEventListener('keydown', keydown);
      document.body.style.overflow = previousOverflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);

  const overlayAlign = sidebar
    ? 'justify-end'
    : placement === 'dropdown'
    ? 'items-start justify-center px-3 pt-[calc(env(safe-area-inset-top)+3.625rem)] pb-4'
    : placement === 'center'
    ? 'items-center justify-center p-4'
    : 'items-end justify-center sm:items-center sm:p-6';
  const panelShape = sidebar
    ? 'surface-rail h-full w-full max-w-[26rem] overflow-hidden border-l border-border-subtle shadow-overlay'
    : placement === 'dropdown'
    ? 'max-h-[calc(100%-0.5rem)] w-full max-w-sm overflow-y-auto rounded-[1.125rem] bg-surface-panel shadow-overlay animate-[rise-in_0.2s_var(--ease-emphasized)_both]'
    : placement === 'center'
    ? 'max-h-full w-full max-w-md overflow-y-auto rounded-[1.125rem] bg-surface-panel shadow-overlay'
    : 'max-h-full w-full max-w-2xl overflow-y-auto rounded-t-[1.125rem] bg-surface-panel pb-[max(1rem,env(safe-area-inset-bottom))] sm:rounded-[1.125rem]';

  return <div ref={overlay} onClick={event => { if (event.target === event.currentTarget) onClose(); }}
    className={`fixed inset-x-0 top-0 z-50 flex h-dvh bg-surface-overlay/70 ${overlayAlign}`}>
    <div ref={panelRef} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}
      className={`min-w-0 outline-none ${panelShape} ${className}`}>
      {children}
    </div>
  </div>;
}
