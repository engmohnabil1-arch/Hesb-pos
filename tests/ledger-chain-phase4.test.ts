// Phase 4 batch-2 guard: writer-screen -> stored key -> ledger chain.
// Replays the EXACT row shapes the three screens write (patisserie deposits,
// gym deferred subscriptions, salon commissions) through the same scoped keys
// the General Ledger screen reads, then asserts the journal postings.
import { ALL_12_SECTORS_CATALOG } from '../src/data/sectorsCatalog.ts';
import {
  getInitialOrdersForActivity,
  getInitialProductsForActivity,
} from '../src/data/initialData.ts';
import { buildGeneralLedgerSnapshot } from '../src/utils/generalLedgerEngine.ts';
import { getSectorScopedHubStorageKey } from '../src/utils/sectorHubSync.ts';

const failures: string[] = [];
function expect(cond: boolean, msg: string) {
  if (!cond) failures.push(msg);
}

// --- Storage key contract (writer screens and ledger screen must agree) ---
const depKey = getSectorScopedHubStorageKey('hisba_customer_deposits_v1', 'patisserie_sweets');
const subKey = getSectorScopedHubStorageKey('hisba_deferred_subscriptions_v1', 'gym_fitness');
const comKey = getSectorScopedHubStorageKey('hisba_service_commissions_v1', 'beauty_salon', 'men_barber');
expect(depKey === 'hisba_customer_deposits_v1_patisserie_sweets', 'deposit key mismatch: ' + depKey);
expect(subKey === 'hisba_deferred_subscriptions_v1_gym_fitness', 'subscription key mismatch: ' + subKey);
expect(comKey === 'hisba_service_commissions_v1_beauty_salon_men', 'commission key mismatch: ' + comKey);

// --- Patisserie rows exactly as recordCakeDepositInLedger writes them ---
const cakeDepRows = [
  {
    id: 'dep-ck-1',
    reference: 'DEP-CAKE-101',
    description: 'عربون حجز تورتة CAKE-101 — عميل اختبار',
    amount: 700,
    date: '2026-01-05',
    status: 'received' as const,
  },
  {
    id: 'dep-stand-ck-1',
    reference: 'DEP-STAND-CAKE-101',
    description: 'تأمين استاند مسترد حجز CAKE-101 — عميل اختبار',
    amount: 600,
    date: '2026-01-05',
    status: 'received' as const,
  },
];

// --- Gym row exactly as recordDeferredSubscription writes it ---
const gymSubRows = [
  {
    id: 'sub-gm-1-2026-01-01',
    reference: 'SUB-GYM-101',
    description: 'اشتراك شهري — عضو اختبار (GYM-101)',
    totalAmount: 600,
    recognizedAmount: 200,
    date: '2026-01-01',
  },
];

// --- Salon row exactly as recordSalonServiceCommission writes it ---
const salonComRows = [
  {
    id: 'com-salon-abc123',
    reference: 'COM-مازن-ABC123',
    description: 'عمولة مختص مازن (كرسي 1) — حلاقة (40% من 250 ج.م)',
    amount: 100,
    date: '2026-01-07',
  },
];

function snapshotFor(sectorId: string, externalInputs: Record<string, unknown>) {
  const gender = sectorId === 'beauty_salon' ? ('men_barber' as const) : undefined;
  return buildGeneralLedgerSnapshot({
    businessType: sectorId as never,
    orders: getInitialOrdersForActivity(sectorId as never, gender),
    expenses: [],
    products: getInitialProductsForActivity(sectorId as never, gender),
    externalInputs: externalInputs as never,
  });
}

function linesFor(snapshot: ReturnType<typeof snapshotFor>, code: string) {
  const out: Array<{ debit: number; credit: number; entryId: string }> = [];
  for (const e of snapshot.entries) {
    for (const l of e.lines) {
      if (l.accountCode === code) out.push({ debit: l.debit, credit: l.credit, entryId: e.id });
    }
  }
  return out;
}

// 1) Patisserie: received deposits land in liability 2120, revenue untouched.
{
  const snap = snapshotFor('patisserie_sweets', { deposits: cakeDepRows });
  const dep1300 = linesFor(snap, '1300');
  const l2120 = linesFor(snap, '2120');
  expect(l2120.length === 2, 'patisserie: expected 2 deposit legs in 2120, got ' + l2120.length);
  const credit2120 = l2120.reduce((s, l) => s + l.credit, 0);
  expect(Math.abs(credit2120 - 1300) < 0.01, 'patisserie: 2120 credit ' + credit2120 + ' != deposits total 1300');
  expect(snap.entries.every((e) => e.isBalanced), 'patisserie snapshot unbalanced');
}

