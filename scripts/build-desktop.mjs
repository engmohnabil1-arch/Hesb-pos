// Build the desktop payload: one self-contained ESM server + the built SPA, laid out exactly
// the way the server resolves paths at runtime (dist/ and *.html next to the bundle).
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'electron-dist');

const STUB = path.join(ROOT, 'electron', 'dev-stubs.cjs');
const DEV_ONLY = ['vite', 'esbuild', '@tailwindcss/vite', '@vitejs/plugin-react'];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(ROOT, 'server.ts')],
  outfile: path.join(OUT, 'server.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: false,
  // Optional peer of the mail SDK (crypto-payment helper) that is only reached by a code path
  // Hesb never calls; leaving it external keeps the dependency out of the installer.
  external: ['@x402/fetch'],
  logLevel: 'info',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  // Development-only tooling never ships: alias it to a stub that throws if it is ever reached.
  alias: Object.fromEntries(DEV_ONLY.map((name) => [name, STUB])),
  // Some bundled CommonJS dependencies still call require() dynamically; give them a real one.
  // __dirname/__filename are deliberately NOT defined here: the app computes them itself.
  banner: {
    js: [
      "import { createRequire as __hesbaCreateRequire } from 'node:module';",
      'const require = __hesbaCreateRequire(import.meta.url);',
    ].join('\n'),
  },
});

const copyDir = (from, to) => {
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else fs.copyFileSync(src, dst);
  }
};

const cliArgs = process.argv.slice(2);
const parseArg = (name) => {
  const eq = cliArgs.find((a) => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  const idx = cliArgs.indexOf(name);
  return idx >= 0 && cliArgs[idx + 1] ? cliArgs[idx + 1] : '';
};

const explicitDist = parseArg('--distDir') || String(process.env.HESBA_DIST_DIR || '').trim();
const envSector = String(process.env.VITE_SECTOR || '').trim();
const sectorDist = envSector ? path.join(ROOT, 'dist-sectors', envSector) : '';
const DIST = explicitDist
  ? path.resolve(ROOT, explicitDist)
  : sectorDist && fs.existsSync(path.join(sectorDist, 'index.html'))
  ? sectorDist
  : path.join(ROOT, 'dist');

if (!fs.existsSync(path.join(DIST, 'index.html'))) {
  console.error(`[desktop] ${path.relative(ROOT, DIST)}/index.html is missing — run \`bun run build\` or \`bun run build:sector <sector>\` first.`);
  process.exit(1);
}

console.log(`[desktop] packaging SPA assets from: ${path.relative(ROOT, DIST)}`);
copyDir(DIST, path.join(OUT, 'dist'));
// The raw-print helper runs outside the asar, so it ships next to the server bundle.
fs.copyFileSync(path.join(ROOT, 'electron', 'raw-print.ps1'), path.join(OUT, 'raw-print.ps1'));

for (const file of ['index.html', 'app.html', 'erp-core.html', 'owner-drive-sync.html']) {
  const src = path.join(ROOT, file);
  if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, file));
}

const serverBytes = fs.statSync(path.join(OUT, 'server.mjs')).size;
console.log(`[desktop] payload ready: electron-dist/server.mjs (${Math.round(serverBytes / 1024)} KB)`);