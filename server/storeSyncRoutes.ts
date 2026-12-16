// Store-sync routes: pairing, state, push merge, SSE stream, public QR menu & QR orders.
// Extracted verbatim from server.ts (Phase 7, step 25) — behaviour unchanged.
// Injected deps: room read/write/mutate/format wrappers, SSE subscriber map,
// owner gate, hasVerifiedOwnerToken, and HESBA_SYNC_DIR. The push rate limiter
// and the QR order limiter are constructed inside (they were part of the block).
import type { Express, Request, Response } from 'express';
import type { NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import { mergeStockLedgerRecords } from '../src/shared/stockLedgerMerge.ts';
import { createSlidingWindowRateLimiter, requestIp } from './httpGuards.ts';
import { QrOrderRateLimiter } from './qrOrderLimiter.ts';
import {
  getRoomKey,
  hashSyncPin,
  sanitizeRoomCode,
  sanitizeSectorKey,
  sha256Hex,
  verifySessionToken,
  verifySyncPin,
} from './storeSyncRooms.ts';
import { mergeByIdArray, reconcileProductStock } from './storeSyncRoomStore.ts';
import type { StoredSyncRoom, SyncRoomMutation } from './storeSyncRoomStore.ts';
import { hasVerifiedBootstrapOwnerToken } from './ownerAuth.ts';
import { isDeviceLicenseRevoked, normalizeDeviceSerial } from './saasDeviceStatus.ts';

export interface StoreSyncRoutesDeps {
  readSyncRoom: (storeCode: string, sectorKey: string) => StoredSyncRoom | null;
  writeSyncRoomAtomic: (room: StoredSyncRoom) => void;
  mutateSyncRoom: <T,>(
    storeCode: string,
    sectorKey: string,
    mutator: (current: StoredSyncRoom | null) => SyncRoomMutation<T>,
  ) => Promise<T>;
  formatConnectedDevicesList: (room: StoredSyncRoom) => unknown;
  sseRoomSubscribers: Map<string, Set<Response>>;
  requireVerifiedOwner: (req: Request, res: Response, next: NextFunction) => void;
  syncDir: string;
}

export function registerStoreSyncRoutes(app: Express, deps: StoreSyncRoutesDeps) {
  const {
    readSyncRoom,
    writeSyncRoomAtomic,
    mutateSyncRoom,
    formatConnectedDevicesList,
    sseRoomSubscribers,
    requireVerifiedOwner,
  } = deps;
  const HESBA_SYNC_DIR = deps.syncDir;

// SECURITY (audit H-02): room payload keys a device role may never READ or WRITE. /push already
// enforced these on writes (403 for destructive replaceKeys, silent skip for routine merges);
// /state and the /push 409-conflict body returned the whole room to any valid token, so a KDS
// or POS token could read staff, pricing config and financial settings it cannot write. The
// read-side filter below applies the exact same sets, resolved from the token-bound role.
type SyncDeviceRole = 'pos' | 'admin' | 'kds' | 'full';
const EMPTY_SYNC_PROTECTED_KEYS = new Set<string>();
const KDS_PROTECTED_KEYS = new Set([
  'employees',
  'receiptSettings',
  'suppliers',
  'wholesaleCustomers',
  'drivers',
  'expenses',
  'zReports',
  'pairedDevices',
]);
const POS_PROTECTED_KEYS = new Set(['employees', 'receiptSettings', 'pairedDevices']);

const protectedKeysForSyncRole = (role: SyncDeviceRole): ReadonlySet<string> =>
  role === 'kds' ? KDS_PROTECTED_KEYS : role === 'pos' ? POS_PROTECTED_KEYS : EMPTY_SYNC_PROTECTED_KEYS;

// SECURITY (audit C-05): tokens without a boundRole in legacy rooms default to 'pos', never 'full'.
const resolveBoundSyncRole = (
  room: StoredSyncRoom,
  presentedToken: string,
  requestedRole?: unknown
): SyncDeviceRole => {
  const boundRole = presentedToken ? room.sessionTokenRoles?.[sha256Hex(presentedToken)] : undefined;
  if (boundRole === 'pos' || boundRole === 'admin' || boundRole === 'kds' || boundRole === 'full') {
    return boundRole;
  }
  return requestedRole === 'kds' ? 'kds' : 'pos';
};

const filterSyncDataForRole = (
  data: Record<string, unknown>,
  role: SyncDeviceRole
): Record<string, unknown> => {
  const protectedKeys = protectedKeysForSyncRole(role);
  if (protectedKeys.size === 0) return data;
  const filtered: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (!protectedKeys.has(key)) filtered[key] = value;
  }
  return filtered;
};

const syncPinFailures = new Map<string, { count: number; lockUntilMs: number }>();
const SYNC_PIN_MAX_FAILURES = 5;
const SYNC_PIN_LOCKOUT_MS = 15 * 60 * 1000;
// SECURITY (audit M-09): pairing a brand-new storeCode is unauthenticated by design (that is
// how a shop bootstraps), so it needs a ceiling — otherwise anyone can create unlimited rooms
// and fill the disk. 20 new rooms per hour per IP is far above any real deployment.
const roomCreationsByIp = new Map<string, number[]>();
const ROOM_CREATION_WINDOW_MS = 60 * 60 * 1000;
const ROOM_CREATION_MAX_PER_WINDOW = 20;

const allowRoomCreation = (ip: string): boolean => {
  const now = Date.now();
  const recent = (roomCreationsByIp.get(ip) || []).filter((ts) => now - ts < ROOM_CREATION_WINDOW_MS);
  if (recent.length >= ROOM_CREATION_MAX_PER_WINDOW) {
    roomCreationsByIp.set(ip, recent);
    return false;
  }
  recent.push(now);
  roomCreationsByIp.set(ip, recent);
  if (roomCreationsByIp.size > 5000) {
    for (const [key, stamps] of roomCreationsByIp) {
      if (!stamps.some((ts) => now - ts < ROOM_CREATION_WINDOW_MS)) roomCreationsByIp.delete(key);
    }
  }
  return true;
};

app.post('/api/store-sync/pair', async (req: Request, res: Response) => {
  try {
    const storeCode = sanitizeRoomCode(req.body?.storeCode);
    const syncPin = String(req.body?.syncPin || '').trim();
    const action = String(req.body?.action || 'auto');
    const sectorKey = sanitizeSectorKey(req.body?.sectorKey || req.body?.businessType);
    const businessType = String(req.body?.businessType || sectorKey).trim() || 'restaurant_cafe';
    const storeName = String(req.body?.storeName || 'حِسبة POS').trim().slice(0, 120);
    const deviceId = String(req.body?.deviceId || `DEV-${Date.now()}`).trim().slice(0, 64);
    const deviceName = String(req.body?.deviceName || 'جهاز متصفح').trim().slice(0, 80);
    const rawRole = req.body?.deviceRole;
    const explicitRequestedRole: 'pos' | 'admin' | 'kds' | 'full' | undefined =
      rawRole === 'pos' || rawRole === 'admin' || rawRole === 'kds' || rawRole === 'full'
        ? rawRole
        : undefined;
    const requestedRole: 'pos' | 'admin' | 'kds' | 'full' = explicitRequestedRole || 'full';
    const roleRank: Record<'kds' | 'pos' | 'admin' | 'full', number> = {
      kds: 1,
      pos: 2,
      admin: 3,
      full: 4,
    };
    let deviceRole: 'pos' | 'admin' | 'kds' | 'full' = requestedRole;
    const branchName = String(req.body?.branchName || 'الفرع الرئيسي').trim().slice(0, 80);
    // SECURITY (audit D): bind SaaS deviceSerial to sync pairing & reject suspended/revoked terminals.
    const presentedSerial = normalizeDeviceSerial(
      req.body?.deviceSerial || req.get('x-hesba-device-serial')
    );
    if (presentedSerial && isDeviceLicenseRevoked(HESBA_SYNC_DIR, presentedSerial)) {
      res.status(403).json({
        ok: false,
        code: 'DEVICE_LICENSE_REVOKED',
        error: 'تم تعليق أو إيقاف ترخيص هذا الجهاز ولا يمكن ربطه بالمزامنة السحابية.',
      });
      return;
    }

    if (storeCode.length < 3) {
      res.status(400).json({
        ok: false,
        error: 'كود ربط المتجر يجب أن يتكون من 3 أحرف أو أرقام إنجليزية على الأقل.',
      });
      return;
    }
    if (syncPin.length < 4) {
      res.status(400).json({
        ok: false,
        error: 'رمز الأمان (PIN) يجب أن يتكون من 4 أرقام أو أحرف على الأقل.',
      });
      return;
    }

    const clientIp = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const throttleKey = `${clientIp}::${storeCode}::${sectorKey}`;
    const existingThrottle = syncPinFailures.get(throttleKey);
    if (existingThrottle && existingThrottle.lockUntilMs > Date.now()) {
      res.status(429).json({
        ok: false,
        error: 'تم حظر محاولات الربط مؤقتاً لكثرة المحاولات الخاطئة. انتظر 15 دقيقة.',
      });
      return;
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = sha256Hex(rawToken);
    const nowIso = new Date().toISOString();

    let room = readSyncRoom(storeCode, sectorKey);
    if (room) {
      if (!verifySyncPin(syncPin, room.pinSalt, room.pinHash)) {
        const nextCount = (existingThrottle?.count || 0) + 1;
        syncPinFailures.set(throttleKey, {
          count: nextCount,
          lockUntilMs: nextCount >= SYNC_PIN_MAX_FAILURES ? Date.now() + SYNC_PIN_LOCKOUT_MS : 0,
        });
        // SECURITY (audit M-08): failed pairings were invisible to the operator.
        console.warn(
          '[Hesba Sync] Wrong sync PIN for',
          storeCode,
          'from',
          clientIp,
          `(attempt ${nextCount}/${SYNC_PIN_MAX_FAILURES})`
        );
        res.status(403).json({
          ok: false,
          error: 'رمز الأمان (PIN) غير صحيح لهذا الكود.',
        });
        return;
      }
      syncPinFailures.delete(throttleKey);
      // SECURITY (audit C-04): a plain POS device has to *prove* it already belongs to this store
      // (it holds a live session token). Without this, knowing the 4-digit sync PIN was enough
      // for anyone to inject themselves into the room as a "full" admin device — the PIN is
      // short, and the code of a store is printed on its QR menu.
      //
      // SECURITY (audit H-05): this proof used to be SKIPPED whenever the caller claimed
      // deviceRole:'admin' or action:'create'. Both values are chosen by the caller, so the
      // check was decorative: the PIN alone was enough again. The proof is now unconditional
      // for an existing room. HESBA_ALLOW_PIN_ONLY_PAIRING=1 restores PIN-only pairing for
      // fully offline LAN deployments that have no Firebase project at all.
      const presentedToken = String(req.body?.sessionToken || '').trim();
      const presentedTokenHash = presentedToken ? sha256Hex(presentedToken) : '';
      const knownTokens = Array.isArray(room.sessionTokenHashes) ? room.sessionTokenHashes : [];
      const tokenAccepted =
        Boolean(presentedToken) && verifySessionToken(presentedToken, knownTokens);
      // A brand-new device pairs only under the bootstrap owner's Firebase session, with the store's
      // full PIN — i.e. the owner really opened this door.
      // SECURITY (audit F): read-only extra accounts (HESBA_OWNER_EMAILS) cannot bootstrap store devices.
      const ownerAccept = await hasVerifiedBootstrapOwnerToken(req.get('authorization') || '');
      if (process.env.HESBA_ALLOW_PIN_ONLY_PAIRING !== '1' && !tokenAccepted && !ownerAccept) {
        console.warn(
          '[Hesba Sync] Rejected pairing for',
          storeCode,
          'from',
          clientIp,
          '— device not previously paired and no owner session.'
        );
        res.status(403).json({
          ok: false,
          error:
            'هذا الجهاز غير مرتبط بهذا المتجر من قبل — الربط الأول يتطلب تسجيل دخول المالك على الجهاز.',
        });
        return;
      }
      // SECURITY (audit C-05): re-pairing via an existing device token without a verified owner
      // session must never escalate above that token's bound role in sessionTokenRoles.
      if (!ownerAccept && tokenAccepted) {
        const priorBoundRole = room.sessionTokenRoles?.[presentedTokenHash];
        const ceilingRole: 'pos' | 'admin' | 'kds' | 'full' = priorBoundRole || 'pos';
        const effectiveRequestedRole = explicitRequestedRole || ceilingRole;
        if (roleRank[effectiveRequestedRole] > roleRank[ceilingRole]) {
          console.warn(
            '[Hesba Sync] Blocked /pair role escalation from',
            ceilingRole,
            'to',
            effectiveRequestedRole,
            'for',
            storeCode,
            'from',
            clientIp
          );
          res.status(403).json({
            ok: false,
            code: 'DEVICE_ROLE_ESCALATION_FORBIDDEN',
            error: 'لا يمكن ترقية صلاحية هذا الجهاز إلا بعد تسجيل دخول المالك على الجهاز.',
          });
          return;
        }
        deviceRole = effectiveRequestedRole;
      }
      const priorSerial = normalizeDeviceSerial(room.sessionTokenSerials?.[presentedTokenHash]);
      if (priorSerial && isDeviceLicenseRevoked(HESBA_SYNC_DIR, priorSerial)) {
        res.status(403).json({
          ok: false,
          code: 'DEVICE_LICENSE_REVOKED',
          error: 'تم تعليق أو إيقاف ترخيص هذا الجهاز ولا يمكن ربطه بالمزامنة السحابية.',
        });
        return;
      }
      const effectiveSerial = presentedSerial || priorSerial;
      room.sessionTokenHashes = [tokenHash, ...(room.sessionTokenHashes || [])].slice(0, 40);
      // Bind this token to the role it was paired with, and drop bindings for tokens that have
      // been rotated out of sessionTokenHashes.
      const nextRoles: Record<string, 'pos' | 'admin' | 'kds' | 'full'> = {
        ...(room.sessionTokenRoles || {}),
        [tokenHash]: deviceRole,
      };
      const prunedRoles: Record<string, 'pos' | 'admin' | 'kds' | 'full'> = {};
      for (const hash of room.sessionTokenHashes) {
        if (nextRoles[hash]) prunedRoles[hash] = nextRoles[hash];
      }
      room.sessionTokenRoles = prunedRoles;
      const nextSerials: Record<string, string> = {
        ...(room.sessionTokenSerials || {}),
        ...(effectiveSerial ? { [tokenHash]: effectiveSerial } : {}),
      };
      const prunedSerials: Record<string, string> = {};
      for (const hash of room.sessionTokenHashes) {
        if (nextSerials[hash]) prunedSerials[hash] = nextSerials[hash];
      }
      room.sessionTokenSerials = prunedSerials;
      room.connectedDevices[deviceId] = {
        deviceId,
        deviceName,
        deviceRole,
        branchName,
        deviceSerial: effectiveSerial || undefined,
        lastSeenIso: nowIso,
      };
      if (storeName && (!room.storeName || room.storeName === 'حِسبة POS')) {
        room.storeName = storeName;
      }
      writeSyncRoomAtomic(room);
    } else {
      if (action === 'join') {
        res.status(404).json({
          ok: false,
          error:
            'لم يتم العثور على غرفة متجر بهذا الكود لهذا القطاع — تأكد من الكود أو أنشئ المتجر أولاً من جهاز الإدارة.',
        });
        return;
      }
      if (!allowRoomCreation(clientIp)) {
        res.status(429).json({
          ok: false,
          error: 'تم إنشاء عدد كبير من المتاجر من هذا الجهاز مؤقتاً. انتظر ساعة ثم حاول مرة أخرى.',
        });
        return;
      }
      const pinSalt = crypto.randomBytes(16).toString('hex');
      room = {
        storeCode,
        sectorKey,
        storeName,
        businessType,
        pinSalt,
        pinHash: hashSyncPin(syncPin, pinSalt),
        sessionTokenHashes: [tokenHash],
        sessionTokenRoles: { [tokenHash]: deviceRole },
        sessionTokenSerials: presentedSerial ? { [tokenHash]: presentedSerial } : {},
        syncVersion: 1,
        updatedAtIso: nowIso,
        updatedByDeviceId: deviceId,
        connectedDevices: {
          [deviceId]: {
            deviceId,
            deviceName,
            deviceRole,
            branchName,
            deviceSerial: presentedSerial || undefined,
            lastSeenIso: nowIso,
          },
        },
        data: {},
      };
      writeSyncRoomAtomic(room);
    }

    res.json({
      ok: true,
      storeCode: room.storeCode,
      sectorKey: room.sectorKey,
      storeName: room.storeName,
      businessType: room.businessType,
      sessionToken: rawToken,
      syncVersion: room.syncVersion,
    });
  } catch (err: unknown) {
    // SECURITY (audit M-11): fs/JSON errors carry absolute paths — log them, never echo them.
    console.error('[Hesba Sync] Pairing failed:', err);
    res.status(500).json({
      ok: false,
      error: 'تعذر إنشاء أو ربط المتجر أونلاين. راجع سجل الخادم أو أعد المحاولة.',
    });
  }
});

// SECURITY (audit H-05): the raw session token is needed to look up the role it was paired
// with; the body's deviceRole is client-supplied and cannot be trusted to grant a role.
const getPresentedSyncToken = (req: Request): string => {
  const authHeader = String(req.headers.authorization || '');
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  return String(bearerMatch?.[1] || req.headers['x-hesba-sync-token'] || '').trim();
};

const authenticateStoreRequest = (
  req: Request,
  res: Response
): StoredSyncRoom | null => {
  const storeCode = sanitizeRoomCode(req.query.storeCode || req.body?.storeCode);
  const sectorKey = sanitizeSectorKey(req.query.sectorKey || req.body?.sectorKey);
  const authHeader = String(req.headers.authorization || '');
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = String(
    bearerMatch?.[1] || req.headers['x-hesba-sync-token'] || ''
  ).trim();

  if (!storeCode || !token) {
    res.status(401).json({ ok: false, error: 'مطلوب كود المتجر وتوكن الجلسة.' });
    return null;
  }
  const room = readSyncRoom(storeCode, sectorKey);
  if (!room) {
    res.status(404).json({
      ok: false,
      code: 'SYNC_ROOM_NOT_FOUND',
      error: 'غرفة المزامنة غير موجودة أو أعيد تشغيل الخادم بدون قرص دائم.',
    });
    return null;
  }
  if (!verifySessionToken(token, room.sessionTokenHashes || [])) {
    res.status(403).json({
      ok: false,
      code: 'SYNC_TOKEN_INVALID',
      error: 'جلسة المزامنة منتهية أو غير مصرح بها.',
    });
    return null;
  }
  // SECURITY (audit D): Reject revoked/suspended SaaS devices on /state, /push, and /sse-ticket
  // even when the device omits deviceSerial in subsequent calls (via its token-bound serial).
  const boundSerial = normalizeDeviceSerial(room.sessionTokenSerials?.[sha256Hex(token)]);
  const headerOrBodySerial = normalizeDeviceSerial(
    req.body?.deviceSerial || req.get('x-hesba-device-serial')
  );
  if (
    (boundSerial && isDeviceLicenseRevoked(HESBA_SYNC_DIR, boundSerial)) ||
    (headerOrBodySerial && isDeviceLicenseRevoked(HESBA_SYNC_DIR, headerOrBodySerial))
  ) {
    res.status(403).json({
      ok: false,
      code: 'DEVICE_LICENSE_REVOKED',
      error: 'تم تعليق أو إيقاف ترخيص هذا الجهاز — تم إيقاف المزامنة عن هذه المحطة.',
    });
    return null;
  }
  return room;
};

// SECURITY (audit C-02): this probe answered anyone with the number of live store rooms on
// the host and whether the disk was writable — a free map of the deployment. It is now an
// owner-only liveness check that reveals nothing about other tenants.
app.get('/api/store-sync/health', requireVerifiedOwner, (_req: Request, res: Response) => {
  let writable = false;
  try {
    fs.mkdirSync(HESBA_SYNC_DIR, { recursive: true });
    fs.accessSync(HESBA_SYNC_DIR, fs.constants.W_OK);
    writable = true;
  } catch {
    writable = false;
  }
  res.json({ ok: writable });
});

app.get('/api/store-sync/state', (req: Request, res: Response) => {
  const room = authenticateStoreRequest(req, res);
  if (!room) return;
  // SECURITY (audit H-02): role-scoped read. The role comes from the token binding, never from a
  // client claim; legacy tokens without one default to 'pos' (C-05), so no device can read staff
  // or financial configuration it is not allowed to write either.
  const readerRole = resolveBoundSyncRole(room, getPresentedSyncToken(req));
  res.json({
    ok: true,
    storeCode: room.storeCode,
    sectorKey: room.sectorKey,
    storeName: room.storeName,
    businessType: room.businessType,
    syncVersion: room.syncVersion,
    updatedAtIso: room.updatedAtIso,
    updatedByDeviceId: room.updatedByDeviceId,
    connectedDevices: formatConnectedDevicesList(room),
    data: filterSyncDataForRole(room.data || {}, readerRole),
  });
});

const rateLimitStoreSyncPush = createSlidingWindowRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 120,
  keyForRequest: (req) => {
    const storeCode = String(req.body?.storeCode || req.query.storeCode || '').trim().toLowerCase();
    const sectorKey = String(req.body?.sectorKey || req.query.sectorKey || '').trim().toLowerCase();
    return storeCode ? requestIp(req) + '::' + storeCode + '::' + sectorKey : requestIp(req);
  },
  errorMessage: 'تم تجاوز الحد المسموح لدفعات المزامنة لهذا المتجر مؤقتاً. انتظر دقيقة وحاول مجدداً.',
});

