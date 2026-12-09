import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { sentryVitePlugin } from '@sentry/vite-plugin'

// Sentry source-map upload is opt-in: only runs when SENTRY_AUTH_TOKEN is
// set (e.g. in your local .env, gitignored — never commit this). Without
// it, this plugin is a no-op and `vite build` behaves exactly as before,
// so this is safe to merge even before you've generated a token.
//
// Required in .env for the upload step to run:
//   SENTRY_AUTH_TOKEN   from sentry.io/settings/<org>/auth-tokens/ (project:releases scope)
//   SENTRY_ORG          your org slug, e.g. from sentry.io/organizations/<org-slug>/
//   SENTRY_PROJECT      your project slug as shown in Sentry
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    // Must load last among plugins that touch the build output, per Sentry's docs.
    sentryAuthToken &&
      sentryVitePlugin({
        authToken: sentryAuthToken,
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        release: {
          name: process.env.VITE_APP_VERSION || undefined,
        },
        // Maps are uploaded to Sentry then stripped from the shipped
        // build output — never publicly served.
        sourcemaps: {
          filesToDeleteAfterUpload: ['./dist/**/*.map'],
        },
      }),
  ].filter(Boolean),
  define: {
    global: "globalThis",
  },
  build: {
    // "hidden" generates .map files for Sentry to consume but omits the
    // `//# sourceMappingURL=` comment, so browsers/devtools of regular
    // users never fetch or expose them — only Sentry (via the upload
    // above) and anyone manually attaching them can read the real source.
    //
    // Conditional on the token, because "hidden" hides the POINTER, not the
    // FILE. The plugin that deletes the maps after upload is itself gated on
    // sentryAuthToken, so a build without the token emitted maps and deleted
    // nothing — and the first Cloudflare deploy duly published 45+ .js.map
    // files, each a complete copy of the original source, readable by anyone
    // who guesses the filename. Tying generation to the same condition as
    // upload-and-delete means the maps only ever exist when something is
    // going to consume and remove them.
    sourcemap: sentryAuthToken ? 'hidden' : false,
    rollupOptions: {
      output: {
        // Routes are already split on demand (see App.jsx); this splits
        // what's left of the entry by how often it changes. React and the
        // Solana SDK move maybe twice a year, app code moves every deploy
        // — bundled together, one typo invalidates ~400kB of unchanged
        // library code in every returning visitor's cache. Apart they
        // keep their hashes, so a redeploy re-downloads only what was
        // actually edited.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          solana: ['@solana/web3.js', '@solana/spl-token'],
        },
      },
    },
  },
})
