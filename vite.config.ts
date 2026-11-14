import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { defineConfig, Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import zlib from 'zlib';
import * as esbuild from 'esbuild';

function hesbaHardwareProxyPlugin(): Plugin {
  return {
    name: 'hesba-hardware-proxy',
    configureServer(server) {
      server.middlewares.use('/api/hardware/print-network', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false, error: 'Method Not Allowed' }));
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk.toString();
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body || '{}');
            const ip = String(parsed.ip || '').trim();
            const port = Number(parsed.port) || 9100;
            const buffer = Buffer.from(String(parsed.data || ''), 'base64');
            if (!ip || !buffer.length) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok: false, error: 'Invalid IP or payload' }));
              return;
            }
            const socket = new net.Socket();
            let settled = false;
            const finish = (status: number, payload: object) => {
              if (settled) return;
              settled = true;
              try {
                socket.destroy();
              } catch {}
              res.statusCode = status;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(payload));
            };
            socket.setTimeout(3200);
            socket.connect(port, ip, () => {
              socket.write(buffer, (err) => {
                if (err) {
                  finish(502, { ok: false, error: err.message });
                } else {
                  setTimeout(() => finish(200, { ok: true, ip, port }), 80);
                }
              });
            });
            socket.on('timeout', () =>
              finish(504, { ok: false, error: `Timeout connecting to ${ip}:${port}` })
            );
            socket.on('error', (err) =>
              finish(502, { ok: false, error: err.message })
            );
          } catch (e: any) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false, error: e?.message || 'Error' }));
          }
        });
      });

      server.middlewares.use('/api/hardware/biometric-test', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false }));
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk.toString();
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body || '{}');
            const ip = String(parsed.ip || '192.168.1.201').trim();
            const port = Number(parsed.port) || 4370;
            const socket = new net.Socket();
            let settled = false;
            const finish = (ok: boolean, msg: string) => {
              if (settled) return;
              settled = true;
              try {
                socket.destroy();
              } catch {}
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok, ip, port, message: msg }));
            };
            socket.setTimeout(1800);
            socket.connect(port, ip, () => {
              finish(true, `متصل فعلياً بجهاز البصمة ${ip}:${port}`);
            });
            socket.on('timeout', () => finish(false, 'timeout'));
            socket.on('error', () => finish(false, 'unreachable'));
          } catch {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false }));
          }
        });
      });

      server.middlewares.use('/api/hardware/gate-test', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end(JSON.stringify({ ok: false }));
          return;
        }
        let body = '';
        req.on('data', (chunk) => {
          body += chunk.toString();
        });
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body || '{}');
            const ip = String(parsed.ip || '192.168.1.205').trim();
            const port = Number(parsed.port) || 80;
            const socket = new net.Socket();
            let settled = false;
            const finish = (ok: boolean, msg: string) => {
              if (settled) return;
              settled = true;
              try {
                socket.destroy();
              } catch {}
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ ok, ip, port, message: msg }));
            };
            socket.setTimeout(1600);
            socket.connect(port, ip, () => {
              finish(true, `متصل فعلياً بمتحكم بوابة الأكسس كنترول ${ip}:${port}`);
            });
            socket.on('timeout', () => finish(false, 'timeout'));
            socket.on('error', () => finish(false, 'unreachable'));
          } catch {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: false }));
          }
        });
      });
    },
  };
}

