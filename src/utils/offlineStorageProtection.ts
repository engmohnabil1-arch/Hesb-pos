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
const DB_VERSION = 1;
export const AUTO_BACKUP_ON_ZREPORT_KEY = 'hisba_auto_backup_on_zreport_v1';

/**
 * Open or upgrade the IndexedDB Vault for persistent local storage mirror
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
 * Deletes all stored snapshots inside the IndexedDB Vault (used on Demo Reset / Factory Reset).
 */
export async function clearAllVaultSnapshots(): Promise<void> {
  try {
    const db = await openVaultDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(VAULT_STORE_NAME, 'readwrite');
      const store = tx.objectStore(VAULT_STORE_NAME);
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch (_e) {
    // ignore IndexedDB unavailability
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
