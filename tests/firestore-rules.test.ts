/**
 * Static guardrails for firestore.rules.
 *
 * The Firestore emulator needs a JVM, which is not available on every machine,
 * so these checks run as plain text assertions on the rules file. They cannot
 * prove field-level behavior; they do catch the failures that matter most: a
 * widened default-deny, an `if true` rule, a missing collection block, or an
 * append-only collection that suddenly accepts updates.
 *
 * Run with: bun run test
 */
import { readFileSync } from 'node:fs';
import { createSuite } from './support';

const suite = createSuite('firestore rules');
const { test, assertEqual } = suite;

const RULES = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

/**
 * Locates `match /<fragment>` and returns the body of that match block.
 * The header may contain `{placeholder}` segments, so brace counting only
 * starts at the brace that follows the (balanced) header.
 */
function findBlock(fragment: string): { start: number; body: string } {
  const start = RULES.indexOf(`match /${fragment}`);
  if (start < 0) throw new Error(`no match block for /${fragment}`);

  let depth = 0;
  let bodyStart = -1;
  for (let i = start; i < RULES.length; i++) {
    const ch = RULES[i];
    if (ch === '{') {
      if (depth === 0 && bodyStart < 0) bodyStart = i;
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        // A header placeholder just closed: the body brace follows it.
        if (/^\s*\{/.test(RULES.slice(i + 1, i + 40))) {
          bodyStart = -1;
          continue;
        }
        return { start, body: RULES.slice(bodyStart, i + 1) };
      }
    }
  }
  throw new Error(`unbalanced braces in /${fragment}`);
}

const body = (fragment: string) => findBlock(fragment).body;

const allowStatements = RULES.split('\n')
  .map((line) => line.trim())
  .filter((line) => line.startsWith('allow '));

// ---------------------------------------------------------------------------

test('rules are version 2', () => {
  assertEqual(/^rules_version\s*=\s*'2';/.test(RULES.trimStart()), true, 'rules_version');
});

test('the catch-all denies every read and write', () => {
  assertEqual(
    /allow\s+read,\s*write:\s*if\s+false;/.test(body('{document=**}')),
    true,
    'default deny'
  );
});

test('no allow statement is unconditional', () => {
  assertEqual(allowStatements.length > 0, true, 'rules contain allow statements');
  const unconditional = allowStatements.filter((line) => !/: if\s/.test(line));
  assertEqual(unconditional, [], 'allow statements without an if condition');
  assertEqual(RULES.includes('if true'), false, 'no `if true` anywhere in the rules');
});

test('every collection the client uses has an explicit match block', () => {
  const collections = [
    'workspaces',
    'chunks',
    'stores',
    'daily_summaries',
    'orders',
    'z_reports',
    'expenses',
    'audit_logs',
    'devices',
    'staff_invites',
    'staff',
    'admins',
    'device_activations',
    'issued_licenses',
  ];
  const missing = collections.filter((name) => !RULES.includes(`match /${name}/`));
  assertEqual(missing, [], 'collections without rules fall through to the deny-all');
});

test('signed-in checks require a verified email address', () => {
  const helpers = RULES.slice(0, findBlock('workspaces').start);
  assertEqual(
    /function isSignedIn\(\)[\s\S]*?email_verified\s*==\s*true/.test(helpers),
    true,
    'email_verified'
  );
});

test('audit logs stay append-only for clients', () => {
  const audit = body('audit_logs');
  assertEqual(/allow update: if false;/.test(audit), true, 'no client updates');
  assertEqual(/allow delete: if false;/.test(audit), true, 'no client deletes');
  assertEqual(/incoming\(\)\.createdAt == request\.time/.test(audit), true, 'server timestamp only');
});

test('admin documents can only be created by a bootstrapped owner', () => {
  const admins = body('admins');
  assertEqual(/allow create: if isBootstrappedOwner\(\)/.test(admins), true, 'create guard');
  assertEqual(/allow update: if false;/.test(admins), true, 'no self-promotion via update');
  assertEqual(/allow delete: if isBootstrappedOwner\(\)/.test(admins), true, 'delete guard');
});

test('device activation writes require an admin', () => {
  const activations = body('device_activations');
  for (const op of ['create', 'update', 'delete']) {
    assertEqual(
      new RegExp(`allow ${op}: if isAdmin\\(\\)`).test(activations),
      true,
      `${op} guarded by isAdmin()`
    );
  }
  assertEqual(/signedToken/.test(activations), true, 'signedToken locked to the allowed key set');
});

