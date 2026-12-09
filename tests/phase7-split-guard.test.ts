// Phase 7 guard: unified id factory uniqueness + hardware LAN allowlist
// extracted from server.ts (extracted logic must behave identically).
import { shortId, codeId, uuidId } from '../src/utils/generateId.ts';
import {
  isPrivateRfc1918Ipv4,
  validateHardwareLanTarget,
} from '../server/hardwareLanTarget.ts';
import { SAAS_PLANS } from '../server/saasPlans.ts';

const failures: string[] = [];
function expect(cond: boolean, msg: string) {
  if (!cond) failures.push(msg);
}

// --- shortId: 5000 ids minted in the same millisecond must all differ ---
const seen = new Set<string>();
for (let i = 0; i < 5000; i++) seen.add(shortId('t'));
expect(seen.size === 5000, 'shortId collisions: ' + (5000 - seen.size) + ' duplicates');
expect([...seen].every((id) => id.startsWith('t-')), 'shortId prefix missing');
expect([...seen].every((id) => id.length >= 12), 'shortId too short');

// --- codeId: prefixed, optional sequence, still unique ---
const codes = new Set<string>();
for (let i = 0; i < 2000; i++) codes.add(codeId('SWT'));
expect(codes.size === 2000, 'codeId collisions: ' + (2000 - codes.size));
expect(codeId('SWT').startsWith('SWT-'), 'codeId prefix missing');
expect(codeId('SWT', 42).startsWith('SWT-42-'), 'codeId sequence missing');

// --- uuidId: RFC4122 v4 shape ---
const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const uuids = new Set<string>();
for (let i = 0; i < 500; i++) uuids.add(uuidId());
expect(uuids.size === 500, 'uuidId duplicates: ' + (500 - uuids.size));
expect([...uuids].every((u) => uuidRe.test(u)), 'uuidId shape wrong');

// --- RFC1918 ranges ---
expect(isPrivateRfc1918Ipv4([10, 5, 0, 9]), '10.x must be private');
expect(isPrivateRfc1918Ipv4([172, 20, 0, 9]), '172.20.x must be private');
expect(isPrivateRfc1918Ipv4([172, 31, 255, 255]), '172.31.x must be private');
expect(!isPrivateRfc1918Ipv4([172, 15, 0, 9]), '172.15.x must be public');
expect(!isPrivateRfc1918Ipv4([172, 32, 0, 9]), '172.32.x must be public');
expect(isPrivateRfc1918Ipv4([192, 168, 1, 5]), '192.168.x must be private');
expect(!isPrivateRfc1918Ipv4([8, 8, 8, 8]), '8.8.8.8 must be public');
expect(!isPrivateRfc1918Ipv4([127, 0, 0, 1]), 'loopback is not RFC1918 LAN');

// --- validateHardwareLanTarget: same decisions as the inline original ---
const ports = [9100, 9101, 9102, 515, 631] as const;
const okDefault = validateHardwareLanTarget('192.168.1.50', undefined, 9100, ports);
expect(okDefault.ok === true && okDefault.port === 9100, 'default port must apply');
const okNamed = validateHardwareLanTarget('10.0.0.7', '515', 9100, ports);
expect(okNamed.ok === true && okNamed.port === 515, 'listed port must pass');
const badPub = validateHardwareLanTarget('8.8.8.8', 9100, 9100, ports);
expect(badPub.ok === false, 'public IP must be rejected');
const badPort = validateHardwareLanTarget('192.168.1.50', 22, 9100, ports);
expect(badPort.ok === false, 'unlisted port must be rejected');
const badIp = validateHardwareLanTarget('not-an-ip', 9100, 9100, ports);
expect(badIp.ok === false, 'garbage IP must be rejected');
const badOctet = validateHardwareLanTarget('192.168.1.999', 9100, 9100, ports);
expect(badOctet.ok === false, 'octet >255 must be rejected');
const emptyPort = validateHardwareLanTarget('172.16.8.8', '', 9100, ports);
expect(emptyPort.ok === true && emptyPort.port === 9100, 'empty port must use default');

