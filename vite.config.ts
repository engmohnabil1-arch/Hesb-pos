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
  let outDir = 'dist';
  return {
    name: 'hesba-app-manifest-cleanup',
    enforce: 'post',
    configResolved(cfg) {
      outDir = cfg.build?.outDir || 'dist';
    },
    transformIndexHtml(html, ctx) {
      if (ctx.filename && ctx.filename.endsWith('app.html')) {
        return html.replace('<link rel="manifest" href="/manifest.webmanifest">', '');
      }
      return html;
    },
    closeBundle() {
      const distAppHtml = path.resolve(ROOT_DIR, outDir, 'app.html');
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

const SECTOR_PWA_META: Record<
  string,
  { shortName: string; name: string; description: string; themeColor: string; code: string }
> = {
  electrical_hardware: {
    code: 'ELC',
    themeColor: '#0082DF',
    shortName: 'حِسبة للكهرباء',
    name: 'حِسبة للكهرباء — نظام كاشير وإدارة محلات الأدوات الكهربائية والضمان',
    description: 'نظام نقاط البيع والمخزون والبيع بالمتر والسيريال وشهادات الضمان لمحلات الكهرباء والعدد',
  },
  patisserie_sweets: {
    code: 'SWT',
    themeColor: '#0082DF',
    shortName: 'حِسبة للحلواني',
    name: 'حِسبة للحلواني — نظام كاشير الحلواني والباتيسري والميزان وحجز التورت',
    description: 'نظام نقاط البيع بالميزان التلقائي وعلب المشكل وحجز التورت وشاشة المعمل',
  },
  gym_fitness: {
    code: 'GYM',
    themeColor: '#0082DF',
    shortName: 'حِسبة للجيم',
    name: 'حِسبة للجيم — نظام إدارة الاشتراكات وبوابة الدخول والمكملات',
    description: 'نظام إدارة الأندية الصحية والاشتراكات والتجديد والتجميد وبوابة الدخول ومبيعات المكملات',
  },
  supermarket: {
    code: 'MKT',
    themeColor: '#0082DF',
    shortName: 'حِسبة للسوبر ماركت',
    name: 'حِسبة للسوبر ماركت — كاشير الباركود السريع وتواريخ الصلاحية',
    description: 'نظام نقاط البيع السريع بالباركود والباكت والقطعة وتتبع الصلاحية لمحلات البقالة والسوبر ماركت',
  },
  produce_market: {
    code: 'VEG',
    themeColor: '#0082DF',
    shortName: 'حِسبة للخضار',
    name: 'حِسبة للخضار والفاكهة — كاشير الميزان السريع وبورصة الأقفاص',
    description: 'نظام نقاط البيع بالوزن السريع وبورصة الأسعار اليومية وتالف الأقفاص لمحلات الخضار والفاكهة',
  },
  coffee_mill_only: {
    code: 'MIL',
    themeColor: '#0082DF',
    shortName: 'حِسبة للمخابز',
    name: 'حِسبة للمخابز — كاشير البيكري والفرن والبيع بالقطعة والوزن',
    description: 'نظام المخابز والبيكري لإدارة شاشة الفرن والبيع بالقطعة والوزن وخصم آخر اليوم',
  },
  restaurant_cafe: {
    code: 'RST',
    themeColor: '#0082DF',
    shortName: 'حِسبة للمطاعم',
    name: 'حِسبة للمطاعم — كاشير الصالة والطاولات وشاشة المطبخ والدليفري',
    description: 'نظام المطاعم والمشويات لإدارة الصالة والطاولات وشاشة المطبخ KDS والتوصيل',
  },
  cafe_only: {
    code: 'CAF',
    themeColor: '#0082DF',
    shortName: 'حِسبة للكافيهات',
    name: 'حِسبة للكافيهات — كاشير الباريستا ومحمصة البن بالوزن',
    description: 'نظام الكافيهات ومحامص البن لكبسات الباريستا السريعة وبيع البن بالوزن ودرجة الطحن',
  },
  retail_fashion: {
    code: 'FAS',
    themeColor: '#0082DF',
    shortName: 'حِسبة للملابس',
    name: 'حِسبة للملابس — كاشير المقاسات والألوان والاستبدال السريع',
    description: 'نظام محلات الملابس والأحذية بمصفوفة المقاس واللون والباركود والاستبدال الفوري',
  },
  perfumery: {
    code: 'PRF',
    themeColor: '#0082DF',
    shortName: 'حِسبة للعطور',
    name: 'حِسبة للعطور — كاشير ومعمل تركيب البرفانات والبخور',
    description: 'نظام محلات العطور لمعمل تركيب الزيوت بالجرام والمللي وبيع البخور والعود',
  },
  bookstore_stationary: {
    code: 'BKS',
    themeColor: '#0082DF',
    shortName: 'حِسبة للمكتبات',
    name: 'حِسبة للمكتبات — كاشير المكتبات وحاسبة التصوير والطباعة',
    description: 'نظام المكتبات ومراكز التصوير لحساب الورق والتصوير والتغليف وبيع الكتب والأدوات',
  },
  beauty_salon: {
    code: 'SLN',
    themeColor: '#0082DF',
    shortName: 'حِسبة للصالونات',
    name: 'حِسبة للصالونات — إدارة الكراسي والمواعيد والعمولات',
    description: 'نظام صالونات الحلاقة والبيوتي سنتر لإدارة الكراسي والمختصات والحجوزات والعمولات',
  },
  general_commercial: {
    code: 'GCM',
    themeColor: '#0082DF',
    shortName: 'حِسبة للتجارة',
    name: 'حِسبة للتجارة العامة — كاشير القطاعي ونصف الجملة والجملة',
    description: 'نظام التجارة العامة والتجزئة بالأسعار المتدرجة وشهادات الضمان والباركود',
  },
};

const SECTOR_ISOLATION_EXPORTS: Record<
  string,
  { seedExports: string[]; workspaceExport: string }
> = {
  restaurant_cafe: {
    seedExports: ['INITIAL_RESTAURANT_PRODUCTS'],
    workspaceExport: 'RestaurantPosWorkspace',
  },
  cafe_only: {
    seedExports: ['INITIAL_CAFE_PRODUCTS'],
    workspaceExport: 'CafePosWorkspace',
  },
  patisserie_sweets: {
    seedExports: ['INITIAL_PATISSERIE_PRODUCTS'],
    workspaceExport: 'PatisseriePosWorkspace',
  },
  coffee_mill_only: {
    seedExports: ['INITIAL_COFFEE_MILL_PRODUCTS'],
    workspaceExport: 'BakeryPosWorkspace',
  },
  supermarket: {
    seedExports: ['INITIAL_SUPERMARKET_PRODUCTS'],
    workspaceExport: 'SupermarketPosWorkspace',
  },
  retail_fashion: {
    seedExports: ['INITIAL_FASHION_PRODUCTS'],
    workspaceExport: 'FashionPosWorkspace',
  },
  gym_fitness: {
    seedExports: ['INITIAL_GYM_PRODUCTS'],
    workspaceExport: 'GymPosWorkspace',
  },
  electrical_hardware: {
    seedExports: ['INITIAL_ELECTRICAL_PRODUCTS'],
    workspaceExport: 'ElectricalPosWorkspace',
  },
  bookstore_stationary: {
    seedExports: ['INITIAL_BOOKSTORE_PRODUCTS'],
    workspaceExport: 'BookstorePosWorkspace',
  },
  perfumery: {
    seedExports: ['INITIAL_PERFUMERY_PRODUCTS'],
    workspaceExport: 'PerfumeryPosWorkspace',
  },
  produce_market: {
    seedExports: ['INITIAL_PRODUCE_MARKET_PRODUCTS'],
    workspaceExport: 'ProducePosWorkspace',
  },
  beauty_salon: {
    seedExports: [
      'INITIAL_BEAUTY_SALON_MEN_PRODUCTS',
      'INITIAL_BEAUTY_SALON_WOMEN_PRODUCTS',
      'INITIAL_BEAUTY_SALON_PRODUCTS',
    ],
    workspaceExport: 'SalonPosWorkspace',
  },
  general_commercial: {
    seedExports: ['INITIAL_GENERAL_COMMERCIAL_PRODUCTS'],
    workspaceExport: 'GeneralCommercialPosWorkspace',
  },
};

function resolvePinnedSectorId(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === 'all' || trimmed === 'both') return null;
  if (trimmed in SECTOR_PWA_META) return trimmed;
  const byCode = Object.entries(SECTOR_PWA_META).find(
    ([, meta]) => meta.code.toLowerCase() === trimmed.toLowerCase()
  );
  return byCode ? byCode[0] : null;
}

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function hesbaSectorBuildIsolationPlugin(
  pinnedSector: string | null,
  pwaMeta: { shortName: string; name: string; description: string; themeColor: string }
): Plugin {
  const sectorsRoot = path.resolve(ROOT_DIR, 'src', 'sectors').replace(/\\/g, '/');

  return {
    name: 'hesba-sector-build-isolation',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!pinnedSector || !importer) return null;
      const normalizedSource = source.replace(/\\/g, '/');
      let resolved: string | null = null;
      if (normalizedSource.startsWith('.')) {
        const cleanImporter = importer.split('?')[0];
        resolved = path.resolve(path.dirname(cleanImporter), normalizedSource).replace(/\\/g, '/');
      } else if (normalizedSource.startsWith('@/')) {
        resolved = path.resolve(ROOT_DIR, normalizedSource.slice(2)).replace(/\\/g, '/');
      }
      if (!resolved || !resolved.startsWith(`${sectorsRoot}/`)) return null;

      const rel = resolved.slice(sectorsRoot.length + 1);
      const match = rel.match(/^([a-z_]+)\/(seedData|[A-Za-z]+PosWorkspace)(?:\.(?:ts|tsx))?$/);
      if (!match) return null;

      const targetSector = match[1];
      const targetKind = match[2];
      if (targetSector === pinnedSector || !(targetSector in SECTOR_ISOLATION_EXPORTS)) {
        return null;
      }
      if (targetKind === 'seedData') {
        return `\0hesba-isolated-seed:${targetSector}`;
      }
      return `\0hesba-isolated-workspace:${targetSector}`;
    },
    load(id) {
      if (id.startsWith('\0hesba-isolated-seed:')) {
        const sectorId = id.slice('\0hesba-isolated-seed:'.length);
        const info = SECTOR_ISOLATION_EXPORTS[sectorId];
        if (!info) return null;
        return info.seedExports.map((name) => `export const ${name} = [];`).join('\n');
      }
      if (id.startsWith('\0hesba-isolated-workspace:')) {
        const sectorId = id.slice('\0hesba-isolated-workspace:'.length);
        const info = SECTOR_ISOLATION_EXPORTS[sectorId];
        if (!info) return null;
        return `export const ${info.workspaceExport} = () => null;`;
      }
      return null;
    },
    transformIndexHtml(html, ctx) {
      if (!pinnedSector || (ctx.filename && ctx.filename.endsWith('app.html'))) {
        return html;
      }
      const safeTitle = escapeHtmlAttr(pwaMeta.name);
      const safeShort = escapeHtmlAttr(pwaMeta.shortName);
      const safeDesc = escapeHtmlAttr(pwaMeta.description);
      const safeColor = escapeHtmlAttr(pwaMeta.themeColor);
      return html
        .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
        .replace(
          /<meta name="theme-color" content="[^"]*"\s*\/>/,
          `<meta name="theme-color" content="${safeColor}" />`
        )
        .replace(
          /<meta name="apple-mobile-web-app-title" content="[^"]*"\s*\/>/,
          `<meta name="apple-mobile-web-app-title" content="${safeShort}" />`
        )
        .replace(
          /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
          `<meta name="description" content="${safeDesc}" />`
        )
        .replace(
          /<meta property="og:title" content="[^"]*"\s*\/>/,
          `<meta property="og:title" content="${safeTitle}" />`
        )
        .replace(
          /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
          `<meta property="og:description" content="${safeDesc}" />`
        );
    },
  };
}

