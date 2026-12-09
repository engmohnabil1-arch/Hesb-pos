import { BusinessActivityMode } from '../types';
import { decryptStorageString, encryptStorageString } from './securityEngine';

/**
 * Unified Registry of Sector Hubs & Operational Ledger Keys across Hesba POS 12 Sectors.
 * Used by Cloud Sync (Firebase Firestore), Web Store Sync (/api/store-sync),
 * Offline IndexedDB Vault, and Full System JSON Backups.
 */
export const SECTOR_HUB_KEYS = [
  'hisba_commercial_hub_v2',
  'hisba_gym_members_v1',
  'hisba_gym_members_v2',
  'hisba_gym_Trainers_v2',
  'hisba_gym_pt_v2',
  'hisba_gym_classes_v2',
  'hisba_gym_checkins_v2',
  'hisba_gym_diet_v1',
  'hisba_gym_inbody_v2',
  'hisba_gym_lockers_v2',
  'hisba_gym_alert_days_v1',
  'hisba_gym_gate_access_logs_v1',
  'hisba_gym_gate_hw_config_v1',
  'hisba_turnstile_logs_v1',
  'hisba_perfume_formulas_v1',
  'hisba_perfume_oil_drums_v1',
  'hisba_patisserie_cake_orders_v1',
  'hisba_custom_cake_orders_v1',
  'hisba_sweets_tray_logs_v1',
  'hisba_salon_appointments_v2',
  'hisba_salon_appointments_hub_v1',
  'hisba_produce_spoilage_v1',
  'hisba_warranties_v1',
  'hisba_roast_batches_v1',
  'hisba_wholesale_ledger_v1',
  'hisba_b2b_quotations_v1',
  'hisba_treasury_vouchers_v1',
  'hisba_staff_adjustments_v1',
  'hisba_staff_paid_v1',
  'hisba_biometric_logs_v1',
  'hisba_pos_86_items_v1',
  'hisba_table_waiters_v1',
  'hisba_table_reservations_v1',
  'hisba_daily_wastage_v1',
] as const;

export const SECTOR_SCOPED_HUB_PREFIXES = [
  'hisba_supplier_grn_v2_',
  'hisba_supplier_ledger_v2_',
  'hisba_inventory_wastage_v2_',
  'hisba_stock_transfers_v2_',
  'hisba_wholesale_ledger_v1_',
  'hisba_b2b_quotations_v1_',
  'hisba_treasury_vouchers_v1_',
  'hisba_table_waiters_v1_',
  'hisba_table_reservations_v1_',
  'hisba_staff_adjustments_v1_',
  'hisba_staff_paid_v1_',
  'hisba_pos_86_items_v1_',
  'hisba_salon_appointments_v2_',
  'hisba_salon_appointments_hub_v1_',
  'hisba_gym_members_v1_',
  'hisba_gym_alert_days_v1_',
  'hisba_patisserie_cake_orders_v1_',
  'hisba_perfume_formulas_v1_',
  'hisba_perfume_oil_drums_v1_',
  'hisba_produce_spoilage_v1_',
  'hisba_aggregator_commissions',
  'hisba_aggregator_settlements',
  'hisba_loyalty_customers_v1_',
  'hisba_held_orders_v1_',
  'hisba_qr_orders_v1_',
  'hisba_manual_journals_v1_',
  'hisba_einvoice_queue_v1_',
  'hisba_einvoice_config_v1_',
  'hesba_payroll',
  'hesba_timed_promos',
] as const;

export type SectorScopedBaseKey =
  | 'hisba_wholesale_ledger_v1'
  | 'hisba_b2b_quotations_v1'
  | 'hisba_treasury_vouchers_v1'
  | 'hisba_table_waiters_v1'
  | 'hisba_table_reservations_v1'
  | 'hisba_staff_adjustments_v1'
  | 'hisba_staff_paid_v1'
  | 'hisba_pos_86_items_v1'
  | 'hisba_salon_appointments_v2'
  | 'hisba_salon_appointments_hub_v1'
  | 'hisba_gym_members_v1'
  | 'hisba_gym_alert_days_v1'
  | 'hisba_patisserie_cake_orders_v1'
  | 'hisba_perfume_formulas_v1'
  | 'hisba_perfume_oil_drums_v1'
  | 'hisba_produce_spoilage_v1'
  | 'hisba_aggregator_commissions'
  | 'hisba_aggregator_settlements'
  | 'hisba_inventory_wastage_v2'
  | 'hisba_stock_transfers_v2'
  | 'hisba_supplier_grn_v2'
  | 'hisba_supplier_ledger_v2'
  | 'hisba_qr_orders_v1'
  | 'hisba_manual_journals_v1'
  | 'hisba_customer_deposits_v1'
  | 'hisba_deferred_subscriptions_v1'
  | 'hisba_service_commissions_v1'
  | 'hisba_einvoice_queue_v1'
  | 'hisba_einvoice_config_v1'
  | 'hesba_timed_promos';

