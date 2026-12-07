import {
  CartItem,
  DeliveryAggregatorPlatform,
  DeliveryDetails,
  Invoice,
  OrderType,
  PaymentMethod,
  ReceiptSettings,
  ShiftZReport,
  getCartItemUnitPrice,
} from '../types/Invoice';
import { BusinessActivityMode } from '../types/Product';
import { AppPermissions, UserRole } from '../types/User';
import { DEFAULT_STORE_CONFIG } from '../config/storeConfig';
import { generateInvoiceQrData } from '../utils/formatters';
import { DEFAULT_DELIVERY_AGGREGATORS, DEFAULT_VIRTUAL_BRANDS } from '../utils/i18n';
import {
  calculateInvoiceTotals,
  multiplyMoney,
  percentOfMoney,
  roundMoney,
  subtractMoney,
  sumMoney,
} from '../utils/money';
import { generateUuidV4, generateZatcaTlvBase64 } from '../utils/taxAndEInvoicingEngine';
import { readSectorScopedHubState } from '../utils/sectorHubSync';

const INVOICE_SEQ_STORAGE_PREFIX = 'hisba_invoice_seq_v1_';
const INVOICE_SEQ_TERM_PREFIX = 'hisba_invoice_seq_v2_';
const TERMINAL_CODE_STORAGE_KEY = 'hisba_terminal_code_v1';
const SHIFT_SEQ_STORAGE_PREFIX = 'hisba_shift_seq_v1_';

// Original sequence value restored when a reserved number never reaches the ledger.
const pendingSequenceRestores = new Map<string, number>();

function reserveSequenceValue(storageKey: string, reservedValue: number): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const previousRaw = parseInt(localStorage.getItem(storageKey) || '0', 10) || 0;
    localStorage.setItem(storageKey, String(reservedValue));
    // Only remember the FIRST pending reservation so nested re-tries stay consistent.
    if (!pendingSequenceRestores.has(storageKey)) {
      pendingSequenceRestores.set(storageKey, previousRaw);
    }
  } catch {
    // ignore storage quota failure
  }
}

function releaseSequenceValue(storageKey: string, reservedValue: number): void {
  const previous = pendingSequenceRestores.get(storageKey);
  if (previous === undefined) return;
  pendingSequenceRestores.delete(storageKey);
  try {
    if (typeof localStorage === 'undefined') return;
    const currentRaw = parseInt(localStorage.getItem(storageKey) || '0', 10) || 0;
    // Do not clobber a newer reservation made by a parallel flow.
    localStorage.setItem(storageKey, String(currentRaw === reservedValue ? previous : currentRaw));
  } catch {
    // ignore storage quota failure
  }
}

/**
 * Gives back the invoice number reserved by the last getNextSequentialInvoiceNumber() call when
 * the sale was rejected afterwards (stock shortfall, DB write failure, user cancel). Without this
 * the counter kept advancing and the ledger filled with gaps (SKIPPED invoice numbers).
 */
export function releaseReservedInvoiceNumber(orderNumber: string): void {
  const trimmed = String(orderNumber || '').trim();
  if (!trimmed) return;
  const year = new Date().getFullYear();
  for (const key of Array.from(pendingSequenceRestores.keys())) {
    if (!key.startsWith(INVOICE_SEQ_TERM_PREFIX) || !key.startsWith(`${INVOICE_SEQ_TERM_PREFIX}${year}_`)) {
      continue;
    }
    // Keys are `<prefix><year>_<terminal>[_<device>]`; the invoice number only carries the
    // terminal part, so match the longest key segment that reproduces the order number.
    const segments = key.slice(`${INVOICE_SEQ_TERM_PREFIX}${year}_`.length).split('_');
    let matched = false;
    for (let take = segments.length; take >= 1 && !matched; take -= 1) {
      const suffix = segments.slice(0, take).join('_');
      const pattern = new RegExp(`^${escapeRegExp(DEFAULT_STORE_CONFIG.invoicePrefix)}-${escapeRegExp(suffix)}-${year}-(\\d+)$`);
      const match = pattern.exec(trimmed);
      if (!match) continue;
      releaseSequenceValue(key, parseInt(match[1], 10) || 0);
      matched = true;
    }
    if (matched) return;
  }
}

