import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Explicit since this project doesn't run with vitest's `globals: true`
// (see vitest.config.js) -- @testing-library/react's auto-cleanup only
// registers itself against a global `afterEach`, so without this, DOM from
// one test's render() would still be mounted when the next test runs.
afterEach(() => {
  cleanup();
});

// jsdom doesn't implement matchMedia, but several components (usePlatform,
// used by Navbar and others) call it during their initial render to detect
// PWA/standalone mode. Stub it so those components can mount under jsdom at
// all -- without this every test that renders them fails before it even
// gets to the behavior being tested.
if (!window.matchMedia) {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  });
}