// --- SaaS catalogue extraction fidelity ---
expect(SAAS_PLANS.length === 4, 'SAAS_PLANS must keep 4 plans');
expect(
  SAAS_PLANS.map((p) => p.id).join(',') === 'monthly_30,quarterly_90,annual_365,lifetime',
  'plan ids changed',
);
expect(SAAS_PLANS[0].priceEgp === 350 && SAAS_PLANS[0].days === 30, 'monthly price/days changed');
expect(SAAS_PLANS[1].priceEgp === 900 && SAAS_PLANS[1].days === 90, 'quarterly price/days changed');
expect(SAAS_PLANS[2].priceEgp === 2900 && SAAS_PLANS[2].days === 365, 'annual price/days changed');
expect(SAAS_PLANS[3].priceEgp === 5900 && SAAS_PLANS[3].days === null, 'lifetime price/days changed');
const totalDays = SAAS_PLANS.reduce((s, p) => s + (p.days ?? 0), 0);
expect(totalDays === 485, 'plan days total changed: ' + totalDays);


// --- Owner allowlist extraction fidelity ---
import { BOOTSTRAP_OWNER_EMAILS, OWNER_ALLOWED_EMAILS, isOwnerEmail } from '../server/ownerAllowlist.ts';
expect(BOOTSTRAP_OWNER_EMAILS.length === 2, 'bootstrap owners must stay 2');
expect(BOOTSTRAP_OWNER_EMAILS[0] === 'engmohnabil1@gmail.com', 'bootstrap owner 1 changed');
expect(BOOTSTRAP_OWNER_EMAILS[1] === 'mohamedgapir19850921@gmail.com', 'bootstrap owner 2 changed');
expect(isOwnerEmail('engmohnabil1@gmail.com'), 'bootstrap owner 1 must be allowed');
expect(isOwnerEmail('  MohamedGapir19850921@Gmail.com '), 'owner match must trim + lowercase');
expect(!isOwnerEmail('nobody@example.com'), 'stranger must be rejected');
expect(!isOwnerEmail(''), 'empty email must be rejected');
expect(!isOwnerEmail(undefined), 'undefined email must be rejected');
expect(!isOwnerEmail(null), 'null email must be rejected');
expect(!isOwnerEmail('engmohnabil1@gmail.com.evil.com'), 'suffix trick must be rejected');
expect(OWNER_ALLOWED_EMAILS.has('engmohnabil1@gmail.com'), 'allowlist set missing bootstrap');


// --- License-token helpers extraction fidelity ---
import {
  VALID_ISSUE_ACTIVITIES,
  normalizeIssueActivityCode,
  toB64Url,
} from '../server/licenseTokenHelpers.ts';
expect(toB64Url(new TextEncoder().encode('hello')) === 'aGVsbG8', 'b64url hello');
expect(toB64Url(new Uint8Array([251, 255, 254])) === '-__-', 'b64url must map +/ to -_');
expect(toB64Url(new Uint8Array(0)) === '', 'b64url empty');
expect(!toB64Url(new TextEncoder().encode('pad me please')).includes('='), 'b64url must strip padding');
expect(normalizeIssueActivityCode('RST') === 'RST', 'RST passthrough');
expect(normalizeIssueActivityCode('rest') === 'RST', 'REST alias -> RST');
expect(normalizeIssueActivityCode(' sal ') === 'SLN', 'SAL alias -> SLN with trim');
expect(normalizeIssueActivityCode('SLN-MEN') === 'SAL-MEN', 'SLN-MEN alias');
expect(normalizeIssueActivityCode('sln-women') === 'SAL-WOMEN', 'SLN-WOMEN alias');
expect(normalizeIssueActivityCode('SLN-WOM') === 'SAL-WOMEN', 'SLN-WOM alias');
expect(normalizeIssueActivityCode('') === 'RST', 'empty defaults to RST');
expect(normalizeIssueActivityCode('gym') === 'GYM', 'gym uppercases');
expect(normalizeIssueActivityCode('UNKNOWN') === 'UNKNOWN', 'unknown passes through for caller validation');
expect(VALID_ISSUE_ACTIVITIES.size === 14, 'valid activities count changed');
expect(VALID_ISSUE_ACTIVITIES.has('SAL-MEN') && VALID_ISSUE_ACTIVITIES.has('SAL-WOMEN'), 'salon variants kept');
expect(!VALID_ISSUE_ACTIVITIES.has('REST') && !VALID_ISSUE_ACTIVITIES.has('SAL'), 'aliases must not be in valid set');

if (failures.length > 0) {
  console.error('phase7 split guard FAILED (' + failures.length + '):');
  for (const f of failures) console.error(' - ' + f);
  process.exit(1);
}
console.log('phase7 split guard: all checks passed (ids + LAN allowlist + SaaS plans)');
