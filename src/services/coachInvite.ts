/**
 * Invite links: /convite/ABC234. The code is kept until the user is signed in
 * (they may need to log in or create an account first), then
 * PendingInviteHost offers to join that coach.
 */
const STORAGE_KEY = 'pendingCoachInvite';
const INVITE_PATH = /^\/convite\/([A-Za-z0-9]{4,12})\/?$/;
/** Also kept for this visit, when storage is blocked (some in-app browsers). */
let memoryInvite: string | null = null;

/** Code from an invite path, uppercased; null for any other path. */
export function inviteCodeFromPath(pathname: string): string | null {
  const match = INVITE_PATH.exec(pathname);
  return match ? match[1].toUpperCase() : null;
}

function storage(): Storage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Call once at boot, before navigation reads the URL: remembers an invite
 * link's code. Returns it (null when this visit is not an invite link).
 */
export function captureInviteFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const code = inviteCodeFromPath(window.location?.pathname ?? '');
  if (!code) return null;
  try {
    const store = storage();
    if (store) store.setItem(STORAGE_KEY, code);
    else memoryInvite = code;
  } catch {
    memoryInvite = code;
    // Private mode: the invite can still be entered by hand in Settings.
  }
  // /convite/... is not a screen: continue at the app root (login or home).
  window.history?.replaceState?.(null, '', '/');
  return code;
}

export function peekPendingInvite(): string | null {
  try {
    return storage()?.getItem(STORAGE_KEY) ?? memoryInvite;
  } catch {
    return memoryInvite;
  }
}

export function clearPendingInvite(): void {
  memoryInvite = null;
  try {
    storage()?.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
