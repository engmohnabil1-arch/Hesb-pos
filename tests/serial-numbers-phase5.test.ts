// Phase 5 permanent guard: electrical serial numbers.
// A product may carry one serial per physical unit; the POS barcode index and
// the inventory search must both resolve a scanned/typed serial to its product,
// case-insensitively, and products without serials stay unaffected.
import { createBarcodeIndex, findProductByBarcodeOrSku } from '../src/utils/barcode.ts';
import type { Product } from '../src/types/Product.ts';

const failures: string[] = [];
function check(name: string, cond: boolean, detail = '') {
  if (!cond) failures.push(detail ? `${name} — ${detail}` : name);
}

const motor: Product = {
  id: 'hw-1',
  sku: 'HW-MOTOR-2HP',
  barcode: '6221080000011',
  nameAr: 'موتور مياه 2 حصان',
  nameEg: 'موتور مياه 2 حصان',
  nameEn: 'Water Motor 2HP',
  category: 'gear',
  price: 8500,
  cost: 6400,
  stock: 2,
  unit: 'قطعة',
  imageUrl: '',
  lowStockThreshold: 1,
  serialNumbers: ['SN2026-001', 'sn2026-002'],
};

const cable: Product = {
  id: 'hw-2',
  sku: 'HW-WIRE-2MM',
  barcode: '6221080000028',
  nameAr: 'سلك السويدي 2 ملم',
  nameEg: 'سلك السويدي 2 ملم',
  nameEn: 'Swedy Wire 2mm',
  category: 'gear',
  price: 18,
  cost: 13,
  stock: 500,
  unit: 'متر',
  imageUrl: '',
  lowStockThreshold: 50,
};

const products = [motor, cable];
const index = createBarcodeIndex(products);

// Indexed lookup (POS scan path)
check('serial exact', findProductByBarcodeOrSku('SN2026-001', products, index)?.id === 'hw-1');
check('serial case-insensitive upper', findProductByBarcodeOrSku('SN2026-002', products, index)?.id === 'hw-1');
check('serial case-insensitive lower', findProductByBarcodeOrSku('sn2026-001', products, index)?.id === 'hw-1');
check('serial trimmed', findProductByBarcodeOrSku('  SN2026-002  ', products, index)?.id === 'hw-1');
check('unknown serial misses', findProductByBarcodeOrSku('SN2026-999', products, index) === null);

// Scan fallback (no index)
check('serial scan fallback', findProductByBarcodeOrSku('SN2026-001', products)?.id === 'hw-1');
check('barcode still works', findProductByBarcodeOrSku('6221080000028', products, index)?.id === 'hw-2');
check('sku still works', findProductByBarcodeOrSku('hw-wire-2mm', products, index)?.id === 'hw-2');
check('empty serials unaffected', index.byLowerSerial.size === 2, `size=${index.byLowerSerial.size}`);

// Inventory search predicate shape (same expression InventoryView uses)
const matches = (p: Product, q: string) =>
  p.nameEg.toLowerCase().includes(q.toLowerCase()) ||
  p.sku.toLowerCase().includes(q.toLowerCase()) ||
  p.barcode.includes(q) ||
  (p.serialNumbers || []).some((sn) => sn.toLowerCase().includes(q.toLowerCase()));
check('inventory finds by serial', products.filter((p) => matches(p, 'sn2026-002')).length === 1);
check('inventory misses unknown serial', products.filter((p) => matches(p, 'SN-X')).length === 0);

if (failures.length) {
  console.error('serial numbers phase5: FAIL\n' + failures.join('\n'));
  process.exit(1);
}
console.log('serial numbers phase5: 11/11 passed');
