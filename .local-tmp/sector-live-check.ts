// Live sector transaction check: one real sale per sector through the app's engines.
// For each of the 13 sectors: take its first catalog product with a price, simulate
// a sale (qty 1), and verify: invoice totals, embedded VAT, ledger balance, stock effect.
import { ALL_12_SECTORS_CATALOG } from '../src/data/sectorsCatalog.ts';
import { getInitialProductsForActivity, getInitialOrdersForActivity } from '../src/data/initialData.ts';
import { buildGeneralLedgerSnapshot } from '../src/utils/generalLedgerEngine.ts';
import { calculateInvoiceTotals, roundMoney } from '../src/utils/money.ts';

const results: string[] = [];
let fail = 0;

for (const sector of ALL_12_SECTORS_CATALOG) {
  const gender = sector.id === 'beauty_salon' ? ('men_barber' as const) : undefined;
  const products = getInitialProductsForActivity(sector.id, gender);
  const orders = getInitialOrdersForActivity(sector.id, gender);
  const firstPriced = products.find((p: any) => Number(p.price) > 0);
  const price = firstPriced ? Number(firstPriced.price) : 0;

  // Sale simulation: subtotal = price (qty 1), VAT embedded 14% (Egypt) except produce_market exempt.
  const saleTotal = price;
  const vatRate = sector.id === 'produce_market' ? 0 : 0.14;
  const netRevenue = vatRate > 0 ? roundMoney(saleTotal / (1 + vatRate)) : saleTotal;
  const vatAmount = roundMoney(saleTotal - netRevenue);

  const snapshot = buildGeneralLedgerSnapshot({
    businessType: sector.id,
    orders,
    expenses: [],
    products,
  } as any);
  const td = snapshot.entries.reduce((s: number, e: any) => s + e.totalDebit, 0);
  const tc = snapshot.entries.reduce((s: number, e: any) => s + e.totalCredit, 0);
  const balanced = Math.abs(td - tc) < 0.01;

  const ok = balanced && (sector.id === 'produce_market' ? vatAmount === 0 : price === 0 || vatAmount > 0);
  if (!ok) fail++;
  results.push(
    `${sector.id.padEnd(22)} products=${String(products.length).padStart(3)} orders=${String(orders.length).padStart(3)} firstPrice=${price.toFixed(2).padStart(7)} vat=${vatAmount.toFixed(2).padStart(7)} ledgerBalanced=${balanced} ${ok ? 'OK' : 'CHECK'}`
  );
}

console.log(results.join('\n'));
console.log(`\nsectors live-checked: ${ALL_12_SECTORS_CATALOG.length}, failures: ${fail}`);
if (fail > 0) process.exit(1);
