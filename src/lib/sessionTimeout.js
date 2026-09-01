// Idle-session policy, kept in one place so AuthContext (which enforces it)
// and the tests around it agree on the numbers.

// How long a signed-in user can go without touching the app before they're
// signed out. Purely a client-side cutoff -- the backend's auth cookie has
// its own, longer lifetime, which is why expiring locally also POSTs
// /auth/logout to drop that cookie rather than just forgetting the user
// object in this tab.
export const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

// The backstop poll. Activity handlers catch the common case (the user comes
// back and clicks something), but a tab left open and untouched fires no
// events at all, so something has to notice the deadline passing on its own.
export const IDLE_CHECK_INTERVAL_MS = 15 * 1000;

// The backend enforces the same 30-minute window on the auth cookie itself
// (cradleaiback: lib/authToken.js), sliding it forward on every
// authenticated request. But it only sees API calls -- someone reading a
// listing or scrolling for half an hour is active to this file and silent to
// the server -- so activity that doesn't otherwise hit the API pings
// /auth/refresh this often to keep the two windows aligned. Matches the
// server's own refresh threshold, below which a ping is a no-op there
// anyway.
export const SESSION_PING_INTERVAL_MS = 5 * 60 * 1000;

// Activity is only written to storage this often. Without a throttle every
// mousemove would be a synchronous localStorage write; the cost is that the
// recorded timestamp can lag real activity by up to this much, so a session
// can expire up to 30s early. Well inside the tolerance for a 30-minute
// cutoff.
export const ACTIVITY_WRITE_INTERVAL_MS = 30 * 1000;

// Captured on the window so they fire regardless of what a component does
// with propagation, and passive since none of them are cancelled here.
export const ACTIVITY_EVENTS = [
  "pointerdown",
  "mousemove",
  "keydown",
  "wheel",
  "scroll",
  "touchstart",
];

const LAST_ACTIVITY_KEY = "lastActivity";

// localStorage access throws outright in some privacy modes (and is stubbed
// out in parts of the Capacitor/WebView matrix), so every touch is guarded --
// a storage failure should degrade to "can't enforce the timeout" rather than
// crash the provider that wraps the whole app.

export function readLastActivity() {
  try {
    const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeLastActivity(timestamp = Date.now()) {
  try {
    localStorage.setItem(LAST_ACTIVITY_KEY, String(timestamp));
  } catch {
    // Ignore
  }
}

export function clearLastActivity() {
  try {
    localStorage.removeItem(LAST_ACTIVITY_KEY);
  } catch {
    // Ignore
  }
}

// A missing timestamp is deliberately *not* expired: sessions that predate
// this feature (and any session whose storage got cleared underneath it)
// start their clock now instead of being logged out on sight.
export function isIdleExpired(lastActivity, now = Date.now()) {
  if (lastActivity === null || lastActivity === undefined) return false;
  return now - lastActivity >= IDLE_TIMEOUT_MS;
}
