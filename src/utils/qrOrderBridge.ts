import {
  BusinessActivityMode,
  CartItem,
  OrderType,
  Product,
  getCartItemUnitPrice,
} from '../types';
import {
  addMoney,
  calculateInvoiceTotals,
  multiplyMoney,
  roundMoney,
  sumMoney,
} from './money';
import { readSectorScopedHubState, writeSectorScopedHubState } from './sectorHubSync';
import { resolveApiUrl } from './lanClient';

export type QrOrderStatus =
  | 'pending_cashier'
  | 'sent_to_kitchen'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface QrSelfOrderRequest {
  id: string;
  qrOrderNumber: string;
  linkedOrderNumber?: string;
  storeName: string;
  storeCode?: string;
  branchName: string;
  branchId?: string;
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  orderType: OrderType;
  items: CartItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
  notes?: string;
  status: QrOrderStatus;
  // SECURITY (audit 2.5): proof that this device created the order. The status endpoint now
  // requires it, so an order id alone no longer reveals the guest record.
  trackingToken?: string;
  billRequested?: boolean;
  waiterCalled?: boolean;
  createdAtIso: string;
  updatedAtIso: string;
}

const QR_CHANNEL_NAME = 'hesba_qr_orders_v1';
const QR_DOM_EVENT = 'hesba-qr-orders-updated';

function broadcastQrUpdate(): void {
  if (typeof window === 'undefined') return;
  try {
    window.dispatchEvent(new CustomEvent(QR_DOM_EVENT));
  } catch (_e) {}
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(QR_CHANNEL_NAME);
      ch.postMessage({ type: 'QR_ORDERS_UPDATED', at: Date.now() });
      ch.close();
    }
  } catch (_e) {}
}

function generateSecureQrTokenSuffix(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(4);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // fallback below
  }
  return `${Date.now().toString(36)}00`;
}

export function readQrSelfOrders(
  businessType?: BusinessActivityMode,
  salonGenderMode?: string
): QrSelfOrderRequest[] {
  const list = readSectorScopedHubState<QrSelfOrderRequest[]>(
    'hisba_qr_orders_v1',
    businessType || 'restaurant_cafe',
    [],
    salonGenderMode
  );
  if (!Array.isArray(list)) return [];
  return [...list].sort(
    (a, b) => new Date(b.createdAtIso).getTime() - new Date(a.createdAtIso).getTime()
  );
}

export function writeQrSelfOrders(
  orders: QrSelfOrderRequest[],
  businessType?: BusinessActivityMode,
  salonGenderMode?: string
): void {
  const trimmed = orders.slice(0, 150);
  writeSectorScopedHubState(
    'hisba_qr_orders_v1',
    businessType || 'restaurant_cafe',
    trimmed,
    salonGenderMode
  );
  broadcastQrUpdate();
}

