// Store-sync room persistence + merge (Phase 7 extraction from server.ts).
// Owns the on-disk room files: durable atomic writes with a .bak fallback,
// the per-room mutation queue (every read-modify-write runs inside it so
// concurrent requests can never lost-update each other), stale-device
// pruning, and the newest-wins array merge with optional field-wise
// reconciliation (product stock). Behaviour is identical to the inline
// originals; the constructor takes the sync directory the originals closed
// over.

import fs from 'node:fs';
import { getRoomFilePath, getRoomKey } from './storeSyncRooms.ts';
import { mergeStockLedgerRecords } from '../src/shared/stockLedgerMerge.ts';

export interface StoredSyncRoom {
  storeCode: string;
  sectorKey: string;
  storeName: string;
  businessType: string;
  pinSalt: string;
  pinHash: string;
  sessionTokenHashes: string[];
  // SECURITY (audit H-05): the role each issued session token is bound to, keyed by
  // sha256(token). The role in a push BODY is client-supplied and must never grant more
  // than the role this token was paired with. Rooms paired before this field existed have
  // no entry; they keep the legacy behaviour until the device pairs again.
  sessionTokenRoles?: Record<string, 'pos' | 'admin' | 'kds' | 'full'>;
  // SECURITY (audit D): optional deviceSerial bound to each sync session token hash so revoked
  // SaaS devices remain blocked on subsequent pushes/pulls even if they omit deviceSerial.
  sessionTokenSerials?: Record<string, string>;
  syncVersion: number;
  updatedAtIso: string;
  updatedByDeviceId?: string;
  connectedDevices: Record<
    string,
    {
      deviceId: string;
      deviceName: string;
      deviceRole: 'pos' | 'admin' | 'kds' | 'full';
      branchName: string;
      cashierName?: string;
      deviceSerial?: string;
      lastSeenIso: string;
    }
  >;
  data: Record<string, unknown>;
}

export interface SyncRoomMutation<T> {
  result: T;
  // When set (and not null) the room is persisted immediately inside the critical section.
  nextRoom?: StoredSyncRoom | null;
}

export type StockReconcileFn = (
  winner: Record<string, unknown>,
  other: Record<string, unknown>,
) => Record<string, unknown> | null;

export class StoreSyncRoomStore {
  private readonly syncDir: string;
  private readonly roomMutationQueues = new Map<string, Promise<unknown>>();

  constructor(syncDir: string) {
    this.syncDir = syncDir;
    fs.mkdirSync(syncDir, { recursive: true });
  }

  readSyncRoom(storeCode: string, sectorKey: string): StoredSyncRoom | null {
    const p = getRoomFilePath(this.syncDir, storeCode, sectorKey);
    const bak = `${p}.bak`;
    for (const candidate of [p, bak]) {
      if (!fs.existsSync(candidate)) continue;
      try {
        const parsed = JSON.parse(fs.readFileSync(candidate, 'utf8')) as StoredSyncRoom;
        if (parsed && typeof parsed.storeCode === 'string' && typeof parsed.sectorKey === 'string') {
          return parsed;
        }
      } catch {
        // Fallback to .bak if primary room file was truncated/corrupted
      }
    }
    return null;
  }

  pruneStaleRoomDevices(room: StoredSyncRoom, maxAgeMs = 1000 * 60 * 60 * 24 * 7): void {
    if (!room.connectedDevices || typeof room.connectedDevices !== 'object') {
      room.connectedDevices = {};
      return;
    }
    const cutoffMs = Date.now() - maxAgeMs;
    for (const [devId, dev] of Object.entries(room.connectedDevices)) {
      const seenMs = new Date(dev?.lastSeenIso || 0).getTime();
      if (!Number.isFinite(seenMs) || seenMs < cutoffMs) {
        delete room.connectedDevices[devId];
      }
    }
  }

  // Durable write: flush the temp file to the physical disk before the atomic rename so a
  // power loss right after the rename cannot leave an empty/partial room file behind.
  private writeFileDurableSync(targetPath: string, contents: string): void {
    const fd = fs.openSync(targetPath, 'w');
    try {
      fs.writeFileSync(fd, contents, 'utf8');
      fs.fsyncSync(fd);
    } finally {
      fs.closeSync(fd);
    }
  }

  writeSyncRoomAtomic(room: StoredSyncRoom): void {
    this.pruneStaleRoomDevices(room);
    fs.mkdirSync(this.syncDir, { recursive: true });
    const target = getRoomFilePath(this.syncDir, room.storeCode, room.sectorKey);
    const bak = `${target}.bak`;
    const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
    const serialized = JSON.stringify(room);
    this.writeFileDurableSync(tmp, serialized);
    if (fs.existsSync(target)) {
      try {
        fs.copyFileSync(target, bak);
      } catch {
        // Best-effort backup before atomic swap
      }
    }
    fs.renameSync(tmp, target);
  }

