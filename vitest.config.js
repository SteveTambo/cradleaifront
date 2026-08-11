import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Separate from vite.config.js (build config) rather than merging into it,
// so `vite build`/`vite dev` never pick up test-only settings (setupFiles,
// jsdom, etc.) by accident. Mirrors the app config (react plugin, the same
// `global -> globalThis` define the app relies on for Solana/Buffer code)
// so component behavior under test matches the real build.
export default defineConfig({
  plugins: [react()],
  define: {
    global: "globalThis",
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setupTests.js"],
    css: false,
    globals: false,
  },
});