export function validateAndRepriceQrOrderItems(params: {
  items: readonly CartItem[];
  catalogProducts?: readonly Product[];
  existingQrOrders?: readonly QrSelfOrderRequest[];
  branchId?: string;
  taxRatePercent?: number;
}): {
  ok: boolean;
  errorMessage?: string;
  verifiedItems: CartItem[];
  subtotal: number;
  taxAmount: number;
  total: number;
} {
  const validInputItems = params.items.filter((it) => Number(it.quantity) > 0);
  const catalog = params.catalogProducts;

  // Track already-held quantities from active un-completed QR orders
  const heldByProductId = new Map<string, number>();
  if (params.existingQrOrders) {
    for (const qr of params.existingQrOrders) {
      if (qr.status !== 'pending_cashier' && qr.status !== 'sent_to_kitchen') continue;
      for (const qItem of qr.items || []) {
        const pid = qItem?.product?.id;
        if (pid) {
          heldByProductId.set(pid, (heldByProductId.get(pid) || 0) + Math.max(0, Number(qItem.quantity) || 0));
        }
      }
    }
  }

  const requestedTotalsById = new Map<string, number>();
  const verifiedItems: CartItem[] = [];

  for (const item of validInputItems) {
    const qty = Math.min(250, Math.round(Number(item.quantity) * 1000) / 1000);
    if (!Number.isFinite(qty) || qty <= 0) continue;

    const pid = item.product?.id;
    const authProduct = catalog && pid ? catalog.find((p) => p.id === pid) : item.product;
    if (!authProduct || !authProduct.id) {
      return {
        ok: false,
        errorMessage: 'يوجد صنف غير معروف أو تم إزالته من المنيو.',
        verifiedItems: [],
        subtotal: 0,
        taxAmount: 0,
        total: 0,
      };
    }

    if (authProduct.isOutOfStock86) {
      return {
        ok: false,
        errorMessage: `عذراً، الصنف "${authProduct.nameEg || authProduct.nameAr}" غير متوفر حالياً (86).`,
        verifiedItems: [],
        subtotal: 0,
        taxAmount: 0,
        total: 0,
      };
    }

    // Recompute authoritative unit price strictly from catalog item, variant, and modifiers
    let unitPrice = Number(authProduct.price) || 0;
    let resolvedVariantLabel = item.selectedVariantLabel;
    if (item.selectedVariantId && Array.isArray(authProduct.variants)) {
      const matchedVariant = authProduct.variants.find((v) => v.id === item.selectedVariantId);
      if (matchedVariant) {
        unitPrice = Number(matchedVariant.price) || unitPrice;
        resolvedVariantLabel = matchedVariant.label;
      }
    }

    const verifiedMods = Array.isArray(item.selectedModifiers)
      ? item.selectedModifiers.map((mod) => {
          let verifiedDelta = Number(mod.priceDelta) || 0;
          if (Array.isArray(authProduct.modifiers)) {
            const grp = authProduct.modifiers.find((g) => g.name === mod.groupName);
            const opt = grp?.options.find((o) => o.name === mod.optionName);
            if (opt) {
              verifiedDelta = Number(opt.priceDelta) || 0;
            }
          }
          unitPrice = addMoney(unitPrice, verifiedDelta);
          return { ...mod, priceDelta: verifiedDelta };
        })
      : undefined;

    const totalForProd = (requestedTotalsById.get(authProduct.id) || 0) + qty;
    requestedTotalsById.set(authProduct.id, totalForProd);

    if (catalog && catalog.length > 0) {
      const branchEntry = params.branchId ? authProduct.branchStocks?.[params.branchId] : undefined;
      const rawStock = branchEntry ? Number(branchEntry.stock) : Number(authProduct.stock);
      const held = heldByProductId.get(authProduct.id) || 0;
      const remainingAvailable = Math.max(0, rawStock - held);
      if (totalForProd > remainingAvailable + 0.0001) {
        return {
          ok: false,
          errorMessage: `الكمية المطلوبة من "${authProduct.nameEg || authProduct.nameAr}" (${totalForProd}) تتجاوز المتاح حالياً (${remainingAvailable}).`,
          verifiedItems: [],
          subtotal: 0,
          taxAmount: 0,
          total: 0,
        };
      }
    }

    verifiedItems.push({
      ...item,
      product: authProduct,
      quantity: qty,
      selectedVariantLabel: resolvedVariantLabel,
      selectedModifiers: verifiedMods,
      appliedUnitPrice: roundMoney(Math.max(0, unitPrice)),
    });
  }

  const subtotal = sumMoney(
    verifiedItems.map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
  );
  const taxExemptSubtotal = sumMoney(
    verifiedItems
      .filter((it) => it.product?.isTaxExempt)
      .map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
  );
  const totals = calculateInvoiceTotals({
    subtotal,
    taxExemptSubtotal,
    taxRatePercent: params.taxRatePercent ?? 14,
  });

  return {
    ok: true,
    verifiedItems,
    subtotal: roundMoney(totals.subtotal),
    taxAmount: roundMoney(totals.taxAmount),
    total: roundMoney(totals.total),
  };
}

