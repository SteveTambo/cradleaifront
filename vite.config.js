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
    sourcemap: 'hidden',
  },
})
