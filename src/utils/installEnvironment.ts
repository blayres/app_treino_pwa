/**
 * Where the app is running, to show the right "add to home screen" guide
 * (InstallGuide). Pure: everything comes in as arguments, so it is testable;
 * services/installPrompt reads the real browser values.
 *
 * What can't be known for sure from the user agent:
 * - WhatsApp (and Telegram, Gmail…) on iPhone open links in an in-app Safari
 *   view (SFSafariViewController) with Safari's exact user agent: it is seen as
 *   'iosSafari'. The guide says what to do if the option is missing there.
 * - WhatsApp on Android opens links in Chrome Custom Tabs (Chrome's user agent,
 *   seen as Android Chrome) or in a WebView (caught by the generic "; wv)" rule).
 * - Brave on iPhone uses Safari's user agent.
 */

export type InstallCase =
  | 'installed' // standalone: never show anything
  | 'inApp' // Instagram, Facebook, TikTok… internal browser: can't install there
  | 'iosSafari'
  | 'iosOther' // Chrome, Firefox, Edge… on iPhone/iPad
  | 'androidPrompt' // beforeinstallprompt available: our "Install FIT" button
  | 'androidManual' // no prompt (Firefox, prompt not fired yet…): menu ⋮
  | 'desktop';

export type InstallPlatform = 'ios' | 'android' | 'desktop';

export type InstallEnvironment = {
  case: InstallCase;
  platform: InstallPlatform;
  /** iPad (shown without the "bar below" arrow: Safari's bar is at the top there). */
  tablet: boolean;
  /** In-app browser's app name when recognised ("Instagram"), null otherwise. */
  inAppName: string | null;
  /** The in-app browser has a ⋯ menu with "Open in browser". */
  inAppHasOpenInBrowser: boolean;
  /** Browser name for iOS non-Safari browsers ("Chrome"), null otherwise. */
  browserName: string | null;
};

export type InstallEnvironmentInput = {
  userAgent: string;
  /** navigator.maxTouchPoints (iPadOS reports itself as a Mac). */
  maxTouchPoints: number;
  /** display-mode: standalone, or navigator.standalone on iOS. */
  standalone: boolean;
  /** A beforeinstallprompt event was captured and not used yet. */
  promptAvailable: boolean;
};

/** Apps whose internal browser is recognisable; `menu` = offers "Open in browser" in ⋯. */
const IN_APP_BROWSERS: { pattern: RegExp; name: string; menu: boolean }[] = [
  { pattern: /Instagram/i, name: 'Instagram', menu: true },
  { pattern: /MessengerForiOS|FBAN\/Messenger|Orca-Android/i, name: 'Messenger', menu: true },
  { pattern: /FBAN|FBAV|FB_IAB|FBIOS|FB4A/, name: 'Facebook', menu: true },
  { pattern: /musical_ly|Bytedance|TikTok/i, name: 'TikTok', menu: true },
  { pattern: /LinkedInApp/i, name: 'LinkedIn', menu: true },
  { pattern: /WhatsApp/i, name: 'WhatsApp', menu: false },
  { pattern: /Snapchat/i, name: 'Snapchat', menu: true },
  { pattern: /Pinterest/i, name: 'Pinterest', menu: true },
  { pattern: /Twitter/i, name: 'X', menu: true },
  { pattern: /\bLine\//, name: 'LINE', menu: true },
  { pattern: /MicroMessenger/i, name: 'WeChat', menu: true },
];

const IOS_BROWSERS: { pattern: RegExp; name: string }[] = [
  { pattern: /CriOS/, name: 'Chrome' },
  { pattern: /FxiOS/, name: 'Firefox' },
  { pattern: /EdgiOS/, name: 'Edge' },
  { pattern: /OPiOS|OPT\//, name: 'Opera' },
  { pattern: /DuckDuckGo|Ddg\//, name: 'DuckDuckGo' },
  { pattern: /YaBrowser/, name: 'Yandex' },
  { pattern: /GSA\//, name: 'Google' },
];

export function isIOS(userAgent: string, maxTouchPoints: number): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true;
  // iPadOS 13+ asks for the desktop site: "Macintosh", but Macs have no touch screen.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1;
}

function isTablet(userAgent: string, maxTouchPoints: number): boolean {
  return /iPad/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function detectInstallEnvironment(input: InstallEnvironmentInput): InstallEnvironment {
  const ua = input.userAgent || '';
  const ios = isIOS(ua, input.maxTouchPoints);
  const android = !ios && /Android/i.test(ua);
  const platform: InstallPlatform = ios ? 'ios' : android ? 'android' : 'desktop';
  const base = {
    platform,
    tablet: ios && isTablet(ua, input.maxTouchPoints),
    inAppName: null,
    inAppHasOpenInBrowser: false,
    browserName: null,
  };

  if (input.standalone) return { ...base, case: 'installed' };

  if (ios || android) {
    const known = IN_APP_BROWSERS.find((app) => app.pattern.test(ua));
    if (known) return { ...base, case: 'inApp', inAppName: known.name, inAppHasOpenInBrowser: known.menu };
    // Unknown app's WebView: Android marks it "; wv)"; on iOS a WKWebView has
    // no "Safari/" token (Safari and the other browsers all have it).
    const genericWebView = android ? /;\s*wv\)/.test(ua) : !/Safari\//.test(ua);
    if (genericWebView) return { ...base, case: 'inApp' };
  }

  if (ios) {
    const other = IOS_BROWSERS.find((browser) => browser.pattern.test(ua));
    return other ? { ...base, case: 'iosOther', browserName: other.name } : { ...base, case: 'iosSafari' };
  }

  if (android) return { ...base, case: input.promptAvailable ? 'androidPrompt' : 'androidManual' };

  return { ...base, case: 'desktop' };
}

/** "Agora não" waits this long before the guide shows by itself again. */
export const INSTALL_SNOOZE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export type InstallPrefs = {
  /** When "Agora não" was chosen (ms), null if never. */
  snoozedAt: number | null;
  /** "Não mostrar mais". */
  never: boolean;
};

/**
 * Whether the guide may open by itself (after a finished workout). Never when
 * installed or on a computer; the Settings item opens it at any time anyway.
 */
export function shouldAutoShowInstallGuide(installCase: InstallCase, prefs: InstallPrefs, now: number): boolean {
  if (installCase === 'installed' || installCase === 'desktop') return false;
  if (prefs.never) return false;
  return prefs.snoozedAt == null || now - prefs.snoozedAt >= INSTALL_SNOOZE_DAYS * DAY_MS;
}
