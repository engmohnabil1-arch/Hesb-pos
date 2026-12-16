/**
 * Regression tests for the credential rules hardened in November 2026:
 * an empty stored credential must never accept a factory code, and factory
 * codes stop working as soon as the owner stores a different PIN.
 *
 * Run with: bun run test
 */
import { createSuite } from './support';
import {
  RECOVERY_ENVELOPE_PREFIX,
  computeBootModeSignature,
  computeLegacyFnvBootSignature,
  isAcceptableBootSignature,
  generateRecoveryKey,
  getFactoryRoleCode,
  hashCredential,
  hashCredentialSalted,
  isFactoryRoleCredential,
  isFactorySourcedCredential,
  markCustomSecurityPinsConfigured,
  setProductionRuntimeOverrideForTests,
  signBootRoleAndMode,
  verifyBootSignature,
  isHashedCredential,
  needsCredentialUpgrade,
  tryUpgradeCredential,
  normalizeRecoveryKey,
  openBackupWithRecoveryKey,
  sealBackupWithRecoveryKey,
  verifyRoleCredential,
} from '../src/utils/securityEngine';

import {
  ACTIVITY_LICENSE_CODES,
  CODE_TO_ACTIVITY_MAP,
  computeTrialStartSeal,
  deriveDeviceSerialFromFingerprint,
  getDeviceFingerprintSeed,
  readSealedTrialStartMs,
} from '../src/utils/licenseManager';
import type { BusinessActivityMode } from '../src/types';

const suite = createSuite('credential verification');
const { test, assertEqual } = suite;

test('a recovery-key sealed backup is device-independent and refuses a wrong key (owner decision)', () => {
  const recoveryKey = generateRecoveryKey();
  assertEqual(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(recoveryKey), true, 'key format');
  assertEqual(normalizeRecoveryKey(recoveryKey.toLowerCase().replace(/-/g, ' ')) !== null, true, 'case/space tolerant');
  assertEqual(normalizeRecoveryKey('ABC'), null, 'short key rejected');

  const payload = JSON.stringify({ __backupVersion: '3.1', rawStorage: { hisba_x: 'HSB_AES_V2$...' } });
  const sealed = sealBackupWithRecoveryKey(payload, recoveryKey);
  assertEqual(sealed.startsWith(RECOVERY_ENVELOPE_PREFIX), true, 'envelope prefix');

  // The whole point: no device serial participates in the derivation, so it opens anywhere.
  assertEqual(openBackupWithRecoveryKey(sealed, recoveryKey), payload, 'same key opens it');
  assertEqual(openBackupWithRecoveryKey(sealed, 'ZZZZ-ZZZZ-ZZZZ'), null, 'wrong key refused');

  // Tampering with one ciphertext character must invalidate the MAC, not yield data.
  const parts = sealed.split('$');
  const tamperedCipher = `${parts[0]}$${parts[1]}$${parts[2].slice(0, -4)}AAAA$${parts[3]}`;
  assertEqual(openBackupWithRecoveryKey(tamperedCipher, recoveryKey), null, 'tampered cipher refused');
  assertEqual(openBackupWithRecoveryKey(sealed.replace(/\$[A-F0-9]{64}$/, '$' + 'A'.repeat(64)), recoveryKey), null, 'tampered mac refused');
});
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
  assertEqual(saltedA.startsWith('HSB$PIN$S3$'), true, 'salted v3 prefix');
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

test('a salt-hashed PIN: custom digests are custom, a hashed factory code is still factory', () => {
  // AUDIT S-04/M-01 + M-13: custom PINs are written as HSB$PIN$S3$<iters>$<salt>$<digest>, and
  // setRolePinHash deliberately keeps a shipped code in the recoverable form so the hardening
  // gate can still see it. Detection also works against a digest, so no code path can hide a
  // factory code behind a hash.
  const saltedFactory = hashCredentialSalted(getFactoryRoleCode('admin'));
  assertEqual(isFactoryRoleCredential(saltedFactory, 'admin'), true, 'hashed factory code is still detected');
  assertEqual(verifyRoleCredential(getFactoryRoleCode('admin'), saltedFactory, 'admin'), true, 'still opens');
  const custom = hashCredentialSalted('9087');
  assertEqual(isFactoryRoleCredential(custom, 'admin'), false, 'salted custom digest is custom');
  assertEqual(isFactorySourcedCredential(custom), false, 'employee salted custom digest is custom');
});

