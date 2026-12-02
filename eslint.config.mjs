import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'dev-dist/**/*',
      'private-vault/**/*',
      'node_modules/**/*',
      // Emulator bench fixture: deliberately open rules, isolated local emulator only.
      'bench/**/*',
      'public/**/*',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
