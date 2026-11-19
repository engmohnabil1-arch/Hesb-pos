import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The mobile build.
 *
 * The POS was a web app that the owner had to open on a laptop. A cashier
 * at a counter needs the screen in their hand, and the shop owner needs the
 * numbers on their phone at closing time.
 *
 * Capacitor wraps the SAME build (`dist/`) in a native shell, so the mobile
 * app and the desktop app run the same code and the same data. There is no
 * second codebase to keep in sync.
 *
 * After `bun run mobile:add` the native folders appear in the repository
 * and `bun run mobile:sync` pushes every web change into them.
 */
const config: CapacitorConfig = {
  appId: 'com.hesbapos.app',
  appName: 'Hesba POS',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    // The POS must keep working when the shop router dies.
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: 'always',
  },
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 900,
      backgroundColor: '#050C0A',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
  },
};

export default config;
