import { expect, test } from 'vitest';
import { resolveAppearance, stepAppearance, readAppearance, saveAppearance } from '../src/lib/appearance';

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
