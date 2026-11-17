/**
 * Live verification of the Paymob integration.
 * Run: npx tsx scripts/verify-paymob.ts
 */
import { createHmac } from 'node:crypto';
import {
  hmacSha512Hex,
  verifyPaymobHmac,
  reconcilePaymobTransactions,
  toCents,
  fromCents,
  buildPaymobIframeUrl,
  readPaymobReturn,
  PAYMOB_HMAC_FIELD_ORDER,
  type PaymobTransaction,
} from '../src/utils/paymob';

let failures = 0;
function check(name: string, ok: boolean, extra = '') {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? '  — ' + extra : ''}`);
  if (!ok) failures++;
}

async function main() {
  console.log('\n=== 1. HMAC-SHA512 against Node crypto ===');
  const vectors: Array<[string, string]> = [
    ['The quick brown fox jumps over the lazy dog', 'key'],
    ['amount_cents=11500&currency=EGP&id=12345', 'MY-SECRET-KEY'],
    ['x'.repeat(500), 'a-very-long-secret-value-for-hmac-testing'],
    ['رفض عربي', 'سر-عربي'],
  ];
  for (const [msg, secret] of vectors) {
    const mine = await hmacSha512Hex(msg, secret);
    const node = createHmac('sha512', secret).update(msg, 'utf8').digest('hex');
    check(`matches Node for "${msg.slice(0, 28)}${msg.length > 28 ? '…' : ''}"`, mine === node);
  }

  console.log('\n=== 2. callback HMAC verification ===');
  const payload: Record<string, unknown> = {
    amount_cents: 11500,
    created_at: '2026-11-16T09:00:00Z',
    currency: 'EGP',
    error_occured: false,
    has_parent_transaction: false,
    id: 2039384,
    integration_id: 1234567,
    is_3d_secure: true,
    is_auth: false,
    is_capture: false,
    is_refunded: false,
    is_standalone_payment: true,
    is_voided: false,
    order: 55501,
    owner: 9001,
    pending: false,
    source_data: { pan: '234567******1234', card_type: 'Visa' },
    success: true,
  };
  const secret = 'PAYMOB-HMAC-SECRET';
  const expected =
    createHmac('sha512', secret)
      .update(
        PAYMOB_HMAC_FIELD_ORDER.map((f) =>
          typeof payload[f] === 'object' ? JSON.stringify(payload[f]) : String(payload[f])
        ).join('&'),
        'utf8'
      )
      .digest('hex');

  const ok = await verifyPaymobHmac({ payload, receivedHmac: expected, secret });
  check('a correct callback signature is accepted', ok.valid);

  const wrong = await verifyPaymobHmac({ payload, receivedHmac: 'deadbeef', secret });
  check('a wrong callback signature is rejected', !wrong.valid);

  const tampered = { ...payload, amount_cents: 1 };
  const tamperedResult = await verifyPaymobHmac({ payload: tampered, receivedHmac: expected, secret });
  check('a tampered amount invalidates the signature', !tamperedResult.valid);

  const missing = { ...payload };
  delete missing.success;
  const missingResult = await verifyPaymobHmac({ payload: missing, receivedHmac: expected, secret });
  check('a callback missing a field is rejected', !missingResult.valid, missingResult.reason || '');

  console.log('\n=== 3. settlement reconciliation ===');
  const paymob: PaymobTransaction[] = [
    { id: 1, orderId: 10, amountCents: 11500, currency: 'EGP', status: 'completed', createdAt: '2026-11-16T09:00:00Z' },
    { id: 2, orderId: 11, amountCents: 5000, currency: 'EGP', status: 'completed', createdAt: '2026-11-16T09:05:00Z' },
    { id: 3, orderId: 12, amountCents: 2500, currency: 'EGP', status: 'declined', createdAt: '2026-11-16T09:10:00Z' },
  ];
  const shop = [
    { paymobTransactionId: '1', merchantOrderId: 'ORD-1', total: 115, paymentMethod: 'card', createdAt: '2026-11-16T09:00:00Z' },
    { paymobTransactionId: '2', merchantOrderId: 'ORD-2', total: 50, paymentMethod: 'card', createdAt: '2026-11-16T09:05:00Z' },
    { paymobTransactionId: '3', merchantOrderId: 'ORD-3', total: 25, paymentMethod: 'card', createdAt: '2026-11-16T09:10:00Z' },
  ];
  const rows = reconcilePaymobTransactions({ paymob, shop });
  check('three reconciliation rows', rows.length === 3);
  check('a matching settled transaction is not a mismatch', rows[0].mismatch === false);
  check('a declined transaction IS a mismatch', rows[2].mismatch === true);

  const wrongAmount = reconcilePaymobTransactions({
    paymob,
    shop: shop.map((s, i) => (i === 0 ? { ...s, total: 120 } : s)),
  });
  check('a different amount is a mismatch', wrongAmount[0].mismatch === true);

  const missingInShop = reconcilePaymobTransactions({ paymob, shop: [] });
  check('a transaction the shop never recorded is a mismatch', missingInShop.every((r) => r.mismatch));

  console.log('\n=== 4. amounts and the hosted payment page ===');
  check('toCents(115) = 11500', toCents(115) === 11500);
  check('fromCents(11500) = 115', fromCents(11500) === 115);
  check('toCents rounds the half piastre', toCents(10.005) === 1001, String(toCents(10.005)));

  const iframeUrl = buildPaymobIframeUrl({
    iframeId: 'IFRAME-123',
    paymentToken: 'TOKEN-ABC',
    returnUrl: 'https://shop.example/?paymob_return=1',
  });
  check('iframe URL points at Paymob', iframeUrl.startsWith('https://accept.paymob.com/api/acceptance/iframes/'));
  check('iframe URL carries the payment token', iframeUrl.includes('payment_token=TOKEN-ABC'));
  check('iframe URL carries the return URL', iframeUrl.includes('return_url='));

  console.log('\n=== 5. reading the return ===');
  check('reads the transaction id', readPaymobReturn('?transaction_id=9988')?.transactionId === '9988');
  check('reads the order id', readPaymobReturn('?order=555')?.orderId === '555');
  check('detects a pending payment', readPaymobReturn('?pending=true')?.pending === true);
  check('ignores a normal page load', readPaymobReturn('?tab=sectors') === null);

  console.log(`\n${failures === 0 ? '✓ ALL PAYMOB CHECKS PASSED' : `✗ ${failures} CHECK(S) FAILED`}`);
  process.exit(failures === 0 ? 0 : 1);
}

main();
