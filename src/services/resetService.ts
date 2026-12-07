import { BusinessActivityMode } from '../types';
import {
  clearLocalActivationForFactoryReset,
  getCustomStoreNameForActivity,
  pushDeviceStateToLocalBridge,
  setCustomStoreNameForActivity,
} from '../utils/licenseManager';
import { clearAllVaultSnapshots } from '../utils/offlineStorageProtection';
import { writeEncryptedJson } from '../utils/securityEngine';

const ALL_SECTOR_SUFFIXES = [
  'restaurant_cafe',
  'cafe_only',
  'patisserie_sweets',
  'coffee_mill_only',
  'supermarket',
  'retail_fashion',
  'gym_fitness',
  'electrical_hardware',
  'bookstore_stationary',
  'perfumery',
  'produce_market',
  'beauty_salon_men',
  'beauty_salon_women',
  'general_commercial',
  'both',
];

const OPERATIONAL_COLLECTION_PREFIXES = [
  'hesba_products_v5_',
  'hesba_orders_v5_',
  'hesba_suppliers_v5_',
  'hesba_expenses_v5_',
  'hesba_employees_v5_',
  'hesba_recipes_v5_',
  'hesba_wholesale_v5_',
  'hesba_kds_v5_',
  'hesba_zreports_v5_',
  'hesba_tables_v5_',
  'hesba_drivers_v5_',
  'hesba_delivery_customers_v5_',
  'hesba_auditlogs_v5_',
  'hisba_custom_categories_v1_',
  'hisba_preloaded_menu_only_v1_',
];

const LEDGER_AND_OP_EXACT_KEYS = [
  'hisba_active_shift_session_v1',
  'hisba_daily_wastage_v1',
  'hisba_pos_86_items_v1',
  'hisba_wholesale_ledger_v1',
  'hisba_b2b_quotations_v1',
  'hisba_treasury_vouchers_v1',
  'hisba_staff_adjustments_v1',
  'hisba_staff_paid_v1',
  'hisba_table_reservations_v1',
  'hisba_table_waiters_v1',
  'hisba_biometric_logs_v1',
  'hisba_preloaded_menu_seeded_v1',
  'hisba_clean_empty_mode_v1',
  'hisba_clean_initialized_v1',
  'hisba_clean_initialized_v2',
  'hisba_explicit_empty_catalog_v2',
  // Sector Hub keys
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
];

const LEDGER_AND_OP_KEY_PREFIXES = [
  'hisba_invoice_seq_v1',
  'hisba_invoice_seq_v2_',
  'hisba_shift_seq_v1',
  'hisba_exchange_credit_v1_',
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
  'hisba_inventory_wastage_v2',
  'hisba_stock_transfers_v2',
  'hisba_supplier_grn_v2',
  'hisba_supplier_ledger_v2',
  'hisba_aggregator_commissions',
  'hisba_aggregator_settlements',
  'hisba_held_orders_v1_',
  'hisba_loyalty_customers_v1_',
  'hisba_ws_seq_',
  'hesba_payroll',
  'hesba_timed_promos',
  'roastery_',
  'royal_orders',
  'royal_products',
  'bunni_products',
];

const FACTORY_ONLY_REMOVABLE_EXACT_KEYS = [
  'hisba_session_role_v1',
  'hisba_dedicated_app_mode_v1',
  'hisba_business_activity_mode',
  'hisba_salon_gender_mode',
  'hisba_salon_gender_mode_v1',
  'hesba_salon_gender_mode',
  'royal_system_setup',
  'royal_receipt_settings',
  'hesba_permissions_v2',
  'hesba_branches_v3',
  'hisba_paired_devices_v1',
  'hisba_security_pins_configured_v1',
  'bunni_admin_pin_v1',
  'bunni_manager_pin_v1',
  'bunni_cashier_pin_v1',
  'hisba_web_sync_session_v1',
  'hisba_cloud_store_code_v1',
  'hisba_terminal_code_v1',
];

