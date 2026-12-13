/**
 * Quick-sale contract shared by the POS workspace panels and the cart.
 *
 * A quick sale is one of exactly two shapes:
 *
 *  1. A REAL catalog product sold with a customised line (cut cable sold by the metre, a serialised
 *     unit, a per-kg weighed item). It MUST carry `source`, so the sale goes through the normal
 *     stock precheck, the branch-scoped deduction and the real cost (COGS). Nothing is invented.
 *
 *  2. A SERVICE / MANUFACTURED line with no catalog product behind it (a salon session, a gym
 *     membership, a printed sheet, a cake made to order). It carries no `source` and becomes an
 *     explicit, flagged line: `trackStock: false`, `isService: true`, `costEstimated: true`.
 *     It never pretends to have stock.
 *
 * Before this contract the POS built every quick item as a phantom product with `stock: 999` and
 * `cost: 0`, which bypassed availability, never deducted inventory and inflated margins.
 */
export interface QuickItemSource {
  /** Existing product id in the catalog. A missing id is a hard error, never a silent skip. */
  productId: string;
  /** Quantity in the PRODUCT's own stock unit (e.g. metres / 100 = wire rolls). */
  quantity: number;
  /** Price of one stock unit after discounts and surcharges. */
  unitPrice: number;
  /** Serialised goods: the unit serial recorded on the invoice line. */
  serialNumber?: string;
  /** Warranty months printed in the line notes, when relevant. */
  warrantyMonths?: number;
}

export interface QuickItemComponentSource {
  /** Existing catalog product id consumed as one component of this composite line. */
  productId: string;
  /** Quantity consumed per 1 unit of this line, in the component's own stock unit. */
  quantity: number;
  /** Optional display label for notes or error reporting. */
  label?: string;
}

export interface QuickItemInput {
  nameAr: string;
  price: number;
  unit?: string;
  notes?: string;
  customerName?: string;
  customerPhone?: string;
  /** Present ⇒ real single catalog product. Absent (without components) ⇒ explicit service line. */
  source?: QuickItemSource;
  /** Present ⇒ composite multi-component item (mixed/seasonal boxes). Deducts each component from branch stock and sums COGS. */
  components?: QuickItemComponentSource[];
  /** Marks composite cost as partial/estimated when custom artisan work accompanies catalog component deductions. */
  partialCostEstimated?: boolean;
}

export type QuickItemErrorReason =
  | 'unknown_product'
  | 'invalid_name'
  | 'invalid_quantity'
  | 'insufficient_stock'
  | 'invalid_price';

export interface QuickItemResult {
  ok: boolean;
  errorMessage?: string;
  reason?: QuickItemErrorReason;
}