test('license PII reads require an admin', () => {
  const licenses = body('issued_licenses');
  assertEqual(/allow get: if isAdmin\(\)/.test(licenses), true, 'get guarded');
  assertEqual(/allow list: if isBootstrappedOwner\(\)/.test(licenses), true, 'list guarded');
});

test('device activation tokens are never readable by non-admins', () => {
  // Audit S-02: an authenticated `get` by serial let anyone clone a paid license.
  const activations = body('device_activations');
  assertEqual(/allow get: if isAdmin\(\)/.test(activations), true, 'get guarded by isAdmin()');
  assertEqual(/allow get: if isSignedIn\(\)/.test(activations), false, 'no bare isSignedIn() read');
});

test('workspace snapshot never carries the sales ledger or the closed-shift ledger', () => {
  // Audit C-10/A-12: orders and z_reports already live in owner-scoped collections; shipping a
  // second copy inside the shared workspace document leaked the ledger and let stale devices
  // resurrect deleted records.
  const helpers = RULES.slice(0, findBlock('workspaces').start);
  const syncValidator = /function isValidWorkspaceSync\(data\) \{[\s\S]*?\n    \}/.exec(helpers)?.[0] || '';
  assertEqual(syncValidator.length > 0, true, 'isValidWorkspaceSync found');
  assertEqual(/!\('zReports' in data\.syncPayload\)/.test(syncValidator), true, 'zReports forbidden');
  assertEqual(/!\('orders' in data\.syncPayload\)/.test(syncValidator), true, 'orders forbidden');
});

test('staff roster listing is scoped to the store owner, not the caller own uid', () => {
  // Audit S-03: `existing().uid == request.auth.uid` let any signed-in user list /staff.
  const staffBlock = body('staff/{staffUid}');
  assertEqual(
    /allow list: if isSignedIn\(\) && \(\s*\(isStoreParentOwnerOrAdmin\(storeId\)/.test(staffBlock),
    true,
    'list requires the parent store owner/admin'
  );
});

test('store subcollections scope access to the parent store owner', () => {
  for (const path of ['daily_summaries', 'orders', 'z_reports', 'expenses', 'devices', 'audit_logs']) {
    assertEqual(
      /isStoreParentOwnerOrAdmin\(storeId\)/.test(body(path)),
      true,
      `${path} uses isStoreParentOwnerOrAdmin`
    );
  }
});

test('staff invites and staff memberships enforce verified email claim & owner-only revocation', () => {
  const invitesBlock = body('staff_invites/{inviteId}');
  assertEqual(/isStoreParentOwnerOrAdmin\(storeId\)/.test(invitesBlock), true, 'invites owner-guarded');
  assertEqual(/emailLower == request\.auth\.token\.email\.lower\(\)/.test(invitesBlock), true, 'invite get bound to verified email');

  const staffBlock = body('staff/{staffUid}');
  assertEqual(/incoming\(\)\.role == get\(storeInviteDocPath\(storeId, incoming\(\)\.inviteCode\)\)\.data\.role/.test(staffBlock), true, 'staff self-claim cannot escalate role');
  assertEqual(/allow update: if isSignedIn\(\)[\s\S]*isStoreParentOwnerOrAdmin\(storeId\)/.test(staffBlock), true, 'only store owner/admin can update staff access');
  assertEqual(/allow delete: if isValidId\(staffUid\) && isStoreParentOwnerOrAdmin\(storeId\)/.test(staffBlock), true, 'only store owner/admin can delete staff');
});

test('least-privilege RBAC restricts plain cashiers from refunds and blocks KDS from accounting collections', () => {
  const ordersBlock = body('orders');
  assertEqual(/hasActiveStoreRole\(storeId, \['cashier'\]\)[\s\S]*incoming\(\)\.status != 'refunded'/.test(ordersBlock), true, 'cashier cannot update order status to refunded');
  assertEqual(/partialRefundAmount == 0/.test(ordersBlock), true, 'cashier cannot issue partialRefundAmount > 0');

  for (const restricted of ['daily_summaries', 'z_reports', 'expenses', 'audit_logs']) {
    const blk = body(restricted);
    assertEqual(blk.includes("'kds'"), false, `kds excluded from ${restricted}`);
  }
});

suite.run();
