import { expect, test, vi } from 'vitest';
import { resolveAppearance, stepAppearance, readAppearance, saveAppearance } from '../src/lib/appearance';
import { applyInterfacePreferences, desktopSize } from '../src/lib/theme';

const base = { interfacePx: 18, widthPx: 361 };
test('one change never multiplies the other font or persists untouched values', () => {
  const draft = stepAppearance({}, base, 'interfacePx', 1);
  expect(draft).toEqual({ interfacePx: 19 });
  expect(resolveAppearance(draft, base).messagePx).toBe(16);
  expect(resolveAppearance(draft, { ...base, interfacePx: 20 }).messagePx).toBe(18);
});
test('line height follows size until set and temporary bounds do not erase choices', () => {
  const draft = { messagePx: 18, widthPx: 360, lineHeightPx: 40 };
  expect(resolveAppearance(draft, { ...base, widthPx: 200 })).toMatchObject({ widthPx: 200, lineHeightPx: 36 });
  expect(resolveAppearance({ ...draft, messagePx: 20 }, base)).toMatchObject({ widthPx: 360, lineHeightPx: 40 });
  expect(resolveAppearance({ messagePx: 18, lineHeightPx: 15 }, base).lineHeightPx).toBe(22);
  expect(resolveAppearance({ messagePx: 18 }, base).lineHeightPx).toBe(29);
  expect(stepAppearance(draft, base, 'widthPx', 1).widthPx).toBe(361);
});
test('read storage defensively and remove the key when resetting', () => {
  let raw: string | null = 'bad';
  const storage = { getItem: () => raw, setItem: (_: string, value: string) => { raw = value; }, removeItem: () => { raw = null; } };
  expect(readAppearance(storage)).toEqual({});
  raw = '{"interfacePx":99,"messagePx":19,"widthPx":"invalid"}';
  expect(readAppearance(storage)).toEqual({ messagePx: 19 });
  saveAppearance({ interfacePx: 14 }, storage);
  expect(readAppearance(storage)).toEqual({ interfacePx: 14 });
  saveAppearance({}, storage);
  expect(raw).toBeNull();
});

test('inherits all desktop appearance options across fonts, sizes, layouts, code themes, blur, and dialogue highlighting', () => {
  const props = new Map<string, string>();
  const classes = new Set<string>();
  const root = {
    style: {
      fontFamily: '',
      setProperty: (k: string, v: string) => { props.set(k, v); },
    },
    dataset: {} as Record<string, string>,
    classList: {
      toggle: (name: string, on: boolean) => { if (on) classes.add(name); else classes.delete(name); },
    },
  };
  const body = { style: { fontFamily: '' } };
  vi.stubGlobal('document', { documentElement: root, body });
  try {
    for (const [fontFamily, expected] of [
      ['sans', '"Inter Variable"'],
      ['serif', '"Merriweather Variable"'],
      ['monospace', '"JetBrains Mono Variable"'],
      ['mono', '"JetBrains Mono Variable"'],
    ] as const) {
      applyInterfacePreferences({ interface: { fontFamily } });
      expect(root.style.fontFamily).toContain(expected);
      expect(body.style.fontFamily).toContain(expected);
      expect(props.get('--app-font')).toContain(expected);
    }

    expect(desktopSize({ interface: { fontSize: 'small' } })).toBe(16);
    expect(desktopSize({ interface: { fontSize: 'medium' } })).toBe(18);
    expect(desktopSize({ interface: { fontSize: 'large' } })).toBe(20);

    for (const codeTheme of ['github-dark', 'atom-one-dark', 'tokyo-night-dark'] as const) {
      applyInterfacePreferences({ interface: { codeTheme, lineNumbers: true, layout: 'document', blur: false, accentColor: '#10b981' } });
      expect(root.dataset.codeTheme).toBe(codeTheme);
      expect(root.dataset.lineNumbers).toBe('on');
      expect(root.dataset.layout).toBe('document');
      expect(root.dataset.blur).toBe('off');
      expect(props.get('--app-accent')).toBe('#10b981');
    }

    applyInterfacePreferences({
      interface: { coloredDialogue: true, dialogueMarkers: ['quotes', 'dash', 'guillemets'], dialogueColor: '#9DC1FA' },
    });
    expect([...classes].sort()).toEqual(['dialogue-dash', 'dialogue-guillemets', 'dialogue-quotes']);
    expect(props.get('--dialogue-color')).toBe('#9DC1FA');

    applyInterfacePreferences({
      interface: { coloredDialogue: true, dialogueMarkers: ['guillemets'], dialogueColor: '#12ab34' },
    });
    expect([...classes]).toEqual(['dialogue-guillemets']);
    expect(props.get('--dialogue-color')).toBe('#12ab34');

    applyInterfacePreferences({
      interface: { coloredDialogue: false, dialogueMarkers: ['quotes', 'dash', 'guillemets'] },
    });
    expect([...classes]).toEqual([]);
  } finally {
    vi.unstubAllGlobals();
  }
});
