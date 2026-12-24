// @ts-nocheck
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MediaImage, mediaFallbackText } from '../src/components/MediaImage';
import { SceneSheet } from '../src/features/roleplay/SceneSheet';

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

  test('renders signed media with designed fallbacks', () => {
    const html = renderToStaticMarkup(React.createElement(MediaImage, { src: 'signed-media-url', alt: 'Eli' }));
    expect(html).toContain('signed-media-url');
    expect(html).toContain('Eli');
    expect(mediaFallbackText()).toContain('unavailable');
  });

  test('keeps critical controls accessible at 200% scaling', () => {
    const html = renderToStaticMarkup(React.createElement(SceneSheet, {
      scene: { participantIds: [], nearbyIds: [], possibleObserverIds: [] },
      characters: [], turns: [], status: { allModelCallsComplete: true },
      onAdd: () => {}, onRemove: () => {}, onPresence: () => {}, onPatch: () => {}, onClose: () => {},
    }));
    expect(html).toContain('Close scene');
    expect(html).toContain('min-h-11');
  });

  test('service worker bypasses API requests and caches only the app shell', () => {
    const worker = readFileSync('src/pwa/sw.js', 'utf8');
    expect(worker).toContain("startsWith('/api/')");
    expect(worker).toContain('SHELL');
  });
});