function hesbaStandaloneBundleUpdaterPlugin(): Plugin {
  return {
    name: 'hesba-standalone-bundle-updater',
    closeBundle() {
      try {
        const assetsDir = path.resolve(__dirname, 'dist/assets');
        if (!fs.existsSync(assetsDir)) return;
        const files = fs.readdirSync(assetsDir);
        const cssFile = files.find((f) => f.endsWith('.css'));
        const jsFiles = files.filter((f) => f.endsWith('.js'));
        const jsFile = (() => {
          try {
            const indexHtml = fs.readFileSync(path.resolve(__dirname, 'dist/index.html'), 'utf8');
            const match = indexHtml.match(/<script[^>]+src="[^"]*\/assets\/([^"?]+\.js)"/);
            if (match && jsFiles.includes(match[1])) return match[1];
          } catch {}
          return jsFiles.find((f) => f.startsWith('main')) || jsFiles[0];
        })();
        if (!cssFile || !jsFile) return;

        const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');

        // IMPORTANT: We MUST bundle jsFile into a self-contained IIFE with ZERO imports!
        // Because Rollup multi-input code-splitting generated separate chunks (src-*.js), reading jsFile directly
        // gives an ES module with `import ... from "./src-*.js"`.
        // A single-file standalone HTML opened locally (file:/// or content://) cannot load external module chunks!
        // esbuild bundles all chunks into a single unified IIFE with zero external dependencies.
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

        const makeStandaloneHtml = (
          extraBootScript: string = '',
          customTitle: string = 'حِسبة POS | منظومة الكاشير ونقاط البيع الذكية (نسخة أوفلاين كاملة)'
        ) => {
          const bootLine = extraBootScript ? `${extraBootScript}\n` : '';
          return [
            '<!doctype html>',
            `<html lang="ar" dir="rtl"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" /><meta name="theme-color" content="#047857" /><title>${customTitle}</title>`,
            safeStoragePolyfill,
            `<style>${cssContent}</style></head><body class="bg-[#F8FAFC] text-slate-900 font-['Tajawal',sans-serif] antialiased"><div id="root"></div>`,
            `${bootLine}<script>(async()=>{try{const b=Uint8Array.from(atob("${gzipBase64}"),c=>c.charCodeAt(0));const ds=new DecompressionStream("gzip");const w=ds.writable.getWriter();w.write(b);w.close();const code=await new Response(ds.readable).text();const s=document.createElement("script");s.textContent=code;document.body.appendChild(s);}catch(e){console.error("Decompress error:", e);document.body.innerHTML="<div style=\\"padding:30px;color:#0F172A;font-family:sans-serif;text-align:center\\">يرجى فتح الملف باستخدام متصفح حديث (Chrome / Edge)</div>";}})();</script></body></html>`,
          ].join('\n');
        };

        const actBootSnippet =
          'try{var lr=localStorage.getItem("hisba_license_record_v2");if(lr){var lo=JSON.parse(lr);if(lo&&lo.provisionedActivity){window.__HESBA_BOOT_ACTIVITY__=lo.provisionedActivity;}}}catch(e){}';

        const bundles: Array<{ name: string; boot: string; title?: string }> = [
          {
            name: 'Hesba-WebApp-Full.html',
            boot: '',
            title: 'حِسبة POS | تطبيق الويب المستقل الشامل',
          },
          {
            name: 'Hesba-Full-System.html',
            boot: `<script>window.__HESBA_CLIENT_BUNDLE__=true;window.__HESBA_AUTO_AUTH__=true;${actBootSnippet}</script>`,
            title: 'حِسبة POS | المنظومة الكاملة (كاشير + إدارة + مخازن)',
          },
          {
            name: 'Bunni-POS-Standalone.html',
            boot: `<script>window.__HESBA_CLIENT_BUNDLE__=true;window.__HESBA_AUTO_AUTH__=true;${actBootSnippet}</script>`,
            title: 'حِسبة POS | نسخة التشغيل المستقلة',
          },
          {
            name: 'Hesba-POS-Standalone.html',
            boot: `<script>window.__HESBA_CLIENT_BUNDLE__=true;window.__HESBA_AUTO_AUTH__=true;window.__HESBA_BOOT_MODE__="pos";window.__HESBA_DEDICATED_MODE__="pos";window.__HESBA_BOOT_ROLE__="cashier";try{localStorage.setItem("hisba_dedicated_app_mode_v1","pos");localStorage.setItem("hisba_session_role_v1","cashier");}catch(e){}${actBootSnippet}</script>`,
            title: 'حِسبة POS | شاشة الكاشير السريع المستقلة',
          },
          {
            name: 'Hesba-Admin-Standalone.html',
            boot: `<script>window.__HESBA_CLIENT_BUNDLE__=true;window.__HESBA_AUTO_AUTH__=true;window.__HESBA_BOOT_MODE__="admin";window.__HESBA_DEDICATED_MODE__="admin";window.__HESBA_BOOT_ROLE__="admin";try{localStorage.setItem("hisba_dedicated_app_mode_v1","admin");localStorage.setItem("hisba_session_role_v1","admin");}catch(e){}${actBootSnippet}</script>`,
            title: 'حِسبة POS | لوحة تحكم وإدارة المالك المستقلة',
          },
          {
            name: 'Hesba-Website-Standalone.html',
            boot: '<script>window.__HESBA_BOOT_LANDING__=true;window.__HESBA_LANDING_ONLY__=true;</script>',
            title: 'حِسبة — كل شغلك محسوب | الموقع الرسمي لمنظومة إدارة نقاط البيع والأنشطة التجارية',
          },
          {
            name: 'Hesba-Official-Website.html',
            boot: '<script>window.__HESBA_BOOT_LANDING__=true;window.__HESBA_LANDING_ONLY__=true;</script>',
            title: 'حِسبة — كل شغلك محسوب | الموقع الرسمي لمنظومة إدارة نقاط البيع والأنشطة التجارية',
          },
        ];

        for (const b of bundles) {
          const html = makeStandaloneHtml(b.boot, b.title);
          const pubPath = path.resolve(__dirname, 'public', b.name);
          const distPath = path.resolve(__dirname, 'dist', b.name);
          fs.writeFileSync(pubPath, html, 'utf8');
          if (fs.existsSync(path.resolve(__dirname, 'dist'))) {
            fs.writeFileSync(distPath, html, 'utf8');
          }
        }
      } catch (err) {
        console.error('Failed updating standalone HTML bundles:', err);
      }
    },
  };
}

/**
 * Files that must NEVER reach the published site.
 *
 * The developer keygen contains the master license salt and the full
 * key-signing routine. Shipping it under public/ turned the marketing site
 * into a public keygen: anyone could mint a LIFETIME customer license that
 * the client bundle accepted. The keygen is generated on demand by
 * src/utils/standaloneKeygenBuilder.ts and handed over manually, so it has
 * no reason to live in the deployed output at all.
 */
const HESBA_NON_PUBLISHABLE = [
  'Hesba-Developer-Keygen.html',
  'Hesba-Developer-Keygen.html.gz',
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
      hesbaHardwareProxyPlugin(),
      hesbaStandaloneBundleUpdaterPlugin(),
      // Runs last: the standalone bundle updater rewrites public/, the guard
      // then strips whatever must not be published.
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
          theme_color: '#064E3B',
          background_color: '#F7F8FA',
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
            '**/*WebApp-Full*.html',
            '**/*Developer-Keygen*.html',
            // حزم التسليم للعميل (٢ ميجا للواحدة) مش محتاجة تتخبّط مع كل زيارة للاندنج
            '**/Hesba-Full-System.html',
            '**/Hesba-Official-Website.html',
            '**/*.zip',
            '**/*.gz',
          ],
          navigateFallbackDenylist: [
            /^\/privacy-policy\.html$/,
            /^\/terms\.html$/,
            /^\/Bunni-POS-Standalone\.html$/,
            /^\/Hesba-Website-Standalone\.html$/,
            /^\/Hesba-WebApp-Full\.html$/,
            /^\/Hesba-Developer-Keygen\.html$/,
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
      // Baking the AI provider key into the client bundle leaks it to every
      // customer, because the bundle is a public, downloadable file. The key
      // is now opt-in for local development only; production must proxy the
      // provider call through a server function instead.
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
