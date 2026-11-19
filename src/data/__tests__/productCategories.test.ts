import { describe, it, expect } from 'vitest';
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
} from '../productCategories';

const here = dirname(fileURLToPath(import.meta.url));
const seedSource = readFileSync(resolve(here, '../initialData.ts'), 'utf8');
const productBlocks = [
  ...seedSource.matchAll(
    /export const (INITIAL_[A-Z_]*PRODUCTS)[^=]*=\s*\{?[\s\S]*?\n\];/g
  ),
].map((m) => m[0]);
const seedCategories = productBlocks.flatMap((b) =>
  [...b.matchAll(/category:\s*'([^']+)'/g)].map((m) => m[1])
);

describe('the registry', () => {
  it('has a grid for every sector', () => {
    expect(Object.keys(SECTOR_CATEGORY_GRIDS).length).toBeGreaterThanOrEqual(12);
  });

  it('has a default grid', () => {
    expect(DEFAULT_GRID.length).toBeGreaterThan(0);
  });

  it('never repeats an id inside a grid', () => {
    for (const [sector, grid] of Object.entries(SECTOR_CATEGORY_GRIDS)) {
      const ids = grid.map((c) => c.id);
      expect(new Set(ids).size, sector).toBe(ids.length);
    }
  });

  it('gives every category an Arabic label and a unit', () => {
    for (const [sector, grid] of Object.entries(SECTOR_CATEGORY_GRIDS)) {
      for (const c of grid) {
        expect(c.labelAr.trim().length, `${sector}/${c.id}`).toBeGreaterThan(0);
        expect(c.units.length, `${sector}/${c.id}`).toBeGreaterThan(0);
        expect(c.emoji.length, `${sector}/${c.id}`).toBeGreaterThan(0);
      }
    }
  });
});

describe('the seed data', () => {
  it('uses only categories the registry knows', () => {
    const unknown = seedCategories.filter((c) => !findCategory(c));
    expect([...new Set(unknown)]).toEqual([]);
  });

  it('spans many categories', () => {
    expect(new Set(seedCategories).size).toBeGreaterThan(20);
  });

  it('resolves every seeded category to a label', () => {
    for (const c of new Set(seedCategories)) {
      expect(categoryLabelAr(c), c).toBeTruthy();
    }
  });
});

describe('the legacy coffee ids', () => {
  it('survive only in the coffee sectors', () => {
    const sectors = Object.entries(SECTOR_CATEGORY_GRIDS)
      .filter(([, grid]) => grid.some((c) => COFFEE_SLOT_IDS.includes(c.id as never)))
      .map(([sector]) => sector);
    expect(sectors.length).toBeGreaterThan(0);
    for (const sector of sectors) {
      expect(sector, sector).toMatch(/cafe|coffee/);
    }
  });

  it('all stay in the cafe grid the POS reads', () => {
    const cafe = categoriesForSector('cafe_only');
    for (const id of COFFEE_SLOT_IDS) {
      expect(cafe.some((c) => c.id === id), id).toBe(true);
    }
  });
});

describe('the normalisation', () => {
  it('gives every sector a valid default category', () => {
    for (const sector of Object.keys(SECTOR_CATEGORY_GRIDS)) {
      const fallback = defaultCategoryForSector(sector);
      expect(findCategory(fallback), sector).not.toBeNull();
    }
  });

  it('maps a legacy id onto a real category of the sector', () => {
    for (const sector of Object.keys(SECTOR_CATEGORY_GRIDS)) {
      const migrated = normalizeCategoryId(sector, 'specialty_beans');
      expect(findCategory(migrated), sector).not.toBeNull();
    }
  });

  it('leaves a known id alone', () => {
    const known = SECTOR_CATEGORY_GRIDS.supermarket[0].id;
    expect(normalizeCategoryId('supermarket', known)).toBe(known);
  });
});
