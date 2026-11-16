import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  initializeFirestore,
  setLogLevel,
  collection,
  doc,
  getDoc,
  getDocs,
  getDocFromCache,
  getDocFromServer,
  onSnapshot,
  query,
  where,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  Order,
  KdsTicket,
  CafeTable,
  Product,
  Expense,
  ShiftZReport,
  Supplier,
  Employee,
  WholesaleCustomer,
  DeliveryCustomer,
  DeliveryDriver,
  PairedPosDevice,
} from '../types';

// Silence noisy internal WebChannel offline retry logs so POS offline mode stays clean
try {
  setLogLevel('silent');
} catch (_e) {}

const app = initializeApp(firebaseConfig);
const firestoreDatabaseId = (
  firebaseConfig as { firestoreDatabaseId?: string }
).firestoreDatabaseId;

export const db = initializeFirestore(
  app,
  {
    ignoreUndefinedProperties: true,
    experimentalAutoDetectLongPolling: true,
  },
  firestoreDatabaseId
);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export const DRIVE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
] as const;

const driveGoogleProvider = new GoogleAuthProvider();
DRIVE_OAUTH_SCOPES.forEach((scope) => driveGoogleProvider.addScope(scope));
driveGoogleProvider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory OAuth access token cache (never persisted to localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;
let isDriveSigningIn = false;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

function isOfflineOrUnavailableError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = (error as { code?: string })?.code || '';
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore') ||
    msg.includes('network error') ||
    msg.includes('failed to get document because the client is offline')
  );
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  if (!isOfflineOrUnavailableError(error)) {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

// Validate connection on boot as required by Firebase integration guidelines
let connectionTested = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (connectionTested) return true;
  connectionTested = true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      return false;
    }
    // Missing permissions on /test/connection is expected because of default-deny rules; means server responded!
    return true;
  }
}

export async function signInWithGoogleCloud(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export function initDriveAuth(
  onAuthSuccess?: (user: User, accessToken: string) => void,
  onNeedsAuth?: (reason?: string) => void
): () => void {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (!user) {
      cachedDriveAccessToken = null;
      if (onNeedsAuth) onNeedsAuth();
      return;
    }
    if (!isVerifiedOwnerUser(user)) {
      cachedDriveAccessToken = null;
      const attempted = user.email || 'حساب غير معروف';
      try {
        await signOut(auth);
      } catch {}
      if (onNeedsAuth) {
        onNeedsAuth(
          `تم رفض الوصول: الحساب (${attempted}) غير مطابق لحساب المالك الرسمي (${OWNER_ALLOWED_EMAIL}).`
        );
      }
      return;
    }
    if (cachedDriveAccessToken) {
      if (onAuthSuccess) onAuthSuccess(user, cachedDriveAccessToken);
    } else if (!isDriveSigningIn) {
      cachedDriveAccessToken = null;
      if (onNeedsAuth) onNeedsAuth();
    }
  });
}

export async function signInForGoogleDrive(): Promise<{
  user: User;
  accessToken: string;
}> {
  try {
    isDriveSigningIn = true;
    const result = await signInWithPopup(auth, driveGoogleProvider);
    if (!isVerifiedOwnerUser(result.user)) {
      const attempted = result.user.email || 'غير معروف';
      cachedDriveAccessToken = null;
      await signOut(auth);
      throw new Error(
        `مرفوض أمنياً: الحساب (${attempted}) غير مطابق لحساب المالك (${OWNER_ALLOWED_EMAIL}).`
      );
    }
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error(
        'لم يتم استلام إذن Google Drive (Access Token). يرجى الموافقة على صلاحية Google Drive في نافذة تسجيل الدخول.'
      );
    }
    cachedDriveAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedDriveAccessToken };
  } finally {
    isDriveSigningIn = false;
  }
}

export function getCachedDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function clearCachedDriveAccessToken(): void {
  cachedDriveAccessToken = null;
}

export async function signOutCloud(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOut(auth);
}

export { onAuthStateChanged };
export type { User };

export interface WorkspaceCloudPayload {
  orders: Order[];
  kdsTickets: KdsTicket[];
  tables: CafeTable[];
  products: Product[];
  expenses: Expense[];
  zReports: ShiftZReport[];
  suppliers?: Supplier[];
  employees?: Employee[];
  wholesaleCustomers?: WholesaleCustomer[];
  deliveryCustomers?: DeliveryCustomer[];
  drivers?: DeliveryDriver[];
  pairedDevices?: PairedPosDevice[];
  syncSourceRole?: 'cashier' | 'admin';
  lastDeviceSyncIso: string;
}

