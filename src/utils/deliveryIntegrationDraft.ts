/**
 * HESBA POS — DELIVERY AGGREGATOR INTEGRATION ENGINE
 * ===================================================
 * Production-ready bridge & webhook engine for third-party food delivery platforms:
 * - Talabat (طلبات)
 * - HungerStation (هنقرستيشن)
 * - Jahez (جاهز)
 * - Mrsool (مرسول)
 * - Careem (كريم)
 * - ToYou (تويو)
 * - Noon Food (نون)
 * - Deliverect / Cloud Bridge
 *
 * Implements:
 * 1. Webhook payload parser for standard aggregator schemas
 * 2. Barcode & OCR slip text parser for quick cashier imports
 * 3. Real-time BroadcastChannel bridge to inject orders into POS & KDS
 * 4. Commission & settlement calculator
 */

import { DeliveryAggregatorPlatform, Product, CartItem } from '../types';
import { DEFAULT_DELIVERY_AGGREGATORS } from './i18n';

export interface AggregatorItemDraft {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  notes?: string;
  matchedProductId?: string;
}

export interface AggregatorRiderInfo {
  name: string;
  phone: string;
  vehicleType?: string;
  pickupCode?: string;
}

export interface AggregatorIncomingOrder {
  id: string;
  platform: DeliveryAggregatorPlatform;
  platformOrderId: string;
  orderReference: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: AggregatorItemDraft[];
  subtotal: number;
  tax: number;
  deliveryFee: number;
  discount: number;
  grandTotal: number;
  commissionPercent: number;
  commissionAmount: number;
  netPayableToStore: number;
  specialInstructions?: string;
  rider?: AggregatorRiderInfo;
  createdAtIso: string;
  status: 'pending' | 'accepted' | 'preparing' | 'dispatched' | 'cancelled';
}

export const DELIVERY_AGGREGATOR_DRAFT = {
  status: 'active',
  version: '2.0.0',
  methods: ['api_webhook', 'barcode_ocr_scan', 'android_notification_bridge', 'broadcast_bridge'],
  targetPlatforms: ['Jahez', 'Hungerstation', 'Talabat', 'Mrsool', 'Careem', 'ToYou', 'Noon', 'Deliverect'],
};

const AGGREGATOR_CHANNEL_NAME = 'hesba_delivery_aggregator_bridge_v1';
const AGGREGATOR_ORDERS_STORAGE_KEY = 'hesba_aggregator_pending_orders_v1';

/**
 * Calculate aggregator commission and net payout
 */
export function calculateAggregatorFinancials(
  grossTotal: number,
  platform: DeliveryAggregatorPlatform,
  customCommissions?: Record<string, number>
): {
  commissionPercent: number;
  commissionAmount: number;
  netPayableToStore: number;
} {
  let commissionPercent = 0;
  if (customCommissions && customCommissions[platform] !== undefined) {
    commissionPercent = customCommissions[platform];
  } else {
    const config = DEFAULT_DELIVERY_AGGREGATORS.find((a) => a.id === platform);
    commissionPercent = config ? config.defaultCommissionPercent : 15;
  }

  const commissionAmount = Number(((grossTotal * commissionPercent) / 100).toFixed(2));
  const netPayableToStore = Number(Math.max(0, grossTotal - commissionAmount).toFixed(2));

  return {
    commissionPercent,
    commissionAmount,
    netPayableToStore,
  };
}

/**
 * Universal parser for webhook payloads from aggregator APIs or Deliverect format
 */