app.post('/api/store-sync/push', rateLimitStoreSyncPush, async (req: Request, res: Response) => {
  const room = authenticateStoreRequest(req, res);
  if (!room) return;
  try {
    const nowIso = new Date().toISOString();
    const deviceId = String(req.body?.deviceId || 'DEV-WEB').trim().slice(0, 64);
    const deviceName = String(req.body?.deviceName || 'جهاز ويب').trim().slice(0, 80);
    const rawRole = String(req.body?.deviceRole || 'full');
    const requestedRole: 'pos' | 'admin' | 'kds' | 'full' =
      rawRole === 'pos' || rawRole === 'admin' || rawRole === 'kds' ? rawRole : 'full';
    // SECURITY (audit H-05): the role in the body is a claim, not a credential. A token is
    // bound to the role it was paired with at /pair; a token paired as 'kds' can no longer
    // present itself as 'admin' here.
    const presentedSyncToken = getPresentedSyncToken(req);
    const boundRole = presentedSyncToken
      ? room.sessionTokenRoles?.[sha256Hex(presentedSyncToken)]
      : undefined;
    if (boundRole && requestedRole !== boundRole) {
      console.warn(
        '[Hesba Sync] Ignoring role claim',
        requestedRole,
        'from a token paired as',
        boundRole,
        'in',
        room.storeCode
      );
    }
    // SECURITY (audit C-05): tokens without a boundRole in legacy rooms default to 'pos', never 'full'.
    const deviceRole: 'pos' | 'admin' | 'kds' | 'full' =
      boundRole || (requestedRole === 'kds' ? 'kds' : 'pos');
    const branchName = String(req.body?.branchName || 'الفرع الرئيسي').trim().slice(0, 80);
    const cashierName = String(req.body?.cashierName || '').trim().slice(0, 80);
    const storeName = String(req.body?.storeName || '').trim().slice(0, 120);
    const replaceKeys = new Set<string>(
      Array.isArray(req.body?.replaceKeys) ? req.body.replaceKeys.map(String) : []
    );
    // SECURITY (audit H-05 + C-05): KDS never owns staff, pricing, expenses, devices, or financial
    // settings; POS never owns staff/device/receipt configuration. Routine sync skips disallowed
    // fields in body merges so client snapshots still succeed, while destructive `replaceKeys`
    // is rejected with 403. (Same sets now also scope /state reads — audit H-02.)
    const protectedKeysForRole = protectedKeysForSyncRole(deviceRole);

    if (protectedKeysForRole.size > 0) {
      const privilegedReplace = Array.from(protectedKeysForRole).filter((key) =>
        replaceKeys.has(key)
      );
      if (privilegedReplace.length > 0) {
        console.warn(
          '[Hesba Sync] Blocked privileged replace from a',
          deviceRole,
          'token in',
          room.storeCode,
          privilegedReplace.join(',')
        );
        res.status(403).json({
          ok: false,
          code: 'DEVICE_ROLE_FORBIDDEN',
          error: 'هذه الشاشة غير مصرح لها باستبدال بيانات الموظفين أو الإعدادات المالية.',
        });
        return;
      }
    }
    const incomingData =
      req.body?.data && typeof req.body.data === 'object'
        ? (req.body.data as Record<string, unknown>)
        : {};

    type PushOutcome =
      | { kind: 'missing_room' }
      | {
          kind: 'conflict';
          syncVersion: number;
          updatedAtIso: string;
          updatedByDeviceId: string | undefined;
          connectedDevices: ReturnType<typeof formatConnectedDevicesList>;
          data: Record<string, unknown>;
        }
      | {
          kind: 'accepted';
          syncVersion: number;
          updatedAtIso: string;
          connectedDevices: ReturnType<typeof formatConnectedDevicesList>;
        };

    const expectedVersionRaw = req.body?.expectedVersion;
    const expectedVersion =
      typeof expectedVersionRaw === 'number' &&
      Number.isFinite(expectedVersionRaw) &&
      expectedVersionRaw > 0
        ? Math.floor(expectedVersionRaw)
        : undefined;
    const forceOverwrite = Boolean(req.body?.forceOverwrite);
    // Mirrors the flag computed inside the queued mutation so the SSE broadcast below
    // knows whether this push actually changed data.
    let hasDataMutation = false;

    // The merge is executed INSIDE the per-room queue and reads a fresh snapshot, so the
    // version check below can never be evaluated against a stale room (TOCTOU write).
    const pushOutcome = await mutateSyncRoom(
      room.storeCode,
      room.sectorKey,
      (freshRoom): SyncRoomMutation<PushOutcome> => {
      if (!freshRoom) {
        return { result: { kind: 'missing_room' } };
      }
      const currentRoom = freshRoom;
      const nextData: Record<string, unknown> = { ...(currentRoom.data || {}) };
      const arrayCollectionLimits: Record<string, number> = {
        orders: 5000,
        products: 5000,
        customCategories: 500,
        recipes: 2000,
        kdsTickets: 1000,
        tables: 500,
        expenses: 3000,
        zReports: 1500,
        auditLogs: 3000,
        suppliers: 1000,
        employees: 500,
        wholesaleCustomers: 2000,
        drivers: 500,
        deliveryCustomers: 5000,
        pairedDevices: 200,
      };

      hasDataMutation = false;
      for (const [key, limit] of Object.entries(arrayCollectionLimits)) {
        if (protectedKeysForRole.has(key)) continue;
        if (!(key in incomingData)) continue;
        const val = incomingData[key];
        if (!Array.isArray(val)) continue;
        hasDataMutation = true;
        if (replaceKeys.has(key)) {
          nextData[key] = val.slice(0, limit);
        } else {
          nextData[key] = mergeByIdArray(
            nextData[key],
            val,
            limit,
            key === 'products' ? reconcileProductStock : undefined
          );
        }
      }

      if (
        !protectedKeysForRole.has('receiptSettings') &&
        incomingData.receiptSettings &&
        typeof incomingData.receiptSettings === 'object'
      ) {
        hasDataMutation = true;
        nextData.receiptSettings = incomingData.receiptSettings;
      }

      if (
        incomingData.hubs &&
        typeof incomingData.hubs === 'object' &&
        !Array.isArray(incomingData.hubs)
      ) {
        const incomingHubs = incomingData.hubs as Record<string, unknown>;
        const existingHubs =
          nextData.hubs && typeof nextData.hubs === 'object' && !Array.isArray(nextData.hubs)
            ? { ...(nextData.hubs as Record<string, unknown>) }
            : {};
        let hubsChanged = false;
        for (const [hubKey, hubVal] of Object.entries(incomingHubs)) {
          if (hubVal === undefined || hubVal === null) continue;
          hubsChanged = true;
          const prevHubVal = existingHubs[hubKey];
          if (replaceKeys.has('hubs') || prevHubVal === undefined || prevHubVal === null) {
            existingHubs[hubKey] = hubVal;
          } else if (Array.isArray(prevHubVal) && Array.isArray(hubVal)) {
            existingHubs[hubKey] = mergeByIdArray(prevHubVal, hubVal, 5000);
          } else if (
            typeof prevHubVal === 'object' &&
            !Array.isArray(prevHubVal) &&
            typeof hubVal === 'object' &&
            !Array.isArray(hubVal)
          ) {
            existingHubs[hubKey] = {
              ...(prevHubVal as Record<string, unknown>),
              ...(hubVal as Record<string, unknown>),
            };
          } else {
            existingHubs[hubKey] = hubVal;
          }
        }
        if (hubsChanged) {
          hasDataMutation = true;
          nextData.hubs = existingHubs;
        }
      }

      // Heartbeat/devices only: every device that talks to the server is registered even
      // when it had nothing to write.
      const resolvedDeviceSerial =
        normalizeDeviceSerial(
          presentedSyncToken ? currentRoom.sessionTokenSerials?.[sha256Hex(presentedSyncToken)] : ''
        ) ||
        normalizeDeviceSerial(req.body?.deviceSerial || req.get('x-hesba-device-serial')) ||
        normalizeDeviceSerial(currentRoom.connectedDevices[deviceId]?.deviceSerial);
      if (resolvedDeviceSerial && presentedSyncToken) {
        currentRoom.sessionTokenSerials = {
          ...(currentRoom.sessionTokenSerials || {}),
          [sha256Hex(presentedSyncToken)]: resolvedDeviceSerial,
        };
      }
      currentRoom.connectedDevices[deviceId] = {
        deviceId,
        deviceName,
        deviceRole,
        branchName,
        cashierName: cashierName || undefined,
        deviceSerial: resolvedDeviceSerial || undefined,
        lastSeenIso: nowIso,
      };
      if (storeName) currentRoom.storeName = storeName;

      if (
        hasDataMutation &&
        !forceOverwrite &&
        expectedVersion !== undefined &&
        (currentRoom.syncVersion || 1) !== expectedVersion
      ) {
        return {
          result: {
            kind: 'conflict' as const,
            syncVersion: currentRoom.syncVersion || 1,
            updatedAtIso: currentRoom.updatedAtIso,
            updatedByDeviceId: currentRoom.updatedByDeviceId,
            connectedDevices: formatConnectedDevicesList(currentRoom),
            data: currentRoom.data || {},
          },
          // Persist only the device heartbeat, never the rejected payload.
          nextRoom: currentRoom,
        };
      }

      currentRoom.data = nextData;
      if (hasDataMutation) {
        currentRoom.syncVersion = (currentRoom.syncVersion || 1) + 1;
        currentRoom.updatedAtIso = nowIso;
        currentRoom.updatedByDeviceId = deviceId;
      }
      return {
        result: {
          kind: 'accepted' as const,
          syncVersion: currentRoom.syncVersion,
          updatedAtIso: currentRoom.updatedAtIso,
          connectedDevices: formatConnectedDevicesList(currentRoom),
        },
        nextRoom: currentRoom,
      };
    });

    const outcome = pushOutcome;
    if (outcome.kind === 'missing_room') {
      res.status(404).json({ ok: false, error: 'غرفة المزامنة غير موجودة على الخادم.' });
      return;
    }
    if (outcome.kind === 'conflict') {
      // SECURITY (audit H-02): the conflict body carries the server snapshot for client-side
      // merging — it must be filtered to the pushing device's role exactly like /state, or the
      // 409 becomes a read-side bypass of the write protections above.
      res.status(409).json({
        ok: false,
        code: 'SYNC_VERSION_CONFLICT',
        error: 'يوجد إصدار أحدث من البيانات على الخادم — يرجى دمج التغييرات قبل الدفع.',
        serverVersion: outcome.syncVersion,
        syncVersion: outcome.syncVersion,
        updatedAtIso: outcome.updatedAtIso,
        updatedByDeviceId: outcome.updatedByDeviceId,
        connectedDevices: outcome.connectedDevices,
        data: filterSyncDataForRole(outcome.data, deviceRole),
      });
      return;
    }

    const subs = sseRoomSubscribers.get(getRoomKey(room.storeCode, room.sectorKey));
    if (subs && subs.size > 0 && hasDataMutation) {
      const evtStr = `data: ${JSON.stringify({
        type: 'sync_update',
        syncVersion: outcome.syncVersion,
        updatedAtIso: outcome.updatedAtIso,
        updatedByDeviceId: deviceId,
        connectedDevices: outcome.connectedDevices,
      })}\n\n`;
      subs.forEach((clientRes) => {
        try {
          clientRes.write(evtStr);
        } catch {}
      });
    }

    res.json({
      ok: true,
      syncVersion: outcome.syncVersion,
      updatedAtIso: outcome.updatedAtIso,
      connectedDevices: outcome.connectedDevices,
    });
  } catch (err: unknown) {
    console.error('[Hesba Sync] Push failed:', err);
    res.status(500).json({
      ok: false,
      error: 'فشل حفظ المزامنة السحابية على الخادم. أعد المحاولة بعد لحظات.',
    });
  }
});

