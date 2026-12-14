/**
 * "Add to home screen": browser side of the install guide.
 * - Keeps Android's beforeinstallprompt to fire it from our own button.
 * - Detects the environment (utils/installEnvironment) from the real browser.
 * - Remembers "Agora não" (7 days) / "Não mostrar mais" on the device.
 * - Copies the app link (Clipboard API with a fallback).
 * - Reports install events through trackInstallEvent (no analytics library yet).
 *
 * initInstallPrompt() runs once at boot (App.tsx), before React mounts, so an
 * early beforeinstallprompt is not missed.
 */
import { copyText } from '../utils/clipboard';
import {
  detectInstallEnvironment,
  shouldAutoShowInstallGuide,
  type InstallCase,
  type InstallEnvironment,
  type InstallPrefs,
} from '../utils/installEnvironment';
import { peekPendingInvite } from './coachInvite';
import { useInstallStore, type InstallGuideSource } from '../store/useInstallStore';
import { useTourStore } from '../store/useTourStore';

export type { InstallGuideSource };

export type InstallEventName =
  | 'guia_instalacao_exibido'
  | 'link_copiado'
  | 'prompt_android_aceito'
  | 'prompt_android_recusado'
  | 'app_instalado';

/**
 * Analytics hook point. The project has no analytics yet: the event is sent
 * as a DOM event ('fit:analytics') that a future library can listen to, e.g.
 * window.addEventListener('fit:analytics', (e) => posthog.capture(e.detail.name, e.detail.props)).
 */
export function trackInstallEvent(name: InstallEventName, props: Record<string, string> = {}): void {
  if (typeof window === 'undefined' || typeof CustomEvent === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent('fit:analytics', { detail: { name, props } }));
  } catch {
    // Never break the app for analytics.
  }
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let initialized = false;

const PREFS_KEY = 'installGuidePrefs';
const STANDALONE_TRACKED_KEY = 'installTrackedStandalone';

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function isStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.matchMedia?.('(display-mode: standalone)').matches) return true;
  } catch {
    // ignore
  }
  return (window.navigator as any)?.standalone === true;
}

/** Current environment, read from this browser. */
export function currentInstallEnvironment(): InstallEnvironment {
  const nav = typeof navigator !== 'undefined' ? navigator : undefined;
  return detectInstallEnvironment({
    userAgent: nav?.userAgent ?? '',
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
    standalone: isStandalone() || useInstallStore.getState().installedNow,
    promptAvailable: useInstallStore.getState().promptAvailable,
  });
}

export function initInstallPrompt(): void {
  if (initialized || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
  initialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    // Keep it for our "Instalar FIT" button instead of Chrome's mini-infobar.
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    useInstallStore.setState({ promptAvailable: true });
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    useInstallStore.setState({ promptAvailable: false, installedNow: true, guideSource: null });
    trackInstallEvent('app_instalado', { via: 'appinstalled' });
  });

  // iOS has no appinstalled: the first opening from the home screen counts.
  if (isStandalone()) {
    const store = storage();
    try {
      if (store && !store.getItem(STANDALONE_TRACKED_KEY)) {
        store.setItem(STANDALONE_TRACKED_KEY, String(Date.now()));
        trackInstallEvent('app_instalado', { via: 'standalone' });
      }
    } catch {
      // Private mode: not tracked.
    }
  }
}

/** Android/desktop Chrome: shows the browser's install dialog. */
export async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const event = deferredPrompt;
  if (!event) return 'unavailable';
  // A prompt event can only be used once.
  deferredPrompt = null;
  useInstallStore.setState({ promptAvailable: false });
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    trackInstallEvent(outcome === 'accepted' ? 'prompt_android_aceito' : 'prompt_android_recusado');
    return outcome;
  } catch {
    return 'unavailable';
  }
}

export function readInstallPrefs(): InstallPrefs {
  try {
    const raw = JSON.parse(storage()?.getItem(PREFS_KEY) ?? 'null');
    return {
      snoozedAt: typeof raw?.snoozedAt === 'number' ? raw.snoozedAt : null,
      never: raw?.never === true,
    };
  } catch {
    return { snoozedAt: null, never: false };
  }
}

function writeInstallPrefs(prefs: InstallPrefs): void {
  try {
    storage()?.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Private mode: the guide may show again next time.
  }
}

/** "Agora não": shows by itself again only after INSTALL_SNOOZE_DAYS. */
export function snoozeInstallGuide(now = Date.now()): void {
  writeInstallPrefs({ ...readInstallPrefs(), snoozedAt: now });
}

/** "Não mostrar mais" (Settings still opens it). */
export function neverShowInstallGuide(): void {
  writeInstallPrefs({ ...readInstallPrefs(), never: true });
}

export function openInstallGuide(source: InstallGuideSource): void {
  useInstallStore.setState({ guideSource: source });
}

export function closeInstallGuide(): void {
  useInstallStore.setState({ guideSource: null });
}

/** After a finished workout: opens the guide if it applies and wasn't postponed. */
export function maybeAutoShowInstallGuide(now = Date.now()): boolean {
  // Never over another guide or the guided tour.
  if (useInstallStore.getState().guideSource || useTourStore.getState().active) return false;
  const { case: installCase } = currentInstallEnvironment();
  if (!shouldAutoShowInstallGuide(installCase, readInstallPrefs(), now)) return false;
  openInstallGuide('workout');
  return true;
}

/**
 * Whether the guide may be suggested (tour step): not installed, not turned
 * off, not on a computer (by decision: at most the Settings item there, which
 * still offers Chrome/Edge's install button when available).
 */
export function canSuggestInstallGuide(installCase: InstallCase = currentInstallEnvironment().case): boolean {
  return installCase !== 'installed' && installCase !== 'desktop' && !readInstallPrefs().never;
}

/**
 * Link to open in the real browser. Keeps a pending coach invite (/convite/CODE):
 * the in-app browser's storage is not shared with Safari/Chrome.
 */
export function shareableAppUrl(): string {
  const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
  const invite = peekPendingInvite();
  return invite ? `${origin}/convite/${invite}` : `${origin}/`;
}

export async function copyAppLink(installCase: InstallCase): Promise<boolean> {
  const copied = await copyText(shareableAppUrl());
  if (copied) trackInstallEvent('link_copiado', { case: installCase });
  return copied;
}
