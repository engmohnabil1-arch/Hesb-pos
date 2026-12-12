/**
 * Per-activity catalog helpers, extracted from App.tsx.
 *
 * Every business activity (restaurant, supermarket, salon, ...) keeps its own encrypted
 * catalog, orders and menu categories in localStorage under an activity-specific suffix.
 * Nothing here touches React state: callers pass the device serial and get plain data back.
 */
import { BusinessActivityMode, DynamicMenuCategory, Order, Product } from '../types';
import { getInitialOrdersForActivity, getInitialProductsForActivity } from '../data/initialData';
import { readEncryptedJson, writeEncryptedJson } from '../utils/securityEngine';
import { parseHesbaMenuPackage } from '../utils/menuCatalogPackage';
import {
  getActivatedDeviceActivity,
  getLockedDeviceActivity,
  setCustomStoreNameForActivity,
} from '../utils/licenseManager';
import {
  isBlankModeActiveFor,
  isDemoTransactionsClearedFor,
  resolveStorageSuffix,
} from './resetService';
import { getPinnedBuildSectorId } from '../sectors/manifests';

export const getBaseCatalogForMode = (
  mode: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): Product[] => {
  return getInitialProductsForActivity(mode, salonGender);
};

export const getModeStorageKeySuffix = (
  mode: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): string => resolveStorageSuffix(mode, salonGender);

export const getActivityPrefix = (mode: BusinessActivityMode): string => {
  if (mode === 'supermarket') return 'mkt-';
  if (mode === 'cafe_only') return 'cafe-';
  if (mode === 'patisserie_sweets') return 'swt-';
  if (mode === 'coffee_mill_only') return 'mill-';
  if (mode === 'retail_fashion') return 'fash-';
  if (mode === 'gym_fitness') return 'gym-';
  if (mode === 'general_commercial') return 'gcm-';
  if (mode === 'electrical_hardware') return 'elec-';
  if (mode === 'bookstore_stationary') return 'book-';
  if (mode === 'perfumery') return 'perf-';
  if (mode === 'produce_market') return 'veg-';
  if (mode === 'beauty_salon') return 'sln-';
  return 'rest-';
};

export const getActivitySkuPrefix = (mode: BusinessActivityMode): string => {
  if (mode === 'supermarket') return 'MKT-';
  if (mode === 'cafe_only') return 'CAFE-';
  if (mode === 'patisserie_sweets') return 'SWT-';
  if (mode === 'coffee_mill_only') return 'MILL-';
  if (mode === 'retail_fashion') return 'FASH-';
  if (mode === 'gym_fitness') return 'GYM-';
  if (mode === 'general_commercial') return 'GCM-';
  if (mode === 'electrical_hardware') return 'ELEC-';
  if (mode === 'bookstore_stationary') return 'BOOK-';
  if (mode === 'perfumery') return 'PRF-';
  if (mode === 'produce_market') return 'VEG-';
  if (mode === 'beauty_salon') return 'SLN-';
  return 'REST-';
};

const ALL_BUILTIN_PREFIXES = [
  'rest-',
  'mkt-',
  'cafe-',
  'swt-',
  'mill-',
  'fash-',
  'gym-',
  'gcm-',
  'elec-',
  'book-',
  'perf-',
  'veg-',
  'sln-',
];

const ALL_BUILTIN_SKU_PREFIXES = [
  'REST-',
  'RST-',
  'RS-',
  'MKT-',
  'SM-',
  'CAFE-',
  'CF-',
  'SWT-',
  'MILL-',
  'ML-',
  'FASH-',
  'FS-',
  'GYM-',
  'GCM-',
  'GM-',
  'ELEC-',
  'EL-',
  'BOOK-',
  'BK-',
  'PRF-',
  'VEG-',
  'SLN-',
];

const ELECTRICAL_ONLY_CATEGORIES = [
  'أسلاك وكابلات',
  'إضاءة وليد',
  'مفاتيح وبرايز',
  'عدد وأدوات',
];

const RESTAURANT_GRILL_KEYWORDS = [
  'ميكس جريل',
  'مشويات',
  'دجاجة مشوية',
  'سماش برجر',
  'بيتزا تشيكن',
  'فيتوتشيني',
  'كباب',
  'كفتة',
  'شيش طاووق',
  'حواوشي',
  'طرب',
];

