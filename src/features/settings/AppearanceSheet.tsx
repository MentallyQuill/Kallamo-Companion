import { useLayoutEffect, useRef, useState } from 'react';
import { AppearanceStepper } from './AppearanceStepper';
import { bounds, resolveAppearance, saveAppearance, stepAppearance, type AppearanceOverrides, type Metric } from '../../lib/appearance';
import { useOverlayBack } from '../../lib/use-overlay-back';

const labels: Record<Metric, string> = {
  interfacePx: 'Interface size', messagePx: 'Message size', lineHeightPx: 'Line height', widthPx: 'Message width',
};

export function AppearanceSheet({ desktopPx, draft, change, close }: {
  desktopPx: number;
  draft: AppearanceOverrides;
  change: React.Dispatch<React.SetStateAction<AppearanceOverrides | null>>;
  close: (saved?: AppearanceOverrides) => void;
}) {
  const sheet = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(0);
  const [failed, setFailed] = useState(false);
  const base = { interfacePx: desktopPx, widthPx: width };
  const values = resolveAppearance(draft, base);
  useOverlayBack(true, () => close());

  useLayoutEffect(() => {
    const panel = sheet.current!;
    const list = panel.parentElement?.querySelector<HTMLElement>('.message-list');
    let observer: ResizeObserver | undefined;
    if (list) {
      const measure = () => setWidth(Math.floor(list.getBoundingClientRect().width));
      observer = new ResizeObserver(measure);
      observer.observe(list);
      measure();
    }
    panel.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); close(); }
    };
    document.addEventListener('keydown', escape);
    return () => {
      observer?.disconnect();
      document.removeEventListener('keydown', escape);
    };
  }, [close]);

  function apply() {
    try {
      saveAppearance(draft);
      close(draft);
    } catch { setFailed(true); }
  }

  return <section ref={sheet} tabIndex={-1} aria-label="Appearance"
    className="appearance-sheet flex shrink-0 flex-col rounded-t-card border-t border-border-default bg-surface-panel px-3 text-text-primary outline-none">
    <div className="min-h-0 overflow-y-auto overscroll-contain px-1">
      <h2 className="py-2 font-semibold">Appearance</h2>
      <div className="grid gap-2 py-1">
        {(Object.keys(labels) as Metric[]).map(metric => <AppearanceStepper key={metric}
          label={labels[metric]} value={values[metric]} range={bounds(metric, values.messagePx, width)}
          step={direction => change(current => current && stepAppearance(current, base, metric, direction))} />)}
      </div>
    </div>
    {failed && <p role="alert" className="text-status-danger">Couldn’t save on this device. Try again.</p>}
    <div className="flex shrink-0 items-center gap-2 py-2 font-medium">
      <button className="chat-action mr-auto text-text-secondary" onClick={() => { setFailed(false); change({}); }}>Reset</button>
      <button className="chat-action" onClick={() => close()}>Cancel</button>
      <button className="min-h-[44px] rounded-control bg-accent px-4 text-on-accent" onClick={apply}>Apply</button>
    </div>
  </section>;
}
