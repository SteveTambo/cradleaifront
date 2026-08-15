import * as Sentry from "@sentry/react";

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

export function init() {
  if (!dsn) return;

  Sentry.init({
    dsn,
    // import.meta.env.MODE is Vite's built-in ("development"/"production"),
    // distinct from the VITE_-prefixed app env vars above.
    environment: import.meta.env.MODE,
    // Release tagging is optional and set at build time (e.g. in CI) via
    // this env var; left blank, Sentry just omits the release field
    // rather than erroring.
    release: import.meta.env.VITE_APP_VERSION || undefined,
    // Conservative default: trace/session-replay sampling costs Sentry
    // quota and isn't part of "know when something crashes" — start with
    // plain error capture and turn these on later if useful.
    tracesSampleRate: 0,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 0,
  });
}

// Call from a catch block or a React error boundary. Always logs to the
// console too (matching prior behavior) so local dev without a DSN set
// still sees errors in the usual place.
export function captureError(error, context) {
  console.error(error, context);
  if (!dsn) return;
  Sentry.captureException(error, context ? { extra: context } : undefined);
}

// Attaches the logged-in user's id/email to future events, so a crash
// report can be traced to who hit it. Call once auth state resolves;
// call with no args (or null) on logout to stop attributing new events
// to that person.
export function setUser(user) {
  if (!dsn) return;
  Sentry.setUser(user ? { id: user.id, email: user.email } : null);
}
