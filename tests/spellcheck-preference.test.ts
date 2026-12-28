import { afterEach, describe, expect, test, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ChatComposer } from '../src/features/chat/ChatComposer';
import { SPELLCHECK_PREFERENCE_KEY, readSpellcheckPreference, writeSpellcheckPreference } from '../src/lib/spellcheck-preference';

describe('browser spellcheck preference', () => {
  afterEach(() => {
    writeSpellcheckPreference(false);
    vi.unstubAllGlobals();
  });

  test('defaults to disabled and persists both toggle states', () => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    });
    expect(readSpellcheckPreference()).toBe(false);
    expect(writeSpellcheckPreference(true)).toBe(true);
    expect(readSpellcheckPreference()).toBe(true);
    expect(values.get(SPELLCHECK_PREFERENCE_KEY)).toBe('true');
    expect(writeSpellcheckPreference(false)).toBe(false);
    expect(readSpellcheckPreference()).toBe(false);
    expect(values.get(SPELLCHECK_PREFERENCE_KEY)).toBe('false');
  });

  test('keeps the toggle usable when storage is unavailable', () => {
    vi.stubGlobal('localStorage', {
      getItem() { throw new Error('Storage disabled'); },
      setItem() { throw new Error('Storage disabled'); },
    });
    expect(readSpellcheckPreference()).toBe(false);
    expect(writeSpellcheckPreference(true)).toBe(true);
    expect(readSpellcheckPreference()).toBe(true);
  });

  test('applies the preference to the chat composer textarea and toggle button', () => {
    const offHtml = renderToStaticMarkup(React.createElement(ChatComposer, {
      draft: '', onChange: () => {}, onSend: () => {}, onCancel: () => {}, isGenerating: false,
    }));
    expect(offHtml).toContain('aria-label="Browser spell check: Off"');
    expect(offHtml).toContain('aria-pressed="false"');
    expect(offHtml).toMatch(/spellcheck="false"/i);

    writeSpellcheckPreference(true);
    const onHtml = renderToStaticMarkup(React.createElement(ChatComposer, {
      draft: '', onChange: () => {}, onSend: () => {}, onCancel: () => {}, isGenerating: false,
    }));
    expect(onHtml).toContain('aria-label="Browser spell check: On"');
    expect(onHtml).toContain('aria-pressed="true"');
    expect(onHtml).toMatch(/spellcheck="true"/i);
  });
});
