import { create } from "zustand";

// Bumping this prefix invalidates everyone's "already seen it" flag next
// time the tour content changes meaningfully (new step added, flow
// restructured).
const STORAGE_PREFIX = "cradle_walkthrough_completed_v1";

// Guests (logged out) and each individual account get their own completion
// flag. This matters on a shared/public device: without a per-user key,
// one person dismissing the tour would silently hide it from the next
// person who signs in on the same browser, even though they're a brand
// new user who'd benefit from it.
const storageKeyFor = (userId) =>
  userId ? `${STORAGE_PREFIX}_user_${userId}` : `${STORAGE_PREFIX}_guest`;

const readCompleted = (userId) => {
  try {
    return localStorage.getItem(storageKeyFor(userId)) === "true";
  } catch {
    // Storage can throw in private-browsing/locked-down contexts — treat
    // that as "never seen it" rather than crashing the app on load.
    return false;
  }
};

const writeCompleted = (userId) => {
  try {
    localStorage.setItem(storageKeyFor(userId), "true");
  } catch {
    // Ignore — worst case the tour reappears next visit.
  }
};

export const useWalkthroughStore = create((set, get) => ({
  isOpen: false,
  step: 0,

  // Opens the tour. Pass a step index to jump straight to a specific card
  // (used by the "How Cradle Works" menu entry to reopen from the start).
  open: (fromStep = 0) => set({ isOpen: true, step: fromStep }),

  close: () => set({ isOpen: false }),

  next: () =>
    set((state) => ({
      step: state.step + 1,
    })),

  back: () => set((state) => ({ step: Math.max(0, state.step - 1) })),

  goTo: (index) => set({ step: index }),

  // Reaching the last card or hitting Skip both count as "seen" — either
  // way the person now knows the tour exists and how to reopen it.
  // userId should be the *current* account's id (or undefined for a
  // logged-out guest) so the flag is written against the right person.
  finish: (userId) => {
    writeCompleted(userId);
    set({ isOpen: false, step: 0 });
  },

  // Call with the current account's id (or undefined for a guest). Opens
  // the tour only if that specific user/guest slot hasn't completed it yet.
  maybeAutoOpen: (userId) => {
    if (!get().isOpen && !readCompleted(userId)) {
      set({ isOpen: true, step: 0 });
    }
  },
}));