test('digests are prefixed and stable', () => {
  assertEqual(isHashedCredential(hashCredential('1234')), true, 'digest prefix');
  assertEqual(hashCredential('1234') === hashCredential(' 1234 '), true, 'trimming');
  assertEqual(hashCredential('1234') === hashCredential('4321'), false, 'distinct PINs');
});

test('AUDIT 2.1: the device serial follows the machine, so a copied profile lands on a new serial', () => {
  const seedA = 'HSB_DEVICE_FP_V1|Win32|ar-EG|120|1920x1080x24|100|8|0|-120';
  const seedB = 'HSB_DEVICE_FP_V1|Win32|ar-EG|120|2560x1440x24|100|16|0|-120';

  const serialA = deriveDeviceSerialFromFingerprint(seedA);
  assertEqual(/^HSB-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/.test(serialA), true, 'serial format kept');
  assertEqual(deriveDeviceSerialFromFingerprint(seedA) === serialA, true, 'same machine always mints the same serial');
  assertEqual(deriveDeviceSerialFromFingerprint(seedB) !== serialA, true, 'another machine mints a different serial');
  assertEqual(getDeviceFingerprintSeed().startsWith('HSB_DEVICE_FP_V1|'), true, 'seed is namespaced & stable');
});

test('AUDIT 2.2: the trial start is sealed, so clearing or editing the record cannot restart it', () => {
  const serial = 'HSB-ABCD-2345';
  const startMs = 1_760_000_000_000;
  const sealed = `${startMs}|${computeTrialStartSeal(serial, startMs)}`;

  assertEqual(readSealedTrialStartMs(sealed, serial), startMs, 'a sealed record survives');
  assertEqual(readSealedTrialStartMs(null, serial), null, 'no record means no start');
  assertEqual(readSealedTrialStartMs(String(startMs), serial), startMs, 'legacy bare timestamp is migrated');
  assertEqual(readSealedTrialStartMs(`${startMs}|${'0'.repeat(32)}`, serial), -1, 'forged seal is refused');
  assertEqual(
    readSealedTrialStartMs(`1|${computeTrialStartSeal(serial, startMs)}`, serial),
    -1,
    'a rewritten start instant is refused'
  );
  assertEqual(
    readSealedTrialStartMs(sealed, 'HSB-ZZZZ-9999'),
    -1,
    'the seal is bound to this device serial'
  );
});

test('AUDIT 2.3: once the owner sets custom PINs, the shipped factory codes are dead', () => {
  const store = new Map<string, string>();
  const prev = (globalThis as { localStorage?: Storage }).localStorage;
  (globalThis as { localStorage?: Storage }).localStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
    key: () => null,
    length: 0,
  } as Storage;
  try {
    const factoryAdmin = getFactoryRoleCode('admin');
    const factoryManager = getFactoryRoleCode('manager');

    // Fresh device: the factory codes still open their own role, and nothing else.
    assertEqual(verifyRoleCredential(factoryAdmin, factoryAdmin, 'admin'), true, 'untouched device opens');
    assertEqual(verifyRoleCredential(factoryManager, factoryAdmin, 'admin'), false, 'wrong factory code refused');

    // The owner configures custom PINs.
    markCustomSecurityPinsConfigured();
    assertEqual(verifyRoleCredential(factoryAdmin, factoryAdmin, 'admin'), false, 'factory owner code is dead');
    assertEqual(verifyRoleCredential(factoryManager, factoryManager, 'manager'), false, 'factory manager code is dead');
    // Even a row that was manually written back to its factory value stays locked.
    assertEqual(verifyRoleCredential('1234', '1234', 'admin'), false, 'plaintext factory code is dead too');

    // The owner's own PIN still works.
    const ownerPin = hashCredentialSalted('4821');
    assertEqual(verifyRoleCredential('4821', ownerPin, 'admin'), true, 'the owner keeps access');
    assertEqual(verifyRoleCredential('1234', ownerPin, 'admin'), false, 'factory code cannot impersonate');
  } finally {
    if (prev === undefined) delete (globalThis as { localStorage?: Storage }).localStorage;
    else (globalThis as { localStorage?: Storage }).localStorage = prev;
  }
});

