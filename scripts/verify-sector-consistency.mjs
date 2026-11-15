#!/usr/bin/env node
/**
 * Sector consistency gate.
 *
 * The product is sold as "one engine, 12 commercial sectors". That promise is
 * only true while every sector is wired through every layer. A sector that
 * exists in the licence engine but has no design tokens, or no entry in the
 * standalone builder catalog, silently falls back to another sector's
 * colours or cannot be selected at all.
 *
 * This script fails the build when a sector is missing from any layer.
 *
 * Usage: node scripts/verify-sector-consistency.mjs [repoRoot]
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.argv[2] || '.');

function read(rel) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) return '';
  return fs.readFileSync(full, 'utf8');
}

const types = read('src/types/index.ts');
const css = read('src/index.css');
const keygen = read('src/utils/standaloneKeygenBuilder.ts');
const licence = read('src/utils/licenseManager.ts');
const luxury = read('src/utils/sectorLuxuryTheme.ts');

const modeBlock = types.match(/export type BusinessActivityMode\s*=\s*([\s\S]*?);/);
if (!modeBlock) {
  console.error('[verify:sectors] could not parse BusinessActivityMode from src/types/index.ts');
  process.exit(1);
}
const modes = [...modeBlock[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);

// The two non-commercial modes are aliases, not sectors of their own:
// - both              -> restaurant + salon, resolved through the activity class
// - general_commercial-> a sub-activity hub, covered by GeneralCommercialHub
const NON_COMMERCIAL = new Set(['both', 'general_commercial']);

const cssSectors = new Set([...css.matchAll(/\.activity-([a-z_]+)/g)].map((m) => m[1]));
const catalogSectors = new Set(
  [...keygen.matchAll(/\{\s*id:\s*'(\w+)'\s*,\s*code:/g)].map((m) => m[1])
);
const licenceBlock = licence.match(
  /export const ACTIVITY_LICENSE_CODES[^=]*=\s*\{([\s\S]*?)\n\};/
);
const licenceSectors = new Set(
  licenceBlock ? [...licenceBlock[1].matchAll(/(\w+):\s*'/g)].map((m) => m[1]) : []
);
const luxurySectors = new Set(
  [...luxury.matchAll(/activityMode:\s*'(\w+)'/g)].map((m) => m[1])
);

const layers = [
  { name: 'design tokens (.activity-*)', set: cssSectors },
  { name: 'standalone builder catalog', set: catalogSectors },
  { name: 'licence engine codes', set: licenceSectors },
  { name: 'sector luxury theme', set: luxurySectors },
];

const problems = [];
for (const mode of modes) {
  if (NON_COMMERCIAL.has(mode)) continue;
  for (const layer of layers) {
    if (!layer.set.has(mode)) {
      problems.push(`${mode}: missing from ${layer.name}`);
    }
  }
}

if (problems.length > 0) {
  console.error('\n[verify:sectors] FAILED - sectors are not consistent across the layers:\n');
  for (const p of problems) console.error(`  - ${p}`);
  console.error('\nA sector that is missing from one layer is a sector that cannot be sold.');
  process.exit(1);
}

const commercial = modes.filter((m) => !NON_COMMERCIAL.has(m));
console.log(
  `[verify:sectors] OK - ${commercial.length} commercial sectors are wired through ${layers.length} layers ` +
    `(${modes.length} activity modes in total).`
);
