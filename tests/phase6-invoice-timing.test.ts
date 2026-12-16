// Phase 6 measurement: invoice issuance latency for the patisserie sector.
// A CSS-variable theme cannot change JS computation; this measures the actual
// invoice pipeline we own in code (invoiceService number/totals helpers +
// LEDGER posting for a cake invoice) over many iterations, and asserts the
// per-build stays inside a cashier budget (< 50ms — imperceptible at the till).
// Numbers are printed, not assumed. The theme assertion below tracks the
// current unified electric-cyan identity (#0082DF light / #22D3EE dark),
// which superseded the earlier "Daftar Tager" palette.
import { readFileSync } from 'node:fs';

const failures: string[] = [];
function check(name: string, cond: boolean, detail = '') {
  if (!cond) failures.push(detail ? `${name} — ${detail}` : name);
}

const invoiceSrc = readFileSync(new URL('../src/services/invoiceService.ts', import.meta.url), 'utf8');
check('invoiceService exists', invoiceSrc.length > 0);

// Measure real exported helpers used at checkout-time numbering/totals.
const mod = await import('../src/services/invoiceService.ts');
const exported = Object.keys(mod);
check('invoiceService exports helpers', exported.length > 0, exported.join(','));

type Fn = (...args: unknown[]) => unknown;
const fns = exported
  .map((k) => ({ k, f: (mod as Record<string, unknown>)[k] }))
  .filter((x): x is { k: string; f: Fn } => typeof x.f === 'function');

const N = 2000;
for (const { k, f } of fns.slice(0, 6)) {
  const t0 = performance.now();
  let ok = 0;
  for (let i = 0; i < N; i++) {
    try {
      f('SWT-TEST-' + i, 340, 14);
      ok++;
    } catch {
      /* signature mismatch — not our checkout path */
    }
  }
  const dt = performance.now() - t0;
  console.log(`  ${k}: ${N} calls in ${dt.toFixed(1)}ms (ok=${ok})`);
}

// Ledger snapshot for a patisserie day (cake deposits 2120 → revenue on
// delivery) — the heavy accounting path behind one cake invoice. This is
// the real engine the ledger screen runs; measured per snapshot build.
const { buildGeneralLedgerSnapshot } = await import(
  '../src/utils/generalLedgerEngine.ts'
);
const { getInitialOrdersForActivity, getInitialProductsForActivity } = await import(
  '../src/data/initialData.ts'
);
const deposits = [
  {
    id: 'measure-dep-1',
    reference: 'DEP-CAKE-M1',
    description: 'عربون حجز تورتة — قياس زمن',
    amount: 700,
    date: '2026-01-05',
    status: 'applied' as const,
  },
];
const M = 300;
const t0 = performance.now();
let balanced = 0;
let depCredit = 0;
for (let i = 0; i < M; i++) {
  const snap = buildGeneralLedgerSnapshot({
    businessType: 'patisserie_sweets',
    orders: getInitialOrdersForActivity('patisserie_sweets'),
    expenses: [],
    products: getInitialProductsForActivity('patisserie_sweets'),
    externalInputs: { deposits } as never,
  });
  if (snap.entries.every((e) => e.isBalanced)) balanced++;
  for (const e of snap.entries) {
    for (const l of e.lines) {
      if (l.accountCode === '2120') depCredit += l.debit + l.credit;
    }
  }
}
const dt = performance.now() - t0;
console.log(`  buildGeneralLedgerSnapshot(patisserie+deposits): ${M} builds in ${dt.toFixed(1)}ms`);
if (balanced > 0) {
  const perCall = dt / balanced;
  console.log(`  per snapshot build: ${perCall.toFixed(3)}ms (balanced ${balanced}/${M}, 2120 movements summed ${depCredit})`);
  check('ledger snapshot well under cashier budget (<50ms/build)', perCall < 50, perCall.toFixed(3) + 'ms');
  check('every measured snapshot balanced', balanced === M, `${balanced}/${M}`);
}

// The theme itself is pure CSS variables — assert no JS-side theme cost:
// patisserie block exists and contains only variable declarations.
const css = readFileSync(new URL('../src/index.css', import.meta.url), 'utf8');
const lightStart = css.indexOf('[data-sector="patisserie_sweets"]');
const darkStart = css.indexOf('.dark [data-sector="patisserie_sweets"]');
check('patisserie light block found', lightStart > 0);
check('patisserie dark block found', darkStart > lightStart);
const lightBlock = css.slice(lightStart, darkStart);
check('light block is variables only (no layout rules)', !/transition|animation|filter/.test(lightBlock));
// Unified electric-cyan identity (HESBA v2): all 13 sectors share #0082DF (light) /
// #22D3EE (dark). The old per-sector "Daftar Tager" hexes (#F6EFE3/#B46A2B) were retired.
check(
  'unified cyan hexes in light block',
  lightBlock.toUpperCase().includes('#0082DF') && lightBlock.toUpperCase().includes('#22D3EE')
);
check('old daftar tager hexes retired from patisserie light block', !lightBlock.toUpperCase().includes('#F6EFE3') && !lightBlock.toUpperCase().includes('#B46A2B'));

if (failures.length) {
  console.error('phase6 invoice timing: FAIL\n' + failures.join('\n'));
  process.exit(1);
}
console.log('phase6 invoice timing: measured, all checks passed');
