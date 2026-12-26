import { afterEach, describe, expect, test, vi } from 'vitest';
import { DIAGNOSTICS_PREFERENCE_KEY, readDiagnosticsPreference, writeDiagnosticsPreference } from '../src/lib/diagnostics-preference';

describe('reply diagnostics preference', () => {
  afterEach(() => {
    writeDiagnosticsPreference(false);
    vi.unstubAllGlobals();
  });

  test('defaults to hidden and persists both toggle states', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    expect(readDiagnosticsPreference()).toBe(false);
    expect(writeDiagnosticsPreference(true)).toBe(true);
    expect(readDiagnosticsPreference()).toBe(true);
    expect(values.get(DIAGNOSTICS_PREFERENCE_KEY)).toBe('true');
    expect(writeDiagnosticsPreference(false)).toBe(false);
    expect(readDiagnosticsPreference()).toBe(false);
    expect(values.get(DIAGNOSTICS_PREFERENCE_KEY)).toBe('false');
  });

  test('keeps the toggle usable when storage is unavailable', () => {
    vi.stubGlobal('localStorage', {
      getItem() { throw new Error('Storage disabled'); },
      setItem() { throw new Error('Storage disabled'); },
    });
    expect(readDiagnosticsPreference()).toBe(false);
    expect(writeDiagnosticsPreference(true)).toBe(true);
    expect(readDiagnosticsPreference()).toBe(true);
  });
});
