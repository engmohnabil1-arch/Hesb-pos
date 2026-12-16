// Build all 13 per-sector desktop installers sequentially.
// Pipeline per sector (existing project tooling only):
//   1) node scripts/build-sector.mjs <sector>          -> dist-sectors/<sector>
//   2) node scripts/build-desktop.mjs                  -> electron-dist/ (uses HESBA_DIST_DIR)
//   3) electron-builder --win --x64 --config.directories.output=release-sectors/<sector>
// Each sector gets its own output folder so installers never overwrite each other.
// Usage: bun scripts/build-all-sectors.mjs [--sectors=a,b,c] [--skip-web]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VALID_SECTORS = [
  'restaurant_cafe', 'cafe_only', 'patisserie_sweets', 'coffee_mill_only',
  'supermarket', 'retail_fashion', 'gym_fitness', 'electrical_hardware',
  'bookstore_stationary', 'perfumery', 'produce_market', 'beauty_salon',
  'general_commercial',
];

const args = process.argv.slice(2);
const sectorsArg = args.find((a) => a.startsWith('--sectors='));
const skipWeb = args.includes('--skip-web');
const targets = sectorsArg
  ? sectorsArg.slice('--sectors='.length).split(',').map((s) => s.trim()).filter(Boolean)
  : VALID_SECTORS;
for (const s of targets) {
  if (!VALID_SECTORS.includes(s)) { console.error('Unknown sector: ' + s); process.exit(1); }
}

const builderBin = path.join(ROOT, 'node_modules', 'electron-builder', 'out', 'cli', 'cli.js');
const electronDist = path.join(ROOT, 'electron-dist');
const winDir = path.join(ROOT, 'release-sectors');
fs.mkdirSync(winDir, { recursive: true });

function run(label, cmd, cmdArgs, env) {
  console.log('\n>>> [' + label + '] ' + cmd + ' ' + cmdArgs.join(' '));
  // shell:false on Windows: passing the Arabic/& repo path through cmd.exe quoting corrupts it
  // and truncates at '&'. All commands here are single executables, so no shell is needed.
  const r = spawnSync(cmd, cmdArgs, {
    stdio: 'inherit', cwd: ROOT, shell: false,
    env: { ...process.env, ...(env || {}) },
  });
  if (r.error) { console.error('FAILED to start ' + label + ':', r.error); process.exit(1); }
  if (r.status !== 0) { console.error('FAILED ' + label + ' exit=' + r.status); process.exit(r.status || 1); }
}

for (const sector of targets) {
  const sectorDist = path.join('dist-sectors', sector);
  const outRel = path.join('release-sectors', sector);
  if (!skipWeb || !fs.existsSync(path.join(ROOT, sectorDist, 'index.html'))) {
    run(sector + ' web', process.execPath, ['scripts/build-sector.mjs', sector]);
  }
  // build-desktop.mjs honours HESBA_DIST_DIR (relative to repo root)
  run(sector + ' payload', process.execPath, ['scripts/build-desktop.mjs'], { HESBA_DIST_DIR: sectorDist });
  if (!fs.existsSync(path.join(electronDist, 'server.mjs'))) {
    console.error('electron-dist/server.mjs missing after payload build for ' + sector);
    process.exit(1);
  }
  run(sector + ' installer', process.execPath, [
    builderBin, '--win', '--x64', '--config.directories.output=' + outRel,
  ]);
  const outAbs = path.join(ROOT, outRel);
  const files = fs.readdirSync(outAbs).filter((f) => f.endsWith('.exe'));
  for (const f of files) {
    const st = fs.statSync(path.join(outAbs, f));
    console.log('SECTOR_DONE ' + sector + ' | ' + f + ' | ' + st.size + ' bytes');
  }
  if (files.length === 0) { console.error('No .exe produced for ' + sector); process.exit(1); }
  // The unpacked app dir is ~250MB per sector and pure build residue once installers exist;
  // removing it keeps 13 sectors from exhausting the disk.
  fs.rmSync(path.join(outAbs, 'win-unpacked'), { recursive: true, force: true });
}
console.log('\nALL_SECTORS_DONE ' + targets.length);
