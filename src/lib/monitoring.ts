import { onIdle } from "./onIdle";

// Error monitoring, wired up once here and reported from both
// ErrorBoundary (top-level crashes) and RouteError (router/loader
// crashes) — previously both only reached console.error, so a crash for
// a real user left zero trace anywhere we'd ever see it.
//
// Configure via .env:
//   VITE_SENTRY_DSN   the project DSN from Sentry (Settings > Client Keys)
// Left unset, init() is a no-op and captureError() falls back to
// console.error — local dev and any environment without a DSN configured
// behave exactly as before, nothing here can break a build or a
// deploy that hasn't set it up yet.
const dsn = import.meta.env.VITE_SENTRY_DSN;

// The SDK is ~90kB of the bundle and nothing here touches it until
// something has already gone wrong, so it's fetched on demand rather than
// shipped in the chunk every visitor downloads before first paint. A build
// with no DSN configured never loads it at all.
let sentryPromise = null;
function loadSentry() {
  if (!sentryPromise) sentryPromise = import("@sentry/react");
  return sentryPromise;
}

export function init() {
  if (!dsn) return;

  // Deferred to idle so the SDK never competes with first paint for
  // bandwidth. Nothing is lost by waiting: a crash before this runs still
  // reaches captureError below, which loads the SDK itself on demand. The
  // only gap is Sentry's own global handlers, which aren't installed until
  // this resolves — ErrorBoundary and RouteError cover that window.
  onIdle(() =>
    loadSentry().then((Sentry) =>
      Sentry.init({
        dsn,
        // import.meta.env.MODE is Vite's built-in
        // ("development"/"production"), distinct from the VITE_-prefixed
        // app env vars above.
        environment: import.meta.env.MODE,
        // Release tagging is optional and set at build time (e.g. in CI)
        // via this env var; left blank, Sentry just omits the release
        // field rather than erroring.
        release: import.meta.env.VITE_APP_VERSION || undefined,
        // Conservative default: trace/session-replay sampling costs Sentry
        // quota and isn't part of "know when something crashes" — start
        // with plain error capture and turn these on later if useful.
        tracesSampleRate: 0,
        replaysSessionSampleRate: 0,
        replaysOnErrorSampleRate: 0,
      }),
    // A monitoring SDK that failed to download must not become an
    // unhandled rejection of its own.
    ).catch(() => {}),
  );
}

// Call from a catch block or a React error boundary. Always logs to the
// console too (matching prior behavior) so local dev without a DSN set
// still sees errors in the usual place.
export function captureError(error, context) {
  console.error(error, context);
  if (!dsn) return;
  // Reporting is a promise now that the SDK loads on demand. Nothing waits
  // on it -- the console line above has already happened, and a failed
  // report must never become a second error on top of the first.
  loadSentry()
    .then((Sentry) =>
      Sentry.captureException(error, context ? { extra: context } : undefined),
    )
    .catch(() => {});
}

// Attaches the logged-in user's id/email to future events, so a crash
// report can be traced to who hit it. Call once auth state resolves;
// call with no args (or null) on logout to stop attributing new events
// to that person.
export function setUser(user) {
  if (!dsn) return;
  loadSentry()
    .then((Sentry) =>
      Sentry.setUser(user ? { id: user.id, email: user.email } : null),
    )
    .catch(() => {});
}
