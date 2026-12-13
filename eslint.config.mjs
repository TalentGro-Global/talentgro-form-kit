// @talentgro/form-kit lint config. The same plugins and rules as Next.js's
// core-web-vitals preset (React, hooks, the accessibility subset), without
// Next.js itself: the kit is plain React. Read with the TypeScript parser.
// The kit is its own design system (the approved form look of 11 Dec 2026,
// tokens in src/form-kit.css), so its raw <input> and <button> ARE the kit.
// `pnpm build` also refuses imports from any one app (scripts/check-imports.mjs).

import { defineConfig, globalIgnores } from 'eslint/config';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    plugins: { react, 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: { sourceType: 'module', ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node },
    },
    settings: { react: { version: 'detect' } },
    rules: {
      ...react.configs.recommended.rules,
      ...reactHooks.configs.recommended.rules,
      'react/no-unknown-property': 'off',
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      'react/jsx-no-target-blank': 'off',
      'jsx-a11y/alt-text': ['warn', { elements: ['img'] }],
      'jsx-a11y/aria-props': 'warn',
      'jsx-a11y/aria-proptypes': 'warn',
      'jsx-a11y/aria-unsupported-elements': 'warn',
      'jsx-a11y/role-has-required-aria-props': 'warn',
      'jsx-a11y/role-supports-aria-props': 'warn',
    },
  },
  {
    // Two React Compiler rules from eslint-plugin-react-hooks 7, off on
    // purpose. They flag 6 deliberate patterns: resetting a picker's state
    // when it opens (kit-date x2, kit-select x2, kit-send's draft check) and
    // the send guard made once from a ref (kit-send). Rewriting them would
    // change approved behaviour, so they stay off until a reviewed React
    // Compiler pass in its own PR. Every other react-hooks rule runs.
    files: ['src/**/*.ts', 'src/**/*.tsx'],
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
    },
  },
  // packages/* lint themselves (each has its own config and `lint` script).
  globalIgnores(['node_modules/**', 'dist/**', '*.tgz', 'packages/**']),
]);
