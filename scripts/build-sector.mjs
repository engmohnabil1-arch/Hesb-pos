#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import path from 'node:path';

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

for (const sector of targets) {
  const outDir = path.join('dist-sectors', sector);
  console.log(`\n>>> Building standalone sector bundle: ${sector} -> ${outDir}`);
  const result = spawnSync(
    process.platform === 'win32' ? 'npx.cmd' : 'npx',
    ['vite', 'build', '--outDir', outDir],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        VITE_SECTOR: sector,
      },
    }
  );
  if (result.status !== 0) {
    process.exit(result.status || 1);
  }
}

console.log('\nCompleted per-sector standalone build(s).');
