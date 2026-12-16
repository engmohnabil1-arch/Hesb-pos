import { initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check';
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
  deleteDoc,
  getDoc,
  getDocs,
  getDocFromCache,
  getDocFromServer,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  runTransaction,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import type { QueryDocumentSnapshot, QuerySnapshot } from 'firebase/firestore';
import { collectSectorHubsSnapshot } from './sectorHubSync';
import {
  getEffectiveOrderTotal,
  getOrderCardCollection,
  getOrderCashCollection,
  getOrderCreditReceivable,
  getOrderWalletCollection,
  isOrderCountableSale,
} from './accountingEngine';
import { addMoney, roundMoney } from './money';
// SYNC (audit C-02): product stock is merged through the movement ledger, not by newest-wins.
import { mergeStockLedgerRecords } from '../shared/stockLedgerMerge';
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
  AuditLogEntry,
  StoreDailySummary,
  StoreDeviceHeartbeat,
  StoreRealtimeFeedState,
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

// App Check is opt-in: it starts working as soon as `recaptchaSiteKey` in
// firebase-applet-config.json holds a reCAPTCHA v3 site key. Enforcement is a
// per-service switch in the Firebase console, so an empty key keeps local builds,
// offline POS terminals and CI working exactly as before.
const appCheckSiteKey = String(
  (firebaseConfig as { recaptchaSiteKey?: string }).recaptchaSiteKey || ''
).trim();
const isAppCheckEnabled = appCheckSiteKey.length > 0;
if (isAppCheckEnabled) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaV3Provider(appCheckSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    console.warn('App Check could not be initialised:', error);
  }
}

const googleProvider = new GoogleAuthProvider();

export const DRIVE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
] as const;

const driveGoogleProvider = new GoogleAuthProvider();
DRIVE_OAUTH_SCOPES.forEach((scope) => driveGoogleProvider.addScope(scope));
driveGoogleProvider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory OAuth access token cache (never persisted to localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;
let cachedDriveAccessTokenExpiresAtMs: number | null = null;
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

// SECURITY (audit H): Non-admin browsers receive PERMISSION_DENIED on /device_activations/{serial}
// under hardened rules (S-02). Surface that explicitly so callers never treat it as not_found.
function isPermissionDeniedError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  const code = String((error as { code?: string })?.code || '').toLowerCase();
  return (
    code === 'permission-denied' ||
    code === 'permission_denied' ||
    msg.includes('permission-denied') ||
    msg.includes('permission_denied') ||
    msg.includes('missing or insufficient permissions')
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

const DEFAULT_CLOUD_ORIGIN =
  'https://ais-pre-fw4jzyyu2vlmtlgfoaofml-229341283976.europe-west3.run.app';

export interface AuthOriginCompatibility {
  supported: boolean;
  reason: 'ok' | 'file_protocol' | 'non_http_protocol' | 'private_lan_ip';
  protocol: string;
  hostname: string;
  liveCloudOrigin: string;
}

export function resolveLiveCloudOrigin(): string {
  if (typeof window === 'undefined') return DEFAULT_CLOUD_ORIGIN;
  const win = window as unknown as {
    __HESBA_SHARED_ORIGIN__?: string;
    __HESBA_API_ORIGIN__?: string;
  };
  const origin = window.location.origin || '';
  if (origin && /^https?:\/\//i.test(origin)) {
    return origin.includes('//ais-dev-')
      ? origin.replace('//ais-dev-', '//ais-pre-')
      : origin;
  }
  if (win.__HESBA_SHARED_ORIGIN__ && /^https?:\/\//i.test(win.__HESBA_SHARED_ORIGIN__)) {
    return win.__HESBA_SHARED_ORIGIN__;
  }
  if (win.__HESBA_API_ORIGIN__ && /^https?:\/\//i.test(win.__HESBA_API_ORIGIN__)) {
    return win.__HESBA_API_ORIGIN__.replace('//ais-dev-', '//ais-pre-');
  }
  return DEFAULT_CLOUD_ORIGIN;
}

export function getAuthOriginCompatibility(): AuthOriginCompatibility {
  const liveCloudOrigin = resolveLiveCloudOrigin();
  if (typeof window === 'undefined') {
    return {
      supported: true,
      reason: 'ok',
      protocol: 'https:',
      hostname: '',
      liveCloudOrigin,
    };
  }
  const protocol = String(window.location.protocol || '').toLowerCase();
  const hostname = String(window.location.hostname || '').toLowerCase();

  if (protocol === 'file:') {
    return {
      supported: false,
      reason: 'file_protocol',
      protocol,
      hostname,
      liveCloudOrigin,
    };
  }
  if (!protocol.startsWith('http')) {
    return {
      supported: false,
      reason: 'non_http_protocol',
      protocol,
      hostname,
      liveCloudOrigin,
    };
  }
  const isPrivateIpv4 = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(hostname);
  if (isPrivateIpv4) {
    return {
      supported: false,
      reason: 'private_lan_ip',
      protocol,
      hostname,
      liveCloudOrigin,
    };
  }
  return {
    supported: true,
    reason: 'ok',
    protocol,
    hostname,
    liveCloudOrigin,
  };
}

export function formatFirebaseAuthErrorAr(error: unknown): string {
  const rawCode = String((error as { code?: string })?.code || '');
  const rawMsg = error instanceof Error ? error.message : String(error || '');
  const codeMatch = rawMsg.match(/auth\/[a-z0-9-]+/i);
  const code = (rawCode || codeMatch?.[0] || '').toLowerCase();

  if (code === 'auth/unauthorized-domain') {
    const compat = getAuthOriginCompatibility();
    if (compat.reason === 'file_protocol' || compat.reason === 'non_http_protocol') {
      return 'لا يمكن ربط حساب Google مباشرة من ملف التشغيل المحلي المعزول (file://) وفق قيود أمان Google. افتح النسخة السحابية على المتصفح من الزر أدناه لإتمام الربط والمزامنة، بينما يعمل العمل والنسخ الاحتياطي أوفلاين هنا بشكل كامل.';
    }
    if (compat.reason === 'private_lan_ip') {
      return `لا تسمح خدمة Google بتسجيل الدخول من عنوان شبكة محلية (${compat.hostname}). افتح النسخة السحابية عبر الرابط الرسمي لإتمام ربط الحساب.`;
    }
    const hostLabel =
      compat.hostname ||
      (typeof window !== 'undefined' ? window.location.host : '') ||
      'النطاق الحالي';
    return `النطاق الحالي (${hostLabel}) غير مضاف بعد في قائمة النطاقات المصرّح بها داخل إعدادات Firebase Authentication — أضفه في لوحة Firebase أو افتح الرابط السحابي الرسمي أدناه.`;
  }

  if (code === 'auth/popup-blocked') {
    return 'قام المتصفح بحظر نافذة تسجيل الدخول المنبثقة. اسمح بالنوافذ المنبثقة لهذا الموقع ثم أعد المحاولة.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام ربط الحساب. يمكنك إعادة المحاولة في أي وقت.';
  }
  if (code === 'auth/network-request-failed') {
    return 'تعذر الاتصال بخوادم Google لعدم توفر إنترنت مستقر. يظل النظام يعمل محلياً أوفلاين دون أي تأثير.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'خدمة تسجيل الدخول بحساب Google غير مفعلة في إعدادات مشروع Firebase.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'هذا البريد مسجل بالفعل بطريقة دخول مختلفة في المنظومة.';
  }
  if (rawMsg && !rawMsg.includes('Firebase: Error')) {
    return rawMsg;
  }
  return 'تعذر إتمام تسجيل الدخول السحابي عبر Google حالياً. تأكد من تشغيل النسخة عبر رابط متصفح معتمد واتصال إنترنت مستقر.';
}

export async function signInWithGoogleCloud(): Promise<User> {
  const compat = getAuthOriginCompatibility();
  if (!compat.supported) {
    const err = new Error(
      formatFirebaseAuthErrorAr({ code: 'auth/unauthorized-domain' })
    ) as Error & { code?: string };
    err.code = 'auth/unauthorized-domain';
    throw err;
  }
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return result.user;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    const wrapped = new Error(formatFirebaseAuthErrorAr(error)) as Error & {
      code?: string;
    };
    if (code) wrapped.code = code;
    throw wrapped;
  }
}

export function initDriveAuth(
  onAuthSuccess?: (user: User, accessToken: string) => void,
  onNeedsAuth?: (reason?: string) => void,
  onOwnerSessionWithoutDrive?: (user: User) => void
): () => void {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (!user) {
      cachedDriveAccessToken = null;
      cachedDriveAccessTokenExpiresAtMs = null;
      if (onNeedsAuth) onNeedsAuth();
      return;
    }
    if (!isVerifiedOwnerUser(user)) {
      cachedDriveAccessToken = null;
      cachedDriveAccessTokenExpiresAtMs = null;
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
    if (cachedDriveAccessToken && isDriveAccessTokenLikelyValid()) {
      if (onAuthSuccess) onAuthSuccess(user, cachedDriveAccessToken);
    } else if (!isDriveSigningIn) {
      cachedDriveAccessToken = null;
      cachedDriveAccessTokenExpiresAtMs = null;
      if (onOwnerSessionWithoutDrive) {
        onOwnerSessionWithoutDrive(user);
      } else if (onNeedsAuth) {
        onNeedsAuth();
      }
    }
  });
}

async function verifyDriveTokenScopes(accessToken: string): Promise<{
  expiresInSec: number;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const res = await fetch(
      `https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${encodeURIComponent(
        accessToken
      )}`,
      { signal: controller.signal }
    );
    if (res.status === 400 || res.status === 401) {
      throw new Error(
        'توكن Google Drive المستلم غير صالح أو منتهي الصلاحية. يرجى إعادة تسجيل الدخول.'
      );
    }
    if (!res.ok) {
      return { expiresInSec: 3000 };
    }
    const info = (await res.json()) as {
      scope?: string;
      expires_in?: string | number;
    };
    const grantedScopes = String(info.scope || '')
      .split(/\s+/)
      .filter(Boolean);
    const hasDriveScope =
      grantedScopes.includes('https://www.googleapis.com/auth/drive.file') ||
      grantedScopes.includes('https://www.googleapis.com/auth/drive');
    if (grantedScopes.length > 0 && !hasDriveScope) {
      throw new Error(
        'تم تسجيل الدخول بحساب جوجل بدون تفعيل صلاحية Google Drive في نافذة جوجل. يرجى إعادة تسجيل الدخول ووضع علامة ✓ أمام إذن Google Drive.'
      );
    }
    const parsedExp = Number(info.expires_in);
    return {
      expiresInSec:
        Number.isFinite(parsedExp) && parsedExp > 0 ? parsedExp : 3000,
    };
  } catch (err) {
    if (err instanceof Error && err.name !== 'AbortError') {
      throw err;
    }
    return { expiresInSec: 3000 };
  } finally {
    clearTimeout(timeout);
  }
}