export const isProductMatchingMode = (
  prod: Product,
  mode: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): boolean => {
  if (!prod || !prod.id) return false;
  if (prod.activityMode && prod.activityMode !== mode) {
    return false;
  }
  if (mode === 'beauty_salon') {
    const effectiveGender =
      salonGender ||
      (() => {
        try {
          const raw = localStorage.getItem('royal_system_setup');
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.salonGenderMode === 'women_salon') return 'women_salon';
          }
          if (localStorage.getItem('hisba_salon_gender_mode_v1') === 'women_salon') {
            return 'women_salon';
          }
        } catch (_e) {}
        return 'men_barber';
      })();
    const isWomenMode = effectiveGender === 'women_salon';
    if (prod.id.startsWith('sln-m') || prod.sku?.toUpperCase().startsWith('SLN-MEN')) {
      return !isWomenMode;
    }
    if (prod.id.startsWith('sln-w') || prod.sku?.toUpperCase().startsWith('SLN-WOM')) {
      return isWomenMode;
    }
  }
  const expectedPrefix = getActivityPrefix(mode);
  const hasBuiltinPrefix = ALL_BUILTIN_PREFIXES.some((pfx) => prod.id.startsWith(pfx));
  if (hasBuiltinPrefix) {
    return prod.id.startsWith(expectedPrefix);
  }
  if (prod.sku) {
    const upperSku = prod.sku.toUpperCase();
    const expectedSkuPrefix = getActivitySkuPrefix(mode);
    const hasBuiltinSku = ALL_BUILTIN_SKU_PREFIXES.some((pfx) => upperSku.startsWith(pfx));
    if (hasBuiltinSku) {
      return upperSku.startsWith(expectedSkuPrefix);
    }
  }
  const catStr = String(prod.category || '');
  const nameStr = `${prod.nameAr || ''} ${prod.nameEg || ''}`;
  if (mode !== 'electrical_hardware' && ELECTRICAL_ONLY_CATEGORIES.includes(catStr)) {
    return false;
  }
  if (
    mode !== 'restaurant_cafe' &&
    (catStr === 'مشويات' ||
      catStr === 'سندوتشات' ||
      RESTAURANT_GRILL_KEYWORDS.some((kw) => nameStr.includes(kw)))
  ) {
    return false;
  }
  const isNonFnbMode =
    mode === 'gym_fitness' ||
    mode === 'electrical_hardware' ||
    mode === 'bookstore_stationary' ||
    mode === 'retail_fashion' ||
    mode === 'perfumery' ||
    mode === 'beauty_salon' ||
    mode === 'produce_market' ||
    mode === 'supermarket';
  const fnbCategories = [
    'مشويات',
    'سندوتشات',
    'بيتزا',
    'باستا',
    'مشروبات ساخنة',
    'مشروبات باردة',
    'مخبوزات وحلويات',
    'حلويات',
  ];
  if (isNonFnbMode && fnbCategories.includes(catStr)) {
    return false;
  }
  return true;
};

export const isOrderMatchingMode = (
  ord: Order,
  mode: BusinessActivityMode,
  salonGender?: 'men_barber' | 'women_salon' | 'both'
): boolean => {
  if (!ord || !Array.isArray(ord.items)) return false;
  return ord.items.every((it) => isProductMatchingMode(it.product, mode, salonGender));
};

export const isValidActivityMode = (val: unknown): val is BusinessActivityMode =>
  val === 'supermarket' ||
  val === 'cafe_only' ||
  val === 'patisserie_sweets' ||
  val === 'coffee_mill_only' ||
  val === 'retail_fashion' ||
  val === 'gym_fitness' ||
  val === 'electrical_hardware' ||
  val === 'bookstore_stationary' ||
  val === 'perfumery' ||
  val === 'produce_market' ||
  val === 'beauty_salon' ||
  val === 'general_commercial' ||
  val === 'restaurant_cafe';

