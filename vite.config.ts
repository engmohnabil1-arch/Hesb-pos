import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { build as viteBuild, defineConfig, Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import zlib from 'zlib';
import * as esbuild from 'esbuild';

function hesbaStandaloneBundleUpdaterPlugin(): Plugin {
  return {
    name: 'hesba-standalone-bundle-updater',
    async closeBundle() {
      if (process.env.HESBA_BUILDING_ERP_CORE === '1') {
        return;
      }
      try {
        // 1. Scrub any legacy public/dist installers or templates so nothing is ever exposed publicly
        const legacyArtifacts = [
          path.resolve(__dirname, 'public/assets/hesba-core-tpl.bin'),
          path.resolve(__dirname, 'dist/assets/hesba-core-tpl.bin'),
          path.resolve(__dirname, 'public/Hesba-Official-Website.html'),
          path.resolve(__dirname, 'public/Hesba-Official-Website.html.gz'),
          path.resolve(__dirname, 'public/Hesba-Website-Standalone.html'),
          path.resolve(__dirname, 'public/Hesba-Website-Standalone.html.gz'),
          path.resolve(__dirname, 'dist/Hesba-Official-Website.html'),
          path.resolve(__dirname, 'dist/Hesba-Website-Standalone.html'),
        ];
        for (const p of legacyArtifacts) {
          try {
            if (fs.existsSync(p)) fs.unlinkSync(p);
          } catch {}
        }

        const erpInputHtml = path.resolve(__dirname, 'erp-core.html');
        if (!fs.existsSync(erpInputHtml)) {
          return;
        }

        const privateVaultDir = path.resolve(__dirname, 'private-vault');
        const erpDistDir = path.join(privateVaultDir, 'erp-dist');
        fs.mkdirSync(privateVaultDir, { recursive: true });

        // 2. Build the private ERP/POS bundle separately into private-vault/erp-dist (outside public/ and dist/)
        process.env.HESBA_BUILDING_ERP_CORE = '1';
        try {
          await viteBuild({
            configFile: false,
            root: __dirname,
            plugins: [react(), tailwindcss()],
            resolve: {
              alias: {
                '@': path.resolve(__dirname, '.'),
              },
            },
            build: {
              outDir: erpDistDir,
              emptyOutDir: true,
              assetsInlineLimit: 500000,
              rollupOptions: {
                input: erpInputHtml,
              },
            },
            logLevel: 'silent',
          });
        } finally {
          delete process.env.HESBA_BUILDING_ERP_CORE;
        }

        const assetsDir = path.join(erpDistDir, 'assets');
        if (!fs.existsSync(assetsDir)) return;
        const files = fs.readdirSync(assetsDir);
        const cssFile = files.find((f) => f.endsWith('.css'));
        const jsFiles = files.filter((f) => f.endsWith('.js'));
        const jsFile = (() => {
          try {
            const builtHtml = fs.readFileSync(path.join(erpDistDir, 'erp-core.html'), 'utf8');
            const match = builtHtml.match(/<script[^>]+src="[^"]*\/assets\/([^"?]+\.js)"/);
            if (match && jsFiles.includes(match[1])) return match[1];
          } catch {}
          return jsFiles.find((f) => f.includes('erp-core')) || jsFiles[0];
        })();
        if (!cssFile || !jsFile) return;

        const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');

        // Bundle all ERP chunks into a single self-contained IIFE for file:// & Android content:// compatibility
        const bundleResult = esbuild.buildSync({
          entryPoints: [path.join(assetsDir, jsFile)],
          bundle: true,
          minify: true,
          format: 'iife',
          write: false,
        });

        const jsBuffer = Buffer.from(bundleResult.outputFiles[0].contents);
        const gzipBase64 = zlib.gzipSync(jsBuffer, { level: 9 }).toString('base64');

        const safeStoragePolyfill = `
<script>
(function(){
  var mem = {};
  var ss = {
    getItem: function(k){ return Object.prototype.hasOwnProperty.call(mem, k) ? mem[k] : null; },
    setItem: function(k,v){ mem[k] = String(v); },
    removeItem: function(k){ delete mem[k]; },
    clear: function(){ mem = {}; }
  };
  try { localStorage.setItem('__h_test','1'); localStorage.removeItem('__h_test'); } catch(e){
    try { Object.defineProperty(window, 'localStorage', { value: ss }); } catch(_e2){}
    try { Object.defineProperty(window, 'sessionStorage', { value: ss }); } catch(_e3){}
  }
  try {
    var op = window.history.pushState, or = window.history.replaceState;
    window.history.pushState = function(){ try { return op.apply(this, arguments); } catch(e){} };
    window.history.replaceState = function(){ try { return or.apply(this, arguments); } catch(e){} };
  } catch(_eH){}
})();
</script>`;

        const coreTemplateHtml = [
          '<!doctype html>',
          '<html lang="ar" dir="rtl"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" /><meta name="theme-color" content="#050C0A" /><title>حِسبة POS | منظومة الكاشير وإدارة الأعمال</title>',
          safeStoragePolyfill,
          `<style>${cssContent}</style></head><body class="bg-[#F8FAFC] text-slate-900 font-['Tajawal',sans-serif] antialiased"><div id="root"></div>`,
          `<script>(async()=>{try{const b=Uint8Array.from(atob("${gzipBase64}"),c=>c.charCodeAt(0));const ds=new DecompressionStream("gzip");const w=ds.writable.getWriter();w.write(b);w.close();const code=await new Response(ds.readable).text();const s=document.createElement("script");s.textContent=code;document.body.appendChild(s);}catch(e){console.error("Decompress error:", e);document.body.innerHTML="<div style=\\"padding:30px;color:#0F172A;font-family:sans-serif;text-align:center\\">يرجى فتح الملف باستخدام متصفح حديث (Chrome / Edge)</div>";}})();</script></body></html>`,
        ].join('\n');

        const coreTemplateB64 = Buffer.from(coreTemplateHtml, 'utf8').toString('base64');
        fs.writeFileSync(
          path.join(privateVaultDir, 'hesba-core-tpl.bin'),
          coreTemplateB64,
          'utf8'
        );
      } catch (err) {
        console.error('Failed updating private ERP core bundle:', err);
      }
    },
  };
}

/**
 * Artefacts that must NEVER reach the published site.
 *
 * developer-vault/ holds the private Ed25519 authority: the issuer CLI and
 * the core signing module. The private key lives outside git, but the
 * authority can still mint certificates, so nothing from it may be part of
 * the deployed output. The client bundle only ever needs the public key.
 *
 * This guard also strips any developer keygen dropped into public/ by
 * mistake.
 */
const HESBA_NON_PUBLISHABLE = [
  'Hesba-Developer-Keygen.html',
  'Hesba-Developer-Keygen.html.gz',
  'Hesba-Private-Authority.html',
  'developer.html',
];

function hesbaPublishGuardPlugin(): Plugin {
  return {
    name: 'hesba-publish-guard',
    apply: 'build',
    closeBundle() {
      try {
        const distDir = path.resolve(__dirname, 'dist');
        const publicDir = path.resolve(__dirname, 'public');
        for (const name of HESBA_NON_PUBLISHABLE) {
          for (const dir of [distDir, publicDir]) {
            const target = path.join(dir, name);
            if (fs.existsSync(target)) {
              fs.unlinkSync(target);
              console.log(`[hesba-publish-guard] removed non-publishable file: ${target}`);
            }
          }
        }
      } catch (err) {
        console.error('[hesba-publish-guard] failed to clean non-publishable files:', err);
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
      // Runs after the standalone bundle updater, which rewrites public/.
      hesbaPublishGuardPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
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
          enabled: false,
        },
      }),
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    define: {
      // The AI provider key must never be baked into the client bundle: the
      // bundle is a public, downloadable file. Inlining it here leaks the key
      // to every customer. It is now opt-in for local development only;
      // production has to proxy the provider call through a server function.
      'process.env.OPENROUTER_API_KEY': JSON.stringify(
        process.env.VITE_ALLOW_CLIENT_AI_KEY === 'true'
          ? process.env.OPENROUTER_API_KEY || process.env.VITE_OPENROUTER_API_KEY || ''
          : ''
      ),
    },
    optimizeDeps: {
      entries: ['index.html'],
    },
    build: {
      assetsInlineLimit: 500000,
      rollupOptions: {
        // الرئيسية = التطبيق + اللاندنج، والباقي صفحات تسويقية مستقلة
        input: {
          main: path.resolve(__dirname, 'index.html'),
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
      hmr: process.env.DISABLE_HMR !== 'true',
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
