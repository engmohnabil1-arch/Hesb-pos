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
  doc,
  getDoc,
  getDocFromCache,
  getDocFromServer,
  onSnapshot,
  runTransaction,
  serverTimestamp,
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
export const db = initializeFirestore(
  app,
  {
    ignoreUndefinedProperties: true,
    experimentalAutoDetectLongPolling: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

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

export async function signOutCloud(): Promise<void> {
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
  const docPath = `device_activations/${cleanSerial}`;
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