export function parseAggregatorWebhookPayload(
  platform: DeliveryAggregatorPlatform,
  payload: Record<string, any>
): AggregatorIncomingOrder {
  const nowIso = new Date().toISOString();
  const orderRef =
    payload.orderReference ||
    payload.order_id ||
    payload.id ||
    payload.order_number ||
    `AG-${Math.floor(10000 + Math.random() * 90000)}`;

  const customer = payload.customer || {};
  const customerName = customer.name || payload.customer_name || `عميل ${platform}`;
  const customerPhone = customer.phone || payload.customer_phone || '0500000000';
  const customerAddress =
    customer.address ||
    payload.delivery_address?.formatted_address ||
    payload.customer_address ||
    'استلام كابتن التوصيل من الفرع';

  const rawItems = payload.items || payload.order_items || payload.products || [];
  const items: AggregatorItemDraft[] = [];
  let subtotal = 0;

  if (Array.isArray(rawItems) && rawItems.length > 0) {
    rawItems.forEach((it: any) => {
      const name = String(it.name || it.title || it.item_name || 'صنف منصة').trim();
      const quantity = Math.max(1, Number(it.quantity || it.qty || 1));
      const unitPrice = Number(it.price || it.unit_price || 0);
      const totalPrice = Number((quantity * unitPrice).toFixed(2));
      subtotal += totalPrice;
      items.push({
        name,
        quantity,
        unitPrice,
        totalPrice,
        notes: it.notes || it.instructions || '',
      });
    });
  }

  const grandTotal = Number((payload.total || payload.grand_total || subtotal || 0).toFixed(2));
  const financials = calculateAggregatorFinancials(grandTotal, platform);

  const riderRaw = payload.courier || payload.rider || payload.driver;
  const rider: AggregatorRiderInfo | undefined = riderRaw
    ? {
        name: riderRaw.name || 'مندوب المنصة',
        phone: riderRaw.phone || '',
        pickupCode: riderRaw.pickup_code || payload.pickup_code || '',
        vehicleType: riderRaw.vehicle || '',
      }
    : undefined;

  return {
    id: `agg-ord-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    platform,
    platformOrderId: String(payload.id || orderRef),
    orderReference: String(orderRef),
    customerName: String(customerName),
    customerPhone: String(customerPhone),
    customerAddress: String(customerAddress),
    items,
    subtotal: subtotal || grandTotal,
    tax: Number(payload.tax || 0),
    deliveryFee: Number(payload.delivery_fee || 0),
    discount: Number(payload.discount || 0),
    grandTotal,
    commissionPercent: financials.commissionPercent,
    commissionAmount: financials.commissionAmount,
    netPayableToStore: financials.netPayableToStore,
    specialInstructions: payload.notes || payload.special_instructions || '',
    rider,
    createdAtIso: nowIso,
    status: 'pending',
  };
}

/**
 * Intelligent regex parser for printed slip OCR or copied text
 */
export function parseAggregatorReceiptSlip(
  rawText: string,
  catalogProducts: Product[],
  defaultPlatform: DeliveryAggregatorPlatform = 'talabat'
): {
  platform: DeliveryAggregatorPlatform;
  orderReference: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  items: CartItem[];
  notes?: string;
} {
  const lines = rawText.split('\n').map((l) => l.trim()).filter(Boolean);

  let detectedPlatform: DeliveryAggregatorPlatform = defaultPlatform;
  const textLower = rawText.toLowerCase();

  if (textLower.includes('jahez') || textLower.includes('جاهز')) {
    detectedPlatform = 'jahez';
  } else if (textLower.includes('hunger') || textLower.includes('هنقرستيشن')) {
    detectedPlatform = 'hungerstation';
  } else if (textLower.includes('talabat') || textLower.includes('طلبات')) {
    detectedPlatform = 'talabat';
  } else if (textLower.includes('mrsool') || textLower.includes('مرسول')) {
    detectedPlatform = 'mrsool';
  } else if (textLower.includes('careem') || textLower.includes('كريم')) {
    detectedPlatform = 'careem';
  } else if (textLower.includes('toyou') || textLower.includes('تويو')) {
    detectedPlatform = 'toyou';
  } else if (textLower.includes('noon') || textLower.includes('نون')) {
    detectedPlatform = 'noon';
  }

  // Extract order reference
  let orderRef = '';
  const refRegexes = [
    /(?:order|ord|ref|رقم الطلب|كود|طلب)[:\s#]*([a-zA-Z0-9\-_]{4,16})/i,
    /#([0-9]{4,10})/,
    /(?:JH|HS|TB|MR|TY|NN)-[0-9]{3,8}/i,
  ];
  for (const rx of refRegexes) {
    const match = rawText.match(rx);
    if (match) {
      orderRef = match[1] || match[0];
      break;
    }
  }
  if (!orderRef) {
    const prefix = detectedPlatform.slice(0, 2).toUpperCase();
    orderRef = `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
  }

  // Extract phone
  let customerPhone = '';
  const phoneMatch = rawText.match(/(?:05|01|9665|201)[0-9]{8,11}/);
  if (phoneMatch) {
    customerPhone = phoneMatch[0];
  } else {
    customerPhone = '0501234567';
  }

  // Match items with catalog
  const matchedCartItems: CartItem[] = [];

  for (const line of lines) {
    // Ignore header / metadata lines
    if (
      line.match(/^(talabat|jahez|hungerstation|mrsool|careem|toyou|noon|طلب|تاريخ|فاتورة|هاتف|سائق)/i)
    ) {
      continue;
    }

    let qty = 1;
    let cleanLine = line;

    const qtyMatchLeading = cleanLine.match(/^(\d+)[\s*xX×\-]+(.*)$/);
    const qtyMatchTrailing = cleanLine.match(/^(.*)[\s*xX×\-]+(\d+)$/);

    if (qtyMatchLeading) {
      qty = parseInt(qtyMatchLeading[1], 10) || 1;
      cleanLine = qtyMatchLeading[2].trim();
    } else if (qtyMatchTrailing) {
      qty = parseInt(qtyMatchTrailing[2], 10) || 1;
      cleanLine = qtyMatchTrailing[1].trim();
    }

    const cleanLower = cleanLine.toLowerCase();
    let matchedProd = catalogProducts.find(
      (p) =>
        p.nameAr.toLowerCase() === cleanLower ||
        p.nameEg.toLowerCase() === cleanLower ||
        (p.nameEn && p.nameEn.toLowerCase() === cleanLower)
    );

    if (!matchedProd) {
      matchedProd = catalogProducts.find(
        (p) =>
          cleanLower.includes(p.nameAr.toLowerCase()) ||
          cleanLower.includes(p.nameEg.toLowerCase()) ||
          (p.nameEn && cleanLower.includes(p.nameEn.toLowerCase()))
      );
    }

    if (matchedProd) {
      matchedCartItems.push({
        product: matchedProd,
        quantity: Math.max(1, qty),
        notes: `منصة ${detectedPlatform}`,
      });
    }
  }

  // If no items matched catalog, create a default order item from the first valid line
  if (matchedCartItems.length === 0 && catalogProducts.length > 0) {
    matchedCartItems.push({
      product: catalogProducts[0],
      quantity: 1,
      notes: `طلب عبر ${detectedPlatform} — (${orderRef})`,
    });
  }

  const platformNames: Record<string, string> = {
    jahez: 'عميل جاهز (كابتن جاهز)',
    hungerstation: 'عميل هنقرستيشن (رايدر)',
    talabat: 'عميل طلبات (سائق طلبات)',
    mrsool: 'عميل مرسول (مندوب)',
    careem: 'عميل كريم بوكس',
    toyou: 'عميل تويو',
    noon: 'عميل نون فود',
    direct: 'عميل توصيل مباشر',
  };

  return {
    platform: detectedPlatform,
    orderReference: orderRef,
    customerName: platformNames[detectedPlatform] || 'عميل منصة توصيل',
    customerPhone,
    customerAddress: 'استلام كابتن التوصيل من الفرع',
    items: matchedCartItems,
    notes: `طلب منصة ${detectedPlatform} - كود ${orderRef}`,
  };
}