function sanitizeId(raw: string, maxLen = 64): string {
  const cleaned = (raw || 'main').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : 'main';
}

const STORE_CLOUD_CODE_STORAGE_KEY = 'hisba_store_cloud_code_v1';

export function getActiveStoreCloudCode(fallbackUid?: string): string {
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const fromUrl = urlParams.get('store');
    if (fromUrl && fromUrl.trim().length >= 4) {
      const cleanUrlCode = sanitizeId(fromUrl.trim(), 128);
      localStorage.setItem(STORE_CLOUD_CODE_STORAGE_KEY, cleanUrlCode);
      return cleanUrlCode;
    }
    const saved = localStorage.getItem(STORE_CLOUD_CODE_STORAGE_KEY);
    if (saved && saved.trim().length >= 4) {
      return sanitizeId(saved.trim(), 128);
    }
  } catch (_e) {}
  return sanitizeId(fallbackUid || 'main', 128);
}

export function setActiveStoreCloudCode(code: string | null): string {
  try {
    if (!code || !code.trim()) {
      localStorage.removeItem(STORE_CLOUD_CODE_STORAGE_KEY);
      return '';
    }
    const clean = sanitizeId(code.trim(), 128);
    localStorage.setItem(STORE_CLOUD_CODE_STORAGE_KEY, clean);
    return clean;
  } catch (_e) {
    return '';
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }
  if (typeof value === 'string') {
    if (value.startsWith('data:image/') && value.length > 2000) {
      return '' as unknown as T;
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const cleanedObj: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        cleanedObj[k] = stripUndefinedDeep(v);
      }
    }
    return cleanedObj as T;
  }
  return value;
}