export const resolveBootActivityMode = (): BusinessActivityMode => {
  const pinnedBuildSector = getPinnedBuildSectorId();
  if (pinnedBuildSector) {
    return pinnedBuildSector;
  }
  try {
    // 1. Explicit URL query parameter (?activity=...) from PWA / Direct Link launcher
    const params = new URLSearchParams(window.location.search);
    const queryAct = params.get('activity');
    const queryLock = params.get('lock');
    const queryStoreName = params.get('storeName');
    const queryPrinterIp = params.get('printerIp');

    if (queryPrinterIp && queryPrinterIp.trim()) {
      localStorage.setItem('hisba_printer_ip', queryPrinterIp.trim());
      localStorage.setItem('hisba_printer_mode', 'network_ip');
    }

    if (isValidActivityMode(queryAct)) {
      if (queryLock === '1' || queryLock === 'true') {
        localStorage.setItem('hisba_device_locked_activity_v1', queryAct);
        localStorage.setItem('hisba_device_provisioned_v1', '1');
        localStorage.setItem('hisba_business_activity_mode', queryAct);
      }
      if (queryStoreName && queryStoreName.trim()) {
        localStorage.setItem('hisba_custom_store_name_v1', queryStoreName.trim());
        localStorage.setItem(
          `hisba_custom_store_name_v1_${queryAct}`,
          queryStoreName.trim()
        );
      }
      return queryAct;
    }

    // 2. Explicit standalone bundle activity (e.g. CAF, SWT, MKT, GYM, etc.)
    const bootAct = (window as unknown as { __HESBA_BOOT_ACTIVITY__?: string })
      .__HESBA_BOOT_ACTIVITY__;
    if (isValidActivityMode(bootAct)) {
      return bootAct;
    }

    // 3. Permanent Setup Wizard Lock on this device
    const lockedAct = getLockedDeviceActivity();
    if (lockedAct && isValidActivityMode(lockedAct)) {
      return lockedAct;
    }

    // 4. If this device has an activated license, ALWAYS lock boot to the licensed activity!
    const activatedAct = getActivatedDeviceActivity();
    if (activatedAct && isValidActivityMode(activatedAct)) {
      return activatedAct;
    }

    // 5. Saved activity mode in localStorage (hisba_business_activity_mode or royal_system_setup)
    const savedActMode = localStorage.getItem('hisba_business_activity_mode');
    if (isValidActivityMode(savedActMode)) {
      return savedActMode;
    }

    const savedSetupRaw = localStorage.getItem('royal_system_setup');
    if (savedSetupRaw) {
      const parsed = JSON.parse(savedSetupRaw);
      // general_commercial stays its own sector; it no longer boots as the gym.
      if (isValidActivityMode(parsed?.businessType)) {
        return parsed.businessType;
      }
    }

    if (isValidActivityMode(bootAct)) {
      return bootAct;
    }
  } catch (_e) {}
  return 'restaurant_cafe';
};

export const isCleanEmptyModeActive = (
  modeOverride?: BusinessActivityMode,
  salonGenderOverride?: 'men_barber' | 'women_salon' | 'both'
): boolean => {
  const targetMode = modeOverride || resolveBootActivityMode();
  return isBlankModeActiveFor(targetMode, salonGenderOverride);
};

export const ensurePreloadedMenuSeededOnce = (
  mode: BusinessActivityMode,
  salonGender: 'men_barber' | 'women_salon' | 'both' | undefined,
  deviceSerial: string
) => {
  try {
    if (localStorage.getItem('hisba_preloaded_menu_seeded_v1') === '1') return;
    const rawPreloaded = (
      window as unknown as { __HESBA_PRELOADED_MENU__?: unknown }
    ).__HESBA_PRELOADED_MENU__;
    if (!rawPreloaded) return;
    const serialized =
      typeof rawPreloaded === 'string'
        ? rawPreloaded
        : JSON.stringify(rawPreloaded);
    const parsedRes = parseHesbaMenuPackage(serialized);
    if (parsedRes.ok === false || parsedRes.pkg.products.length === 0) return;
    const pkg = parsedRes.pkg;

    const targetMode = (pkg.businessType as BusinessActivityMode) || mode;
    const suffix = getModeStorageKeySuffix(targetMode, salonGender);
    writeEncryptedJson(
      `hesba_products_v5_${suffix}`,
      pkg.products,
      deviceSerial
    );
    writeEncryptedJson(
      `hisba_custom_categories_v1_${suffix}`,
      pkg.categories || [],
      deviceSerial
    );
    localStorage.setItem(`hisba_preloaded_menu_only_v1_${suffix}`, '1');
    localStorage.setItem('hisba_preloaded_menu_seeded_v1', '1');
    if (pkg.storeName && pkg.storeName.trim()) {
      setCustomStoreNameForActivity(targetMode, pkg.storeName.trim());
    }
  } catch (_e) {
    // ignore malformed preloaded menu
  }
};

