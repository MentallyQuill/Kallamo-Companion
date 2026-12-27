import { ChevronLeft, ChevronRight } from 'lucide-react';

export function normalizeAlternativeState(raw: any) {
  let parsed = raw;
  if (typeof raw === 'string') {
    try { parsed = JSON.parse(raw); } catch { return null; }
  }
  const legacy = Array.isArray(parsed);
  const list = legacy ? parsed : parsed?.list;
  if (!Array.isArray(list) || list.length < 2) return null;
  const storedIndex = legacy ? 0 : parsed.activeIndex;
  const activeIndex = Number.isInteger(storedIndex) && storedIndex >= 0 && storedIndex < list.length ? storedIndex : 0;
  return { activeIndex, list, count: list.length };
}

export function AlternativeSwitcher({ alternatives, onSwitch }: { alternatives: any; onSwitch: (index: number) => void }) {
  const state = normalizeAlternativeState(alternatives);
  if (!state) return null;
  return <span className="inline-flex items-center gap-0.5 text-xs tabular-nums text-text-muted">
    <button type="button" aria-label="Previous reply" disabled={state.activeIndex === 0} onClick={() => onSwitch(state.activeIndex - 1)} className="chat-action !px-1.5 disabled:pointer-events-none disabled:opacity-30"><ChevronLeft size={15} /></button>
    <span aria-live="polite" className="px-0.5 select-none">{state.activeIndex + 1} of {state.count}</span>
    <button type="button" aria-label="Next reply" disabled={state.activeIndex === state.count - 1} onClick={() => onSwitch(state.activeIndex + 1)} className="chat-action !px-1.5 disabled:pointer-events-none disabled:opacity-30"><ChevronRight size={15} /></button>
  </span>;
}
