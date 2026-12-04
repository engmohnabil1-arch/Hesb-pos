import {
  BusinessActivityMode,
  CartItem,
  OrderType,
  getCartItemUnitPrice,
} from '../types';
import { calculateInvoiceTotals, multiplyMoney, roundMoney, sumMoney } from './money';
import { readSectorScopedHubState, writeSectorScopedHubState } from './sectorHubSync';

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

export function submitQrSelfOrder(params: {
  id?: string;
  storeName: string;
  storeCode?: string;
  branchName: string;
  tableNumber?: string;
  customerName?: string;
  customerPhone?: string;
  orderType?: OrderType;
  items: CartItem[];
  taxRatePercent?: number;
  notes?: string;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
}): QrSelfOrderRequest {
  const nowIso = new Date().toISOString();
  const validItems = params.items.filter((it) => (it.quantity || 0) > 0);
  const subtotal = sumMoney(
    validItems.map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
  );
  const taxExemptSubtotal = sumMoney(
    validItems
      .filter((it) => it.product?.isTaxExempt)
      .map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
  );
  const totals = calculateInvoiceTotals({
    subtotal,
    taxExemptSubtotal,
    taxRatePercent: params.taxRatePercent ?? 14,
  });

  const existing = readQrSelfOrders(params.businessType, params.salonGenderMode);
  const id = params.id || `qr-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;

  // Idempotent duplicate check
  const foundExisting = existing.find((o) => o.id === id);
  if (foundExisting) return foundExisting;

  const cleanTable = (params.tableNumber || '').trim();
  const resolvedOrderType: OrderType =
    params.orderType || (cleanTable && cleanTable !== 'سفري' ? 'dine_in' : 'takeaway');

  const record: QrSelfOrderRequest = {
    id,
    qrOrderNumber: `QR-${Date.now().toString().slice(-5)}`,
    storeName: params.storeName || 'حِسبة POS',
    storeCode: params.storeCode,
    branchName: params.branchName || 'الفرع الرئيسي',
    tableNumber: cleanTable || undefined,
    customerName: (params.customerName || '').trim() || undefined,
    customerPhone: (params.customerPhone || '').trim() || undefined,
    orderType: resolvedOrderType,
    items: validItems,
    subtotal: roundMoney(totals.subtotal),
    taxAmount: roundMoney(totals.taxAmount),
    total: roundMoney(totals.total),
    notes: (params.notes || '').trim() || undefined,
    status: 'pending_cashier',
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  writeQrSelfOrders([record, ...existing], params.businessType, params.salonGenderMode);
  return record;
}

export async function pushQrSelfOrderRemote(
  record: QrSelfOrderRequest,
  sectorKey: string
): Promise<{ ok: boolean; error?: string }> {
  if (!record.storeCode) return { ok: false, error: 'NO_STORE_CODE' };
  try {
    const resp = await fetch('/api/store-sync/qr-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storeCode: record.storeCode,
        sectorKey,
        order: record,
      }),
    });
    if (!resp.ok) {
      const data = await resp.json().catch(() => ({}));
      return { ok: false, error: data?.error || `HTTP ${resp.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Network error' };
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
