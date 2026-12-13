// @talentgro/data-grid lint config: the same plugins and rules as the form
// kit (repo root eslint.config.mjs), read with the TypeScript parser. The grid
// is its own design system (tokens in src/data-grid.css), so its raw <table>,
// <input> and <button> ARE the grid. `pnpm build` also refuses imports from
// any one app (scripts/check-imports.mjs).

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
      'jsx-a11y/alt-text': ['warn', { elements: ['img'] }],
      'jsx-a11y/aria-props': 'warn',
      'jsx-a11y/aria-proptypes': 'warn',
      'jsx-a11y/aria-unsupported-elements': 'warn',
      'jsx-a11y/role-has-required-aria-props': 'warn',
      'jsx-a11y/role-supports-aria-props': 'warn',
    },
  },
  {
    // Two React Compiler rules, off on purpose, as in the form kit: the grid
    // keeps the latest props in refs (so a debounced search or a TanStack
    // callback never reads stale state) and resets the filter sheet's draft
    // when it opens. Every other react-hooks rule runs.
    files: ['src/**/*.ts', 'src/**/*.tsx', 'demo/**/*.tsx'],
    rules: {
      'react-hooks/set-state-in-effect': 'off',
      'react-hooks/refs': 'off',
    },
  },
  globalIgnores(['node_modules/**', 'dist/**', 'demo/dist/**', 'shots/**', '*.tgz']),
]);
