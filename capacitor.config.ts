import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hesba.pos',
  appName: 'حِسبة POS',
  webDir: 'private-vault/erp-dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#F4F7F6',
  },
};

export default config;
