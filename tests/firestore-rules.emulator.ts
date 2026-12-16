/**
 * Firestore rules integration tests against the emulator.
 *
 * The static checks in tests/firestore-rules.test.ts only read the rules file as
 * text, so they cannot prove that the app's real write shapes still pass. These
 * tests run the rules in the Firestore emulator and assert, with the app's actual
 * documents, that the bootstrapped owner keeps working and that everyone else is
 * denied. Run before deploying rules to the live project.
 *
 * Requires a JVM (the emulator is a Java process):
 *   bun run test:rules
 */
import { readFileSync } from 'node:fs';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const OWNER_UID = 'ownerEngMoh';
const OWNER_EMAIL = 'engmohnabil1@gmail.com';
const OTHER_UID = 'otherCashier';
const STORE_ID = 'storeEngMoh';

const OWNER_CLAIMS = { email: OWNER_EMAIL, email_verified: true };
const OTHER_CLAIMS = { email: 'other@example.com', email_verified: true };

let testEnv: RulesTestEnvironment;

function ownerDb() {
  return testEnv.authenticatedContext(OWNER_UID, OWNER_CLAIMS).firestore();
}

function otherDb() {
  return testEnv.authenticatedContext(OTHER_UID, OTHER_CLAIMS).firestore();
}

function anonDb() {
  return testEnv.unauthenticatedContext().firestore();
}

