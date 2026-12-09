import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const ROOT_DIR =
  typeof import.meta.dirname === 'string'
    ? import.meta.dirname
    : path.dirname(fileURLToPath(import.meta.url));

function hesbaStandaloneBundleUpdaterPlugin(): Plugin {
  return {
    name: 'hesba-standalone-bundle-updater',
    async closeBundle() {
      if (process.env.HESBA_BUILDING_ERP_CORE === '1') {
        return;
      }
      try {
        const { buildPrivateCoreTemplateBin } = await import(
          './scripts/privateCoreBuilder.ts'
        );
        await buildPrivateCoreTemplateBin(ROOT_DIR);
      } catch (err) {
        console.error('Failed updating private ERP core bundle:', err);
      }
    },
  };
}

function hesbaAppManifestCleanupPlugin(): Plugin {
  return {
    name: 'hesba-app-manifest-cleanup',
    enforce: 'post',
    transformIndexHtml(html, ctx) {
      if (ctx.filename && ctx.filename.endsWith('app.html')) {
        return html.replace('<link rel="manifest" href="/manifest.webmanifest">', '');
      }
      return html;
    },
    closeBundle() {
      const distAppHtml = path.resolve(ROOT_DIR, 'dist', 'app.html');
      if (fs.existsSync(distAppHtml)) {
        const html = fs.readFileSync(distAppHtml, 'utf8');
        const cleaned = html.replace('<link rel="manifest" href="/manifest.webmanifest">', '');
        if (cleaned !== html) {
          fs.writeFileSync(distAppHtml, cleaned, 'utf8');
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      hesbaStandaloneBundleUpdaterPlugin(),
      hesbaAppManifestCleanupPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'app-manifest.webmanifest',
        ],
        manifest: {
          id: '/',
          name: 'حِسبة — كل شغلك محسوب | نظام الكاشير وإدارة الأعمال المتكامل',
          short_name: 'حِسبة POS',
          description:
            'النظام الذكي المتكامل لإدارة وتشغيل المطاعم، الكافيهات، السوبر ماركت، ومحلات الملابس والأزياء (أوفلاين وأونلاين) - تنفيذ م. محمد نبيل',
          theme_color: '#050C0A',
          background_color: '#F4F7F6',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          dir: 'rtl',
          lang: 'ar',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: [
            '**/*Standalone*.html',
            '**/*.bin',
            '**/*.zip',
            '**/*.gz',
          ],
          navigateFallbackDenylist: [
            /^\/api\/.*/,
            /^\/owner-drive-sync.*/,
            /^\/preview-erp.*/,
            /^\/privacy-policy\.html$/,
            /^\/terms\.html$/,
            /^\/assets\/hesba-core-tpl\.bin$/,
            /^\/\.well-known\/.*/,
          ],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/images\.unsplash\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'product-images-cache',
                expiration: {
                  maxEntries: 60,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': ROOT_DIR,
      },
    },
    optimizeDeps: {
      entries: ['index.html'],
    },
    build: {
      target: 'es2022',
      assetsInlineLimit: 500000,
      rollupOptions: {
        // الرئيسية = البرنامج الرئيسي، /app = نقطة تشغيل مستقلة أو للمتابعة السحابية
        input: {
          main: path.resolve(ROOT_DIR, 'index.html'),
          app: path.resolve(ROOT_DIR, 'app.html'),
        },
        output: {
          manualChunks(id: string) {
            if (id.includes('react')) return 'react-vendor';
            return undefined;
          },
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      // SECURITY (audit L-18): `allowedHosts: true` switched Vite's Host-header check off
      // completely, which is exactly what a DNS-rebinding attack needs while the dev server
      // listens on 0.0.0.0. localhost and IP literals stay allowed (phones on the LAN keep
      // working); add extra names via HESBA_DEV_ALLOWED_HOSTS, or set it to '*' to opt out.
      allowedHosts: ((): true | string[] => {
        const configured = String(process.env.HESBA_DEV_ALLOWED_HOSTS || '').trim();
        if (configured === '*') return true;
        const hosts = configured
          .split(',')
          .map((entry) => entry.trim())
          .filter(Boolean);
        return hosts.length > 0 ? hosts : ['.localhost'];
      })(),
      hmr: false,
      ws: false as const,
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: [
                '**/public/*.html',
                '**/public/*.gz',
                '**/public/*.zip',
                '**/dist/**',
                '**/private-vault/**',
                '**/.hesba-store-sync/**',
                '**/developer-vault/**',
              ],
            },
    },
  };
});
