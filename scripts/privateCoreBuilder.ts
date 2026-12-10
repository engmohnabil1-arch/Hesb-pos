// SECURITY (audit LIC-KEY-ROTATION): owner renewed the Ed25519 signing key; only its
// public half is pinned here. Licenses signed by the retired key now fail verification.
import * as ed from '@noble/ed25519';
import { sha512 } from '@noble/hashes/sha2.js';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import crypto from 'crypto';
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { build as viteBuild } from 'vite';
import zlib from 'zlib';

ed.hashes.sha512 = sha512;

const DEFAULT_HESBA_PUBLIC_KEY_HEX =
  'f36a99c5affcf056990a05d6dfec1d59fdc00a05949baef6636e9e0afa8bc6da';

export function resolveActiveLicensePublicKeyHex(rootDir: string): string {
  try {
    const envPriv = (process.env.HESBA_LICENSE_PRIVATE_KEY_HEX || '')
      .trim()
      .toLowerCase()
      .replace(/[^0-9a-f]/g, '');
    if (envPriv.length === 64) {
      return Buffer.from(ed.getPublicKey(Buffer.from(envPriv, 'hex'))).toString('hex');
    }
  } catch {
    // ignore invalid env hex
  }
  try {
    const keyPath = path.join(rootDir, 'developer-vault', 'hesba-private-key.local.json');
    if (fs.existsSync(keyPath)) {
      const parsed = JSON.parse(fs.readFileSync(keyPath, 'utf8')) as {
        privateKeyHex?: string;
        publicKeyHex?: string;
      };
      const privHex = String(parsed.privateKeyHex || '')
        .trim()
        .toLowerCase()
        .replace(/[^0-9a-f]/g, '');
      if (privHex.length === 64) {
        return Buffer.from(ed.getPublicKey(Buffer.from(privHex, 'hex'))).toString('hex');
      }
      const pubHex = String(parsed.publicKeyHex || '')
        .trim()
        .toLowerCase()
        .replace(/[^0-9a-f]/g, '');
      if (pubHex.length === 64) {
        return pubHex;
      }
    }
  } catch {
    // ignore invalid key file
  }
  return DEFAULT_HESBA_PUBLIC_KEY_HEX;
}

export interface CoreSourceFreshness {
  latestSourceMtimeMs: number;
  latestSourceUpdatedAt: string;
  trackedFileCount: number;
}

export interface CoreVaultTemplateInspection {
  binExists: boolean;
  binPath: string;
  binSizeBytes: number;
  binMtimeMs: number;
  coreBundleUpdatedAt: string | null;
  coreBundleHash: string | null;
  latestSourceMtimeMs: number;
  latestSourceUpdatedAt: string;
  isStale: boolean;
}

export interface BuiltCoreTemplateResult {
  binPath: string;
  sizeBytes: number;
  updatedAtIso: string;
  coreBundleHash: string;
  rebuilt: boolean;
}

interface CoreMetaFile {
  version: number;
  coreBundleHash: string;
  sizeBytes: number;
  builtAtIso: string;
  builtFromLatestSourceMtimeMs: number;
  builtFromLatestSourceUpdatedAt: string;
  publicKeyHex?: string;
}

const pendingCoreBuilds = new Map<string, Promise<BuiltCoreTemplateResult>>();

function scanDirectoryMtimes(
  dirPath: string,
  acc: { maxMtimeMs: number; count: number }
): void {
  if (!fs.existsSync(dirPath)) return;
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return;
  }

  for (const entry of entries) {
    if (
      entry.name === 'node_modules' ||
      entry.name === 'dist' ||
      entry.name === 'private-vault' ||
      entry.name === '.git'
    ) {
      continue;
    }
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      scanDirectoryMtimes(full, acc);
    } else if (entry.isFile()) {
      try {
        const st = fs.statSync(full);
        acc.count += 1;
        if (st.mtimeMs > acc.maxMtimeMs) {
          acc.maxMtimeMs = st.mtimeMs;
        }
      } catch {
        // ignore transient file stat error
      }
    }
  }
}