const SECTOR_HUB_KEY_SET = new Set<string>(SECTOR_HUB_KEYS);

export function resolveHubSectorSuffix(
  businessType?: BusinessActivityMode | string,
  salonGenderMode?: string
): string {
  const mode = String(businessType || 'restaurant_cafe').trim() || 'restaurant_cafe';
  if (mode === 'beauty_salon') {
    const resolvedGender =
      salonGenderMode === 'women_salon'
        ? 'women_salon'
        : salonGenderMode === 'men_barber'
        ? 'men_barber'
        : typeof localStorage !== 'undefined' &&
          (localStorage.getItem('hisba_salon_gender_mode') === 'women_salon' ||
            localStorage.getItem('hesba_salon_gender_mode') === 'women_salon')
        ? 'women_salon'
        : 'men_barber';
    return resolvedGender === 'women_salon' ? 'beauty_salon_women' : 'beauty_salon_men';
  }
  return mode;
}

export function getSectorScopedHubStorageKey(
  baseKey: SectorScopedBaseKey,
  businessType?: BusinessActivityMode | string,
  salonGenderMode?: string
): string {
  return `${baseKey}_${resolveHubSectorSuffix(businessType, salonGenderMode)}`;
}

export function readSectorScopedHubState<T>(
  baseKey: SectorScopedBaseKey,
  businessType: BusinessActivityMode | string | undefined,
  fallback: T,
  salonGenderMode?: string
): T {
  const scopedKey = getSectorScopedHubStorageKey(baseKey, businessType, salonGenderMode);
  const scopedVal = readRawOrEncryptedHubValue(scopedKey);
  if (scopedVal !== undefined && scopedVal !== null) {
    return scopedVal as T;
  }
  const mode = String(businessType || '').trim();
  if (mode && `${baseKey}_${mode}` !== scopedKey) {
    const modeOnlyVal = readRawOrEncryptedHubValue(`${baseKey}_${mode}`);
    if (modeOnlyVal !== undefined && modeOnlyVal !== null) {
      return modeOnlyVal as T;
    }
  }
  if (typeof localStorage !== 'undefined') {
    const legacyVal = readRawOrEncryptedHubValue(baseKey);
    if (legacyVal !== undefined && legacyVal !== null) {
      try {
        localStorage.setItem(scopedKey, JSON.stringify(legacyVal));
        localStorage.removeItem(baseKey);
      } catch {}
      return legacyVal as T;
    }
  }
  return fallback;
}

export function writeSectorScopedHubState(
  baseKey: SectorScopedBaseKey,
  businessType: BusinessActivityMode | string | undefined,
  value: unknown,
  salonGenderMode?: string
): string {
  const scopedKey = getSectorScopedHubStorageKey(baseKey, businessType, salonGenderMode);
  if (typeof localStorage !== 'undefined') {
    try {
      const serialized = JSON.stringify(value);
      // These ledgers (treasury vouchers, staff paid, wholesale ledger, supplier GRN, ...) were
      // written in PLAINTEXT while everything else is an authenticated AES envelope. Encrypting
      // them closes the integrity hole and keeps the at-rest guarantee uniform.
      const payload = encryptStorageString(serialized, scopedKey);
      if (localStorage.getItem(scopedKey) !== payload) {
        localStorage.setItem(scopedKey, payload);
        notifySectorHubChanged(scopedKey);
      }
    } catch {}
  }
  return scopedKey;
}

export function isSectorHubStorageKey(key: string): boolean {
  if (!key) return false;
  if (SECTOR_HUB_KEY_SET.has(key)) return true;
  return SECTOR_SCOPED_HUB_PREFIXES.some((prefix) => key.startsWith(prefix));
}

