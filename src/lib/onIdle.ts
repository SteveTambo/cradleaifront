// Runs work once the browser has nothing better to do, and hands back a
// cancel function for React effect cleanup.
//
// Used for the two things this app wants to happen *eventually* but never
// at the cost of first paint: warming the route chunks a visitor is most
// likely to need next (App.jsx) and loading the error-reporting SDK
// (monitoring.js).
export function onIdle(work, { timeout = 4000 } = {}) {
  // requestIdleCallback is unsupported in older Safari; a timeout is a fine
  // stand-in, it just can't tell how busy the main thread is.
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(work, { timeout });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(work, Math.min(timeout, 2500));
  return () => clearTimeout(id);
}
