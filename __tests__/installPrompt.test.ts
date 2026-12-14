/**
 * @jest-environment jsdom
 */
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME =
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

function setBrowser(userAgent: string, standalone = false) {
  Object.defineProperty(window.navigator, 'userAgent', { value: userAgent, configurable: true });
  Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 5, configurable: true });
  window.matchMedia = ((query: string) => ({ matches: standalone && query.includes('standalone') })) as any;
}

/** Fresh module state (listeners, captured prompt) for each test. */
function load() {
  let mod!: typeof import('../src/services/installPrompt');
  let store!: typeof import('../src/store/useInstallStore');
  let tour!: typeof import('../src/store/useTourStore');
  jest.isolateModules(() => {
    mod = require('../src/services/installPrompt');
    store = require('../src/store/useInstallStore');
    tour = require('../src/store/useTourStore');
  });
  return { ...mod, useInstallStore: store.useInstallStore, useTourStore: tour.useTourStore };
}

function captureEvents() {
  const events: { name: string; props: Record<string, string> }[] = [];
  const listener = (e: Event) => events.push((e as CustomEvent).detail);
  window.addEventListener('fit:analytics', listener);
  return { events, stop: () => window.removeEventListener('fit:analytics', listener) };
}

function fakePrompt(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true }) as any;
  event.prompt = jest.fn(async () => {});
  event.userChoice = Promise.resolve({ outcome });
  return event;
}

// Each load() registers its own window listeners: remove them between tests.
const added: [string, EventListenerOrEventListenerObject][] = [];
const realAdd = window.addEventListener.bind(window);
beforeEach(() => {
  localStorage.clear();
  setBrowser(IPHONE_SAFARI);
  window.addEventListener = ((type: string, listener: EventListenerOrEventListenerObject, options?: any) => {
    if (type === 'beforeinstallprompt' || type === 'appinstalled') added.push([type, listener]);
    realAdd(type, listener, options);
  }) as typeof window.addEventListener;
});
afterEach(() => {
  added.splice(0).forEach(([type, listener]) => window.removeEventListener(type, listener));
  window.addEventListener = realAdd;
});

describe('install prompt (Android)', () => {
  it('keeps beforeinstallprompt for our button and reports the answer', async () => {
    setBrowser(ANDROID_CHROME);
    const svc = load();
    const tracked = captureEvents();
    svc.initInstallPrompt();
    expect(svc.currentInstallEnvironment().case).toBe('androidManual');

    const event = fakePrompt('accepted');
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true); // no Chrome mini-infobar
    expect(svc.useInstallStore.getState().promptAvailable).toBe(true);
    expect(svc.currentInstallEnvironment().case).toBe('androidPrompt');

    await expect(svc.promptInstall()).resolves.toBe('accepted');
    expect(event.prompt).toHaveBeenCalledTimes(1);
    // A prompt can only be used once.
    expect(svc.useInstallStore.getState().promptAvailable).toBe(false);
    await expect(svc.promptInstall()).resolves.toBe('unavailable');
    expect(tracked.events.map((e) => e.name)).toEqual(['prompt_android_aceito']);
    tracked.stop();
  });

  it('reports a refused prompt', async () => {
    setBrowser(ANDROID_CHROME);
    const svc = load();
    const tracked = captureEvents();
    svc.initInstallPrompt();
    window.dispatchEvent(fakePrompt('dismissed'));
    await expect(svc.promptInstall()).resolves.toBe('dismissed');
    expect(tracked.events.map((e) => e.name)).toEqual(['prompt_android_recusado']);
    tracked.stop();
  });

  it('appinstalled: closes the guide, counts as installed and is reported', () => {
    setBrowser(ANDROID_CHROME);
    const svc = load();
    const tracked = captureEvents();
    svc.initInstallPrompt();
    svc.openInstallGuide('settings');
    window.dispatchEvent(new Event('appinstalled'));
    expect(svc.useInstallStore.getState()).toMatchObject({ installedNow: true, guideSource: null });
    expect(svc.currentInstallEnvironment().case).toBe('installed');
    expect(tracked.events).toEqual([{ name: 'app_instalado', props: { via: 'appinstalled' } }]);
    tracked.stop();
  });
});

