import { Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState, type PointerEvent } from 'react';

function StepButton({ direction, label, disabled, step, onHold }: {
  direction: number; label: string; disabled: boolean; step: (direction: number) => void; onHold: (holding: boolean) => void;
}) {
  const action = useRef(step);
  action.current = step;
  const notifyHold = useRef(onHold);
  notifyHold.current = onHold;
  const timer = useRef<number | undefined>(undefined);
  const repeated = useRef(false);
  const pointer = useRef<number | null>(null);
  const stop = () => {
    window.clearTimeout(timer.current);
    pointer.current = null;
    notifyHold.current(false);
  };
  useEffect(() => {
    if (disabled) stop();
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      stop();
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [disabled]);

  function start(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    stop();
    pointer.current = event.pointerId;
    repeated.current = false;
    let delay = 175;
    function repeat() {
      if (pointer.current === null) return;
      repeated.current = true;
      notifyHold.current(true);
      action.current(direction);
      delay = Math.max(65, delay - 12);
      timer.current = window.setTimeout(repeat, delay);
    }
    timer.current = window.setTimeout(repeat, 450);
  }
  const Icon = direction > 0 ? Plus : Minus;
  return <button type="button" disabled={disabled}
    aria-label={(direction > 0 ? 'Increase ' : 'Decrease ') + label.toLowerCase()}
    onPointerDown={start} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop}
    onLostPointerCapture={stop} onBlur={stop}
    onPointerMove={event => {
      if (pointer.current !== event.pointerId) return;
      const box = event.currentTarget.getBoundingClientRect();
      if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) {
        repeated.current = true;
        stop();
      }
    }}
    onContextMenu={event => event.preventDefault()}
    onClick={event => {
      if (!repeated.current || event.detail === 0) step(direction);
      repeated.current = false;
    }}
    className="grid size-[44px] touch-manipulation place-items-center rounded-control text-accent active:bg-accent/15 disabled:opacity-35">
    <Icon aria-hidden="true" size={17} />
  </button>;
}

export function AppearanceStepper({ label, value, range, step }: {
  label: string; value: number; range: [number, number]; step: (direction: number) => void;
}) {
  const [holding, setHolding] = useState(false);
  return <div role="group" aria-label={label} className="flex items-center justify-between gap-2">
    <span className="min-w-0 wrap-anywhere">{label}</span>
    <div className="flex shrink-0 select-none items-center rounded-control bg-surface-input ring-1 ring-inset ring-border-subtle">
      <StepButton label={label} direction={-1} disabled={value <= range[0]} step={step} onHold={setHolding} />
      <output aria-label={label + ' value'} aria-live={holding ? 'off' : 'polite'} className="w-[64px] text-center tabular-nums">{value} px</output>
      <StepButton label={label} direction={1} disabled={value >= range[1]} step={step} onHold={setHolding} />
    </div>
  </div>;
}