/** Shapes mirror what src/utils/firebaseSync.ts writes today. */
const storeProfile = (ownerId: string, email = OWNER_EMAIL) => ({
  storeId: STORE_ID,
  ownerId,
  ownerEmail: email,
  brandName: 'حسبة',
  businessType: 'restaurant_cafe',
  activeBranchesCount: 1,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

const orderEvent = () => ({
  ownerId: OWNER_UID,
  storeId: STORE_ID,
  orderId: 'ord1001',
  orderNumber: 'HSB-1001',
  branchName: 'الفرع الرئيسي',
  cashierName: 'كاشير',
  orderType: 'dine_in',
  paymentMethod: 'cash',
  status: 'completed',
  subtotal: 100,
  taxAmount: 14,
  discountAmount: 0,
  total: 114,
  cashCollected: 114,
  itemsCount: 1,
  itemsSummary: [{ name: 'قهوة', qty: 1 }],
  customerName: '',
  createdAtIso: '2026-11-27T10:00:00.000Z',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

const zReportEvent = () => ({
  ownerId: OWNER_UID,
  storeId: STORE_ID,
  reportId: 'zr1001',
  shiftNumber: '1',
  dateStr: '2026-11-27',
  branchName: 'الفرع الرئيسي',
  cashierName: 'كاشير',
  openingCash: 200,
  drawerPayouts: 0,
  expectedCash: 314,
  actualCashCounted: 314,
  cashDifference: 0,
  visaTotal: 0,
  actualVisaCounted: 0,
  instapayTotal: 0,
  actualInstapayCounted: 0,
  totalExpectedAllMethods: 314,
  totalActualAllMethods: 314,
  totalDifferenceAllMethods: 0,
  ordersCount: 1,
  totalShiftSales: 114,
  refundsTotal: 0,
  notes: '',
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
});

const auditLogEvent = () => ({
  ownerId: OWNER_UID,
  storeId: STORE_ID,
  logId: 'log1001',
  actionType: 'order_created',
  title: 'إنشاء أوردر',
  description: 'تم إنشاء أوردر تجريبي',
  reason: '',
  cashierName: 'كاشير',
  approvedBy: '',
  orderNumber: 'HSB-1001',
  amountImpact: 114,
  isWaste: false,
  timestampLabel: '2026-11-27 10:00',
  createdAtIso: '2026-11-27T10:00:00.000Z',
  createdAt: serverTimestamp(),
});

const failures: string[] = [];
let passed = 0;

async function test(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await testEnv.clearFirestore();
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures.push(name);
    console.error(`  ✗ ${name}`);
    console.error(`     ${error instanceof Error ? error.message : String(error)}`);
  }
}

async function main(): Promise<void> {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

  try {
    testEnv = await initializeTestEnvironment({
      projectId: 'demo-hesba',
      firestore: { rules },
    });
  } catch (error) {
    console.error('Firestore emulator is not reachable. Start it first (needs Java):');
    console.error('  bun run test:rules');
    console.error(String(error));
    process.exit(1);
  }

  console.log(`firestore rules (emulator) — owner ${OWNER_EMAIL}`);

  // --- The owner must keep working -------------------------------------------------
  await test('owner can create their own store profile', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
  });

  await test('owner can create an order inside their store', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(
      setDoc(doc(db, 'stores', STORE_ID, 'orders', 'ord1001'), orderEvent())
    );
  });

  await test('owner can create a shift Z-report', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(
      setDoc(doc(db, 'stores', STORE_ID, 'z_reports', 'zr1001'), zReportEvent())
    );
  });

  await test('owner can create an audit log entry', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(
      setDoc(doc(db, 'stores', STORE_ID, 'audit_logs', 'log1001'), auditLogEvent())
    );
  });

  await test('owner can list their own orders with an ownerId filter', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(
      setDoc(doc(db, 'stores', STORE_ID, 'orders', 'ord1001'), orderEvent())
    );
    await assertSucceeds(
      getDocs(
        query(collection(db, 'stores', STORE_ID, 'orders'), where('ownerId', '==', OWNER_UID))
      )
    );
  });

  await test('owner can read their own store profile back', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(getDoc(doc(db, 'stores', STORE_ID)));
  });

  await test('owner can register their own admin document', async () => {
    const db = ownerDb();
    await assertSucceeds(
      setDoc(doc(db, 'admins', OWNER_UID), {
        uid: OWNER_UID,
        email: OWNER_EMAIL,
        createdAt: serverTimestamp(),
      })
    );
  });

  // --- Nobody else gets in ---------------------------------------------------------
  await test('another user cannot create a store profile owned by the owner', async () => {
    const db = otherDb();
    await assertFails(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
  });

  await test('another user cannot write an order into the owner store', async () => {
    const owner = ownerDb();
    await assertSucceeds(setDoc(doc(owner, 'stores', STORE_ID), storeProfile(OWNER_UID)));

    const db = otherDb();
    await assertFails(
      setDoc(doc(db, 'stores', STORE_ID, 'orders', 'ord1001'), orderEvent())
    );
  });

  await test('another user cannot read the owner store', async () => {
    const owner = ownerDb();
    await assertSucceeds(setDoc(doc(owner, 'stores', STORE_ID), storeProfile(OWNER_UID)));

    const db = otherDb();
    await assertFails(getDoc(doc(db, 'stores', STORE_ID)));
  });

  await test('an unfiltered order list is rejected', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(
      setDoc(doc(db, 'stores', STORE_ID, 'orders', 'ord1001'), orderEvent())
    );
    await assertFails(getDocs(collection(db, 'stores', STORE_ID, 'orders')));
  });

  await test('an unauthenticated user cannot read the owner store', async () => {
    const owner = ownerDb();
    await assertSucceeds(setDoc(doc(owner, 'stores', STORE_ID), storeProfile(OWNER_UID)));

    const db = anonDb();
    await assertFails(getDoc(doc(db, 'stores', STORE_ID)));
  });

  await test('another user cannot register an admin document', async () => {
    const db = otherDb();
    await assertFails(
      setDoc(doc(db, 'admins', OTHER_UID), {
        uid: OTHER_UID,
        email: 'other@example.com',
        createdAt: serverTimestamp(),
      })
    );
  });

  // --- Append-only collections stay append-only ------------------------------------
  await test('an audit log entry cannot be updated after creation', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(
      setDoc(doc(db, 'stores', STORE_ID, 'audit_logs', 'log1001'), auditLogEvent())
    );
    await assertFails(updateDoc(doc(db, 'stores', STORE_ID, 'audit_logs', 'log1001'), {
      reason: 'تعديل بعد الإنشاء',
    }));
  });

  await test('a shift Z-report cannot be updated after creation', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(
      setDoc(doc(db, 'stores', STORE_ID, 'z_reports', 'zr1001'), zReportEvent())
    );
    await assertFails(
      updateDoc(doc(db, 'stores', STORE_ID, 'z_reports', 'zr1001'), { notes: 'تعديل' })
    );
  });

  // --- Order partial-refund update rules ------------------------------------------
  await test('owner can update order partial refund and net collection fields', async () => {
    const db = ownerDb();
    await assertSucceeds(setDoc(doc(db, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertSucceeds(
      setDoc(doc(db, 'stores', STORE_ID, 'orders', 'ord1001'), orderEvent())
    );
    await assertSucceeds(
      updateDoc(doc(db, 'stores', STORE_ID, 'orders', 'ord1001'), {
        netTotal: 84,
        cashCollected: 84,
        partialRefundAmount: 30,
        partialRefundCashOutflow: 30,
        partialRefundAtIso: '2026-11-27T11:00:00.000Z',
        updatedAt: serverTimestamp(),
      })
    );
  });

  // --- Multi-Staff RBAC (Invites, Claims, Cashier vs Manager vs KDS, Revocation) ---
  await test('staff invite self-claim binds email & role and enforces least-privilege permissions', async () => {
    const owner = ownerDb();
    await assertSucceeds(setDoc(doc(owner, 'stores', STORE_ID), storeProfile(OWNER_UID)));

    const cashierUid = 'staffCashier1';
    const cashierEmail = 'cashier1@example.com';
    const managerUid = 'staffManager1';
    const managerEmail = 'manager1@example.com';
    const kdsUid = 'staffKds1';
    const kdsEmail = 'kds1@example.com';

    const cashierDb = testEnv.authenticatedContext(cashierUid, { email: cashierEmail, email_verified: true }).firestore();
    const managerDb = testEnv.authenticatedContext(managerUid, { email: managerEmail, email_verified: true }).firestore();
    const kdsDb = testEnv.authenticatedContext(kdsUid, { email: kdsEmail, email_verified: true }).firestore();

    // Owner issues 3 invites
    await assertSucceeds(
      setDoc(doc(owner, 'stores', STORE_ID, 'staff_invites', 'INV_CASH1'), {
        inviteId: 'INV_CASH1',
        storeId: STORE_ID,
        ownerId: OWNER_UID,
        emailLower: cashierEmail,
        displayName: 'كاشير صباحي',
        role: 'cashier',
        branchId: 'b1',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(owner, 'stores', STORE_ID, 'staff_invites', 'INV_MGR1'), {
        inviteId: 'INV_MGR1',
        storeId: STORE_ID,
        ownerId: OWNER_UID,
        emailLower: managerEmail,
        displayName: 'مدير الفرع',
        role: 'manager',
        branchId: 'b1',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(owner, 'stores', STORE_ID, 'staff_invites', 'INV_KDS1'), {
        inviteId: 'INV_KDS1',
        storeId: STORE_ID,
        ownerId: OWNER_UID,
        emailLower: kdsEmail,
        displayName: 'شاشة المطبخ',
        role: 'kds',
        branchId: 'b1',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Wrong user cannot read or claim cashier invite
    await assertFails(getDoc(doc(otherDb(), 'stores', STORE_ID, 'staff_invites', 'INV_CASH1')));
    await assertFails(
      setDoc(doc(otherDb(), 'stores', STORE_ID, 'staff', OTHER_UID), {
        uid: OTHER_UID,
        storeId: STORE_ID,
        ownerId: OWNER_UID,
        emailLower: 'other@example.com',
        displayName: 'متسلل',
        role: 'cashier',
        branchId: 'b1',
        inviteCode: 'INV_CASH1',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Cashier cannot escalate role to 'manager' during self-claim
    await assertFails(
      setDoc(doc(cashierDb, 'stores', STORE_ID, 'staff', cashierUid), {
        uid: cashierUid,
        storeId: STORE_ID,
        ownerId: OWNER_UID,
        emailLower: cashierEmail,
        displayName: 'كاشير صباحي',
        role: 'manager',
        branchId: 'b1',
        inviteCode: 'INV_CASH1',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Legitimate claims succeed
    await assertSucceeds(
      setDoc(doc(cashierDb, 'stores', STORE_ID, 'staff', cashierUid), {
        uid: cashierUid,
        storeId: STORE_ID,
        ownerId: OWNER_UID,
        emailLower: cashierEmail,
        displayName: 'كاشير صباحي',
        role: 'cashier',
        branchId: 'b1',
        inviteCode: 'INV_CASH1',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(managerDb, 'stores', STORE_ID, 'staff', managerUid), {
        uid: managerUid,
        storeId: STORE_ID,
        ownerId: OWNER_UID,
        emailLower: managerEmail,
        displayName: 'مدير الفرع',
        role: 'manager',
        branchId: 'b1',
        inviteCode: 'INV_MGR1',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await assertSucceeds(
      setDoc(doc(kdsDb, 'stores', STORE_ID, 'staff', kdsUid), {
        uid: kdsUid,
        storeId: STORE_ID,
        ownerId: OWNER_UID,
        emailLower: kdsEmail,
        displayName: 'شاشة المطبخ',
        role: 'kds',
        branchId: 'b1',
        inviteCode: 'INV_KDS1',
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );

    // Cashier creates order -> succeeds; tries partial refund or full refund -> fails
    await assertSucceeds(setDoc(doc(cashierDb, 'stores', STORE_ID, 'orders', 'ord1001'), orderEvent()));
    await assertFails(
      updateDoc(doc(cashierDb, 'stores', STORE_ID, 'orders', 'ord1001'), {
        status: 'refunded',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(cashierDb, 'stores', STORE_ID, 'orders', 'ord1001'), {
        partialRefundAmount: 20,
        updatedAt: serverTimestamp(),
      })
    );

    // Manager can apply partial refund
    await assertSucceeds(
      updateDoc(doc(managerDb, 'stores', STORE_ID, 'orders', 'ord1001'), {
        netTotal: 94,
        partialRefundAmount: 20,
        updatedAt: serverTimestamp(),
      })
    );

    // KDS can read orders but cannot create orders or read accounting collections
    await assertSucceeds(getDoc(doc(kdsDb, 'stores', STORE_ID, 'orders', 'ord1001')));
    await assertFails(
      setDoc(doc(kdsDb, 'stores', STORE_ID, 'orders', 'ordKdsFail'), {
        ...orderEvent(),
        orderId: 'ordKdsFail',
      })
    );
    await assertFails(
      getDocs(
        query(collection(kdsDb, 'stores', STORE_ID, 'daily_summaries'), where('ownerId', '==', OWNER_UID))
      )
    );
    await assertFails(
      getDocs(
        query(collection(kdsDb, 'stores', STORE_ID, 'z_reports'), where('ownerId', '==', OWNER_UID))
      )
    );

    // AUDIT H-01: a cashier token may not re-pay, re-price or re-collect a printed invoice.
    await assertSucceeds(
      updateDoc(doc(cashierDb, 'stores', STORE_ID, 'orders', 'ord1001'), {
        status: 'pending',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(cashierDb, 'stores', STORE_ID, 'orders', 'ord1001'), {
        paymentMethod: 'card',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(cashierDb, 'stores', STORE_ID, 'orders', 'ord1001'), {
        cashCollected: 0,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(cashierDb, 'stores', STORE_ID, 'orders', 'ord1001'), {
        exchangeAdditionalCash: 900,
        updatedAt: serverTimestamp(),
      })
    );

    // AUDIT 3.12 + H-02: a brand-new day starts zeroed, then only owner/manager can move money.
    const summary = () => ({
      ownerId: OWNER_UID,
      storeId: STORE_ID,
      dateKey: '2026-11-27',
      branchName: 'الفرع الرئيسي',
      totalSales: 0,
      cashSales: 0,
      cardSales: 0,
      walletSales: 0,
      creditSales: 0,
      expensesTotal: 0,
      refundsTotal: 0,
      ordersCount: 0,
      refundsCount: 0,
      lastOrderNumber: '',
      lastEventAtIso: '2026-11-27T10:00:00.000Z',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await assertSucceeds(
      setDoc(doc(owner, 'stores', STORE_ID, 'daily_summaries', '2026-11-27'), summary())
    );
    await assertSucceeds(
      updateDoc(doc(managerDb, 'stores', STORE_ID, 'daily_summaries', '2026-11-27'), {
        totalSales: 120,
        cashSales: 120,
        ordersCount: 1,
        lastOrderNumber: 'HSB-1001',
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(
      updateDoc(doc(cashierDb, 'stores', STORE_ID, 'daily_summaries', '2026-11-27'), {
        totalSales: 9999,
        cashSales: 9999,
        updatedAt: serverTimestamp(),
      })
    );

    // Owner revokes cashier -> cashier loses order read immediately
    await assertSucceeds(
      updateDoc(doc(owner, 'stores', STORE_ID, 'staff', cashierUid), {
        active: false,
        updatedAt: serverTimestamp(),
      })
    );
    await assertFails(getDoc(doc(cashierDb, 'stores', STORE_ID, 'orders', 'ord1001')));
  });

  // --- AUDIT H-03/H-04: forged money shapes are rejected before they reach the ledger ---
  await test('an invoice cannot bill money that was never collected', async () => {
    const owner = ownerDb();
    await assertSucceeds(setDoc(doc(owner, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertFails(
      setDoc(doc(owner, 'stores', STORE_ID, 'orders', 'ordEmpty'), {
        ...orderEvent(),
        orderId: 'ordEmpty',
        cashCollected: 0,
      })
    );
    // Split tenders: cashCollected + cardCollected = total (overrides cashCollected from orderEvent)
    await assertSucceeds(
      setDoc(doc(owner, 'stores', STORE_ID, 'orders', 'ordSplit'), {
        ...orderEvent(),
        orderId: 'ordSplit',
        paymentMethod: 'split',
        cashCollected: 50,
        cardCollected: 64,
      })
    );
    // The tenders may not add up to more than the invoice was for either.
    await assertFails(
      setDoc(doc(owner, 'stores', STORE_ID, 'orders', 'ordOver'), {
        ...orderEvent(),
        orderId: 'ordOver',
        cashCollected: 500,
      })
    );
  });

  await test('an exchange price difference is bounded by the invoice total', async () => {
    const owner = ownerDb();
    await assertSucceeds(setDoc(doc(owner, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertFails(
      setDoc(doc(owner, 'stores', STORE_ID, 'orders', 'ordExch'), {
        ...orderEvent(),
        orderId: 'ordExch',
        cashCollected: 114,
        exchangeAdditionalCash: 1000000,
      })
    );
    await assertSucceeds(
      setDoc(doc(owner, 'stores', STORE_ID, 'orders', 'ordExchOk'), {
        ...orderEvent(),
        orderId: 'ordExchOk',
        exchangeAdditionalCash: 5,
      })
    );
  });

  await test('a shift Z-report cannot be closed with an invented drawer variance', async () => {
    const owner = ownerDb();
    await assertSucceeds(setDoc(doc(owner, 'stores', STORE_ID), storeProfile(OWNER_UID)));
    await assertFails(
      setDoc(doc(owner, 'stores', STORE_ID, 'z_reports', 'zrLie'), {
        ...zReportEvent(),
        reportId: 'zrLie',
        actualCashCounted: 100,
        cashDifference: 0,
      })
    );
    await assertFails(
      setDoc(doc(owner, 'stores', STORE_ID, 'z_reports', 'zrNeg'), {
        ...zReportEvent(),
        reportId: 'zrNeg',
        expectedCash: -500,
        actualCashCounted: 0,
        cashDifference: 500,
      })
    );
    // A real shortage still books: actual - expected = difference.
    await assertSucceeds(
      setDoc(doc(owner, 'stores', STORE_ID, 'z_reports', 'zrShort'), {
        ...zReportEvent(),
        reportId: 'zrShort',
        actualCashCounted: 300,
        cashDifference: -14,
      })
    );
  });

  // --- Device activation lookup requires authentication ----------------------------
  await test('device activation records require authentication', async () => {
    const anon = anonDb();
    await assertFails(getDoc(doc(anon, 'device_activations', 'HSB-ABCD-1234')));

    const owner = ownerDb();
    await assertSucceeds(getDoc(doc(owner, 'device_activations', 'HSB-ABCD-1234')));
  });

  // --- Audit S-02: a signed token must not be readable with a signed-in staff session ---
  await test('device activation tokens are admin-only (no license cloning)', async () => {
    const staffDb = testEnv
      .authenticatedContext('staffCashier1', {
        email: 'cashier1@example.com',
        email_verified: true,
      })
      .firestore();
    await assertFails(getDoc(doc(staffDb, 'device_activations', 'HSB-ABCD-1234')));
  });

  await testEnv.cleanup();

  const total = passed + failures.length;
  console.log(`\n${passed}/${total} passed`);
  if (failures.length > 0) {
    console.error(`failed: ${failures.join(', ')}`);
    process.exit(1);
  }
}

void main();
