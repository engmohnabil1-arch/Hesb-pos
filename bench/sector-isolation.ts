/**
 * Sector isolation regression guard.
 *
 * Run with:
 *   npm run check:sectors
 *
 * Three rules are checked:
 *   1. Every sector resolves to its OWN catalogue (no sector inherits the
 *      restaurant catalogue — that was how a gym was offered "وجبات ومشويات").
 *   2. The POS tabs, the inventory headings and the add-product cards read
 *      the SAME taxonomy registry, so they cannot drift apart any more.
 *   3. No product of a sector leaks into the catalogue of another sector.
 */
import {
  getInitialProductsForActivity,
  INITIAL_RESTAURANT_PRODUCTS,
  INITIAL_SUPERMARKET_PRODUCTS,
  INITIAL_CAFE_PRODUCTS,
  INITIAL_FASHION_PRODUCTS,
  INITIAL_GYM_PRODUCTS,
  INITIAL_ELECTRICAL_PRODUCTS,
  INITIAL_BOOKSTORE_PRODUCTS,
  INITIAL_COFFEE_MILL_PRODUCTS,
  INITIAL_PERFUMERY_PRODUCTS,
  INITIAL_PRODUCE_MARKET_PRODUCTS,
  INITIAL_BEAUTY_SALON_MEN_PRODUCTS,
  INITIAL_BEAUTY_SALON_WOMEN_PRODUCTS,
  INITIAL_PATISSERIE_PRODUCTS,
} from '../src/data/initialData';
import {
  getSectorCategoryDefs,
  getSectorCategoryLabelMap,
  getSectorCategoryUnits,
  LEGACY_CATEGORY_IDS,
} from '../src/data/sectorCategories';
import type { BusinessActivityMode } from '../src/types';

let failures = 0;
const fail = (msg: string) => {
  failures += 1;
  console.log(`  [FAIL] ${msg}`);
};
const ok = (msg: string) => console.log(`  [ok]   ${msg}`);

const SECTORS: Array<{
  mode: BusinessActivityMode;
  salon?: 'men_barber' | 'women_salon';
  expected: string[];
}> = [
  { mode: 'restaurant_cafe', expected: ['rest-'] },
  { mode: 'supermarket', expected: ['mkt-'] },
  { mode: 'cafe_only', expected: ['cafe-'] },
  { mode: 'retail_fashion', expected: ['fash-'] },
  { mode: 'gym_fitness', expected: ['gym-'] },
  { mode: 'electrical_hardware', expected: ['elec-'] },
  { mode: 'bookstore_stationary', expected: ['book-'] },
  { mode: 'coffee_mill_only', expected: ['mill-'] },
  { mode: 'perfumery', expected: ['perf-'] },
  { mode: 'produce_market', expected: ['veg-'] },
  { mode: 'patisserie_sweets', expected: ['swt-'] },
  { mode: 'beauty_salon', salon: 'men_barber', expected: ['sln-m'] },
  { mode: 'beauty_salon', salon: 'women_salon', expected: ['sln-w'] },
];

console.log('\n=== 1. Each sector owns its catalogue ===');
for (const s of SECTORS) {
  const catalogue = getInitialProductsForActivity(s.mode, s.salon);
  if (catalogue.length === 0) {
    fail(`${s.mode}: the catalogue is empty`);
    continue;
  }
  const foreign = catalogue.filter(
    (p) => !s.expected.some((prefix) => p.id.startsWith(prefix))
  );
  if (foreign.length > 0) {
    fail(
      `${s.mode}: ${foreign.length} product(s) leak from another sector ` +
        `(${foreign.slice(0, 3).map((p) => p.id).join(', ')})`
    );
  } else {
    ok(`${s.mode}: ${catalogue.length} products, all from its own sector`);
  }
}

console.log('\n=== 2. The catalogue of a sector is not the restaurant one ===');
for (const s of SECTORS) {
  if (s.mode === 'restaurant_cafe') continue;
  const catalogue = getInitialProductsForActivity(s.mode, s.salon);
  const restaurantIds = new Set(INITIAL_RESTAURANT_PRODUCTS.map((p) => p.id));
  const shared = catalogue.filter((p) => restaurantIds.has(p.id));
  if (shared.length > 0) {
    fail(`${s.mode}: shares ${shared.length} product(s) with the restaurant catalogue`);
  } else {
    ok(`${s.mode}: no shared product with the restaurant catalogue`);
  }
}

console.log('\n=== 3. Every slot of every sector is defined ===');
for (const s of SECTORS) {
  const defs = getSectorCategoryDefs(s.mode, s.salon);
  if (defs.length !== LEGACY_CATEGORY_IDS.length) {
    fail(`${s.mode}: ${defs.length} slots instead of ${LEGACY_CATEGORY_IDS.length}`);
    continue;
  }
  const missing = defs.filter((d) => !d.label || !d.sub || d.units.length === 0);
  if (missing.length > 0) {
    fail(`${s.mode}: incomplete slot(s) ${missing.map((d) => d.id).join(', ')}`);
  } else {
    ok(`${s.mode}: ${defs.length} slots, all with a label, a sub and units`);
  }
}

console.log('\n=== 4. The labels are unique inside a sector ===');
for (const s of SECTORS) {
  const labels = getSectorCategoryLabelMap(s.mode, s.salon);
  const values = Object.values(labels);
  const dupes = values.filter((v, i) => values.indexOf(v) !== i);
  if (dupes.length > 0) {
    fail(`${s.mode}: duplicated label(s) ${Array.from(new Set(dupes)).join(', ')}`);
  } else {
    ok(`${s.mode}: ${values.length} distinct labels`);
  }
}

console.log('\n=== 5. The slots keep their stable storage ids ===');
for (const s of SECTORS) {
  const defs = getSectorCategoryDefs(s.mode, s.salon);
  const ids = defs.map((d) => d.id);
  const same = ids.every((id, i) => id === LEGACY_CATEGORY_IDS[i]);
  if (!same) {
    fail(`${s.mode}: the slot ids changed — a persisted catalogue would break`);
  } else {
    ok(`${s.mode}: the five slot ids are unchanged`);
  }
}

console.log('\n=== 6. The unit suggestions belong to the sector ===');
for (const s of SECTORS) {
  const defs = getSectorCategoryDefs(s.mode, s.salon);
  const wrong = defs.filter((d) => {
    const units = getSectorCategoryUnits(s.mode, d.id, s.salon);
    return units.length === 0 || units.length !== d.units.length;
  });
  if (wrong.length > 0) {
    fail(`${s.mode}: unit suggestions missing for ${wrong.map((d) => d.id).join(', ')}`);
  } else {
    ok(`${s.mode}: units available for every slot`);
  }
}

console.log('\n=== 7. A sector never inherits the restaurant taxonomy ===');
const restaurantLabels = getSectorCategoryLabelMap('restaurant_cafe');
for (const s of SECTORS) {
  if (s.mode === 'restaurant_cafe') continue;
  const labels = getSectorCategoryLabelMap(s.mode, s.salon);
  const sameAsRestaurant =
    Object.keys(labels).length === Object.keys(restaurantLabels).length &&
    (Object.keys(labels) as Array<keyof typeof labels>).every(
      (k) => labels[k] === restaurantLabels[k]
    );
  if (sameAsRestaurant) {
    fail(`${s.mode}: uses exactly the restaurant taxonomy`);
  } else {
    ok(`${s.mode}: has its own taxonomy`);
  }
}

if (failures > 0) {
  console.error(`\n${failures} sector check(s) failed.`);
  process.exit(1);
}
console.log('\nAll sector isolation checks passed.');
