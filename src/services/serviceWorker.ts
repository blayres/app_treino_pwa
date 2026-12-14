/**
 * Registers public/sw.js (production web build only). It is required for
 * Android's install prompt (beforeinstallprompt) and keeps navigations
 * network-first, so it never serves an old version of the app online.
 * Registered after the page's load event: it doesn't compete with startup.
 */
export function registerServiceWorker(): void {
  if (process.env.NODE_ENV !== 'production') return;
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  const register = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // Not supported here (e.g. some in-app browsers): the app works the same.
    });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