export function sanitizeTerminalCode(raw: string | undefined | null): string {
  const cleaned = String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  return cleaned;
}

function deriveShortTerminalHash(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const code = (h >>> 0).toString(36).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `T${code.padStart(3, '0').slice(0, 3)}`;
}

export function getOrCreateTerminalPrefix(): string {
  try {
    if (typeof localStorage === 'undefined') {
      return 'T1';
    }
    // OWNER DECISION: the code is generated ONCE and then pinned. Every later read returns the
    // pinned value, so re-installing/re-opening the app can never mint a second terminal identity
    // for the same machine (which was how two copies could share one invoice sequence).
    const existing = sanitizeTerminalCode(localStorage.getItem(TERMINAL_CODE_STORAGE_KEY));
    if (existing.length >= 2) {
      return existing;
    }
    const syncDeviceId = (localStorage.getItem('hisba_web_sync_device_id_v1') || '').trim();
    const deviceSerial = (localStorage.getItem('hisba_device_serial_v1') || '').trim();
    const entropy =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    const seed = syncDeviceId || deviceSerial || entropy;
    const generated = deriveShortTerminalHash(seed);
    localStorage.setItem(TERMINAL_CODE_STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'T1';
  }
}

export function setTerminalPrefix(rawCode: string): string {
  const normalized = sanitizeTerminalCode(rawCode);
  if (normalized.length < 2) {
    throw new Error('كود الجهاز يجب أن يتكون من حرفين أو أرقام إنجليزية على الأقل (مثال: T1 أو POS2).');
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(TERMINAL_CODE_STORAGE_KEY, normalized);
    }
  } catch {
    // ignore storage errors
  }
  return normalized;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function parseInvoiceSequence(orderNumber: string, year: number, terminalCode: string): number {
  const trimmed = orderNumber.trim();
  const prefix = escapeRegExp(DEFAULT_STORE_CONFIG.invoicePrefix);
  const term = escapeRegExp(terminalCode);
  const terminalMatch = new RegExp(`^${prefix}-${term}-${year}-(\\d+)$`).exec(trimmed);
  if (terminalMatch) {
    return parseInt(terminalMatch[1], 10) || 0;
  }
  const legacyMatch = new RegExp(`^${prefix}-${year}-(\\d+)$`).exec(trimmed);
  if (legacyMatch) {
    return parseInt(legacyMatch[1], 10) || 0;
  }
  return 0;
}

// OWNER DECISION (invoice sequence across terminals): a terminal code that the operator never
// pinned used to be derived from the local device id, so two copies of the same installation on
// one PC could derive the same code AND read the same local counter — a duplicate invoice number.
// The code is now pinned on first use (see getOrCreateTerminalPrefix) and the reservation is
// stored per terminal AND per device, so an accidental second device can never replay a sequence.
function deviceSequenceScope(): string {
  try {
    // sanitizeTerminalCode caps at 6 chars, so 'DEVICEA' would collapse into 'DEVICE' (and
    // 'DEVICEB' too). The scope is hashed instead, giving a short, stable, collision-resistant tag.
    const deviceId = String(localStorage.getItem('hisba_web_sync_device_id_v1') || '').trim();
    const serial = String(localStorage.getItem('hisba_device_serial_v1') || '').trim();
    const seed = deviceId || serial;
    return seed ? deriveShortTerminalHash(`seq:${seed}`) : 'DEV';
  } catch {
    return 'DEV';
  }
}

export function getNextSequentialInvoiceNumber(
  existingInvoices: readonly Invoice[],
  targetYear: number = new Date().getFullYear(),
  terminalCodeOverride?: string
): string {
  const terminalCode = sanitizeTerminalCode(terminalCodeOverride) || getOrCreateTerminalPrefix();
  const storageKey = `${INVOICE_SEQ_TERM_PREFIX}${targetYear}_${terminalCode}_${deviceSequenceScope()}`;
  const legacyStorageKey = `${INVOICE_SEQ_STORAGE_PREFIX}${targetYear}`;
  let storedSequence = 0;

  try {
    if (typeof localStorage !== 'undefined') {
      const termStored = parseInt(localStorage.getItem(storageKey) || '0', 10) || 0;
      const legacyStored = parseInt(localStorage.getItem(legacyStorageKey) || '0', 10) || 0;
      storedSequence = Math.max(termStored, legacyStored);
    }
  } catch {
    storedSequence = 0;
  }

  let maxObservedSequence = 0;
  for (const invoice of existingInvoices) {
    const seq = parseInvoiceSequence(invoice.orderNumber || '', targetYear, terminalCode);
    if (seq > maxObservedSequence) {
      maxObservedSequence = seq;
    }
  }

  const nextSequence = Math.max(storedSequence, maxObservedSequence) + 1;

  reserveSequenceValue(storageKey, nextSequence);

  return `${DEFAULT_STORE_CONFIG.invoicePrefix}-${terminalCode}-${targetYear}-${String(nextSequence).padStart(5, '0')}`;
}

export function getNextSequentialShiftNumber(
  existingReports: readonly ShiftZReport[],
  targetYear: number = new Date().getFullYear()
): string {
  const storageKey = `${SHIFT_SEQ_STORAGE_PREFIX}${targetYear}`;
  let storedSequence = 0;

  try {
    if (typeof localStorage !== 'undefined') {
      storedSequence = parseInt(localStorage.getItem(storageKey) || '0', 10) || 0;
    }
  } catch {
    storedSequence = 0;
  }

  let maxObservedSequence = 0;
  const pattern = new RegExp(`^${DEFAULT_STORE_CONFIG.shiftPrefix}-${targetYear}-(\\d+)$`);
  for (const report of existingReports) {
    const match = pattern.exec((report.shiftNumber || '').trim());
    if (match) {
      const seq = parseInt(match[1], 10) || 0;
      if (seq > maxObservedSequence) maxObservedSequence = seq;
    }
  }

  const nextSequence = Math.max(storedSequence, maxObservedSequence) + 1;

  reserveSequenceValue(storageKey, nextSequence);

  return `${DEFAULT_STORE_CONFIG.shiftPrefix}-${targetYear}-${String(nextSequence).padStart(4, '0')}`;
}

export interface BuildInvoiceParams {
  existingInvoices: readonly Invoice[];
  editingOrderNumber?: string | null;
  items: readonly CartItem[];
  branchName: string;
  branchId?: string;
  taxNumber: string;
  cashierName: string;
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  tableNumber?: string;
  guestCount?: number;
  customerName?: string;
  customerPhone?: string;
  deliveryDetails?: DeliveryDetails;
  discountPercent?: number;
  cashbackDiscount?: number;
  taxRatePercent?: number;
  receiptSettings?: ReceiptSettings;
  paidAmount?: number;
  changeAmount?: number;
  splitCashAmount?: number;
  splitCardAmount?: number;
  creditDueAmount?: number;
  /** Store credit the customer redeemed on this invoice (owner decision: it is a liability). */
  storeCreditRedeemedAmount?: number;
  aggregatorPlatform?: DeliveryAggregatorPlatform;
  aggregatorOrderReference?: string;
  virtualBrandId?: string;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  terminalCode?: string;
}

export function buildCompletedInvoice(params: BuildInvoiceParams): Invoice {
  const now = new Date();
  const createdAtIso = now.toISOString();
  const invoiceNumber =
    params.editingOrderNumber ||
    getNextSequentialInvoiceNumber(
      params.existingInvoices,
      now.getFullYear(),
      params.terminalCode
    );

  const rawSubtotal = sumMoney(
    params.items.map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );

  const taxExemptAmount = sumMoney(
    params.items
      .filter((cartItem) => cartItem.product.isTaxExempt)
      .map((cartItem) => multiplyMoney(getCartItemUnitPrice(cartItem), cartItem.quantity))
  );

  const effectiveDeliveryFee =
    params.orderType === 'delivery' ? params.deliveryDetails?.deliveryFee ?? 0 : 0;

  const totals = calculateInvoiceTotals({
    subtotal: rawSubtotal,
    taxExemptSubtotal: taxExemptAmount,
    discountPercent: params.discountPercent ?? 0,
    cashbackDiscount: params.cashbackDiscount ?? 0,
    taxRatePercent: params.taxRatePercent ?? params.receiptSettings?.taxRatePercent ?? 14,
    taxPricingMode: params.receiptSettings?.taxPricingMode ?? 'tax_exclusive',
    serviceChargePercent: params.receiptSettings?.serviceChargePercent ?? 0,
    enableServiceCharge: Boolean(params.receiptSettings?.enableServiceCharge),
    serviceChargeTaxable: Boolean(params.receiptSettings?.serviceChargeTaxable),
    deliveryTaxable: Boolean(params.receiptSettings?.deliveryTaxable),
    deliveryFee: effectiveDeliveryFee,
  });

  const sellerName = params.receiptSettings?.cafeName || params.branchName;
  const sellerTaxNumber = (params.receiptSettings?.taxNumber || params.taxNumber || '').trim();

  const invoiceQrData = generateInvoiceQrData(
    params.branchName,
    sellerTaxNumber || 'UNREGISTERED',
    createdAtIso,
    totals.total,
    totals.taxAmount
  );

  const zatcaTlvBase64 = generateZatcaTlvBase64({
    sellerName,
    vatNumber: sellerTaxNumber,
    timestampIso: createdAtIso,
    totalWithVat: totals.total,
    vatAmount: totals.taxAmount,
  });

  const aggregatorConfig =
    params.orderType === 'delivery' && params.aggregatorPlatform
      ? DEFAULT_DELIVERY_AGGREGATORS.find((agg) => agg.id === params.aggregatorPlatform)
      : undefined;
  let customAggregatorPct: number | undefined;
  if (params.orderType === 'delivery' && params.aggregatorPlatform) {
    try {
      const savedCommissions = readSectorScopedHubState<Record<string, number>>(
        'hisba_aggregator_commissions',
        params.businessType,
        {},
        params.salonGenderMode
      );
      const override = savedCommissions?.[params.aggregatorPlatform];
      if (typeof override === 'number' && Number.isFinite(override) && override >= 0) {
        customAggregatorPct = override;
      }
    } catch {}
  }
  const aggregatorCommissionPercent =
    customAggregatorPct ?? aggregatorConfig?.defaultCommissionPercent ?? 0;
  const aggregatorCommissionAmount =
    params.orderType === 'delivery' && aggregatorCommissionPercent > 0
      ? percentOfMoney(totals.total, aggregatorCommissionPercent)
      : undefined;
  const netAfterAggregatorCommission =
    aggregatorCommissionAmount !== undefined
      ? subtractMoney(totals.total, aggregatorCommissionAmount)
      : undefined;

  const virtualBrand =
    params.virtualBrandId && params.virtualBrandId !== 'all'
      ? DEFAULT_VIRTUAL_BRANDS.find((brand) => brand.id === params.virtualBrandId)
      : undefined;

  const orderSuffix =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().slice(0, 8)
      : Math.floor(100000 + Math.random() * 900000).toString(36);

  return {
    id: `ord-${Date.now()}-${orderSuffix}`,
    orderNumber: invoiceNumber,
    timestamp: now.toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }),
    createdAtIso,
    branch: params.branchName,
    branchId: params.branchId,
    cashierName: params.cashierName,
    orderType: params.orderType,
    tableNumber: params.orderType === 'dine_in' ? params.tableNumber || 'T1' : undefined,
    guestCount: params.orderType === 'dine_in' ? params.guestCount : undefined,
    customerName: params.customerName || undefined,
    customerPhone: params.customerPhone || undefined,
    deliveryDetails: params.deliveryDetails,
    items: params.items.map((cartItem) => ({ ...cartItem })),
    subtotal: totals.subtotal,
    taxAmount: totals.taxAmount,
    discountAmount: totals.discountAmount,
    total: totals.total,
    paidAmount: roundMoney(params.paidAmount ?? totals.total),
    changeAmount: roundMoney(params.changeAmount ?? 0),
    splitCashAmount:
      params.paymentMethod === 'split' ? roundMoney(params.splitCashAmount ?? 0) : undefined,
    splitCardAmount:
      params.paymentMethod === 'split' ? roundMoney(params.splitCardAmount ?? 0) : undefined,
    storeCreditRedeemedAmount:
      params.storeCreditRedeemedAmount && params.storeCreditRedeemedAmount > 0
        ? roundMoney(params.storeCreditRedeemedAmount)
        : undefined,
    creditDueAmount:
      params.paymentMethod === 'credit' ? roundMoney(params.creditDueAmount ?? 0) : undefined,
    printCount: 1,
    paymentMethod: params.paymentMethod,
    status: 'completed',
    invoiceQrData,
    eInvoiceUuid: generateUuidV4(),
    zatcaTlvBase64,
    etaStatus: params.receiptSettings?.eInvoiceSystem === 'eta_egypt' ? 'draft' : undefined,
    serviceChargeAmount: totals.serviceChargeAmount,
    taxExemptAmount,
    taxableAmount: totals.taxableAmount,
    isTaxInclusive: params.receiptSettings?.taxPricingMode === 'tax_inclusive',
    isLocked: Boolean(params.receiptSettings?.lockAfterPrint),
    aggregatorPlatform: params.orderType === 'delivery' ? params.aggregatorPlatform : undefined,
    aggregatorCommissionPercent:
      params.orderType === 'delivery' ? aggregatorCommissionPercent : undefined,
    aggregatorCommissionAmount,
    netAfterAggregatorCommission,
    aggregatorOrderReference:
      params.orderType === 'delivery' && params.aggregatorOrderReference
        ? params.aggregatorOrderReference.trim()
        : undefined,
    virtualBrandId: virtualBrand?.id,
    virtualBrandName: virtualBrand?.nameAr,
  };
}

