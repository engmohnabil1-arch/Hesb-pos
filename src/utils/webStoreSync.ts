import {
  AuditLogEntry,
  BOMRecipe,
  BusinessActivityMode,
  CafeTable,
  DeliveryCustomer,
  DeliveryDriver,
  DynamicMenuCategory,
  Employee,
  Expense,
  KdsTicket,
  Order,
  PairedPosDevice,
  Product,
  ReceiptSettings,
  ShiftZReport,
  Supplier,
  WholesaleCustomer,
} from '../types';
import {
  getOrCreateDeviceSerial,
  getPublicShareableOrigin,
  isClientBundleLocked,
} from './licenseManager';
import { auth as firebaseAuth } from './firebaseSync';
import { getSavedLanServerOrigin } from './lanClient';

export interface WebSyncDevicePresence {
  deviceId: string;
  deviceName: string;
  deviceRole: 'pos' | 'admin' | 'kds' | 'full';
  branchName: string;
  cashierName?: string;
  lastSeenIso: string;
}

export interface WebStoreSyncPayload {
  orders?: Order[];
  products?: Product[];
  customCategories?: DynamicMenuCategory[];
  recipes?: BOMRecipe[];
  kdsTickets?: KdsTicket[];
  tables?: CafeTable[];
  expenses?: Expense[];
  zReports?: ShiftZReport[];
  auditLogs?: AuditLogEntry[];
  suppliers?: Supplier[];
  employees?: Employee[];
  wholesaleCustomers?: WholesaleCustomer[];
  drivers?: DeliveryDriver[];
  deliveryCustomers?: DeliveryCustomer[];
  receiptSettings?: ReceiptSettings;
  pairedDevices?: PairedPosDevice[];
  hubs?: Record<string, unknown>;
}

export class SyncVersionConflictError extends Error {
  serverVersion: number;
  serverData: WebStoreSyncPayload;
  updatedAtIso: string;
  connectedDevices: WebSyncDevicePresence[];

  constructor(params: {
    message: string;
    serverVersion: number;
    serverData?: WebStoreSyncPayload;
    updatedAtIso?: string;
    connectedDevices?: WebSyncDevicePresence[];
  }) {
    super(params.message);
    this.name = 'SyncVersionConflictError';
    this.serverVersion = params.serverVersion;
    this.serverData = params.serverData || {};
    this.updatedAtIso = params.updatedAtIso || new Date().toISOString();
    this.connectedDevices = params.connectedDevices || [];
  }
}

export class SyncRoomNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SyncRoomNotFoundError';
  }
}

export interface WebStoreSyncSession {
  storeCode: string;
  sectorKey: string;
  sessionToken: string;
  storeName: string;
  businessType: BusinessActivityMode;
  apiOrigin?: string;
  pairedAtIso: string;
}

export interface WebStoreSyncStateResponse {
  ok: boolean;
  storeCode: string;
  sectorKey: string;
  storeName: string;
  businessType: BusinessActivityMode;
  syncVersion: number;
  updatedAtIso: string;
  updatedByDeviceId?: string;
  connectedDevices: WebSyncDevicePresence[];
  data: WebStoreSyncPayload;
  error?: string;
}

const WEB_SYNC_SESSION_KEY = 'hisba_web_store_sync_session_v1';
const WEB_SYNC_LAST_VER_KEY = 'hisba_web_store_sync_version_v1';
const DEVICE_ID_STORAGE_KEY = 'hisba_web_sync_device_id_v1';

export function getOrCreateWebSyncDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing && existing.trim()) return existing.trim();
    const fresh = `WEB-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;
    localStorage.setItem(DEVICE_ID_STORAGE_KEY, fresh);
    return fresh;
  } catch {
    return `WEB-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
  }
}

export function normalizeStoreCodeInput(raw: string): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);
}

export function resolveWebSyncApiBase(customOrigin?: string): string {
  if (typeof window === 'undefined') return '';
  if (customOrigin && /^https?:\/\//i.test(customOrigin.trim())) {
    return customOrigin.trim().replace(/\/+$/, '');
  }
  // SECURITY (audit ANDROID-PHASE3): the Android tablet app has no same-origin server, so its
  // saved shop-PC LAN origin (Settings > LAN client card) is the sync base. Web/Electron return
  // null here and keep the original same-origin/public-origin resolution below.
  const lanOrigin = getSavedLanServerOrigin();
  if (lanOrigin) return lanOrigin;
  const proto = window.location.protocol;
  if (!isClientBundleLocked() && (proto === 'http:' || proto === 'https:')) {
    return window.location.origin.replace(/\/+$/, '');
  }
  const shared = getPublicShareableOrigin();
  return (shared || '').replace(/\/+$/, '');
}