export function getSectorScopedHubKeys(
  businessType?: BusinessActivityMode | string,
  salonGenderMode?: string
): string[] {
  const mode = String(businessType || '').trim();
  if (!mode) return [];
  const suffix = resolveHubSectorSuffix(mode, salonGenderMode);
  return [
    `hisba_supplier_grn_v2_${mode}`,
    `hisba_supplier_ledger_v2_${mode}`,
    `hisba_inventory_wastage_v2_${mode}`,
    `hisba_stock_transfers_v2_${mode}`,
    `hisba_supplier_grn_v2_${suffix}`,
    `hisba_supplier_ledger_v2_${suffix}`,
    `hisba_inventory_wastage_v2_${suffix}`,
    `hisba_stock_transfers_v2_${suffix}`,
    `hisba_wholesale_ledger_v1_${suffix}`,
    `hisba_b2b_quotations_v1_${suffix}`,
    `hisba_treasury_vouchers_v1_${suffix}`,
    `hisba_table_waiters_v1_${suffix}`,
    `hisba_table_reservations_v1_${suffix}`,
    `hisba_staff_adjustments_v1_${suffix}`,
    `hisba_staff_paid_v1_${suffix}`,
    `hisba_pos_86_items_v1_${suffix}`,
    `hisba_salon_appointments_v2_${suffix}`,
    `hisba_salon_appointments_hub_v1_${suffix}`,
    `hisba_gym_members_v1_${suffix}`,
    `hisba_gym_alert_days_v1_${suffix}`,
    `hisba_patisserie_cake_orders_v1_${suffix}`,
    `hisba_perfume_formulas_v1_${suffix}`,
    `hisba_perfume_oil_drums_v1_${suffix}`,
    `hisba_produce_spoilage_v1_${suffix}`,
    `hisba_aggregator_commissions_${suffix}`,
    `hisba_aggregator_settlements_${suffix}`,
    `hesba_timed_promos_${suffix}`,
  ];
}

function sanitizeHubValue<T>(val: T): T {
  if (val === undefined) return null as unknown as T;
  if (typeof val === 'number') {
    return (Number.isFinite(val) ? val : 0) as unknown as T;
  }
  if (Array.isArray(val)) {
    return val
      .filter((item) => item !== undefined)
      .map((item) => sanitizeHubValue(item)) as unknown as T;
  }
  if (val !== null && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = sanitizeHubValue(v);
      }
    }
    return out as T;
  }
  return val;
}

/**
 * True when the raw localStorage value is a `HSB_AES_` envelope we could NOT authenticate.
 * Such a value is unreadable (wrong device serial, legacy V1, or tampering) and MUST never be
 * overwritten with the value we would otherwise derive from `undefined` — that turned the
 * record into `HSB_AES_V2$(null)` and destroyed the user's ledger data permanently.
 */
function isUnreadableHubEnvelope(key: string): boolean {
  if (typeof localStorage === 'undefined') return false;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === '') return false;
    if (!raw.startsWith('HSB_AES_')) return false;
    return decryptStorageString(raw, key) === null;
  } catch {
    return false;
  }
}

function readRawOrEncryptedHubValue(key: string): unknown | undefined {
  if (typeof localStorage === 'undefined') return undefined;
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === '') return undefined;
    if (raw.startsWith('HSB_AES_')) {
      const dec = decryptStorageString(raw, key);
      if (dec === null) return undefined;
      try {
        return JSON.parse(dec);
      } catch {
        return dec;
      }
    }
    try {
      return JSON.parse(raw);
    } catch {
      return raw;
    }
  } catch {
    return undefined;
  }
}

/**
 * Collects a structured dictionary of all Sector Hubs and Ledger records currently
 * stored on this terminal so they are preserved cleanly across Cloud Sync, Web Store Sync,
 * Offline Vault, and Full System JSON Backups.
 */
export function collectSectorHubsSnapshot(
  businessType?: BusinessActivityMode | string
): Record<string, unknown> {
  if (typeof localStorage === 'undefined') return {};
  const candidateKeys = new Set<string>([
    ...SECTOR_HUB_KEYS,
    ...getSectorScopedHubKeys(businessType),
  ]);

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && isSectorHubStorageKey(k)) {
        candidateKeys.add(k);
      }
    }
  } catch {
    // ignore storage iteration failures
  }

  const snapshot: Record<string, unknown> = {};
  for (const key of candidateKeys) {
    const val = readRawOrEncryptedHubValue(key);
    if (val !== undefined && val !== null) {
      snapshot[key] = sanitizeHubValue(val);
    }
  }
  return snapshot;
}

function getHubItemIdentity(item: unknown): string | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  for (const field of ['id', 'memberId', 'orderId', 'voucherId', 'key', 'code', 'uid']) {
    const candidate = rec[field];
    if (typeof candidate === 'string' && candidate.trim().length > 0) {
      return `${field}:${candidate.trim()}`;
    }
    if (typeof candidate === 'number' && Number.isFinite(candidate)) {
      return `${field}:${candidate}`;
    }
  }
  return null;
}

/**
 * Merges a remote Sector Hub value with the local value without destructive data loss.
 */
