/**
 * Stock movement ledger rules shared by the browser (inventoryService) and the sync server.
 *
 * This file must stay free of imports and of non-erasable TypeScript (enums, parameter
 * properties): `npm start` runs server.ts with plain `node`, which loads it as-is.
 *
 * Why it exists: `stock` is a single number, so when two devices sell from the same snapshot the
 * newest record used to overwrite the other and one sale vanished. Every applied change is also
 * recorded as a movement next to the base the ledger started from. Two ledgers with the same base
 * merge by ADDING their movements (deduplicated by txKey). A ledger is trusted only while
 * base + sum(deltas) still equals the stock it describes; any other flow that rewrote the stock
 * (purchase, stock count, manual edit) breaks that equality and the record is then left to the
 * caller's existing newest-wins rule.
 */

export interface LedgerStockMovement {
  txKey: string;
  slot: string;
  delta: number;
  atMs: number;
}

export interface LedgerBranchEntry {
  stock: number;
  avgCost?: number;
}

export interface LedgerStockRecord {
  stock: number;
  cost?: number;
  branchStocks?: Record<string, LedgerBranchEntry>;
  stockBases?: Record<string, number>;
  stockMovements?: LedgerStockMovement[];
}

export const DEFAULT_STOCK_SLOT = '*';
export const MAX_STOCK_MOVEMENTS = 500;

export function roundStockQuantity(quantity: number): number {
  if (!Number.isFinite(quantity)) return 0;
  return Math.round((quantity + Number.EPSILON) * 1000) / 1000;
}

export function readSlotStock(record: LedgerStockRecord, slot: string): number {
  if (slot === DEFAULT_STOCK_SLOT) return record.stock;
  const entry = record.branchStocks?.[slot];
  return entry ? entry.stock : record.stock;
}

export function slotMovements(record: LedgerStockRecord, slot: string): LedgerStockMovement[] {
  return (record.stockMovements ?? []).filter((movement) => movement.slot === slot);
}

export function isSlotLedgerConsistent(record: LedgerStockRecord, slot: string): boolean {
  const base = record.stockBases?.[slot];
  if (base === undefined) return false;
  const total = slotMovements(record, slot).reduce((sum, movement) => sum + movement.delta, base);
  return roundStockQuantity(total) === roundStockQuantity(readSlotStock(record, slot));
}

/** Drops the oldest movements beyond the cap, folding their deltas into the base. */
export function trimStockMovements(
  movements: LedgerStockMovement[],
  bases: Record<string, number>
): LedgerStockMovement[] {
  const kept = [...movements];
  while (kept.length > MAX_STOCK_MOVEMENTS) {
    const dropped = kept.shift() as LedgerStockMovement;
    bases[dropped.slot] = roundStockQuantity((bases[dropped.slot] ?? 0) + dropped.delta);
  }
  return kept;
}

/** Base the ledger of one side stands on, or null when that side's ledger cannot be trusted. */
function ledgerBaseForMerge(record: LedgerStockRecord, slot: string): number | null {
  const base = record.stockBases?.[slot];
  if (base !== undefined) {
    return isSlotLedgerConsistent(record, slot) ? roundStockQuantity(base) : null;
  }
  if (slotMovements(record, slot).length > 0) return null;
  // Never sold through the ledger: its current stock is the base it still stands on.
  return roundStockQuantity(readSlotStock(record, slot));
}

function writeSlotStockPlain<T extends LedgerStockRecord>(record: T, slot: string, stock: number): T {
  const safe = Math.max(0, roundStockQuantity(stock));
  if (slot === DEFAULT_STOCK_SLOT) return { ...record, stock: safe };
  const branchStocks = { ...(record.branchStocks ?? {}) };
  const entry = branchStocks[slot];
  branchStocks[slot] = { ...(entry ?? { avgCost: record.cost ?? 0 }), stock: safe };
  // Same convention as the client: a branch write also mirrors into the product-level figure.
  return { ...record, stock: safe, branchStocks };
}

/**
 * Merges two versions of the SAME product record by adding their stock movements. `winner`
 * supplies every other field. Returns null when the ledgers cannot be reconciled safely.
 */
export function mergeStockLedgerRecords<T extends LedgerStockRecord>(winner: T, other: T): T | null {
  const slots = new Set<string>();
  for (const movement of winner.stockMovements ?? []) slots.add(movement.slot);
  for (const movement of other.stockMovements ?? []) slots.add(movement.slot);
  if (slots.size === 0) return null;

  const bases: Record<string, number> = { ...(winner.stockBases ?? {}) };
  const mergedBySlot = new Map<string, { base: number; movements: LedgerStockMovement[] }>();

  for (const slot of slots) {
    const winnerBase = ledgerBaseForMerge(winner, slot);
    const otherBase = ledgerBaseForMerge(other, slot);
    if (winnerBase === null || otherBase === null || winnerBase !== otherBase) return null;

    const union = new Map<string, LedgerStockMovement>();
    for (const movement of [...slotMovements(other, slot), ...slotMovements(winner, slot)]) {
      union.set(`${movement.slot}|${movement.txKey}`, movement);
    }
    mergedBySlot.set(slot, { base: winnerBase, movements: [...union.values()] });
  }

  let result: T = winner;
  const allMovements: LedgerStockMovement[] = [];
  for (const [slot, { base, movements }] of mergedBySlot) {
    const total = movements.reduce((sum, movement) => sum + movement.delta, base);
    result = writeSlotStockPlain(result, slot, total);
    bases[slot] = base;
    allMovements.push(...movements);
  }
  allMovements.sort((a, b) => a.atMs - b.atMs);
  return { ...result, stockBases: bases, stockMovements: trimStockMovements(allMovements, bases) };
}