const FACTORY_ONLY_REMOVABLE_PREFIXES = [
  'hisba_custom_store_name_v1',
  'hisba_sec_pin_',
];

export function resolveSalonGenderFromStorage(
  explicitGender?: string
): 'men_barber' | 'women_salon' {
  if (explicitGender === 'women_salon') return 'women_salon';
  if (explicitGender === 'men_barber') return 'men_barber';
  try {
    const raw = localStorage.getItem('royal_system_setup');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.salonGenderMode === 'women_salon') return 'women_salon';
    }
    const saved =
      localStorage.getItem('hisba_salon_gender_mode') ||
      localStorage.getItem('hisba_salon_gender_mode_v1') ||
      localStorage.getItem('hesba_salon_gender_mode');
    if (saved === 'women_salon') return 'women_salon';
  } catch (_e) {}
  return 'men_barber';
}

export function resolveStorageSuffix(
  mode: BusinessActivityMode = 'restaurant_cafe',
  salonGender?: string
): string {
  if (mode === 'beauty_salon') {
    return resolveSalonGenderFromStorage(salonGender) === 'women_salon'
      ? 'beauty_salon_women'
      : 'beauty_salon_men';
  }
  return mode;
}

export function isBlankModeActiveFor(
  mode: BusinessActivityMode = 'restaurant_cafe',
  salonGender?: string
): boolean {
  try {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const qClean = params.get('clean');
      if (qClean === '0' || qClean === 'false') return false;
      if (qClean === '1' || qClean === 'true') return true;
      const winClean = (window as unknown as { __HESBA_CLEAN_START__?: boolean })
        .__HESBA_CLEAN_START__;
      if (winClean === false) return false;
      if (winClean === true) return true;
    }
    const suffix = resolveStorageSuffix(mode, salonGender);
    return localStorage.getItem(`hisba_factory_blank_mode_v3_${suffix}`) === '1';
  } catch (_e) {
    return false;
  }
}

export function isDemoTransactionsClearedFor(
  mode: BusinessActivityMode = 'restaurant_cafe',
  salonGender?: string
): boolean {
  if (isBlankModeActiveFor(mode, salonGender)) return true;
  try {
    const suffix = resolveStorageSuffix(mode, salonGender);
    return localStorage.getItem(`hisba_demo_tx_cleared_v1_${suffix}`) === '1';
  } catch (_e) {
    return false;
  }
}

export function setResetInProgressGuard(active: boolean): void {
  if (typeof window !== 'undefined') {
    (
      window as unknown as { __HESBA_RESET_IN_PROGRESS__?: boolean }
    ).__HESBA_RESET_IN_PROGRESS__ = active;
  }
}

export function isResetInProgress(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(
    (window as unknown as { __HESBA_RESET_IN_PROGRESS__?: boolean })
      .__HESBA_RESET_IN_PROGRESS__
  );
}

function purgeAllOperationalAndHubKeys(): void {
  const keysToRemove: string[] = [];

  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;

    if (
      LEDGER_AND_OP_EXACT_KEYS.includes(k) ||
      OPERATIONAL_COLLECTION_PREFIXES.some((p) => k.startsWith(p)) ||
      LEDGER_AND_OP_KEY_PREFIXES.some((p) => k.startsWith(p))
    ) {
      keysToRemove.push(k);
    }
  }

  for (const suffix of ALL_SECTOR_SUFFIXES) {
    for (const prefix of OPERATIONAL_COLLECTION_PREFIXES) {
      keysToRemove.push(`${prefix}${suffix}`);
    }
  }

  const uniqueKeys = Array.from(new Set(keysToRemove));
  for (const k of uniqueKeys) {
    try {
      localStorage.removeItem(k);
    } catch (_e) {}
  }

  // SECURITY (audit C-03): the lockout counter now lives in `localStorage` and is sealed, so the
  // demo reset must clear it explicitly — otherwise a fresh demo would inherit an old lockout.
  try {
    localStorage.removeItem('hisba_auth_throttle_v2');
  } catch (_e) {}
}