describe('first opening from the home screen (iOS has no appinstalled)', () => {
  it('is reported once', () => {
    setBrowser(IPHONE_SAFARI, true);
    const tracked = captureEvents();
    load().initInstallPrompt();
    load().initInstallPrompt(); // next opening
    expect(tracked.events).toEqual([{ name: 'app_instalado', props: { via: 'standalone' } }]);
    tracked.stop();
  });
});

describe('when the guide opens by itself', () => {
  it('after a workout, then not again for 7 days after "Agora não"', () => {
    const svc = load();
    const now = Date.UTC(2026, 11, 14);
    expect(svc.maybeAutoShowInstallGuide(now)).toBe(true);
    expect(svc.useInstallStore.getState().guideSource).toBe('workout');
    svc.closeInstallGuide();

    svc.snoozeInstallGuide(now);
    expect(svc.maybeAutoShowInstallGuide(now + 6 * 86400000)).toBe(false);
    expect(svc.maybeAutoShowInstallGuide(now + 7 * 86400000)).toBe(true);
  });

  it('not over the guided tour or a guide already open', () => {
    const svc = load();
    svc.useTourStore.setState({ active: 'home' });
    expect(svc.maybeAutoShowInstallGuide()).toBe(false);
    svc.useTourStore.setState({ active: null });
    expect(svc.maybeAutoShowInstallGuide()).toBe(true);
    // Already open: not reopened over itself.
    expect(svc.maybeAutoShowInstallGuide()).toBe(false);
  });

  it('the tour suggests it only where it applies and it was not turned off', () => {
    const svc = load();
    expect(svc.canSuggestInstallGuide('iosSafari')).toBe(true);
    expect(svc.canSuggestInstallGuide('desktop')).toBe(false);
    expect(svc.canSuggestInstallGuide('installed')).toBe(false);
    svc.neverShowInstallGuide();
    expect(svc.canSuggestInstallGuide('iosSafari')).toBe(false);
  });

  it('never after "Não mostrar mais"', () => {
    const svc = load();
    svc.neverShowInstallGuide();
    expect(svc.maybeAutoShowInstallGuide()).toBe(false);
    expect(svc.useInstallStore.getState().guideSource).toBeNull();
  });

  it('never when already installed', () => {
    setBrowser(IPHONE_SAFARI, true);
    expect(load().maybeAutoShowInstallGuide()).toBe(false);
  });

  it('unreadable preferences behave as fresh ones', () => {
    localStorage.setItem('installGuidePrefs', '{not json');
    expect(load().readInstallPrefs()).toEqual({ snoozedAt: null, never: false });
  });
});

describe('app link to copy', () => {
  it('keeps the invite even when storage is blocked (some in-app browsers)', () => {
    window.history.replaceState(null, '', '/convite/XYZ789');
    let svc!: ReturnType<typeof load>;
    let invite!: typeof import('../src/services/coachInvite');
    const setItem = jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const getItem = jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    try {
      jest.isolateModules(() => {
        invite = require('../src/services/coachInvite');
        svc = require('../src/services/installPrompt');
      });
      expect(invite.captureInviteFromUrl()).toBe('XYZ789');
      expect(window.location.pathname).toBe('/');
      expect(svc.shareableAppUrl()).toBe(`${window.location.origin}/convite/XYZ789`);
    } finally {
      setItem.mockRestore();
      getItem.mockRestore();
    }
  });

  it('keeps a pending coach invite (the in-app browser storage is not Safari\'s)', () => {
    const svc = load();
    expect(svc.shareableAppUrl()).toBe(`${window.location.origin}/`);
    localStorage.setItem('pendingCoachInvite', 'ABC234');
    expect(svc.shareableAppUrl()).toBe(`${window.location.origin}/convite/ABC234`);
  });

  it('reports link_copiado only when it was copied', async () => {
    const svc = load();
    const tracked = captureEvents();
    const writeText = jest.fn(async () => {});
    Object.defineProperty(window.navigator, 'clipboard', { value: { writeText }, configurable: true });
    await expect(svc.copyAppLink('inApp')).resolves.toBe(true);
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/`);

    writeText.mockRejectedValueOnce(new Error('denied'));
    (document as any).execCommand = jest.fn(() => false);
    await expect(svc.copyAppLink('inApp')).resolves.toBe(false);
    expect(tracked.events).toEqual([{ name: 'link_copiado', props: { case: 'inApp' } }]);
    tracked.stop();
  });
});