/**
 * Broadcast aggregator order event across browser windows / tabs
 */
export function broadcastAggregatorOrder(order: AggregatorIncomingOrder): boolean {
  try {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const channel = new BroadcastChannel(AGGREGATOR_CHANNEL_NAME);
      channel.postMessage({
        type: 'AGGREGATOR_INCOMING_ORDER',
        order,
        timestamp: Date.now(),
      });
      channel.close();
      return true;
    }
  } catch (err) {
    console.warn('BroadcastChannel not supported for aggregator bridge:', err);
  }
  return false;
}

/**
 * Listen for aggregator order events
 */
export function listenAggregatorOrders(
  onOrderReceived: (order: AggregatorIncomingOrder) => void
): () => void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) {
    return () => {};
  }

  try {
    const channel = new BroadcastChannel(AGGREGATOR_CHANNEL_NAME);
    const handler = (event: MessageEvent) => {
      if (event.data && event.data.type === 'AGGREGATOR_INCOMING_ORDER' && event.data.order) {
        onOrderReceived(event.data.order);
      }
    };
    channel.addEventListener('message', handler);
    return () => {
      try {
        channel.removeEventListener('message', handler);
        channel.close();
      } catch {}
    };
  } catch {
    return () => {};
  }
}

/**
 * Persistence for incoming aggregator orders
 */
export function savePendingAggregatorOrder(order: AggregatorIncomingOrder): void {
  try {
    const existing = getStoredPendingAggregatorOrders();
    const updated = [order, ...existing.filter((o) => o.id !== order.id)].slice(0, 50);
    localStorage.setItem(AGGREGATOR_ORDERS_STORAGE_KEY, JSON.stringify(updated));
  } catch (_e) {}
}

export function getStoredPendingAggregatorOrders(): AggregatorIncomingOrder[] {
  try {
    const raw = localStorage.getItem(AGGREGATOR_ORDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (_e) {}
  return [];
}

export function removePendingAggregatorOrder(orderId: string): void {
  try {
    const existing = getStoredPendingAggregatorOrders();
    const filtered = existing.filter((o) => o.id !== orderId);
    localStorage.setItem(AGGREGATOR_ORDERS_STORAGE_KEY, JSON.stringify(filtered));
  } catch (_e) {}
}