export async function signInForGoogleDrive(options?: {
  forceConsent?: boolean;
}): Promise<{
  user: User;
  accessToken: string;
}> {
  const compat = getAuthOriginCompatibility();
  if (!compat.supported) {
    const err = new Error(
      formatFirebaseAuthErrorAr({ code: 'auth/unauthorized-domain' })
    ) as Error & { code?: string };
    err.code = 'auth/unauthorized-domain';
    throw err;
  }
  try {
    isDriveSigningIn = true;
    const provider = options?.forceConsent
      ? (() => {
          const p = new GoogleAuthProvider();
          DRIVE_OAUTH_SCOPES.forEach((scope) => p.addScope(scope));
          p.setCustomParameters({ prompt: 'consent select_account' });
          return p;
        })()
      : driveGoogleProvider;

    const result = await signInWithPopup(auth, provider);
    if (!isVerifiedOwnerUser(result.user)) {
      const attempted = result.user.email || 'غير معروف';
      cachedDriveAccessToken = null;
      cachedDriveAccessTokenExpiresAtMs = null;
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
    const tokenInfo = await verifyDriveTokenScopes(credential.accessToken);
    cachedDriveAccessToken = credential.accessToken;
    cachedDriveAccessTokenExpiresAtMs =
      Date.now() + Math.max(60, tokenInfo.expiresInSec - 120) * 1000;
    return { user: result.user, accessToken: cachedDriveAccessToken };
  } catch (error) {
    const msg = formatFirebaseAuthErrorAr(error);
    const wrapped = new Error(msg) as Error & { code?: string };
    const code = (error as { code?: string })?.code;
    if (code) wrapped.code = code;
    throw wrapped;
  } finally {
    isDriveSigningIn = false;
  }
}

export function isDriveAccessTokenLikelyValid(): boolean {
  if (!cachedDriveAccessToken) return false;
  if (!cachedDriveAccessTokenExpiresAtMs) return true;
  return Date.now() < cachedDriveAccessTokenExpiresAtMs;
}

export function getCachedDriveAccessToken(): string | null {
  if (!isDriveAccessTokenLikelyValid()) {
    cachedDriveAccessToken = null;
    cachedDriveAccessTokenExpiresAtMs = null;
    return null;
  }
  return cachedDriveAccessToken;
}

export function clearCachedDriveAccessToken(): void {
  cachedDriveAccessToken = null;
  cachedDriveAccessTokenExpiresAtMs = null;
}

export async function signOutCloud(): Promise<void> {
  cachedDriveAccessToken = null;
  cachedDriveAccessTokenExpiresAtMs = null;
  await signOut(auth);
}

export { onAuthStateChanged };
export type { User };

export interface WorkspaceCloudPayload {
  orders?: Order[];
  kdsTickets: KdsTicket[];
  tables: CafeTable[];
  products: Product[];
  expenses: Expense[];
  zReports?: ShiftZReport[];
  suppliers?: Supplier[];
  employees?: Employee[];
  wholesaleCustomers?: WholesaleCustomer[];
  deliveryCustomers?: DeliveryCustomer[];
  drivers?: DeliveryDriver[];
  pairedDevices?: PairedPosDevice[];
  hubs?: Record<string, unknown>;
  overflowChunkCount?: number;
  overflowVersion?: number;
  chunkedFields?: string[];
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

const FIRESTORE_PARENT_UTF8_BUDGET = 720_000;
const FIRESTORE_CHUNK_UTF8_BUDGET = 320_000;
const FIRESTORE_CHUNK_MAX_ITEMS = 450;

const utf8Encoder = new TextEncoder();
function estimateUtf8Bytes(value: unknown): number {
  try {
    return utf8Encoder.encode(JSON.stringify(value)).length;
  } catch {
    return 0;
  }
}

interface WorkspaceChunkWriteSpec {
  chunkId: string;
  chunkIndex: number;
  version: number;
  collectionName: string;
  items: Array<Record<string, unknown>>;
}

function splitCollectionIntoChunks(
  collectionName: string,
  items: unknown[],
  startIndex: number,
  version: number
): WorkspaceChunkWriteSpec[] {
  const chunks: WorkspaceChunkWriteSpec[] = [];
  let currentBatch: Array<Record<string, unknown>> = [];
  let currentBytes = 128;

  const flushBatch = () => {
    if (currentBatch.length === 0) return;
    const chunkIndex = startIndex + chunks.length;
    chunks.push({
      chunkId: `chunk_${String(chunkIndex).padStart(3, '0')}`,
      chunkIndex,
      version,
      collectionName,
      items: currentBatch,
    });
    currentBatch = [];
    currentBytes = 128;
  };

  for (const rawItem of items) {
    const normalizedItem: Record<string, unknown> =
      rawItem && typeof rawItem === 'object' && !Array.isArray(rawItem)
        ? (rawItem as Record<string, unknown>)
        : { value: rawItem };
    const itemBytes = Math.max(8, estimateUtf8Bytes(normalizedItem));
    if (
      currentBatch.length > 0 &&
      (currentBatch.length >= FIRESTORE_CHUNK_MAX_ITEMS ||
        currentBytes + itemBytes > FIRESTORE_CHUNK_UTF8_BUDGET)
    ) {
      flushBatch();
    }
    currentBatch.push(normalizedItem);
    currentBytes += itemBytes;
  }
  flushBatch();
  return chunks;
}

function splitHubsIntoChunks(
  hubs: Record<string, unknown>,
  startIndex: number,
  version: number
): WorkspaceChunkWriteSpec[] {
  const hubItems: Array<Record<string, unknown>> = [];
  for (const [hubKey, val] of Object.entries(hubs)) {
    const entryBytes = estimateUtf8Bytes({ hubKey, value: val });
    if (Array.isArray(val) && entryBytes > FIRESTORE_CHUNK_UTF8_BUDGET && val.length > 1) {
      const subChunks = splitCollectionIntoChunks(hubKey, val, 0, version);
      const totalSlices = subChunks.length;
      subChunks.forEach((sc, sliceIndex) => {
        hubItems.push({
          hubKey,
          sliceIndex,
          totalSlices,
          itemsSlice: sc.items,
        });
      });
    } else {
      hubItems.push({ hubKey, value: val });
    }
  }
  return splitCollectionIntoChunks('hubs', hubItems, startIndex, version);
}

export function buildShardedWorkspacePayload(
  fullPayload: WorkspaceCloudPayload,
  version: number
): {
  parentPayload: WorkspaceCloudPayload;
  chunks: WorkspaceChunkWriteSpec[];
} {
  // SECURITY (audit C-10/A-12): firestore.rules explicitly rejects `syncPayload` containing
  // `'orders'` or `'zReports'` keys (even empty arrays). Strip them defensively here too.
  const sanitizedInput = { ...fullPayload } as Record<string, unknown>;
  delete sanitizedInput.orders;
  delete sanitizedInput.zReports;
  const cleanFullPayload = sanitizedInput as unknown as WorkspaceCloudPayload;

  if (estimateUtf8Bytes(cleanFullPayload) <= FIRESTORE_PARENT_UTF8_BUDGET) {
    return {
      parentPayload: {
        ...cleanFullPayload,
        overflowChunkCount: 0,
        overflowVersion: 0,
        chunkedFields: [],
      },
      chunks: [],
    };
  }

  const parentPayload: WorkspaceCloudPayload = { ...cleanFullPayload };
  const chunks: WorkspaceChunkWriteSpec[] = [];
  const chunkedFields: string[] = [];

  const shardCandidateArrays: Array<keyof WorkspaceCloudPayload> = [
    'products',
    'deliveryCustomers',
    'expenses',
    'wholesaleCustomers',
    'suppliers',
    'kdsTickets',
    'employees',
    'tables',
    'drivers',
    'pairedDevices',
  ];

  // Offload heaviest collections first until parent document comfortably fits < 720 KB
  const sortedArrayKeys = [...shardCandidateArrays].sort((a, b) => {
    const sa = estimateUtf8Bytes(parentPayload[a]);
    const sb = estimateUtf8Bytes(parentPayload[b]);
    return sb - sa;
  });

  for (const fieldKey of sortedArrayKeys) {
    if (estimateUtf8Bytes(parentPayload) <= FIRESTORE_PARENT_UTF8_BUDGET) break;
    const arr = parentPayload[fieldKey];
    if (!Array.isArray(arr) || arr.length === 0) continue;
    const fieldChunks = splitCollectionIntoChunks(
      String(fieldKey),
      arr,
      chunks.length,
      version
    );
    chunks.push(...fieldChunks);
    chunkedFields.push(String(fieldKey));
    (parentPayload as unknown as Record<string, unknown>)[String(fieldKey)] = [];
  }

  if (
    estimateUtf8Bytes(parentPayload) > FIRESTORE_PARENT_UTF8_BUDGET &&
    parentPayload.hubs &&
    Object.keys(parentPayload.hubs).length > 0
  ) {
    const hubChunks = splitHubsIntoChunks(parentPayload.hubs, chunks.length, version);
    chunks.push(...hubChunks);
    chunkedFields.push('hubs');
    parentPayload.hubs = {};
  }

  parentPayload.overflowChunkCount = chunks.length;
  parentPayload.overflowVersion = chunks.length > 0 ? version : 0;
  parentPayload.chunkedFields = chunkedFields;

  return { parentPayload, chunks };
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
  hubs?: Record<string, unknown>;
  syncSourceRole?: 'cashier' | 'admin';
  deletedIds?: Partial<
    Record<'orders' | 'products' | 'customCategories' | 'recipes' | 'expenses', Set<string> | string[]>
  >;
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
    hubs,
    syncSourceRole = 'admin',
    deletedIds,
  } = params;
  const workspaceId = getActiveStoreCloudCode(user.uid);
  const docPath = `workspaces/${workspaceId}`;
  const docRef = doc(db, 'workspaces', workspaceId);

  const safeBrand = (brandName || 'Simple Serve POS').slice(0, 120);
  const safeBranch = sanitizeId(branchId || 'b1', 64);
  const safeEmail = (user.email || 'owner@example.com').slice(0, 254);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return;
  }

  const effectiveHubs = hubs ?? collectSectorHubsSnapshot();
  const cleanOwnerId = sanitizeId(user.uid, 128);
  let previousChunkCount = 0;
  let writtenChunkCount = 0;

  try {
    // [P2] ACID transaction read + merge + write (with complete datasets and native chunking if > 720 KB).
    await runTransaction(db, async (tx) => {
      let existingSnap;
      try {
        existingSnap = await tx.get(docRef);
      } catch (readErr) {
        if (isOfflineOrUnavailableError(readErr)) {
          try {
            existingSnap = await getDocFromCache(docRef);
          } catch {
            return;
          }
        } else {
          throw readErr;
        }
      }
      if (!existingSnap.exists()) {
        try {
          const confirmed = await getDoc(docRef);
          if (confirmed.exists()) existingSnap = confirmed;
        } catch {
          return;
        }
      }

      let existingPayload = existingSnap.exists()
        ? (existingSnap.data()?.syncPayload as WorkspaceCloudPayload | undefined)
        : undefined;

      // Reassemble previous sharded payload for ALL roles so existing records (orders, Z-reports, expenses, catalog) are never truncated
      if (
        existingPayload &&
        Number(existingPayload.overflowChunkCount || 0) > 0 &&
        existingPayload.overflowVersion
      ) {
        try {
          const qChunks = query(
            collection(db, 'workspaces', workspaceId, 'chunks'),
            where('ownerId', '==', existingSnap.data()?.ownerId || cleanOwnerId)
          );
          const chunkSnap = await getDocs(qChunks);
          const matchingDocs = chunkSnap.docs
            .map((d) => d.data())
            .filter((cd) => Number(cd.version) === Number(existingPayload?.overflowVersion))
            .sort((a, b) => Number(a.chunkIndex || 0) - Number(b.chunkIndex || 0));
          const chunkedFields = Array.isArray(existingPayload.chunkedFields)
            ? existingPayload.chunkedFields
            : [];
          const rebuilt = { ...existingPayload } as WorkspaceCloudPayload;
          for (const fieldName of chunkedFields) {
            if (fieldName === 'hubs') {
              rebuilt.hubs = {};
            } else {
              (rebuilt as unknown as Record<string, unknown>)[fieldName] = [];
            }
          }
          const slicedHubBuckets: Record<
            string,
            Array<{ sliceIndex: number; items: unknown[] }>
          > = {};
          for (const cd of matchingDocs) {
            const colName = String(cd.collectionName || '');
            const items = Array.isArray(cd.items) ? cd.items : [];
            if (colName === 'hubs') {
              const targetHubs = (rebuilt.hubs || {}) as Record<string, unknown>;
              for (const entry of items as Array<Record<string, unknown>>) {
                const hubKey = typeof entry.hubKey === 'string' ? entry.hubKey : '';
                if (!hubKey) continue;
                if (Array.isArray(entry.itemsSlice)) {
                  if (!slicedHubBuckets[hubKey]) slicedHubBuckets[hubKey] = [];
                  slicedHubBuckets[hubKey].push({
                    sliceIndex: Number(entry.sliceIndex || 0),
                    items: entry.itemsSlice,
                  });
                } else if ('value' in entry) {
                  targetHubs[hubKey] = entry.value;
                }
              }
              rebuilt.hubs = targetHubs;
            } else if (colName) {
              const prevArr = (rebuilt as unknown as Record<string, unknown>)[colName];
              (rebuilt as unknown as Record<string, unknown>)[colName] = Array.isArray(prevArr)
                ? [...prevArr, ...items]
                : [...items];
            }
          }
          for (const [hubKey, slices] of Object.entries(slicedHubBuckets)) {
            slices.sort((a, b) => a.sliceIndex - b.sliceIndex);
            rebuilt.hubs = rebuilt.hubs || {};
            rebuilt.hubs[hubKey] = slices.flatMap((s) => s.items);
          }
          existingPayload = rebuilt;
        } catch {
          // fallback to parent fields if chunk read fails
        }
      }

      previousChunkCount = Number(existingPayload?.overflowChunkCount || 0);

      const toDeadSet = (raw?: Set<string> | string[]): Set<string> | undefined => {
        if (!raw) return undefined;
        return raw instanceof Set ? raw : new Set(raw);
      };
      const deadOrders = toDeadSet(deletedIds?.orders);
      const deadProducts = toDeadSet(deletedIds?.products);
      const deadExpenses = toDeadSet(deletedIds?.expenses);

      const mergeByIdPreferredLocal = <T extends { id?: string }>(
        localArr: T[],
        cloudArr: unknown,
        dead?: Set<string>
      ): T[] => {
        const byId = new Map<string, T>();
        for (const item of localArr) {
          if (item && typeof item === 'object' && typeof item.id === 'string') {
            if (!dead || !dead.has(item.id)) {
              byId.set(item.id, item);
            }
          }
        }
        if (Array.isArray(cloudArr)) {
          for (const item of cloudArr as T[]) {
            if (
              item &&
              typeof item === 'object' &&
              typeof item.id === 'string' &&
              !byId.has(item.id) &&
              !(dead && dead.has(item.id))
            ) {
              byId.set(item.id, item);
            }
          }
        }
        return Array.from(byId.values());
      };


      const mergedOrders = mergeByIdPreferredLocal(orders, existingPayload?.orders, deadOrders);
      const mergedKdsTickets = mergeByIdPreferredLocal(kdsTickets, existingPayload?.kdsTickets);
      const mergedTables = mergeByIdPreferredLocal(tables, existingPayload?.tables);
      const mergedExpenses = mergeByIdPreferredLocal(
        expenses,
        existingPayload?.expenses,
        deadExpenses
      );

      const mergedSuppliers = mergeByIdPreferredLocal(suppliers, existingPayload?.suppliers);
      const mergedEmployees = mergeByIdPreferredLocal(employees, existingPayload?.employees);
      const mergedWholesaleCustomers = mergeByIdPreferredLocal(
        wholesaleCustomers,
        existingPayload?.wholesaleCustomers
      );
      const mergedDeliveryCustomers = mergeByIdPreferredLocal(
        deliveryCustomers,
        existingPayload?.deliveryCustomers
      );
      const mergedDrivers = mergeByIdPreferredLocal(drivers, existingPayload?.drivers);

      // SYNC (audit C-02): a cashier device may not rewrite stock from its own snapshot. It used
      // to wholesale-replace `stock`/`branchStocks` with whatever it last saw, so two cashiers
      // selling from the same shelf made one device's sales vanish from the cloud — the branch
      // balance silently went UP after a good day. Every accepted record is now merged through
      // the movement ledger (same base => add both ledgers, deduplicated by txKey). Only when the
      // two ledgers cannot be reconciled (no ledger, or a divergent base) does it fall back to
      // the previous newest-wins rule, so a cashier never zeroes the owner's figures either.
      const mergeProductKeepingLedger = (localProd: Product, cloudProd: Product): Product => {
        const localWins = mergeByIdPreferredLocal([localProd], [cloudProd])[0] as Product;
        const merged = mergeStockLedgerRecords(localWins, cloudProd) ??
          mergeStockLedgerRecords(cloudProd, localWins);
        return merged ?? localWins;
      };
      const mergedProducts =
        syncSourceRole === 'cashier' &&
        existingPayload?.products &&
        existingPayload.products.length > 0
          ? existingPayload.products
              .filter((p) => !(deadProducts && deadProducts.has(p.id)))
              .map((adminProd) => {
                const localProd = products.find((p) => p.id === adminProd.id);
                return localProd ? mergeProductKeepingLedger(localProd, adminProd) : adminProd;
              })
          : mergeByIdPreferredLocal(products, existingPayload?.products, deadProducts);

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
          : mergeByIdPreferredLocal(pairedDevices, existingPayload?.pairedDevices);

      const mergedValidOrders = mergedOrders.filter((o) => isOrderCountableSale(o));
      const mergedTotalRevenue = roundMoney(
        Math.max(
          0,
          mergedValidOrders.reduce((s, o) => addMoney(s, getEffectiveOrderTotal(o)), 0)
        )
      );
      const mergedActiveTicketsCount = Math.max(
        0,
        mergedKdsTickets.filter((t) => t.status !== 'delivered').length
      );

      // Full uncapped datasets cleaned of undefined values and oversized base64 data URIs.
      // SECURITY (audit C-10/A-12): `orders` and `zReports` are deliberately NOT shipped in this
      // shared snapshot. They already travel to their own owner-scoped collections
      // (`stores/{id}/orders`, `stores/{id}/z_reports`), and keeping a second copy here meant any
      // device holding the workspace document could read the full sales ledger, and any device
      // with a stale in-memory copy could resurrect deleted orders on its next push.
      const fullPayload: WorkspaceCloudPayload = stripUndefinedDeep({
        kdsTickets: mergedKdsTickets,
        tables: mergedTables,
        products: mergedProducts,
        expenses: mergedExpenses,
        suppliers: mergedSuppliers,
        employees: mergedEmployees,
        wholesaleCustomers: mergedWholesaleCustomers,
        deliveryCustomers: mergedDeliveryCustomers,
        drivers: mergedDrivers,
        pairedDevices: mergedDevices,
        hubs: effectiveHubs,
        overflowChunkCount: 0,
        overflowVersion: 0,
        chunkedFields: [],
        syncSourceRole,
        lastDeviceSyncIso: new Date().toISOString(),
      });

      const overflowVersion = Date.now();
      const { parentPayload, chunks } = buildShardedWorkspacePayload(
        fullPayload,
        overflowVersion
      );
      writtenChunkCount = chunks.length;

      // Pre-read any chunk refs before writes (Firestore transaction requirement: all reads before writes)
      const chunkRefs = chunks.map((c) =>
        doc(db, 'workspaces', workspaceId, 'chunks', c.chunkId)
      );
      const chunkExistingSnaps =
        chunkRefs.length > 0
          ? await Promise.all(chunkRefs.map((ref) => tx.get(ref)))
          : [];

      const docOwnerId =
        (existingSnap.exists() && String(existingSnap.data()?.ownerId || '')) ||
        cleanOwnerId;

      // CONSISTENCY (audit C-04): these counters used to include the orders this device still had
      // in memory, and `activeTicketsCount` was copied verbatim from whichever device wrote last,
      // so pushing from a stale terminal silently lowered the counter. They are now derived from
      // the union of what this device and the cloud each know.
      const knownOrdersCount = Math.max(
        mergedOrders.length,
        Number(existingSnap.data()?.ordersCount || 0)
      );
      const cloudTotalRevenue = Number(existingSnap.data()?.totalRevenue || 0);
      const knownRevenue =
        cloudTotalRevenue > mergedTotalRevenue ? cloudTotalRevenue : mergedTotalRevenue;
      // ACCOUNTING (audit M-11): the counter was clamped to "never decrease", so every finished
      // ticket stayed on the owner's dashboard forever. It is now derived from the union of both
      // sides' tickets: it falls exactly when a ticket reaches `delivered` and never otherwise.
      // COUNTER (audit M-11): while the kitchen board still exists anywhere, its tickets are the
      // only truth; the stored counter is a floor only for a store that keeps no ticket board.
      const cloudActiveTickets = Number(existingSnap.data()?.activeTicketsCount || 0);
      const knownActiveTickets = Math.max(mergedActiveTicketsCount, cloudActiveTickets);

      if (!existingSnap.exists()) {
        tx.set(docRef, {
          ownerId: cleanOwnerId,
          ownerEmail: safeEmail,
          brandName: safeBrand,
          branchId: safeBranch,
          ordersCount: Math.max(0, knownOrdersCount),
          totalRevenue: knownRevenue,
          activeTicketsCount: knownActiveTickets,
          syncPayload: parentPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(docRef, {
          ownerEmail: safeEmail,
          brandName: safeBrand,
          branchId: safeBranch,
          ordersCount: Math.max(0, knownOrdersCount),
          totalRevenue: knownRevenue,
          activeTicketsCount: knownActiveTickets,
          syncPayload: parentPayload,
          updatedAt: serverTimestamp(),
        });
      }

      chunks.forEach((chunkSpec, idx) => {
        const cRef = chunkRefs[idx];
        const cSnap = chunkExistingSnaps[idx];
        if (!cSnap || !cSnap.exists()) {
          tx.set(cRef, {
            ownerId: docOwnerId,
            workspaceId,
            chunkId: chunkSpec.chunkId,
            chunkIndex: chunkSpec.chunkIndex,
            version: chunkSpec.version,
            collectionName: chunkSpec.collectionName,
            items: chunkSpec.items,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.update(cRef, {
            chunkIndex: chunkSpec.chunkIndex,
            version: chunkSpec.version,
            collectionName: chunkSpec.collectionName,
            items: chunkSpec.items,
            updatedAt: serverTimestamp(),
          });
        }
      });
    });

    if (previousChunkCount > writtenChunkCount) {
      const staleDeletes: Array<Promise<void>> = [];
      for (let idx = writtenChunkCount; idx < previousChunkCount; idx++) {
        const chunkId = `chunk_${String(idx).padStart(3, '0')}`;
        staleDeletes.push(
          deleteDoc(doc(db, 'workspaces', workspaceId, 'chunks', chunkId)).catch(() => {})
        );
      }
      await Promise.allSettled(staleDeletes);
    }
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
  const cleanUid = sanitizeId(user.uid, 128);
  let activeSnapshotSeq = 0;

  return onSnapshot(
    docRef,
    async (snapshot) => {
      if (!snapshot.exists()) return;
      const data = snapshot.data();
      if (!data || !data.syncPayload) return;

      const seq = ++activeSnapshotSeq;
      const basePayload = { ...(data.syncPayload as WorkspaceCloudPayload) };
      const overflowCount = Number(basePayload.overflowChunkCount || 0);
      const overflowVer = Number(basePayload.overflowVersion || 0);

      if (overflowCount > 0 && overflowVer > 0) {
        try {
          const docOwnerId = String(data.ownerId || cleanUid);
          const qChunks = query(
            collection(db, 'workspaces', workspaceId, 'chunks'),
            where('ownerId', '==', docOwnerId)
          );
          const chunksSnap = await getDocs(qChunks);
          if (seq !== activeSnapshotSeq) return; // superseded by newer snapshot

          const sortedChunks = chunksSnap.docs
            .map((d) => d.data())
            .filter((cd) => Number(cd.version) === overflowVer)
            .sort((a, b) => Number(a.chunkIndex || 0) - Number(b.chunkIndex || 0));

          const chunkedFields = Array.isArray(basePayload.chunkedFields)
            ? basePayload.chunkedFields
            : [];
          for (const fieldName of chunkedFields) {
            if (fieldName === 'hubs') {
              basePayload.hubs = {};
            } else {
              (basePayload as unknown as Record<string, unknown>)[fieldName] = [];
            }
          }

          const slicedHubBuckets: Record<string, Array<{ sliceIndex: number; items: unknown[] }>> = {};
          for (const cd of sortedChunks) {
            const colName = String(cd.collectionName || '');
            const items = Array.isArray(cd.items) ? cd.items : [];
            if (colName === 'hubs') {
              const targetHubs = (basePayload.hubs || {}) as Record<string, unknown>;
              for (const entry of items as Array<Record<string, unknown>>) {
                const hubKey = typeof entry.hubKey === 'string' ? entry.hubKey : '';
                if (!hubKey) continue;
                if (Array.isArray(entry.itemsSlice)) {
                  if (!slicedHubBuckets[hubKey]) slicedHubBuckets[hubKey] = [];
                  slicedHubBuckets[hubKey].push({
                    sliceIndex: Number(entry.sliceIndex || 0),
                    items: entry.itemsSlice,
                  });
                } else if ('value' in entry) {
                  targetHubs[hubKey] = entry.value;
                }
              }
              basePayload.hubs = targetHubs;
            } else if (colName) {
              const prevArr = (basePayload as unknown as Record<string, unknown>)[colName];
              const combined = Array.isArray(prevArr) ? [...prevArr, ...items] : [...items];
              (basePayload as unknown as Record<string, unknown>)[colName] = combined;
            }
          }

          for (const [hubKey, slices] of Object.entries(slicedHubBuckets)) {
            slices.sort((a, b) => a.sliceIndex - b.sliceIndex);
            basePayload.hubs = basePayload.hubs || {};
            basePayload.hubs[hubKey] = slices.flatMap((s) => s.items);
          }
        } catch {
          // If chunks fail to load temporarily, emit inline basePayload rather than dropping updates
        }
      }

      if (seq === activeSnapshotSeq) {
        onRemoteUpdate(basePayload, {
          updatedAtIso: basePayload.lastDeviceSyncIso || new Date().toISOString(),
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
  permissionDenied?: boolean;
  unavailable?: boolean;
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
    if (isPermissionDeniedError(error)) {
      return {
        found: false,
        revoked: false,
        permissionDenied: true,
        error: error instanceof Error ? error.message : 'قراءة سجل التفعيل السحابي محصورة بالإدارة',
      };
    }
    return {
      found: false,
      revoked: false,
      unavailable: true,
      error: error instanceof Error ? error.message : 'تعذر التحقق السحابي',
    };
  }
}

/**
 * SECURITY (audit S-06): the owner account had to be recompiled into the bundle to change. The
 * list is now read from the signed-in profile when present, falling back to the shipped default,
 * so a second owner account is a data change instead of a rebuild. `emailVerified` is still
 * required — the allowlist is a scope, never the proof of identity.
 */
// NOTE: adding a local entry only unlocks the owner UI on THIS browser — every privileged write is
// still re-authorised by firestore.rules (isBootstrappedOwner) and by requireVerifiedOwner on the
// server (HESBA_OWNER_EMAILS), so it can never mint a licence by itself.
export const OWNER_ALLOWED_EMAIL = 'engmohnabil1@gmail.com';
const OWNER_ALLOWED_EMAILS_FALLBACK: readonly string[] = [
  OWNER_ALLOWED_EMAIL,
  'mohamedgapir19850921@gmail.com',
];

export function readOwnerAllowedEmails(): string[] {
  try {
    const raw = localStorage.getItem('hesba_owner_emails_v1');
    const parsed = raw ? JSON.parse(raw) : null;
    const list = Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string' && v.includes('@')) : [];
    const normalized = Array.from(
      new Set([...OWNER_ALLOWED_EMAILS_FALLBACK, ...list].map((e) => String(e).trim().toLowerCase()))
    );
    return normalized.length > 0 ? normalized : [...OWNER_ALLOWED_EMAILS_FALLBACK];
  } catch {
    return [...OWNER_ALLOWED_EMAILS_FALLBACK];
  }
}

export function isVerifiedOwnerUser(user: User | null): boolean {
  if (!user) return false;
  const email = (user.email || '').trim().toLowerCase();
  if (!email || user.emailVerified !== true) return false;
  return readOwnerAllowedEmails().includes(email);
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

  const rawAct = params.activityCode.trim().toUpperCase();
  const cleanAct = rawAct === 'SAL' ? 'SLN' : rawAct;
  if (!/^(RST|CAF|SWT|MIL|MKT|FAS|GYM|ELC|BKS|PRF|VEG|SLN|SAL-MEN|SAL-WOMEN)$/.test(cleanAct)) {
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
    const q = query(collection(db, 'issued_licenses'), where('ownerId', '==', uid), limit(500));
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

/**
 * SECURITY (audit C-02/S-02): device activation tokens are the licence material itself — a
 * readable token can be cloned onto another machine. The collection is admin-only in the rules,
 * so this owner-scoped listing no longer reads it. The owner console now derives the live
 * status of each machine from its `issued_licenses` record, which the owner does own.
 * The helper is kept (rather than deleted) so any older caller receives an empty, explicit
 * result instead of a permission error.
 */
export async function listOwnerDeviceActivations(
  user: User
): Promise<OwnerDeviceActivationRecord[]> {
  if (!isVerifiedOwnerUser(user)) {
    throw new Error('غير مصرح بعرض أجهزة التفعيل.');
  }
  return [];
  /* eslint-disable no-unreachable */
  const uid = sanitizeId(user.uid, 128);
  try {
    const q = query(collection(db, 'device_activations'), where('updatedBy', '==', uid), limit(200));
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

// ============================================================================
// REAL-TIME STORE EVENT STREAM & OFFLINE-FIRST OUTBOX ENGINE (Pillar B)
// ============================================================================

const STORE_OUTBOX_STORAGE_KEY = 'hisba_cloud_outbox_v1';
const DEVICE_TERMINAL_ID_STORAGE_KEY = 'hisba_terminal_device_id_v1';

// AUDIT 3.14: deletions queue too. An order removed while offline used to stay in the cloud
// (and in that day's rollup) forever, because nothing recorded the intent to delete it.
export type StoreOutboxEventKind = 'order' | 'z_report' | 'expense' | 'audit_log' | 'order_delete';

export interface StoreOutboxEventItem {
  id: string;
  kind: StoreOutboxEventKind;
  brandName: string;
  businessType: string;
  createdAtMs: number;
  attempts: number;
  payload: unknown;
}

const ensuredStoreCache = new Map<string, { atMs: number; storeId: string; storeOwnerId: string }>();

export function getOrCreateLocalTerminalDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_TERMINAL_ID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{6,64}$/.test(existing)) {
      return existing;
    }
    const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
    const created = `DEV_${Date.now().toString(36).toUpperCase()}_${randomPart}`;
    localStorage.setItem(DEVICE_TERMINAL_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return 'DEV_BROWSER_MAIN';
  }
}

export function detectRuntimePlatform(): 'electron' | 'pwa' | 'android' | 'web' {
  if (typeof window === 'undefined') return 'web';
  const win = window as unknown as {
    electronAPI?: { isElectron?: boolean };
    Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
  };
  if (win.electronAPI?.isElectron || navigator.userAgent.toLowerCase().includes('electron')) {
    return 'electron';
  }
  if (win.Capacitor?.isNativePlatform?.() || win.Capacitor?.getPlatform?.() === 'android') {
    return 'android';
  }
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    Boolean((navigator as unknown as { standalone?: boolean }).standalone);
  if (isStandalone) {
    return 'pwa';
  }
  return 'web';
}

export function getDateKeyFromIso(isoOrRaw?: string): string {
  if (isoOrRaw && /^\d{4}-\d{2}-\d{2}/.test(isoOrRaw)) {
    return isoOrRaw.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function readOutboxQueue(): StoreOutboxEventItem[] {
  try {
    const raw = localStorage.getItem(STORE_OUTBOX_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeOutboxQueue(items: StoreOutboxEventItem[]): void {
  try {
    const capped = items.slice(-250);
    localStorage.setItem(STORE_OUTBOX_STORAGE_KEY, JSON.stringify(capped));
    window.dispatchEvent(
      new CustomEvent('hisba-outbox-updated', { detail: { count: capped.length } })
    );
  } catch {
    // Ignore quota errors cleanly
  }
}

export function getOutboxPendingCount(): number {
  return readOutboxQueue().length;
}

export function enqueueStoreOutboxEvent(item: Omit<StoreOutboxEventItem, 'createdAtMs' | 'attempts'>): void {
  const current = readOutboxQueue();
  const deduped = current.filter((x) => !(x.kind === item.kind && x.id === item.id));
  deduped.push({
    ...item,
    createdAtMs: Date.now(),
    attempts: 0,
  });
  writeOutboxQueue(deduped);
}

export async function ensureStoreContextExists(params: {
  user: User;
  brandName: string;
  businessType: string;
  activeBranchesCount?: number;
}): Promise<{ storeId: string; storeOwnerId: string }> {
  const { user, brandName, businessType, activeBranchesCount = 1 } = params;
  const uid = sanitizeId(user.uid, 128);
  const storeId = getActiveStoreCloudCode(uid);
  const cacheKey = `${uid}:${storeId}:${brandName}:${businessType}`;
  const cached = ensuredStoreCache.get(cacheKey);
  if (cached && Date.now() - cached.atMs < 5 * 60 * 1000) {
    return { storeId: cached.storeId, storeOwnerId: cached.storeOwnerId };
  }

  const storeRef = doc(db, 'stores', storeId);
  const safeEmail = (user.email || 'owner@example.com').slice(0, 254);
  const safeBrand = (brandName || 'حِسبة POS').trim().slice(0, 120) || 'حِسبة POS';
  const safeBiz = (businessType || 'restaurant_cafe').trim().slice(0, 64) || 'restaurant_cafe';
  const safeBranches = Math.max(1, Number(activeBranchesCount) || 1);
  let resolvedOwnerId = uid;

  await runTransaction(db, async (tx) => {
    const snap = await tx.get(storeRef);
    if (!snap.exists()) {
      tx.set(storeRef, {
        storeId,
        ownerId: uid,
        ownerEmail: safeEmail,
        brandName: safeBrand,
        businessType: safeBiz,
        activeBranchesCount: safeBranches,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      resolvedOwnerId = uid;
    } else {
      const existingData = snap.data();
      resolvedOwnerId = String(existingData.ownerId || uid);
      if (
        resolvedOwnerId === uid &&
        (existingData.brandName !== safeBrand ||
          existingData.businessType !== safeBiz ||
          existingData.activeBranchesCount !== safeBranches)
      ) {
        tx.update(storeRef, {
          ownerEmail: safeEmail,
          brandName: safeBrand,
          businessType: safeBiz,
          activeBranchesCount: safeBranches,
          updatedAt: serverTimestamp(),
        });
      }
    }
  });

  ensuredStoreCache.set(cacheKey, { atMs: Date.now(), storeId, storeOwnerId: resolvedOwnerId });
  return { storeId, storeOwnerId: resolvedOwnerId };
}

export async function ensureStoreProfileExists(params: {
  user: User;
  brandName: string;
  businessType: string;
  activeBranchesCount?: number;
}): Promise<string> {
  const ctx = await ensureStoreContextExists(params);
  return ctx.storeId;
}


type OrderContribution = {
  totalSales: number;
  cashSales: number;
  cardSales: number;
  walletSales: number;
  creditSales: number;
  refundsTotal: number;
  ordersCount: number;
  refundsCount: number;
};

const EMPTY_ORDER_CONTRIBUTION: OrderContribution = {
  totalSales: 0,
  cashSales: 0,
  cardSales: 0,
  walletSales: 0,
  creditSales: 0,
  refundsTotal: 0,
  ordersCount: 0,
  refundsCount: 0,
};

// Kept at module scope so the create/update path and the delete path of a store order can
// both reverse exactly what the order contributed to its `daily_summaries` rollup.
export const computePrevOrderContribution = (prevDoc: Record<string, unknown> | null) => {
  if (!prevDoc) {
    return {
      totalSales: 0,
      cashSales: 0,
      cardSales: 0,
      walletSales: 0,
      creditSales: 0,
      refundsTotal: 0,
      ordersCount: 0,
      refundsCount: 0,
    };
  }
  const pStatus = String(prevDoc.status || 'completed');
  const pTotal = Math.max(0, Number(prevDoc.total || 0));
  const pPartialRefund = Math.max(0, Number(prevDoc.partialRefundAmount || 0));
  const pIsRefunded = pStatus === 'refunded';

  if (typeof prevDoc.netTotal === 'number') {
    return {
      totalSales: pStatus === 'completed' ? Math.max(0, Number(prevDoc.netTotal || 0)) : 0,
      cashSales: pStatus === 'completed' ? Math.max(0, Number(prevDoc.cashCollected || 0)) : 0,
      cardSales: pStatus === 'completed' ? Math.max(0, Number(prevDoc.cardCollected || 0)) : 0,
      walletSales:
        pStatus === 'completed' ? Math.max(0, Number(prevDoc.walletCollected || 0)) : 0,
      creditSales:
        pStatus === 'completed' ? Math.max(0, Number(prevDoc.creditCollected || 0)) : 0,
      refundsTotal: pIsRefunded ? pTotal : pPartialRefund,
      ordersCount: pStatus === 'completed' ? 1 : 0,
      refundsCount: pIsRefunded || pPartialRefund > 0 ? 1 : 0,
    };
  }

  // Legacy order document without cached netTotal/tender fields
  if (pStatus === 'pending') {
    return {
      totalSales: 0,
      cashSales: 0,
      cardSales: 0,
      walletSales: 0,
      creditSales: 0,
      refundsTotal: 0,
      ordersCount: 0,
      refundsCount: 0,
    };
  }
  if (pIsRefunded) {
    return {
      totalSales: 0,
      cashSales: 0,
      cardSales: 0,
      walletSales: 0,
      creditSales: 0,
      refundsTotal: pTotal,
      ordersCount: 0,
      refundsCount: 1,
    };
  }
  const pm = String(prevDoc.paymentMethod || 'cash');
  return {
    totalSales: pTotal,
    cashSales: pm === 'cash' ? pTotal : 0,
    cardSales: pm === 'card' || pm === 'mada' || pm === 'visa' ? pTotal : 0,
    walletSales:
      pm === 'wallet' || pm === 'instapay' || pm === 'vodafone_cash' ? pTotal : 0,
    creditSales: pm === 'credit' ? pTotal : 0,
    refundsTotal: 0,
    ordersCount: 1,
    refundsCount: 0,
  };
};

/**
 * SECURITY / CONSISTENCY (audit C-05): deleting an order used to leave its revenue inside the
 * `daily_summaries` rollup for that day, so the dashboard kept reporting sales that no longer
 * existed. This removes the order and reverses exactly what it contributed, atomically.
 */
export async function deleteStoreOrderRealtime(params: {
  user: User | null;
  brandName: string;
  businessType: string;
  orderId: string;
}): Promise<{ synced: boolean }> {
  const { user, brandName, businessType } = params;
  const orderId = sanitizeId(params.orderId, 128);
  if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    // QUEUE FIRST: the delete must survive being offline, otherwise the local list drops the order
    // and the cloud copy becomes an orphan that keeps counting in the dashboard.
    enqueueStoreOutboxEvent({
      id: orderId,
      kind: 'order_delete',
      brandName,
      businessType,
      payload: { orderId },
    });
    return { synced: false };
  }
  try {
    const { storeId } = await ensureStoreContextExists({ user, brandName, businessType });
    const orderRef = doc(db, 'stores', storeId, 'orders', orderId);

    // AUDIT 3.14: the transaction now reports whether the document really existed. A queue flush
    // only discards the pending delete when the cloud state is confirmed (deleted now, or already
    // gone); any other outcome keeps the event in the outbox for the next attempt.
    const outcome = await runTransaction(db, async (tx) => {
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists()) return 'absent' as const;
      const prevDocData = orderSnap.data() as Record<string, unknown>;

      const createdIso = String(prevDocData.createdAtIso || '');
      const dateKey = getDateKeyFromIso(
        createdIso.length >= 10 ? createdIso : new Date().toISOString()
      );
      const summaryRef = doc(db, 'stores', storeId, 'daily_summaries', dateKey);
      const summarySnap = await tx.get(summaryRef);
      const prevContrib = computePrevOrderContribution(prevDocData);

      if (summarySnap.exists()) {
        const prevSum = summarySnap.data();
        const reverse = (base: unknown, delta: number) =>
          roundMoney(Math.max(0, Math.max(0, Number(base || 0)) - delta));
        tx.update(summaryRef, {
          totalSales: reverse(prevSum.totalSales, prevContrib.totalSales),
          cashSales: reverse(prevSum.cashSales, prevContrib.cashSales),
          cardSales: reverse(prevSum.cardSales, prevContrib.cardSales),
          walletSales: reverse(prevSum.walletSales, prevContrib.walletSales),
          creditSales: reverse(prevSum.creditSales, prevContrib.creditSales),
          refundsTotal: reverse(prevSum.refundsTotal, prevContrib.refundsTotal),
          ordersCount: Math.max(
            0,
            Math.max(0, Number(prevSum.ordersCount || 0)) - prevContrib.ordersCount
          ),
          refundsCount: Math.max(
            0,
            Math.max(0, Number(prevSum.refundsCount || 0)) - prevContrib.refundsCount
          ),
          lastEventAtIso: new Date().toISOString().slice(0, 40),
          updatedAt: serverTimestamp(),
        });
      }

      tx.delete(orderRef);
      return 'deleted' as const;
    });
    return { synced: outcome === 'deleted' || outcome === 'absent' };
  } catch (error) {
    try {
      handleFirestoreError(error, OperationType.DELETE, `stores/orders/${orderId}`);
    } catch {
      // Logged in handleFirestoreError
    }
    return { synced: false };
  }
}

export async function pushStoreOrderRealtime(params: {
  user: User | null;
  brandName: string;
  businessType: string;
  order: Order;
  isRefundTransition?: boolean;
}): Promise<{ synced: boolean; queued: boolean }> {
  const { user, brandName, businessType, order, isRefundTransition = false } = params;
  const orderId = sanitizeId(order.id || order.orderNumber || `ord_${Date.now()}`, 128);

  if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueStoreOutboxEvent({
      id: orderId,
      kind: 'order',
      brandName,
      businessType,
      payload: { order, isRefundTransition },
    });
    return { synced: false, queued: true };
  }

  try {
    const { storeId, storeOwnerId } = await ensureStoreContextExists({
      user,
      brandName,
      businessType,
    });
    const orderRef = doc(db, 'stores', storeId, 'orders', orderId);
    const createdIso = (order.createdAtIso && order.createdAtIso.length >= 10
      ? order.createdAtIso
      : new Date().toISOString()
    ).slice(0, 40);
    const dateKey = getDateKeyFromIso(createdIso);
    const summaryRef = doc(db, 'stores', storeId, 'daily_summaries', dateKey);

    const safeOrderType: 'takeaway' | 'dine_in' | 'delivery' =
      order.orderType === 'dine_in' || order.orderType === 'delivery' ? order.orderType : 'takeaway';
    const safeStatus: 'completed' | 'refunded' | 'pending' =
      order.status === 'refunded' || order.status === 'pending' ? order.status : 'completed';
    // AUDIT 3.13: the cloud order document carries the branch id and the cost of goods sold, so the
    // owner console can filter per branch and compute margin server-side without recomputing the
    // recipe tree. Older documents simply do not have these fields; every reader tolerates their
    // absence (`Number(doc.branchId || '')`, `cogs` guarded below).
    const branchIdClean = String(
      (order as { branchId?: string }).branchId ||
        (order as { branch?: string }).branch ||
        'الفرع الرئيسي'
    )
      .trim()
      .slice(0, 120);
    const rawItems = Array.isArray(order.items) ? order.items : [];
    const mappedItems = rawItems.slice(0, 100).map((item) => ({
      productId: String(item.product?.id || 'item').slice(0, 64),
      name: String(item.product?.nameEg || item.product?.nameAr || 'صنف').slice(0, 100),
      qty: Math.max(0.001, Number(item.quantity) || 1),
      unitPrice: Math.max(0, Number(item.appliedUnitPrice ?? item.product?.price ?? 0)),
    }));
    const itemsSummary =
      mappedItems.length > 0
        ? mappedItems
        : [
            {
              productId: 'general',
              name: 'طلب عام',
              qty: 1,
              unitPrice: Math.max(0, Number(order.total) || 0),
            },
          ];
    // COGS is derived from the applied cost on each line; a legacy order without cost data yields 0,
    // which the reporting layer already treats as "unknown margin" rather than 100% profit.
    const cogsTotal = roundMoney(
      rawItems.reduce((acc, item) => {
        const qty = Math.max(0, Number(item.quantity) || 0);
        const unitCost = Math.max(
          0,
          Number((item as { appliedUnitCost?: number }).appliedUnitCost ?? item.product?.cost ?? 0) ||
            0
        );
        return acc + qty * unitCost;
      }, 0)
    );
    const itemsCount =
      rawItems.length > 0
        ? Math.max(
            0.001,
            Number(
              rawItems
                .reduce((acc, item) => acc + Math.max(0.001, Number(item.quantity) || 0), 0)
                .toFixed(3)
            )
          )
        : 1;
    const rawOrderTotal = Math.max(0, Number(order.total) || 0);
    const isCountable = isOrderCountableSale(order);
    const isFullRefund = !order.isRefundCreditNote && safeStatus === 'refunded';
    const partialRefundAmount = roundMoney(Math.max(0, Number(order.partialRefundAmount) || 0));
    const partialRefundTaxAmount = roundMoney(
      Math.max(0, Number(order.partialRefundTaxAmount) || 0)
    );
    const partialRefundCashOutflow = roundMoney(
      Math.max(0, Number(order.partialRefundCashOutflow) || 0)
    );
    const exchangeAdditionalCash = roundMoney(
      Math.max(0, Number(order.exchangeAdditionalCash) || 0)
    );

    const netTotal = isCountable ? roundMoney(Math.max(0, getEffectiveOrderTotal(order))) : 0;
    const cashCollected = isCountable ? roundMoney(Math.max(0, getOrderCashCollection(order))) : 0;
    const cardCollected = isCountable ? roundMoney(Math.max(0, getOrderCardCollection(order))) : 0;
    const walletCollected = isCountable
      ? roundMoney(Math.max(0, getOrderWalletCollection(order)))
      : 0;
    const creditCollected = isCountable
      ? roundMoney(Math.max(0, getOrderCreditReceivable(order)))
      : 0;

    const nextContrib = {
      totalSales: netTotal,
      cashSales: cashCollected,
      cardSales: cardCollected,
      walletSales: walletCollected,
      creditSales: creditCollected,
      refundsTotal: isFullRefund
        ? rawOrderTotal
        : !order.isRefundCreditNote && partialRefundAmount > 0
        ? partialRefundAmount
        : 0,
      ordersCount: isCountable ? 1 : 0,
      refundsCount: isFullRefund || (!order.isRefundCreditNote && partialRefundAmount > 0) ? 1 : 0,
    };

    const paymentMethodClean = String(order.paymentMethod || 'cash').slice(0, 40) || 'cash';
    // Audit C-06/A-04: these three fields used to be written on every status change, including
    // `partialRefundAmount: 0`. The update rule refuses an unchanged document, so a full refund of
    // a never-partially-refunded order was rejected by the server while the UI showed success.
    // Only real refund data is written now, and partial refunds always carry their timestamp.
    const hasPartialRefund = partialRefundAmount > 0;
    // OWNER DECISION (store_credit): the credit opened by a return and the credit redeemed on a
    // later invoice travel with the order, so the owner console can total the outstanding
    // liability. Written only when non-zero, for the same reason as the partial-refund fields.
    const storeCreditOpenedAmount = roundMoney(
      Math.max(0, Number(order.storeCreditOpenedAmount) || 0)
    );
    const storeCreditRedeemedAmount = roundMoney(
      Math.max(0, Number(order.storeCreditRedeemedAmount) || 0)
    );
    const orderEventUpdates: Record<string, unknown> = {
      status: safeStatus,
      paymentMethod: paymentMethodClean,
      netTotal,
      cashCollected,
      cardCollected,
      walletCollected,
      creditCollected,
      ...(storeCreditOpenedAmount > 0 ? { storeCreditOpenedAmount } : {}),
      ...(storeCreditRedeemedAmount > 0 ? { storeCreditRedeemedAmount } : {}),
      ...(hasPartialRefund
        ? { partialRefundAmount, partialRefundTaxAmount, partialRefundCashOutflow }
        : {}),
      exchangeAdditionalCash,
      ...(order.refundedAtIso ? { refundedAtIso: String(order.refundedAtIso).slice(0, 40) } : {}),
      ...(order.partialRefundAtIso
        ? { partialRefundAtIso: String(order.partialRefundAtIso).slice(0, 40) }
        : hasPartialRefund
        ? { partialRefundAtIso: new Date().toISOString().slice(0, 40) }
        : {}),
      updatedAt: serverTimestamp(),
    };

    await runTransaction(db, async (tx) => {
      const [existingOrderSnap, existingSummarySnap] = await Promise.all([
        tx.get(orderRef),
        tx.get(summaryRef),
      ]);

      const wasAlreadyCreated = existingOrderSnap.exists();
      const prevDocData = wasAlreadyCreated
        ? (existingOrderSnap.data() as Record<string, unknown>)
        : null;
      const prevContrib = computePrevOrderContribution(prevDocData);

      if (!wasAlreadyCreated) {
        tx.set(orderRef, {
          ownerId: storeOwnerId,
          storeId,
          orderId,
          orderNumber: String(order.orderNumber || orderId).slice(0, 64) || orderId,
          branchName: String(order.branch || 'الفرع الرئيسي').slice(0, 120) || 'الفرع الرئيسي',
          branchId: branchIdClean,
          cogs: cogsTotal,
          cashierName: String(order.cashierName || 'الكاشير').slice(0, 120) || 'الكاشير',
          orderType: safeOrderType,
          paymentMethod: paymentMethodClean,
          status: safeStatus,
          subtotal: Math.max(0, Number(order.subtotal) || rawOrderTotal),
          taxAmount: Math.max(0, Number(order.taxAmount) || 0),
          discountAmount: Math.max(0, Number(order.discountAmount) || 0),
          total: rawOrderTotal,
          itemsCount,
          itemsSummary,
          customerName: String(order.customerName || '').slice(0, 120),
          createdAtIso: createdIso,
          createdAt: serverTimestamp(),
          ...orderEventUpdates,
        });
      } else {
        tx.update(orderRef, orderEventUpdates);
      }

      const prevSum = existingSummarySnap.exists() ? existingSummarySnap.data() : null;
      const prevTotalSales = Math.max(0, Number(prevSum?.totalSales || 0));
      const prevCash = Math.max(0, Number(prevSum?.cashSales || 0));
      const prevCard = Math.max(0, Number(prevSum?.cardSales || 0));
      const prevWallet = Math.max(0, Number(prevSum?.walletSales || 0));
      const prevCredit = Math.max(0, Number(prevSum?.creditSales || 0));
      const prevExpenses = Math.max(0, Number(prevSum?.expensesTotal || 0));
      const prevRefunds = Math.max(0, Number(prevSum?.refundsTotal || 0));
      const prevOrdersCount = Math.max(0, Number(prevSum?.ordersCount || 0));
      const prevRefundsCount = Math.max(0, Number(prevSum?.refundsCount || 0));

      const applyDelta = (base: number, nextV: number, prevV: number) =>
        roundMoney(Math.max(0, base + (nextV - prevV)));

      const nextSummaryFields = {
        branchName: String(order.branch || prevSum?.branchName || 'الفرع الرئيسي').slice(0, 120),
        totalSales: applyDelta(prevTotalSales, nextContrib.totalSales, prevContrib.totalSales),
        cashSales: applyDelta(prevCash, nextContrib.cashSales, prevContrib.cashSales),
        cardSales: applyDelta(prevCard, nextContrib.cardSales, prevContrib.cardSales),
        walletSales: applyDelta(prevWallet, nextContrib.walletSales, prevContrib.walletSales),
        creditSales: applyDelta(prevCredit, nextContrib.creditSales, prevContrib.creditSales),
        expensesTotal: prevExpenses,
        refundsTotal: applyDelta(prevRefunds, nextContrib.refundsTotal, prevContrib.refundsTotal),
        ordersCount: Math.max(0, prevOrdersCount + (nextContrib.ordersCount - prevContrib.ordersCount)),
        refundsCount: Math.max(
          0,
          prevRefundsCount + (nextContrib.refundsCount - prevContrib.refundsCount)
        ),
        lastOrderNumber: String(order.orderNumber || prevSum?.lastOrderNumber || '').slice(0, 64),
        lastEventAtIso: new Date().toISOString().slice(0, 40),
        updatedAt: serverTimestamp(),
      };

      if (!existingSummarySnap.exists()) {
        tx.set(summaryRef, {
          ownerId: storeOwnerId,
          storeId,
          dateKey,
          ...nextSummaryFields,
          createdAt: serverTimestamp(),
        });
      } else {
        tx.update(summaryRef, nextSummaryFields);
      }
    });

    return { synced: true, queued: false };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      enqueueStoreOutboxEvent({
        id: orderId,
        kind: 'order',
        brandName,
        businessType,
        payload: { order, isRefundTransition },
      });
      return { synced: false, queued: true };
    }
    try {
      handleFirestoreError(error, OperationType.WRITE, `stores/orders/${orderId}`);
    } catch {
      // Logged in handleFirestoreError
    }
    return { synced: false, queued: false };
  }
}

export async function pushStoreZReportRealtime(params: {
  user: User | null;
  brandName: string;
  businessType: string;
  report: ShiftZReport;
}): Promise<{ synced: boolean; queued: boolean }> {
  const { user, brandName, businessType, report } = params;
  const reportId = sanitizeId(report.id || `z_${Date.now()}`, 128);

  if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueStoreOutboxEvent({
      id: reportId,
      kind: 'z_report',
      brandName,
      businessType,
      payload: report,
    });
    return { synced: false, queued: true };
  }

  try {
    const { storeId, storeOwnerId } = await ensureStoreContextExists({
      user,
      brandName,
      businessType,
    });
    const reportRef = doc(db, 'stores', storeId, 'z_reports', reportId);

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(reportRef);
      if (snap.exists()) return; // Immutable append-only Z-Report per rules
      tx.set(reportRef, {
        ownerId: storeOwnerId,
        storeId,
        reportId,
        shiftNumber: String(report.shiftNumber || reportId).slice(0, 64) || reportId,
        dateStr: String(report.date || new Date().toISOString().slice(0, 10)).slice(0, 40) || '2026-01-01',
        branchName: String(report.branch || 'الفرع الرئيسي').slice(0, 120) || 'الفرع الرئيسي',
        cashierName: String(report.cashierName || 'الكاشير').slice(0, 120) || 'الكاشير',
        openingCash: Math.max(0, Number(report.openingCash) || 0),
        drawerPayouts: Math.max(0, Number(report.drawerPayouts) || 0),
        expectedCash: Number(report.expectedCash) || 0,
        actualCashCounted: Math.max(0, Number(report.actualCashCounted) || 0),
        cashDifference: Number(report.difference) || 0,
        visaTotal: Math.max(0, Number(report.visaTotal) || 0),
        actualVisaCounted: Math.max(0, Number(report.actualVisaCounted ?? report.visaTotal ?? 0)),
        instapayTotal: Math.max(0, Number(report.instapayTotal) || 0),
        actualInstapayCounted: Math.max(0, Number(report.actualInstapayCounted ?? report.instapayTotal ?? 0)),
        totalExpectedAllMethods: Number(report.totalExpectedAllMethods ?? report.expectedCash ?? 0),
        totalActualAllMethods: Number(report.totalActualAllMethods ?? report.actualCashCounted ?? 0),
        totalDifferenceAllMethods: Number(report.totalDifferenceAllMethods ?? report.difference ?? 0),
        ordersCount: Math.max(0, Number(report.ordersCount) || 0),
        totalShiftSales: Math.max(0, Number(report.totalShiftSales) || 0),
        refundsTotal: Math.max(0, Number(report.refundsTotal) || 0),
        // OWNER DECISION (store_credit): credit opened / redeemed inside this shift, so the
        // owner console can show the outstanding store-credit liability without new reads.
        storeCreditOpenedTotal: Math.max(0, Number(report.storeCreditOpenedTotal) || 0),
        storeCreditRedeemedTotal: Math.max(0, Number(report.storeCreditRedeemedTotal) || 0),
        notes: String(report.notes || '').slice(0, 500),
        // Audit M-08/A-15: the real close instant must be persisted, otherwise legacy Arabic
        // labels ("اليوم"/"أمس") can only be re-guessed at read time and every prior shift
        // gets re-dated to the moment the report is opened.
        closedAtIso: String(report.createdAtIso || new Date().toISOString()).slice(0, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });

    return { synced: true, queued: false };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      enqueueStoreOutboxEvent({
        id: reportId,
        kind: 'z_report',
        brandName,
        businessType,
        payload: report,
      });
      return { synced: false, queued: true };
    }
    try {
      handleFirestoreError(error, OperationType.CREATE, `stores/z_reports/${reportId}`);
    } catch {}
    return { synced: false, queued: false };
  }
}

export async function pushStoreExpenseRealtime(params: {
  user: User | null;
  brandName: string;
  businessType: string;
  expense: Expense;
}): Promise<{ synced: boolean; queued: boolean }> {
  const { user, brandName, businessType, expense } = params;
  const expenseId = sanitizeId(expense.id || `exp_${Date.now()}`, 128);

  if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueStoreOutboxEvent({
      id: expenseId,
      kind: 'expense',
      brandName,
      businessType,
      payload: expense,
    });
    return { synced: false, queued: true };
  }

  try {
    const { storeId, storeOwnerId } = await ensureStoreContextExists({
      user,
      brandName,
      businessType,
    });
    const expRef = doc(db, 'stores', storeId, 'expenses', expenseId);
    const dateKey = getDateKeyFromIso(expense.date);
    const summaryRef = doc(db, 'stores', storeId, 'daily_summaries', dateKey);
    const newAmount = Math.max(0, Number(expense.amount) || 0);

    await runTransaction(db, async (tx) => {
      const [expSnap, sumSnap] = await Promise.all([tx.get(expRef), tx.get(summaryRef)]);
      const prevAmount = expSnap.exists() ? Math.max(0, Number(expSnap.data()?.amount || 0)) : 0;

      if (!expSnap.exists()) {
        tx.set(expRef, {
          ownerId: storeOwnerId,
          storeId,
          expenseId,
          title: String(expense.title || 'مصروف تشغيل').slice(0, 200) || 'مصروف تشغيل',
          category: String(expense.category || 'utilities').slice(0, 80) || 'utilities',
          amount: newAmount,
          dateStr: String(expense.date || dateKey).slice(0, 40) || dateKey,
          branchName: String(expense.branch || 'الفرع الرئيسي').slice(0, 120) || 'الفرع الرئيسي',
          paymentMethod: String(expense.paymentMethod || 'خزينة الدرج').slice(0, 60) || 'خزينة الدرج',
          approvedBy: String(expense.approvedBy || 'الإدارة').slice(0, 120) || 'الإدارة',
          isEdited: Boolean(expense.isEdited),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(expRef, {
          title: String(expense.title || 'مصروف تشغيل').slice(0, 200) || 'مصروف تشغيل',
          amount: newAmount,
          approvedBy: String(expense.approvedBy || 'الإدارة').slice(0, 120) || 'الإدارة',
          isEdited: Boolean(expense.isEdited),
          updatedAt: serverTimestamp(),
        });
      }

      const prevSum = sumSnap.exists() ? sumSnap.data() : null;
      const delta = expSnap.exists() ? newAmount - prevAmount : newAmount;
      const nextExpensesTotal = Math.max(0, Number(prevSum?.expensesTotal || 0) + delta);

      if (!sumSnap.exists()) {
        tx.set(summaryRef, {
          ownerId: storeOwnerId,
          storeId,
          dateKey,
          branchName: String(expense.branch || 'الفرع الرئيسي').slice(0, 120),
          totalSales: 0,
          cashSales: 0,
          cardSales: 0,
          walletSales: 0,
          creditSales: 0,
          expensesTotal: nextExpensesTotal,
          refundsTotal: 0,
          ordersCount: 0,
          refundsCount: 0,
          lastOrderNumber: '',
          lastEventAtIso: new Date().toISOString().slice(0, 40),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(summaryRef, {
          expensesTotal: nextExpensesTotal,
          lastEventAtIso: new Date().toISOString().slice(0, 40),
          updatedAt: serverTimestamp(),
        });
      }
    });

    return { synced: true, queued: false };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      enqueueStoreOutboxEvent({
        id: expenseId,
        kind: 'expense',
        brandName,
        businessType,
        payload: expense,
      });
      return { synced: false, queued: true };
    }
    try {
      handleFirestoreError(error, OperationType.WRITE, `stores/expenses/${expenseId}`);
    } catch {}
    return { synced: false, queued: false };
  }
}

export async function pushStoreAuditLogRealtime(params: {
  user: User | null;
  brandName: string;
  businessType: string;
  entry: AuditLogEntry;
}): Promise<{ synced: boolean; queued: boolean }> {
  const { user, brandName, businessType, entry } = params;
  const logId = sanitizeId(entry.id || `aud_${Date.now()}`, 128);

  if (!user || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    enqueueStoreOutboxEvent({
      id: logId,
      kind: 'audit_log',
      brandName,
      businessType,
      payload: entry,
    });
    return { synced: false, queued: true };
  }

  try {
    const { storeId, storeOwnerId } = await ensureStoreContextExists({
      user,
      brandName,
      businessType,
    });
    const logRef = doc(db, 'stores', storeId, 'audit_logs', logId);
    const createdAtIso = new Date().toISOString().slice(0, 40);

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(logRef);
      if (snap.exists()) return;
      tx.set(logRef, {
        ownerId: storeOwnerId,
        storeId,
        logId,
        actionType: String(entry.actionType || 'void_item').slice(0, 48) || 'void_item',
        title: String(entry.title || entry.actionType || 'تنبيه رقابي').slice(0, 240) || 'تنبيه رقابي',
        description: String(entry.description || entry.details || entry.title || 'عملية مسجلة').slice(0, 400) || 'عملية مسجلة',
        reason: String(entry.reason || '').slice(0, 300),
        cashierName: String(entry.cashierName || 'الكاشير').slice(0, 120) || 'الكاشير',
        approvedBy: String(entry.approvedBy || entry.authorizedBy || '').slice(0, 120),
        orderNumber: String(entry.orderNumber || '').slice(0, 64),
        amountImpact: Math.max(0, Number(entry.amountImpact) || 0),
        isWaste: Boolean(entry.isWaste),
        timestampLabel: String(entry.timestamp || new Date().toLocaleTimeString('ar-EG')).slice(0, 40) || 'الآن',
        createdAtIso,
        createdAt: serverTimestamp(),
      });
    });

    return { synced: true, queued: false };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      enqueueStoreOutboxEvent({
        id: logId,
        kind: 'audit_log',
        brandName,
        businessType,
        payload: entry,
      });
      return { synced: false, queued: true };
    }
    try {
      handleFirestoreError(error, OperationType.CREATE, `stores/audit_logs/${logId}`);
    } catch {}
    return { synced: false, queued: false };
  }
}

export async function pushDeviceHeartbeatRealtime(params: {
  user: User;
  brandName: string;
  businessType: string;
  deviceId: string;
  deviceName: string;
  deviceRole: 'pos' | 'admin' | 'kds' | 'full';
  platform: 'electron' | 'pwa' | 'android' | 'web';
  branchName: string;
  activeCashierName: string;
  pendingOutboxCount: number;
}): Promise<void> {
  const {
    user,
    brandName,
    businessType,
    deviceId,
    deviceName,
    deviceRole,
    platform,
    branchName,
    activeCashierName,
    pendingOutboxCount,
  } = params;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  try {
    const { storeId, storeOwnerId } = await ensureStoreContextExists({
      user,
      brandName,
      businessType,
    });
    const cleanDevId = sanitizeId(deviceId, 128);
    const devRef = doc(db, 'stores', storeId, 'devices', cleanDevId);

    await runTransaction(db, async (tx) => {
      const snap = await tx.get(devRef);
      const fields = {
        deviceName: String(deviceName || 'جهاز حِسبة').slice(0, 120) || 'جهاز حِسبة',
        deviceRole,
        platform,
        branchName: String(branchName || 'الفرع الرئيسي').slice(0, 120) || 'الفرع الرئيسي',
        activeCashierName: String(activeCashierName || '').slice(0, 120),
        isOnline: true,
        pendingOutboxCount: Math.max(0, Number(pendingOutboxCount) || 0),
        lastHeartbeatIso: new Date().toISOString().slice(0, 40),
        updatedAt: serverTimestamp(),
      };
      if (!snap.exists()) {
        tx.set(devRef, {
          ownerId: storeOwnerId,
          storeId,
          deviceId: cleanDevId,
          ...fields,
          createdAt: serverTimestamp(),
        });
      } else {
        tx.update(devRef, fields);
      }
    });
  } catch (error) {
    if (!isOfflineOrUnavailableError(error)) {
      try {
        handleFirestoreError(error, OperationType.WRITE, `stores/devices/${deviceId}`);
      } catch {}
    }
  }
}

let isFlushingOutbox = false;

export async function flushStoreOutboxQueue(user: User | null): Promise<{
  flushed: number;
  remaining: number;
}> {
  if (!user || isFlushingOutbox) {
    return { flushed: 0, remaining: getOutboxPendingCount() };
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { flushed: 0, remaining: getOutboxPendingCount() };
  }
  const items = readOutboxQueue();
  if (items.length === 0) return { flushed: 0, remaining: 0 };

  isFlushingOutbox = true;
  let flushed = 0;
  const remainingItems: StoreOutboxEventItem[] = [];

  try {
    for (const item of items) {
      let ok = false;
      if (item.kind === 'order') {
        const p = item.payload as { order: Order; isRefundTransition?: boolean };
        const res = await pushStoreOrderRealtime({
          user,
          brandName: item.brandName,
          businessType: item.businessType,
          order: p.order,
          isRefundTransition: p.isRefundTransition,
        });
        ok = res.synced;
      } else if (item.kind === 'z_report') {
        const res = await pushStoreZReportRealtime({
          user,
          brandName: item.brandName,
          businessType: item.businessType,
          report: item.payload as ShiftZReport,
        });
        ok = res.synced;
      } else if (item.kind === 'expense') {
        const res = await pushStoreExpenseRealtime({
          user,
          brandName: item.brandName,
          businessType: item.businessType,
          expense: item.payload as Expense,
        });
        ok = res.synced;
      } else if (item.kind === 'order_delete') {
        const p = item.payload as { orderId?: string };
        const res = await deleteStoreOrderRealtime({
          user,
          brandName: item.brandName,
          businessType: item.businessType,
          orderId: String(p?.orderId || item.id),
        });
        ok = res.synced;
      } else if (item.kind === 'audit_log') {
        const res = await pushStoreAuditLogRealtime({
          user,
          brandName: item.brandName,
          businessType: item.businessType,
          entry: item.payload as AuditLogEntry,
        });
        ok = res.synced;
      }

      if (ok) {
        flushed += 1;
      } else if (item.attempts < 15) {
        remainingItems.push({ ...item, attempts: item.attempts + 1 });
      }
    }
    writeOutboxQueue(remainingItems);
    return { flushed, remaining: remainingItems.length };
  } finally {
    isFlushingOutbox = false;
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

// Cloud feeds are capped: a terminal only needs the recent window of events, while
// the complete history stays in the local database and in the workspace sync payload.
type StoreFeedName =
  | 'dailySummaries'
  | 'orders'
  | 'zReports'
  | 'expenses'
  | 'auditLogs'
  | 'devices';

const FEED_LIMITS: Record<StoreFeedName, number> = {
  dailySummaries: 400,
  orders: 500,
  zReports: 200,
  expenses: 500,
  auditLogs: 300,
  devices: 50,
};

// Firestore collection id for each feed (the keys are camelCase for the UI).
const FEED_COLLECTIONS: Record<StoreFeedName, string> = {
  dailySummaries: 'daily_summaries',
  orders: 'orders',
  zReports: 'z_reports',
  expenses: 'expenses',
  auditLogs: 'audit_logs',
  devices: 'devices',
};

// 0 = no time window: heartbeats are upserted per device and never accumulate.
const FEED_WINDOW_DAYS: Record<StoreFeedName, number> = {
  dailySummaries: 400,
  orders: 180,
  zReports: 365,
  expenses: 365,
  auditLogs: 180,
  devices: 0,
};

function feedSince(days: number): Timestamp | null {
  return days > 0 ? Timestamp.fromDate(new Date(Date.now() - days * DAY_MS)) : null;
}

/**
 * One bounded feed: the ownerId filter the rules require, the newest page of a rolling
 * window, newest first. The (ownerId, createdAt) indexes live in firestore.indexes.json;
 * removing them there makes these subscriptions fail with FAILED_PRECONDITION.
 */
function storeFeedQuery(storeId: string, uid: string, name: StoreFeedName) {
  const since = feedSince(FEED_WINDOW_DAYS[name]);
  return query(
    collection(db, 'stores', storeId, FEED_COLLECTIONS[name]),
    where('ownerId', '==', uid),
    ...(since ? [where('createdAt', '>=', since)] : []),
    orderBy('createdAt', 'desc'),
    limit(FEED_LIMITS[name])
  );
}

/**
 * Keeps the previously mapped documents and only re-maps the ones this snapshot changed,
 * so a live feed costs one document per update instead of rebuilding the whole page.
 */
function incrementalFeed<T>(
  snap: QuerySnapshot,
  cache: Map<string, T>,
  mapDoc: (doc: QueryDocumentSnapshot) => T,
  onRemoved?: (removedIds: string[]) => void
): T[] {
  const removedIds: string[] = [];
  for (const change of snap.docChanges()) {
    if (change.type === 'removed') {
      cache.delete(change.doc.id);
      removedIds.push(change.doc.id);
    } else cache.set(change.doc.id, mapDoc(change.doc));
  }
  if (removedIds.length > 0 && onRemoved) onRemoved(removedIds);
  return Array.from(cache.values());
}

export function subscribeToStoreRealtimeFeed(
  user: User,
  onFeedUpdate: (partial: Partial<StoreRealtimeFeedState>) => void,
  onErrorCallback?: (err: string) => void,
  options?: { ownerId?: string; staffRole?: CloudStaffRole | 'owner' }
): () => void {
  const uid = sanitizeId(user.uid, 128);
  const feedOwnerId = sanitizeId(options?.ownerId || uid, 128);
  const role: CloudStaffRole | 'owner' = options?.staffRole || 'owner';
  const storeId = getActiveStoreCloudCode(uid);
  const summariesCache = new Map<string, StoreDailySummary>();
  const ordersCache = new Map<string, Order>();
  const zReportsCache = new Map<string, ShiftZReport>();
  const expensesCache = new Map<string, Expense>();
  const auditLogsCache = new Map<string, AuditLogEntry>();
  const devicesCache = new Map<string, StoreDeviceHeartbeat>();

  const canReadDailySummaries =
    role === 'owner' || role === 'manager' || role === 'accountant' || role === 'cashier';
  const canReadZReports = role === 'owner' || role === 'manager' || role === 'accountant';
  const canReadExpenses = role === 'owner' || role === 'manager' || role === 'accountant';
  const canReadAuditLogs = role === 'owner' || role === 'manager' || role === 'accountant';
  const canReadDevices = role === 'owner' || role === 'manager';

  const handleSubErr = (subPath: string) => (error: unknown) => {
    if (isOfflineOrUnavailableError(error)) return;
    if (onErrorCallback) {
      onErrorCallback(error instanceof Error ? error.message : String(error));
    }
    try {
      handleFirestoreError(error, OperationType.LIST, subPath);
    } catch {}
  };

  const unsubs: Array<() => void> = [];

  if (canReadDailySummaries) {
    const qSummaries = storeFeedQuery(storeId, feedOwnerId, 'dailySummaries');
    unsubs.push(
      onSnapshot(
        qSummaries,
        (snap) => {
          const dailySummaries: StoreDailySummary[] = incrementalFeed(snap, summariesCache, (d) => {
            const data = d.data();
            return {
              ownerId: String(data.ownerId || feedOwnerId),
              storeId: String(data.storeId || storeId),
              dateKey: String(data.dateKey || d.id),
              branchName: String(data.branchName || 'الفرع الرئيسي'),
              totalSales: Number(data.totalSales || 0),
              cashSales: Number(data.cashSales || 0),
              cardSales: Number(data.cardSales || 0),
              walletSales: Number(data.walletSales || 0),
              creditSales: Number(data.creditSales || 0),
              expensesTotal: Number(data.expensesTotal || 0),
              refundsTotal: Number(data.refundsTotal || 0),
              ordersCount: Number(data.ordersCount || 0),
              refundsCount: Number(data.refundsCount || 0),
              lastOrderNumber: String(data.lastOrderNumber || ''),
              lastEventAtIso: String(data.lastEventAtIso || new Date().toISOString()),
            };
          }).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
          onFeedUpdate({
            storeId,
            dailySummaries,
            feedTruncation: { dailySummaries: snap.size >= FEED_LIMITS.dailySummaries },
            lastEventAtIso: new Date().toISOString(),
          });
        },
        handleSubErr(`stores/${storeId}/daily_summaries`)
      )
    );
  }

  const qOrders = storeFeedQuery(storeId, feedOwnerId, 'orders');
  unsubs.push(
    onSnapshot(
      qOrders,
      (snap) => {
        // Audit A-04: a deleted cloud order must also disappear from the other terminals.
        const removedOrderIds: string[] = [];
        const recentOrders: Order[] = incrementalFeed(snap, ordersCache, (d) => {
          const data = d.data();
          const summaryItems = Array.isArray(data.itemsSummary) ? data.itemsSummary : [];
          return {
            id: String(data.orderId || d.id),
            orderNumber: String(data.orderNumber || d.id),
            timestamp: new Date(String(data.createdAtIso || Date.now())).toLocaleTimeString('ar-EG', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            createdAtIso: String(data.createdAtIso || ''),
            branch: String(data.branchName || 'الفرع الرئيسي'),
            cashierName: String(data.cashierName || 'الكاشير'),
            orderType: (data.orderType || 'takeaway') as Order['orderType'],
            paymentMethod: (data.paymentMethod || 'cash') as Order['paymentMethod'],
            status: (data.status || 'completed') as Order['status'],
            subtotal: Number(data.subtotal || 0),
            taxAmount: Number(data.taxAmount || 0),
            discountAmount: Number(data.discountAmount || 0),
            total: Number(data.total || 0),
            customerName: data.customerName ? String(data.customerName) : undefined,
            items: summaryItems.map((it: { productId?: string; name?: string; qty?: number; unitPrice?: number }) => ({
              quantity: Math.max(0.001, Number(it.qty || 1)),
              appliedUnitPrice: Number(it.unitPrice || 0),
              product: {
                id: String(it.productId || 'item'),
                sku: '',
                barcode: '',
                nameAr: String(it.name || 'صنف'),
                nameEg: String(it.name || 'صنف'),
                nameEn: String(it.name || 'Item'),
                category: 'espresso_drinks',
                price: Number(it.unitPrice || 0),
                cost: 0,
                stock: 0,
                unit: 'قطعة',
                imageUrl: '',
                lowStockThreshold: 0,
              },
            })),
          };
        }, (removedIds) => removedOrderIds.push(...removedIds)).sort((a, b) =>
          (b.createdAtIso || '').localeCompare(a.createdAtIso || '')
        );
        onFeedUpdate({
          storeId,
          recentOrders,
          ...(removedOrderIds.length > 0 ? { deletedOrderIds: removedOrderIds } : {}),
          feedTruncation: { orders: snap.size >= FEED_LIMITS.orders },
          lastEventAtIso: new Date().toISOString(),
        });
      },
      handleSubErr(`stores/${storeId}/orders`)
    )
  );

  if (canReadZReports) {
    const qZReports = storeFeedQuery(storeId, feedOwnerId, 'zReports');
    unsubs.push(
      onSnapshot(
        qZReports,
        (snap) => {
          const recentZReports: ShiftZReport[] = incrementalFeed(snap, zReportsCache, (d) => {
            const data = d.data();
            return {
              id: String(data.reportId || d.id),
              shiftNumber: String(data.shiftNumber || ''),
              date: String(data.dateStr || ''),
              createdAtIso: String(data.closedAtIso || data.createdAtIso || ''),
              branch: String(data.branchName || 'الفرع الرئيسي'),
              cashierName: String(data.cashierName || 'الكاشير'),
              openingCash: Number(data.openingCash || 0),
              drawerPayouts: Number(data.drawerPayouts || 0),
              expectedCash: Number(data.expectedCash || 0),
              actualCashCounted: Number(data.actualCashCounted || 0),
              difference: Number(data.cashDifference || 0),
              visaTotal: Number(data.visaTotal || 0),
              actualVisaCounted: Number(data.actualVisaCounted || 0),
              instapayTotal: Number(data.instapayTotal || 0),
              actualInstapayCounted: Number(data.actualInstapayCounted || 0),
              totalExpectedAllMethods: Number(data.totalExpectedAllMethods || 0),
              totalActualAllMethods: Number(data.totalActualAllMethods || 0),
              totalDifferenceAllMethods: Number(data.totalDifferenceAllMethods || 0),
              ordersCount: Number(data.ordersCount || 0),
              totalShiftSales: Number(data.totalShiftSales || 0),
              refundsTotal: Number(data.refundsTotal || 0),
              notes: String(data.notes || ''),
            };
          }).sort((a, b) => b.id.localeCompare(a.id));
          onFeedUpdate({
            storeId,
            recentZReports,
            feedTruncation: { zReports: snap.size >= FEED_LIMITS.zReports },
            lastEventAtIso: new Date().toISOString(),
          });
        },
        handleSubErr(`stores/${storeId}/z_reports`)
      )
    );
  }

  if (canReadExpenses) {
    const qExpenses = storeFeedQuery(storeId, feedOwnerId, 'expenses');
    unsubs.push(
      onSnapshot(
        qExpenses,
        (snap) => {
          const recentExpenses: Expense[] = incrementalFeed(snap, expensesCache, (d) => {
            const data = d.data();
            return {
              id: String(data.expenseId || d.id),
              title: String(data.title || 'مصروف'),
              category: String(data.category || 'utilities'),
              amount: Number(data.amount || 0),
              date: String(data.dateStr || ''),
              createdAtIso: String(data.createdAtIso || ''),
              branch: String(data.branchName || 'الفرع الرئيسي'),
              paymentMethod: String(data.paymentMethod || 'خزينة الدرج'),
              approvedBy: String(data.approvedBy || 'الإدارة'),
              isEdited: Boolean(data.isEdited),
            };
          }).sort((a, b) => b.id.localeCompare(a.id));
          onFeedUpdate({
            storeId,
            recentExpenses,
            feedTruncation: { expenses: snap.size >= FEED_LIMITS.expenses },
            lastEventAtIso: new Date().toISOString(),
          });
        },
        handleSubErr(`stores/${storeId}/expenses`)
      )
    );
  }

  if (canReadAuditLogs) {
    const qAuditLogs = storeFeedQuery(storeId, feedOwnerId, 'auditLogs');
    unsubs.push(
      onSnapshot(
        qAuditLogs,
        (snap) => {
          const recentAuditLogs: AuditLogEntry[] = incrementalFeed(snap, auditLogsCache, (d) => {
            const data = d.data();
            return {
              id: String(data.logId || d.id),
              timestamp: String(data.timestampLabel || ''),
              actionType: (data.actionType || 'void_item') as AuditLogEntry['actionType'],
              title: String(data.title || ''),
              description: String(data.description || ''),
              reason: String(data.reason || ''),
              cashierName: String(data.cashierName || ''),
              approvedBy: data.approvedBy ? String(data.approvedBy) : undefined,
              orderNumber: data.orderNumber ? String(data.orderNumber) : undefined,
              amountImpact: Number(data.amountImpact || 0),
              isWaste: Boolean(data.isWaste),
            };
          }).sort((a, b) => b.id.localeCompare(a.id));
          onFeedUpdate({
            storeId,
            recentAuditLogs,
            feedTruncation: { auditLogs: snap.size >= FEED_LIMITS.auditLogs },
            lastEventAtIso: new Date().toISOString(),
          });
        },
        handleSubErr(`stores/${storeId}/audit_logs`)
      )
    );
  }

  if (canReadDevices) {
    const qDevices = storeFeedQuery(storeId, feedOwnerId, 'devices');
    unsubs.push(
      onSnapshot(
        qDevices,
        (snap) => {
          const connectedDevices: StoreDeviceHeartbeat[] = incrementalFeed(snap, devicesCache, (d) => {
            const data = d.data();
            return {
              ownerId: String(data.ownerId || feedOwnerId),
              storeId: String(data.storeId || storeId),
              deviceId: String(data.deviceId || d.id),
              deviceName: String(data.deviceName || 'جهاز حِسبة'),
              deviceRole: (data.deviceRole || 'pos') as StoreDeviceHeartbeat['deviceRole'],
              platform: (data.platform || 'web') as StoreDeviceHeartbeat['platform'],
              branchName: String(data.branchName || 'الفرع الرئيسي'),
              activeCashierName: String(data.activeCashierName || ''),
              isOnline: Boolean(data.isOnline),
              pendingOutboxCount: Number(data.pendingOutboxCount || 0),
              lastHeartbeatIso: String(data.lastHeartbeatIso || ''),
            };
          }).sort((a, b) => b.lastHeartbeatIso.localeCompare(a.lastHeartbeatIso));
          onFeedUpdate({
            storeId,
            connectedDevices,
            lastEventAtIso: new Date().toISOString(),
          });
        },
        handleSubErr(`stores/${storeId}/devices`)
      )
    );
  }

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

// ============================================================================
// MULTI-STAFF FIREBASE AUTHENTICATION & FIRESTORE RBAC MANAGEMENT
// ============================================================================

export type CloudStaffRole = 'manager' | 'accountant' | 'cashier' | 'kds';

export interface StoreStaffInviteRecord {
  inviteId: string;
  storeId: string;
  ownerId: string;
  emailLower: string;
  displayName: string;
  role: CloudStaffRole;
  branchId: string;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StoreStaffMemberRecord {
  uid: string;
  storeId: string;
  ownerId: string;
  emailLower: string;
  displayName: string;
  role: CloudStaffRole;
  branchId: string;
  inviteCode: string;
  active: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

function generateSecureInviteCode(): string {
  const bytes = new Uint8Array(6);
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `INV_${hex}`;
}

export async function createStoreStaffInvite(params: {
  user: User;
  storeId?: string;
  brandName: string;
  businessType: string;
  email: string;
  displayName: string;
  role: CloudStaffRole;
  branchId?: string;
}): Promise<StoreStaffInviteRecord> {
  const { user, brandName, businessType } = params;
  const emailLower = String(params.email || '').trim().toLowerCase().slice(0, 254);
  if (!emailLower || !emailLower.includes('@')) {
    throw new Error('يرجى إدخال بريد Google صحيح للموظف.');
  }
  const cleanName = String(params.displayName || '').trim().slice(0, 120);
  if (!cleanName) {
    throw new Error('يرجى إدخال اسم الموظف.');
  }

  const uid = sanitizeId(user.uid, 128);
  const resolvedStoreId = params.storeId
    ? sanitizeId(params.storeId, 128)
    : await ensureStoreProfileExists({ user, brandName, businessType });
  if (params.storeId) {
    await ensureStoreProfileExists({ user, brandName, businessType });
  }

  const inviteId = generateSecureInviteCode();
  const safeBranchId = sanitizeId(params.branchId || 'b1', 64);
  const path = `stores/${resolvedStoreId}/staff_invites/${inviteId}`;

  try {
    await setDoc(doc(db, 'stores', resolvedStoreId, 'staff_invites', inviteId), {
      inviteId,
      storeId: resolvedStoreId,
      ownerId: uid,
      emailLower,
      displayName: cleanName,
      role: params.role,
      branchId: safeBranchId,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const now = Date.now();
    return {
      inviteId,
      storeId: resolvedStoreId,
      ownerId: uid,
      emailLower,
      displayName: cleanName,
      role: params.role,
      branchId: safeBranchId,
      active: true,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setStoreStaffInviteActive(params: {
  storeId: string;
  inviteId: string;
  active: boolean;
}): Promise<void> {
  const cleanStoreId = sanitizeId(params.storeId, 128);
  const cleanInviteId = sanitizeId(params.inviteId, 64);
  const path = `stores/${cleanStoreId}/staff_invites/${cleanInviteId}`;
  try {
    await updateDoc(doc(db, 'stores', cleanStoreId, 'staff_invites', cleanInviteId), {
      active: Boolean(params.active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setStoreStaffMemberAccess(params: {
  storeId: string;
  staffUid: string;
  active: boolean;
  role?: CloudStaffRole;
  branchId?: string;
}): Promise<void> {
  const cleanStoreId = sanitizeId(params.storeId, 128);
  const cleanStaffUid = sanitizeId(params.staffUid, 128);
  const path = `stores/${cleanStoreId}/staff/${cleanStaffUid}`;
  const updates: Record<string, unknown> = {
    active: Boolean(params.active),
    updatedAt: serverTimestamp(),
  };
  if (params.role) updates.role = params.role;
  if (params.branchId) updates.branchId = sanitizeId(params.branchId, 64);

  try {
    await updateDoc(doc(db, 'stores', cleanStoreId, 'staff', cleanStaffUid), updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listStoreStaffAndInvites(params: {
  user: User;
  storeId?: string;
}): Promise<{
  invites: StoreStaffInviteRecord[];
  members: StoreStaffMemberRecord[];
}> {
  const uid = sanitizeId(params.user.uid, 128);
  const cleanStoreId = sanitizeId(params.storeId || getActiveStoreCloudCode(uid), 128);
  try {
    const [invSnap, memSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'stores', cleanStoreId, 'staff_invites'),
          where('ownerId', '==', uid),
          limit(50)
        )
      ),
      getDocs(
        query(
          collection(db, 'stores', cleanStoreId, 'staff'),
          where('ownerId', '==', uid),
          limit(50)
        )
      ),
    ]);

    const invites: StoreStaffInviteRecord[] = invSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          inviteId: String(data.inviteId || d.id),
          storeId: String(data.storeId || cleanStoreId),
          ownerId: String(data.ownerId || uid),
          emailLower: String(data.emailLower || ''),
          displayName: String(data.displayName || ''),
          role: (data.role || 'cashier') as CloudStaffRole,
          branchId: String(data.branchId || 'b1'),
          active: Boolean(data.active),
          createdAtMs: toTimestampMs(data.createdAt),
          updatedAtMs: toTimestampMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);

    const members: StoreStaffMemberRecord[] = memSnap.docs
      .map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid || d.id),
          storeId: String(data.storeId || cleanStoreId),
          ownerId: String(data.ownerId || uid),
          emailLower: String(data.emailLower || ''),
          displayName: String(data.displayName || ''),
          role: (data.role || 'cashier') as CloudStaffRole,
          branchId: String(data.branchId || 'b1'),
          inviteCode: String(data.inviteCode || ''),
          active: Boolean(data.active),
          createdAtMs: toTimestampMs(data.createdAt),
          updatedAtMs: toTimestampMs(data.updatedAt),
        };
      })
      .sort((a, b) => b.updatedAtMs - a.updatedAtMs);

    return { invites, members };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `stores/${cleanStoreId}/staff`);
  }
}

export async function claimStoreStaffInvite(params: {
  user: User;
  storeId: string;
  inviteCode: string;
}): Promise<StoreStaffMemberRecord> {
  const { user } = params;
  if (!user.email || !user.emailVerified) {
    throw new Error('يجب تسجيل الدخول بحساب Google موثق البريد لقبول دعوة الموظف.');
  }
  const emailLower = user.email.trim().toLowerCase().slice(0, 254);
  const cleanStoreId = sanitizeId(params.storeId, 128);
  const cleanInviteCode = sanitizeId(params.inviteCode.trim().toUpperCase(), 64);
  const uid = sanitizeId(user.uid, 128);
  const invitePath = `stores/${cleanStoreId}/staff_invites/${cleanInviteCode}`;
  const staffPath = `stores/${cleanStoreId}/staff/${uid}`;

  let inviteData: Record<string, unknown> | undefined;
  try {
    const inviteSnap = await getDoc(doc(db, 'stores', cleanStoreId, 'staff_invites', cleanInviteCode));
    if (!inviteSnap.exists()) {
      throw new Error('كود الدعوة غير موجود أو لا يطابق بريدك الإلكتروني.');
    }
    inviteData = inviteSnap.data() as Record<string, unknown>;
  } catch (error) {
    if (error instanceof Error && error.message.includes('كود الدعوة غير موجود')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.GET, invitePath);
  }

  if (!inviteData || inviteData.active !== true) {
    throw new Error('تم إيقاف أو انتهاء صلاحية هذه الدعوة من قِبل المالك.');
  }
  if (String(inviteData.emailLower || '').toLowerCase() !== emailLower) {
    throw new Error('هذه الدعوة مخصصة لبريد Google آخر غير البريد المسجل حالياً.');
  }

  const ownerId = sanitizeId(String(inviteData.ownerId || ''), 128);
  const displayName = String(inviteData.displayName || user.displayName || emailLower).slice(0, 120);
  const role = String(inviteData.role || 'cashier') as CloudStaffRole;
  const branchId = sanitizeId(String(inviteData.branchId || 'b1'), 64);

  try {
    await setDoc(doc(db, 'stores', cleanStoreId, 'staff', uid), {
      uid,
      storeId: cleanStoreId,
      ownerId,
      emailLower,
      displayName,
      role,
      branchId,
      inviteCode: cleanInviteCode,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setActiveStoreCloudCode(cleanStoreId);
    const now = Date.now();
    return {
      uid,
      storeId: cleanStoreId,
      ownerId,
      emailLower,
      displayName,
      role,
      branchId,
      inviteCode: cleanInviteCode,
      active: true,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, staffPath);
  }
}

export async function resolveSignedInStoreMembership(params: {
  user: User;
  storeId?: string;
}): Promise<StoreStaffMemberRecord | null> {
  const uid = sanitizeId(params.user.uid, 128);
  const cleanStoreId = sanitizeId(params.storeId || getActiveStoreCloudCode(uid), 128);
  try {
    const snap = await getDoc(doc(db, 'stores', cleanStoreId, 'staff', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid || uid),
      storeId: String(data.storeId || cleanStoreId),
      ownerId: String(data.ownerId || ''),
      emailLower: String(data.emailLower || ''),
      displayName: String(data.displayName || ''),
      role: (data.role || 'cashier') as CloudStaffRole,
      branchId: String(data.branchId || 'b1'),
      inviteCode: String(data.inviteCode || ''),
      active: Boolean(data.active),
      createdAtMs: toTimestampMs(data.createdAt),
      updatedAtMs: toTimestampMs(data.updatedAt),
    };
  } catch {
    return null;
  }
}




