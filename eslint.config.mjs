import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'dist-electron/**/*',
      'private-vault/**/*',
      'android/**/*',
      'node_modules/**/*',
    ],
  },
  firebaseRulesPlugin.configs['flat/recommended'],
];
