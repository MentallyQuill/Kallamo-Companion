// @ts-nocheck
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

describe('Companion PWA foundation', () => {
  test('generates Kallamo semantic tokens without a second palette', () => {
    const css = readFileSync('src/design/tokens.css', 'utf8');
    expect(css).toContain('--app-accent: #FBCB2D');
    expect(css).toContain('--theme-surface-canvas: #011419');
  });

  test('provides an installable app-shell manifest and static-only service worker', () => {
    const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
    expect(manifest.name).toBe('Kallamo Companion');
    expect(manifest.display).toBe('standalone');
    const worker = readFileSync('src/pwa/sw.js', 'utf8');
    expect(worker).toContain('app shell');
    expect(worker).not.toContain('network-first API placeholder');
  });
});
