// Flat-config replacement for the old .eslintrc.cjs, required by ESLint 9+
// (eslint-plugin-react-refresh 0.5+ dropped legacy config support).
// Kept equivalent to the previous config: same plugins, same rule
// overrides, same ignore patterns -- just in flat-config shape.
//
// eslint-plugin-react-hooks is pinned to ^5.2.0 in package.json rather
// than v7 — v7's `configs.flat.recommended` pulls in the newer "React
// Compiler" rule set (set-state-in-effect, immutability, etc.), which
// this codebase was never written against and which flagged ~988
// findings on adoption. v5's shape is also different: no nested `.flat`
// property. `configs.recommended` is the old eslintrc-array shape
// (plugins as a string array) despite the name — `recommended-latest` is
// the actual flat-config-shaped one; both resolve to the same two rules
// (rules-of-hooks, exhaustive-deps).
import js from "@eslint/js";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";

export default [
  {
    // "android" is gitignored (native Capacitor project, plus its Gradle
    // build output and synced web-asset copies) so this rarely bites in
    // CI, but locally — after running any Capacitor/Gradle build — ESLint
    // would otherwise walk into it and lint minified bundles/build
    // artifacts as if they were source, producing hundreds of nonsense
    // findings (empty blocks, self-assignments, undefined Sentry globals,
    // etc. from a minified file).
    // ".wrangler" is wrangler's local dev state (also gitignored) -- its
    // generated worker bundles aren't source either.
    ignores: ["dist", "android", "node_modules", ".wrangler"],
  },
  js.configs.recommended,
  react.configs.flat.recommended,
  reactHooks.configs["recommended-latest"],
  {
    plugins: {
      "react-refresh": reactRefresh,
    },
    languageOptions: {
      ...react.configs.flat.recommended.languageOptions,
      ecmaVersion: "latest",
      sourceType: "module",
      globals: {
        ...globals.browser,
        ...globals.es2021,
        ...globals.node,
      },
    },
    settings: {
      react: { version: "detect" },
    },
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
  },
];
