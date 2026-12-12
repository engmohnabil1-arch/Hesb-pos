export type BusinessActivityMode =
  | 'restaurant_cafe'
  | 'cafe_only'
  | 'patisserie_sweets'
  | 'coffee_mill_only'
  | 'supermarket'
  | 'retail_fashion'
  | 'gym_fitness'
  | 'electrical_hardware'
  | 'bookstore_stationary'
  | 'perfumery'
  | 'produce_market'
  | 'beauty_salon'
  | 'general_commercial'
  | 'both';

export type GeneralSubActivityType =
  | 'gym_fitness'
  | 'hardware_electrical'
  | 'bookstore_stationary'
  | 'perfumery'
  | 'produce_market'
  | 'beauty_salon'
  | 'patisserie_sweets'
  | 'general_commercial';

export type SalonGenderMode = 'men_barber' | 'women_salon' | 'both';

export interface ProductVariant {
  id: string;
  label: string;
  price: number;
  cost?: number;
  /** True when variant cost was system-estimated (menu-import default), not owner-entered. */
  costEstimated?: boolean;
  sku?: string;
  barcode?: string;
}

export interface ProductModifierOption {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ProductModifierGroup {
  id: string;
  name: string;
  required?: boolean;
  maxSelect?: number;
  options: ProductModifierOption[];
}

export interface DynamicMenuCategory {
  id: string;
  nameAr: string;
  nameEn?: string;
  color?: string;
  sortOrder?: number;
  sourcePage?: 'front' | 'back' | 'both' | 'manual';
}

export interface CartItemSelectedModifier {
  groupName: string;
  optionName: string;
  priceDelta: number;
}

/**
 * One applied stock change (sale, edit, ...). Movements let two devices that sold from the same
 * snapshot be merged by ADDING their deltas instead of letting the newest record overwrite the
 * other one. `slot` is the branch id, or '*' for the product-level stock.
 */
export interface StockMovement {
  txKey: string;
  slot: string;
  delta: number;
  atMs: number;
}

export interface BranchStockSnapshot {
  stock: number;
  avgCost: number;
  lowStockThreshold?: number;
  updatedAtIso?: string;
}

export interface InventoryBatchLot {
  id: string;
  batchNumber: string;
  branchId: string;
  branchName: string;
  receivedQty: number;
  remainingQty: number;
  unitCost: number;
  receivedAtIso: string;
  expiryDate?: string;
  supplierName?: string;
  grnRef?: string;
}

export interface Product {
  id: string;
  /** Stock each slot had when its movement ledger started (see StockMovement). */
  stockBases?: Record<string, number>;
  /** Applied stock movements since the base above; empty/absent = no ledger yet. */
  stockMovements?: StockMovement[];
  sku: string;
  barcode: string;
  nameAr: string;
  nameEg: string;
  nameEn: string;
  category:
    | 'specialty_beans'
    | 'espresso_drinks'
    | 'cold_signature'
    | 'pastries'
    | 'gear'
    | (string & {});
  categoryNameAr?: string;
  categoryNameEn?: string;
  description?: string;
  price: number;
  cost: number;
  /** True when cost was system-estimated (quick item / menu-import default), not owner-entered. */
  costEstimated?: boolean;
  /** Where the cost came from, for display/audit. */
  costSource?: 'entered' | 'quick_item' | 'menu_import_default' | 'service_line';
  stock: number;
  /**
   * False for explicit service/manufactured quick lines: they have no inventory and must never be
   * capped, deducted or reported as stocked goods. Absent = true (all catalog products).
   */
  trackStock?: boolean;
  unit: string;
  variants?: ProductVariant[];
  modifiers?: ProductModifierGroup[];
  needsPriceReview?: boolean;
  reviewNote?: string;
  roastDegree?:
    | 'فاتح (Light)'
    | 'وسط (Medium)'
    | 'سيتي بلس (City+)'
    | 'غامق (Dark)'
    | 'اسبريسو كلاسيك';
  origin?: string;
  flavorNotes?: string[];
  availableSizes?: string[];
  availableColors?: string[];
  imageUrl: string;
  lowStockThreshold: number;
  expiryDate?: string;
  isOutOfStock86?: boolean;
  isTaxExempt?: boolean;
  virtualBrandId?: string;
  wholesalePrice?: number;
  semiWholesalePrice?: number;
  activityMode?: BusinessActivityMode;
  /** Per-branch isolated stock & weighted average cost ledger */
  branchStocks?: Record<string, BranchStockSnapshot>;
  /** Batch / Lot traceability records for food, coffee, patisserie, produce, supermarket & perfumery */
  batches?: InventoryBatchLot[];
  /** Unit serial numbers for serialized goods (electrical/hardware sector): one per physical unit in stock. */
  serialNumbers?: string[];
}

export interface RoastingBatch {
  id: string;
  batchNumber: string;
  beanName: string;
  origin: string;
  greenWeightKg: number;
  roastedWeightKg: number;
  lossPercentage: number;
  roastDegree: string;
  roasterName: string;
  machineId: string;
  date: string;
  cuppingScore: number;
  notes: string;
}

export interface RecipeIngredient {
  name: string;
  amount: number;
  unit: 'جرام' | 'مل' | 'حبة' | 'قطعة' | string;
  cost: number;
  inventoryProductId?: string;
}

export interface BOMRecipe {
  id: string;
  productId?: string;
  productName: string;
  category: string;
  ingredients: RecipeIngredient[];
  totalCost: number;
  sellingPrice: number;
  profitMargin: number;
}

export interface CustomPerfumeFormula {
  id: string;
  formulaCode: string;
  customerName: string;
  customerPhone: string;
  primaryOilName: string;
  secondaryOilName?: string;
  oilRatioPct?: number;
  bottleSizeMl: number;
  bottleTypeLabel?: string;
  isRefillOnly?: boolean;
  concentrationPct: number;
  oilGrams: number;
  primaryOilGrams?: number;
  secondaryOilGrams?: number;
  alcoholMl?: number;
  fixativeDrops: number;
  macerationNote?: string;
  oilOriginHouse?: string;
  pricePaid: number;
  createdAt: string;
  notes?: string;
}
