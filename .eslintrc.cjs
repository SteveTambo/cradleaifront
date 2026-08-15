// Minimal config so `npm run lint` / CI's `npx eslint .` actually run --
// the lint script and CI step already existed, but no config file did, so
// ESLint had nothing to load and errored out immediately. Kept intentionally
// light (recommended rule sets only) rather than opinionated, since the
// existing codebase hasn't been linted before and a stricter config would
// surface a large one-time backlog of warnings unrelated to this fix.
module.exports = {
  root: true,
  env: {
    browser: true,
    es2021: true,
    node: true,
  },
  extends: [
    "eslint:recommended",
    "plugin:react/recommended",
    "plugin:react-hooks/recommended",
  ],
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
    ecmaFeatures: { jsx: true },
  },
  settings: {
    react: { version: "detect" },
  },
  plugins: ["react-refresh"],
  ignorePatterns: [
    "dist",
    "node_modules",
    "app",
    "capacitor-cordova-android-plugins",
  ],
  rules: {
    // React 17+ JSX runtime doesn't require React in scope; the project's
    // own vite config confirms this (@vitejs/plugin-react, automatic runtime).
    "react/react-in-jsx-scope": "off",
    "react/prop-types": "off",
    // Raw apostrophes/quotes in JSX text (e.g. "user's", "don't") trigger
    // this by default. Turned off as a deliberate style choice for this
    // codebase rather than escaping every one as &apos;/&quot; -- purely
    // cosmetic, not a correctness issue.
    "react/no-unescaped-entities": "off",
    "react-refresh/only-export-components": [
      "warn",
      { allowConstantExport: true },
    ],
    // vitest's `globals: false` (see vitest.config.js) means test files
    // import describe/test/expect/vi explicitly rather than relying on
    // ESLint-only globals, so no separate vitest/jest env is needed here.
    "no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
  },
};
