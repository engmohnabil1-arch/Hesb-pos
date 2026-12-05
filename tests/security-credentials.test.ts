/**
 * Regression tests for the credential rules hardened in November 2026:
 * an empty stored credential must never accept a factory code, and factory
 * codes stop working as soon as the owner stores a different PIN.
 *
 * Run with: bun run test
 */
import { createSuite } from './support';
import {
  getFactoryRoleCode,
  hashCredential,
  hashCredentialSalted,
  isFactoryRoleCredential,
  isFactorySourcedCredential,
  isHashedCredential,
  verifyRoleCredential,
} from '../src/utils/securityEngine';

const suite = createSuite('credential verification');
const { test, assertEqual } = suite;

test('a stored digest accepts its own PIN', () => {
  const stored = hashCredential('4321');
  assertEqual(verifyRoleCredential('4321', stored, 'admin'), true, 'matching digest');
  assertEqual(verifyRoleCredential('4322', stored, 'admin'), false, 'wrong PIN');
});

test('hashCredential emits PBKDF2 digests and hashCredentialSalted uses unique random salts', () => {
  const pbkdf2 = hashCredential('5678');
  assertEqual(pbkdf2.startsWith('HSB$PIN$PBKDF2$'), true, 'PBKDF2 prefix');

  const saltedA = hashCredentialSalted('5678');
  const saltedB = hashCredentialSalted('5678');
  assertEqual(saltedA.startsWith('HSB$PIN$S2$'), true, 'salted v2 prefix');
  assertEqual(saltedA !== saltedB, true, 'distinct random salts per call');
  assertEqual(verifyRoleCredential('5678', saltedA, 'admin'), true, 'salted A verifies');
  assertEqual(verifyRoleCredential('5678', saltedB, 'admin'), true, 'salted B verifies');
  assertEqual(verifyRoleCredential('9999', saltedA, 'admin'), false, 'wrong PIN rejected on salted');
});

test('an empty stored credential never falls back to a factory code', () => {
  for (const role of ['admin', 'manager', 'cashier', 'kitchen'] as const) {
    assertEqual(
      verifyRoleCredential(getFactoryRoleCode(role), '', role),
      false,
      `factory code for ${role}`
    );
    assertEqual(verifyRoleCredential(getFactoryRoleCode(role), undefined, role), false, `${role} undefined`);
    assertEqual(verifyRoleCredential(getFactoryRoleCode(role), null, role), false, `${role} null`);
  }
});

test('a factory code is rejected once the owner stores a different PIN', () => {
  const stored = hashCredential('9087');
  assertEqual(verifyRoleCredential('1234', stored, 'admin'), false, '1234 after custom PIN');
  assertEqual(verifyRoleCredential('9087', stored, 'admin'), true, 'custom PIN');
});

test('an untouched factory credential still opens its own role', () => {
  for (const role of ['admin', 'manager', 'cashier'] as const) {
    const stored = hashCredential(getFactoryRoleCode(role));
    assertEqual(verifyRoleCredential(getFactoryRoleCode(role), stored, role), true, `${role} factory`);
  }
});

test('factory detection reports the shipped codes and clears after a change', () => {
  assertEqual(isFactoryRoleCredential(hashCredential(getFactoryRoleCode('admin')), 'admin'), true, 'admin factory');
  assertEqual(isFactoryRoleCredential(hashCredential('9087'), 'admin'), false, 'admin custom');
  assertEqual(isFactoryRoleCredential('', 'cashier'), true, 'empty credential counts as factory');
  assertEqual(isFactorySourcedCredential(hashCredential(getFactoryRoleCode('cashier'))), true, 'employee factory');
  assertEqual(isFactorySourcedCredential(hashCredential('9087')), false, 'employee custom');
});

test('digests are prefixed and stable', () => {
  assertEqual(isHashedCredential(hashCredential('1234')), true, 'digest prefix');
  assertEqual(hashCredential('1234') === hashCredential(' 1234 '), true, 'trimming');
  assertEqual(hashCredential('1234') === hashCredential('4321'), false, 'distinct PINs');
});

suite.run();
