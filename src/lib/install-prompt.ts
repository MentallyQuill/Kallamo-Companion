import { useEffect, useState } from 'react';

export type MobileBrowser = 'brave' | 'firefox' | 'safari' | 'chromium' | 'other';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallPromptState {
  isStandalone: boolean;
  isSecureContext: boolean;
  browser: MobileBrowser;
  canPrompt: boolean;
  installed: boolean;
  /** Mouse-and-keyboard desktop browser, as opposed to a phone or tablet. */
  desktop?: boolean;
}

export function isDesktopBrowser(): boolean {
  if (typeof navigator === 'undefined' || typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)
    && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installedFlag = false;
let initialized = false;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

export function detectBrowser(userAgent?: string, hasBraveApi = false): MobileBrowser {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  if (hasBraveApi || /Brave/i.test(ua)) return 'brave';
  if (/Firefox|FxiOS/i.test(ua)) return 'firefox';
  if (/Chrome|Chromium|EdgA|Edg|CriOS/i.test(ua)) return 'chromium';
  if (/Safari/i.test(ua) && !/Chrome|Chromium|CriOS|FxiOS|Edg/i.test(ua)) return 'safari';
  return 'other';
}

export function isRunningStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(display-mode: standalone)').matches
    || window.matchMedia('(display-mode: fullscreen)').matches;
}

export function initInstallPromptCapture() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    installedFlag = true;
    notify();
  });
}

export function installGuide(state: InstallPromptState): { title: string; detail: string } {
  if (state.isStandalone || state.installed) {
    return {
      title: 'Installed as an app',
      detail: 'Companion is running without browser toolbars.',
    };
  }
  if (!state.isSecureContext) {
    return {
      title: 'HTTPS required to install as an app',
      detail: 'Brave, Chrome, and Firefox only hide the address bar over HTTPS. Open Companion over Tailscale Serve (https://...ts.net) or another private HTTPS address to install it as a full-screen app.',
    };
  }
  if (state.canPrompt && state.desktop) {
    return {
      title: 'Install Kallamo Companion',
      detail: 'Open Companion in its own window, without tabs or the address bar, and pin it to your taskbar or dock.',
    };
  }
  if (state.desktop && state.browser === 'safari') {
    return {
      title: 'Install in Safari',
      detail: 'Choose File → Add to Dock to open Companion in its own window.',
    };
  }
  if (state.desktop && state.browser === 'firefox') {
    return {
      title: 'Firefox on desktop',
      detail: 'Firefox does not install web apps on desktop. Pin this tab or bookmark it, or use Chrome, Edge or Brave for a standalone window.',
    };
  }
  if (state.desktop) {
    return {
      title: 'Install as an app',
      detail: 'Click the install icon at the right end of the address bar, or open the browser menu and choose Install Kallamo Companion.',
    };
  }
  if (state.canPrompt) {
    return {
      title: 'Install Kallamo Companion',
      detail: 'Add Companion to your home screen to launch full-screen without the browser address bar.',
    };
  }
  if (state.browser === 'firefox') {
    return {
      title: 'Install in Firefox',
      detail: 'Open Firefox’s menu and tap Install (or Add app to Home screen) to launch Companion without the address bar.',
    };
  }
  if (state.browser === 'safari') {
    return {
      title: 'Install in Safari',
      detail: 'Tap Share and choose Add to Home Screen to launch Companion full-screen.',
    };
  }
  if (state.browser === 'brave') {
    return {
      title: 'Install in Brave',
      detail: 'Open Brave’s menu and tap Add to Home screen, then choose Install to launch without the address bar.',
    };
  }
  return {
    title: 'Install as an app',
    detail: 'Open your browser’s menu and tap Install app (or Add to Home screen → Install) to launch full-screen.',
  };
}

export function useInstallPrompt() {
  const [installing, setInstalling] = useState(false);
  const [, setTick] = useState(0);
  const [browser, setBrowser] = useState<MobileBrowser>(() => {
    const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { brave?: { isBrave?: () => Promise<boolean> } }) : undefined;
    return detectBrowser(nav?.userAgent, typeof nav?.brave?.isBrave === 'function');
  });
  const [standalone, setStandalone] = useState(isRunningStandalone);

  useEffect(() => {
    initInstallPromptCapture();
    const update = () => setTick(n => n + 1);
    listeners.add(update);

    const nav = navigator as Navigator & { brave?: { isBrave?: () => Promise<boolean> } };
    if (typeof nav.brave?.isBrave === 'function') {
      nav.brave.isBrave().then(isBrave => {
        if (isBrave) setBrowser('brave');
      }).catch(() => {});
    }

    const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(display-mode: standalone)') : null;
    const onModeChange = () => setStandalone(isRunningStandalone());
    mq?.addEventListener?.('change', onModeChange);
    return () => {
      listeners.delete(update);
      mq?.removeEventListener?.('change', onModeChange);
    };
  }, []);

  const isSecureContext = typeof window !== 'undefined' ? Boolean(window.isSecureContext) : false;

  async function install() {
    if (!deferredPrompt || installing) return 'unavailable' as const;
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        deferredPrompt = null;
        installedFlag = true;
        notify();
      }
      return choice.outcome;
    } finally {
      setInstalling(false);
    }
  }

  return {
    isStandalone: standalone,
    isSecureContext,
    browser,
    desktop: isDesktopBrowser(),
    canPrompt: Boolean(deferredPrompt) && !standalone && !installedFlag,
    installed: installedFlag,
    installing,
    install,
  };
}
