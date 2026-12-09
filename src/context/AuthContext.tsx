import { createContext, useCallback, useEffect, useState } from "react";
import apiRequest from "../lib/apiRequest";
import { useToastStore } from "../lib/toastStore";
import {
  ACTIVITY_EVENTS,
  ACTIVITY_WRITE_INTERVAL_MS,
  IDLE_CHECK_INTERVAL_MS,
  SESSION_PING_INTERVAL_MS,
  clearLastActivity,
  isIdleExpired,
  readLastActivity,
  writeLastActivity,
} from "../lib/sessionTimeout";

// This context object is imported directly in 15+ files across the app
// (auth state, chat, payments-adjacent flows). Splitting it into its own
// file purely to satisfy Fast Refresh (a dev-only HMR nicety, no
// production effect) isn't worth touching every one of those import
// sites for.
// eslint-disable-next-line react-refresh/only-export-components
export const AuthContext = createContext();

const IDLE_MESSAGE = "You were signed out after 30 minutes of inactivity.";

// Reads the persisted session, applying the idle cutoff before it ever
// reaches React state -- otherwise reopening the app after a long gap would
// paint the signed-in UI for a frame before the timer got around to
// expiring it. `expired` is reported back so the provider can drop the
// server-side cookie too.
function readStoredSession() {
  let user = null;
  try {
    user = JSON.parse(localStorage.getItem("user"));
  } catch {
    user = null;
  }

  if (!user) return { user: null, expired: false };
  if (isIdleExpired(readLastActivity())) return { user: null, expired: true };
  return { user, expired: false };
}

export const AuthContextProvider = ({ children }) => {
  const [boot] = useState(readStoredSession);
  const [currentUser, setCurrentUser] = useState(boot.user);

  const updateUser = useCallback((data) => {
    // Signing in (or switching user) starts the idle clock; signing out
    // clears it so the next session starts from a clean slate.
    if (data) writeLastActivity();
    else clearLastActivity();
    setCurrentUser(data);
  }, []);

  useEffect(() => {
    localStorage.setItem("user", JSON.stringify(currentUser));
  }, [currentUser]);

  useEffect(() => {
    if (!boot.expired) return;
    // The stored session was already past the cutoff when the app opened.
    // readStoredSession() has dropped it locally; make sure the httpOnly
    // auth cookie goes with it so the session is genuinely over.
    apiRequest.post("/auth/logout").catch(() => {});
    clearLastActivity();
    useToastStore.getState().showToast(IDLE_MESSAGE, "info");
  }, [boot.expired]);

  // Idle timeout. Only runs while someone is signed in, and reads the
  // deadline from localStorage rather than a local variable so that
  // activity in one tab keeps the others alive too.
  useEffect(() => {
    if (!currentUser) return;

    let expired = false;
    let lastWriteAt = 0;
    let lastPingAt = Date.now();

    const expire = () => {
      if (expired) return;
      expired = true;
      // Best effort: a failed logout call shouldn't leave the user sitting
      // in a UI that still thinks they're signed in.
      apiRequest.post("/auth/logout").catch(() => {});
      clearLastActivity();
      setCurrentUser(null);
      useToastStore.getState().showToast(IDLE_MESSAGE, "info");
      // RequireAuth (see layout.jsx) bounces to /login on its own once
      // currentUser is null, so there's no navigation to do here -- and
      // this provider sits outside the router anyway.
    };

    // A first timestamp for sessions that predate this feature, or whose
    // storage was cleared while the tab stayed open.
    if (readLastActivity() === null) writeLastActivity();

    const checkDeadline = () => {
      if (isIdleExpired(readLastActivity())) expire();
    };

    const onActivity = () => {
      const now = Date.now();
      // Cheap early-out first: this runs on every mousemove.
      if (now - lastWriteAt < ACTIVITY_WRITE_INTERVAL_MS) return;
      lastWriteAt = now;
      // Check before recording, or the first interaction after a long idle
      // would refresh the deadline it was supposed to have blown past.
      if (isIdleExpired(readLastActivity(), now)) {
        expire();
        return;
      }
      writeLastActivity(now);

      // Activity the server can't see (reading, scrolling, typing into a
      // form) still has to slide its copy of the window, or the cookie
      // could expire under a user this tab considers perfectly active.
      if (now - lastPingAt >= SESSION_PING_INTERVAL_MS) {
        lastPingAt = now;
        apiRequest.post("/auth/refresh").catch((err) => {
          // The session is already gone server-side -- match it here
          // rather than leaving the UI signed in against a dead cookie.
          const status = err.response?.status;
          if (status === 401 || status === 403) expire();
        });
      }
    };

    // Backgrounded tabs get their timers throttled hard (and mobile
    // WebViews may freeze them entirely), so re-check the moment the app
    // becomes visible again instead of trusting the interval alone.
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") checkDeadline();
    };

    // Another tab signing out (on its own idle timeout, or via the profile
    // page's logout button) writes `null` here; follow it rather than
    // staying signed in on a session that's already gone server-side.
    const onStorage = (event) => {
      if (event.key !== "user") return;
      if (event.newValue && event.newValue !== "null") return;
      expired = true;
      setCurrentUser(null);
    };

    const intervalId = setInterval(checkDeadline, IDLE_CHECK_INTERVAL_MS);
    const listenerOptions = { passive: true, capture: true };
    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, onActivity, listenerOptions),
    );
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", checkDeadline);
    window.addEventListener("storage", onStorage);

    return () => {
      clearInterval(intervalId);
      ACTIVITY_EVENTS.forEach((event) =>
        window.removeEventListener(event, onActivity, listenerOptions),
      );
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", checkDeadline);
      window.removeEventListener("storage", onStorage);
    };
  }, [currentUser]);

  return (
    <AuthContext.Provider value={{ currentUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};