export interface DemoResetOptions {
  businessType?: BusinessActivityMode;
  salonGender?: 'men_barber' | 'women_salon' | 'both';
  resetScope?: 'factory_blank_store' | 'clear_transactions_keep_menu';
  customStoreName?: string;
  reloadPage?: boolean;
}

/**
 * Tier 1 Reset: تصفير الداتا التجريبية لبدء نشاط فعلي
 * - Wipes ALL demo orders, products (unless keep_menu), employees, suppliers, wholesale, expenses,
 *   recipes, KDS tickets, Z-reports, audit logs, tables state, ledgers, sequence counters, sector hubs, and IndexedDB vault.
 * - Sets blank mode flags so zero demo fixtures (like كريم عاشور or sample GRNs/vouchers) resurrect on reload.
 * - STRICTLY PRESERVES `hisba_device_serial_v1` and active `HSB2` license & device lock!
 */
export async function executeDemoDataReset(
  options: DemoResetOptions = {}
): Promise<void> {
  setResetInProgressGuard(true);

  const activeMode =
    options.businessType ||
    (() => {
      try {
        const saved = localStorage.getItem('hisba_business_activity_mode');
        if (saved) return saved as BusinessActivityMode;
        const setupRaw = localStorage.getItem('royal_system_setup');
        if (setupRaw) {
          const parsed = JSON.parse(setupRaw);
          if (parsed?.businessType) return parsed.businessType as BusinessActivityMode;
        }
      } catch (_e) {}
      return 'restaurant_cafe';
    })();

  const activeGender = resolveSalonGenderFromStorage(options.salonGender);
  const scope = options.resetScope || 'factory_blank_store';

  purgeAllOperationalAndHubKeys();

  for (const suffix of ALL_SECTOR_SUFFIXES) {
    try {
      localStorage.setItem(`hisba_demo_tx_cleared_v1_${suffix}`, '1');
      if (scope === 'factory_blank_store') {
        localStorage.setItem(`hisba_factory_blank_mode_v3_${suffix}`, '1');
      } else {
        localStorage.removeItem(`hisba_factory_blank_mode_v3_${suffix}`);
      }
    } catch (_e) {}
  }

  // Write explicit empty arrays for hub lists that otherwise fall back to initial demo fixtures
  try {
    localStorage.setItem('hisba_treasury_vouchers_v1', '[]');
    localStorage.setItem('hisba_wholesale_ledger_v1', '[]');
    localStorage.setItem('hisba_b2b_quotations_v1', '[]');
    localStorage.setItem('hisba_staff_adjustments_v1', '[]');
    localStorage.setItem('hisba_staff_paid_v1', '[]');
    localStorage.setItem('hisba_gym_members_v1', '[]');
    localStorage.setItem('hisba_perfume_formulas_v1', '[]');
    localStorage.setItem('hisba_perfume_oil_drums_v1', '[]');
    localStorage.setItem('hisba_patisserie_cake_orders_v1', '[]');
    localStorage.setItem('hisba_salon_appointments_v2', '[]');
    localStorage.setItem('hisba_salon_appointments_hub_v1', '[]');
    localStorage.setItem('hisba_produce_spoilage_v1', '[]');
    localStorage.setItem(`hisba_supplier_grn_v2_${activeMode}`, '[]');
    localStorage.setItem(`hisba_supplier_ledger_v2_${activeMode}`, '[]');
    localStorage.setItem(`hisba_stock_transfers_v2_${activeMode}`, '[]');

    const deviceSerial = localStorage.getItem('hisba_device_serial_v1') || '';
    const activeSuffix = resolveStorageSuffix(activeMode, activeGender);
    localStorage.setItem(`hisba_treasury_vouchers_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_wholesale_ledger_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_b2b_quotations_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_table_waiters_v1_${activeSuffix}`, '{}');
    localStorage.setItem(`hisba_table_reservations_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_staff_adjustments_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_staff_paid_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_pos_86_items_v1_${activeSuffix}`, '{}');
    localStorage.setItem(`hisba_salon_appointments_v2_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_salon_appointments_hub_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_gym_members_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_patisserie_cake_orders_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_perfume_formulas_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_perfume_oil_drums_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_produce_spoilage_v1_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_inventory_wastage_v2_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_stock_transfers_v2_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_supplier_grn_v2_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_supplier_ledger_v2_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_aggregator_settlements_${activeSuffix}`, '[]');
    localStorage.setItem(`hesba_timed_promos_${activeSuffix}`, '[]');
    localStorage.setItem(`hisba_loyalty_customers_v1_${activeMode}_${activeGender}`, '[]');
    localStorage.setItem(`hisba_held_orders_v1_${activeMode}_${activeGender}`, '[]');
    if (scope === 'factory_blank_store') {
      writeEncryptedJson(`hesba_products_v5_${activeSuffix}`, [], deviceSerial);
      writeEncryptedJson(`hisba_custom_categories_v1_${activeSuffix}`, [], deviceSerial);
    }
    writeEncryptedJson(`hesba_orders_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_employees_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_suppliers_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_expenses_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_wholesale_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_zreports_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_auditlogs_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_kds_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_recipes_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_drivers_v5_${activeSuffix}`, [], deviceSerial);
    writeEncryptedJson(`hesba_delivery_customers_v5_${activeSuffix}`, [], deviceSerial);

    if (options.customStoreName && options.customStoreName.trim()) {
      setCustomStoreNameForActivity(activeMode, options.customStoreName.trim());
    } else if (!getCustomStoreNameForActivity(activeMode)) {
      // keep existing setup
    }
  } catch (_e) {}

  await clearAllVaultSnapshots();

  if (typeof window !== 'undefined') {
    (window as unknown as { __HESBA_CLEAN_START__?: boolean }).__HESBA_CLEAN_START__ =
      scope === 'factory_blank_store';
  }

  pushDeviceStateToLocalBridge(Boolean(options.customStoreName));

  if (options.reloadPage !== false && typeof window !== 'undefined') {
    window.location.reload();
  }
}