test('AUDIT 2.4: a bundle that loses its boot signature is treated as tampered, not trusted', () => {
  const g = globalThis as { window?: unknown };
  const prevWindow = g.window;
  try {
    // A signed client bundle with a correct signature keeps its declared role.
    const goodSig = signBootRoleAndMode('kds', 'cashier', 'HSB-2026-PRO1');
    g.window = {
      __HESBA_CLIENT_BUNDLE__: true,
      __HESBA_BOOT_MODE__: 'kds',
      __HESBA_BOOT_ROLE__: 'cashier',
      __HESBA_BOOT_SIG__: goodSig,
    };
    const signed = verifyBootSignature('HSB-2026-PRO1');
    assertEqual(signed.tampered, false, 'a correctly signed bundle is trusted');
    assertEqual(signed.mode, 'kds', 'its mode is honoured');

    // Removing the signature is a tamper in production...
    g.window = { __HESBA_CLIENT_BUNDLE__: true, __HESBA_BOOT_MODE__: 'kds', __HESBA_BOOT_ROLE__: 'cashier' };
    setProductionRuntimeOverrideForTests(true);
    try {
      const stripped = verifyBootSignature('HSB-2026-PRO1');
      assertEqual(stripped.tampered, true, 'missing signature = tamper in PROD');
      assertEqual(stripped.mode, null, 'no privileged mode is granted');
      assertEqual(stripped.role, null, 'no role is granted');
    } finally {
      setProductionRuntimeOverrideForTests(null);
    }

    // ...and a wrong signature still is, in every build.
    g.window = {
      __HESBA_CLIENT_BUNDLE__: true,
      __HESBA_BOOT_MODE__: 'kds',
      __HESBA_BOOT_ROLE__: 'cashier',
      __HESBA_BOOT_SIG__: 'DEADBEEF-DEADBEEF',
    };
    assertEqual(verifyBootSignature('HSB-2026-PRO1').tampered, true, 'forged signature = tamper');
  } finally {
    if (prevWindow === undefined) delete g.window;
    else g.window = prevWindow;
  }
});

test('AUDIT 2.8: every sector has its own licence code, and the old GYM/RST codes still read', () => {
  const sectors = Object.keys(ACTIVITY_LICENSE_CODES) as BusinessActivityMode[];
  assertEqual(ACTIVITY_LICENSE_CODES.general_commercial, 'GCM', 'general commercial gets its own code');
  assertEqual(ACTIVITY_LICENSE_CODES.both, 'BTH', 'the combined licence gets its own code');
  assertEqual(CODE_TO_ACTIVITY_MAP.GCM, 'general_commercial', 'GCM reads back as general commercial');
  assertEqual(CODE_TO_ACTIVITY_MAP.BTH, 'both', 'BTH reads back as combined');

  // Backward compatibility: licences already issued with the borrowed codes keep working.
  assertEqual(CODE_TO_ACTIVITY_MAP.GYM, 'gym_fitness', 'legacy GYM still a gym');
  assertEqual(CODE_TO_ACTIVITY_MAP.RST, 'restaurant_cafe', 'legacy RST still a restaurant');
  assertEqual(CODE_TO_ACTIVITY_MAP.GEN, 'gym_fitness', 'legacy GEN alias kept');

  // No two distinct sectors may share a code any more (the 2.8 defect).
  const byCode = new Map<string, string[]>();
  for (const sector of sectors) {
    const code = ACTIVITY_LICENSE_CODES[sector];
    byCode.set(code, [...(byCode.get(code) ?? []), sector]);
  }
  const shared = [...byCode.entries()].filter(([, list]) => new Set(list).size > 1);
  assertEqual(shared.length, 0, `no shared codes, found: ${JSON.stringify(shared)}`);

  // Every code the issuer can emit must be readable by the verifier.
  for (const sector of sectors) {
    const code = ACTIVITY_LICENSE_CODES[sector];
    assertEqual(CODE_TO_ACTIVITY_MAP[code] !== undefined, true, `${sector} -> ${code} is readable`);
  }
});

test('AUDIT 2.6+M-02: the boot signature is a keyed HMAC and retired FNV digests are refused', () => {
  const serial = 'HSB-2026-PRO1';
  const modern = computeBootModeSignature('kds', 'cashier', serial);
  assertEqual(modern.startsWith('HSB_BOOT_V2$'), true, 'new bundles carry the HMAC tag');
  assertEqual(modern.includes(serial), false, 'the signature does not spell out its input');
  assertEqual(
    computeBootModeSignature('kds', 'cashier', serial),
    modern,
    'the HMAC is deterministic for the same bundle'
  );

  // The HMAC is accepted; a changed mode/role/activity is not.
  assertEqual(isAcceptableBootSignature(modern, 'kds', 'cashier', serial), true, 'HMAC accepted');
  assertEqual(isAcceptableBootSignature(modern, 'admin', 'cashier', serial), false, 'a swapped mode is refused');
  assertEqual(isAcceptableBootSignature(modern, 'kds', 'admin', serial), false, 'a swapped role is refused');
  assertEqual(isAcceptableBootSignature(modern, 'kds', 'cashier', 'HSB-ZZZZ-9999'), false, 'another serial is refused');
  assertEqual(isAcceptableBootSignature(undefined, 'kds', 'cashier', serial), false, 'no signature at all is refused');

  // AUDIT M-02: the retired pre-2.6 FNV format is refused outright — current bundles are HMAC-only.
  // (This reverses the earlier golden rule deliberately: keeping a ~48-bit second path alive forever
  // bought nothing once the signer stopped emitting it.)
  const legacy = computeLegacyFnvBootSignature('kds', 'cashier', serial);
  assertEqual(isAcceptableBootSignature(legacy, 'kds', 'cashier', serial), false, 'legacy FNV digest refused (M-02)');
  assertEqual(isAcceptableBootSignature(legacy, 'admin', 'cashier', serial), false, 'legacy digest refused for any mode');
});

