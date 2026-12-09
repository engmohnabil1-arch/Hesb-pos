// Phase 4 permanent guard: every sector through the app's own engines.
// Per sector: independent default catalog, default orders, embedded-VAT truth
// (taxAmount 0 only for the legally exempt produce_market), ledger balance,
// and special entries (2120 deposit / 2130 deferred / 2140 commission) when fed.
import { ALL_12_SECTORS_CATALOG } from '../src/data/sectorsCatalog.ts';
import {
  getInitialOrdersForActivity,
  getInitialProductsForActivity,
} from '../src/data/initialData.ts';
import { buildGeneralLedgerSnapshot } from '../src/utils/generalLedgerEngine.ts';

const failures: string[] = [];

const SPECIAL_INPUTS = {
  deposits: [
    {
      id: 'dep-1',
      reference: 'DEP-TEST',
      description: 'عربون حجز اختبار',
      amount: 6_000,
      date: '2026-01-05',
      status: 'received' as const,
    },
  ],
  deferredSubscriptions: [
    {
      id: 'sub-1',
      reference: 'DEF-TEST',
      description: 'اشتراك مؤجل اختبار',
      totalAmount: 12_000,
      recognizedAmount: 1_150,
      date: '2026-01-06',
    },
  ],
  serviceCommissions: [
    {
      id: 'com-1',
      reference: 'COM-TEST',
      description: 'عمولة مختص اختبار',
      amount: 2_750,
      date: '2026-01-07',
    },
  ],
};

for (const sector of ALL_12_SECTORS_CATALOG) {
  const gender = sector.id === 'beauty_salon' ? ('men_barber' as const) : undefined;
  const products = getInitialProductsForActivity(sector.id, gender);
  const orders = getInitialOrdersForActivity(sector.id, gender);
  const snapshot = buildGeneralLedgerSnapshot({
    businessType: sector.id,
    orders,
    expenses: [],
    products,
    externalInputs: SPECIAL_INPUTS,
  });

  const totalDebit = snapshot.entries.reduce((s, e) => s + e.totalDebit, 0);
  const totalCredit = snapshot.entries.reduce((s, e) => s + e.totalCredit, 0);
  const balanced = Math.abs(totalDebit - totalCredit) < 0.01;
  const allEntriesBalanced = snapshot.entries.every((e) => e.isBalanced);
  const taxTotal = orders.reduce((s, o) => s + (Number(o.taxAmount) || 0), 0);
  const hasTaxTruth = sector.id === 'produce_market' ? taxTotal === 0 : taxTotal > 0;
  const has = (code: string) =>
    snapshot.entries.some((e) => e.lines.some((l) => l.accountCode === code));
  const specialOk = has('2120') && has('2130') && has('2140') && has('6950');

  if (products.length < 5) failures.push(sector.id + ': catalog too small');
  if (orders.length < 1) failures.push(sector.id + ': no seed orders');
  if (!hasTaxTruth) failures.push(sector.id + ': seed tax truth broken (taxTotal=' + taxTotal + ')');
  if (!balanced || !allEntriesBalanced) failures.push(sector.id + ': ledger unbalanced');
  if (!specialOk) failures.push(sector.id + ': special entries missing');
}

if (failures.length > 0) {
  console.error('sectors phase4 FAILED:\n' + failures.join('\n'));
  process.exit(1);
}
console.log('sectors phase4: ' + ALL_12_SECTORS_CATALOG.length + '/' + ALL_12_SECTORS_CATALOG.length + ' sectors passed');