export function mergeHubRecord(
  localVal: unknown,
  remoteVal: unknown,
  preferRemoteScalar: boolean = true
): unknown {
  if (remoteVal === undefined || remoteVal === null) return localVal;
  if (localVal === undefined || localVal === null) return remoteVal;

  if (Array.isArray(remoteVal) && Array.isArray(localVal)) {
    const merged: unknown[] = [];
    const seenIds = new Set<string>();
    const seenSerialized = new Set<string>();

    const pushUnique = (item: unknown) => {
      const id = getHubItemIdentity(item);
      if (id) {
        if (seenIds.has(id)) return;
        seenIds.add(id);
        merged.push(item);
        return;
      }
      const sig = typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean'
        ? String(item)
        : (() => {
            try {
              return JSON.stringify(item);
            } catch {
              return '';
            }
          })();
      if (sig && seenSerialized.has(sig)) return;
      if (sig) seenSerialized.add(sig);
      merged.push(item);
    };

    // Remote items take priority for matching IDs; local-only items are preserved
    remoteVal.forEach(pushUnique);
    localVal.forEach(pushUnique);
    return merged;
  }

  if (
    typeof remoteVal === 'object' &&
    !Array.isArray(remoteVal) &&
    typeof localVal === 'object' &&
    !Array.isArray(localVal)
  ) {
    const out: Record<string, unknown> = { ...(localVal as Record<string, unknown>) };
    for (const [k, rv] of Object.entries(remoteVal as Record<string, unknown>)) {
      if (rv === undefined) continue;
      const lv = out[k];
      if (Array.isArray(rv) && Array.isArray(lv)) {
        out[k] = mergeHubRecord(lv, rv, preferRemoteScalar);
      } else if (
        rv &&
        lv &&
        typeof rv === 'object' &&
        typeof lv === 'object' &&
        !Array.isArray(rv) &&
        !Array.isArray(lv)
      ) {
        out[k] = mergeHubRecord(lv, rv, preferRemoteScalar);
      } else {
        out[k] = rv;
      }
    }
    return out;
  }

  return preferRemoteScalar ? remoteVal : localVal;
}

/**
 * Applies a synchronized Sector Hubs dictionary back into localStorage safely
 * and notifies active Hub React views (`hesba-hubs-updated`).
 */
export function applySectorHubsSnapshot(
  hubs: Record<string, unknown> | undefined | null,
  options?: { merge?: boolean; notify?: boolean; skipExisting?: boolean }
): { updatedKeys: string[] } {
  if (!hubs || typeof hubs !== 'object' || typeof localStorage === 'undefined') {
    return { updatedKeys: [] };
  }
  const merge = options?.merge !== false;
  const notify = options?.notify !== false;
  // Used by the backup restore path, where the exact on-disk envelope was already put back:
  // a key that already holds data must not be rewritten from the decoded snapshot copy.
  const skipExisting = options?.skipExisting === true;
  const updatedKeys: string[] = [];

  for (const [key, remoteVal] of Object.entries(hubs)) {
    if (!isSectorHubStorageKey(key) || remoteVal === undefined || remoteVal === null) {
      continue;
    }
    try {
      // Never write over an envelope we failed to authenticate: we would be replacing real
      // (if currently unreadable) business data with a value built from `undefined`.
      if (isUnreadableHubEnvelope(key)) {
        continue;
      }
      const existingRaw = localStorage.getItem(key);
      if (skipExisting && existingRaw !== null && existingRaw !== '') {
        continue;
      }
      const localVal = readRawOrEncryptedHubValue(key);
      const nextVal = merge && localVal !== undefined ? mergeHubRecord(localVal, remoteVal) : remoteVal;
      const serialized =
        typeof nextVal === 'string' && !existingRaw?.startsWith('{') && !existingRaw?.startsWith('[')
          ? nextVal
          : JSON.stringify(nextVal);
      // A legacy `HSB_AES_V1$` record that decrypted fine is upgraded to the current
      // Encrypt-then-MAC V2 envelope instead of keeping an outdated, weaker format on disk.
      const finalValue = existingRaw?.startsWith('HSB_AES_')
        ? encryptStorageString(serialized, key)
        : serialized;

      if (existingRaw !== serialized && existingRaw !== finalValue) {
        localStorage.setItem(key, finalValue);
        updatedKeys.push(key);
      }
    } catch {
      // ignore per-key storage errors
    }
  }

  if (notify && updatedKeys.length > 0 && typeof window !== 'undefined') {
    try {
      window.dispatchEvent(
        new CustomEvent('hesba-hubs-updated', { detail: { updatedKeys } })
      );
    } catch {
      // ignore custom event dispatch failure
    }
  }

  return { updatedKeys };
}

/**
 * Called by Hub components after writing any Sector Hub key so Cloud Sync / Web Store Sync
 * pushes updated Hub records automatically.
 */
export function notifySectorHubChanged(key: string | string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const keys = Array.isArray(key) ? key : [key];
    window.dispatchEvent(
      new CustomEvent('hesba-hub-local-mutated', {
        detail: { key: keys[0] || '', keys, ts: Date.now() },
      })
    );
  } catch {
    // ignore
  }
}

export function readEncryptedOrPlainHubState<T>(key: string, fallback: T): T {
  const val = readRawOrEncryptedHubValue(key);
  return val !== undefined && val !== null ? (val as T) : fallback;
}