export function canUserDeleteInvoice(role: UserRole): boolean {
  return role === 'admin';
}

export function canUserEditInvoice(role: UserRole): boolean {
  return role === 'admin' || role === 'manager';
}

export function canUserRefundInvoice(role: UserRole, permissions?: AppPermissions): boolean {
  if (role === 'admin') return true;
  if (role === 'manager') return permissions?.manager?.canVoidAndRefund !== false;
  return false;
}

export function canUserViewAllSales(role: UserRole): boolean {
  return role === 'admin' || role === 'manager' || role === 'accountant';
}

export function getVisibleInvoicesForRole(
  invoices: readonly Invoice[],
  role: UserRole,
  currentCashierName: string
): Invoice[] {
  if (canUserViewAllSales(role)) {
    return [...invoices];
  }
  const normalizedCashier = currentCashierName.trim().toLowerCase();
  return invoices.filter(
    (invoice) => (invoice.cashierName || '').trim().toLowerCase() === normalizedCashier
  );
}

export function deleteInvoiceIfAuthorized(
  invoices: readonly Invoice[],
  invoiceId: string,
  role: UserRole
): { ok: boolean; nextInvoices: Invoice[]; errorMessage?: string } {
  if (!canUserDeleteInvoice(role)) {
    return {
      ok: false,
      nextInvoices: [...invoices],
      errorMessage: 'غير مسموح للكاشير بحذف الفواتير. هذه الصلاحية خاصة بالأدمن فقط.',
    };
  }
  return {
    ok: true,
    nextInvoices: invoices.filter((invoice) => invoice.id !== invoiceId),
  };
}
