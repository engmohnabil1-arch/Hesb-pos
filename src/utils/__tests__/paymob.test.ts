import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import {
  PAYMOB_HMAC_FIELD_ORDER,
  hmacSha512Hex,
  verifyPaymobHmac,
  buildPaymobIframeUrl,
  buildReturnUrl,
  readPaymobReturn,
  toCents,
  fromCents,
  isSettledStatus,
  reconcilePaymobTransactions,
} from '../paymob';

const payload = () => ({
  amount_cents: '10000',
  created_at: '2026-01-01T10:00:00.000000',
  currency: 'EGP',
  error_occured: 'false',
  has_parent_transaction: 'false',
  id: '123456',
  integration_id: '4321',
  is_3d_secure: 'true',
  is_auth: 'false',
  is_capture: 'false',
  is_refunded: 'false',
  is_standalone_payment: 'true',
  is_voided: 'false',
  order: '98765',
  owner: 55555,
  pending: 'false',
  source_data: { pan: 'XXXX', amount_cents: '10000' },
  success: 'true',
});

describe('the amount conversion', () => {
  it('converts pounds to cents', () => {
    expect(toCents(100)).toBe(10000);
    expect(toCents(0)).toBe(0);
    expect(toCents(19.99)).toBe(1999);
  });

  it('converts cents back to pounds', () => {
    expect(fromCents(10000)).toBe(100);
    expect(fromCents(1999)).toBe(19.99);
  });

  it('round trips', () => {
    for (const amount of [0, 1, 19.99, 250.5, 1234.56]) {
      expect(fromCents(toCents(amount))).toBeCloseTo(amount, 2);
    }
  });
});

describe('the HMAC', () => {
  it('matches the node crypto implementation exactly', async () => {
    const message = 'a message';
    const secret = 'a secret';
    const ours = await hmacSha512Hex(message, secret);
    const theirs = createHmac('sha512', secret).update(message).digest('hex');
    expect(ours).toBe(theirs);
  });

  it('changes with the secret', async () => {
    expect(await hmacSha512Hex('m', 'a')).not.toBe(await hmacSha512Hex('m', 'b'));
  });
});

describe('the callback verification', () => {
  it('accepts a callback whose HMAC matches', async () => {
    const p = payload();
    const secret = 'the-secret';
    const parts = PAYMOB_HMAC_FIELD_ORDER.map((f) =>
      typeof p[f as keyof typeof p] === 'object'
        ? JSON.stringify(p[f as keyof typeof p])
        : String(p[f as keyof typeof p])
    );
    const hmac = createHmac('sha512', secret).update(parts.join('&')).digest('hex');
    const result = await verifyPaymobHmac({ payload: p, receivedHmac: hmac, secret });
    expect(result.valid).toBe(true);
  });

  it('rejects a callback whose HMAC does not match', async () => {
    const result = await verifyPaymobHmac({
      payload: payload(),
      receivedHmac: 'deadbeef',
      secret: 'the-secret',
    });
    expect(result.valid).toBe(false);
  });

  it('rejects a callback that is missing a field', async () => {
    const p = payload() as Record<string, unknown>;
    delete p.owner;
    const result = await verifyPaymobHmac({
      payload: p,
      receivedHmac: 'x',
      secret: 'the-secret',
    });
    expect(result.valid).toBe(false);
    expect(result.reason).toContain('owner');
  });

  it('rejects an empty HMAC', async () => {
    const result = await verifyPaymobHmac({
      payload: payload(),
      receivedHmac: '',
      secret: 'the-secret',
    });
    expect(result.valid).toBe(false);
  });
});

describe('the iframe URL', () => {
  it('carries the payment token and the return URL', () => {
    const url = buildPaymobIframeUrl({
      iframeId: 'IFRAME-1',
      paymentToken: 'TOKEN-1',
      returnUrl: 'https://shop.test/?paymob_return=1',
    });
    expect(url).toContain('/acceptance/iframes/IFRAME-1');
    expect(url).toContain('payment_token=TOKEN-1');
    expect(url).toContain('paymob_return');
  });

  it('builds the return URL', () => {
    expect(buildReturnUrl('https://shop.test')).toBe('https://shop.test/?paymob_return=1');
  });
});

describe('the return parameters', () => {
  it('reads the transaction and the order', () => {
    const result = readPaymobReturn('?paymob_return=1&transaction_id=T1&order_id=O1');
    expect(result).not.toBeNull();
    expect(result?.transactionId).toBe('T1');
    expect(result?.orderId).toBe('O1');
  });

  it('flags a pending payment', () => {
    const result = readPaymobReturn('?paymob_return=1&transaction_id=T1&pending=true');
    expect(result?.pending).toBe(true);
  });

  it('returns null for a normal page load', () => {
    expect(readPaymobReturn('')).toBeNull();
    expect(readPaymobReturn('?tab=sectors')).toBeNull();
  });
});

describe('the status', () => {
  it('knows which statuses are settled', () => {
    expect(isSettledStatus('completed')).toBe(true);
    expect(isSettledStatus('captured')).toBe(true);
    expect(isSettledStatus('authorized')).toBe(true);
    expect(isSettledStatus('pending')).toBe(false);
    expect(isSettledStatus('refunded' as never)).toBe(false);
  });
});

describe('the reconciliation', () => {
  it('matches a transaction against an order', () => {
    const rows = reconcilePaymobTransactions({
      paymob: [
        {
          id: 'T1',
          orderId: 'O1',
          amountCents: 10000,
          status: 'completed',
          createdAt: '2026-01-01T10:00:00.000Z',
        },
      ] as never,
      shop: [
        {
          paymobTransactionId: 'T1',
          total: 100,
          paymentMethod: 'paymob',
          createdAt: '2026-01-01T10:00:00.000Z',
        },
      ] as never,
    });
    expect(rows.length).toBe(1);
    expect(rows[0].mismatch).toBe(false);
    expect(rows[0].transactionId).toBe('T1');
    expect(rows[0].amountCents).toBe(10000);
  });
});
