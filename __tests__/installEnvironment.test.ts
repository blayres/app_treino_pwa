import { describe, expect, it } from '@jest/globals';
import {
  detectInstallEnvironment,
  INSTALL_SNOOZE_DAYS,
  shouldAutoShowInstallGuide,
  type InstallEnvironmentInput,
} from '../src/utils/installEnvironment';

// Real user agents (2024–2025 versions).
const UA = {
  iphoneSafari:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  iphoneChrome:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  iphoneFirefox:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/132.0 Mobile/15E148 Safari/605.1.15',
  iphoneEdge:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 EdgiOS/131.0.2903.68 Mobile/15E148 Safari/604.1',
  ipadDesktopMode:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  instagramIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 356.0.0.24.71 (iPhone15,3; iOS 18_1; pt_BR; pt; scale=3.00; 1290x2796; 654585219)',
  instagramAndroid:
    'Mozilla/5.0 (Linux; Android 14; SM-S918B Build/UP1A.231005.007; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36 Instagram 356.0.0.41.101 Android (34/14; 480dpi; 1080x2340; samsung; SM-S918B; dm3q; qcom; pt_BR; 654585219)',
  facebookIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/490.0.0.48.106;FBBV/663234524;FBDV/iPhone15,3;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBID/phone;FBLC/pt_BR;FBOP/5;FBRV/0]',
  messengerIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/MessengerForiOS;FBAV/490.0.0.31.107;FBBV/662000000;FBDV/iPhone15,3;FBMD/iPhone;FBSN/iOS;FBSV/18.1;FBSS/3;FBCR/;FBID/phone;FBLC/pt_BR;FBOP/0]',
  tiktokAndroid:
    'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/AP2A.240805.005; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36 trill_370102 BytedanceWebview/d8a21c6',
  tiktokIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 musical_ly_37.0.0 JsSdk/2.0 NetType/WIFI Channel/App Store ByteLocale/pt Region/BR',
  linkedinIos:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]/9.30.1234',
  iosWebView:
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
  androidWebView:
    'Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A.230901.001; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.6778.81 Mobile Safari/537.36',
  androidChrome:
    'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  androidSamsung:
    'Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  androidFirefox: 'Mozilla/5.0 (Android 14; Mobile; rv:133.0) Gecko/133.0 Firefox/133.0',
  macChrome:
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  windowsEdge:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
};

const env = (userAgent: string, extra: Partial<InstallEnvironmentInput> = {}) =>
  detectInstallEnvironment({ userAgent, maxTouchPoints: 5, standalone: false, promptAvailable: false, ...extra });

describe('detectInstallEnvironment', () => {
  it('already installed (standalone): installed, whatever the browser', () => {
    expect(env(UA.iphoneSafari, { standalone: true }).case).toBe('installed');
    expect(env(UA.androidChrome, { standalone: true, promptAvailable: true }).case).toBe('installed');
    expect(env(UA.instagramIos, { standalone: true }).case).toBe('installed');
  });

  it('iPhone Safari', () => {
    expect(env(UA.iphoneSafari)).toMatchObject({ case: 'iosSafari', platform: 'ios', tablet: false });
  });

  it('other browsers on iPhone, with their name', () => {
    expect(env(UA.iphoneChrome)).toMatchObject({ case: 'iosOther', browserName: 'Chrome' });
    expect(env(UA.iphoneFirefox)).toMatchObject({ case: 'iosOther', browserName: 'Firefox' });
    expect(env(UA.iphoneEdge)).toMatchObject({ case: 'iosOther', browserName: 'Edge' });
  });

  it('iPadOS says "Macintosh": iOS when it has a touch screen, computer otherwise', () => {
    expect(env(UA.ipadDesktopMode, { maxTouchPoints: 5 })).toMatchObject({ case: 'iosSafari', tablet: true });
    expect(env(UA.ipadDesktopMode, { maxTouchPoints: 0 }).case).toBe('desktop');
  });

  it('in-app browsers, with the app name and whether ⋯ offers "Open in browser"', () => {
    expect(env(UA.instagramIos)).toMatchObject({ case: 'inApp', platform: 'ios', inAppName: 'Instagram', inAppHasOpenInBrowser: true });
    expect(env(UA.instagramAndroid)).toMatchObject({ case: 'inApp', platform: 'android', inAppName: 'Instagram' });
    expect(env(UA.facebookIos)).toMatchObject({ case: 'inApp', inAppName: 'Facebook' });
    expect(env(UA.messengerIos)).toMatchObject({ case: 'inApp', inAppName: 'Messenger' });
    expect(env(UA.tiktokAndroid)).toMatchObject({ case: 'inApp', inAppName: 'TikTok' });
    expect(env(UA.tiktokIos)).toMatchObject({ case: 'inApp', inAppName: 'TikTok' });
    expect(env(UA.linkedinIos)).toMatchObject({ case: 'inApp', inAppName: 'LinkedIn' });
  });

  it('unknown apps\' WebViews are in-app too (no name, no menu promise)', () => {
    expect(env(UA.iosWebView)).toMatchObject({ case: 'inApp', inAppName: null, inAppHasOpenInBrowser: false });
    expect(env(UA.androidWebView)).toMatchObject({ case: 'inApp', inAppName: null, inAppHasOpenInBrowser: false });
  });

  it('in-app wins over a captured prompt (Android WebViews never install)', () => {
    expect(env(UA.instagramAndroid, { promptAvailable: true }).case).toBe('inApp');
  });

  it('Android: our button when the prompt was captured, menu ⋮ otherwise', () => {
    expect(env(UA.androidChrome, { promptAvailable: true }).case).toBe('androidPrompt');
    expect(env(UA.androidSamsung, { promptAvailable: true }).case).toBe('androidPrompt');
    expect(env(UA.androidChrome).case).toBe('androidManual');
    expect(env(UA.androidFirefox).case).toBe('androidManual');
  });

  it('computers', () => {
    expect(env(UA.macChrome, { maxTouchPoints: 0 })).toMatchObject({ case: 'desktop', platform: 'desktop' });
    expect(env(UA.windowsEdge, { maxTouchPoints: 0, promptAvailable: true }).case).toBe('desktop');
    expect(env('', { maxTouchPoints: 0 }).case).toBe('desktop');
  });
});

describe('shouldAutoShowInstallGuide', () => {
  const day = 24 * 60 * 60 * 1000;
  const now = Date.UTC(2026, 11, 14);
  const fresh = { snoozedAt: null, never: false };

  it('shows for every installable case the first time', () => {
    for (const c of ['inApp', 'iosSafari', 'iosOther', 'androidPrompt', 'androidManual'] as const) {
      expect(shouldAutoShowInstallGuide(c, fresh, now)).toBe(true);
    }
  });

  it('never when installed or on a computer', () => {
    expect(shouldAutoShowInstallGuide('installed', fresh, now)).toBe(false);
    expect(shouldAutoShowInstallGuide('desktop', fresh, now)).toBe(false);
  });

  it('"Agora não" waits 7 days', () => {
    expect(INSTALL_SNOOZE_DAYS).toBe(7);
    expect(shouldAutoShowInstallGuide('iosSafari', { snoozedAt: now - 6 * day, never: false }, now)).toBe(false);
    expect(shouldAutoShowInstallGuide('iosSafari', { snoozedAt: now - 7 * day, never: false }, now)).toBe(true);
  });

  it('"Não mostrar mais" is for good', () => {
    expect(shouldAutoShowInstallGuide('iosSafari', { snoozedAt: null, never: true }, now + 400 * day)).toBe(false);
  });
});
