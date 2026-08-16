// Flat-config replacement for the old .eslintrc.cjs, required by ESLint 9+
// (eslint-plugin-react-refresh 0.5+ dropped legacy config support).
// Kept equivalent to the previous config: same plugins, same rule
// overrides, same ignore patterns -- just in flat-config shape.
import js from "@eslint/js";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import globals from "globals";

export default [
  {
    ignores: ["dist", "node_modules", "app", "capacitor-cordova-android-plugins"],
  },
  js.configs.recommended,
  react.configs.flat.recommended,
  reactHooks.configs.flat.recommended,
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
