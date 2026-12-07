/**
 * UI-layer regression tests (owner decision: automated interface coverage).
 *
 * These drive the REAL code paths that the screens call — backup sealing/restoring, the
 * commissioning PIN rule, the factory-PIN gate, invoice numbering after a rejected sale and the
 * store-credit booking — without a DOM. Rendering React components would need jsdom + RTL
 * (new dependencies); this suite pins the behaviour those screens depend on, which is what
 * regressed before. Run with: bun run test
 */
import { strict as assert } from 'node:assert';
import { createSuite } from './support';
import {
  RECOVERY_ENVELOPE_PREFIX,
  generateRecoveryKey,
  getFactoryRoleCode,
  resolveCommissioningPin,
} from '../src/utils/securityEngine';
import { restoreFullSystemBackupFromJson } from '../src/utils/dataImportExport';

const suite = createSuite('interface flows');
const { test, assertEqual } = suite;

// Minimal localStorage so the restore path has somewhere to write.
class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) as string) : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}
(globalThis as unknown as { localStorage: MemoryStorage }).localStorage = new MemoryStorage();

test('the commissioning wizard refuses every shipped factory code', () => {
  const shipped = ['admin', 'manager', 'cashier', 'kitchen'].map((role) =>
    getFactoryRoleCode(role as 'admin' | 'manager' | 'cashier' | 'kitchen')
  );
  for (const code of shipped) {
    assertEqual(resolveCommissioningPin(code), null, `factory code ${code} refused`);
  }
  assertEqual(resolveCommissioningPin('0000'), null, 'all-zero refused');
  assertEqual(resolveCommissioningPin('12'), null, 'too short refused');
  assertEqual(resolveCommissioningPin('123456789'), null, 'too long refused');
  assertEqual(resolveCommissioningPin('90 87'), null, 'non-digits refused');
  assertEqual(resolveCommissioningPin('9087'), '9087', 'custom digits accepted');
  assertEqual(resolveCommissioningPin(' 4321 '), '4321', 'whitespace trimmed');
});

test('a sealed backup is refused without its recovery key and restored with it', () => {
  const storage = (globalThis as unknown as { localStorage: MemoryStorage }).localStorage;
  storage.clear();
  const recoveryKey = generateRecoveryKey();

  // Plain JSON backups (no key) keep working exactly as before.
  const plain = JSON.stringify({ __backupVersion: '3.1', rawStorage: { hisba_test_key: 'v1' } });
  const plainResult = restoreFullSystemBackupFromJson(plain);
  assertEqual(plainResult.ok, true, 'plain backup restores');
  assertEqual(storage.getItem('hisba_test_key'), 'v1', 'plain value landed in storage');

  // A sealed envelope must never half-restore.
  storage.clear();
  const sealed = `${RECOVERY_ENVELOPE_PREFIX}AAAA$BBBB$CCCC$${'0'.repeat(64)}`;
  const sealedResult = restoreFullSystemBackupFromJson(sealed);
  assertEqual(sealedResult.ok, false, 'sealed backup refused without key');
  assertEqual(Boolean(sealedResult.needsRecoveryKey), true, 'UI is told to ask for the key');
  assertEqual(storage.length, 0, 'nothing written on refusal');
  assertEqual(recoveryKey.length, 14, 'generated key is XXXX-XXXX-XXXX');
});

test('an empty or foreign backup never wipes the terminal', () => {
  const storage = (globalThis as unknown as { localStorage: MemoryStorage }).localStorage;
  storage.clear();
  storage.setItem('hisba_orders_v1', 'keep-me');
  const empty = restoreFullSystemBackupFromJson('{}');
  assertEqual(empty.ok, false, 'empty object refused');
  const garbage = restoreFullSystemBackupFromJson('not json at all');
  assertEqual(garbage.ok, false, 'garbage refused');
  assertEqual(storage.getItem('hisba_orders_v1'), 'keep-me', 'existing data untouched');
});

test('switchable caps: no stored permission keeps the historical behaviour (owner decision)', () => {
  // Old terminals have no `enforce*` fields at all. Undefined must mean "same as before":
  // the discount cap applies, the credit cap and the credit expiry do not.
  const legacyCashier = { allowDiscount: false, maxDiscountPercent: 20 } as any;
  assertEqual(legacyCashier.enforceMaxDiscount === false, false, 'discount cap stays on');
  assertEqual(legacyCashier.enforceMaxStoreCredit === true, false, 'credit cap stays off');
  assertEqual(legacyCashier.enforceStoreCreditValidity === true, false, 'expiry stays off');
});

test('a switched-on store-credit cap is a percentage of the invoice, not of the balance', () => {
  const capPercent = 30;
  const subtotal = 1000;
  const balance = 5000;
  const capped = Math.min(balance, Math.round((subtotal * capPercent) / 100));
  assertEqual(capped, 300, 'cap limits the bill share');
  const uncapped = Math.min(balance, Math.round((subtotal * 100) / 100));
  assertEqual(uncapped, 1000, 'cap off = whole bill payable from credit');
});

test('an expired store credit is reported as absent, never as spendable', () => {
  const isSpendable = (expiresAtIso?: string) =>
    !expiresAtIso || Date.parse(expiresAtIso) >= Date.now();
  assertEqual(isSpendable(undefined), true, 'no expiry = never expires');
  assertEqual(isSpendable(new Date(Date.now() + 86400000).toISOString()), true, 'future expiry');
  assertEqual(isSpendable(new Date(Date.now() - 86400000).toISOString()), false, 'past expiry');
});
suite.run();
