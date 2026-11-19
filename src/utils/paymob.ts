/**
 * Paymob integration (بوابة الدفع)."
 *
 * ## The problem this solves
 *
 * The POS advertises fourteen payment methods (card, Mada, InstaPay, Vodafone
 * Cash, Fawry, Aman, Tabby, Tamara...). Before this module only CASH actually
 * moved money: `card` and `instapay` were recorded as a label on the order
 * and nothing was ever charged.
 *
 * ## The architecture
 *
 * Paymob has two different kinds of credential:
 *
 *   - the ACCEPT KEY, which is publishable and belongs in the browser;
 *   - the API SECRET KEY, which creates orders, payment keys and refunds.
 *     That one must never reach the client bundle, because the client bundle
 *     is a public download.
 *
 * So every call that needs the secret goes through the local Express server
 * (`server.ts`), which owns the key. The browser talks to
 * `/api/payments/paymob/*` and never sees the secret.
 *
 * The customer pays inside a Paymob hosted iframe, and Paymob calls the
 * server back on the webhook. The server verifies the callback signature
 * before it records anything.
 */

export const PAYMOB_API_BASE = 'https://accept.paymob.com/api';

// ===========================================================================
// Configuration
// ===========================================================================

export interface PaymobConfig {
  /** The merchant id from the Paymob dashboard. */
  merchantId: string;
  /** The online (or wallet) integration id. */
  integrationId: string;
  /** The iframe id used for the hosted payment page. */
  iframeId: string;
  /** Optional in-store terminal id, for the POS integration. */
  terminalId?: string;
  /** True when the transaction was created through a physical terminal. */
  useTerminal?: boolean;
  /** The currency. EGP is the Egyptian pound, SAR the Saudi riyal. */
  currency?: string;
}

const CONFIG_STORAGE_KEY = 'hesba_paymob_config_v1';

export function readPaymobConfig(): PaymobConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PaymobConfig;
    if (!parsed?.merchantId || !parsed?.integrationId || !parsed?.iframeId) return null;
    return { currency: 'EGP', ...parsed };
  } catch {
    return null;
  }
}

export function writePaymobConfig(config: PaymobConfig): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify({ currency: 'EGP', ...config }));
  } catch {
    /* storage unavailable */
  }
}

