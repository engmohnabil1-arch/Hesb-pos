/**
 * Offline Storage Protection & Resilience Engine
 * Provides:
 * 1. navigator.storage.persist() to prevent browser cache eviction.
 * 2. Dual-tier redundancy: Mirrors localStorage into IndexedDB Vault.
 * 3. Auto-backup snapshot generation on Shift Close / Z-Report.
 * 4. Quota and storage health diagnostics.
 */
import {
  applySectorHubsSnapshot,
  collectSectorHubsSnapshot,
  isSectorHubStorageKey,
  notifySectorHubChanged,
} from './sectorHubSync';

export interface StorageHealthInfo {
  isPersisted: boolean;
  quotaBytes?: number;
  usageBytes?: number;
  usagePercentage?: number;
  supported: boolean;
}

export interface VaultSnapshotMeta {
  id: string;
  timestamp: string;
  dateStr: string;
  storeName: string;
  businessType: string;
  recordsCount: number;
}

const INDEXED_DB_NAME = 'HesbaOfflineVaultDB';
const VAULT_STORE_NAME = 'system_snapshots';
const ARCHIVE_STORE_NAME = 'archived_records';
const DB_VERSION = 2;
export const AUTO_BACKUP_ON_ZREPORT_KEY = 'hisba_auto_backup_on_zreport_v1';

/**
 * Open or upgrade the IndexedDB Vault for persistent local storage mirror & cold archive
 */
function openVaultDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB غير مدعوم في هذا المتصفح'));
    }
    const request = indexedDB.open(INDEXED_DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(VAULT_STORE_NAME)) {
        db.createObjectStore(VAULT_STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(ARCHIVE_STORE_NAME)) {
        db.createObjectStore(ARCHIVE_STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Request the browser to mark storage as "Persistent", preventing automatic eviction
 */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage && navigator.storage.persist) {
      const isGranted = await navigator.storage.persist();
      return isGranted;
    }
  } catch (err) {
    console.warn('[OfflineVault] Error requesting persistent storage:', err);
  }
  return false;
}

/**
 * Check if the browser storage is currently persistent and query quota
 */
export async function getStorageHealthInfo(): Promise<StorageHealthInfo> {
  const result: StorageHealthInfo = {
    isPersisted: false,
    supported: false,
  };

  if (typeof navigator === 'undefined' || !navigator.storage) {
    return result;
  }

  result.supported = true;

  try {
    if (navigator.storage.persisted) {
      result.isPersisted = await navigator.storage.persisted();
    }
    if (navigator.storage.estimate) {
      const estimate = await navigator.storage.estimate();
      result.quotaBytes = estimate.quota;
      result.usageBytes = estimate.usage;
      if (estimate.quota && estimate.usage) {
        result.usagePercentage = Math.round((estimate.usage / estimate.quota) * 100);
      }
    }
  } catch (err) {
    console.warn('[OfflineVault] Error checking storage health:', err);
  }

  return result;
}

/**
 * Formats bytes to readable string (e.g. 15.4 MB / 120 GB)
 */