export function getLatestCoreSourceState(rootDir: string): CoreSourceFreshness {
  const acc = { maxMtimeMs: 0, count: 0 };

  scanDirectoryMtimes(path.join(rootDir, 'src'), acc);
  scanDirectoryMtimes(path.join(rootDir, 'public'), acc);

  const rootTrackedFiles = [
    path.join(rootDir, 'erp-core.html'),
    path.join(rootDir, 'vite.config.ts'),
    path.join(rootDir, 'package.json'),
    path.join(rootDir, 'scripts', 'privateCoreBuilder.ts'),
    path.join(rootDir, 'developer-vault', 'Hesba-Private-Authority.html'),
  ];

  for (const filePath of rootTrackedFiles) {
    try {
      if (fs.existsSync(filePath)) {
        const st = fs.statSync(filePath);
        acc.count += 1;
        if (st.mtimeMs > acc.maxMtimeMs) {
          acc.maxMtimeMs = st.mtimeMs;
        }
      }
    } catch {
      // ignore
    }
  }

  const effectiveMs = acc.maxMtimeMs > 0 ? acc.maxMtimeMs : Date.now();
  return {
    latestSourceMtimeMs: effectiveMs,
    latestSourceUpdatedAt: new Date(effectiveMs).toISOString(),
    trackedFileCount: acc.count,
  };
}

function computeFileSha256Prefix(filePath: string): string | null {
  try {
    const buf = fs.readFileSync(filePath);
    return crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16);
  } catch {
    return null;
  }
}

function readCoreMetaFile(metaPath: string): CoreMetaFile | null {
  try {
    if (!fs.existsSync(metaPath)) return null;
    const raw = fs.readFileSync(metaPath, 'utf8');
    return JSON.parse(raw) as CoreMetaFile;
  } catch {
    return null;
  }
}

export function inspectCoreVaultTemplate(
  rootDir: string
): CoreVaultTemplateInspection {
  const privateVaultDir = path.join(rootDir, 'private-vault');
  const binPath = path.join(privateVaultDir, 'hesba-core-tpl.bin');
  const metaPath = path.join(privateVaultDir, 'hesba-core-meta.json');
  const sourceState = getLatestCoreSourceState(rootDir);

  if (!fs.existsSync(binPath)) {
    return {
      binExists: false,
      binPath,
      binSizeBytes: 0,
      binMtimeMs: 0,
      coreBundleUpdatedAt: null,
      coreBundleHash: null,
      latestSourceMtimeMs: sourceState.latestSourceMtimeMs,
      latestSourceUpdatedAt: sourceState.latestSourceUpdatedAt,
      isStale: true,
    };
  }

  const binStat = fs.statSync(binPath);
  const meta = readCoreMetaFile(metaPath);
  const coreBundleHash =
    meta?.coreBundleHash || computeFileSha256Prefix(binPath);

  const currentPublicKeyHex = resolveActiveLicensePublicKeyHex(rootDir);

  // Consider stale if any source file is newer than the built .bin or recorded meta source mtime, or public key changed
  const sourceNewerThanBin =
    sourceState.latestSourceMtimeMs > binStat.mtimeMs + 250;
  const sourceNewerThanMeta =
    meta && typeof meta.builtFromLatestSourceMtimeMs === 'number'
      ? sourceState.latestSourceMtimeMs > meta.builtFromLatestSourceMtimeMs + 250
      : false;
  const publicKeyChanged =
    Boolean(meta?.publicKeyHex) && meta?.publicKeyHex !== currentPublicKeyHex;

  return {
    binExists: true,
    binPath,
    binSizeBytes: binStat.size,
    binMtimeMs: binStat.mtimeMs,
    coreBundleUpdatedAt: binStat.mtime.toISOString(),
    coreBundleHash,
    latestSourceMtimeMs: sourceState.latestSourceMtimeMs,
    latestSourceUpdatedAt: sourceState.latestSourceUpdatedAt,
    isStale:
      binStat.size < 1024 ||
      sourceNewerThanBin ||
      sourceNewerThanMeta ||
      publicKeyChanged,
  };
}