const sseTickets = new Map<
  string,
  { storeCode: string; sectorKey: string; deviceId: string; expiresAtMs: number }
>();

app.post('/api/store-sync/sse-ticket', (req: Request, res: Response) => {
  const room = authenticateStoreRequest(req, res);
  if (!room) return;
  const now = Date.now();
  for (const [k, v] of sseTickets.entries()) {
    if (v.expiresAtMs <= now) sseTickets.delete(k);
  }
  const ticket = crypto.randomBytes(24).toString('hex');
  const deviceId = String(req.body?.deviceId || 'DEV-WEB').trim().slice(0, 64);
  sseTickets.set(ticket, {
    storeCode: room.storeCode,
    sectorKey: room.sectorKey,
    deviceId,
    expiresAtMs: now + 30_000,
  });
  res.json({ ok: true, ticket });
});

app.get('/api/store-sync/stream', (req: Request, res: Response) => {
  const storeCode = sanitizeRoomCode(req.query.storeCode);
  const sectorKey = sanitizeSectorKey(req.query.sectorKey);
  const ticket = String(req.query.ticket || '').trim();
  const ticketEntry = ticket ? sseTickets.get(ticket) : undefined;
  if (ticket) sseTickets.delete(ticket);

  if (
    !ticketEntry ||
    Date.now() > ticketEntry.expiresAtMs ||
    ticketEntry.storeCode !== storeCode ||
    ticketEntry.sectorKey !== sectorKey
  ) {
    res.status(401).json({ ok: false, error: 'تذكرة البث المباشر منتهية أو غير صالحة.' });
    return;
  }

  const room = readSyncRoom(storeCode, sectorKey);
  if (!room) {
    res.status(404).json({ ok: false, error: 'غرفة المزامنة غير موجودة.' });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const rKey = getRoomKey(room.storeCode, room.sectorKey);
  let set = sseRoomSubscribers.get(rKey);
  if (!set) {
    set = new Set<Response>();
    sseRoomSubscribers.set(rKey, set);
  }
  set.add(res);

  res.write(
    `data: ${JSON.stringify({
      type: 'connected',
      syncVersion: room.syncVersion,
      updatedAtIso: room.updatedAtIso,
      connectedDevices: formatConnectedDevicesList(room),
    })}\n\n`
  );

  const pingTimer = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {}
  }, 25000);

  req.on('close', () => {
    clearInterval(pingTimer);
    set?.delete(res);
    if (set && set.size === 0) {
      sseRoomSubscribers.delete(rKey);
    }
  });
});

