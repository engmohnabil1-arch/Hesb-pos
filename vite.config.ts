import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { buildPrivateCoreTemplateBin } from './scripts/privateCoreBuilder';

function hesbaStandaloneBundleUpdaterPlugin(): Plugin {
  return {
    name: 'hesba-standalone-bundle-updater',
    async closeBundle() {
      if (process.env.HESBA_BUILDING_ERP_CORE === '1') {
        return;
      }
      try {
        await buildPrivateCoreTemplateBin(__dirname);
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
      const distAppHtml = path.resolve(__dirname, 'dist', 'app.html');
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
          maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: [
            '**/*Standalone*.html',
            '**/Hesba-Official-Website.html',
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
            /^\/Hesba-Website-Standalone\.html$/,
            /^\/Hesba-Official-Website\.html$/,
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
          enabled: true,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      entries: ['index.html'],
    },
    build: {
      assetsInlineLimit: 500000,
      rollupOptions: {
        // الرئيسية = اللاندنج، /app = تطبيق الكاشير والإدارة PWA، والباقي صفحات تسويقية مستقلة
        input: {
          main: path.resolve(__dirname, 'index.html'),
          app: path.resolve(__dirname, 'app.html'),
          story: path.resolve(__dirname, 'story.html'),
          features: path.resolve(__dirname, 'features.html'),
          video: path.resolve(__dirname, 'video.html'),
          sectors: path.resolve(__dirname, 'sectors.html'),
          try: path.resolve(__dirname, 'try.html'),
          pricing: path.resolve(__dirname, 'pricing.html'),
          faq: path.resolve(__dirname, 'faq.html'),
        },
      },
    },
    server: {
      host: '0.0.0.0',
      port: 3000,
      allowedHosts: true as const,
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
              ],
            },
    },
  };
});