export function getSavedWebStoreSyncSession(): WebStoreSyncSession | null {
  try {
    const raw = localStorage.getItem(WEB_SYNC_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WebStoreSyncSession;
    if (!parsed?.storeCode || !parsed?.sessionToken || !parsed?.sectorKey) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveWebStoreSyncSession(session: WebStoreSyncSession | null): void {
  try {
    if (!session) {
      localStorage.removeItem(WEB_SYNC_SESSION_KEY);
      localStorage.removeItem(WEB_SYNC_LAST_VER_KEY);
      window.dispatchEvent(new CustomEvent('hisba-web-sync-changed', { detail: null }));
      return;
    }
    localStorage.setItem(WEB_SYNC_SESSION_KEY, JSON.stringify(session));
    window.dispatchEvent(new CustomEvent('hisba-web-sync-changed', { detail: session }));
  } catch {
    // ignore storage errors
  }
}

function getVersionStorageKey(storeCode?: string, sectorKey?: string): string {
  if (storeCode && sectorKey) {
    return `${WEB_SYNC_LAST_VER_KEY}_${storeCode}_${sectorKey}`;
  }
  return WEB_SYNC_LAST_VER_KEY;
}

export function getSavedSyncVersion(storeCode?: string, sectorKey?: string): number {
  try {
    const scopedKey = getVersionStorageKey(storeCode, sectorKey);
    const rawVal =
      localStorage.getItem(scopedKey) ??
      localStorage.getItem(WEB_SYNC_LAST_VER_KEY) ??
      '0';
    const raw = Number(rawVal);
    return Number.isFinite(raw) ? raw : 0;
  } catch {
    return 0;
  }
}

export function saveSyncVersion(v: number, storeCode?: string, sectorKey?: string): void {
  try {
    localStorage.setItem(getVersionStorageKey(storeCode, sectorKey), String(v));
    localStorage.setItem(WEB_SYNC_LAST_VER_KEY, String(v));
  } catch {
    // ignore
  }
}

export async function pairWebStoreSyncRoom(params: {
  storeCode: string;
  syncPin: string;
  action?: 'auto' | 'create' | 'join';
  sectorKey: string;
  businessType: BusinessActivityMode;
  storeName: string;
  deviceRole: 'pos' | 'admin' | 'kds' | 'full';
  deviceName: string;
  branchName: string;
  apiOrigin?: string;
}): Promise<WebStoreSyncSession> {
  const cleanCode = normalizeStoreCodeInput(params.storeCode);
  if (cleanCode.length < 3) {
    throw new Error('كود ربط المتجر يجب أن يكون 3 أحرف أو أرقام إنجليزية على الأقل.');
  }
  const cleanPin = String(params.syncPin || '').trim();
  if (cleanPin.length < 4) {
    throw new Error('رمز الأمان السحابي (PIN) يجب أن لا يقل عن 4 أرقام.');
  }

  const base = resolveWebSyncApiBase(params.apiOrigin);
  const endpoint = `${base}/api/store-sync/pair`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    // SECURITY (audit C-04): pairing a NEW device now needs the owner's session on that device,
    // or the store token the device already holds. Both are attached here.
    const previousSession = getSavedWebStoreSyncSession();
    const previousSessionToken =
      previousSession &&
      previousSession.storeCode === cleanCode &&
      previousSession.sectorKey === params.sectorKey
        ? previousSession.sessionToken
        : '';
    const deviceSerial = getOrCreateDeviceSerial();
    const ownerToken = await firebaseAuth.currentUser?.getIdToken().catch(() => '') || '';
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-hesba-device-serial': deviceSerial,
        ...(ownerToken ? { Authorization: `Bearer ${ownerToken}` } : {}),
      },
      signal: controller.signal,
      body: JSON.stringify({
        storeCode: cleanCode,
        syncPin: cleanPin,
        action: params.action || 'auto',
        sectorKey: params.sectorKey,
        businessType: params.businessType,
        storeName: params.storeName,
        deviceId: getOrCreateWebSyncDeviceId(),
        deviceSerial,
        deviceName: params.deviceName,
        deviceRole: params.deviceRole,
        branchName: params.branchName,
        sessionToken: previousSessionToken,
      }),
    });
    const data = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      sessionToken?: string;
      storeCode?: string;
      sectorKey?: string;
      storeName?: string;
      businessType?: BusinessActivityMode;
      syncVersion?: number;
    };
    if (!resp.ok || !data.ok || !data.sessionToken) {
      throw new Error(data.error || `تعذر ربط المتجر أونلاين (HTTP ${resp.status})`);
    }
    const session: WebStoreSyncSession = {
      storeCode: data.storeCode || cleanCode,
      sectorKey: data.sectorKey || params.sectorKey,
      sessionToken: data.sessionToken,
      storeName: data.storeName || params.storeName,
      businessType: data.businessType || params.businessType,
      apiOrigin: base || undefined,
      pairedAtIso: new Date().toISOString(),
    };
    saveWebStoreSyncSession(session);
    if (typeof data.syncVersion === 'number' && data.syncVersion > 0) {
      saveSyncVersion(data.syncVersion, session.storeCode, session.sectorKey);
    }
    return session;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('انتهت مهلة الاتصال بالخادم أثناء الربط — تأكد من الإنترنت وحاول مجدداً.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchWebStoreSyncState(
  session: WebStoreSyncSession
): Promise<WebStoreSyncStateResponse> {
  const base = resolveWebSyncApiBase(session.apiOrigin);
  const url = `${base}/api/store-sync/state?storeCode=${encodeURIComponent(
    session.storeCode
  )}&sectorKey=${encodeURIComponent(session.sectorKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const deviceSerial = getOrCreateDeviceSerial();
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${session.sessionToken}`,
        'x-hesba-device-serial': deviceSerial,
      },
      signal: controller.signal,
    });
    const data = (await resp.json().catch(() => ({}))) as WebStoreSyncStateResponse & {
      code?: string;
    };
    if (resp.status === 404 || data.code === 'SYNC_ROOM_NOT_FOUND') {
      throw new SyncRoomNotFoundError(
        data.error || 'غرفة المزامنة غير موجودة على الخادم حالياً.'
      );
    }
    if (!resp.ok || !data.ok) {
      throw new Error(data.error || `فشل جلب المزامنة أونلاين (HTTP ${resp.status})`);
    }
    if (typeof data.syncVersion === 'number') {
      saveSyncVersion(data.syncVersion, session.storeCode, session.sectorKey);
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

export async function pushWebStoreSyncDelta(params: {
  session: WebStoreSyncSession;
  deviceRole: 'pos' | 'admin' | 'kds' | 'full';
  deviceName: string;
  branchName: string;
  cashierName?: string;
  storeName?: string;
  data: WebStoreSyncPayload;
  replaceKeys?: Array<keyof WebStoreSyncPayload>;
  expectedVersion?: number;
  forceOverwrite?: boolean;
}): Promise<{ syncVersion: number; updatedAtIso: string; connectedDevices: WebSyncDevicePresence[] }> {
  const base = resolveWebSyncApiBase(params.session.apiOrigin);
  const url = `${base}/api/store-sync/push`;
  const effectiveExpectedVersion =
    typeof params.expectedVersion === 'number' && params.expectedVersion > 0
      ? params.expectedVersion
      : getSavedSyncVersion(params.session.storeCode, params.session.sectorKey) || undefined;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18000);
  try {
    const deviceSerial = getOrCreateDeviceSerial();
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.session.sessionToken}`,
        'x-hesba-device-serial': deviceSerial,
      },
      signal: controller.signal,
      body: JSON.stringify({
        storeCode: params.session.storeCode,
        sectorKey: params.session.sectorKey,
        deviceId: getOrCreateWebSyncDeviceId(),
        deviceSerial,
        deviceRole: params.deviceRole,
        deviceName: params.deviceName,
        branchName: params.branchName,
        cashierName: params.cashierName,
        storeName: params.storeName,
        replaceKeys: params.replaceKeys,
        expectedVersion: effectiveExpectedVersion,
        forceOverwrite: Boolean(params.forceOverwrite),
        data: params.data,
      }),
    });
    const res = (await resp.json().catch(() => ({}))) as {
      ok?: boolean;
      code?: string;
      error?: string;
      serverVersion?: number;
      syncVersion?: number;
      updatedAtIso?: string;
      connectedDevices?: WebSyncDevicePresence[];
      data?: WebStoreSyncPayload;
    };
    if (resp.status === 409 || res.code === 'SYNC_VERSION_CONFLICT') {
      const serverVer = Number(res.serverVersion ?? res.syncVersion ?? 0);
      if (serverVer > 0) {
        saveSyncVersion(serverVer, params.session.storeCode, params.session.sectorKey);
      }
      throw new SyncVersionConflictError({
        message: res.error || 'تعارض إصدار المزامنة على الخادم',
        serverVersion: serverVer,
        serverData: res.data,
        updatedAtIso: res.updatedAtIso,
        connectedDevices: res.connectedDevices,
      });
    }
    if (resp.status === 404 || res.code === 'SYNC_ROOM_NOT_FOUND') {
      throw new SyncRoomNotFoundError(
        res.error || 'غرفة المزامنة غير موجودة على الخادم حالياً.'
      );
    }
    if (!resp.ok || !res.ok) {
      throw new Error(res.error || `فشل إرسال المزامنة أونلاين (HTTP ${resp.status})`);
    }
    if (typeof res.syncVersion === 'number') {
      saveSyncVersion(res.syncVersion, params.session.storeCode, params.session.sectorKey);
    }
    return {
      syncVersion: res.syncVersion || 0,
      updatedAtIso: res.updatedAtIso || new Date().toISOString(),
      connectedDevices: res.connectedDevices || [],
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function subscribeWebStoreSyncStream(params: {
  session: WebStoreSyncSession;
  onUpdate: (event: {
    type: string;
    syncVersion: number;
    updatedAtIso: string;
    updatedByDeviceId?: string;
    connectedDevices?: WebSyncDevicePresence[];
  }) => void;
  onConnectionChange?: (connected: boolean) => void;
}): () => void {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    return () => {};
  }
  const base = resolveWebSyncApiBase(params.session.apiOrigin);
  const deviceId = getOrCreateWebSyncDeviceId();

  let closed = false;
  let es: EventSource | null = null;
  let reconnectTimer: number | null = null;

  const connect = async () => {
    if (closed) return;
    try {
      const deviceSerial = getOrCreateDeviceSerial();
      const ticketResp = await fetch(`${base}/api/store-sync/sse-ticket`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-hesba-sync-token': params.session.sessionToken,
          'x-hesba-device-serial': deviceSerial,
        },
        body: JSON.stringify({
          storeCode: params.session.storeCode,
          sectorKey: params.session.sectorKey,
          deviceId,
          deviceSerial,
        }),
      });
      const ticketData = (await ticketResp.json().catch(() => null)) as {
        ok?: boolean;
        ticket?: string;
      } | null;
      if (closed) return;
      if (!ticketResp.ok || !ticketData?.ok || !ticketData.ticket) {
        params.onConnectionChange?.(false);
        reconnectTimer = window.setTimeout(() => {
          void connect();
        }, 5000);
        return;
      }

      const streamUrl = `${base}/api/store-sync/stream?storeCode=${encodeURIComponent(
        params.session.storeCode
      )}&sectorKey=${encodeURIComponent(params.session.sectorKey)}&ticket=${encodeURIComponent(
        ticketData.ticket
      )}&deviceId=${encodeURIComponent(deviceId)}`;

      es = new EventSource(streamUrl);
      es.onopen = () => {
        params.onConnectionChange?.(true);
      };
      es.onmessage = (ev) => {
        try {
          const parsed = JSON.parse(ev.data);
          if (parsed && typeof parsed === 'object') {
            params.onUpdate(parsed);
          }
        } catch {
          // ignore keepalive parse
        }
      };
      es.onerror = () => {
        params.onConnectionChange?.(false);
        try {
          es?.close();
        } catch {}
        if (!closed) {
          reconnectTimer = window.setTimeout(() => {
            void connect();
          }, 5000);
        }
      };
    } catch {
      params.onConnectionChange?.(false);
      if (!closed) {
        reconnectTimer = window.setTimeout(() => {
          void connect();
        }, 5000);
      }
    }
  };

  void connect();

  return () => {
    closed = true;
    if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
    try {
      es?.close();
    } catch {}
  };
}

// SECURITY (audit E-01): privileged cloud endpoints (/api/einvoice/*, /api/menu/parse-images)
// require an authenticated owner Firebase session or an active non-KDS paired store session,
// rather than the public HTML hardware token.
export async function getPrivilegedApiAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (typeof window === 'undefined') return headers;
  const ownerToken = (await firebaseAuth.currentUser?.getIdToken().catch(() => '')) || '';
  if (ownerToken) {
    headers.Authorization = `Bearer ${ownerToken}`;
  }
  const session = getSavedWebStoreSyncSession();
  if (session?.sessionToken && session?.storeCode) {
    headers['x-hesba-sync-token'] = session.sessionToken;
    headers['x-hesba-store-code'] = session.storeCode;
    if (session.sectorKey) {
      headers['x-hesba-sector-key'] = session.sectorKey;
    }
  }
  return headers;
}

