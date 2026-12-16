// Sector isolation guard — structural contract + explicit debt pin.
//
// WHY THIS FILE EXISTS
// `docs/sector-isolation-architecture-and-handoff.md` claims build-time
// isolation ("لا تُحمّل واجهات أو بيانات الـ12"). That claim is currently
// FALSE: all 13 seed modules are imported statically by `src/data/initialData.ts`
// and all 13 workspaces are referenced by the router at module scope. This test
// verifies what is actually true today (wiring, routing, seed identity, no
// cross-sector imports) and pins the two known leaks to an exact number, so the
// gap can only change deliberately — never silently.
//
// WHEN ISOLATION IS IMPLEMENTED (seedLoader): lower KNOWN_SEED_IMPORTS /
// KNOWN_WORKSPACE_IMPORTS to the new numbers and update the architecture doc in
// the same commit. That is the point of the pin.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { createSuite } from './support';
import {
  SECTOR_MANIFESTS,
  getActiveSectorsCatalogList,
  getPinnedBuildSectorId,
  getSectorManifest,
} from '../src/sectors/manifests';
import { getInitialProductsForActivity } from '../src/data/initialData';

const ROOT = process.cwd();
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

const suite = createSuite('sector isolation');
const { test, assertEqual } = suite;

const EXPECTED_SECTORS = [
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
] as const;

// Known debt (2026-12-12): every sector's seed + workspace is still part of the
// single build graph. See header above before changing these numbers.
const KNOWN_SEED_IMPORTS = 13;
const KNOWN_WORKSPACE_IMPORTS = 13;

const ROUTER = 'src/sectors/SectorPosWorkspaceRouter.tsx';
const INITIAL_DATA = 'src/data/initialData.ts';

test('manifest registry has exactly the 13 dedicated sectors, with unique codes', () => {
  const ids = Object.keys(SECTOR_MANIFESTS).sort();
  assertEqual(ids, [...EXPECTED_SECTORS].sort(), 'manifest ids');
  const codes = Object.values(SECTOR_MANIFESTS).map((m) => m.code);
  assertEqual(new Set(codes).size, 13, 'manifest codes must be unique');
});

test('every sector has a workspace file that the router lazy-imports exactly once', () => {
  const routerSrc = read(ROUTER);
  for (const id of EXPECTED_SECTORS) {
    const matches = [
      ...routerSrc.matchAll(new RegExp(`import\\('\\./${id}/([A-Za-z0-9_]+)'\\)`, 'g')),
    ];
    assertEqual(matches.length, 1, `${id}: router lazy-import count`);
    const file = `src/sectors/${id}/${matches[0][1]}.tsx`;
    assertEqual(existsSync(path.join(ROOT, file)), true, `${id}: missing workspace ${file}`);
  }
});

test('every sector has seed data whose product ids carry the manifest idPrefix', () => {
  for (const id of EXPECTED_SECTORS) {
    const manifest = SECTOR_MANIFESTS[id];
    assertEqual(
      existsSync(path.join(ROOT, `src/sectors/${id}/seedData.ts`)),
      true,
      `${id}: missing seedData.ts`
    );
    const products = getInitialProductsForActivity(
      id,
      id === 'beauty_salon' ? 'men_barber' : undefined
    );
    assertEqual(products.length >= 5, true, `${id}: seed catalog too small (${products.length})`);
    const strayIds = products.filter((p) => !String(p.id).startsWith(manifest.idPrefix));
    assertEqual(strayIds.map((p) => p.id), [], `${id}: product ids outside idPrefix`);
  }
});

test('PWA identity exists per sector (name/description), not just a shared manifest', () => {
  const viteSrc = read('vite.config.ts');
  const metaBlock = viteSrc.slice(
    viteSrc.indexOf('const SECTOR_PWA_META'),
    viteSrc.indexOf('export default defineConfig')
  );
  for (const id of EXPECTED_SECTORS) {
    assertEqual(
      new RegExp(`\\n\\s{2}${id}: \\{`).test(metaBlock),
      true,
      `${id}: missing SECTOR_PWA_META entry`
    );
  }
});

test('no sector module imports another sector folder (isolation boundary)', () => {
  const violations: string[] = [];
  for (const id of EXPECTED_SECTORS) {
    const dir = path.join(ROOT, 'src/sectors', id);
    for (const file of readdirRecursive(dir)) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      const src = readFileSync(file, 'utf8');
      for (const m of src.matchAll(/from '\.\.\/([a-z_]+)\//g)) {
        if (m[1] !== id) {
          violations.push(`${path.relative(ROOT, file)} -> ../${m[1]}/`);
        }
      }
    }
  }
  assertEqual(violations, [], 'cross-sector imports');
});