export function scrubLegacyPublicBundleArtifacts(rootDir: string): void {
  const legacyArtifacts = [
    path.resolve(rootDir, 'public/assets/hesba-core-tpl.bin'),
    path.resolve(rootDir, 'dist/assets/hesba-core-tpl.bin'),
    path.resolve(rootDir, 'public/Hesba-Official-Website.html'),
    path.resolve(rootDir, 'public/Hesba-Official-Website.html.gz'),
    path.resolve(rootDir, 'public/Hesba-Website-Standalone.html'),
    path.resolve(rootDir, 'public/Hesba-Website-Standalone.html.gz'),
    path.resolve(rootDir, 'dist/Hesba-Official-Website.html'),
    path.resolve(rootDir, 'dist/Hesba-Website-Standalone.html'),
  ];
  for (const p of legacyArtifacts) {
    try {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch {
      // ignore cleanup failures
    }
  }
}

export async function buildPrivateCoreTemplateBin(
  rootDir: string
): Promise<BuiltCoreTemplateResult> {
  scrubLegacyPublicBundleArtifacts(rootDir);

  const erpInputHtml = path.resolve(rootDir, 'erp-core.html');
  if (!fs.existsSync(erpInputHtml)) {
    throw new Error('ملف نقطة دخول النواة erp-core.html غير موجود.');
  }

  const sourceStateBefore = getLatestCoreSourceState(rootDir);
  const privateVaultDir = path.resolve(rootDir, 'private-vault');
  const erpDistDir = path.join(privateVaultDir, 'erp-dist');
  const binPath = path.join(privateVaultDir, 'hesba-core-tpl.bin');
  const metaPath = path.join(privateVaultDir, 'hesba-core-meta.json');
  fs.mkdirSync(privateVaultDir, { recursive: true });

  const prevFlag = process.env.HESBA_BUILDING_ERP_CORE;
  process.env.HESBA_BUILDING_ERP_CORE = '1';
  try {
    await viteBuild({
      configFile: false,
      root: rootDir,
      base: './',
      mode: 'production',
      plugins: [react(), tailwindcss()],
      resolve: {
        alias: {
          '@': rootDir,
        },
      },
      build: {
        outDir: erpDistDir,
        emptyOutDir: true,
        modulePreload: false,
        assetsInlineLimit: 500000,
        rollupOptions: {
          input: erpInputHtml,
        },
      },
      logLevel: 'silent',
    });
  } finally {
    if (prevFlag === undefined) {
      delete process.env.HESBA_BUILDING_ERP_CORE;
    } else {
      process.env.HESBA_BUILDING_ERP_CORE = prevFlag;
    }
  }

  const activePublicKeyHex = resolveActiveLicensePublicKeyHex(rootDir);

  // Inject public verification key and duplicate erp-core.html -> index.html for standalone bundles
  const builtErpHtmlPath = path.join(erpDistDir, 'erp-core.html');
  const nativeIndexHtmlPath = path.join(erpDistDir, 'index.html');
  if (fs.existsSync(builtErpHtmlPath)) {
    let builtHtml = fs.readFileSync(builtErpHtmlPath, 'utf8');
    if (!builtHtml.includes('__HESBA_LICENSE_PUBLIC_KEY__')) {
      builtHtml = builtHtml.replace(
        '</head>',
        `<script>window.__HESBA_LICENSE_PUBLIC_KEY__=${JSON.stringify(activePublicKeyHex)};</script></head>`
      );
      fs.writeFileSync(builtErpHtmlPath, builtHtml, 'utf8');
    }
    fs.copyFileSync(builtErpHtmlPath, nativeIndexHtmlPath);
  }

  // Mirror static PWA/brand icons into erp-dist for standalone PWA bundles
  for (const iconName of [
    'favicon.ico',
    'pwa-192x192.png',
    'pwa-512x512.png',
    'pwa-maskable-512x512.png',
    'apple-touch-icon.png',
  ]) {
    const srcIcon = path.join(rootDir, 'public', iconName);
    const dstIcon = path.join(erpDistDir, iconName);
    if (fs.existsSync(srcIcon)) {
      try {
        fs.copyFileSync(srcIcon, dstIcon);
      } catch {
        // ignore non-fatal icon copy failures
      }
    }
  }

  const assetsDir = path.join(erpDistDir, 'assets');
  if (!fs.existsSync(assetsDir)) {
    throw new Error('تعذر توليد ملفات assets للنواة المحمية داخل private-vault.');
  }

  const files = fs.readdirSync(assetsDir);
  const cssFile = files.find((f) => f.endsWith('.css'));
  const jsFiles = files.filter((f) => f.endsWith('.js'));
  const jsFile = (() => {
    try {
      const builtHtml = fs.readFileSync(
        path.join(erpDistDir, 'erp-core.html'),
        'utf8'
      );
      const match = builtHtml.match(
        /<script[^>]+src="[^"]*\/assets\/([^"?]+\.js)"/
      );
      if (match && jsFiles.includes(match[1])) return match[1];
    } catch {
      // ignore html parse fallback
    }
    return jsFiles.find((f) => f.includes('erp-core')) || jsFiles[0];
  })();

  if (!cssFile || !jsFile) {
    throw new Error('ملفات CSS أو JS المجمّعة للنواة غير مكتملة.');
  }

  const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8');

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

  const publicKeySeedScript = `<script>window.__HESBA_LICENSE_PUBLIC_KEY__=${JSON.stringify(activePublicKeyHex)};</script>`;

  const coreTemplateHtml = [
    '<!doctype html>',
    '<html lang="ar" dir="rtl"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" /><meta name="theme-color" content="#F8FAFD" /><title>حِسبة POS | منظومة الكاشير وإدارة الأعمال</title>',
    '<script>(function(){try{if(localStorage.getItem("hisba_ui_color_mode_v1")==="dark"){document.documentElement.classList.add("dark");}}catch(_e){}})();</script>',
    publicKeySeedScript,
    safeStoragePolyfill,
    `<style>${cssContent}</style></head><body class="bg-[#F8FAFD] dark:bg-[#111418] text-[#191C20] dark:text-[#E3E5EA] font-['IBM_Plex_Sans_Arabic','Cairo',sans-serif] antialiased"><div id="root"></div>`,
    `<script>(async()=>{try{const b=Uint8Array.from(atob("${gzipBase64}"),c=>c.charCodeAt(0));const ds=new DecompressionStream("gzip");const w=ds.writable.getWriter();w.write(b);w.close();const code=await new Response(ds.readable).text();const s=document.createElement("script");s.textContent=code;document.body.appendChild(s);}catch(e){console.error("Decompress error:", e);document.body.innerHTML="<div style=\\"padding:30px;color:#191C20;font-family:sans-serif;text-align:center\\">يرجى فتح الملف باستخدام متصفح حديث (Chrome / Edge)</div>";}})();</script></body></html>`,
  ].join('\n');

  const coreTemplateB64 = Buffer.from(coreTemplateHtml, 'utf8').toString('base64');
  fs.writeFileSync(binPath, coreTemplateB64, 'utf8');

  const binStat = fs.statSync(binPath);
  const coreBundleHash = crypto
    .createHash('sha256')
    .update(coreTemplateB64, 'utf8')
    .digest('hex')
    .slice(0, 16);
  const updatedAtIso = binStat.mtime.toISOString();

  const meta: CoreMetaFile = {
    version: 1,
    coreBundleHash,
    sizeBytes: binStat.size,
    builtAtIso: updatedAtIso,
    builtFromLatestSourceMtimeMs: sourceStateBefore.latestSourceMtimeMs,
    builtFromLatestSourceUpdatedAt: sourceStateBefore.latestSourceUpdatedAt,
    publicKeyHex: activePublicKeyHex,
  };
  fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf8');

  return {
    binPath,
    sizeBytes: binStat.size,
    updatedAtIso,
    coreBundleHash,
    rebuilt: true,
  };
}

export async function ensurePrivateCoreTemplateBuilt(
  rootDir: string,
  options?: { rebuildIfStale?: boolean }
): Promise<BuiltCoreTemplateResult> {
  const rebuildIfStale = options?.rebuildIfStale !== false;
  const inspection = inspectCoreVaultTemplate(rootDir);

  if (inspection.binExists && (!rebuildIfStale || !inspection.isStale)) {
    return {
      binPath: inspection.binPath,
      sizeBytes: inspection.binSizeBytes,
      updatedAtIso:
        inspection.coreBundleUpdatedAt || new Date(inspection.binMtimeMs).toISOString(),
      coreBundleHash:
        inspection.coreBundleHash ||
        computeFileSha256Prefix(inspection.binPath) ||
        '',
      rebuilt: false,
    };
  }

  let buildPromise = pendingCoreBuilds.get(rootDir);
  if (!buildPromise) {
    buildPromise = buildPrivateCoreTemplateBin(rootDir).finally(() => {
      pendingCoreBuilds.delete(rootDir);
    });
    pendingCoreBuilds.set(rootDir, buildPromise);
  }

  return await buildPromise;
}