  // Per-room mutation queue. Every read-modify-write cycle on a room file must run through
  // `mutateSyncRoom` so two concurrent requests can never load the same version and then
  // overwrite each other on disk (classic lost-update on /api/store-sync/push & /qr-order).
  mutateSyncRoom<T>(
    storeCode: string,
    sectorKey: string,
    mutator: (current: StoredSyncRoom | null) => SyncRoomMutation<T>,
  ): Promise<T> {
    const queueKey = getRoomKey(storeCode, sectorKey);
    const previous = this.roomMutationQueues.get(queueKey) || Promise.resolve();
    const run = previous
      .catch(() => undefined)
      .then(() => {
        // Always re-read from disk inside the critical section: the queued task must see
        // every write performed by the tasks scheduled before it.
        const current = this.readSyncRoom(storeCode, sectorKey);
        const { result, nextRoom } = mutator(current);
        if (nextRoom) this.writeSyncRoomAtomic(nextRoom);
        return result;
      });
    this.roomMutationQueues.set(queueKey, run);
    return run;
  }

  formatConnectedDevicesList(room: StoredSyncRoom) {
    const nowMs = Date.now();
    return Object.values(room.connectedDevices || {})
      .filter((d) => nowMs - new Date(d.lastSeenIso).getTime() < 1000 * 60 * 60 * 24)
      .sort((a, b) => (b.lastSeenIso || '').localeCompare(a.lastSeenIso || ''));
  }
}

// Recency key used to resolve "same id on two devices" conflicts instead of blindly
// letting the pushed copy win (which silently reverted edits made on another terminal).
export function parseRecordRecencyMs(record: Record<string, unknown>): number {
  const candidates = [
    record.updatedAtIso,
    record.partialRefundAtIso,
    record.refundedAtIso,
    record.createdAtIso,
    record.lastEditedAt,
    record.updatedAt,
    record.createdAt,
  ];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' || typeof candidate === 'number') {
      const ts = typeof candidate === 'number' ? candidate : Date.parse(candidate);
      if (Number.isFinite(ts)) return ts as number;
    }
  }
  return 0;
}

// Two terminals that sold the same product from the same stock each push a different `stock`;
// add their movements instead of letting the newer record erase the other sale.
export function reconcileProductStock(
  winner: Record<string, unknown>,
  other: Record<string, unknown>,
): Record<string, unknown> | null {
  if (typeof winner.stock !== 'number' || typeof other.stock !== 'number') return null;
  try {
    return mergeStockLedgerRecords(
      winner as unknown as Parameters<typeof mergeStockLedgerRecords>[0],
      other as unknown as Parameters<typeof mergeStockLedgerRecords>[0],
    ) as unknown as Record<string, unknown> | null;
  } catch {
    return null;
  }
}

export function mergeByIdArray(
  existingRaw: unknown,
  incomingRaw: unknown,
  limit: number,
  // Optional hook for collections whose records can be reconciled field-wise instead of
  // newest-wins (product stock). Return null to keep the newest-wins rule.
  reconcile?: StockReconcileFn,
): Array<Record<string, unknown>> {
  const existing = Array.isArray(existingRaw)
    ? (existingRaw as Array<Record<string, unknown>>)
    : [];
  const incoming = Array.isArray(incomingRaw)
    ? (incomingRaw as Array<Record<string, unknown>>)
    : [];
  const byId = new Map<string, Record<string, unknown>>();
  for (const item of incoming) {
    if (item && typeof item === 'object' && typeof item.id === 'string') {
      byId.set(item.id, item);
    }
  }
  for (const item of existing) {
    if (item && typeof item === 'object' && typeof item.id === 'string') {
      const current = byId.get(item.id);
      if (!current) {
        byId.set(item.id, item);
        continue;
      }
      // Keep the newest revision; ties stay with the pushed copy (the writer).
      const existingIsNewer = parseRecordRecencyMs(item) > parseRecordRecencyMs(current);
      const winner = existingIsNewer ? item : current;
      const loser = existingIsNewer ? current : item;
      const reconciled = reconcile ? reconcile(winner, loser) : null;
      byId.set(item.id, reconciled ?? winner);
    }
  }
  // Slicing the Map order used to drop the OLDEST records (rotation = silent data loss).
  // Keep the newest `limit` entries and preserve the original insertion order they had.
  const entries = Array.from(byId.values());
  if (entries.length <= limit) return entries;
  const recency = new Map<Record<string, unknown>, number>();
  for (const entry of entries) recency.set(entry, parseRecordRecencyMs(entry));
  const keep = new Set(
    [...entries]
      .sort((a, b) => (recency.get(a) || 0) - (recency.get(b) || 0))
      .slice(0, limit),
  );
  return entries.filter((entry) => keep.has(entry));
}