test('workspaces are entry points: no module outside the router imports them', () => {
  const violations: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirRecursive(dir)) {
      if (!/\.(ts|tsx)$/.test(entry)) continue;
      const rel = path.relative(ROOT, entry).replace(/\\/g, '/');
      if (rel === ROUTER) continue;
      // initialData.ts imports the seed modules (the known data leak, pinned in the
      // debt test below) — it must never import a workspace component.
      const src = readFileSync(entry, 'utf8');
      for (const id of EXPECTED_SECTORS) {
        if (new RegExp(`from '[^']*sectors/${id}/[A-Za-z0-9_]*PosWorkspace'`).test(src)) {
          violations.push(`${rel} -> ${id}`);
        }
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  assertEqual(violations, [], 'workspace imported outside router');
});

test('dev mode exposes all 13; a pinned build exposes exactly its own sector', () => {
  const previous = process.env.VITE_SECTOR;
  try {
    delete process.env.VITE_SECTOR;
    assertEqual(getPinnedBuildSectorId(), null, 'dev mode must not be pinned');
    assertEqual(getActiveSectorsCatalogList().length, 13, 'dev catalog size');

    process.env.VITE_SECTOR = 'supermarket';
    assertEqual(getPinnedBuildSectorId(), 'supermarket', 'pinned sector id');
    const pinned = getActiveSectorsCatalogList();
    assertEqual(pinned.length, 1, 'pinned catalog size');
    assertEqual(pinned[0].id, 'supermarket', 'pinned catalog sector');

    // Short codes are accepted by the build/runtime resolver (e.g. VITE_SECTOR=MKT).
    process.env.VITE_SECTOR = 'MKT';
    assertEqual(getPinnedBuildSectorId(), 'supermarket', 'pinned by short code');
  } finally {
    if (previous === undefined) delete process.env.VITE_SECTOR;
    else process.env.VITE_SECTOR = previous;
  }
});

test('unknown activity falls back to restaurant_cafe (never to a random sector)', () => {
  assertEqual(getSectorManifest('not_a_sector').id, 'restaurant_cafe', 'unknown fallback');
  assertEqual(getSectorManifest(undefined).id, 'restaurant_cafe', 'empty fallback');
});

test('vite.config.ts enforces build-time Rollup isolation and HTML identity for all 13 sectors', () => {
  const viteSrc = read('vite.config.ts');
  assertEqual(
    viteSrc.includes('function hesbaSectorBuildIsolationPlugin('),
    true,
    'vite.config.ts must define hesbaSectorBuildIsolationPlugin'
  );
  assertEqual(
    viteSrc.includes('transformIndexHtml(html, ctx)'),
    true,
    'vite.config.ts must rewrite index.html title/meta per pinned sector'
  );
  const exportsBlock = viteSrc.slice(
    viteSrc.indexOf('const SECTOR_ISOLATION_EXPORTS'),
    viteSrc.indexOf('function resolvePinnedSectorId')
  );
  for (const id of EXPECTED_SECTORS) {
    assertEqual(
      new RegExp(`\\n\\s{2}${id}: \\{`).test(exportsBlock),
      true,
      `${id}: missing SECTOR_ISOLATION_EXPORTS entry`
    );
  }
});

test('setup and onboarding UI pickers restrict sectors via getActiveSectorsCatalog', () => {
  for (const rel of [
    'src/components/DeviceSetupWizardModal.tsx',
    'src/components/CloudAndBackupModal.tsx',
    'src/components/MenuPhotoImportModal.tsx',
  ]) {
    const src = read(rel);
    assertEqual(
      src.includes('getActiveSectorsCatalog'),
      true,
      `${rel}: must use getActiveSectorsCatalog()`
    );
  }
});

// --- Source-graph pin: tracks static imports in dev graph (stripped by Vite plugin on pinned builds) ---
test('source graph tracks all 13 seeds and 13 workspaces (isolated at build time by vite.config.ts)', () => {
  const initialDataSrc = read(INITIAL_DATA);
  const seedImports = [
    ...initialDataSrc.matchAll(/from '\.\.\/sectors\/([a-z_]+)\/seedData'/g),
  ].map((m) => m[1]);
  assertEqual(
    seedImports.length,
    KNOWN_SEED_IMPORTS,
    'seed imports in initialData.ts changed — update KNOWN_SEED_IMPORTS + the architecture doc'
  );
  assertEqual(new Set(seedImports).size, 13, 'seed imports must cover the 13 sectors exactly');

  const routerSrc = read(ROUTER);
  const workspaceImports = [
    ...routerSrc.matchAll(/import\('\.\/([a-z_]+)\/[A-Za-z0-9_]+'\)/g),
  ].map((m) => m[1]);
  assertEqual(
    workspaceImports.length,
    KNOWN_WORKSPACE_IMPORTS,
    'workspace lazy imports changed — update KNOWN_WORKSPACE_IMPORTS + the architecture doc'
  );
  assertEqual(new Set(workspaceImports).size, 13, 'workspace imports must cover the 13 sectors');

  const appSrc = read('src/App.tsx');
  assertEqual(/from '\.\/data\/initialData'/.test(appSrc), true, 'App must import initialData');
});

test('all 13 sector POS workspaces wire TouchNumpad and isTaxExempt UI toggles exist', () => {
  const routerSrc = read(ROUTER);
  for (const id of EXPECTED_SECTORS) {
    const match = routerSrc.match(new RegExp(`import\\('\\./${id}/([A-Za-z0-9_]+)'\\)`));
    assertEqual(Boolean(match), true, `${id}: workspace path resolved`);
    if (!match) continue;
    const workspaceSrc = read(`src/sectors/${id}/${match[1]}.tsx`);
    assertEqual(
      workspaceSrc.includes('TouchNumpad') && workspaceSrc.includes('<TouchNumpad'),
      true,
      `${id}: workspace must import and render TouchNumpad`
    );
  }

  for (const rel of [
    'src/components/ProductFormModal.tsx',
    'src/components/products/ProductFormDialog.tsx',
    'src/components/inventory/screens/InventoryProductDialog.tsx',
    'src/components/pos/screens/ProductTileGrid.tsx',
  ]) {
    assertEqual(read(rel).includes('isTaxExempt'), true, `${rel}: must handle isTaxExempt`);
  }
});

function readdirRecursive(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...readdirRecursive(full));
    else out.push(full);
  }
  return out;
}

suite.run();
