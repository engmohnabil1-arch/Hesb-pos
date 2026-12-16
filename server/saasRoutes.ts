// SaaS subscription portal routes: plans, checkout, transfer proofs, Paymob webhook,
// device lifecycle and owner admin. Extracted verbatim from server.ts (Phase 7, step 26).
// Injected deps: licence signing payload resolver, signing-key status, owner-token
// verification + gate, SHA-256 helper, and the sync dir. Plans/types live in
// saasPlans.ts (step 3 extraction); the checkout rate limiter is built inside.
import type { Express, Request, Response } from 'express';
import type { NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { createSlidingWindowRateLimiter, requestIp } from './httpGuards.ts';
import { SAAS_PLANS } from './saasPlans.ts';
import type { SaasOrderRecord, SaasPlanDef, SaasPortalStore } from './saasPlans.ts';
import { normalizeIssueActivityCode } from './licenseTokenHelpers.ts';
import { sha256Hex } from './storeSyncRooms.ts';
import { signLicenseTokenWithOwnerKey as signLicenseToken } from './licenseSigner.ts';
import { DEFAULT_HESBA_PUBLIC_KEY_HEX } from './signingKeyResolver.ts';
import type { OwnerPrivateKeyPayload, SigningKeyStatus } from './signingKeyResolver.ts';
import { verifyOwnerFirebaseIdToken } from './ownerAuth.ts';
import type { VerifiedOwnerUser } from './ownerAuth.ts';
import { verifyLicenseTokenForDevice } from './saasDeviceStatus.ts';

export interface SaasRoutesDeps {
  resolveOwnerPrivateKeyPayload: () => OwnerPrivateKeyPayload | null;
  getSigningKeyStatus: () => SigningKeyStatus;
  requireVerifiedOwner: (req: Request, res: Response, next: NextFunction) => void;
  requireBootstrapOwner?: (req: Request, res: Response, next: NextFunction) => void;
  syncDir: string;
}

export function registerSaasRoutes(app: Express, deps: SaasRoutesDeps) {
  const { resolveOwnerPrivateKeyPayload, getSigningKeyStatus, requireVerifiedOwner } = deps;
  // SECURITY (audit F): SaaS payment approvals, device suspend/reactivate, and renewals require
  // a bootstrap owner account; read-only HESBA_OWNER_EMAILS accounts only read /overview.
  const requireBootstrapOwner = deps.requireBootstrapOwner || requireVerifiedOwner;
  const HESBA_SYNC_DIR = deps.syncDir;

const SAAS_STORE_PATH = path.join(HESBA_SYNC_DIR, '_saas_portal.json');
const readSaasStore = (): SaasPortalStore => {
  try {
    if (fs.existsSync(SAAS_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SAAS_STORE_PATH, 'utf8')) as SaasPortalStore;
      return {
        orders: Array.isArray(parsed?.orders) ? parsed.orders : [],
        devices: parsed?.devices && typeof parsed.devices === 'object' ? parsed.devices : {},
      };
    }
  } catch {}
  return { orders: [], devices: {} };
};

const writeSaasStoreAtomic = (store: SaasPortalStore): void => {
  fs.mkdirSync(HESBA_SYNC_DIR, { recursive: true });
  const tmp = `${SAAS_STORE_PATH}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmp, SAAS_STORE_PATH);
};

// Licence signing lives in server/licenseSigner.ts (Phase 7 extraction).
const signLicenseTokenWithOwnerKey = (params: {
  serial: string;
  activityCode: string;
  customerName?: string;
  days: number | null;
}) => signLicenseToken(resolveOwnerPrivateKeyPayload(), params);

app.get('/api/saas/plans', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    plans: SAAS_PLANS,
    gateways: {
      paymobConfigured: Boolean(process.env.PAYMOB_API_KEY && process.env.PAYMOB_INTEGRATION_ID),
      fawryConfigured: Boolean(process.env.FAWRY_MERCHANT_CODE && process.env.FAWRY_SECURITY_KEY),
      instapayWalletNumber: '01151586158',
      vodafoneCashNumber: '01018657101',
    },
  });
});

const rateLimitSaasCheckout = createSlidingWindowRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 20,
  keyForRequest: (req) => {
    const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
    return serial ? requestIp(req) + '::' + serial : requestIp(req);
  },
  errorMessage: 'تم تجاوز الحد المسموح لطلبات الاشتراك مؤقتاً. انتظر وحاول مجدداً.',
});

app.post('/api/saas/checkout', rateLimitSaasCheckout, async (req: Request, res: Response) => {
  try {
    const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
    const activityCode = normalizeIssueActivityCode(req.body?.activityCode || 'RST');
    const customerName = String(req.body?.customerName || 'عميل حِسبة').trim().slice(0, 80);
    const phone = String(req.body?.phone || '').trim().slice(0, 24);
    const planId = String(req.body?.planId || 'annual_365') as SaasPlanDef['id'];
    const gateway = String(req.body?.gateway || 'instapay') as SaasOrderRecord['gateway'];

    if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(serial)) {
      res.status(400).json({ ok: false, error: 'سيريال الجهاز يجب أن يكون بصيغة HSB-XXXX-XXXX.' });
      return;
    }
    const plan = SAAS_PLANS.find((p) => p.id === planId);
    if (!plan) {
      res.status(400).json({ ok: false, error: 'باقة الاشتراك المختارة غير صالحة.' });
      return;
    }

    const orderId = `SAAS-${Date.now()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const claimToken = crypto.randomBytes(24).toString('hex');
    const claimTokenHash = sha256Hex(claimToken);
    const record: SaasOrderRecord = {
      id: orderId,
      deviceSerial: serial,
      activityCode,
      customerName,
      phone,
      planId: plan.id,
      planLabel: plan.labelAr,
      amountEgp: plan.priceEgp,
      gateway,
      status: 'pending_payment',
      claimTokenHash,
      createdAtIso: new Date().toISOString(),
    };

    let paymentUrl: string | undefined;
    let fawryReference: string | undefined;

    if (gateway === 'paymob') {
      const apiKey = (process.env.PAYMOB_API_KEY || '').trim();
      const integrationId = Number(process.env.PAYMOB_INTEGRATION_ID || 0);
      const iframeId = (process.env.PAYMOB_IFRAME_ID || '').trim();
      if (!apiKey || !integrationId) {
        res.status(412).json({
          ok: false,
          error:
            'بوابة Paymob غير مفعلة بمفاتيح الإنتاج (PAYMOB_API_KEY / PAYMOB_INTEGRATION_ID) — اختر الدفع عبر InstaPay أو فودافون كاش.',
        });
        return;
      }
      const authRes = await fetch('https://accept.paymob.com/api/auth/tokens', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ api_key: apiKey }),
      });
      const authData = (await authRes.json()) as { token?: string };
      if (!authData.token) {
        res.status(502).json({ ok: false, error: 'تعذر مصادقة Paymob API.' });
        return;
      }
      const ordRes = await fetch('https://accept.paymob.com/api/ecommerce/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_token: authData.token,
          delivery_needed: false,
          amount_cents: plan.priceEgp * 100,
          currency: 'EGP',
          merchant_order_id: orderId,
          items: [
            {
              name: `Hesba POS - ${plan.labelAr} (${serial})`,
              amount_cents: plan.priceEgp * 100,
              quantity: 1,
            },
          ],
        }),
      });
      const ordData = (await ordRes.json()) as { id?: number };
      record.externalTransactionId = String(ordData.id || '');
      record.paymobOrderId = String(ordData.id || '');
      const keyRes = await fetch('https://accept.paymob.com/api/acceptance/payment_keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          auth_token: authData.token,
          amount_cents: plan.priceEgp * 100,
          expiration: 3600,
          order_id: ordData.id,
          currency: 'EGP',
          integration_id: integrationId,
          billing_data: {
            apartment: 'NA',
            email: 'billing@hesba-pos.app',
            floor: 'NA',
            first_name: customerName,
            street: 'NA',
            building: 'NA',
            phone_number: phone || '+201000000000',
            shipping_method: 'NA',
            postal_code: 'NA',
            city: 'Cairo',
            country: 'EG',
            last_name: serial,
            state: 'Cairo',
          },
        }),
      });
      const keyData = (await keyRes.json()) as { token?: string };
      if (keyData.token && iframeId) {
        paymentUrl = `https://accept.paymob.com/api/acceptance/iframes/${iframeId}?payment_token=${keyData.token}`;
      }
    } else if (gateway === 'fawry') {
      const merchantCode = (process.env.FAWRY_MERCHANT_CODE || '').trim();
      const securityKey = (process.env.FAWRY_SECURITY_KEY || '').trim();
      if (!merchantCode || !securityKey) {
        res.status(412).json({
          ok: false,
          error:
            'بوابة فوري غير مهيأة بمفاتيح التاجر (FAWRY_MERCHANT_CODE / FAWRY_SECURITY_KEY) — استخدم InstaPay أو فودافون كاش.',
        });
        return;
      }
      const amountStr = plan.priceEgp.toFixed(2);
      const rawSig = `${merchantCode}${orderId}${serial}${amountStr}${securityKey}`;
      const signature = crypto.createHash('sha256').update(rawSig).digest('hex');
      const fawryHost =
        (process.env.FAWRY_ENV || 'staging') === 'production'
          ? 'https://www.atfawry.com'
          : 'https://atfawry.fawrystaging.com';
      const fResp = await fetch(`${fawryHost}/ECommerceWeb/Fawry/payments/charge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          merchantCode,
          merchantRefNum: orderId,
          customerProfileId: serial,
          customerMobile: phone || '01000000000',
          customerName,
          paymentMethod: 'PAYATFAWRY',
          amount: amountStr,
          currencyCode: 'EGP',
          chargeItems: [
            { itemId: plan.id, description: `${plan.labelAr} (${serial})`, price: amountStr, quantity: 1 },
          ],
          signature,
        }),
      });
      const fData = (await fResp.json().catch(() => ({}))) as { referenceNumber?: string; statusDescription?: string };
      if (!fResp.ok || !fData.referenceNumber) {
        res.status(502).json({
          ok: false,
          error: fData.statusDescription || 'تعذر إنشاء كود دفع فوري.',
        });
        return;
      }
      fawryReference = fData.referenceNumber;
      record.externalTransactionId = fawryReference;
    }

    const store = readSaasStore();
    store.orders = [record, ...store.orders].slice(0, 500);
    writeSaasStoreAtomic(store);

    const { claimTokenHash: _omittedClaimHash, ...publicOrder } = record;
    res.json({
      ok: true,
      order: publicOrder,
      claimToken,
      paymentUrl,
      fawryReference,
    });
  } catch (err: unknown) {
    res.status(500).json({
      ok: false,
      error: err instanceof Error ? err.message : 'تعذر إنشاء طلب الاشتراك.',
    });
  }
});

// Unauthenticated by design (the payer only holds the order id), so it must never be able to
// flip an arbitrary order's state: an order can only move pending_payment -> awaiting_
// verification, only once per transfer reference, and only inside a short window.
const TRANSFER_PROOF_WINDOW_MS = 72 * 60 * 60 * 1000;
const TRANSFER_PROOF_MAX_ATTEMPTS = 5;

app.post('/api/saas/submit-transfer-proof', (req: Request, res: Response) => {
  const orderId = String(req.body?.orderId || '').trim();
  const transferReference = String(req.body?.transferReference || '').trim().slice(0, 80);
  if (!orderId || transferReference.length < 4) {
    res.status(400).json({
      ok: false,
      error: 'يرجى إدخال رقم العملية / مرجع التحويل بشكل صحيح (4 أحرف على الأقل).',
    });
    return;
  }
  const store = readSaasStore();
  const idx = store.orders.findIndex((o) => o.id === orderId);
  if (idx < 0) {
    res.status(404).json({ ok: false, error: 'طلب الاشتراك غير موجود.' });
    return;
  }
  const existingOrder = store.orders[idx];
  if (existingOrder.status === 'paid' || existingOrder.status === 'failed') {
    res.status(409).json({
      ok: false,
      error: 'تم اعتماد حالة هذا الطلب بالفعل ولا يمكن تعديله.',
    });
    return;
  }
  if (existingOrder.status === 'awaiting_verification') {
    // Idempotent replay of the same reference is fine; a different one is rejected.
    if (existingOrder.transferReference === transferReference) {
      res.json({ ok: true, order: existingOrder });
      return;
    }
    res.status(409).json({
      ok: false,
      error: 'تم إرسال إثبات تحويل لهذا الطلب بالفعل وهو الآن في مراجعة الإدارة.',
    });
    return;
  }
  const createdAtMs = Date.parse(existingOrder.createdAtIso);
  if (Number.isFinite(createdAtMs) && Date.now() - createdAtMs > TRANSFER_PROOF_WINDOW_MS) {
    res.status(410).json({
      ok: false,
      error: 'انتهت مهلة إرسال إثبات التحويل لهذا الطلب. يرجى إنشاء طلب جديد.',
    });
    return;
  }
  const attempts = Number(existingOrder.transferProofAttempts || 0);
  if (attempts >= TRANSFER_PROOF_MAX_ATTEMPTS) {
    res.status(429).json({
      ok: false,
      error: 'تم تجاوز عدد محاولات إرسال إثبات التحويل المسموح بها لهذا الطلب.',
    });
    return;
  }
  const updatedOrder: SaasOrderRecord = {
    ...existingOrder,
    transferReference,
    status: 'awaiting_verification',
    transferProofSubmittedAtIso: new Date().toISOString(),
    transferProofAttempts: attempts + 1,
  };
  store.orders[idx] = updatedOrder;
  writeSaasStoreAtomic(store);
  const { claimTokenHash: _omittedClaimHash, ...publicOrder } = updatedOrder;
  res.json({ ok: true, order: publicOrder });
});

app.post('/api/saas/webhook/paymob', (req: Request, res: Response) => {
  const hmacSecret = (process.env.PAYMOB_HMAC_SECRET || '').trim();
  if (!hmacSecret) {
    res.status(503).json({ ok: false, error: 'PAYMOB_HMAC_SECRET not configured' });
    return;
  }
  const receivedHmac = String(req.query.hmac || req.headers['x-paymob-hmac'] || '').toLowerCase();
  const obj = (req.body?.obj || req.body || {}) as Record<string, unknown>;
  const orderObj = (obj.order && typeof obj.order === 'object' ? obj.order : {}) as Record<string, unknown>;
  const srcObj = (obj.source_data && typeof obj.source_data === 'object' ? obj.source_data : {}) as Record<string, unknown>;

  const concatStr = [
    obj.amount_cents,
    obj.created_at,
    obj.currency,
    obj.error_occured,
    obj.has_parent_transaction,
    obj.id,
    obj.integration_id,
    obj.is_3d_secure,
    obj.is_auth,
    obj.is_capture,
    obj.is_refunded,
    obj.is_standalone_payment,
    obj.is_voided,
    orderObj.id,
    obj.owner,
    obj.pending,
    srcObj.pan,
    srcObj.sub_type,
    srcObj.type,
    obj.success,
  ]
    .map((v) => String(v ?? ''))
    .join('');

  const expectedHmac = crypto
    .createHmac('sha512', hmacSecret)
    .update(concatStr)
    .digest('hex')
    .toLowerCase();

  if (
    receivedHmac.length !== expectedHmac.length ||
    !crypto.timingSafeEqual(Buffer.from(receivedHmac, 'utf8'), Buffer.from(expectedHmac, 'utf8'))
  ) {
    // SECURITY (audit M-08): failed signature checks were silent. A forged-callback campaign
    // now leaves a trail the operator can see.
    console.warn(
      '[Hesba SaaS] Rejected Paymob webhook: invalid HMAC signature from',
      String(req.socket?.remoteAddress || 'unknown')
    );
    res.status(403).json({ ok: false, error: 'Invalid Paymob HMAC signature' });
    return;
  }

  const merchantOrderId = String(orderObj.merchant_order_id || '');
  const store = readSaasStore();
  const idx = store.orders.findIndex((o) => o.id === merchantOrderId);
  if (idx < 0) {
    res.status(404).json({ ok: false, error: 'SaaS order not found' });
    return;
  }

  const order = store.orders[idx];

  // SECURITY (audit 2.9): the gateway retries webhooks, so the same event could land many
  // times. Every replay used to re-sign a fresh token (restarting the subscription window)
  // and append the claim hash again. Processing is now keyed on the gateway transaction id,
  // a paid order can never be downgraded to failed, and a repeated success is a no-op.
  const webhookTxnId = String(obj.id || orderObj.id || '').trim();

  // SECURITY (audit H-04): the Paymob HMAC does NOT cover order.merchant_order_id, and the
  // amount is never implied by it either. Without the three checks below, a customer could pay
  // for the cheapest plan, take that genuine (correctly signed) callback and rewrite only
  // merchant_order_id to an expensive pending order — the server would then issue that order's
  // licence. Every callback is now bound to the exact gateway order, amount and currency this
  // server created for THIS order, and a transaction can only ever settle one order.
  if (order.gateway !== 'paymob') {
    console.warn('[Hesba SaaS] Paymob callback for a non-Paymob order:', order.id);
    res.status(409).json({ ok: false, error: 'Order was not created through Paymob' });
    return;
  }
  const paidCurrency = String(obj.currency || '').trim().toUpperCase();
  const paidCents = Number(obj.amount_cents);
  const expectedCents = Math.round(Number(order.amountEgp) * 100);
  if (paidCurrency !== 'EGP' || !Number.isFinite(paidCents) || paidCents !== expectedCents) {
    console.warn('[Hesba SaaS] Paymob amount/currency mismatch on order', order.id);
    res.status(409).json({ ok: false, error: 'Signed amount does not match this order' });
    return;
  }
  const gatewayOrderId = String(orderObj.id || '').trim();
  const boundGatewayOrderId = String(
    order.paymobOrderId || (order.status === 'pending_payment' ? order.externalTransactionId : '') || ''
  ).trim();
  if (boundGatewayOrderId && gatewayOrderId !== boundGatewayOrderId) {
    console.warn('[Hesba SaaS] Paymob order binding mismatch on order', order.id);
    res.status(409).json({ ok: false, error: 'Signed order does not belong to this checkout' });
    return;
  }
  if (
    obj.success === true &&
    webhookTxnId &&
    store.orders.some(
      (other) =>
        other.id !== order.id &&
        other.status === 'paid' &&
        String(other.externalTransactionId || '') === webhookTxnId
    )
  ) {
    console.warn('[Hesba SaaS] Paymob transaction already settled another order:', webhookTxnId);
    res.status(409).json({ ok: false, error: 'Transaction already used for another order' });
    return;
  }

  const alreadyPaid = order.status === 'paid' && Boolean(order.signedToken);
  if (alreadyPaid || (webhookTxnId && order.externalTransactionId === webhookTxnId && order.status !== 'failed')) {
    res.json({ ok: true, idempotent: true });
    return;
  }

  if (obj.success === true) {
    const plan = SAAS_PLANS.find((p) => p.id === order.planId) || SAAS_PLANS[2];
    const signed = signLicenseTokenWithOwnerKey({
      serial: order.deviceSerial,
      activityCode: order.activityCode,
      customerName: order.customerName,
      days: plan.days,
    });
    if (signed.ok && signed.token) {
      const existingDev = store.devices[order.deviceSerial];
      const priorHashes = existingDev?.claimTokenHashes || [];
      const nextClaimHashes = [
        ...priorHashes,
        ...(order.claimTokenHash && !priorHashes.includes(order.claimTokenHash)
          ? [order.claimTokenHash]
          : []),
      ].slice(-10);
      order.status = 'paid';
      order.paidAtIso = new Date().toISOString();
      if (webhookTxnId) order.externalTransactionId = webhookTxnId;
      order.signedToken = signed.token;
      store.devices[order.deviceSerial] = {
        deviceSerial: order.deviceSerial,
        activityCode: order.activityCode,
        customerName: order.customerName,
        planId: plan.id,
        planLabel: plan.labelAr,
        status: 'active',
        revoked: false,
        expiresAtIso: signed.expiresAtIso ?? null,
        signedToken: signed.token,
        claimTokenHashes: nextClaimHashes,
        updatedAtIso: new Date().toISOString(),
      };
      writeSaasStoreAtomic(store);
    }
  } else if (order.status !== 'paid') {
    // A late `failed` event must never wipe a licence that was already issued.
    order.status = 'failed';
    if (webhookTxnId) order.externalTransactionId = webhookTxnId;
    writeSaasStoreAtomic(store);
  }
  res.json({ ok: true });
});

app.get('/api/saas/device-status', async (req: Request, res: Response) => {
  const serial = String(req.query.deviceSerial || '').trim().toUpperCase();
  if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(serial)) {
    res.status(400).json({ ok: false, error: 'Invalid deviceSerial' });
    return;
  }
  const store = readSaasStore();
  const dev = store.devices[serial];
  const recentOrder = store.orders.find((o) => o.deviceSerial === serial);

  const claimToken = String(req.get('x-hesba-claim-token') || '').trim();
  let authorizedForSignedToken = false;
  if (claimToken) {
    const providedHashBuf = Buffer.from(sha256Hex(claimToken), 'hex');
    // SECURITY (audit 2.5): hashes only, and only the PROOF of possession of the token is
    // sufficient — the customer keeps the token in localStorage after checkout. Everything the
    // caller may see is derived from `authorizedForSignedToken` below, so an anonymous caller
    // can no longer distinguish an issued licence from an unlicensed device.
    const allowedHashes = [
      ...(dev?.claimTokenHashes || []),
      ...(recentOrder?.claimTokenHash ? [recentOrder.claimTokenHash] : []),
    ];
    authorizedForSignedToken = allowedHashes.some((h) => {
      try {
        const b = Buffer.from(h, 'hex');
        return b.length === providedHashBuf.length && crypto.timingSafeEqual(providedHashBuf, b);
      } catch {
        return false;
      }
    });
  }
  if (!authorizedForSignedToken) {
    // SECURITY (audit H): an offline .hesbalic client has no claimToken, so let it prove possession
    // of a genuinely signed Ed25519 HSB2 token matching `serial` via `x-hesba-license-key`.
    // Random guessed serials still get `{ found: false, authenticated: false }` with zero oracle leak.
    const presentedLicenseKey = String(req.get('x-hesba-license-key') || '').trim();
    if (presentedLicenseKey) {
      const keyStatus = getSigningKeyStatus();
      if (
        verifyLicenseTokenForDevice(presentedLicenseKey, serial, [
          keyStatus.publicKeyHex,
          DEFAULT_HESBA_PUBLIC_KEY_HEX,
        ])
      ) {
        authorizedForSignedToken = true;
      }
    }
  }
  if (!authorizedForSignedToken) {
    const authHeader = String(req.headers.authorization || '');
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    if (bearerMatch?.[1]) {
      const verifiedOwner = await verifyOwnerFirebaseIdToken(bearerMatch[1]);
      if (verifiedOwner) {
        authorizedForSignedToken = true;
      }
    }
  }

  res.setHeader('Cache-Control', 'no-store');
  if (!authorizedForSignedToken) {
    // Uniform answer: revealing `found`/`revoked`/`planLabel` to anyone who guessed a serial
    // turned this endpoint into a licence-enumeration oracle. Only the authenticated device
    // (or the signed-in owner) gets the detailed record.
    res.json({ ok: true, found: false, authenticated: false });
    return;
  }
  if (!dev) {
    res.json({
      ok: true,
      found: false,
      authenticated: true,
      latestOrderStatus: recentOrder?.status || null,
    });
    return;
  }
  res.json({
    ok: true,
    found: true,
    authenticated: true,
    deviceSerial: dev.deviceSerial,
    status: dev.status,
    revoked: dev.revoked,
    planId: dev.planId,
    planLabel: dev.planLabel,
    expiresAtIso: dev.expiresAtIso,
    signedToken:
      authorizedForSignedToken && dev.status === 'active' && !dev.revoked ? dev.signedToken : null,
    latestOrderStatus: recentOrder?.status || null,
  });
});

app.get('/api/saas/admin/overview', requireVerifiedOwner, (_req: Request, res: Response) => {
  const store = readSaasStore();
  const keyStatus = getSigningKeyStatus();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    ok: true,
    signingKeyConfigured: keyStatus.signingKeyConfigured,
    plans: SAAS_PLANS,
    orders: store.orders,
    devices: Object.values(store.devices).sort((a, b) =>
      b.updatedAtIso.localeCompare(a.updatedAtIso)
    ),
  });
});

app.post('/api/saas/admin/approve-payment', requireBootstrapOwner, (req: Request, res: Response) => {
  const orderId = String(req.body?.orderId || '').trim();
  const store = readSaasStore();
  const idx = store.orders.findIndex((o) => o.id === orderId);
  if (idx < 0) {
    res.status(404).json({ ok: false, error: 'طلب الاشتراك غير موجود.' });
    return;
  }
  const order = store.orders[idx];
  const plan = SAAS_PLANS.find((p) => p.id === order.planId) || SAAS_PLANS[2];
  const signed = signLicenseTokenWithOwnerKey({
    serial: order.deviceSerial,
    activityCode: order.activityCode,
    customerName: order.customerName,
    days: plan.days,
  });
  if (!signed.ok || !signed.token) {
    res.status(412).json({ ok: false, error: signed.error || 'تعذر توقيع الترخيص.' });
    return;
  }
  const existingDev = store.devices[order.deviceSerial];
  const nextClaimHashes = [
    ...(existingDev?.claimTokenHashes || []),
    ...(order.claimTokenHash ? [order.claimTokenHash] : []),
  ].slice(-10);
  order.status = 'paid';
  order.paidAtIso = new Date().toISOString();
  order.signedToken = signed.token;
  store.devices[order.deviceSerial] = {
    deviceSerial: order.deviceSerial,
    activityCode: order.activityCode,
    customerName: order.customerName,
    planId: plan.id,
    planLabel: plan.labelAr,
    status: 'active',
    revoked: false,
    expiresAtIso: signed.expiresAtIso ?? null,
    signedToken: signed.token,
    claimTokenHashes: nextClaimHashes,
    updatedAtIso: new Date().toISOString(),
  };
  writeSaasStoreAtomic(store);
  res.json({ ok: true, order, device: store.devices[order.deviceSerial] });
});

app.post('/api/saas/admin/device-status', requireBootstrapOwner, (req: Request, res: Response) => {
  const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
  const action = String(req.body?.action || '').trim();
  const store = readSaasStore();
  const dev = store.devices[serial];
  if (!dev) {
    res.status(404).json({ ok: false, error: 'الجهاز غير مسجل في سجل الاشتراكات.' });
    return;
  }
  if (action === 'suspend') {
    dev.status = 'suspended';
    dev.revoked = true;
  } else if (action === 'reactivate') {
    dev.status = 'active';
    dev.revoked = false;
  } else {
    res.status(400).json({ ok: false, error: 'إجراء غير صالح (suspend / reactivate).' });
    return;
  }
  dev.updatedAtIso = new Date().toISOString();
  writeSaasStoreAtomic(store);
  res.json({ ok: true, device: dev });
});

app.post('/api/saas/admin/renew-device', requireBootstrapOwner, (req: Request, res: Response) => {
  const serial = String(req.body?.deviceSerial || '').trim().toUpperCase();
  const planId = String(req.body?.planId || 'annual_365') as SaasPlanDef['id'];
  const activityCode = req.body?.activityCode;
  const customerName = req.body?.customerName;

  const store = readSaasStore();
  const existing = store.devices[serial];
  const plan = SAAS_PLANS.find((p) => p.id === planId) || SAAS_PLANS[2];
  const resolvedAct = activityCode || existing?.activityCode || 'RST';
  const resolvedName = customerName || existing?.customerName || 'عميل حِسبة';

  const signed = signLicenseTokenWithOwnerKey({
    serial,
    activityCode: resolvedAct,
    customerName: resolvedName,
    days: plan.days,
  });
  if (!signed.ok || !signed.token) {
    res.status(412).json({ ok: false, error: signed.error || 'تعذر توقيع كود التجديد.' });
    return;
  }

  store.devices[serial] = {
    deviceSerial: serial,
    activityCode: normalizeIssueActivityCode(resolvedAct),
    customerName: resolvedName,
    planId: plan.id,
    planLabel: plan.labelAr,
    status: 'active',
    revoked: false,
    expiresAtIso: signed.expiresAtIso ?? null,
    signedToken: signed.token,
    claimTokenHashes: existing?.claimTokenHashes,
    updatedAtIso: new Date().toISOString(),
  };
  writeSaasStoreAtomic(store);
  res.json({ ok: true, device: store.devices[serial] });
});
}