export const loadCustomCategoriesForMode = (
  mode: BusinessActivityMode,
  salonGender: 'men_barber' | 'women_salon' | 'both' | undefined,
  deviceSerial: string
): DynamicMenuCategory[] => {
  ensurePreloadedMenuSeededOnce(mode, salonGender, deviceSerial);
  const suffix = getModeStorageKeySuffix(mode, salonGender);
  const stored = readEncryptedJson<DynamicMenuCategory[]>(
    `hisba_custom_categories_v1_${suffix}`,
    [],
    deviceSerial
  );
  return Array.isArray(stored) ? stored : [];
};

export const loadProductsForMode = (
  mode: BusinessActivityMode,
  salonGender: 'men_barber' | 'women_salon' | 'both' | undefined,
  deviceSerial: string
): Product[] => {
  ensurePreloadedMenuSeededOnce(mode, salonGender, deviceSerial);
  const suffix = getModeStorageKeySuffix(mode, salonGender);
  const storageKey = `hesba_products_v5_${suffix}`;
  const isMenuOnlyReplaced =
    typeof localStorage !== 'undefined' &&
    localStorage.getItem(`hisba_preloaded_menu_only_v1_${suffix}`) === '1';
  if (isCleanEmptyModeActive(mode, salonGender) || isMenuOnlyReplaced) {
    return readEncryptedJson<Product[]>(storageKey, [], deviceSerial).filter((p) =>
      isProductMatchingMode(p, mode, salonGender)
    );
  }
  const storedProducts = readEncryptedJson<Product[]>(storageKey, [], deviceSerial).filter((p) =>
    isProductMatchingMode(p, mode, salonGender)
  );
  const storedById = new Map(storedProducts.map((p) => [p.id, p]));
  const customUserProducts = storedProducts.filter((p) => p.id.startsWith('prod-'));
  const baseCatalog = getBaseCatalogForMode(mode, salonGender).map(
    (baseItem) => storedById.get(baseItem.id) || baseItem
  );
  return [...customUserProducts, ...baseCatalog];
};

export const loadOrdersForMode = (
  mode: BusinessActivityMode,
  salonGender: 'men_barber' | 'women_salon' | 'both' | undefined,
  deviceSerial: string
): Order[] => {
  const suffix = getModeStorageKeySuffix(mode, salonGender);
  const storageKey = `hesba_orders_v5_${suffix}`;
  if (isDemoTransactionsClearedFor(mode, salonGender)) {
    return readEncryptedJson<Order[]>(storageKey, [], deviceSerial).filter((o) =>
      isOrderMatchingMode(o, mode, salonGender)
    );
  }
  const stored = readEncryptedJson<Order[]>(storageKey, [], deviceSerial).filter((o) =>
    isOrderMatchingMode(o, mode, salonGender)
  );
  const customOrders = stored.filter(
    (o) => o.id !== 'ord-1' && o.id !== 'ord-2' && o.id !== 'ord-3'
  );
  const defaultForMode = getInitialOrdersForActivity(mode, salonGender).map((o) => ({
    ...o,
    printCount: o.printCount || 1,
    paidAmount: o.paidAmount || o.total,
    changeAmount: o.changeAmount || 0,
  }));
  return [...customOrders, ...defaultForMode];
};

export const resolveBootSalonGender = (): 'men_barber' | 'women_salon' => {
  try {
    const params = new URLSearchParams(window.location.search);
    const qGender = params.get('salonGender');
    if (qGender === 'women_salon' || qGender === 'men_barber') {
      localStorage.setItem('hisba_salon_gender_mode', qGender);
      localStorage.setItem('hisba_salon_gender_mode_v1', qGender);
      return qGender;
    }
    const savedSetup = localStorage.getItem('royal_system_setup');
    if (savedSetup) {
      const parsed = JSON.parse(savedSetup);
      if (parsed?.salonGenderMode === 'women_salon') return 'women_salon';
    }
    const savedG =
      localStorage.getItem('hisba_salon_gender_mode') ||
      localStorage.getItem('hisba_salon_gender_mode_v1') ||
      localStorage.getItem('hesba_salon_gender_mode');
    if (savedG === 'women_salon') return 'women_salon';
  } catch (_e) {}
  return 'men_barber';
};