export async function pushWorkspaceToCloud(params: {
  user: User;
  brandName: string;
  branchId: string;
  orders: Order[];
  kdsTickets: KdsTicket[];
  tables: CafeTable[];
  products: Product[];
  expenses: Expense[];
  zReports: ShiftZReport[];
  suppliers?: Supplier[];
  employees?: Employee[];
  wholesaleCustomers?: WholesaleCustomer[];
  deliveryCustomers?: DeliveryCustomer[];
  drivers?: DeliveryDriver[];
  pairedDevices?: PairedPosDevice[];
  syncSourceRole?: 'cashier' | 'admin';
}): Promise<void> {
  const {
    user,
    brandName,
    branchId,
    orders,
    kdsTickets,
    tables,
    products,
    expenses,
    zReports,
    suppliers = [],
    employees = [],
    wholesaleCustomers = [],
    deliveryCustomers = [],
    drivers = [],
    pairedDevices = [],
    syncSourceRole = 'admin',
  } = params;
  const workspaceId = getActiveStoreCloudCode(user.uid);
  const docPath = `workspaces/${workspaceId}`;
  const docRef = doc(db, 'workspaces', workspaceId);

  const safeBrand = (brandName || 'Simple Serve POS').slice(0, 120);
  const safeBranch = sanitizeId(branchId || 'b1', 64);
  const safeEmail = (user.email || 'owner@example.com').slice(0, 254);

  const validOrders = orders.filter((o) => o.status !== 'refunded');
  const totalRevenue = Math.max(0, validOrders.reduce((s, o) => s + (o.total || 0), 0));
  const activeTicketsCount = Math.max(
    0,
    kdsTickets.filter((t) => t.status !== 'delivered').length
  );

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }

  try {
    // [P2] ACID: read + merge + write must be a single runTransaction with
    // rollback. A plain getDoc() -> setDoc()/updateDoc() pair lets two branches
    // or two devices push at the same time and silently overwrite each other's
    // ordersCount / totalRevenue / activeTicketsCount (lost update race).
    await runTransaction(db, async (tx) => {
    let existingSnap;
    try {
      existingSnap = await tx.get(docRef);
    } catch (readErr) {
      if (isOfflineOrUnavailableError(readErr)) {
        try {
          existingSnap = await getDocFromCache(docRef);
        } catch {
          // Offline and no cached copy yet; skip cloud push until connection resumes
          return;
        }
      } else {
        throw readErr;
      }
    }
    if (!existingSnap.exists()) {
      // [P2] An "empty" baseline is only trustworthy when the SERVER answered.
      // While the client is unreachable, tx.get / getDocFromCache / getDocFromServer
      // can all return a phantom "document does not exist" without throwing
      // (reproduced on the emulator), and blindly setting from that phantom REPLACES
      // the real server document — catalog, ownerId, createdAt and counters — when
      // the queued write flushes on reconnect (observed as a 10 -> 1 product wipe).
      // Plain getDoc serves cached data when it has any and otherwise requires the
      // server, so it THROWS when unreachable: skip; the next online push merges.
      try {
        const confirmed = await getDoc(docRef);
        if (confirmed.exists()) existingSnap = confirmed;
      } catch {
        return;
      }
    }

    const existingPayload = existingSnap.exists()
      ? (existingSnap.data()?.syncPayload as WorkspaceCloudPayload | undefined)
      : undefined;

    // SMART SPLIT SYNC (Foodics / Odoo Architecture):
    // When Cashier pushes upward (⬆️), preserve Admin's Master Catalog (products, suppliers, device status)
    // while updating Orders, KDS Tickets, Tables, Expenses, Z-Reports, and Employee Attendance!
    const mergedProducts =
      syncSourceRole === 'cashier' &&
      existingPayload?.products &&
      existingPayload.products.length > 0
        ? existingPayload.products.map((adminProd) => {
            const localProd = products.find((p) => p.id === adminProd.id);
            return localProd
              ? { ...adminProd, stock: localProd.stock }
              : adminProd;
          })
        : products;

    const mergedDevices =
      syncSourceRole === 'cashier' &&
      existingPayload?.pairedDevices &&
      existingPayload.pairedDevices.length > 0
        ? existingPayload.pairedDevices.map((d) => {
            const localDev = pairedDevices.find((ld) => ld.id === d.id);
            return localDev
              ? {
                  ...d,
                  isOnline: true,
                  lastSyncIso: new Date().toISOString(),
                  activeCashierName: localDev.activeCashierName || d.activeCashierName,
                }
              : d;
          })
        : pairedDevices;

    // Keep payload compact, free of undefined values, and well within 1MB Firestore document limit
    const syncPayload: WorkspaceCloudPayload = stripUndefinedDeep({
      orders: orders.slice(0, 80),
      kdsTickets: kdsTickets.slice(0, 40),
      tables: tables.slice(0, 60),
      products: mergedProducts.slice(0, 120),
      expenses: expenses.slice(0, 60),
      zReports: zReports.slice(0, 30),
      suppliers: suppliers.slice(0, 40),
      employees: employees.slice(0, 40),
      wholesaleCustomers: wholesaleCustomers.slice(0, 40),
      deliveryCustomers: deliveryCustomers.slice(0, 60),
      drivers: drivers.slice(0, 30),
      pairedDevices: mergedDevices.slice(0, 25),
      syncSourceRole,
      lastDeviceSyncIso: new Date().toISOString(),
    });

    if (!existingSnap.exists()) {
      tx.set(docRef, {
        ownerId: sanitizeId(user.uid, 128),
        ownerEmail: safeEmail,
        brandName: safeBrand,
        branchId: safeBranch,
        ordersCount: Math.max(0, orders.length),
        totalRevenue,
        activeTicketsCount,
        syncPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      tx.update(docRef, {
        ownerEmail: safeEmail,
        brandName: safeBrand,
        branchId: safeBranch,
        ordersCount: Math.max(0, orders.length),
        totalRevenue,
        activeTicketsCount,
        syncPayload,
        updatedAt: serverTimestamp(),
      });
    }
    });
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export function subscribeToWorkspaceCloud(
  user: User,
  onRemoteUpdate: (payload: WorkspaceCloudPayload, meta: { updatedAtIso: string }) => void,
  onErrorCallback?: (err: string) => void
): () => void {
  const workspaceId = getActiveStoreCloudCode(user.uid);
  const docPath = `workspaces/${workspaceId}`;
  const docRef = doc(db, 'workspaces', workspaceId);

  return onSnapshot(
    docRef,
    (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.data();
      if (data && data.syncPayload) {
        onRemoteUpdate(data.syncPayload as WorkspaceCloudPayload, {
          updatedAtIso: data.syncPayload.lastDeviceSyncIso || new Date().toISOString(),
        });
      }
    },
    (error) => {
      if (isOfflineOrUnavailableError(error)) {
        return;
      }
      if (onErrorCallback) {
        onErrorCallback(error instanceof Error ? error.message : String(error));
      }
      try {
        handleFirestoreError(error, OperationType.GET, docPath);
      } catch {
        // Logged in handleFirestoreError
      }
    }
  );
}

export interface CloudDeviceActivationResult {
  found: boolean;
  revoked: boolean;
  signedToken?: string;
  activityCode?: string;
  offline?: boolean;
  error?: string;
}

/**
 * Queries `/device_activations/{deviceSerial}` directly from server (Zero-PII lookup).
 * Returns the Ed25519-signed license token if provisioned, or `revoked: true` if remotely suspended.
 */
export async function fetchCloudDeviceActivation(
  deviceSerial: string
): Promise<CloudDeviceActivationResult> {
  const cleanSerial = (deviceSerial || '').trim().toUpperCase();
  if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleanSerial)) {
    return { found: false, revoked: false, error: 'صيغة سيريال الجهاز غير صالحة' };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { found: false, revoked: false, offline: true, error: 'الجهاز غير متصل بالإنترنت' };
  }
  try {
    const snap = await getDocFromServer(doc(db, 'device_activations', cleanSerial));
    if (!snap.exists()) {
      return { found: false, revoked: false };
    }
    const data = snap.data() as {
      signedToken?: string;
      activityCode?: string;
      revoked?: boolean;
    };
    return {
      found: true,
      revoked: Boolean(data?.revoked),
      signedToken: typeof data?.signedToken === 'string' ? data.signedToken : undefined,
      activityCode: typeof data?.activityCode === 'string' ? data.activityCode : undefined,
    };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      return { found: false, revoked: false, offline: true, error: 'تعذر الوصول للسحابة (أوفلاين)' };
    }
    return {
      found: false,
      revoked: false,
      error: error instanceof Error ? error.message : 'تعذر التحقق السحابي',
    };
  }
}