test('AUDIT M-13: role PINs are stored as salted S3 digests, not as recoverable blobs', () => {
  const digest = hashCredentialSalted('4821');
  assertEqual(digest.startsWith('HSB$PIN$S3$'), true, 'new hashes use the S3 format');
  assertEqual(digest.includes('4821'), false, 'the PIN is not embedded in the hash');
  assertEqual(hashCredentialSalted('4821') !== digest, true, 'a fresh salt is used every time');
  assertEqual(verifyRoleCredential('4821', digest), true, 'the right PIN verifies');
  assertEqual(verifyRoleCredential('4822', digest), false, 'a wrong PIN does not');
  assertEqual(needsCredentialUpgrade(digest), false, 'S3 needs no further upgrade');
  assertEqual(needsCredentialUpgrade(hashCredentialSalted('1')), false, 'S3 short PIN still current');
  assertEqual(needsCredentialUpgrade('HSB$PIN$S2$AA$BB'), true, 'S2 is flagged for upgrade');
  assertEqual(needsCredentialUpgrade(hashCredential('4821')), true, 'the old deterministic digest is flagged');

  // The iteration count is inside the record and is capped, so a hostile backup cannot turn a
  // login attempt into an unbounded PBKDF2 run (a local DoS).
  const inflated = 'HSB$PIN$S3$999999$00112233445566778899AABBCCDDEEFF$' + 'A'.repeat(64);
  assertEqual(verifyRoleCredential('4821', inflated), false, 'oversized iteration count refused');
  const malformed = 'HSB$PIN$S3$8000$0011$' + 'A'.repeat(64);
  assertEqual(verifyRoleCredential('4821', malformed), false, 'short salt refused');

  // AUDIT L-17: an older restore path re-wrote role PINs as JSON strings; those must still open
  // instead of locking the owner out.
  assertEqual(verifyRoleCredential('4821', `"${digest}"`), true, 'a JSON-quoted credential still verifies');

  // Legacy S2 records issued by the previous release must keep opening.
  assertEqual(verifyRoleCredential('4821', 'HSB$PIN$S2$0011$' + 'A'.repeat(64)), false, 'corrupt S2 refused');
});

test('AUDIT PBKDF2-210k: new S3 hashes cost 210000 and below-target records upgrade on verify', () => {
  const fresh = hashCredentialSalted('4821');
  assertEqual(fresh.startsWith('HSB$PIN$S3$210000$'), true, 'new hashes use 210000 iterations');
  assertEqual(needsCredentialUpgrade(fresh), false, '210k record needs no upgrade');
  // A pre-raise 8000-iteration S3 record (same salt/digest shape) still verifies...
  const lowIters = fresh.replace('HSB$PIN$S3$210000$', 'HSB$PIN$S3$8000$');
  assertEqual(needsCredentialUpgrade(lowIters), true, '8000-iteration record is flagged for upgrade');
  // ...and the upgrade helper re-hashes the plaintext at the current cost.
  const upgraded = tryUpgradeCredential('4821', lowIters, 'admin');
  assertEqual(upgraded.startsWith('HSB$PIN$S3$210000$'), true, 'upgrade lands at 210000 iterations');
  assertEqual(needsCredentialUpgrade(upgraded), false, 'upgraded record needs no further upgrade');
  assertEqual(verifyRoleCredential('4821', upgraded, 'admin'), true, 'upgraded record verifies');
  assertEqual(verifyRoleCredential('4822', upgraded, 'admin'), false, 'upgraded record refuses a wrong PIN');
  // A current-cost record is returned unchanged (no gratuitous re-hash).
  assertEqual(tryUpgradeCredential('4821', fresh, 'admin'), fresh, 'current record returned unchanged');
});

suite.run();