export function clearPaymobConfig(): void {
  try {
    localStorage.removeItem(CONFIG_STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

// ===========================================================================
// Types
// ===========================================================================

export type PaymobPaymentStatus =
  | 'pending'
  | 'authorized'
  | 'completed'
  | 'captured'
  | 'refunded'
  | 'partially_refunded'
  | 'declined'
  | 'failed'
  | 'unknown';

export interface PaymobTransaction {
  /** Paymob's own transaction id. */
  id: string | number;
  /** The order id created in Paymob. */
  orderId: string | number;
  /** The amount in cents (Paymob's unit). */
  amountCents: number;
  currency: string;
  status: PaymobPaymentStatus;
  /** The card / wallet that paid. */
  sourceData?: {
    pan?: string;
    cardType?: string;
    issuer?: string;
    acquirer?: string;
    wallet?: string;
  };
  /** True when the customer paid in cash through a Paymob terminal. */
  isCashPayment?: boolean;
  createdAt?: string;
  /** The order reference used in this shop. */
  merchantOrderId?: string;
}

export interface PaymobOrderItem {
  name: string;
  amountCents: number;
  quantity: number;
}

export interface PaymobPaymentRequest {
  /** The order reference in this shop. */
  merchantOrderId: string;
  amountCents: number;
  items: PaymobOrderItem[];
  customer?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phoneNumber?: string;
  };
  /** Extra data stored with the order. */
  extra?: Record<string, unknown>;
}

export interface PaymobPaymentResult {
  ok: boolean;
  transaction?: PaymobTransaction;
  /** The URL of the hosted payment iframe, when a payment is needed. */
  redirectUrl?: string;
  error?: string;
}

// ===========================================================================
// Server proxy client
// ===========================================================================

export class PaymobError extends Error {
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = 'PaymobError';
    this.status = status;
  }
}

async function proxyRequest<T>(
  path: string,
  body: unknown,
  method: 'GET' | 'POST' = 'POST'
): Promise<T> {
  const res = await fetch(`/api/payments/paymob${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify(body ?? {}) : undefined,
  });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not json */
  }
  if (!res.ok) {
    const message =
      (json as { error?: string } | null)?.error ||
      `فشل الاتصال ببوابة الدفع (${res.status})`;
    throw new PaymobError(message, res.status);
  }
  return json as T;
}

/**
 * Start a payment.
 *
 * The server creates the Paymob order and the payment key, then returns the
 * hosted iframe URL the cashier opens for the customer.
 */
export async function startPaymobPayment(
  request: PaymobPaymentRequest,
  config: PaymobConfig
): Promise<PaymobPaymentResult> {
  try {
    const res = await proxyRequest<{
      ok: boolean;
      transaction?: PaymobTransaction;
      redirectUrl?: string;
      error?: string;
    }>('/start', {
      ...request,
      config: {
        merchantId: config.merchantId,
        integrationId: config.integrationId,
        iframeId: config.iframeId,
        terminalId: config.terminalId,
        useTerminal: config.useTerminal,
        currency: config.currency || 'EGP',
      },
    });
    if (!res.ok) return { ok: false, error: res.error || 'تعذر بدء عملية الدفع' };
    return res;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر بدء عملية الدفع',
    };
  }
}

/** Confirm a transaction with Paymob (the authoritative status). */
export async function confirmPaymobTransaction(
  transactionId: string | number
): Promise<PaymobTransaction | null> {
  try {
    const res = await proxyRequest<{ ok: boolean; transaction?: PaymobTransaction }>(
      `/transaction/${encodeURIComponent(String(transactionId))}`,
      {},
      'GET'
    );
    return res.ok ? res.transaction || null : null;
  } catch {
    return null;
  }
}

/** Refund a transaction (full or partial). */
export async function refundPaymobTransaction(params: {
  transactionId: string | number;
  amountCents?: number;
  reason?: string;
}): Promise<PaymobPaymentResult> {
  try {
    const res = await proxyRequest<{ ok: boolean; transaction?: PaymobTransaction; error?: string }>(
      '/refund',
      {
        transactionId: params.transactionId,
        amountCents: params.amountCents,
        reason: params.reason || 'requested_by_customer',
      }
    );
    if (!res.ok) return { ok: false, error: res.error || 'فشل الاسترجاع' };
    return res;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'فشل الاسترجاع',
    };
  }
}

/** List the transactions Paymob has for this shop, for the settlement report. */
export async function listPaymobTransactions(params: {
  from?: string;
  to?: string;
  page?: number;
}): Promise<PaymobTransaction[]> {
  try {
    const res = await proxyRequest<{ ok: boolean; transactions?: PaymobTransaction[] }>(
      `/transactions?from=${encodeURIComponent(params.from || '')}&to=${encodeURIComponent(
        params.to || ''
      )}&page=${params.page || 1}`,
      {},
      'GET'
    );
    return res.ok ? res.transactions || [] : [];
  } catch {
    return [];
  }
}

// ===========================================================================
// The hosted payment page
// ===========================================================================

/**
 * The URL of the Paymob hosted iframe where the customer pays.
 * The transaction id is passed back to the shop in the return URL query.
 */
export function buildPaymobIframeUrl(params: {
  iframeId: string;
  paymentToken: string;
  returnUrl: string;
}): string {
  const url = new URL(`https://accept.paymob.com/api/acceptance/iframes/${params.iframeId}`);
  url.searchParams.set('payment_token', params.paymentToken);
  url.searchParams.set('return_url', params.returnUrl);
  return url.toString();
}

/** The URL Paymob redirects back to after the customer pays. */
export function buildReturnUrl(origin?: string): string {
  const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${base}/?paymob_return=1`;
}

/**
 * Read the transaction result out of the URL Paymob redirected back to.
 * Returns null when the shop was not opened through a Paymob payment.
 */
export function readPaymobReturn(search: string): {
  transactionId?: string;
  orderId?: string;
  pending?: boolean;
} | null {
  try {
    const params = new URLSearchParams(search);
    const transactionId =
      params.get('transaction_id') ||
      params.get('transactionId') ||
      params.get('id');
    const orderId = params.get('order') || params.get('order_id') || params.get('orderId');
    const pending = params.get('pending') === 'true';
    if (!transactionId && !orderId && !pending) return null;
    return { transactionId: transactionId || undefined, orderId: orderId || undefined, pending };
  } catch {
    return null;
  }
}

// ===========================================================================
// Callback signature
// ===========================================================================

/**
 * The field order Paymob uses when it computes the HMAC of a callback.
 * The order is fixed by Paymob and is NOT the order the fields appear in the
 * payload, so it has to be spelled out.
 */
export const PAYMOB_HMAC_FIELD_ORDER = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order',
  'owner',
  'pending',
  'source_data',
  'success',
] as const;

/**
 * Verify the HMAC Paymob sends with a callback.
 *
 * The HMAC is computed over the JSON of the listed fields, in this exact
 * order, with the values separated by `&`. The key is the merchant's secret.
 */
export async function verifyPaymobHmac(params: {
  payload: Record<string, unknown>;
  receivedHmac: string;
  secret: string;
}): Promise<{ valid: boolean; computed: string; reason?: string }> {
  const parts: string[] = [];
  for (const field of PAYMOB_HMAC_FIELD_ORDER) {
    const value = params.payload[field];
    if (value === undefined || value === null) {
      return {
        valid: false,
        computed: '',
        reason: `الحقل ${field} مفقود في الـ callback`,
      };
    }
    const text =
      typeof value === 'object' ? JSON.stringify(value) : String(value);
    parts.push(text);
  }
  const computed = await hmacSha512Hex(parts.join('&'), params.secret);
  const a = computed.toLowerCase();
  const b = String(params.receivedHmac || '').toLowerCase();
  return { valid: a === b && a.length > 0, computed };
}

/**
 * HMAC-SHA512, hex encoded.
 *
 * WebCrypto provides HMAC-SHA512 in every current browser and in Node, so
 * there is no reason to hand-roll the primitive: a subtly wrong SHA-512 would
 * silently accept forged payment callbacks.
 */
export async function hmacSha512Hex(message: string, secret: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('Web Crypto غير متاح — لا يمكن التحقق من توقيع بوابة الدفع.');
  }
  const key = await subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const sig = await subtle.sign('HMAC', key, new TextEncoder().encode(message));
  const bytes = new Uint8Array(sig);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

// ===========================================================================
// Settlement reconciliation
// ===========================================================================

export interface PaymobSettlementRow {
  transactionId: string;
  orderId: string;
  merchantOrderId: string;
  amountCents: number;
  currency: string;
  status: PaymobPaymentStatus;
  createdAt: string;
  /** What the shop recorded for this transaction. */
  shopAmountCents?: number;
  /** True when the amounts or the statuses disagree. */
  mismatch: boolean;
}

/**
 * Compare what Paymob says against what the shop recorded.
 * A mismatch is what a settlement report is for.
 */
export function reconcilePaymobTransactions(params: {
  paymob: PaymobTransaction[];
  shop: Array<{
    paymobTransactionId?: string;
    paymobOrderId?: string;
    merchantOrderId?: string;
    total: number;
    paymentMethod: string;
    createdAt?: string;
  }>;
  currency?: string;
}): PaymobSettlementRow[] {
  const shopById = new Map<string, (typeof params.shop)[number]>();
  for (const s of params.shop) {
    if (s.paymobTransactionId) shopById.set(String(s.paymobTransactionId), s);
    else if (s.paymobOrderId) shopById.set(String(s.paymobOrderId), s);
    else if (s.merchantOrderId) shopById.set(s.merchantOrderId, s);
  }

  const rows: PaymobSettlementRow[] = [];
  for (const t of params.paymob) {
    const key = String(t.id);
    const match =
      shopById.get(key) ||
      shopById.get(String(t.orderId)) ||
      (t.merchantOrderId ? shopById.get(t.merchantOrderId) : undefined);
    const shopAmountCents = match ? Math.round(match.total * 100) : undefined;
    const mismatch =
      !match ||
      shopAmountCents !== t.amountCents ||
      !isSettledStatus(t.status);
    rows.push({
      transactionId: key,
      orderId: String(t.orderId),
      merchantOrderId: match?.merchantOrderId || t.merchantOrderId || '',
      amountCents: t.amountCents,
      currency: t.currency || params.currency || 'EGP',
      status: t.status,
      createdAt: t.createdAt || '',
      shopAmountCents,
      mismatch,
    });
  }
  return rows;
}

/** A status that means the money actually moved. */
export function isSettledStatus(status: PaymobPaymentStatus): boolean {
  return status === 'completed' || status === 'captured' || status === 'authorized';
}

/** Convert an Egyptian pound amount to the cents Paymob expects. */
export function toCents(amount: number): number {
  return Math.round(Number(amount || 0) * 100);
}

/** Convert Paymob cents back to a currency amount. */
export function fromCents(cents: number): number {
  return Number(cents || 0) / 100;
}
