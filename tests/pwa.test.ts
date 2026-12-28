import { gunzipSync } from 'node:zlib';
// @ts-nocheck
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MediaImage, mediaFallbackText, prefetchMediaUrl } from '../src/components/MediaImage';
import { KallamoBrandLockup, KallamoLogo, KallamoLogotype } from '../src/components/KallamoLogo';
import { LaunchSplash } from '../src/components/LaunchSplash';
import { SceneSheet } from '../src/features/roleplay/SceneSheet';
import { detectBrowser, installGuide } from '../src/lib/install-prompt';
import { precacheServiceWorker } from '../scripts/precache-service-worker.mjs';

describe('Companion PWA foundation', () => {
  test('generates Kallamo semantic tokens without a second palette', () => {
    const css = readFileSync('src/design/tokens.css', 'utf8');
    expect(css).toContain('--app-accent: #FBCB2D');
    expect(css).toContain('--theme-surface-canvas: #011419');
  });

  test('provides an installable app-shell manifest, mobile meta tags, and static-only service worker', () => {
    const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));
    expect(manifest.name).toBe('Kallamo Companion');
    expect(manifest.display).toBe('standalone');
    expect(manifest.display_override).toContain('standalone');
    const purposes = manifest.icons.map((icon: any) => `${icon.sizes}:${icon.purpose}`);
    expect(purposes).toEqual(expect.arrayContaining(['192x192:any', '192x192:maskable', '512x512:any', '512x512:maskable']));
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('name="mobile-web-app-capable" content="yes"');
    expect(html).toContain('name="apple-mobile-web-app-capable" content="yes"');
    expect(html).toContain('rel="icon" href="/favicon.ico"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(readFileSync('public/favicon.ico').length).toBeGreaterThan(0);
    const worker = readFileSync('public/sw.js', 'utf8');
    expect(worker).toContain('app shell');
    expect(worker).toContain('skipWaiting()');
    expect(worker).not.toContain('network-first API placeholder');
  });

  test('provides browser-aware standalone install guidance for Brave, Chromium, Firefox, and HTTP', () => {
    expect(detectBrowser('Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0')).toBe('firefox');
    expect(detectBrowser('Mozilla/5.0 Chrome/130.0.0.0 Mobile Safari/537.36', true)).toBe('brave');
    expect(detectBrowser('Mozilla/5.0 Chrome/130.0.0.0 Mobile Safari/537.36', false)).toBe('chromium');

    expect(installGuide({ isStandalone: true, isSecureContext: true, browser: 'brave', canPrompt: false, installed: false }).title)
      .toContain('Installed');
    expect(installGuide({ isStandalone: false, isSecureContext: false, browser: 'brave', canPrompt: false, installed: false }).detail)
      .toContain('HTTPS');
    expect(installGuide({ isStandalone: false, isSecureContext: true, browser: 'firefox', canPrompt: false, installed: false }).detail)
      .toContain('Firefox');
    expect(installGuide({ isStandalone: false, isSecureContext: true, browser: 'brave', canPrompt: true, installed: false }).title)
      .toContain('Install');

    // Desktop browsers get taskbar/dock and address-bar guidance instead of tap/home-screen copy.
    expect(installGuide({ isStandalone: false, isSecureContext: true, browser: 'chromium', canPrompt: true, installed: false, desktop: true }).detail)
      .toMatch(/taskbar or dock/i);
    expect(installGuide({ isStandalone: false, isSecureContext: true, browser: 'chromium', canPrompt: false, installed: false, desktop: true }).detail)
      .toMatch(/address bar/i);
    expect(installGuide({ isStandalone: false, isSecureContext: true, browser: 'firefox', canPrompt: false, installed: false, desktop: true }).detail)
      .toMatch(/does not install web apps on desktop/i);
    expect(installGuide({ isStandalone: false, isSecureContext: true, browser: 'safari', canPrompt: false, installed: false, desktop: true }).detail)
      .toMatch(/Add to Dock/i);
  });

  test('renders signed media with designed fallbacks and caches signed URLs across mounts', async () => {
    const html = renderToStaticMarkup(React.createElement(MediaImage, { src: 'signed-media-url', alt: 'Eli' }));
    expect(html).toContain('signed-media-url');
    expect(html).toContain('Eli');
    expect(mediaFallbackText()).toContain('unavailable');

    const expires = Date.now() + 5 * 60_000;
    const client = {
      baseUrl: 'http://127.0.0.1:47343',
      getMediaUrl: async (id: string) => ({ url: `/api/v1/media/${id}?expires=${expires}&signature=abc` }),
    };
    let calls = 0;
    const tracked = {
      baseUrl: client.baseUrl,
      getMediaUrl: (id: string) => { calls++; return client.getMediaUrl(id); },
    };
    await Promise.all([prefetchMediaUrl(tracked, 'portrait:w1:e1'), prefetchMediaUrl(tracked, 'portrait:w1:e1')]);
    expect(calls).toBe(1);
    const cachedHtml = renderToStaticMarkup(React.createElement(MediaImage, { mediaId: 'portrait:w1:e1', client: tracked, alt: 'Hermione' }));
    expect(cachedHtml).toContain(`expires=${expires}`);
    expect(calls).toBe(1);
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
    const worker = readFileSync('public/sw.js', 'utf8');
    expect(worker).toContain("startsWith('/api/')");
    expect(worker).toContain('SHELL');
    expect(worker).toContain("caches.match('/index.html')");
  });

  test('ships correctly sized floating and maskable install icons', () => {
    for (const [file, size] of [
      ['icon-192.png', 192],
      ['icon-512.png', 512],
      ['icon-maskable-192.png', 192],
      ['icon-maskable-512.png', 512],
    ] as const) {
      const icon = readFileSync(`public/icons/${file}`);
      expect(icon.readUInt32BE(16)).toBe(size);
      expect(icon.readUInt32BE(20)).toBe(size);
    }
  });

  test('renders official Kallamo logo, calligraphic wordmark, and accessible launch splash', () => {
    const logoHtml = renderToStaticMarkup(React.createElement(KallamoLogo, { size: 48 }));
    expect(logoHtml).toContain('logo-flute-1');
    expect(logoHtml).toContain('logo-flute-5');
    expect(logoHtml).toContain('linearGradient');

    const typeHtml = renderToStaticMarkup(React.createElement(KallamoLogotype, { height: 34 }));
    expect(typeHtml).toContain('viewBox="0 0 823 280"');

    const lockupHtml = renderToStaticMarkup(React.createElement(KallamoBrandLockup));
    expect(lockupHtml).toContain('Companion');

    const splashHtml = renderToStaticMarkup(React.createElement(LaunchSplash, { status: 'Loading workspace…' }));
    expect(splashHtml).toContain('role="status"');
    expect(splashHtml).toContain('Loading workspace');
    expect(splashHtml).toContain('Companion');
  });

  test('precaches hashed JavaScript and CSS during the production build', () => {
    const dist = mkdtempSync(join(tmpdir(), 'kallamo-companion-sw-'));
    try {
      mkdirSync(join(dist, 'assets'));
      mkdirSync(join(dist, 'icons'), { recursive: true });
      writeFileSync(join(dist, 'index.html'), '<script src="/assets/index-HASH.js"></script><link href="/assets/index-HASH.css" rel="stylesheet">');
      writeFileSync(join(dist, 'assets', 'index-HASH.js'), 'app');
      writeFileSync(join(dist, 'assets', 'index-HASH.css'), 'css');
      writeFileSync(join(dist, 'sw.js'), readFileSync('public/sw.js', 'utf8'));
      writeFileSync(join(dist, 'assets', 'inter-greek-wght-normal-HASH.woff2'), 'greek');
      const shell = precacheServiceWorker(dist);
      const worker = readFileSync(join(dist, 'sw.js'), 'utf8');
      expect(shell).toEqual(expect.arrayContaining(['/assets/index-HASH.js', '/assets/index-HASH.css']));
      expect(worker).toContain('/assets/index-HASH.js');
      expect(worker).toContain('/assets/index-HASH.css');
      expect(shell.some(asset => asset.endsWith('.woff2') || asset.endsWith('.gz'))).toBe(false);
      for (const [ext, content] of [['js','app'],['css','css']]) {
        expect(gunzipSync(readFileSync(join(dist,'assets','index-HASH.'+ext+'.gz'))).toString()).toBe(content);
      }
      writeFileSync(join(dist, 'index.html'), 'changed');
      precacheServiceWorker(dist);
      const updated = readFileSync(join(dist, 'sw.js'), 'utf8');
      expect(updated.match(/const CACHE = .*/)?.[0]).not.toBe(worker.match(/const CACHE = .*/)?.[0]);
      expect(updated).not.toContain('.gz');
    } finally {
      rmSync(dist, { recursive: true, force: true });
    }
  });
});