// =========================================================================
// 3B. LIVE E-INVOICING PROXY APIs (ZATCA PHASE 2 & EGYPT ETA v1.2)
// =========================================================================

// =========================================================================
// 3C. PUBLIC QR MENU & INTERACTIVE CUSTOMER ORDER BRIDGE
// =========================================================================
// Bounded: entries are evicted as soon as their window closes (and hard-capped), otherwise an
// unauthenticated public endpoint would grow this Map forever = slow memory leak / DoS.
const qrRateLimiterObj = new QrOrderRateLimiter();

app.get('/api/store-sync/public-menu', (req: Request, res: Response) => {
  const storeCode = sanitizeRoomCode(req.query.storeCode);
  const sectorKey = sanitizeSectorKey(req.query.sectorKey || 'restaurant_cafe');
  if (!storeCode) {
    res.status(400).json({ ok: false, error: 'storeCode مطلوب' });
    return;
  }
  const room = readSyncRoom(storeCode, sectorKey);
  if (!room) {
    res.status(404).json({ ok: false, error: 'لم يتم العثور على المنيو لهذا المتجر.' });
    return;
  }
  const rawProducts = Array.isArray(room.data?.products)
    ? (room.data.products as Array<Record<string, unknown>>)
    : [];
  // SECURITY (P3 dynamic test): variant costs were still riding along inside `variants`.
  // A public QR menu only needs id/label/price/sku/barcode for ordering — strip cost fields.
  const stripVariantCost = (variants: unknown): unknown => {
    if (!Array.isArray(variants)) return variants;
    return variants.map((variant) => {
      if (!variant || typeof variant !== 'object') return variant;
      const { cost: _variantCost, costEstimated: _variantCostEstimated, ...safeVariant } =
        variant as Record<string, unknown> & { cost?: unknown; costEstimated?: unknown };
      return safeVariant;
    });
  };
  // SECURITY (audit C-03): a QR menu is public by design, but it used to publish the store's
  // exact stock levels, low-stock thresholds and barcode/SKU catalogue to anyone holding the
  // store code — enough to clone the catalogue and infer sales volumes. Customers only need
  // what they order: names, price, photo and "available / sold out".
  const safeProducts = rawProducts.map((p) => ({
    id: p.id,
    nameAr: p.nameAr,
    nameEg: p.nameEg,
    nameEn: p.nameEn,
    category: p.category,
    price: p.price,
    unit: p.unit,
    imageUrl: p.imageUrl,
    description: p.description,
    variants: stripVariantCost(p.variants),
    modifiers: p.modifiers,
    isOutOfStock86: p.isOutOfStock86,
    isTaxExempt: p.isTaxExempt,
  }));

  res.json({
    ok: true,
    storeName: room.storeName,
    businessType: room.businessType,
    products: safeProducts,
    customCategories: Array.isArray(room.data?.customCategories) ? room.data.customCategories : [],
  });
});