export default defineConfig(() => {
  const rawSector = String(process.env.VITE_SECTOR || '');
  const pinnedSector = resolvePinnedSectorId(rawSector);
  const pwaMeta = (pinnedSector && SECTOR_PWA_META[pinnedSector]) || {
    shortName: 'حِسبة POS',
    name: 'حِسبة — كل شغلك محسوب | نظام الكاشير وإدارة الأعمال المتكامل',
    description:
      'النظام الذكي المتكامل لإدارة وتشغيل المطاعم، الكافيهات، السوبر ماركت، ومحلات الملابس والأزياء (أوفلاين وأونلاين) - تنفيذ م. محمد نبيل',
    themeColor: '#0082DF',
  };

  return {
    define: {
      __HESBA_BUILD_SECTOR__: JSON.stringify(pinnedSector),
    },
    plugins: [
      hesbaSectorBuildIsolationPlugin(pinnedSector, pwaMeta),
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
          id: pinnedSector ? `/?sector=${pinnedSector}` : '/',
          name: pwaMeta.name,
          short_name: pwaMeta.shortName,
          description: pwaMeta.description,
          theme_color: pwaMeta.themeColor,
          background_color: '#0B1118',
          display: 'standalone',
          orientation: 'any',
          start_url: pinnedSector ? `/?activity=${pinnedSector}` : '/',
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
