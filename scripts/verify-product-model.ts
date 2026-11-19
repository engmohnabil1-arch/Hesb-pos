#!/usr/bin/env tsx
/**
 * Product model gate.
 *
 * The product model used to carry a CLOSED union of five coffee categories
 * that every sector reused as generic slots. This gate proves the registry
 * is the single source of truth:
 *
 *   1. every sector grid resolves;
 *   2. every seed product carries a category the registry knows;
 *   3. the legacy coffee ids survive only where the POS needs them;
 *   4. no seed product still carries an unknown category.
 */
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SECTOR_CATEGORY_GRIDS,
  DEFAULT_GRID,
  findCategory,
  categoryLabelAr,
  normalizeCategoryId,
  categoriesForSector,
  defaultCategoryForSector,
  COFFEE_SLOT_IDS,
} from '../src/data/productCategories';

let passed = 0;
let failed = 0;
const check = (ok: boolean, label: string, detail = '') => {
  if (ok) { passed++; console.log(`  PASS  ${label}`); }
  else { failed++; console.error(`  FAIL  ${label}${detail ? ` — ${detail}` : ''}`); }
};

// The seed module imports images, so plain node cannot load it. The
// product blocks are read out of the source instead. Only the
// INITIAL_*_PRODUCTS blocks count: expenses and recipes carry a
// `category` field of their own that is NOT a product category id.
const here = dirname(fileURLToPath(import.meta.url));
const seedSource = readFileSync(resolve(here, '../src/data/initialData.ts'), 'utf8');
const productBlocks = [...seedSource.matchAll(
  /export const (INITIAL_[A-Z_]*PRODUCTS)[^=]*=\s*\{?[\s\S]*?\n\];/g
)].map((m) => m[0]);
const SEED_CATEGORIES: string[] = productBlocks.flatMap(
  (b) => [...b.matchAll(/category:\s*'([^']+)'/g)].map((m) => m[1]));
const SEED_COUNT = productBlocks.reduce(
  (n, b) => n + (b.match(/\bid:\s*'/g) || []).length, 0);
const BLOCK_NAMES = [...seedSource.matchAll(/export const (INITIAL_[A-Z_]*PRODUCTS)/g)].map((m) => m[1]);

console.log('\n=== product model gate ===\n');

console.log('[1/5] the registry');
const gridCount = Object.keys(SECTOR_CATEGORY_GRIDS).length;
check(gridCount >= 12, 'every sector has a grid', `${gridCount} grids`);
check(Array.isArray(DEFAULT_GRID) && DEFAULT_GRID.length > 0, 'there is a default grid');

let defCount = 0;
let dupes = 0;
let missingLabel = 0;
let missingUnits = 0;
for (const [sector, grid] of Object.entries(SECTOR_CATEGORY_GRIDS)) {
  const inGrid = new Set<string>();
  for (const c of grid) {
    defCount++;
    if (inGrid.has(c.id)) dupes++;
    inGrid.add(c.id);
    if (!c.labelAr || !c.labelAr.trim()) missingLabel++;
    if (!c.units || c.units.length === 0) missingUnits++;
  }
}
check(dupes === 0, 'no category id is used twice inside a grid', `${dupes} duplicates`);
check(missingUnits === 0, 'every category has a measurement unit', `${missingUnits} missing`);
check(defCount >= 60, 'the registry is complete', `${defCount} category definitions`);
check(missingLabel === 0, 'every category has an Arabic label', `${missingLabel} missing`);

console.log('\n[2/5] the seed data');
const unknown = SEED_CATEGORIES.filter((c) => !findCategory(c));
check(unknown.length === 0, 'every seed product carries a known category',
  [...new Set(unknown)].slice(0, 5).join(', '));
const seedCategories = new Set(SEED_CATEGORIES);
check(seedCategories.size > 20, 'the seed data spans many categories', `${seedCategories.size} categories`);
check(SEED_COUNT > 80, 'the seed data is a full catalogue', `${SEED_COUNT} products`);
check(BLOCK_NAMES.length >= 7, 'every sector ships a seed catalogue', BLOCK_NAMES.join(', '));
const missingSeedLabel = [...seedCategories].filter((c) => !categoryLabelAr(c));
check(missingSeedLabel.length === 0, 'every seeded category resolves to a label',
  missingSeedLabel.slice(0, 5).join(', '));

console.log('\n[3/5] the legacy coffee ids');
// The cafe still uses the five original slots because the cart renders the
// coffee customisation panels (sugar, ice, grind) from them. No other
// sector may borrow them.
const coffeeSectors = Object.entries(SECTOR_CATEGORY_GRIDS)
  .filter(([, grid]) => grid.some((c) => COFFEE_SLOT_IDS.includes(c.id as never)))
  .map(([sector]) => sector);
check(coffeeSectors.length > 0, 'a sector still keeps the coffee slots the cart needs',
  coffeeSectors.join(', '));
check(coffeeSectors.every((s) => /cafe|coffee|both/.test(s)),
  'only the coffee sectors use the coffee ids', coffeeSectors.join(', '));
const cafeGrid = categoriesForSector('cafe_only');
check(COFFEE_SLOT_IDS.every((id) => cafeGrid.some((c) => c.id === id)),
  'the cafe grid still carries all five coffee slots');

console.log('\n[4/5] the normalisation');
for (const sector of Object.keys(SECTOR_CATEGORY_GRIDS)) {
  const fallback = defaultCategoryForSector(sector);
  check(!!fallback && !!findCategory(fallback), `${sector} has a valid default category`, fallback);
  const migrated = normalizeCategoryId(sector, 'specialty_beans');
  check(!!findCategory(migrated), `${sector} maps a legacy id onto a real category`, migrated);
}

console.log('\n[5/5] the type');
const types = readFileSync(resolve(here, '../src/types/index.ts'), 'utf8');
check(/category:\s*string/.test(types), 'Product.category is an open string, not a closed union');
check(!/category:\s*'specialty_beans'\s*\|/.test(types), 'the closed coffee union is gone');

console.log(`\n${failed ? '✗ FAILED' : '✓ PASSED'} — ${passed}/${passed + failed} checks\n`);
process.exit(failed ? 1 : 0);
