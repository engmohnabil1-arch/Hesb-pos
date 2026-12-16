#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VALID_SECTORS = [
  'restaurant_cafe',
  'cafe_only',
  'patisserie_sweets',
  'coffee_mill_only',
  'supermarket',
  'retail_fashion',
  'gym_fitness',
  'electrical_hardware',
  'bookstore_stationary',
  'perfumery',
  'produce_market',
  'beauty_salon',
  'general_commercial',
];

const arg = (process.argv[2] || process.env.VITE_SECTOR || '').trim();

if (!arg || arg === '--help' || arg === '-h') {
  console.log('Usage: node scripts/build-sector.mjs <sector_id | all>');
  console.log('Valid sectors:', VALID_SECTORS.join(', '));
  process.exit(arg ? 0 : 1);
}

const targets = arg === 'all' ? VALID_SECTORS : [arg];

for (const sector of targets) {
  if (!VALID_SECTORS.includes(sector)) {
    console.error(`Unknown sector "${sector}". Valid sectors: ${VALID_SECTORS.join(', ')}`);
    process.exit(1);
  }
}

// BUILD (audit P-01): this loop used to spawn `npx`, which fails two ways:
//   - Windows: `spawnSync('npx.cmd', ...)` returns EINVAL and the build exits 1 before Vite runs;
//   - everywhere: DECISIONS.md D-010 forbids npx/npm in this repo.
// The Vite CLI is resolved from the local install and run with the current Node binary, so no
// package manager is involved and the exact pinned version in bun.lock is the one that builds.
// The repo path contains Arabic characters, spaces and an ampersand, so import.meta.url must go
// through fileURLToPath (URL().pathname alone leaves %-escapes and a broken "&-erp" segment).
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viteBin = path.resolve(repoRoot, 'node_modules', 'vite', 'bin', 'vite.js');

if (!existsSync(viteBin)) {
  console.error(
    `Vite CLI not found at ${viteBin}. Run "bun install" first (DECISIONS.md D-010).`
  );
  process.exit(1);
}

for (const sector of targets) {
  const outDir = path.join('dist-sectors', sector);
  console.log(`\n>>> Building standalone sector bundle: ${sector} -> ${outDir}`);
  const result = spawnSync(process.execPath, [viteBin, 'build', '--outDir', outDir], {
    stdio: 'inherit',
    cwd: repoRoot,
    env: {
      ...process.env,
      VITE_SECTOR: sector,
    },
  });
  if (result.error || result.status !== 0) {
    if (result.error) console.error(`Failed to start Vite for ${sector}:`, result.error);
    process.exit(result.status || 1);
  }
}

console.log('\nCompleted per-sector standalone build(s).');