// 2) Patisserie lifecycle: applied cake deposit moves to revenue 4100; refunded stand
//    leaves 2120 as a vault credit (never revenue).
{
  const appliedRows = cakeDepRows.map((r) =>
    r.id === 'dep-ck-1' ? { ...r, status: 'applied' as const } : r,
  );
  const snap = snapshotFor('patisserie_sweets', { deposits: appliedRows });
  const rev = linesFor(snap, '4100').filter((l) => l.entryId.includes('dep-ck-1'));
  expect(rev.some((l) => Math.abs(l.credit - 700) < 0.01), 'patisserie applied: 700 must reach revenue 4100');

  const refundedRows = cakeDepRows.map((r) =>
    r.id === 'dep-stand-ck-1' ? { ...r, status: 'refunded' as const } : r,
  );
  const snap2 = snapshotFor('patisserie_sweets', { deposits: refundedRows });
  const standEntry = snap2.entries.find((e) => e.id.includes('dep-stand-ck-1'));
  expect(Boolean(standEntry), 'patisserie refunded stand entry missing');
  if (standEntry) {
    expect(
      standEntry.lines.some((l) => l.accountCode === '2120' && Math.abs(l.debit - 600) < 0.01),
      'patisserie refunded stand: 2120 debit 600 missing',
    );
    expect(
      !standEntry.lines.some((l) => l.accountCode === '4100'),
      'patisserie refunded stand: must never touch revenue 4100',
    );
  }
}

// 3) Gym: deferred subscription splits 600 = 400 deferred (2130) + 200 recognized (4100).
{
  const snap = snapshotFor('gym_fitness', { deferredSubscriptions: gymSubRows });
  const l2130 = linesFor(snap, '2130');
  const credit2130 = l2130.reduce((s, l) => s + l.credit, 0);
  expect(Math.abs(credit2130 - 400) < 0.01, 'gym: 2130 credit ' + credit2130 + ' != deferred 400');
  const rec4100 = linesFor(snap, '4100').filter((l) => l.entryId.includes('sub-gm-1'));
  expect(rec4100.some((l) => Math.abs(l.credit - 200) < 0.01), 'gym: recognized 200 must reach 4100');
  expect(snap.entries.every((e) => e.isBalanced), 'gym snapshot unbalanced');
}

// 4) Salon: commission posts expense 6950 vs payable 2140 for 100.
{
  const snap = snapshotFor('beauty_salon', { serviceCommissions: salonComRows });
  const l6950 = linesFor(snap, '6950').filter((l) => l.entryId.includes('com-salon'));
  const l2140 = linesFor(snap, '2140').filter((l) => l.entryId.includes('com-salon'));
  expect(l6950.some((l) => Math.abs(l.debit - 100) < 0.01), 'salon: 6950 debit 100 missing');
  expect(l2140.some((l) => Math.abs(l.credit - 100) < 0.01), 'salon: 2140 credit 100 missing');
  expect(snap.entries.every((e) => e.isBalanced), 'salon snapshot unbalanced');
}

// 5) Cross-check: with the writer shapes fed in, every sector ledger still balances.
for (const sector of ALL_12_SECTORS_CATALOG) {
  const snap = buildGeneralLedgerSnapshot({
    businessType: sector.id,
    orders: getInitialOrdersForActivity(sector.id, sector.id === 'beauty_salon' ? 'men_barber' : undefined),
    expenses: [],
    products: getInitialProductsForActivity(sector.id, sector.id === 'beauty_salon' ? 'men_barber' : undefined),
    externalInputs: {
      deposits: cakeDepRows,
      deferredSubscriptions: gymSubRows,
      serviceCommissions: salonComRows,
    },
  });
  const d = snap.entries.reduce((s, e) => s + e.totalDebit, 0);
  const c = snap.entries.reduce((s, e) => s + e.totalCredit, 0);
  expect(Math.abs(d - c) < 0.01, sector.id + ': ledger unbalanced with writer rows');
}

if (failures.length > 0) {
  console.error('ledger chain FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('ledger chain: writer->key->journal OK (deposits 2120, deferred 2130/4100, commission 6950/2140)');