/**
 * Tier 2 Reset: إعادة ضبط المصنع بالكامل (Full Factory Reset)
 * - Wipes all operational, ledger, hub, receipt, setup, PIN, and IndexedDB vault data.
 * - Clears local activation & device lock via `clearLocalActivationForFactoryReset()` and notifies Print Bridge.
 * - STRICTLY PRESERVES `hisba_device_serial_v1` and `hisba_active_license_pk_v1` so the exact same
 *   customer license key bound to this machine hardware serial can be re-entered cleanly!
 */
export async function executeFullFactoryReset(options: { reloadPage?: boolean } = {}): Promise<void> {
  setResetInProgressGuard(true);

  purgeAllOperationalAndHubKeys();

  const factoryKeysToRemove: string[] = [...FACTORY_ONLY_REMOVABLE_EXACT_KEYS];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k) continue;
    if (
      FACTORY_ONLY_REMOVABLE_PREFIXES.some((p) => k.startsWith(p)) ||
      k.startsWith('hisba_demo_tx_cleared_v1_') ||
      k.startsWith('hisba_factory_blank_mode_v3_')
    ) {
      factoryKeysToRemove.push(k);
    }
  }

  for (const k of Array.from(new Set(factoryKeysToRemove))) {
    try {
      localStorage.removeItem(k);
    } catch (_e) {}
  }

  // Enter blank clean-start mode for all sectors so even after re-activation no phantom demo fixtures reappear
  for (const suffix of ALL_SECTOR_SUFFIXES) {
    try {
      localStorage.setItem(`hisba_factory_blank_mode_v3_${suffix}`, '1');
      localStorage.setItem(`hisba_demo_tx_cleared_v1_${suffix}`, '1');
    } catch (_e) {}
  }

  clearLocalActivationForFactoryReset();
  await clearAllVaultSnapshots();

  if (options.reloadPage !== false && typeof window !== 'undefined') {
    window.location.reload();
  }
}