app.post('/api/store-sync/qr-order', async (req: Request, res: Response) => {
  const clientIp = req.ip || 'unknown';
  const nowMs = Date.now();
  if (!qrRateLimiterObj.consume(clientIp, nowMs)) {
    res.status(429).json({ ok: false, error: 'تم تجاوز الحد المسموح للطلبات المؤقتة.' });
    return;
  }

  const storeCode = sanitizeRoomCode(req.body?.storeCode);
  const sectorKey = sanitizeSectorKey(req.body?.sectorKey || 'restaurant_cafe');
  const order = req.body?.order;
  if (!storeCode || !order || typeof order !== 'object' || typeof order.id !== 'string') {
    res.status(400).json({ ok: false, error: 'بيانات طلب QR غير مكتملة.' });
    return;
  }

  // The whole validate+merge+write cycle runs inside the per-room queue, otherwise two guests
  // ordering at the same second could each read the same room snapshot and one order would
  // silently disappear (and the stock hold check would be computed on stale data).
  type QrOutcome =
    | { ok: false; status: number; body: Record<string, unknown> }
    | { ok: true; room: StoredSyncRoom; verifiedOrder: Record<string, unknown> };

  const qrOutcome = await mutateSyncRoom<QrOutcome>(
    storeCode,
    sectorKey,
    (room): SyncRoomMutation<QrOutcome> => {
  if (!room) {
    return {
      result: { ok: false, status: 404, body: { ok: false, error: 'غرفة المتجر غير موجودة.' } },
    };
  }

  const hubKey = `hisba_qr_orders_v1_${sectorKey}`;
  const existingHubs =
    room.data?.hubs && typeof room.data.hubs === 'object'
      ? { ...(room.data.hubs as Record<string, unknown>) }
      : {};
  const existingList = Array.isArray(existingHubs[hubKey])
    ? (existingHubs[hubKey] as Array<Record<string, unknown>>)
    : [];

  // SECURITY (audit M-10): an order id is visible in the guest's tracking URL and is not an
  // authorization token. Reusing an existing id used to let any caller overwrite another
  // guest's order (items, totals, customer name/phone). Replacing an existing id now requires
  // the tracking token that was issued for it.
  const requestedOrderId = String((order as Record<string, unknown>)?.id || '');
  if (requestedOrderId) {
    const existingSameId = existingList.find(
      (prev) => prev && String(prev.id || '') === requestedOrderId
    );
    if (existingSameId) {
      const presentedToken = String(
        (order as Record<string, unknown>).trackingToken || ''
      ).trim().toLowerCase();
      const expectedToken = String(existingSameId.trackingToken || '').trim().toLowerCase();
      const sameToken =
        presentedToken.length > 0 &&
        presentedToken.length === expectedToken.length &&
        crypto.timingSafeEqual(Buffer.from(presentedToken, 'utf8'), Buffer.from(expectedToken, 'utf8'));
      if (!sameToken) {
        return {
          result: {
            ok: false,
            status: 409,
            body: {
              ok: false,
              error: 'هذا الطلب موجود بالفعل ولا يمكن تعديله من هذه الجلسة. أنشئ طلباً جديداً.',
            },
          },
        };
      }
    }
  }

  const roomProducts = Array.isArray(room.data?.products)
    ? (room.data.products as Array<Record<string, unknown>>)
    : [];
  const rawItems = Array.isArray((order as Record<string, unknown>).items)
    ? ((order as Record<string, unknown>).items as Array<Record<string, unknown>>)
    : [];
  const isServiceCallOnly =
    rawItems.length === 0 &&
    Boolean(
      (order as Record<string, unknown>).waiterCalled ||
        (order as Record<string, unknown>).billRequested ||
        (order as Record<string, unknown>).notes
    );

  if (rawItems.length === 0 && !isServiceCallOnly) {
    return {
      result: {
        ok: false,
        status: 400,
        body: { ok: false, error: 'لا يمكن إرسال طلب QR فارغ بدون أصناف.' },
      },
    };
  }

  // Track active held quantities across uncompleted QR orders in this room (excluding idempotent update of same order.id)
  const heldByProductId = new Map<string, number>();
  for (const prevQr of existingList) {
    if (!prevQr || prevQr.id === order.id) continue;
    if (prevQr.status !== 'pending_cashier' && prevQr.status !== 'sent_to_kitchen') continue;
    const prevItems = Array.isArray(prevQr.items) ? (prevQr.items as Array<Record<string, unknown>>) : [];
    for (const pit of prevItems) {
      const pid = String((pit?.product as Record<string, unknown> | undefined)?.id || '');
      const pqty = Math.max(0, Number(pit?.quantity) || 0);
      if (pid && pqty > 0) {
        heldByProductId.set(pid, (heldByProductId.get(pid) || 0) + pqty);
      }
    }
  }

  const roundCents = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
  const verifiedItems: Array<Record<string, unknown>> = [];
  const reqTotalsByProd = new Map<string, number>();
  const branchId = typeof (order as Record<string, unknown>).branchId === 'string'
    ? String((order as Record<string, unknown>).branchId)
    : '';

  let subtotalCents = 0;
  let taxableSubtotalCents = 0;

  for (const item of rawItems) {
    const qty = Math.min(250, Math.round((Number(item?.quantity) || 0) * 1000) / 1000);
    if (!Number.isFinite(qty) || qty <= 0) {
      return {
        result: { ok: false, status: 400, body: { ok: false, error: 'كمية الصنف في الطلب غير صالحة.' } },
      };
    }

    const itemProduct = (item?.product && typeof item.product === 'object'
      ? (item.product as Record<string, unknown>)
      : {}) as Record<string, unknown>;
    const prodId = String(itemProduct.id || '');
    const catalogProd = roomProducts.length > 0
      ? roomProducts.find((p) => String(p?.id || '') === prodId)
      : itemProduct;

    if (!catalogProd || !prodId) {
      return {
        result: { ok: false, status: 400, body: { ok: false, error: 'يوجد صنف غير مدرج في منيو المتجر المعتمد.' } },
      };
    }
    if (catalogProd.isOutOfStock86 === true) {
      return {
        result: {
          ok: false,
          status: 409,
          body: {
            ok: false,
            error: `عذراً، الصنف "${String(catalogProd.nameEg || catalogProd.nameAr || prodId)}" غير متوفر حالياً (86).`,
          },
        },
      };
    }

    const nextProdTotal = (reqTotalsByProd.get(prodId) || 0) + qty;
    reqTotalsByProd.set(prodId, nextProdTotal);

    if (roomProducts.length > 0) {
      const branchStocks =
        catalogProd.branchStocks && typeof catalogProd.branchStocks === 'object'
          ? (catalogProd.branchStocks as Record<string, Record<string, unknown>>)
          : null;
      const branchEntry = branchId && branchStocks ? branchStocks[branchId] : undefined;
      const availableStock = branchEntry ? Number(branchEntry.stock ?? 0) : Number(catalogProd.stock ?? 0);
      const held = heldByProductId.get(prodId) || 0;
      const netRemaining = Math.max(0, availableStock - held);
      if (nextProdTotal > netRemaining + 0.0001) {
        return {
          result: {
            ok: false,
            status: 409,
            body: {
              ok: false,
              error: `الكمية المطلوبة من "${String(catalogProd.nameEg || catalogProd.nameAr || prodId)}" (${nextProdTotal}) تتجاوز الرصيد المتاح (${netRemaining}).`,
            },
          },
        };
      }
    }

    // Derive authoritative price strictly from catalog product + variant + modifiers
    let unitPrice = Number(catalogProd.price) || 0;
    const selVarId = typeof item?.selectedVariantId === 'string' ? item.selectedVariantId : '';
    let selVarLabel = typeof item?.selectedVariantLabel === 'string' ? item.selectedVariantLabel : undefined;
    if (selVarId && Array.isArray(catalogProd.variants)) {
      const matchedVar = (catalogProd.variants as Array<Record<string, unknown>>).find(
        (v) => String(v?.id || '') === selVarId
      );
      if (matchedVar) {
        unitPrice = Number(matchedVar.price) || unitPrice;
        if (typeof matchedVar.label === 'string') selVarLabel = matchedVar.label;
      }
    }

    const rawMods = Array.isArray(item?.selectedModifiers)
      ? (item.selectedModifiers as Array<Record<string, unknown>>)
      : undefined;
    const verifiedMods = rawMods
      ? rawMods.map((mod) => {
          let delta = Number(mod?.priceDelta) || 0;
          if (Array.isArray(catalogProd.modifiers)) {
            const grp = (catalogProd.modifiers as Array<Record<string, unknown>>).find(
              (g) => g?.name === mod?.groupName
            );
            const opts = Array.isArray(grp?.options)
              ? (grp!.options as Array<Record<string, unknown>>)
              : [];
            const matchedOpt = opts.find((o) => o?.name === mod?.optionName);
            if (matchedOpt) delta = Number(matchedOpt.priceDelta) || 0;
          }
          unitPrice += delta;
          return { ...mod, priceDelta: roundCents(delta) };
        })
      : undefined;

    const safeUnitPrice = roundCents(Math.max(0, unitPrice));
    const lineCents = Math.round(safeUnitPrice * 100 * qty);
    subtotalCents += lineCents;
    if (!catalogProd.isTaxExempt) {
      taxableSubtotalCents += lineCents;
    }

    verifiedItems.push({
      ...item,
      product: { ...catalogProd, cost: 0 },
      quantity: qty,
      selectedVariantLabel: selVarLabel,
      selectedModifiers: verifiedMods,
      appliedUnitPrice: safeUnitPrice,
    });
  }

  const subtotal = roundCents(subtotalCents / 100);
  const taxRate = 14;
  const taxAmount = roundCents((taxableSubtotalCents * taxRate) / 10000);
  const total = roundCents(subtotal + taxAmount);

  // SECURITY (audit 2.5): a guest may only read back an order it created. The id travels in the
  // public tracking URL, so status lookups are keyed on an unguessable tracking token as well.
  const rawTrackingToken = typeof (order as Record<string, unknown>).trackingToken === 'string'
    ? String((order as Record<string, unknown>).trackingToken)
    : '';
  const trackingToken = /^[a-f0-9]{24,64}$/i.test(rawTrackingToken)
    ? rawTrackingToken.toLowerCase()
    : crypto.randomBytes(16).toString('hex');

  const verifiedOrder: Record<string, unknown> = {
    ...(order as Record<string, unknown>),
    items: verifiedItems,
    subtotal,
    taxAmount,
    total,
    status: 'pending_cashier',
    trackingToken,
    updatedAtIso: new Date().toISOString(),
  };

      const deduped = [verifiedOrder, ...existingList.filter((x) => x?.id !== order.id)].slice(
        0,
        150
      );
      existingHubs[hubKey] = deduped;

      room.data = {
        ...(room.data || {}),
        hubs: existingHubs,
      };
      room.syncVersion = (room.syncVersion || 1) + 1;
      room.updatedAtIso = new Date().toISOString();
      room.updatedByDeviceId = 'qr_menu_guest';
      return { result: { ok: true, room, verifiedOrder }, nextRoom: room };
    }
  );

  if (!qrOutcome.ok) {
    res.status(qrOutcome.status).json(qrOutcome.body);
    return;
  }

  const { room: savedRoom, verifiedOrder } = qrOutcome;

  const subs = sseRoomSubscribers.get(getRoomKey(savedRoom.storeCode, savedRoom.sectorKey));
  if (subs && subs.size > 0) {
    const evtStr = `data: ${JSON.stringify({
      type: 'sync_update',
      syncVersion: savedRoom.syncVersion,
      updatedAtIso: savedRoom.updatedAtIso,
      updatedByDeviceId: 'qr_menu_guest',
      connectedDevices: formatConnectedDevicesList(savedRoom),
    })}\n\n`;
    subs.forEach((clientRes) => {
      try {
        clientRes.write(evtStr);
      } catch {}
    });
  }

  res.json({
    ok: true,
    orderId: verifiedOrder.id,
    trackingToken: verifiedOrder.trackingToken,
    order: verifiedOrder,
    syncVersion: savedRoom.syncVersion,
  });
});