export const OWNER_ALLOWED_EMAIL = 'engmohnabil1@gmail.com';

export function isVerifiedOwnerUser(user: User | null): boolean {
  if (!user) return false;
  const email = (user.email || '').trim().toLowerCase();
  return email === OWNER_ALLOWED_EMAIL && user.emailVerified === true;
}

export interface OwnerIssuedLicenseRecord {
  licenseId: string;
  ownerId: string;
  deviceSerial: string;
  activityCode: string;
  customerName: string;
  customerPhone: string;
  expiresAt: string;
  signedToken: string;
  revoked: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface OwnerDeviceActivationRecord {
  deviceSerial: string;
  signedToken: string;
  activityCode: string;
  revoked: boolean;
  updatedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

function toTimestampMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

/**
 * Publishes or updates a verified Ed25519-signed license token to Firestore
 * (`/device_activations/{deviceSerial}` + `/issued_licenses/{licenseId}`).
 * Strictly verifies owner identity & matches `firestore.rules` field allowlists.
 */
export async function publishCloudLicenseForOwner(params: {
  user: User;
  deviceSerial: string;
  activityCode: string;
  signedToken: string;
  customerName: string;
  customerPhone: string;
  expiresAt: string;
  licenseId?: string;
}): Promise<{ licenseId: string; deviceSerial: string }> {
  const { user } = params;
  if (!isVerifiedOwnerUser(user)) {
    throw new Error('غير مصرح: الحساب غير مطابق لهوية المالك الموثق.');
  }

  const cleanSerial = params.deviceSerial.trim().toUpperCase();
  if (!/^HSB-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(cleanSerial)) {
    throw new Error('سيريال الجهاز غير صالح (المتوقع: HSB-XXXX-XXXX).');
  }

  const cleanAct = params.activityCode.trim().toUpperCase();
  if (!/^(RST|CAF|SWT|MIL|MKT|FAS|GYM|ELC|BKS|PRF|VEG|SLN)$/.test(cleanAct)) {
    throw new Error(`كود القطاع غير مدعوم (${cleanAct}).`);
  }

  const cleanToken = params.signedToken.trim();
  if (cleanToken.length < 40 || cleanToken.length > 1500) {
    throw new Error('طول توكن الترخيص الموقّع خارج النطاق المسموح.');
  }

  const rawId =
    params.licenseId && /^[a-zA-Z0-9_\-]{4,64}$/.test(params.licenseId.trim())
      ? params.licenseId.trim()
      : `LIC_${cleanSerial.replace(/[^A-Z0-9]/g, '')}_${cleanAct}`;
  const cleanLicenseId = rawId.slice(0, 64);
  const safeCustomerName = (params.customerName || 'عميل حِسبة').trim().slice(0, 120) || 'عميل حِسبة';
  const safeCustomerPhone = (params.customerPhone || 'غير مسجل').trim().slice(0, 40) || 'غير مسجل';
  const safeExpiresAt = (params.expiresAt || 'LIFETIME').trim().slice(0, 32) || 'LIFETIME';
  const uid = sanitizeId(user.uid, 128);

  const actRef = doc(db, 'device_activations', cleanSerial);
  const licRef = doc(db, 'issued_licenses', cleanLicenseId);

  try {
    await runTransaction(db, async (tx) => {
      const [actSnap, licSnap] = await Promise.all([tx.get(actRef), tx.get(licRef)]);

      if (!actSnap.exists()) {
        tx.set(actRef, {
          deviceSerial: cleanSerial,
          signedToken: cleanToken,
          activityCode: cleanAct,
          revoked: false,
          updatedBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(actRef, {
          signedToken: cleanToken,
          activityCode: cleanAct,
          revoked: false,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
      }

      if (!licSnap.exists()) {
        tx.set(licRef, {
          licenseId: cleanLicenseId,
          ownerId: uid,
          deviceSerial: cleanSerial,
          activityCode: cleanAct,
          customerName: safeCustomerName,
          customerPhone: safeCustomerPhone,
          expiresAt: safeExpiresAt,
          signedToken: cleanToken,
          revoked: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(licRef, {
          deviceSerial: cleanSerial,
          activityCode: cleanAct,
          customerName: safeCustomerName,
          customerPhone: safeCustomerPhone,
          expiresAt: safeExpiresAt,
          signedToken: cleanToken,
          revoked: false,
          updatedAt: serverTimestamp(),
        });
      }
    });

    return { licenseId: cleanLicenseId, deviceSerial: cleanSerial };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `device_activations/${cleanSerial}`);
  }
}

/**
 * Remote Kill Switch: revokes or restores a device license across both
 * `/device_activations/{deviceSerial}` and `/issued_licenses/{licenseId}`.
 */
export async function setCloudLicenseRevokedForOwner(params: {
  user: User;
  deviceSerial: string;
  licenseId?: string;
  revoked: boolean;
}): Promise<void> {
  const { user, revoked } = params;
  if (!isVerifiedOwnerUser(user)) {
    throw new Error('غير مصرح بهذه العملية.');
  }

  const cleanSerial = params.deviceSerial.trim().toUpperCase();
  const actRef = doc(db, 'device_activations', cleanSerial);
  const licRef =
    params.licenseId && /^[a-zA-Z0-9_\-]{4,64}$/.test(params.licenseId)
      ? doc(db, 'issued_licenses', params.licenseId)
      : null;

  try {
    await runTransaction(db, async (tx) => {
      const actSnap = await tx.get(actRef);
      const licSnap = licRef ? await tx.get(licRef) : null;

      if (actSnap.exists()) {
        tx.update(actRef, {
          revoked: Boolean(revoked),
          updatedBy: sanitizeId(user.uid, 128),
          updatedAt: serverTimestamp(),
        });
      }
      if (licRef && licSnap && licSnap.exists()) {
        tx.update(licRef, {
          revoked: Boolean(revoked),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `device_activations/${cleanSerial}`);
  }
}

export async function listOwnerIssuedLicenses(
  user: User
): Promise<OwnerIssuedLicenseRecord[]> {
  if (!isVerifiedOwnerUser(user)) {
    throw new Error('غير مصرح بعرض سجل التراخيص.');
  }
  const uid = sanitizeId(user.uid, 128);
  try {
    const q = query(collection(db, 'issued_licenses'), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    const items: OwnerIssuedLicenseRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        licenseId: String(data.licenseId || d.id),
        ownerId: String(data.ownerId || uid),
        deviceSerial: String(data.deviceSerial || ''),
        activityCode: String(data.activityCode || 'RST'),
        customerName: String(data.customerName || 'عميل حِسبة'),
        customerPhone: String(data.customerPhone || ''),
        expiresAt: String(data.expiresAt || 'LIFETIME'),
        signedToken: String(data.signedToken || ''),
        revoked: Boolean(data.revoked),
        createdAtMs: toTimestampMs(data.createdAt),
        updatedAtMs: toTimestampMs(data.updatedAt),
      };
    });
    return items.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'issued_licenses');
  }
}

export async function listOwnerDeviceActivations(
  user: User
): Promise<OwnerDeviceActivationRecord[]> {
  if (!isVerifiedOwnerUser(user)) {
    throw new Error('غير مصرح بعرض أجهزة التفعيل.');
  }
  const uid = sanitizeId(user.uid, 128);
  try {
    const q = query(collection(db, 'device_activations'), where('updatedBy', '==', uid));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          deviceSerial: String(data.deviceSerial || d.id),
          signedToken: String(data.signedToken || ''),
          activityCode: String(data.activityCode || 'RST'),
          revoked: Boolean(data.revoked),
          updatedBy: String(data.updatedBy || uid),
          createdAtMs: toTimestampMs(data.createdAt),
          updatedAtMs: toTimestampMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'device_activations');
  }
}