export function formatStorageBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  const k = 1024;
  const sizes = ['بايت', 'كيلوبايت', 'ميجابايت', 'جيجابايت', 'تيرابايت'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i] || 'ميجابايت'}`;
}

/**
 * Extracts a complete snapshot payload from localStorage keys
 */
export function extractFullLocalSnapshot(meta?: Record<string, unknown>): Record<string, unknown> {
  const rawStorageObj: Record<string, string> = {};
  const isAllowedKey = (key: string) =>
    key.startsWith('hesba_') ||
    key.startsWith('hisba_') ||
    key.startsWith('royal_') ||
    key.startsWith('bunni_') ||
    key.startsWith('roastery_');

  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && isAllowedKey(key)) {
      const val = localStorage.getItem(key);
      if (val !== null) {
        rawStorageObj[key] = val;
      }
    }
  }

  return {
    __backupVersion: '3.1',
    __exportedAt: new Date().toISOString(),
    ...meta,
    hubs: collectSectorHubsSnapshot(
      typeof meta?.businessType === 'string' ? meta.businessType : undefined
    ),
    rawStorage: rawStorageObj,
  };
}

/**
 * Saves a mirror snapshot into the IndexedDB local vault (Tier 2 Local Storage)
 */
export async function saveSnapshotToVault(meta?: {
  storeName?: string;
  businessType?: string;
  source?: string;
}): Promise<string> {
  const snapshotData = extractFullLocalSnapshot(meta);
  const snapshotId = `vault_snap_${Date.now()}`;
  const recordCount = Object.keys((snapshotData.rawStorage as Record<string, string>) || {}).length;

  try {
    const db = await openVaultDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VAULT_STORE_NAME);
      const entry = {
        id: snapshotId,
        timestamp: new Date().toISOString(),
        dateStr: new Date().toLocaleDateString('ar-EG'),
        storeName: meta?.storeName || 'الفرع الرئيسي',
        businessType: meta?.businessType || 'restaurant_cafe',
        source: meta?.source || 'auto_shift',
        recordsCount: recordCount,
        payload: snapshotData,
      };

      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Also keep vault clean: retain only the latest 10 snapshots to save disk space
    await pruneOldVaultSnapshots(10);
    return snapshotId;
  } catch (err) {
    console.warn('[OfflineVault] Failed to save snapshot to IndexedDB vault:', err);
    return '';
  }
}

/**
 * Prunes older snapshots keeping the top N most recent
 */
async function pruneOldVaultSnapshots(keepCount = 10): Promise<void> {
  try {
    const db = await openVaultDB();
    const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
    const store = tx.objectStore(VAULT_STORE_NAME);
    const getAllRequest = store.getAll();

    getAllRequest.onsuccess = () => {
      const items = (getAllRequest.result || []) as Array<{ id: string; timestamp: string }>;
      if (items.length > keepCount) {
        items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        const toDelete = items.slice(keepCount);
        for (const item of toDelete) {
          store.delete(item.id);
        }
      }
    };
  } catch (_e) {}
}

/**
 * Lists metadata of all snapshots stored in the IndexedDB Vault
 */
export async function listVaultSnapshots(): Promise<VaultSnapshotMeta[]> {
  try {
    const db = await openVaultDB();
    return new Promise((resolve) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
      const store = tx.objectStore(VAULT_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result || []) as Array<{
          id: string;
          timestamp: string;
          dateStr: string;
          storeName: string;
          businessType: string;
          recordsCount: number;
        }>;
        items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        resolve(
          items.map((i) => ({
            id: i.id,
            timestamp: i.timestamp,
            dateStr: i.dateStr,
            storeName: i.storeName,
            businessType: i.businessType,
            recordsCount: i.recordsCount,
          }))
        );
      };
      req.onerror = () => resolve([]);
    });
  } catch (_e) {
    return [];
  }
}

/**
 * Restores the system state directly from an IndexedDB Vault snapshot
 */
export async function restoreFromVaultSnapshot(snapshotId: string): Promise<{
  ok: boolean;
  restoredCount: number;
  message: string;
}> {
  try {
    const db = await openVaultDB();
    return new Promise((resolve) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readonly');
      const store = tx.objectStore(VAULT_STORE_NAME);
      const req = store.get(snapshotId);

      req.onsuccess = () => {
        const item = req.result;
        if (!item || !item.payload) {
          return resolve({
            ok: false,
            restoredCount: 0,
            message: 'لم يتم العثور على النسخة المحددة في الخزنة المحلية.',
          });
        }
        const rawMap = (item.payload.rawStorage as Record<string, string>) || {};
        let restoredCount = 0;
        const restoredHubKeys: string[] = [];
        for (const [k, v] of Object.entries(rawMap)) {
          if (typeof v === 'string') {
            localStorage.setItem(k, v);
            restoredCount++;
            if (isSectorHubStorageKey(k)) restoredHubKeys.push(k);
          }
        }
        if (item.payload.hubs && typeof item.payload.hubs === 'object') {
          const applied = applySectorHubsSnapshot(
            item.payload.hubs as Record<string, unknown>,
            { merge: Object.keys(rawMap).length > 0, notify: true }
          );
          restoredCount += applied.updatedKeys.length;
        } else if (restoredHubKeys.length > 0 && typeof window !== 'undefined') {
          notifySectorHubChanged(restoredHubKeys);
          try {
            window.dispatchEvent(
              new CustomEvent('hesba-hubs-updated', { detail: { updatedKeys: restoredHubKeys } })
            );
          } catch {}
        }
        resolve({
          ok: true,
          restoredCount,
          message: `تمت استعادة ${restoredCount} سجل من الخزنة المحلية بنجاح!`,
        });
      };

      req.onerror = () => {
        resolve({
          ok: false,
          restoredCount: 0,
          message: 'حدث خطأ أثناء قراءة الخزنة المحلية.',
        });
      };
    });
  } catch (err) {
    return {
      ok: false,
      restoredCount: 0,
      message: err instanceof Error ? err.message : 'تعذر استعادة النسخة من الخزنة المحلية',
    };
  }
}

/**
 * Deletes all stored snapshots & archived records inside IndexedDB (used on Demo Reset / Factory Reset).
 */
export async function clearAllVaultSnapshots(): Promise<void> {
  try {
    const db = await openVaultDB();
    await new Promise<void>((resolve) => {
      const storeNames = [VAULT_STORE_NAME];
      if (db.objectStoreNames.contains(ARCHIVE_STORE_NAME)) {
        storeNames.push(ARCHIVE_STORE_NAME);
      }
      const tx = db.transaction(storeNames, 'readwrite');
      tx.objectStore(VAULT_STORE_NAME).clear();
      if (db.objectStoreNames.contains(ARCHIVE_STORE_NAME)) {
        tx.objectStore(ARCHIVE_STORE_NAME).clear();
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (_e) {
    // ignore IndexedDB unavailability
  }
}

export type ArchiveRecordKind = 'orders' | 'auditlogs';

export interface ArchivableOrderLike {
  id: string;
  createdAtIso?: string;
  status?: string;
  paymentMethod?: string;
  total?: number;
  paidAmount?: number;
  partialRefundAmount?: number;
  creditDueAmount?: number;
}

function hasOpenReceivableOrPending(order: ArchivableOrderLike): boolean {
  if (order.status === 'pending') return true;
  if (order.paymentMethod === 'credit' && order.status === 'completed') {
    const netTotal = Math.max(0, Number(order.total || 0) - Number(order.partialRefundAmount || 0));
    const paid = Math.max(0, Number(order.paidAmount || 0));
    const explicitDue =
      order.creditDueAmount !== undefined
        ? Math.max(0, Number(order.creditDueAmount) - Number(order.partialRefundAmount || 0))
        : Math.max(0, netTotal - paid);
    if (explicitDue > 0.01) return true;
  }
  return false;
}

/**
 * Splits orders into:
 * - hotOrders (kept in encrypted localStorage for fast synchronous boot)
 * - archivedOrders (older settled orders moved to IndexedDB cold archive)
 * Never moves pending orders, unpaid credit receivables, recent N orders, or orders within hotWindowDays.
 */
export function partitionOrdersForHotStorage<T extends ArchivableOrderLike>(
  orders: readonly T[],
  options?: {
    maxHotCount?: number;
    hotWindowDays?: number;
    nowMs?: number;
  }
): { hotOrders: T[]; archivedOrders: T[] } {
  const maxHotCount = Math.max(20, options?.maxHotCount ?? 250);
  const hotWindowDays = Math.max(1, options?.hotWindowDays ?? 60);
  const nowMs = options?.nowMs ?? Date.now();
  const cutoffMs = nowMs - hotWindowDays * 24 * 60 * 60 * 1000;

  const indexed = orders.map((order, idx) => {
    const parsedMs = order.createdAtIso ? Date.parse(order.createdAtIso) : Number.NaN;
    const timestampMs = Number.isFinite(parsedMs) ? parsedMs : nowMs;
    return { order, idx, timestampMs };
  });

  // Ensure the most recent maxHotCount items (by createdAtIso desc, preserving tie order) always stay hot
  const newestSorted = [...indexed].sort((a, b) => {
    if (b.timestampMs !== a.timestampMs) return b.timestampMs - a.timestampMs;
    return a.idx - b.idx;
  });

  const hotIds = new Set<string>();
  for (let i = 0; i < newestSorted.length; i++) {
    const entry = newestSorted[i];
    if (
      i < maxHotCount ||
      entry.timestampMs >= cutoffMs ||
      hasOpenReceivableOrPending(entry.order)
    ) {
      hotIds.add(entry.order.id);
    }
  }

  const hotOrders: T[] = [];
  const archivedOrders: T[] = [];
  for (const entry of indexed) {
    if (hotIds.has(entry.order.id)) {
      hotOrders.push(entry.order);
    } else {
      archivedOrders.push(entry.order);
    }
  }
  return { hotOrders, archivedOrders };
}

/**
 * Splits audit logs into hot localStorage slice + cold IndexedDB archive.
 */
export function partitionAuditLogsForHotStorage<T extends { id: string }>(
  logs: readonly T[],
  maxHotCount = 300
): { hotLogs: T[]; archivedLogs: T[] } {
  const safeCap = Math.max(50, maxHotCount);
  if (logs.length <= safeCap) {
    return { hotLogs: [...logs], archivedLogs: [] };
  }
  return {
    hotLogs: logs.slice(0, safeCap),
    archivedLogs: logs.slice(safeCap),
  };
}

function getArchiveBucketId(scopeKey: string, kind: ArchiveRecordKind): string {
  return `${kind}::${scopeKey}`;
}

export async function loadArchivedRecords<T extends { id: string }>(
  scopeKey: string,
  kind: ArchiveRecordKind
): Promise<T[]> {
  try {
    const db = await openVaultDB();
    if (!db.objectStoreNames.contains(ARCHIVE_STORE_NAME)) return [];
    const bucketId = getArchiveBucketId(scopeKey, kind);
    return await new Promise<T[]>((resolve) => {
      const tx = db.transaction(ARCHIVE_STORE_NAME, 'readonly');
      const store = tx.objectStore(ARCHIVE_STORE_NAME);
      const req = store.get(bucketId);
      req.onsuccess = () => {
        const res = req.result as { records?: T[] } | undefined;
        resolve(Array.isArray(res?.records) ? res.records : []);
      };
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

export async function replaceArchivedRecords<T extends { id: string }>(
  scopeKey: string,
  kind: ArchiveRecordKind,
  records: readonly T[]
): Promise<void> {
  try {
    const db = await openVaultDB();
    if (!db.objectStoreNames.contains(ARCHIVE_STORE_NAME)) return;
    const bucketId = getArchiveBucketId(scopeKey, kind);
    await new Promise<void>((resolve) => {
      const tx = db.transaction(ARCHIVE_STORE_NAME, 'readwrite');
      const store = tx.objectStore(ARCHIVE_STORE_NAME);
      if (records.length === 0) {
        store.delete(bucketId);
      } else {
        store.put({
          id: bucketId,
          scopeKey,
          kind,
          updatedAtIso: new Date().toISOString(),
          records: [...records],
        });
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore IndexedDB unavailability
  }
}

export async function mergeArchivedRecords<T extends { id: string }>(
  scopeKey: string,
  kind: ArchiveRecordKind,
  incomingRecords: readonly T[]
): Promise<void> {
  if (incomingRecords.length === 0) return;
  try {
    const existing = await loadArchivedRecords<T>(scopeKey, kind);
    const byId = new Map<string, T>();
    for (const item of incomingRecords) {
      if (item && typeof item.id === 'string') byId.set(item.id, item);
    }
    for (const item of existing) {
      if (item && typeof item.id === 'string' && !byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
    await replaceArchivedRecords(scopeKey, kind, Array.from(byId.values()));
  } catch {
    // ignore
  }
}

export async function removeArchivedRecordById(
  scopeKey: string,
  kind: ArchiveRecordKind,
  recordId: string
): Promise<void> {
  try {
    const existing = await loadArchivedRecords<{ id: string }>(scopeKey, kind);
    if (existing.length === 0) return;
    const next = existing.filter((r) => r.id !== recordId);
    if (next.length !== existing.length) {
      await replaceArchivedRecords(scopeKey, kind, next);
    }
  } catch {
    // ignore
  }
}

/**
 * Triggers an immediate offline snapshot export file download to the user's hard drive
 */
export function triggerLocalFileBackupDownload(meta?: {
  shiftNumber?: string;
  businessType?: string;
  storeName?: string;
}): void {
  const snapshotData = extractFullLocalSnapshot(meta);
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10);
  const timeStr = now.toTimeString().slice(0, 5).replace(':', '-');
  const shiftTag = meta?.shiftNumber ? `-shift-${meta.shiftNumber}` : '';
  const actTag = meta?.businessType ? `-${meta.businessType}` : '';
  const fileName = `hesba-offline-backup${actTag}${shiftTag}-${dateStr}_${timeStr}.json`;

  const blob = new Blob([JSON.stringify(snapshotData, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Checks whether auto-backup on Z-Report is currently enabled
 */
export function isAutoBackupOnZReportEnabled(): boolean {
  try {
    const val = localStorage.getItem(AUTO_BACKUP_ON_ZREPORT_KEY);
    // Enabled by default for complete safety
    return val !== 'false';
  } catch (_e) {
    return true;
  }
}

/**
 * Sets whether auto-backup on Z-Report is enabled
 */
export function setAutoBackupOnZReportEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(AUTO_BACKUP_ON_ZREPORT_KEY, enabled ? 'true' : 'false');
  } catch (_e) {}
}