app.get('/api/store-sync/qr-order-status', (req: Request, res: Response) => {
  const storeCode = sanitizeRoomCode(req.query.storeCode);
  const sectorKey = sanitizeSectorKey(req.query.sectorKey || 'restaurant_cafe');
  const orderId = String(req.query.orderId || '').trim();
  // SECURITY (audit 2.5): the order id alone (it is printed on the customer's tracking link)
  // used to return the full guest record — phone number included. The tracking token, handed
  // only to the device that created the order, is now required.
  const trackingToken = String(req.query.trackingToken || '').trim().toLowerCase();
  if (!storeCode || !orderId) {
    res.status(400).json({ ok: false, error: 'storeCode and orderId are required' });
    return;
  }
  const room = readSyncRoom(storeCode, sectorKey);
  if (!room) {
    res.status(404).json({ ok: false });
    return;
  }
  const hubKey = `hisba_qr_orders_v1_${sectorKey}`;
  const hubs = (room.data?.hubs || {}) as Record<string, unknown>;
  const list = Array.isArray(hubs[hubKey]) ? (hubs[hubKey] as Array<Record<string, unknown>>) : [];
  const matched = list.find((item) => item?.id === orderId);
  if (!matched) {
    res.status(404).json({ ok: false });
    return;
  }
  const expectedToken = String(matched.trackingToken || '').trim().toLowerCase();
  const tokenMatches =
    expectedToken.length > 0 &&
    trackingToken.length === expectedToken.length &&
    crypto.timingSafeEqual(Buffer.from(trackingToken, 'utf8'), Buffer.from(expectedToken, 'utf8'));
  if (!tokenMatches) {
    res.status(403).json({ ok: false, error: 'tracking token required for this order' });
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.json({ ok: true, order: matched });
});
}
