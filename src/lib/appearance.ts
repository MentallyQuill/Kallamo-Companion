export type Metric = 'interfacePx' | 'messagePx' | 'lineHeightPx' | 'widthPx';
export type AppearanceOverrides = Partial<Record<Metric, number>>;
export type Metrics = Record<Metric, number>;
export type Base = { interfacePx: number; widthPx: number };
const key = 'kallamo.companion.appearance.v1';
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function bounds(metric: Metric, size: number, width: number): [number, number] {
  switch (metric) {
    case 'interfacePx': return [12, 22];
    case 'messagePx': return [12, 32];
    case 'lineHeightPx': return [Math.ceil(size * 1.2), size * 2];
    case 'widthPx': return [Math.min(220, width), width];
  }
}

export function resolveAppearance(draft: AppearanceOverrides, base: Base): Metrics {
  const messagePx = draft.messagePx ?? Math.round(base.interfacePx * 0.875);
  return {
    interfacePx: draft.interfacePx ?? base.interfacePx,
    messagePx,
    lineHeightPx: clamp(draft.lineHeightPx ?? Math.round(messagePx * 1.625), ...bounds('lineHeightPx', messagePx, base.widthPx)),
    widthPx: Math.min(draft.widthPx ?? base.widthPx, base.widthPx),
  };
}

export function stepAppearance(draft: AppearanceOverrides, base: Base, metric: Metric, direction: number) {
  const current = resolveAppearance(draft, base);
  const next = current[metric] + direction * (metric === 'widthPx' ? 4 : 1);
  return { ...draft, [metric]: clamp(next, ...bounds(metric, current.messagePx, base.widthPx)) };
}

export function readAppearance(storage?: Pick<Storage, 'getItem'>): AppearanceOverrides {
  try {
    const raw = JSON.parse((storage ?? localStorage).getItem(key) || '{}');
    const result: AppearanceOverrides = {};
    for (const field of ['interfacePx', 'messagePx', 'lineHeightPx', 'widthPx'] as const) {
      const value = raw[field];
      const [min, max] = field === 'lineHeightPx' ? [15, 64] : bounds(field, 16, Number.MAX_SAFE_INTEGER);
      if (Number.isSafeInteger(value) && value >= min && value <= max) result[field] = value;
    }
    return result;
  } catch { return {}; }
}

export function saveAppearance(value: AppearanceOverrides, storage: Pick<Storage, 'setItem' | 'removeItem'> = localStorage) {
  if (Object.keys(value).length) storage.setItem(key, JSON.stringify(value));
  else storage.removeItem(key);
}
