import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

/*
 * Phase A – Safety Net  |  ESLint configuration
 * ─────────────────────────────────────────────────────────────────────────────
 *
 * STATUS
 * ──────
 * TypeScript 7.0 (the version this project uses) is not yet supported by
 * @typescript-eslint/parser.  The TS7 incompatibility is tracked upstream at:
 *   https://github.com/typescript-eslint/typescript-eslint/issues/10940
 *
 * Until that lands, ESLint cannot parse *.ts / *.tsx files and the React-hooks
 * rules below are "ready but dormant".  When @typescript-eslint ships TS7
 * support, run:
 *
 *   npm install --save-dev @typescript-eslint/eslint-plugin@latest
 *
 * …and uncomment the two blocks marked with [ACTIVATE AFTER TS7 SUPPORT].
 *
 * WORKAROUND until then
 * ─────────────────────
 * Run the hooks rules manually with a custom script:
 *   node scripts/check-hooks-deps.mjs      (see scripts/ — to be added Phase E)
 *
 * Or use the VS Code "ESLint" extension with its own bundled TypeScript parser
 * setting  ( "eslint.useFlatConfig": true ).
 *
 * RULE SET THAT WILL ACTIVATE
 * ────────────────────────────
 *   react-hooks/rules-of-hooks  → ERROR
 *   react-hooks/exhaustive-deps → WARN   (every warning = potential stale-closure)
 *
 * The exhaustive-deps rule would have flagged the C3 bug (handleOrderCompleted
 * capturing stale `products` from the React closure) described in the Phase 1
 * architecture report.
 * ─────────────────────────────────────────────────────────────────────────────
 */

/* ── [ACTIVATE AFTER TS7 SUPPORT] ─ uncomment this block ───────────────── */
// import reactHooksPlugin from 'eslint-plugin-react-hooks';
// import tsParser from '@typescript-eslint/parser';

export default [
  /* ── Ignore list ─────────────────────────────────────────────────────── */
  {
    ignores: [
      'dist/**/*',
      'dist-sectors/**/*',
      'dev-dist/**/*',
      'release/**/*',
      'electron-dist/**/*',
      'android/**/*',
      '.local-tmp/**/*',
      'private-vault/**/*',
      'node_modules/**/*',
      // Emulator bench fixture: deliberately open rules, isolated local emulator only.
      'bench/**/*',
      'public/**/*',
      // Developer tooling – not shipped to end users
      'developer-vault/**/*',
      'scripts/**/*',
    ],
  },

  /* ── [ACTIVATE AFTER TS7 SUPPORT] ─ React Hooks rules ──────────────── */
  //
  // {
  //   files: ['src/**/*.{ts,tsx}'],
  //   languageOptions: {
  //     parser: tsParser,
  //     parserOptions: { ecmaVersion: 'latest', sourceType: 'module' },
  //   },
  //   plugins: { 'react-hooks': reactHooksPlugin },
  //   rules: {
  //     'react-hooks/rules-of-hooks':  'error',
  //     'react-hooks/exhaustive-deps': 'warn',
  //   },
  // },

  /* ── Firebase security-rules rules (unchanged) ───────────────────────── */
  firebaseRulesPlugin.configs['flat/recommended'],
];