export function submitQrSelfOrder(params: {
  id?: string;
  storeName: string;
  storeCode?: string;
  branchName: string;
  branchId?: string;
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  orderType?: OrderType;
  items: CartItem[];
  catalogProducts?: readonly Product[];
  allowEmptyServiceCall?: boolean;
  taxRatePercent?: number;
  notes?: string;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
}): QrSelfOrderRequest {
  const nowIso = new Date().toISOString();
  const existing = readQrSelfOrders(params.businessType, params.salonGenderMode);
  const id = params.id || `qr-${Date.now()}-${generateSecureQrTokenSuffix()}`;

  // Idempotent duplicate check
  const foundExisting = existing.find((o) => o.id === id);
  if (foundExisting) return foundExisting;

  const validated = validateAndRepriceQrOrderItems({
    items: params.items,
    catalogProducts: params.catalogProducts,
    existingQrOrders: existing,
    branchId: params.branchId,
    taxRatePercent: params.taxRatePercent ?? 14,
  });

  if (!validated.ok) {
    throw new Error(validated.errorMessage || 'تعذر التحقق من أصناف أو رصيد الطلب.');
  }
  if (validated.verifiedItems.length === 0 && !params.allowEmptyServiceCall) {
    throw new Error('لا يمكن إرسال طلب فارغ بدون أصناف.');
  }

  const cleanTable = (params.tableNumber || '').trim();
  const resolvedOrderType: OrderType =
    params.orderType || (cleanTable && cleanTable !== 'سفري' ? 'dine_in' : 'takeaway');

  const record: QrSelfOrderRequest = {
    id,
    qrOrderNumber: `QR-${Date.now().toString().slice(-5)}`,
    storeName: params.storeName || 'حِسبة POS',
    storeCode: params.storeCode,
    branchName: params.branchName || 'الفرع الرئيسي',
    branchId: params.branchId,
    tableNumber: cleanTable || undefined,
    customerName: (params.customerName || '').trim() || undefined,
    customerPhone: (params.customerPhone || '').trim() || undefined,
    orderType: resolvedOrderType,
    items: validated.verifiedItems,
    subtotal: validated.subtotal,
    taxAmount: validated.taxAmount,
    total: validated.total,
    notes: (params.notes || '').trim() || undefined,
    status: 'pending_cashier',
    trackingToken: (() => {
      const rnd = new Uint8Array(16);
      try {
        crypto.getRandomValues(rnd);
      } catch {
        for (let i = 0; i < rnd.length; i++) rnd[i] = Math.floor(Math.random() * 256);
      }
      return Array.from(rnd, (b) => b.toString(16).padStart(2, '0')).join('');
    })(),
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  writeQrSelfOrders([record, ...existing], params.businessType, params.salonGenderMode);
  return record;
}

export async function pushQrSelfOrderRemote(
  record: QrSelfOrderRequest,
  sectorKey: string
): Promise<{ ok: boolean; order?: QrSelfOrderRequest; error?: string; isTransient?: boolean }> {
  if (!record.storeCode) return { ok: false, error: 'NO_STORE_CODE' };
  try {
    const resp = await fetch(resolveApiUrl('/api/store-sync/qr-order'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeCode: record.storeCode,
        sectorKey,
        order: record,
      }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      // 5xx / network-level failures mean the store server could not process the order (it is
      // unreachable or crashed) — never the customer's fault, so it must stay retryable offline.
      const isServerFault = resp.status >= 500 || resp.status === 0;
      return {
        ok: false,
        isTransient: isServerFault,
        error: data?.error || `HTTP ${resp.status}`,
      };
    }
    const serverOrder =
      data?.order && typeof data.order === 'object' ? (data.order as QrSelfOrderRequest) : null;
    // Keep the local order in sync with the identifiers the server issued (tracking token).
    if (serverOrder) {
      const existingList = readQrSelfOrders(undefined, undefined);
      const nextList = existingList.map((o) =>
        o.id === serverOrder.id
          ? {
              ...o,
              trackingToken: serverOrder.trackingToken || o.trackingToken,
              status: serverOrder.status || o.status,
            }
          : o
      );
      if (existingList.some((o) => o.id === serverOrder.id)) {
        writeQrSelfOrders(nextList);
      }
    }
    return {
      ok: true,
      order: serverOrder || record,
    };
  } catch (err) {
    // Offline / DNS / timeout: the order was never delivered, so it must not be cancelled.
    return {
      ok: false,
      isTransient: true,
      error: err instanceof Error ? err.message : 'Network error',
    };
  }
}

export function updateQrSelfOrderStatus(
  orderId: string,
  nextStatus: QrOrderStatus,
  options?: {
    linkedOrderNumber?: string;
    businessType?: BusinessActivityMode;
    salonGenderMode?: string;
  }
): QrSelfOrderRequest | null {
  const existing = readQrSelfOrders(options?.businessType, options?.salonGenderMode);
  let updatedItem: QrSelfOrderRequest | null = null;
  const nowIso = new Date().toISOString();
  const nextList = existing.map((o) => {
    if (o.id !== orderId) return o;
    updatedItem = {
      ...o,
      status: nextStatus,
      linkedOrderNumber: options?.linkedOrderNumber || o.linkedOrderNumber,
      updatedAtIso: nowIso,
    };
    return updatedItem;
  });
  if (updatedItem) {
    writeQrSelfOrders(nextList, options?.businessType, options?.salonGenderMode);
  }
  return updatedItem;
}

export function syncQrOrderFromKdsStatus(
  orderNumber: string,
  kdsStatus: 'new' | 'preparing' | 'ready' | 'delivered',
  options?: {
    businessType?: BusinessActivityMode;
    salonGenderMode?: string;
  }
): void {
  if (!orderNumber) return;
  const existing = readQrSelfOrders(options?.businessType, options?.salonGenderMode);
  const mapped: QrOrderStatus =
    kdsStatus === 'preparing'
      ? 'preparing'
      : kdsStatus === 'ready'
      ? 'ready'
      : kdsStatus === 'delivered'
      ? 'completed'
      : 'sent_to_kitchen';

  let changed = false;
  const nowIso = new Date().toISOString();
  const nextList = existing.map((o) => {
    if (o.linkedOrderNumber === orderNumber || o.qrOrderNumber === orderNumber) {
      if (o.status === 'completed' || o.status === 'cancelled') return o;
      changed = true;
      return { ...o, status: mapped, updatedAtIso: nowIso };
    }
    return o;
  });
  if (changed) {
    writeQrSelfOrders(nextList, options?.businessType, options?.salonGenderMode);
  }
}

export function requestQrTableBillOrWaiter(
  orderId: string,
  action: 'waiter' | 'bill',
  options?: {
    businessType?: BusinessActivityMode;
    salonGenderMode?: string;
  }
): QrSelfOrderRequest | null {
  const existing = readQrSelfOrders(options?.businessType, options?.salonGenderMode);
  let updatedItem: QrSelfOrderRequest | null = null;
  const nowIso = new Date().toISOString();
  const nextList = existing.map((o) => {
    if (o.id !== orderId) return o;
    updatedItem = {
      ...o,
      waiterCalled: action === 'waiter' ? true : o.waiterCalled,
      billRequested: action === 'bill' ? true : o.billRequested,
      updatedAtIso: nowIso,
    };
    return updatedItem;
  });
  if (updatedItem) {
    writeQrSelfOrders(nextList, options?.businessType, options?.salonGenderMode);
  }
  return updatedItem;
}

export function subscribeToQrOrders(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (!e.key || e.key.includes('hisba_qr_orders_v1')) {
      callback();
    }
  };
  const onCustom = () => callback();
  let ch: BroadcastChannel | null = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      ch = new BroadcastChannel(QR_CHANNEL_NAME);
      ch.onmessage = () => callback();
    }
  } catch (_e) {}
  window.addEventListener('storage', onStorage);
  window.addEventListener(QR_DOM_EVENT, onCustom);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(QR_DOM_EVENT, onCustom);
    try {
      ch?.close();
    } catch (_e) {}
  };
}
