/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, lazy, Suspense } from 'react';
import {
  BellRing,
  CheckCircle2,
  LayoutDashboard,
  Printer,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  Currency,
  Dialect,
  Product,
  Order,
  Supplier,
  Expense,
  Employee,
  Branch,
  BOMRecipe,
  WholesaleCustomer,
  KdsTicket,
  ShiftZReport,
  UserRole,
  AppPermissions,
  ReceiptSettings,
  CafeTable,
  DeliveryDriver,
  DeliveryCustomer,
  CartItem,
  SystemSetupConfig,
  AuditLogEntry,
  BusinessActivityMode,
  AppDedicatedMode,
  PairedPosDevice,
  DynamicMenuCategory,
  StoreRealtimeFeedState,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from './types';
import {
  INITIAL_BRANCHES,
  getInitialExpensesForActivity,
  getInitialSuppliersForActivity,
  getInitialEmployeesForActivity,
  getInitialWholesaleForActivity,
  getInitialRecipesForActivity,
  getInitialKdsTicketsForActivity,
  getInitialTablesForActivity,
  getInitialDriversForActivity,
  getInitialDeliveryCustomersForActivity,
  getInitialZReportsForActivity,
  getInitialAuditLogsForActivity,
} from './data/initialData';
import { LoginScreen } from './components/LoginScreen';
import { PosSessionLockScreen } from './components/PosSessionLockScreen';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
// v2: شاشة انتظار التحميل السريع — هادئة، بلا تدرجات
function ViewSuspenseFallback() {
  return (
    <div className="w-full min-h-[50vh] flex items-center justify-center py-16" aria-busy="true" aria-live="polite">
      <div className="md3-card px-8 py-7 flex flex-col items-center gap-4">
        <span
          className="inline-block h-8 w-8 rounded-full border-2 animate-spin"
          style={{ borderColor: 'var(--md-sys-color-outline-variant)', borderTopColor: 'var(--md-sys-color-primary)' }}
        />
        <span className="text-sm font-bold text-[var(--md-sys-color-on-surface-variant)]">فتح الشاشة…</span>
      </div>
    </div>
  );
}

// v2 performance: الشاشات الإدارية الثقيلة تُحمّل عند الطلب (code-splitting) — الكاشير eager
const DashboardView = lazy(() => import('./components/DashboardView').then(m => ({ default: m.DashboardView })));
import { PosView } from './components/PosView';
const TablesView = lazy(() => import('./components/TablesView').then(m => ({ default: m.TablesView })));
const DeliveryView = lazy(() => import('./components/DeliveryView').then(m => ({ default: m.DeliveryView })));
const KdsView = lazy(() => import('./components/KdsView').then(m => ({ default: m.KdsView })));
const InventoryView = lazy(() => import('./components/InventoryView').then(m => ({ default: m.InventoryView })));
const WholesaleView = lazy(() => import('./components/WholesaleView').then(m => ({ default: m.WholesaleView })));
const SuppliersView = lazy(() => import('./components/SuppliersView').then(m => ({ default: m.SuppliersView })));
const ExpensesView = lazy(() => import('./components/ExpensesView').then(m => ({ default: m.ExpensesView })));
const StaffView = lazy(() => import('./components/StaffView').then(m => ({ default: m.StaffView })));
const ReportsView = lazy(() => import('./components/ReportsView').then(m => ({ default: m.ReportsView })));
const PermissionsView = lazy(() => import('./components/PermissionsView').then(m => ({ default: m.PermissionsView })));
const AboutSoftwareView = lazy(() => import('./components/AboutSoftwareView').then(m => ({ default: m.AboutSoftwareView })));
import { OfflineIndicator } from './components/PWAInstallButton';
import { ThermalReceiptModal } from './components/ThermalReceiptModal';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { ShiftClosingModal } from './components/ShiftClosingModal';
import { AdminPinModal } from './components/AdminPinModal';
import { CustomerDisplayStandalone } from './components/CustomerDisplayModal';
import { ReceiptSettingsModal } from './components/ReceiptSettingsModal';
import { LicenseActivationModal } from './components/LicenseActivationModal';
import { SaasSubscriptionPortalModal } from './components/SaasSubscriptionPortalModal';
const CustomerSelfOrderView = lazy(() => import('./components/CustomerSelfOrderView').then(m => ({ default: m.CustomerSelfOrderView })));
import { CloudAndBackupModal } from './components/CloudAndBackupModal';
import { DevicesAndAppsModal } from './components/DevicesAndAppsModal';
import { SmartQrMenuModal } from './components/SmartQrMenuModal';
import { DeviceSetupWizardModal } from './components/DeviceSetupWizardModal';

import {
  DeviceLicenseState,
  getActivatedDeviceActivity,
  getLockedDeviceActivity,
  getCustomStoreNameForActivity,
  setCustomStoreNameForActivity,
  getSavedLicenseState,
  clearActivatedCustomerLicense,
  pullDeviceStateFromLocalBridge,
  pushDeviceStateToLocalBridge,
  refreshLicensePublicKeyFromServer,
  syncCloudActivationForDevice,
} from './utils/licenseManager';
import {
  auth,
  onAuthStateChanged,
  User,
  testFirestoreConnection,
  pushWorkspaceToCloud,
  subscribeToWorkspaceCloud,
  ensureStoreContextExists,
  pushStoreOrderRealtime,
  deleteStoreOrderRealtime,
  pushStoreZReportRealtime,
  pushStoreExpenseRealtime,
  pushStoreAuditLogRealtime,
  pushDeviceHeartbeatRealtime,
  flushStoreOutboxQueue,
  subscribeToStoreRealtimeFeed,
  resolveSignedInStoreMembership,
  getOutboxPendingCount,
  getOrCreateLocalTerminalDeviceId,
  detectRuntimePlatform,
  getActiveStoreCloudCode,
  setActiveStoreCloudCode,
} from './utils/firebaseSync';
import {
  checkLocalBridgeAlive,
  getDirectPrinterStatus,
  getSavedPrinterConfig,
  hasActiveDirectHardware,
  printHtmlDocumentViaIframe,
  printOrderDirectEscPos,
  printOrderViaCleanIframe,
  shouldIncludeKitchenSlip,
} from './utils/directPrinter';
import { playReadyBellSound } from './utils/formatters';
import {
  readEncryptedJson,
  writeEncryptedJson,
  verifyBootSignature,
  getPinDigestForRole,
  setRolePinHash,
  encryptPinForStorage,
  verifyPinInput,
  isUsingFactoryDefaultPin,
  isInitialPinHardened,
  markInitialPinHardened,
} from './utils/securityEngine';
import {
  requestPersistentStorage,
  saveSnapshotToVault,
  triggerLocalFileBackupDownload,
  isAutoBackupOnZReportEnabled,
  partitionOrdersForHotStorage,
  partitionAuditLogsForHotStorage,
  loadArchivedRecords,
  replaceArchivedRecords,
  mergeArchivedRecords,
  removeArchivedRecordById,
} from './utils/offlineStorageProtection';
import {
  HesbaMenuCatalogPackage,
} from './utils/menuCatalogPackage';
import {
  WebStoreSyncSession,
  WebSyncDevicePresence,
  WebStoreSyncStateResponse,
  WebStoreSyncPayload,
  SyncVersionConflictError,
  SyncRoomNotFoundError,
  getSavedWebStoreSyncSession,
  saveWebStoreSyncSession,
  fetchWebStoreSyncState,
  pushWebStoreSyncDelta,
  subscribeWebStoreSyncStream,
  getOrCreateWebSyncDeviceId,
} from './utils/webStoreSync';
import {
  applySectorHubsSnapshot,
  collectSectorHubsSnapshot,
  isSectorHubStorageKey,
  notifySectorHubChanged,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from './utils/sectorHubSync';
import { generateOfficialCreditNote } from './utils/taxAndEInvoicingEngine';
import {
  addManualBatchLotToProduct,
  applyExchangeInventoryDelta,
  applyPurchaseReceiptStock,
  applyPurchaseReturnStock,
  applyStockMovementsToLatest,
  commitOrderStockDeduction,
  extractOrderStockMovements,
  deductProductStock,
  restoreStockFromRefund,
  rollbackStockSnapshot,
  setAbsoluteProductStock,
  switchActiveBranchProducts,
  transferStockBetweenBranches,
  validateOrderStockAvailability,
} from './services/inventoryService';
import {
  buildCompletedInvoice,
  canUserEditInvoice,
  deleteInvoiceIfAuthorized,
  getVisibleInvoicesForRole,
} from './services/invoiceService';
import {
  calculateShiftExpectedSummary,
  completeShiftSessionClose,
  openShiftSession,
} from './services/posService';
import {
  getBaseCatalogForMode,
  getModeStorageKeySuffix,
  isOrderMatchingMode,
  isProductMatchingMode,
  isValidActivityMode,
  loadCustomCategoriesForMode as loadActivityCategoriesForMode,
  loadOrdersForMode as loadActivityOrdersForMode,
  loadProductsForMode as loadActivityProductsForMode,
  resolveBootActivityMode,
  resolveBootSalonGender,
} from './services/activityCatalog';
import {
  addMoney,
  calculateInvoiceTotals,
  multiplyMoney,
  roundMoney,
  roundQuantity,
  subtractMoney,
  sumMoney,
} from './utils/money';
import {
  getExpenseTimestampMs,
  getLastClosedShiftTimestampMs,
  getOpenShiftDrawerExpenses,
  getOrderCashCollection,
  getOrderItemUnitCost,
  isDrawerFundedExpense,
  resolveInvoiceTimestampMs,
  TreasuryVaultId,
} from './utils/accountingEngine';
import {
  executeDemoDataReset,
  isDemoTransactionsClearedFor,
  isResetInProgress,
} from './services/resetService';
import { UiColorMode } from './components/ui/SaasPrimitives';
import { getLuxurySectorTheme } from './utils/sectorLuxuryTheme';
import {
  buildEInvoiceQueueItem,
  readEInvoiceConfig,
  readEInvoiceQueue,
  writeEInvoiceQueue,
} from './utils/eInvoiceQueueEngine';
import { syncQrOrderFromKdsStatus } from './utils/qrOrderBridge';

export default function App() {
  // Device Serial & Anti-Piracy License State
  const [licenseState, setLicenseState] = useState<DeviceLicenseState>(() =>
    getSavedLicenseState()
  );
  const [isLicenseModalOpen, setIsLicenseModalOpen] = useState<boolean>(false);
  const [isSaasPortalOpen, setIsSaasPortalOpen] = useState<boolean>(false);
  const [isSetupWizardOpen, setIsSetupWizardOpen] = useState<boolean>(false);

  // Authentication & Session State — Always require LoginScreen on startup
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [userRole, setUserRole] = useState<UserRole>('cashier');
  const [cashierName, setCashierName] = useState<string>('الكاشير');
  // ACCOUNTING (audit M-12): this used to default to a hard-coded 1500 EGP, so a session that
  // started without an explicit float claimed 1500 in the drawer — and the Z-report's "expected
  // cash" silently inherited it. A session now always starts from what the owner actually entered.
  const [openingFloat, setOpeningFloat] = useState<number>(0);
  const [drawerPayoutsTotal, setDrawerPayoutsTotal] = useState<number>(0);

  // Temporary Break Lock State (صلاة / أكل / حمام) vs Closed Shift
  const [isTemporaryBreakLock, setIsTemporaryBreakLock] = useState<boolean>(false);
  const [lastClosedShiftMessage, setLastClosedShiftMessage] = useState<string | null>(null);

  // 3 Dedicated Apps Mode (?app=pos | ?app=admin | ?app=kds) & Paired Devices State
  const [dedicatedMode, setDedicatedMode] = useState<AppDedicatedMode | null>(() => {
    try {
      localStorage.removeItem('hisba_dedicated_app_mode_v1');
      const verifiedBoot = verifyBootSignature(licenseState.deviceSerial);
      if (
        verifiedBoot.mode === 'pos' ||
        verifiedBoot.mode === 'admin' ||
        verifiedBoot.mode === 'kds'
      ) {
        return verifiedBoot.mode;
      }
      const params = new URLSearchParams(window.location.search);
      const urlApp = params.get('app');
      if (urlApp === 'pos' || urlApp === 'admin' || urlApp === 'kds') {
        return urlApp;
      }
    } catch (_e) {}
    return null;
  });

  const handleChangeDedicatedMode = (nextMode: AppDedicatedMode | null) => {
    setDedicatedMode(nextMode);
    try {
      localStorage.removeItem('hisba_dedicated_app_mode_v1');
    } catch (_e) {}
    if (!isAuthenticated) {
      return;
    }
    if (nextMode === 'pos') {
      setUserRole('cashier');
      setActiveTab('pos');
    } else if (nextMode === 'admin') {
      if (userRole === 'admin' || userRole === 'manager') {
        setActiveTab('dashboard');
      } else {
        setIsAdminPinModalOpen(true);
      }
    } else if (nextMode === 'kds') {
      setUserRole('cashier');
      setActiveTab('kds');
    }
  };

  const [isDevicesModalOpen, setIsDevicesModalOpen] = useState<boolean>(false);

  React.useEffect(() => {
    const handleGlobalDevShortcut = (e: KeyboardEvent) => {
      // 1. Anti-DevTools Guard: Block F12 (unless handled in POS as drawer kick)
      if (e.key === 'F12') {
        e.preventDefault();
        return;
      }

      // 3. Block Ctrl+Shift+I / J / C (DevTools Inspect Shortcuts)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && ['I', 'i', 'J', 'j', 'C', 'c'].includes(e.key)) {
        e.preventDefault();
        return;
      }

      // 4. Block Ctrl+U (View Source)
      if ((e.ctrlKey || e.metaKey) && (e.key === 'U' || e.key === 'u')) {
        e.preventDefault();
        return;
      }
    };

    // 5. Anti-Inspect Context Menu Guard (Disable Right Click on non-input elements)
    const handleContextMenuGuard = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (!isInput) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleGlobalDevShortcut);
    window.addEventListener('contextmenu', handleContextMenuGuard);
    return () => {
      window.removeEventListener('keydown', handleGlobalDevShortcut);
      window.removeEventListener('contextmenu', handleContextMenuGuard);
    };
  }, []);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pairedDevices, setPairedDevices] = useState<PairedPosDevice[]>(() => {
    try {
      const raw = localStorage.getItem('hisba_paired_devices_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (_e) {}
    return [
      {
        id: 'dev-pos-main',
        name: 'كاشير الفرع الرئيسي #1',
        deviceType: 'cashier_pos',
        branchId: INITIAL_BRANCHES[0].id,
        branchName: INITIAL_BRANCHES[0].name,
        activationCode: '84920',
        status: 'active',
        isOnline: true,
        lastSyncIso: new Date().toISOString(),
        activeCashierName: 'كاشير الفرع',
      },
      {
        id: 'dev-kds-main',
        name: 'شاشة المطبخ والبار',
        deviceType: 'kitchen_kds',
        branchId: INITIAL_BRANCHES[0].id,
        branchName: INITIAL_BRANCHES[0].name,
        activationCode: '51204',
        status: 'active',
        isOnline: true,
        lastSyncIso: new Date().toISOString(),
      },
      {
        id: 'dev-admin-owner',
        name: 'تطبيق الإدارة والمالك',
        deviceType: 'admin_console',
        branchId: INITIAL_BRANCHES[0].id,
        branchName: INITIAL_BRANCHES[0].name,
        activationCode: '39011',
        status: 'active',
        isOnline: true,
        lastSyncIso: new Date().toISOString(),
        activeCashierName: 'الإدارة العامة',
      },
    ];
  });

  const handleUpdatePairedDevices = (nextDevices: PairedPosDevice[]) => {
    setPairedDevices(nextDevices);
    try {
      localStorage.setItem('hisba_paired_devices_v1', JSON.stringify(nextDevices));
    } catch (_e) {}
  };

  const handleReactivateDeviceWithCode = (code: string): boolean => {
    const cleanCode = code.trim();
    const matched = pairedDevices.find(
      (d) => d.deviceType === 'cashier_pos' && d.activationCode === cleanCode
    );
    if (!matched) return false;
    const next = pairedDevices.map((d) =>
      d.id === matched.id
        ? { ...d, status: 'active' as const, isOnline: true, lastSyncIso: new Date().toISOString() }
        : d
    );
    handleUpdatePairedDevices(next);
    return true;
  };

  // Helper for Encrypted localStorage state initialization (bound to Device Serial HSB-XXXX-XXXX)
  const loadStoredState = <T,>(key: string, fallback: T): T => {
    return readEncryptedJson<T>(key, fallback, licenseState.deviceSerial);
  };

  const loadProductsForMode = (
    mode: BusinessActivityMode,
    salonGender?: 'men_barber' | 'women_salon' | 'both'
  ): Product[] => loadActivityProductsForMode(mode, salonGender, licenseState.deviceSerial);

  const loadOrdersForMode = (
    mode: BusinessActivityMode,
    salonGender?: 'men_barber' | 'women_salon' | 'both'
  ): Order[] => loadActivityOrdersForMode(mode, salonGender, licenseState.deviceSerial);

  const loadCustomCategoriesForMode = (
    mode: BusinessActivityMode,
    salonGender?: 'men_barber' | 'women_salon' | 'both'
  ): DynamicMenuCategory[] =>
    loadActivityCategoriesForMode(mode, salonGender, licenseState.deviceSerial);

  // App Data State (Persisted in localStorage per activity & salon specialization)

  const persistCustomCategoriesSafely = (
    nextCategories: DynamicMenuCategory[],
    modeOverride?: BusinessActivityMode,
    salonGenderOverride?: 'men_barber' | 'women_salon' | 'both'
  ) => {
    const targetMode = modeOverride || systemSetup.businessType || 'restaurant_cafe';
    const targetSalonGender =
      (salonGenderOverride || systemSetup.salonGenderMode) === 'women_salon'
        ? 'women_salon'
        : 'men_barber';
    const suffix = getModeStorageKeySuffix(targetMode, targetSalonGender);
    const storageKey = `hisba_custom_categories_v1_${suffix}`;
    try {
      writeEncryptedJson(storageKey, nextCategories, licenseState.deviceSerial);
    } catch (_e) {
      // ignore quota errors
    }
  };


  const handleRestoreDefaultProducts = () => {
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    const suffix = getModeStorageKeySuffix(activeMode, systemSetup.salonGenderMode);
    try {
      localStorage.removeItem('hisba_clean_empty_mode_v1');
      localStorage.removeItem('hisba_clean_initialized_v1');
      localStorage.removeItem('hisba_explicit_empty_catalog_v2');
      localStorage.removeItem('hisba_clean_initialized_v2');
      localStorage.removeItem(`hisba_factory_blank_mode_v3_${suffix}`);
      localStorage.removeItem(`hisba_preloaded_menu_only_v1_${suffix}`);
      (window as unknown as { __HESBA_CLEAN_START__?: boolean }).__HESBA_CLEAN_START__ = false;
    } catch (_e) {}
    const fresh = getBaseCatalogForMode(activeMode, systemSetup.salonGenderMode);
    setProducts(fresh);
    setCustomCategories([]);
    persistProductsSafely(fresh, activeMode, systemSetup.salonGenderMode);
    persistCustomCategoriesSafely([], activeMode, systemSetup.salonGenderMode);
  };



  const [branches, setBranches] = useState<Branch[]>(() => {
    const saved = loadStoredState<Branch[]>('hesba_branches_v3', INITIAL_BRANCHES);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_BRANCHES;
  });
  const [activeBranch, setActiveBranch] = useState<Branch>(() => {
    const saved = loadStoredState<Branch[]>('hesba_branches_v3', INITIAL_BRANCHES);
    return Array.isArray(saved) && saved.length > 0 ? saved[0] : INITIAL_BRANCHES[0];
  });

  const handleSelectActiveBranch = (nextBranch: Branch) => {
    if (!nextBranch || nextBranch.id === activeBranch.id) {
      setActiveBranch(nextBranch);
      return;
    }
    const prevId = activeBranch.id;
    setProducts((prev) => {
      const switched = switchActiveBranchProducts({
        products: prev,
        previousBranchId: prevId,
        nextBranchId: nextBranch.id,
      });
      persistProductsSafely(switched);
      return switched;
    });
    setActiveBranch(nextBranch);
  };

  const handleAddBranch = (name: string, city?: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setBranches((prev) => {
      if (prev.some((b) => b.name === trimmed)) return prev;
      const newBranch: Branch = {
        id: `b-${Date.now()}`,
        name: trimmed,
        city: city?.trim() || 'القاهرة الكبرى',
        taxNumber: prev[0]?.taxNumber || '300-847-921',
        phone: prev[0]?.phone || '+20 102 345 6789',
        isMainRoastery: false,
      };
      const updated = [...prev, newBranch];
      try {
        localStorage.setItem('hesba_branches_v3', JSON.stringify(updated));
      } catch (_e) {}
      return updated;
    });
  };
  // Central license gate used by every mutating handler (declared before the state block so all
  // handlers below can guard uniformly — it only opens the activation modal and returns false).
  const requireActivatedLicenseForOperation = (): boolean => {
    if (!licenseState.isActivated) {
      setIsLicenseModalOpen(true);
      return false;
    }
    return true;
  };

  const [products, setProducts] = useState<Product[]>(() =>
    loadProductsForMode(resolveBootActivityMode(), resolveBootSalonGender())
  );
  // Always the newest product list, updated synchronously when a sale is published. Sale handlers
  // run from closures that can be one render behind; this is what they must read and extend.
  const productsRef = React.useRef<Product[]>(products);
  productsRef.current = products;
  const [customCategories, setCustomCategories] = useState<DynamicMenuCategory[]>(() =>
    loadCustomCategoriesForMode(resolveBootActivityMode(), resolveBootSalonGender())
  );
  const [orders, setOrders] = useState<Order[]>(() =>
    loadOrdersForMode(resolveBootActivityMode(), resolveBootSalonGender())
  );
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    if (isDemoTransactionsClearedFor(currentMode, bootGender)) {
      return loadStoredState<Supplier[]>(`hesba_suppliers_v5_${suffix}`, []);
    }
    const stored = loadStoredState<Supplier[]>(`hesba_suppliers_v5_${suffix}`, []);
    const customSuppliers = stored.filter(
      (s) => s.id !== 'sup-1' && s.id !== 'sup-2' && s.id !== 'sup-3'
    );
    return [...customSuppliers, ...getInitialSuppliersForActivity(currentMode)];
  });
  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    if (isDemoTransactionsClearedFor(currentMode, bootGender)) {
      return loadStoredState<Expense[]>(`hesba_expenses_v5_${suffix}`, []);
    }
    const stored = loadStoredState<Expense[]>(`hesba_expenses_v5_${suffix}`, []);
    const customExpenses = stored.filter(
      (e) =>
        e.id !== 'exp-1' &&
        e.id !== 'exp-2' &&
        e.id !== 'exp-3' &&
        e.id !== 'exp-4'
    );
    return [...customExpenses, ...getInitialExpensesForActivity(currentMode)];
  });
  const [employees, setEmployees] = useState<Employee[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    const stored = loadStoredState<Employee[]>(`hesba_employees_v5_${suffix}`, []);
    if (isDemoTransactionsClearedFor(currentMode, bootGender)) {
      return Array.isArray(stored) ? stored : [];
    }
    const customEmps = stored.filter(
      (emp) =>
        emp.id !== 'emp-1' &&
        emp.id !== 'emp-2' &&
        emp.id !== 'emp-3' &&
        emp.id !== 'emp-4'
    );
    return [...customEmps, ...getInitialEmployeesForActivity(currentMode)];
  });

  // ERP Modules State (100% Isolated per Business Sector)
  const [recipes, setRecipes] = useState<BOMRecipe[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    return loadStoredState(
      `hesba_recipes_v5_${suffix}`,
      isDemoTransactionsClearedFor(currentMode, bootGender)
        ? []
        : getInitialRecipesForActivity(currentMode)
    );
  });
  const [wholesaleCustomers, setWholesaleCustomers] = useState<WholesaleCustomer[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    if (isDemoTransactionsClearedFor(currentMode, bootGender)) {
      return loadStoredState<WholesaleCustomer[]>(`hesba_wholesale_v5_${suffix}`, []);
    }
    const stored = loadStoredState<WholesaleCustomer[]>(`hesba_wholesale_v5_${suffix}`, []);
    const customWs = stored.filter(
      (w) => w.id !== 'ws-1' && w.id !== 'ws-2' && w.id !== 'ws-3'
    );
    return [...customWs, ...getInitialWholesaleForActivity(currentMode)];
  });
  const [kdsTickets, setKdsTickets] = useState<KdsTicket[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    return loadStoredState(
      `hesba_kds_v5_${suffix}`,
      isDemoTransactionsClearedFor(currentMode, bootGender)
        ? []
        : getInitialKdsTicketsForActivity(currentMode)
    );
  });
  const [zReports, setZReports] = useState<ShiftZReport[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    return loadStoredState(
      `hesba_zreports_v5_${suffix}`,
      isDemoTransactionsClearedFor(currentMode, bootGender)
        ? []
        : getInitialZReportsForActivity(currentMode, INITIAL_BRANCHES[0].name)
    );
  });
  const [tables, setTables] = useState<CafeTable[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    const initialTables = getInitialTablesForActivity(currentMode, bootGender);
    return loadStoredState(
      `hesba_tables_v5_${suffix}`,
      isDemoTransactionsClearedFor(currentMode, bootGender)
        ? initialTables.map((t) => ({ ...t, status: 'available' as const, activeOrder: undefined }))
        : initialTables
    );
  });
  const [drivers, setDrivers] = useState<DeliveryDriver[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    return loadStoredState(
      `hesba_drivers_v5_${suffix}`,
      isDemoTransactionsClearedFor(currentMode, bootGender)
        ? []
        : getInitialDriversForActivity(currentMode)
    );
  });
  const [deliveryCustomers, setDeliveryCustomers] = useState<DeliveryCustomer[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    return loadStoredState(
      `hesba_delivery_customers_v5_${suffix}`,
      isDemoTransactionsClearedFor(currentMode, bootGender)
        ? []
        : getInitialDeliveryCustomersForActivity(currentMode, bootGender)
    );
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    const currentMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const suffix = getModeStorageKeySuffix(currentMode, bootGender);
    return loadStoredState(
      `hesba_auditlogs_v5_${suffix}`,
      isDemoTransactionsClearedFor(currentMode, bootGender)
        ? []
        : getInitialAuditLogsForActivity(currentMode, bootGender)
    );
  });

  // Security PIN State (Stored & verified as Salted Cryptographic Digests — Zero Plaintext PINs)
  const [adminPin, setAdminPin] = useState<string>(() => getPinDigestForRole('admin'));
  const [managerPin, setManagerPin] = useState<string>(() => getPinDigestForRole('manager'));
  const [cashierPin, setCashierPin] = useState<string>(() => getPinDigestForRole('cashier'));
  const [isAdminPinModalOpen, setIsAdminPinModalOpen] = useState<boolean>(false);
  const [forcePinSetupInput, setForcePinSetupInput] = useState<string>('');
  const [forcePinSetupConfirm, setForcePinSetupConfirm] = useState<string>('');
  const [forcePinSetupError, setForcePinSetupError] = useState<string>('');
  const [pinHardenedDismissed, setPinHardenedDismissed] = useState<boolean>(() =>
    isInitialPinHardened()
  );

  // Initial System Setup & Themes Configuration (Persistent — Defaults to Restaurant & Cafe FIRST)
  const [systemSetup, setSystemSetup] = useState<SystemSetupConfig>(() => {
    const bootMode = resolveBootActivityMode();
    const bootGender = resolveBootSalonGender();
    const saved = localStorage.getItem('royal_system_setup');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return {
          ...parsed,
          instantPrintSkipPreview: parsed.instantPrintSkipPreview !== false,
          kitchenWorkflow: 'printer_plus_kds', // v2-preview: تفعيل شاشة المطبخ للمعاينة
          businessType: bootMode,
          salonGenderMode:
            parsed.salonGenderMode === 'women_salon' ? 'women_salon' : bootGender,
        };
      } catch (e) {
        // ignore
      }
    }
    return {
      deviceEdition: 'cashier_edition',
      kitchenWorkflow: 'printer_plus_kds', // v2-preview: تفعيل شاشة المطبخ للمعاينة
      themeId: 'royal_gold',
      autoPrintOnCheckout: true,
      instantPrintSkipPreview: true,
      allowCashierThemeSwitch: false,
      taxRatePercent: 14,
      defaultDeliveryFee: 25,
      blindShiftClosing: true,
      businessType: bootMode,
      salonGenderMode: bootGender,
      softwareBrandId: 'bunni_pro',
      ownerAlertEmail: 'engmohnabil1@gmail.com',
      maxDailyVoidsThreshold: 5,
      maxDiscountPercentThreshold: 10,
    };
  });

  // Google Material Design 3 Light/Dark Mode State (Default: Light Daylight Workspace)
  const [colorMode, setColorMode] = useState<UiColorMode>(() => {
    try {
      return localStorage.getItem('hisba_ui_color_mode_v1') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const toggleColorMode = () => {
    setColorMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    try {
      localStorage.setItem('hisba_ui_color_mode_v1', colorMode);
    } catch {}
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', colorMode === 'dark');
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', colorMode === 'dark' ? '#111418' : '#F8FAFD');
      }
    }
  }, [colorMode]);

  const activeSectorKey = getLuxurySectorTheme(
    systemSetup.businessType,
    systemSetup.salonGenderMode
  ).key;

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-sector', activeSectorKey);
    }
  }, [activeSectorKey]);

  // Sync key operational states to Encrypted localStorage (Bound to Device Serial & isolated per sector)
  React.useEffect(() => {
    if (isResetInProgress()) return;
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    const activeSalonGender =
      systemSetup.salonGenderMode === 'women_salon' ? 'women_salon' : 'men_barber';
    const suffix = getModeStorageKeySuffix(activeMode, activeSalonGender);
    const serial = licenseState.deviceSerial;
    const persistTimer = window.setTimeout(() => {
      if (isResetInProgress()) return;
      // Names of the data sets the device refused to store. Before, a failing write was swallowed
      // (and the first failure skipped every write after it), so a full disk silently lost sales.
      const failedWrites: string[] = [];
      const writeOrRecord = (key: string, data: unknown, label: string) => {
        try {
          writeEncryptedJson(key, data, serial);
        } catch (writeErr) {
          failedWrites.push(label);
          console.error(`CRITICAL: تعذر حفظ ${label} على الجهاز.`, writeErr);
        }
      };
      try {
      try {
        persistProductsSafely(products, activeMode, activeSalonGender);
        persistCustomCategoriesSafely(customCategories, activeMode, activeSalonGender);
      } catch (_e) {}
      try {
        const scopedOrders = orders.filter((o) =>
          isOrderMatchingMode(o, activeMode, activeSalonGender)
        );
        let { hotOrders, archivedOrders } = partitionOrdersForHotStorage(scopedOrders, {
          hotWindowDays: 60,
          maxHotCount: 250,
        });
        try {
          writeEncryptedJson(`hesba_orders_v5_${suffix}`, hotOrders, serial);
        } catch (_quotaErr) {
          const tight = partitionOrdersForHotStorage(scopedOrders, {
            hotWindowDays: 14,
            maxHotCount: 60,
          });
          hotOrders = tight.hotOrders;
          archivedOrders = tight.archivedOrders;
          writeEncryptedJson(`hesba_orders_v5_${suffix}`, hotOrders, serial);
        }
        if (hydratedArchiveScopesRef.current.has(suffix)) {
          void replaceArchivedRecords(suffix, 'orders', archivedOrders);
        } else if (archivedOrders.length > 0) {
          void mergeArchivedRecords(suffix, 'orders', archivedOrders);
        }
      } catch (ordersErr) {
        failedWrites.push('الفواتير');
        console.error('CRITICAL: تعذر حفظ الفواتير على الجهاز.', ordersErr);
      }
      writeOrRecord(`hesba_suppliers_v5_${suffix}`, suppliers, 'الموردين');
      writeOrRecord(`hesba_expenses_v5_${suffix}`, expenses, 'المصروفات');
      writeOrRecord(`hesba_employees_v5_${suffix}`, employees, 'الموظفين');
      writeOrRecord(`hesba_recipes_v5_${suffix}`, recipes, 'الوصفات');
      writeOrRecord(`hesba_wholesale_v5_${suffix}`, wholesaleCustomers, 'حسابات الآجل');
      writeOrRecord(`hesba_kds_v5_${suffix}`, kdsTickets, 'تذاكر المطبخ');
      writeOrRecord(`hesba_zreports_v5_${suffix}`, zReports, 'تقارير الورديات');
      writeOrRecord(`hesba_tables_v5_${suffix}`, tables, 'الطاولات');
      writeOrRecord(`hesba_drivers_v5_${suffix}`, drivers, 'السائقين');
      writeOrRecord(`hesba_delivery_customers_v5_${suffix}`, deliveryCustomers, 'عملاء التوصيل');
      try {
        let { hotLogs, archivedLogs } = partitionAuditLogsForHotStorage(auditLogs, 300);
        try {
          writeEncryptedJson(`hesba_auditlogs_v5_${suffix}`, hotLogs, serial);
        } catch (_quotaErr) {
          const tightLogs = partitionAuditLogsForHotStorage(auditLogs, 100);
          hotLogs = tightLogs.hotLogs;
          archivedLogs = tightLogs.archivedLogs;
          writeEncryptedJson(`hesba_auditlogs_v5_${suffix}`, hotLogs, serial);
        }
        if (hydratedArchiveScopesRef.current.has(suffix)) {
          void replaceArchivedRecords(suffix, 'auditlogs', archivedLogs);
        } else if (archivedLogs.length > 0) {
          void mergeArchivedRecords(suffix, 'auditlogs', archivedLogs);
        }
      } catch (_e) {}
      setRolePinHash('admin', adminPin);
      setRolePinHash('manager', managerPin);
      setRolePinHash('cashier', cashierPin);
      if (failedWrites.length > 0) {
        setStorageWriteError(
          `تعذر حفظ (${failedWrites.join('، ')}) على مساحة التخزين — الذاكرة ممتلئة. خذ نسخة احتياطية فوراً وأفرغ مساحة، وإلا ستضيع هذه البيانات عند إعادة التشغيل.`
        );
      }
    } catch (_e) {
      setStorageWriteError(
        'تعذر حفظ بيانات التشغيل على مساحة التخزين. خذ نسخة احتياطية فوراً وأفرغ مساحة على الجهاز.'
      );
    }
    }, 200);
    return () => window.clearTimeout(persistTimer);
  }, [
    systemSetup.businessType,
    systemSetup.salonGenderMode,
    products,
    customCategories,
    orders,
    suppliers,
    expenses,
    employees,
    recipes,
    wholesaleCustomers,
    kdsTickets,
    zReports,
    tables,
    drivers,
    deliveryCustomers,
    auditLogs,
    adminPin,
    managerPin,
    cashierPin,
  ]);

  // Live Cross-Window Sync on the same PC/Browser (Cashier <-> Admin <-> KDS in 0.1s)
  React.useEffect(() => {
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    const suffix = getModeStorageKeySuffix(activeMode, systemSetup.salonGenderMode);
    const handleStorageSync = (e: StorageEvent) => {
      if (!e.key || !e.newValue) return;
      try {
        if (e.key === `hesba_orders_v5_${suffix}`) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setOrders(parsed);
        } else if (e.key === `hesba_products_v5_${suffix}`) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed) && parsed.length > 0) setProducts(parsed);
        } else if (e.key === `hesba_kds_v5_${suffix}`) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setKdsTickets(parsed);
        } else if (e.key === `hesba_tables_v5_${suffix}`) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setTables(parsed);
        } else if (e.key === `hesba_expenses_v5_${suffix}`) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setExpenses(parsed);
        } else if (e.key === `hesba_zreports_v5_${suffix}`) {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) setZReports(parsed);
        } else if (e.key === 'hesba_permissions_v2') {
          const parsed = JSON.parse(e.newValue);
          if (parsed && parsed.cashier) setPermissions(parsed);
        } else if (e.key === 'royal_receipt_settings') {
          const parsed = JSON.parse(e.newValue);
          if (parsed && typeof parsed === 'object') {
            setReceiptSettings(parsed);
          }
        } else if (e.key && e.key.startsWith('hisba_custom_store_name_v1')) {
          const customName = e.newValue ? e.newValue.trim() : '';
          if (customName) {
            setReceiptSettings((prev) => ({ ...prev, cafeName: customName }));
          }
        } else if (e.key === 'hesba_branches_v3') {
          const parsed = JSON.parse(e.newValue);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setBranches(parsed);
            setActiveBranch((prev) => parsed.find((b: Branch) => b.id === prev.id) || parsed[0]);
          }
        } else if (
          e.key === 'hisba_license_record_v2' ||
          e.key === 'hisba_business_activity_mode' ||
          e.key === 'hisba_license_revoked_v1'
        ) {
          setLicenseState(getSavedLicenseState(activeMode));
          const nextAct = getActivatedDeviceActivity() || e.newValue;
          if (isValidActivityMode(nextAct)) {
            handleSelectBusinessType(nextAct);
          }
        }
      } catch (_err) {}
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, [systemSetup.businessType, systemSetup.salonGenderMode]);

  // Manager Override for Printed Receipt Edit/Refund
  const [orderPendingManagerRefund, setOrderPendingManagerRefund] =
    useState<Order | null>(null);

  // Permissions Matrix (Configurable by Owner & Persisted in localStorage)
  const [permissions, setPermissions] = useState<AppPermissions>(() =>
    loadStoredState<AppPermissions>('hesba_permissions_v2', {
      cashier: {
        allowDiscount: false,
        maxDiscountPercent: 20,
        // Owner said: "no limit and never expires" is the default, but make each one switchable.
        enforceMaxDiscount: true,
        maxStoreCreditPercent: 100,
        enforceMaxStoreCredit: false,
        storeCreditValidityDays: 0,
        enforceStoreCreditValidity: false,
        allowVoid: false,
        allowManualDrawerOpen: false,
        canViewProfits: false,
        canEditPrices: false,
        canViewCustomerDatabase: false,
        canAccessCallCenter: false,
      },
      barista: {
        canPrepareOrders: true,
        canEditRecipes: false,
        canRecordRoastBatches: true,
      },
      manager: {
        canCloseShiftZReport: true,
        canReceiveSupplies: true,
        canApproveExpenses: true,
        canVoidAndRefund: true,
        canEditMenu: false,
        canViewNetProfits: false,
      },
    })
  );

  React.useEffect(() => {
    try {
      localStorage.setItem('hesba_permissions_v2', JSON.stringify(permissions));
    } catch (_e) {}
  }, [permissions]);

  // UI preferences
  const [currency, setCurrency] = useState<Currency>('EGP');
  const [dialect, setDialect] = useState<Dialect>(() => {
    try {
      const saved = localStorage.getItem('hisba_language_v1');
      if (saved === 'en' || saved === 'ar') return saved;
    } catch {}
    return 'ar';
  });

  React.useEffect(() => {
    const isEn = dialect === 'en' || dialect === 'english';
    document.documentElement.dir = isEn ? 'ltr' : 'rtl';
    document.documentElement.lang = isEn ? 'en' : 'ar';
    try {
      localStorage.setItem('hisba_language_v1', isEn ? 'en' : 'ar');
    } catch {}
  }, [dialect]);
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => {
    try {
      const verifiedBoot = verifyBootSignature(licenseState.deviceSerial);
      if (verifiedBoot.mode === 'admin') return 'dashboard';
      if (verifiedBoot.mode === 'kds') return 'kds';
      if (verifiedBoot.mode === 'pos') return 'pos';
      const params = new URLSearchParams(window.location.search);
      const urlApp = params.get('app');
      if (urlApp === 'admin') return 'dashboard';
      if (urlApp === 'kds') return 'kds';
      if (urlApp === 'pos') return 'pos';
      // SECURITY (audit C-03/S-03): the stored role is a hint, never a credential — it may only
      // reproduce the tab the operator already chose, and it never grants a role on its own.
      const saved = localStorage.getItem('hisba_session_role_v1');
      if (saved === 'admin' && verifiedBoot.mode === 'admin') return 'dashboard';
    } catch (_e) {}
    return 'pos';
  });

  // POS Session Lock (قفل جلسة الكاشير بـ PIN) — armed ONLY for cashier sessions so
  // authenticated Admin/Manager users can freely switch between Console and POS without re-entering PIN.
  const [isPosSessionArmed, setIsPosSessionArmed] = useState<boolean>(false);
  const [isPosSessionUnlocked, setIsPosSessionUnlocked] = useState<boolean>(false);
  const lastNonPosTabRef = React.useRef<ActiveTab>('dashboard');

  // Leaving the POS tab re-arms the lock for cashiers & tracks last non-POS screen for closing the lock dialog
  useEffect(() => {
    if (activeTab !== 'pos') {
      lastNonPosTabRef.current = activeTab;
      setIsPosSessionUnlocked(false);
    }
  }, [activeTab]);

  // Modals
  const [receiptOrder, setReceiptOrder] = useState<Order | null>(null);
  const [lastPrintToast, setLastPrintToast] = useState<{
    order: Order;
    message: string;
    directPrinted: boolean;
    pendingKitchenHtml?: string;
  } | null>(null);
  const [isBarcodeOpen, setIsBarcodeOpen] = useState<boolean>(false);
  const [isShiftClosingOpen, setIsShiftClosingOpen] = useState<boolean>(false);
  const [isReceiptSettingsOpen, setIsReceiptSettingsOpen] =
    useState<boolean>(false);
  const [isCloudModalOpen, setIsCloudModalOpen] = useState<boolean>(false);
  const [isQrMenuModalOpen, setIsQrMenuModalOpen] = useState<boolean>(false);
  const [qrMenuModalInitialTab, setQrMenuModalInitialTab] = useState<
    'qr_menu' | 'customer_preview' | 'whatsapp_owner'
  >('qr_menu');

  // Live Cloud Sync State (Web Store Sync Primary + Optional Firebase Backup)
  const [cloudUser, setCloudUser] = useState<User | null>(null);
  const [lastCloudSyncIso, setLastCloudSyncIso] = useState<string | null>(null);
  const [lastCloudSyncError, setLastCloudSyncError] = useState<string | null>(null);
  // Surfaced when a local write to the encrypted vault fails (quota / corrupted key).
  const [storageWriteError, setStorageWriteError] = useState<string | null>(null);
  const [isSyncingCloud, setIsSyncingCloud] = useState<boolean>(false);
  const [liveStoreFeed, setLiveStoreFeed] = useState<StoreRealtimeFeedState | null>(null);
  const [pendingOutboxCount, setPendingOutboxCount] = useState<number>(() =>
    getOutboxPendingCount()
  );
  const [webSyncSession, setWebSyncSession] = useState<WebStoreSyncSession | null>(() =>
    getSavedWebStoreSyncSession()
  );
  const [webSyncConnected, setWebSyncConnected] = useState<boolean>(false);
  const [webConnectedDevices, setWebConnectedDevices] = useState<WebSyncDevicePresence[]>([]);
  const isApplyingRemoteUpdateRef = React.useRef<boolean>(false);
  const hydratedArchiveScopesRef = React.useRef<Set<string>>(new Set());
  const [hubsRevision, setHubsRevision] = useState<number>(0);

  type SyncCollectionWithTombstone =
    | 'orders'
    | 'products'
    | 'customCategories'
    | 'recipes'
    | 'expenses';
  const deletedRecordIdsRef = React.useRef<Record<SyncCollectionWithTombstone, Set<string>>>({
    orders: new Set<string>(),
    products: new Set<string>(),
    customCategories: new Set<string>(),
    recipes: new Set<string>(),
    expenses: new Set<string>(),
  });
  const pendingSyncReplaceKeysRef = React.useRef<Set<keyof WebStoreSyncPayload>>(new Set());

  const getSyncTombstoneStorageKey = React.useCallback(
    (mode?: BusinessActivityMode, gender?: 'men_barber' | 'women_salon' | 'both') => {
      const suffix = getModeStorageKeySuffix(
        mode || systemSetup.businessType || 'restaurant_cafe',
        gender || systemSetup.salonGenderMode
      );
      return `hesba_sync_tombstones_v1_${suffix}`;
    },
    [systemSetup.businessType, systemSetup.salonGenderMode]
  );

  React.useEffect(() => {
    const empty: Record<SyncCollectionWithTombstone, Set<string>> = {
      orders: new Set<string>(),
      products: new Set<string>(),
      customCategories: new Set<string>(),
      recipes: new Set<string>(),
      expenses: new Set<string>(),
    };
    try {
      const raw = localStorage.getItem(getSyncTombstoneStorageKey());
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Record<SyncCollectionWithTombstone, string[]>>;
        (Object.keys(empty) as SyncCollectionWithTombstone[]).forEach((k) => {
          if (Array.isArray(parsed[k])) {
            parsed[k]!.forEach((id) => {
              if (typeof id === 'string' && id) empty[k].add(id);
            });
          }
        });
      }
    } catch {}
    deletedRecordIdsRef.current = empty;
  }, [getSyncTombstoneStorageKey]);

  // Hydrate cold-archived historical orders & audit logs from IndexedDB so reports stay 100% complete
  React.useEffect(() => {
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    const activeGender =
      systemSetup.salonGenderMode === 'women_salon' ? 'women_salon' : 'men_barber';
    const suffix = getModeStorageKeySuffix(activeMode, activeGender);
    let cancelled = false;

    Promise.all([
      loadArchivedRecords<Order>(suffix, 'orders'),
      loadArchivedRecords<AuditLogEntry>(suffix, 'auditlogs'),
    ])
      .then(([archivedOrders, archivedLogs]) => {
        if (cancelled) return;
        hydratedArchiveScopesRef.current.add(suffix);
        if (archivedOrders.length > 0) {
          const deadOrders = deletedRecordIdsRef.current.orders;
          const matchingArchived = archivedOrders.filter(
            (o) =>
              o &&
              typeof o.id === 'string' &&
              !deadOrders.has(o.id) &&
              isOrderMatchingMode(o, activeMode, activeGender)
          );
          if (matchingArchived.length > 0) {
            setOrders((prev) => {
              const seen = new Set(prev.map((o) => o.id));
              const extras = matchingArchived.filter((o) => !seen.has(o.id));
              return extras.length > 0 ? [...prev, ...extras] : prev;
            });
          }
        }
        if (archivedLogs.length > 0) {
          setAuditLogs((prev) => {
            const seen = new Set(prev.map((l) => l.id));
            const extras = archivedLogs.filter(
              (l) => l && typeof l.id === 'string' && !seen.has(l.id)
            );
            return extras.length > 0 ? [...prev, ...extras] : prev;
          });
        }
      })
      .catch(() => {
        hydratedArchiveScopesRef.current.add(suffix);
      });

    return () => {
      cancelled = true;
    };
  }, [systemSetup.businessType, systemSetup.salonGenderMode]);

  const persistSyncTombstones = React.useCallback(() => {
    try {
      const serialized: Record<string, string[]> = {};
      (Object.keys(deletedRecordIdsRef.current) as SyncCollectionWithTombstone[]).forEach((k) => {
        const arr = Array.from(deletedRecordIdsRef.current[k]);
        serialized[k] = arr.slice(-500);
      });
      localStorage.setItem(getSyncTombstoneStorageKey(), JSON.stringify(serialized));
    } catch {}
  }, [getSyncTombstoneStorageKey]);

  const recordSyncDeletion = React.useCallback(
    (collectionKey: SyncCollectionWithTombstone, deletedIds: readonly string[]) => {
      const cleanIds = deletedIds.filter((id) => typeof id === 'string' && id.trim().length > 0);
      if (cleanIds.length > 0) {
        const set = deletedRecordIdsRef.current[collectionKey];
        cleanIds.forEach((id) => set.add(id));
        persistSyncTombstones();
      }
      pendingSyncReplaceKeysRef.current.add(collectionKey);
    },
    [persistSyncTombstones]
  );

  const clearSyncTombstone = React.useCallback(
    (collectionKey: SyncCollectionWithTombstone, ids: readonly string[]) => {
      const set = deletedRecordIdsRef.current[collectionKey];
      let changed = false;
      ids.forEach((id) => {
        if (id && set.delete(id)) changed = true;
      });
      if (changed) persistSyncTombstones();
    },
    [persistSyncTombstones]
  );

  React.useEffect(() => {
    const onLocalHubMutated = () => {
      if (isApplyingRemoteUpdateRef.current) return;
      setHubsRevision((r) => r + 1);
    };
    window.addEventListener('hesba-hub-local-mutated', onLocalHubMutated);
    return () => {
      window.removeEventListener('hesba-hub-local-mutated', onLocalHubMutated);
    };
  }, []);

  const handleSaveSystemSetup = (newConfig: SystemSetupConfig) => {
    const prevType = systemSetup.businessType;
    const prevSalonGender = systemSetup.salonGenderMode;
    const normalizedSalonGender: 'men_barber' | 'women_salon' =
      newConfig.salonGenderMode === 'women_salon' ? 'women_salon' : 'men_barber';
    const finalConfig: SystemSetupConfig = {
      ...newConfig,
      salonGenderMode: normalizedSalonGender,
    };
    setSystemSetup(finalConfig);
    try {
      localStorage.setItem('royal_system_setup', JSON.stringify(finalConfig));
      if (finalConfig.businessType) {
        localStorage.setItem('hisba_business_activity_mode', finalConfig.businessType);
        (window as unknown as { __HESBA_BOOT_ACTIVITY__?: string }).__HESBA_BOOT_ACTIVITY__ =
          finalConfig.businessType;
      }
      localStorage.setItem('hisba_salon_gender_mode', normalizedSalonGender);
      localStorage.setItem('hesba_salon_gender_mode', normalizedSalonGender);
      pushDeviceStateToLocalBridge();
    } catch (_e) {}
    if (
      (finalConfig.businessType && finalConfig.businessType !== prevType) ||
      normalizedSalonGender !== prevSalonGender
    ) {
      handleSelectBusinessType(
        finalConfig.businessType || prevType || 'restaurant_cafe',
        normalizedSalonGender
      );
    }
  };

  // Sync body class and sector-isolated licenseState with active Business Activity
  React.useEffect(() => {
    const mode = systemSetup.businessType || 'restaurant_cafe';
    document.body.className = `activity-${mode}`;
    const refreshLicense = () => {
      setLicenseState(getSavedLicenseState(mode));
    };
    refreshLicense();
    window.addEventListener('hesba-license-updated', refreshLicense);
    return () => window.removeEventListener('hesba-license-updated', refreshLicense);
  }, [systemSetup.businessType]);

  // Apply resolved boot activity (prioritizing Setup Wizard lock & activated device license) and sync with local Windows Bridge
  React.useEffect(() => {
    try {
      const targetBootAct = resolveBootActivityMode();
      if (targetBootAct) {
        // Pass skipBridgePush = true on initial boot so an uninitialized file never overwrites hesba-device-state.json!
        handleSelectBusinessType(targetBootAct, undefined, true);
      }
    } catch (_e) {}

    pullDeviceStateFromLocalBridge()
      .then((bridgeRes) => {
        if (
          bridgeRes.synced &&
          bridgeRes.businessType &&
          isValidActivityMode(bridgeRes.businessType)
        ) {
          handleSelectBusinessType(bridgeRes.businessType, undefined, true);
          setLicenseState(getSavedLicenseState(bridgeRes.businessType));
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectBusinessType = (
    rawType: BusinessActivityMode,
    salonGenderOverride?: 'men_barber' | 'women_salon' | 'both',
    skipBridgePush?: boolean
  ) => {
    const businessType: BusinessActivityMode =
      rawType === 'general_commercial' ? 'gym_fitness' : rawType;
    const resolvedSalonGender: 'men_barber' | 'women_salon' =
      (salonGenderOverride || systemSetup.salonGenderMode) === 'women_salon'
        ? 'women_salon'
        : 'men_barber';
    const updated: SystemSetupConfig = {
      ...systemSetup,
      businessType,
      salonGenderMode: resolvedSalonGender,
    };
    setSystemSetup(updated);
    try {
      localStorage.setItem('royal_system_setup', JSON.stringify(updated));
      localStorage.setItem('hisba_business_activity_mode', businessType);
      localStorage.setItem('hisba_salon_gender_mode', resolvedSalonGender);
      localStorage.setItem('hesba_salon_gender_mode', resolvedSalonGender);
      (window as unknown as { __HESBA_BOOT_ACTIVITY__?: string }).__HESBA_BOOT_ACTIVITY__ =
        businessType;
    } catch (setupWriteErr) {
      // RELIABILITY (audit M-15): the settings screen used to show the new tax/VAT/brand values
      // while the write silently failed (quota, private mode, eviction) — on relaunch the store
      // reverted and nobody knew. Now it is surfaced and audited instead of swallowed.
      console.error('تعذر حفظ إعدادات النظام على هذا الجهاز:', setupWriteErr);
      // `handleAddAuditLog` is declared further down, so append through the state setter.
      setAuditLogs((prev) => [
        {
          id: `aud-settings-fail-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
          actionType: 'post_print_edit',
          title: 'فشل حفظ إعدادات النظام على الجهاز',
          description: `النشاط: ${businessType} — صيغة الصالون: ${resolvedSalonGender}`,
          reason: 'تعذر الكتابة في مساحة التخزين المحلية (المساحة ممتلئة أو الوضع الخاص)',
          cashierName,
          branch: activeBranch?.name,
        } as AuditLogEntry,
        ...prev,
      ]);
    }
    setLicenseState(getSavedLicenseState(businessType));
    setReceiptOrder(null);

    // If current tab is not applicable to the selected activity (e.g. delivery in Gym, or tables/kds in non-restaurant), reset tab
    if (
      (businessType === 'gym_fitness' && activeTab === 'delivery') ||
      (businessType !== 'restaurant_cafe' &&
        businessType !== 'cafe_only' &&
        businessType !== 'patisserie_sweets' &&
        (activeTab === 'tables' || activeTab === 'kds'))
    ) {
      setActiveTab(userRole === 'admin' ? 'dashboard' : 'pos');
    }

    const suffix = getModeStorageKeySuffix(businessType, resolvedSalonGender);

    // Load strictly isolated catalog & records for the newly selected activity & salon specialization
    const nextProds = loadProductsForMode(businessType, resolvedSalonGender);
    const nextCats = loadCustomCategoriesForMode(businessType, resolvedSalonGender);
    setProducts(nextProds);
    setCustomCategories(nextCats);
    persistProductsSafely(nextProds, businessType, resolvedSalonGender);
    persistCustomCategoriesSafely(nextCats, businessType, resolvedSalonGender);

    const nextOrders = loadOrdersForMode(businessType, resolvedSalonGender);
    setOrders(nextOrders);

    const demoTxCleared = isDemoTransactionsClearedFor(businessType, resolvedSalonGender);
    if (!demoTxCleared) {
      const storedExp = loadStoredState<Expense[]>(`hesba_expenses_v5_${suffix}`, []);
      const customExp = storedExp.filter(
        (e) => e.id !== 'exp-1' && e.id !== 'exp-2' && e.id !== 'exp-3' && e.id !== 'exp-4'
      );
      setExpenses([...customExp, ...getInitialExpensesForActivity(businessType)]);

      const storedSup = loadStoredState<Supplier[]>(`hesba_suppliers_v5_${suffix}`, []);
      const customSup = storedSup.filter(
        (s) => s.id !== 'sup-1' && s.id !== 'sup-2' && s.id !== 'sup-3'
      );
      setSuppliers([...customSup, ...getInitialSuppliersForActivity(businessType)]);

      const storedWs = loadStoredState<WholesaleCustomer[]>(`hesba_wholesale_v5_${suffix}`, []);
      const customWs = storedWs.filter(
        (w) => w.id !== 'ws-1' && w.id !== 'ws-2' && w.id !== 'ws-3'
      );
      setWholesaleCustomers([...customWs, ...getInitialWholesaleForActivity(businessType)]);

      const storedEmps = loadStoredState<Employee[]>(`hesba_employees_v5_${suffix}`, []);
      const customEmps = storedEmps.filter(
        (emp) =>
          emp.id !== 'emp-1' &&
          emp.id !== 'emp-2' &&
          emp.id !== 'emp-3' &&
          emp.id !== 'emp-4'
      );
      setEmployees([...customEmps, ...getInitialEmployeesForActivity(businessType)]);
    } else {
      setExpenses(loadStoredState<Expense[]>(`hesba_expenses_v5_${suffix}`, []));
      setSuppliers(loadStoredState<Supplier[]>(`hesba_suppliers_v5_${suffix}`, []));
      setWholesaleCustomers(
        loadStoredState<WholesaleCustomer[]>(`hesba_wholesale_v5_${suffix}`, [])
      );
      setEmployees(loadStoredState<Employee[]>(`hesba_employees_v5_${suffix}`, []));
    }

    // Switch remaining 7 sector-specific operational collections so zero restaurant leaks remain
    const cleanMode = demoTxCleared;
    setRecipes(
      loadStoredState<BOMRecipe[]>(
        `hesba_recipes_v5_${suffix}`,
        cleanMode ? [] : getInitialRecipesForActivity(businessType)
      )
    );
    setKdsTickets(
      loadStoredState<KdsTicket[]>(
        `hesba_kds_v5_${suffix}`,
        cleanMode ? [] : getInitialKdsTicketsForActivity(businessType)
      )
    );
    setZReports(
      loadStoredState<ShiftZReport[]>(
        `hesba_zreports_v5_${suffix}`,
        cleanMode
          ? []
          : getInitialZReportsForActivity(businessType, activeBranch.name)
      )
    );
    const sectorTables = getInitialTablesForActivity(businessType, resolvedSalonGender);
    setTables(
      loadStoredState<CafeTable[]>(
        `hesba_tables_v5_${suffix}`,
        cleanMode
          ? sectorTables.map((t) => ({ ...t, status: 'available' as const, activeOrder: undefined }))
          : sectorTables
      )
    );
    setDrivers(
      loadStoredState<DeliveryDriver[]>(
        `hesba_drivers_v5_${suffix}`,
        cleanMode ? [] : getInitialDriversForActivity(businessType)
      )
    );
    setDeliveryCustomers(
      loadStoredState<DeliveryCustomer[]>(
        `hesba_delivery_customers_v5_${suffix}`,
        cleanMode ? [] : getInitialDeliveryCustomersForActivity(businessType, resolvedSalonGender)
      )
    );
    setAuditLogs(
      loadStoredState<AuditLogEntry[]>(
        `hesba_auditlogs_v5_${suffix}`,
        cleanMode ? [] : getInitialAuditLogsForActivity(businessType, resolvedSalonGender)
      )
    );

    // Update default receipt header/footer to match the active business mode & salon specialization (preserving custom store name if set)
    setReceiptSettings((prev) => {
      const brandDefaults = getDefaultReceiptBrandingForMode(businessType, resolvedSalonGender);
      const customStore = getCustomStoreNameForActivity(businessType);
      const existingCustomName =
        prev.cafeName &&
        prev.cafeName.trim() &&
        !KNOWN_DEFAULT_CAFE_NAMES.includes(prev.cafeName.trim()) &&
        businessType === systemSetup.businessType
          ? prev.cafeName.trim()
          : '';
      const resolvedCafeName = customStore || existingCustomName || brandDefaults.cafeName;
      if (resolvedCafeName && !KNOWN_DEFAULT_CAFE_NAMES.includes(resolvedCafeName)) {
        setCustomStoreNameForActivity(businessType, resolvedCafeName);
      }
      const nextSettings: ReceiptSettings = {
        ...prev,
        cafeName: resolvedCafeName,
        cafeSubName: brandDefaults.cafeSubName,
        footerNote: prev.footerNote || brandDefaults.footerNote,
      };
      try {
        localStorage.setItem('royal_receipt_settings', JSON.stringify(nextSettings));
        if (!skipBridgePush) {
          pushDeviceStateToLocalBridge();
        }
      } catch (receiptWriteErr) {
        // RELIABILITY (audit M-15): the printed receipt header/footer reverted on relaunch because
        // this write failed silently. Report it instead of pretending the setting was saved.
        console.error('تعذر حفظ إعدادات الفاتورة على هذا الجهاز:', receiptWriteErr);
      }
      return nextSettings;
    });
  };

  const selectBusinessTypeRef = React.useRef(handleSelectBusinessType);
  selectBusinessTypeRef.current = handleSelectBusinessType;

  useEffect(() => {
    if (typeof window === 'undefined' || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      return;
    }
    let cancelled = false;
    const serial = licenseState.deviceSerial;
    (async () => {
      try {
        await refreshLicensePublicKeyFromServer();
        if (cancelled) return;
        const res = await syncCloudActivationForDevice(serial, systemSetup.businessType);
        if (cancelled) return;
        if (res.status === 'activated' && res.state && res.activityMode) {
          setLicenseState(res.state);
          if (res.activityMode !== systemSetup.businessType) {
            selectBusinessTypeRef.current(res.activityMode, undefined, true);
          }
        } else if (res.status === 'revoked' && res.state) {
          setLicenseState(res.state);
        } else if (res.status === 'not_found') {
          // OWNER DECISION (annual subscription): the subscription portal permanently REMOVES a
          // device row when an annual subscription is cancelled mid-term. Previously only
          // "revoked" cancelled locally, so a removed (never-renewed) annual device kept selling
          // on its cached signed token until that token's own `exp`. Lifetime (LIFETIME) licences
          // are recorded as ACTIVE rows forever, so they never reach this branch.
          // No activity argument: clear every cached record, since the server says this device
          // no longer holds any licence at all.
          clearActivatedCustomerLicense();
          setLicenseState(getSavedLicenseState(systemSetup.businessType));
        } else {
          setLicenseState(getSavedLicenseState(systemSetup.businessType));
        }
      } catch {
        // ignore network errors
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Audit S-07: the cloud kill-switch was only consulted once, at start-up, so a revoked or
  // suspended device kept selling until the operator happened to reload the page. Re-check it on a
  // slow timer and whenever the window regains focus (the moment an owner usually revokes).
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let disposed = false;
    const recheckRevocation = async () => {
      if (disposed) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      try {
        const serial = licenseState.deviceSerial;
        if (!serial) return;
        const res = await syncCloudActivationForDevice(serial, systemSetup.businessType);
        if (disposed) return;
        if ((res.status === 'revoked' || res.status === 'not_found') && res.state) {
          // "not_found" == the subscription row was deleted (cancelled annual plan), see above.
          setLicenseState(res.state);
        }
      } catch {
        // Offline or server unreachable — the signed local licence keeps working.
      }
    };
    const INTERVAL_MS = 5 * 60 * 1000;
    const timer = window.setInterval(recheckRevocation, INTERVAL_MS);
    const onFocus = () => {
      void recheckRevocation();
    };
    window.addEventListener('focus', onFocus);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [licenseState.deviceSerial, systemSetup.businessType]);

  // Auto-detect Hesba Local Windows Print Bridge on startup & window focus so direct ESC/POS cuts work automatically
  useEffect(() => {
    if (typeof window === 'undefined') return;
    checkLocalBridgeAlive().catch(() => {});
    const onFocus = () => {
      checkLocalBridgeAlive().catch(() => {});
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  // Auto-dismiss non-blocking instant-print notification
  useEffect(() => {
    if (!lastPrintToast) return;
    const timer = window.setTimeout(() => setLastPrintToast(null), 7000);
    return () => window.clearTimeout(timer);
  }, [lastPrintToast]);

  const getDefaultReceiptBrandingForMode = (
    mode: BusinessActivityMode,
    salonGender?: 'men_barber' | 'women_salon'
  ) => {
    if (mode === 'patisserie_sweets') {
      return {
        cafeName: 'حلواني وباتيسري السلطان للشرقي والغربي',
        cafeSubName: 'ORIENTAL SWEETS, PATISSERIE, CAKES & BAKERY - EGYPT',
        footerNote:
          'شكراً لزيارتكم — حلوياتنا بالسمن البلدي الطبيعي 100% (يرجى الاحتفاظ بالإيصال لاسترداد تأمين استاند التورتة)!',
      };
    }
    if (mode === 'gym_fitness') {
      return {
        cafeName: 'جيم ونادي صحي باور فيتنس (Power Gym)',
        cafeSubName: 'FITNESS CLUB, PT & SUPPLEMENTS - EGYPT',
        footerNote:
          'شكراً لاشتراككم معنا — يرجى الاحتفاظ بالإيصال وكود العضوية QR للدخول من البوابة!',
      };
    }
    if (mode === 'electrical_hardware') {
      return {
        cafeName: 'معرض النور للأدوات الكهربائية والعدد',
        cafeSubName: 'ELECTRICAL SUPPLIES, CABLES & TOOLS - EGYPT',
        footerNote:
          'يرجى الاحتفاظ بأصل الفاتورة لتفعيل شهادة الضمان واستبدال الأصناف خلال فترة الضمان!',
      };
    }
    if (mode === 'bookstore_stationary') {
      return {
        cafeName: 'مكتبة ومركز طباعة المعرفة الحديثة',
        cafeSubName: 'BOOKSTORE, STATIONERY & COPY CENTER - EGYPT',
        footerNote:
          'شكراً لزيارتكم — خدمات التصوير والطباعة الليزر والتغليف الحلزوني والكتب طوال الأسبوع!',
      };
    }
    if (mode === 'perfumery') {
      return {
        cafeName: 'دار العود والعطور الملكية للتركيب',
        cafeSubName: 'ROYAL OUD & CUSTOM PERFUMERY LAB - EGYPT',
        footerNote:
          'ثبات وفوحان مضمون بزيوت سويسرية وفرنسية أصلية — نحتفظ بتركيبتك الخاصة برقم موبايلك!',
      };
    }
    if (mode === 'produce_market') {
      return {
        cafeName: 'سوق الطازج للخضار والفاكهة والفواكه الاستوائية',
        cafeSubName: 'FRESH PRODUCE, FRUITS & VEGETABLES MARKET - EGYPT',
        footerNote:
          'خضار وفاكهة طازجة يومياً من المزرعة إليك مباشرة — وزن صافي وفرز درجة أولى وخدمة توصيل للمنازل!',
      };
    }
    if (mode === 'beauty_salon') {
      const effectiveGender =
        salonGender ||
        (systemSetup.salonGenderMode === 'women_salon' ? 'women_salon' : 'men_barber');
      if (effectiveGender === 'women_salon') {
        return {
          cafeName: 'بيوتي سنتر وكوافير لافندر للسيدات والعرائس',
          cafeSubName: 'LADIES BEAUTY SALON, PROTEIN & BRIDAL SPA - EGYPT',
          footerNote:
            'تألقي بأحدث صيحات الجمال والعناية بالشعر والبشرة على يد خبيرات متخصصات — نسعد بحجز مواعيدك!',
        };
      }
      return {
        cafeName: 'صالون حلاقة جنتلمان للعناية الرجالية والعرسان VIP',
        cafeSubName: 'GENTLEMAN BARBERSHOP & GROOM LOUNGE - EGYPT',
        footerNote:
          'أعلى معايير النظافة والتعقيم الفردي وأحدث القصات الرجالي وتجهيز العرسان VIP — نورتنا!',
      };
    }
    if (mode === 'coffee_mill_only') {
      return {
        cafeName: 'مخبوزات وبيكري وفرن طازج السلطان',
        cafeSubName: 'FRESH BAKERY, CROISSANT & PASTRY OVEN - EGYPT',
        footerNote: 'مخبوزات طازجة من الفرن يومياً — كرواسون، باتيه، فينو، وفطائر طوال اليوم!',
      };
    }
    if (mode === 'retail_fashion') {
      return {
        cafeName: 'أزياء وملابس براند ستور',
        cafeSubName: 'FASHION & APPAREL STORE - EGYPT',
        footerNote:
          'الاستبدال والاسترجاع خلال 14 يوم بأصل الفاتورة وبحالة المنتج الأصلية — شكراً لتسوقكم معنا!',
      };
    }
    if (mode === 'supermarket') {
      return {
        cafeName: 'سوبر وهايبر ماركت السلام',
        cafeSubName: 'HYPERMARKET & GROCERY - EGYPT',
        footerNote: 'شكراً لتسوقكم معنا — خدمة التوصيل للمنازل طوال اليوم!',
      };
    }
    if (mode === 'cafe_only') {
      return {
        cafeName: 'كافيه ومحمصة بن لافندر المختصة',
        cafeSubName: 'SPECIALTY CAFE, ESPRESSO & COFFEE ROASTERY - EGYPT',
        footerNote: 'تحميص بن طازج بالجرام وإسبريسو ومشروبات مختصة — نورتنا يا فندم!',
      };
    }
    return {
      cafeName: 'مطعم ومشويات رويال جريل',
      cafeSubName: 'RESTAURANT & GRILL - EGYPT',
      footerNote: 'شكراً لزيارتكم يا فندم وبالهنا والشفا!',
    };
  };

  const KNOWN_DEFAULT_CAFE_NAMES = [
    'مطحنة وكافيه السلطان',
    'مطعم وكافيه رويال جريل',
    'مطعم ومشويات رويال جريل',
    'حلواني وباتيسري السلطان للشرقي والغربي',
    'جيم ونادي صحي باور فيتنس (Power Gym)',
    'معرض النور للأدوات الكهربائية والعدد',
    'مكتبة ومركز طباعة المعرفة الحديثة',
    'محمصة وبن السلطان الملكي',
    'مخبوزات وبيكري وفرن طازج السلطان',
    'أزياء وملابس براند ستور',
    'سوبر وهايبر ماركت السلام',
    'كافيه وحلويات ومخبوزات لافندر',
    'كافيه ومحمصة بن لافندر المختصة',
    'دار العود والعطور الملكية للتركيب',
    'سوق الطازج للخضار والفاكهة والفواكه الاستوائية',
    'صالون وبيوتي سنتر لافندر للعناية والتجميل',
    'بيوتي سنتر وكوافير لافندر للسيدات والعرائس',
    'صالون حلاقة جنتلمان للعناية الرجالية والعرسان VIP',
    'نسخة مفعلة',
    'عميل جديد',
    'حِسبة POS — لإدارة المطاعم والأنشطة التجارية',
  ];

  // Thermal Receipt Custom Branding (Persistent & Auto-Synced with Active Activity)
  const [receiptSettings, setReceiptSettings] = useState<ReceiptSettings>(() => {
    const activeBootMode = resolveBootActivityMode();
    const defaultBrand = getDefaultReceiptBrandingForMode(activeBootMode);
    const savedCustomName = getCustomStoreNameForActivity(activeBootMode);
    const saved = localStorage.getItem('royal_receipt_settings');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (savedCustomName) {
          parsed.cafeName = savedCustomName;
        } else if (!parsed.cafeName || KNOWN_DEFAULT_CAFE_NAMES.includes(parsed.cafeName)) {
          parsed.cafeName = defaultBrand.cafeName;
          parsed.cafeSubName = defaultBrand.cafeSubName;
          parsed.footerNote = defaultBrand.footerNote;
        } else if (parsed.cafeName && parsed.cafeName.trim()) {
          setCustomStoreNameForActivity(activeBootMode, parsed.cafeName.trim());
        }
        return parsed;
      } catch (e) {
        // ignore
      }
    }
    return {
      cafeName: savedCustomName || defaultBrand.cafeName,
      cafeSubName: defaultBrand.cafeSubName,
      storeAddress: 'القاهرة — التجمع الخامس',
      storePhone: '01151586158 - 01018657101',
      taxNumber: '300-847-921',
      commercialRecord: '104928 القاهرة',
      footerNote: defaultBrand.footerNote,
      logoUrl: undefined,
      logoWidth: 85,
      showLogo: true,
      monochromeFilter: true,
    };
  });

  // Guarantee products and default store branding stay strictly synchronized with systemSetup.businessType
  React.useEffect(() => {
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    setProducts((prev) => {
      const allMatch =
        prev.length > 0 && prev.every((p) => isProductMatchingMode(p, activeMode));
      if (allMatch) return prev;
      const fresh = loadProductsForMode(activeMode);
      persistProductsSafely(fresh, activeMode);
      return fresh;
    });
    setReceiptSettings((prev) => {
      const savedCustomName = getCustomStoreNameForActivity(activeMode);
      if (savedCustomName && prev.cafeName !== savedCustomName) {
        const updated = {
          ...prev,
          cafeName: savedCustomName,
        };
        localStorage.setItem('royal_receipt_settings', JSON.stringify(updated));
        return updated;
      }
      if (!savedCustomName && (!prev.cafeName || KNOWN_DEFAULT_CAFE_NAMES.includes(prev.cafeName))) {
        const expected = getDefaultReceiptBrandingForMode(activeMode);
        if (prev.cafeName !== expected.cafeName) {
          const updated = {
            ...prev,
            cafeName: expected.cafeName,
            cafeSubName: expected.cafeSubName,
            footerNote: expected.footerNote,
          };
          localStorage.setItem('royal_receipt_settings', JSON.stringify(updated));
          return updated;
        }
      }
      return prev;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [systemSetup.businessType]);

  const handleSaveReceiptSettings = (newSettings: ReceiptSettings) => {
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    setReceiptSettings(newSettings);
    try {
      localStorage.setItem('royal_receipt_settings', JSON.stringify(newSettings));
      if (newSettings.cafeName !== undefined) {
        const trimmedName = newSettings.cafeName.trim();
        setCustomStoreNameForActivity(activeMode, trimmedName);
      } else {
        pushDeviceStateToLocalBridge(false);
      }
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type: 'DOWNWARD_ADMIN_SYNC',
          businessType: activeMode,
          receiptSettings: newSettings,
          products,
          employees,
          pairedDevices,
          suppliers,
        });
      }
    } catch (_e) {}
  };

  // Validate Firestore connection on boot, lock persistent storage against eviction, and mirror to IndexedDB vault
  React.useEffect(() => {
    testFirestoreConnection();
    // 🛡️ Lock browser storage so it is never automatically evicted
    requestPersistentStorage();
    // 🗄️ Save boot snapshot into local IndexedDB Vault
    saveSnapshotToVault({
      storeName: receiptSettings.cafeName,
      businessType: systemSetup.businessType,
      source: 'app_boot_auto',
    });
    const unsubAuth = onAuthStateChanged(auth, (u) => {
      setCloudUser(u);
    });
    try {
      const params = new URLSearchParams(window.location.search);
      const urlStore = params.get('store');
      if (urlStore && urlStore.trim()) {
        setActiveStoreCloudCode(urlStore.trim().toUpperCase());
      }
    } catch (_e) {}
    return () => unsubAuth();
  }, []);

  // Track local outbox queue count updates
  React.useEffect(() => {
    const onOutboxUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ count?: number }>).detail;
      setPendingOutboxCount(
        typeof detail?.count === 'number' ? detail.count : getOutboxPendingCount()
      );
    };
    window.addEventListener('hisba-outbox-updated', onOutboxUpdated);
    return () => window.removeEventListener('hisba-outbox-updated', onOutboxUpdated);
  }, []);

  // Subscribe to real-time Firestore workspace + normalized store subcollection updates when cloudUser is active
  React.useEffect(() => {
    if (!cloudUser) {
      setLiveStoreFeed(null);
      return;
    }
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    const storeName = receiptSettings.cafeName || 'حِسبة POS';

    let isDisposed = false;
    let unsubStoreFeed: (() => void) | null = null;

    const attachStoreRealtimeFeed = (feedOwnerId: string, staffRole: 'owner' | 'manager' | 'accountant' | 'cashier' | 'kds') => {
      if (isDisposed) return;
      if (unsubStoreFeed) unsubStoreFeed();
      unsubStoreFeed = subscribeToStoreRealtimeFeed(
        cloudUser,
        (partial) => {
          setLiveStoreFeed((prev) => ({
            storeId: partial.storeId || prev?.storeId || getActiveStoreCloudCode(cloudUser.uid),
            dailySummaries: partial.dailySummaries ?? prev?.dailySummaries ?? [],
            recentOrders: partial.recentOrders ?? prev?.recentOrders ?? [],
            recentZReports: partial.recentZReports ?? prev?.recentZReports ?? [],
            recentExpenses: partial.recentExpenses ?? prev?.recentExpenses ?? [],
            recentAuditLogs: partial.recentAuditLogs ?? prev?.recentAuditLogs ?? [],
            connectedDevices: partial.connectedDevices ?? prev?.connectedDevices ?? [],
            feedTruncation: { ...prev?.feedTruncation, ...partial.feedTruncation },
            lastEventAtIso: partial.lastEventAtIso ?? prev?.lastEventAtIso ?? null,
          }));

          isApplyingRemoteUpdateRef.current = true;
          if (partial.deletedOrderIds && partial.deletedOrderIds.length > 0) {
            // Audit A-04: a cloud order that was deleted (handled by `deleteStoreOrderRealtime`)
            // used to stay visible on every other terminal forever, because the feed only ever
            // added rows. Deletions are now witnessed with a tombstone on each terminal.
            partial.deletedOrderIds.forEach((deletedId) =>
              deletedRecordIdsRef.current.orders.add(deletedId)
            );
            persistSyncTombstones();
            const gone = new Set(partial.deletedOrderIds);
            setOrders((prev) => prev.filter((o) => !gone.has(o.id)));
          }
          if (partial.recentOrders && partial.recentOrders.length > 0) {
            setOrders((prev) => {
              const knownGone = deletedRecordIdsRef.current.orders;
              const byId = new Map<string, Order>();
              partial.recentOrders!.forEach((ro) => {
                if (!knownGone.has(ro.id)) byId.set(ro.id, ro);
              });
              prev.forEach((lo) => {
                if (!byId.has(lo.id)) {
                  byId.set(lo.id, lo);
                } else {
                  const remote = byId.get(lo.id)!;
                  byId.set(lo.id, { ...lo, ...remote, items: lo.items?.length ? lo.items : remote.items });
                }
              });
              return Array.from(byId.values());
            });
          }
          if (partial.recentZReports && partial.recentZReports.length > 0) {
            setZReports((prev) => {
              const byId = new Map<string, ShiftZReport>();
              partial.recentZReports!.forEach((zr) => byId.set(zr.id, zr));
              prev.forEach((lz) => {
                if (!byId.has(lz.id)) byId.set(lz.id, lz);
              });
              return Array.from(byId.values());
            });
          }
          if (partial.recentExpenses && partial.recentExpenses.length > 0) {
            setExpenses((prev) => {
              const byId = new Map<string, Expense>();
              partial.recentExpenses!.forEach((re) => byId.set(re.id, re));
              prev.forEach((le) => {
                if (!byId.has(le.id)) byId.set(le.id, le);
              });
              return Array.from(byId.values());
            });
          }
          if (partial.recentAuditLogs && partial.recentAuditLogs.length > 0) {
            setAuditLogs((prev) => {
              const byId = new Map<string, AuditLogEntry>();
              partial.recentAuditLogs!.forEach((ra) => byId.set(ra.id, ra));
              prev.forEach((la) => {
                if (!byId.has(la.id)) byId.set(la.id, la);
              });
              return Array.from(byId.values());
            });
          }
          if (partial.lastEventAtIso) {
            setLastCloudSyncIso(partial.lastEventAtIso);
            setLastCloudSyncError(null);
          }
          setTimeout(() => {
            isApplyingRemoteUpdateRef.current = false;
          }, 300);
        },
        (errMsg) => setLastCloudSyncError(errMsg || 'تعذر تحديث البث المباشر للمتجر'),
        { ownerId: feedOwnerId, staffRole }
      );
    };

    ensureStoreContextExists({
      user: cloudUser,
      brandName: storeName,
      businessType: activeMode,
      activeBranchesCount: Math.max(1, branches.length),
    })
      .then(async ({ storeId, storeOwnerId }) => {
        if (isDisposed) return;
        let resolvedRole: 'owner' | 'manager' | 'accountant' | 'cashier' | 'kds' = 'owner';
        if (storeOwnerId !== cloudUser.uid) {
          const membership = await resolveSignedInStoreMembership({ user: cloudUser, storeId });
          resolvedRole = membership?.active ? membership.role : 'cashier';
        }
        attachStoreRealtimeFeed(storeOwnerId, resolvedRole);
        const res = await flushStoreOutboxQueue(cloudUser);
        if (!isDisposed) {
          setPendingOutboxCount(res.remaining);
          setLastCloudSyncError(null);
        }
      })
      .catch((err) => {
        if (!isDisposed) {
          setLastCloudSyncError(
            err instanceof Error ? err.message : 'تعذر تهيئة ملف المزامنة السحابية'
          );
        }
      });

    const onReconnectFlush = () => {
      flushStoreOutboxQueue(cloudUser)
        .then((res) => {
          setPendingOutboxCount(res.remaining);
          setLastCloudSyncError(null);
        })
        .catch((err) => {
          setLastCloudSyncError(
            err instanceof Error ? err.message : 'تعذر دفع العمليات المعلقة للسحابة'
          );
        });
    };
    window.addEventListener('online', onReconnectFlush);

    const unsubSnap = subscribeToWorkspaceCloud(
      cloudUser,
      (payload, meta) => {
        isApplyingRemoteUpdateRef.current = true;
        const dead = deletedRecordIdsRef.current;
        const mergeRemoteIntoLocal = <T extends { id?: string }>(
          localArr: T[],
          remoteArr: T[],
          tombstoneKey?: SyncCollectionWithTombstone,
          appendOnly = false
        ): T[] => {
          const deadSet = !appendOnly && tombstoneKey ? dead[tombstoneKey] : undefined;
          const byId = new Map<string, T>();
          for (const item of localArr) {
            if (item && typeof item === 'object' && typeof item.id === 'string') {
              if (!deadSet || !deadSet.has(item.id)) {
                byId.set(item.id, item);
              }
            }
          }
          for (const item of remoteArr) {
            if (item && typeof item === 'object' && typeof item.id === 'string') {
              if (deadSet && deadSet.has(item.id)) continue;
              if (appendOnly && byId.has(item.id)) continue;
              byId.set(item.id, item);
            }
          }
          // Union by id: the cloud copy wins for the same id, while records that exist only on
          // this terminal (e.g. created while offline) are never dropped from the ledger.
          return Array.from(byId.values());
        };

        if (Array.isArray(payload.orders) && payload.orders.length > 0) {
          const validOrders = payload.orders.filter((o) =>
            isOrderMatchingMode(o, activeMode)
          );
          if (validOrders.length > 0) {
            setOrders((prev) => mergeRemoteIntoLocal(prev, validOrders, 'orders'));
          }
        }
        if (Array.isArray(payload.kdsTickets) && payload.kdsTickets.length > 0) {
          setKdsTickets((prev) => mergeRemoteIntoLocal(prev, payload.kdsTickets));
        }
        if (Array.isArray(payload.tables) && payload.tables.length > 0) {
          setTables((prev) => mergeRemoteIntoLocal(prev, payload.tables));
        }
        if (Array.isArray(payload.expenses) && payload.expenses.length > 0) {
          setExpenses((prev) => mergeRemoteIntoLocal(prev, payload.expenses, 'expenses'));
        }
        if (Array.isArray(payload.products) && payload.products.length > 0) {
          const validProducts = payload.products.filter((p) =>
            isProductMatchingMode(p, activeMode)
          );
          if (validProducts.length > 0) {
            setProducts((prev) => mergeRemoteIntoLocal(prev, validProducts, 'products'));
          }
        }
        if (Array.isArray(payload.zReports) && payload.zReports.length > 0) {
          setZReports((prev) => mergeRemoteIntoLocal(prev, payload.zReports, undefined, true));
        }
        if (Array.isArray(payload.deliveryCustomers) && payload.deliveryCustomers.length > 0) {
          setDeliveryCustomers((prev) => mergeRemoteIntoLocal(prev, payload.deliveryCustomers!));
        }
        if (Array.isArray(payload.drivers) && payload.drivers.length > 0) {
          setDrivers((prev) => mergeRemoteIntoLocal(prev, payload.drivers!));
        }
        if (Array.isArray(payload.pairedDevices) && payload.pairedDevices.length > 0) {
          setPairedDevices(payload.pairedDevices);
          try {
            localStorage.setItem('hisba_paired_devices_v1', JSON.stringify(payload.pairedDevices));
          } catch (_e) {}
        }
        if (payload.hubs && typeof payload.hubs === 'object') {
          applySectorHubsSnapshot(payload.hubs, { merge: true, notify: true });
        }
        setLastCloudSyncIso(meta.updatedAtIso);
        setLastCloudSyncError(null);
        setTimeout(() => {
          isApplyingRemoteUpdateRef.current = false;
        }, 400);
      },
      (errMsg) => setLastCloudSyncError(errMsg || 'تعذر استقبال تحديثات السحابة')
    );

    const emitHeartbeat = () => {
      const terminalId = getOrCreateLocalTerminalDeviceId();
      const platform = detectRuntimePlatform();
      const roleForHeartbeat: 'pos' | 'admin' | 'kds' | 'full' =
        dedicatedMode === 'pos'
          ? 'pos'
          : dedicatedMode === 'admin'
          ? 'admin'
          : dedicatedMode === 'kds'
          ? 'kds'
          : userRole === 'cashier'
          ? 'pos'
          : 'admin';
      const labelPlatform =
        platform === 'electron'
          ? 'كمبيوتر'
          : platform === 'android'
          ? 'أندرويد'
          : platform === 'pwa'
          ? 'موبايل/آيباد'
          : 'متصفح';
      const labelRole =
        roleForHeartbeat === 'pos'
          ? 'نقطة كاشير'
          : roleForHeartbeat === 'kds'
          ? 'شاشة مطبخ'
          : 'إدارة المالك';

      pushDeviceHeartbeatRealtime({
        user: cloudUser,
        brandName: storeName,
        businessType: activeMode,
        deviceId: terminalId,
        deviceName: `${labelRole} (${labelPlatform})`,
        deviceRole: roleForHeartbeat,
        platform,
        branchName: activeBranch.name,
        activeCashierName: cashierName || '',
        pendingOutboxCount: getOutboxPendingCount(),
      }).catch(() => {});
    };

    emitHeartbeat();
    const hbInterval = setInterval(emitHeartbeat, 45_000);

    return () => {
      isDisposed = true;
      window.removeEventListener('online', onReconnectFlush);
      clearInterval(hbInterval);
      unsubSnap();
      if (unsubStoreFeed) unsubStoreFeed();
    };
  }, [cloudUser, systemSetup.businessType, dedicatedMode, userRole, activeBranch.name, cashierName]);

  // Online/Offline listener + Cross-Window BroadcastChannel Smart Split Sync
  const broadcastChannelRef = React.useRef<BroadcastChannel | null>(null);
  React.useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('hisba_pos_realtime_sync_v1');
      broadcastChannelRef.current = bc;
      bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || typeof msg !== 'object') return;
        const activeMode = systemSetup.businessType || 'restaurant_cafe';
        if (msg.businessType && msg.businessType !== activeMode) return;
        isApplyingRemoteUpdateRef.current = true;
        if (msg.type === 'UPWARD_CASHIER_SYNC') {
          if (Array.isArray(msg.orders)) {
            const validOrders = msg.orders.filter((o: Order) =>
              isOrderMatchingMode(o, activeMode)
            );
            if (validOrders.length > 0) setOrders(validOrders);
          }
          if (Array.isArray(msg.kdsTickets)) setKdsTickets(msg.kdsTickets);
          if (Array.isArray(msg.tables)) setTables(msg.tables);
          if (Array.isArray(msg.expenses)) setExpenses(msg.expenses);
          if (Array.isArray(msg.zReports)) setZReports(msg.zReports);
          if (Array.isArray(msg.employees)) setEmployees(msg.employees);
        } else if (msg.type === 'DOWNWARD_ADMIN_SYNC') {
          if (msg.receiptSettings && typeof msg.receiptSettings === 'object') {
            setReceiptSettings(msg.receiptSettings);
          }
          if (Array.isArray(msg.products)) {
            const validProds = msg.products.filter((p: Product) =>
              isProductMatchingMode(p, activeMode)
            );
            if (validProds.length > 0) setProducts(validProds);
          }
          if (Array.isArray(msg.employees)) setEmployees(msg.employees);
          if (Array.isArray(msg.pairedDevices)) setPairedDevices(msg.pairedDevices);
          if (Array.isArray(msg.suppliers)) setSuppliers(msg.suppliers);
        }
        setLastCloudSyncIso(new Date().toISOString());
        setTimeout(() => {
          isApplyingRemoteUpdateRef.current = false;
        }, 250);
      };
    }

    const onStorageChange = (ev: StorageEvent) => {
      if (!ev.key || !ev.newValue) return;
      try {
        const activeMode = systemSetup.businessType || 'restaurant_cafe';
        const suffix = getModeStorageKeySuffix(activeMode, systemSetup.salonGenderMode);
        if (ev.key === 'royal_receipt_settings') {
          const parsed = JSON.parse(ev.newValue);
          if (parsed && typeof parsed === 'object') {
            setReceiptSettings(parsed);
          }
        } else if (
          ev.key === 'hisba_custom_store_name_v1' ||
          ev.key === `hisba_custom_store_name_v1_${activeMode}`
        ) {
          const newName = ev.newValue.trim();
          if (newName) {
            setReceiptSettings((prev) => ({ ...prev, cafeName: newName }));
          }
        } else if (ev.key === 'hisba_paired_devices_v1') {
          const parsed = JSON.parse(ev.newValue);
          if (Array.isArray(parsed)) setPairedDevices(parsed);
        } else if (ev.key === `hesba_orders_v5_${suffix}`) {
          const parsed = JSON.parse(ev.newValue);
          if (Array.isArray(parsed)) {
            const valid = parsed.filter((o: Order) => isOrderMatchingMode(o, activeMode));
            if (valid.length > 0) setOrders(valid);
          }
        } else if (ev.key === `hesba_kds_v5_${suffix}`) {
          const parsed = JSON.parse(ev.newValue);
          if (Array.isArray(parsed)) setKdsTickets(parsed);
        } else if (isSectorHubStorageKey(ev.key)) {
          window.dispatchEvent(
            new CustomEvent('hesba-hubs-updated', { detail: { updatedKeys: [ev.key] } })
          );
          setHubsRevision((r) => r + 1);
        }
      } catch (_e) {}
    };
    window.addEventListener('storage', onStorageChange);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('storage', onStorageChange);
      broadcastChannelRef.current?.close();
    };
  }, [systemSetup.businessType, systemSetup.salonGenderMode]);

  // Apply remote Web Store Sync payload into isolated local state
  const applyRemoteWebSyncState = React.useCallback(
    (res: WebStoreSyncStateResponse) => {
      const currentMode = systemSetup.businessType || 'restaurant_cafe';
      const currentGender =
        systemSetup.salonGenderMode === 'women_salon' ? 'women_salon' : 'men_barber';
      const expectedSector = getModeStorageKeySuffix(currentMode, currentGender);
      if (res.sectorKey && res.sectorKey !== expectedSector) {
        return;
      }
      const d = res.data || {};
      const tombstones = deletedRecordIdsRef.current;
      const filterTombstoned = <T extends { id?: string }>(
        arr: T[],
        key: SyncCollectionWithTombstone
      ): T[] => {
        const dead = tombstones[key];
        if (!dead || dead.size === 0) return arr;
        return arr.filter((item) => !item || typeof item.id !== 'string' || !dead.has(item.id));
      };

      isApplyingRemoteUpdateRef.current = true;
      // The payload is the room's authoritative collection for THIS sector, so it must be
      // applied verbatim. The previous `valid.length > 0` guard discarded a legitimately
      // smaller/empty remote collection (e.g. an order or product deleted on another
      // terminal), so the deleted records silently came back on the next local write.
      if (Array.isArray(d.orders)) {
        const valid = filterTombstoned(
          d.orders.filter((o) => isOrderMatchingMode(o, currentMode, currentGender)),
          'orders'
        );
        // Safety net against a corrupted/partial room file wiping the local ledger: only an
        // emptied remote list may replace a full local list once it is not a fresh install.
        const remoteOrders = d.orders;
        setOrders((prev) =>
          valid.length === 0 && prev.length > 0 && remoteOrders.length > 0 ? prev : valid
        );
      }
      if (Array.isArray(d.products)) {
        const valid = filterTombstoned(
          d.products.filter((p) => isProductMatchingMode(p, currentMode, currentGender)),
          'products'
        );
        const remoteProducts = d.products;
        setProducts((prev) =>
          valid.length === 0 && prev.length > 0 && remoteProducts.length > 0 ? prev : valid
        );
      }
      if (Array.isArray(d.customCategories)) {
        setCustomCategories(filterTombstoned(d.customCategories, 'customCategories'));
      }
      if (Array.isArray(d.recipes)) setRecipes(filterTombstoned(d.recipes, 'recipes'));
      if (Array.isArray(d.kdsTickets)) setKdsTickets(d.kdsTickets);
      if (Array.isArray(d.tables)) setTables(d.tables);
      if (Array.isArray(d.expenses)) setExpenses(filterTombstoned(d.expenses, 'expenses'));
      if (Array.isArray(d.zReports)) setZReports(d.zReports);
      if (Array.isArray(d.auditLogs)) setAuditLogs(d.auditLogs);
      if (Array.isArray(d.suppliers)) setSuppliers(d.suppliers);
      if (Array.isArray(d.employees)) setEmployees(d.employees);
      if (Array.isArray(d.wholesaleCustomers)) setWholesaleCustomers(d.wholesaleCustomers);
      if (Array.isArray(d.drivers)) setDrivers(d.drivers);
      if (Array.isArray(d.deliveryCustomers)) setDeliveryCustomers(d.deliveryCustomers);
      if (d.receiptSettings && typeof d.receiptSettings === 'object') {
        setReceiptSettings(d.receiptSettings);
      }
      if (Array.isArray(d.pairedDevices) && d.pairedDevices.length > 0) {
        setPairedDevices(d.pairedDevices);
        try {
          localStorage.setItem('hisba_paired_devices_v1', JSON.stringify(d.pairedDevices));
        } catch (_e) {}
      }
      if (d.hubs && typeof d.hubs === 'object') {
        applySectorHubsSnapshot(d.hubs, { merge: true, notify: true });
      }
      if (Array.isArray(res.connectedDevices)) {
        setWebConnectedDevices(res.connectedDevices);
      }
      if (res.updatedAtIso) {
        setLastCloudSyncIso(res.updatedAtIso);
      }
      window.setTimeout(() => {
        isApplyingRemoteUpdateRef.current = false;
      }, 350);
    },
    [systemSetup.businessType, systemSetup.salonGenderMode]
  );

  // Subscribe to Web Store Sync (SSE + Initial Pull — Zero Google Login Needed)
  React.useEffect(() => {
    if (!webSyncSession) {
      setWebSyncConnected(false);
      setWebConnectedDevices([]);
      return;
    }

    let cancelled = false;
    fetchWebStoreSyncState(webSyncSession)
      .then((res) => {
        if (!cancelled) {
          setWebSyncConnected(true);
          applyRemoteWebSyncState(res);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setWebSyncConnected(false);
          if (err instanceof SyncRoomNotFoundError) {
            setWebConnectedDevices([]);
          }
        }
      });

    const localDevId = getOrCreateWebSyncDeviceId();
    const unsub = subscribeWebStoreSyncStream({
      session: webSyncSession,
      onConnectionChange: (conn) => {
        if (!cancelled) setWebSyncConnected(conn);
      },
      onUpdate: (ev) => {
        if (cancelled) return;
        if (Array.isArray(ev.connectedDevices)) {
          setWebConnectedDevices(ev.connectedDevices);
        }
        if (ev.updatedByDeviceId && ev.updatedByDeviceId !== localDevId) {
          fetchWebStoreSyncState(webSyncSession)
            .then((res) => {
              if (!cancelled) applyRemoteWebSyncState(res);
            })
            .catch(() => {});
        }
      },
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [webSyncSession, applyRemoteWebSyncState]);

  // Debounced auto-push to Web Store Sync room whenever store data changes
  React.useEffect(() => {
    if (!webSyncSession || isApplyingRemoteUpdateRef.current) return;
    const roleForSync: 'pos' | 'admin' | 'kds' | 'full' =
      dedicatedMode === 'pos'
        ? 'pos'
        : dedicatedMode === 'admin'
        ? 'admin'
        : dedicatedMode === 'kds'
        ? 'kds'
        : userRole === 'cashier'
        ? 'pos'
        : 'admin';

    const timer = window.setTimeout(async () => {
      const activeMode = systemSetup.businessType || 'restaurant_cafe';
      const buildPayload = () => ({
        orders,
        products,
        customCategories,
        recipes,
        kdsTickets,
        tables,
        expenses,
        zReports,
        auditLogs,
        suppliers,
        employees,
        wholesaleCustomers,
        drivers,
        deliveryCustomers,
        receiptSettings,
        pairedDevices,
        hubs: collectSectorHubsSnapshot(activeMode),
      });
      const pushParams = {
        session: webSyncSession,
        deviceRole: roleForSync,
        deviceName:
          roleForSync === 'pos'
            ? `كاشير (${cashierName || activeBranch.name})`
            : roleForSync === 'kds'
            ? `شاشة مطبخ (${activeBranch.name})`
            : `لوحة الإدارة (${activeBranch.name})`,
        branchName: activeBranch.name,
        cashierName,
        storeName: receiptSettings.cafeName || 'حِسبة POS',
      };
      const mergeByIdPreferredLocal = <T extends { id?: string }>(
        localArr: T[],
        serverArr: unknown,
        tombstoneKey?: SyncCollectionWithTombstone
      ): T[] => {
        if (!Array.isArray(serverArr) || serverArr.length === 0) return localArr;
        const dead = tombstoneKey ? deletedRecordIdsRef.current[tombstoneKey] : undefined;
        const byId = new Map<string, T>();
        for (const item of localArr) {
          if (item && typeof item === 'object' && typeof item.id === 'string') {
            byId.set(item.id, item);
          }
        }
        for (const item of serverArr as T[]) {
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
        return Array.from(byId.values());
      };

      const mergePayloadWithServerSnapshot = (
        localData: ReturnType<typeof buildPayload>,
        serverData: WebStoreSyncStateResponse['data'] | undefined
      ) => {
        if (!serverData || typeof serverData !== 'object') return localData;
        return {
          ...localData,
          orders: mergeByIdPreferredLocal(localData.orders, serverData.orders, 'orders'),
          products: mergeByIdPreferredLocal(localData.products, serverData.products, 'products'),
          customCategories: mergeByIdPreferredLocal(
            localData.customCategories,
            serverData.customCategories,
            'customCategories'
          ),
          recipes: mergeByIdPreferredLocal(localData.recipes, serverData.recipes, 'recipes'),
          kdsTickets: mergeByIdPreferredLocal(localData.kdsTickets, serverData.kdsTickets),
          tables: mergeByIdPreferredLocal(localData.tables, serverData.tables),
          expenses: mergeByIdPreferredLocal(localData.expenses, serverData.expenses, 'expenses'),
          zReports: mergeByIdPreferredLocal(localData.zReports, serverData.zReports),
          auditLogs: mergeByIdPreferredLocal(localData.auditLogs, serverData.auditLogs),
          suppliers: mergeByIdPreferredLocal(localData.suppliers, serverData.suppliers),
          employees: mergeByIdPreferredLocal(localData.employees, serverData.employees),
          wholesaleCustomers: mergeByIdPreferredLocal(
            localData.wholesaleCustomers,
            serverData.wholesaleCustomers
          ),
          drivers: mergeByIdPreferredLocal(localData.drivers, serverData.drivers),
          deliveryCustomers: mergeByIdPreferredLocal(
            localData.deliveryCustomers,
            serverData.deliveryCustomers
          ),
          pairedDevices: mergeByIdPreferredLocal(localData.pairedDevices, serverData.pairedDevices),
          hubs: {
            ...(serverData.hubs && typeof serverData.hubs === 'object' ? serverData.hubs : {}),
            ...(localData.hubs && typeof localData.hubs === 'object' ? localData.hubs : {}),
          },
        };
      };

      const queuedReplaceKeys = Array.from(pendingSyncReplaceKeysRef.current);
      try {
        const res = await pushWebStoreSyncDelta({
          ...pushParams,
          replaceKeys: queuedReplaceKeys.length > 0 ? queuedReplaceKeys : undefined,
          data: buildPayload(),
        });
        queuedReplaceKeys.forEach((rk) => pendingSyncReplaceKeysRef.current.delete(rk));
        setWebSyncConnected(true);
        if (Array.isArray(res.connectedDevices)) {
          setWebConnectedDevices(res.connectedDevices);
        }
        setLastCloudSyncIso(res.updatedAtIso);
      } catch (err) {
        if (err instanceof SyncVersionConflictError) {
          const mergedRetryData = mergePayloadWithServerSnapshot(buildPayload(), err.serverData);
          applyRemoteWebSyncState({
            ok: true,
            storeCode: webSyncSession.storeCode,
            sectorKey: webSyncSession.sectorKey,
            storeName: webSyncSession.storeName,
            businessType: webSyncSession.businessType,
            syncVersion: err.serverVersion,
            updatedAtIso: err.updatedAtIso,
            connectedDevices: err.connectedDevices,
            data: mergedRetryData,
          });
          try {
            const retried = await pushWebStoreSyncDelta({
              ...pushParams,
              expectedVersion: err.serverVersion,
              replaceKeys: queuedReplaceKeys.length > 0 ? queuedReplaceKeys : undefined,
              data: mergedRetryData,
            });
            queuedReplaceKeys.forEach((rk) => pendingSyncReplaceKeysRef.current.delete(rk));
            setWebSyncConnected(true);
            if (Array.isArray(retried.connectedDevices)) {
              setWebConnectedDevices(retried.connectedDevices);
            }
            setLastCloudSyncIso(retried.updatedAtIso);
          } catch {
            // Will sync on next cycle if another concurrent conflict occurred
          }
        } else if (err instanceof SyncRoomNotFoundError) {
          setWebSyncConnected(false);
          setWebConnectedDevices([]);
        }
      }
    }, 800);

    return () => window.clearTimeout(timer);
  }, [
    webSyncSession,
    dedicatedMode,
    userRole,
    activeBranch.name,
    cashierName,
    receiptSettings,
    orders,
    products,
    customCategories,
    recipes,
    kdsTickets,
    tables,
    expenses,
    zReports,
    auditLogs,
    suppliers,
    employees,
    wholesaleCustomers,
    drivers,
    deliveryCustomers,
    pairedDevices,
    hubsRevision,
    systemSetup.businessType,
    applyRemoteWebSyncState,
  ]);

  // Broadcast upward changes when Cashier operates, or downward changes when Admin updates catalog/devices/branding
  React.useEffect(() => {
    if (isApplyingRemoteUpdateRef.current || !broadcastChannelRef.current) return;
    if (userRole === 'cashier') {
      broadcastChannelRef.current.postMessage({
        type: 'UPWARD_CASHIER_SYNC',
        businessType: systemSetup.businessType,
        orders,
        kdsTickets,
        tables,
        expenses,
        zReports,
        employees,
      });
    } else {
      broadcastChannelRef.current.postMessage({
        type: 'DOWNWARD_ADMIN_SYNC',
        businessType: systemSetup.businessType,
        receiptSettings,
        products,
        employees,
        pairedDevices,
        suppliers,
      });
    }
  }, [orders, kdsTickets, tables, expenses, zReports, products, employees, pairedDevices, suppliers, receiptSettings, userRole, systemSetup.businessType]);

  // Immediately lock Cashier POS if Owner remotely deactivates the device
  React.useEffect(() => {
    if (dedicatedMode === 'pos' && isAuthenticated) {
      const posDev =
        pairedDevices.find(
          (d) => d.deviceType === 'cashier_pos' && d.branchId === activeBranch.id
        ) || pairedDevices.find((d) => d.deviceType === 'cashier_pos');
      if (posDev && posDev.status === 'deactivated') {
        setIsAuthenticated(false);
      }
    }
  }, [pairedDevices, dedicatedMode, isAuthenticated, activeBranch.id]);

  const handleTriggerManualCloudSync = async () => {
    setIsSyncingCloud(true);
    try {
      const activeMode = systemSetup.businessType || 'restaurant_cafe';
      // Pull latest local storage changes for the active business mode first
      const latestProducts = loadProductsForMode(activeMode);
      if (latestProducts.length > 0) setProducts(latestProducts);
      const latestDevices = loadStoredState<PairedPosDevice[]>('hisba_paired_devices_v1', pairedDevices);
      if (latestDevices.length > 0) setPairedDevices(latestDevices);

      if (webSyncSession) {
        const remote = await fetchWebStoreSyncState(webSyncSession).catch(() => null);
        if (remote) {
          applyRemoteWebSyncState(remote);
        }
        const roleForSync: 'pos' | 'admin' | 'kds' | 'full' =
          dedicatedMode === 'pos'
            ? 'pos'
            : dedicatedMode === 'admin'
            ? 'admin'
            : dedicatedMode === 'kds'
            ? 'kds'
            : userRole === 'cashier'
            ? 'pos'
            : 'admin';
        const buildManualPayload = () => ({
          orders,
          products,
          customCategories,
          recipes,
          kdsTickets,
          tables,
          expenses,
          zReports,
          auditLogs,
          suppliers,
          employees,
          wholesaleCustomers,
          drivers,
          deliveryCustomers,
          receiptSettings,
          pairedDevices,
          hubs: collectSectorHubsSnapshot(activeMode),
        });
        const manualPushMeta = {
          session: webSyncSession,
          deviceRole: roleForSync,
          deviceName:
            roleForSync === 'pos'
              ? `كاشير (${cashierName || activeBranch.name})`
              : roleForSync === 'kds'
              ? `شاشة مطبخ (${activeBranch.name})`
              : `لوحة الإدارة (${activeBranch.name})`,
          branchName: activeBranch.name,
          cashierName,
          storeName: receiptSettings.cafeName || 'حِسبة POS',
        };
        let pushed: {
          syncVersion: number;
          updatedAtIso: string;
          connectedDevices: WebSyncDevicePresence[];
        } | null = null;
        const queuedManualReplaceKeys = Array.from(pendingSyncReplaceKeysRef.current);
        try {
          pushed = await pushWebStoreSyncDelta({
            ...manualPushMeta,
            replaceKeys: queuedManualReplaceKeys.length > 0 ? queuedManualReplaceKeys : undefined,
            data: buildManualPayload(),
          });
          queuedManualReplaceKeys.forEach((rk) => pendingSyncReplaceKeysRef.current.delete(rk));
        } catch (err) {
          if (err instanceof SyncVersionConflictError) {
            const localSnapshot = buildManualPayload();
            const mergeLocalWithServer = <T extends { id?: string }>(
              localArr: T[],
              serverArr: unknown,
              tombstoneKey?: SyncCollectionWithTombstone
            ): T[] => {
              if (!Array.isArray(serverArr) || serverArr.length === 0) return localArr;
              const dead = tombstoneKey ? deletedRecordIdsRef.current[tombstoneKey] : undefined;
              const byId = new Map<string, T>();
              for (const item of localArr) {
                if (item && typeof item === 'object' && typeof item.id === 'string') {
                  byId.set(item.id, item);
                }
              }
              for (const item of serverArr as T[]) {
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
              return Array.from(byId.values());
            };
            const mergedManualPayload = {
              ...localSnapshot,
              orders: mergeLocalWithServer(localSnapshot.orders, err.serverData?.orders, 'orders'),
              products: mergeLocalWithServer(
                localSnapshot.products,
                err.serverData?.products,
                'products'
              ),
              customCategories: mergeLocalWithServer(
                localSnapshot.customCategories,
                err.serverData?.customCategories,
                'customCategories'
              ),
              recipes: mergeLocalWithServer(
                localSnapshot.recipes,
                err.serverData?.recipes,
                'recipes'
              ),
              kdsTickets: mergeLocalWithServer(localSnapshot.kdsTickets, err.serverData?.kdsTickets),
              tables: mergeLocalWithServer(localSnapshot.tables, err.serverData?.tables),
              expenses: mergeLocalWithServer(
                localSnapshot.expenses,
                err.serverData?.expenses,
                'expenses'
              ),
              zReports: mergeLocalWithServer(localSnapshot.zReports, err.serverData?.zReports),
              auditLogs: mergeLocalWithServer(localSnapshot.auditLogs, err.serverData?.auditLogs),
              suppliers: mergeLocalWithServer(localSnapshot.suppliers, err.serverData?.suppliers),
              employees: mergeLocalWithServer(localSnapshot.employees, err.serverData?.employees),
              wholesaleCustomers: mergeLocalWithServer(
                localSnapshot.wholesaleCustomers,
                err.serverData?.wholesaleCustomers
              ),
              drivers: mergeLocalWithServer(localSnapshot.drivers, err.serverData?.drivers),
              deliveryCustomers: mergeLocalWithServer(
                localSnapshot.deliveryCustomers,
                err.serverData?.deliveryCustomers
              ),
              pairedDevices: mergeLocalWithServer(
                localSnapshot.pairedDevices,
                err.serverData?.pairedDevices
              ),
              hubs: {
                ...(err.serverData?.hubs && typeof err.serverData.hubs === 'object'
                  ? err.serverData.hubs
                  : {}),
                ...(localSnapshot.hubs && typeof localSnapshot.hubs === 'object'
                  ? localSnapshot.hubs
                  : {}),
              },
            };
            applyRemoteWebSyncState({
              ok: true,
              storeCode: webSyncSession.storeCode,
              sectorKey: webSyncSession.sectorKey,
              storeName: webSyncSession.storeName,
              businessType: webSyncSession.businessType,
              syncVersion: err.serverVersion,
              updatedAtIso: err.updatedAtIso,
              connectedDevices: err.connectedDevices,
              data: mergedManualPayload,
            });
            pushed = await pushWebStoreSyncDelta({
              ...manualPushMeta,
              expectedVersion: err.serverVersion,
              replaceKeys: queuedManualReplaceKeys.length > 0 ? queuedManualReplaceKeys : undefined,
              data: mergedManualPayload,
            }).catch(() => null);
            if (pushed) {
              queuedManualReplaceKeys.forEach((rk) => pendingSyncReplaceKeysRef.current.delete(rk));
            }
          }
        }
        if (pushed) {
          setWebSyncConnected(true);
          setWebConnectedDevices(pushed.connectedDevices || []);
        }
      }

      if (cloudUser) {
        const flushRes = await flushStoreOutboxQueue(cloudUser);
        setPendingOutboxCount(flushRes.remaining);
        await pushWorkspaceToCloud({
          user: cloudUser,
          brandName: receiptSettings.cafeName || 'حِسبة POS',
          branchId: activeBranch.id,
          orders,
          kdsTickets,
          tables,
          products,
          expenses,
          zReports,
          suppliers,
          employees,
          wholesaleCustomers,
          deliveryCustomers,
          drivers,
          pairedDevices,
          hubs: collectSectorHubsSnapshot(activeMode),
          syncSourceRole: userRole === 'cashier' ? 'cashier' : 'admin',
          deletedIds: deletedRecordIdsRef.current,
        });
      }
      setLastCloudSyncIso(new Date().toISOString());
      setLastCloudSyncError(null);
    } catch (syncErr) {
      setLastCloudSyncError(
        syncErr instanceof Error ? syncErr.message : 'تعذر إتمام المزامنة السحابية الآن'
      );
    } finally {
      setTimeout(() => setIsSyncingCloud(false), 350);
    }
  };

  // Auto-sync operational changes to Cloud Firestore when signed in
  React.useEffect(() => {
    if (!cloudUser || isApplyingRemoteUpdateRef.current) return;
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    const timer = setTimeout(() => {
      pushWorkspaceToCloud({
        user: cloudUser,
        brandName: receiptSettings.cafeName || 'حِسبة POS',
        branchId: activeBranch.id,
        orders,
        kdsTickets,
        tables,
        products,
        expenses,
        zReports,
        suppliers,
        employees,
        wholesaleCustomers,
        deliveryCustomers,
        drivers,
        pairedDevices,
        hubs: collectSectorHubsSnapshot(activeMode),
        syncSourceRole: userRole === 'cashier' ? 'cashier' : 'admin',
        deletedIds: deletedRecordIdsRef.current,
      })
        .then(() => {
          setLastCloudSyncIso(new Date().toISOString());
          setLastCloudSyncError(null);
        })
        .catch((err) => {
          setLastCloudSyncError(
            err instanceof Error ? err.message : 'تعذر رفع التحديثات السحابية تلقائياً'
          );
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [
    cloudUser,
    orders,
    kdsTickets,
    tables,
    products,
    expenses,
    zReports,
    suppliers,
    employees,
    wholesaleCustomers,
    deliveryCustomers,
    drivers,
    pairedDevices,
    userRole,
    hubsRevision,
    systemSetup.businessType,
  ]);

  // Audit Log Handler
  const handleAddAuditLog = (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => {
    const newEntry: AuditLogEntry = {
      ...entry,
      branch: entry.branch || activeBranch.name,
      title: entry.title || entry.description || 'حركة رقابية',
      description: entry.description || entry.title || 'حركة رقابية',
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      timestamp: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      }),
    };
    setAuditLogs((prev) => [newEntry, ...prev]);
    pushStoreAuditLogRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      entry: newEntry,
    }).catch(() => {});
  };

  // Petty Cash Drawer Payout Handler
  const handleAddDrawerPayout = (amount: number, reason: string, paidTo?: string, approvedByLabel?: string) => {
    // Cash leaves the drawer here — an expired license must block it exactly like every other
    // money handler (handleEditExpense / handleDeleteExpense already guard at this point).
    if (!requireActivatedLicenseForOperation()) return;
    if (!Number.isFinite(amount) || amount <= 0) return;
    setDrawerPayoutsTotal((prev) => addMoney(prev, amount));
    const nowIso = new Date().toISOString();
    const newExpense: Expense = {
      id: `exp-drawer-${Date.now()}`,
      title: reason.startsWith('نثرية من درج الكاشير:') ? reason : `نثرية من درج الكاشير: ${reason}`,
      category: 'مشتريات طارئة من الدرج',
      amount,
      date: nowIso.split('T')[0],
      createdAtIso: nowIso,
      branch: activeBranch.name,
      paidTo: paidTo || 'مشتريات سريعة للفرع',
      paymentMethod: 'كاش من الدرج',
      vaultId: 'cashier_drawer',
      receiptNumber: `DRW-${Math.floor(1000 + Math.random() * 9000)}`,
      approvedBy: approvedByLabel || 'المدير المناوب (PIN)',
    };
    setExpenses((prev) => [newExpense, ...prev]);
    pushStoreExpenseRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      expense: newExpense,
    }).catch(() => {});
  };

  // Edit / Correct an already-recorded Expense (updates both Management Expenses AND Cashier Drawer balance!)
  const handleEditExpense = (
    expenseId: string,
    newAmount: number,
    newTitle?: string,
    editReason?: string,
    approvedByLabel?: string
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    const targetExp = expenses.find((e) => e.id === expenseId);
    if (!targetExp || isNaN(newAmount) || newAmount <= 0) return;

    const oldAmount = targetExp.amount;
    const diff = subtractMoney(newAmount, oldAmount);
    const isDrawerExp = isDrawerFundedExpense(targetExp);
    const targetBranch = targetExp.branch || activeBranch.name;
    const lastClosedMs = getLastClosedShiftTimestampMs(zReports, targetBranch);
    const expTs = getExpenseTimestampMs(targetExp);
    const isOpenShiftExpense =
      (!targetExp.branch || targetExp.branch === activeBranch.name) &&
      (lastClosedMs <= 0 || (Number.isFinite(expTs) && expTs > lastClosedMs));

    if (isDrawerExp && isOpenShiftExpense && diff !== 0) {
      setDrawerPayoutsTotal((prev) => Math.max(0, addMoney(prev, diff)));
    }

    const resolvedTitle = newTitle?.trim() || targetExp.title;
    const resolvedApprover = approvedByLabel || (userRole === 'admin' ? 'مالك النشاط (الأونر)' : 'مدير الفرع (PIN)');
    const nowTime = new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    const updatedExpense: Expense = {
      ...targetExp,
      title: resolvedTitle,
      amount: newAmount,
      isEdited: true,
      originalAmount: targetExp.originalAmount ?? oldAmount,
      editReason: editReason?.trim() || 'تصحيح خطأ إدخال في مبلغ المصروف',
      lastEditedAt: nowTime,
      approvedBy: resolvedApprover,
    };

    setExpenses((prev) =>
      prev.map((e) => (e.id === expenseId ? updatedExpense : e))
    );
    pushStoreExpenseRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      expense: updatedExpense,
    }).catch(() => {});

    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `تصحيح وتعديل مبلغ مصروف (${resolvedTitle})`,
      description: `تم تعديل المبلغ من ${oldAmount.toFixed(2)} ج.م إلى ${newAmount.toFixed(2)} ج.م (الفرق: ${diff > 0 ? `+${diff.toFixed(2)}` : diff.toFixed(2)} ج.م)`,
      details: isDrawerExp
        ? 'تم تحديث رصيد درج الكاشير وتقرير مصروفات الإدارة آلياً'
        : 'تم تحديث دفتر المصروفات والخزينة آلياً',
      reason: editReason?.trim() || 'تصحيح خطأ كتابي في إدخال مبلغ المصروف',
      cashierName,
      approvedBy: resolvedApprover,
      amountImpact: Math.abs(diff),
    });
  };

  // Delete / Void a mistakenly recorded Expense and restore cash to Drawer / Safe
  const handleDeleteExpense = (
    expenseId: string,
    cancelReason?: string,
    approvedByLabel?: string
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    const targetExp = expenses.find((e) => e.id === expenseId);
    if (!targetExp) return;

    const isDrawerExp = isDrawerFundedExpense(targetExp);
    const targetBranch = targetExp.branch || activeBranch.name;
    const lastClosedMs = getLastClosedShiftTimestampMs(zReports, targetBranch);
    const expTs = getExpenseTimestampMs(targetExp);
    const isOpenShiftExpense =
      (!targetExp.branch || targetExp.branch === activeBranch.name) &&
      (lastClosedMs <= 0 || (Number.isFinite(expTs) && expTs > lastClosedMs));

    if (isDrawerExp && isOpenShiftExpense) {
      setDrawerPayoutsTotal((prev) => Math.max(0, subtractMoney(prev, targetExp.amount)));
    }

    const resolvedApprover = approvedByLabel || (userRole === 'admin' ? 'مالك النشاط (الأونر)' : 'مدير الفرع (PIN)');

    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
    recordSyncDeletion('expenses', [expenseId]);

    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `إلغاء مصروف بالخطأ واسترداد مبلغه (${targetExp.title})`,
      description: `تم إلغاء المصروف واسترداد مبلغ ${targetExp.amount.toFixed(2)} ج.م إلى ${isDrawerExp ? 'درج الكاشير' : 'الخزينة'}`,
      details: `المبلغ المسترد: ${targetExp.amount.toFixed(2)} ج.م`,
      reason: cancelReason?.trim() || 'إدخال مصروف بالخطأ / إلغاء عملية الشراء',
      cashierName,
      approvedBy: resolvedApprover,
      amountImpact: targetExp.amount,
    });
  };

  // Login Screen Handlers
  const handleLoginAsOwner = () => {
    const ownerName = 'مالك النشاط (الإدارة)';
    setUserRole('admin');
    setCashierName(ownerName);
    setActiveTab('dashboard');
    openShiftSession({
      cashierName: ownerName,
      role: 'admin',
      branchName: activeBranch.name,
      openingCash: openingFloat,
      existingReports: zReports,
    });
    setIsPosSessionArmed(false);
    setIsPosSessionUnlocked(true);
    setIsAuthenticated(true);
  };

  const recordCashierClockIn = (loggedName: string) => {
    const nowTimeStr = new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    setEmployees((prev) =>
      prev.map((emp) => {
        if (
          emp.name.trim() === loggedName.trim() ||
          loggedName.includes(emp.name.trim())
        ) {
          return {
            ...emp,
            attendanceStatus: 'present',
            checkInTime: emp.checkInTime || nowTimeStr,
          };
        }
        return emp;
      })
    );
    setPairedDevices((prev) =>
      prev.map((d) =>
        d.deviceType === 'cashier_pos' && d.branchId === activeBranch.id
          ? {
              ...d,
              isOnline: true,
              lastSyncIso: new Date().toISOString(),
              activeCashierName: loggedName,
            }
          : d
      )
    );
  };

  const handleLoginAsCashier = (
    selectedName: string,
    floatAmount: number,
    selectedBranch: Branch
  ) => {
    setUserRole('cashier');
    setCashierName(selectedName);
    setOpeningFloat(floatAmount);
    setActiveBranch(selectedBranch);
    setActiveTab('pos');
    setIsTemporaryBreakLock(false);
    setLastClosedShiftMessage(null);
    recordCashierClockIn(selectedName);
    openShiftSession({
      cashierName: selectedName,
      role: 'cashier',
      branchName: selectedBranch.name,
      openingCash: floatAmount,
      existingReports: zReports,
    });
    setIsPosSessionArmed(true);
    setIsPosSessionUnlocked(true);
    setIsAuthenticated(true);
  };

  const handleUnifiedLoginSuccess = (params: {
    role: UserRole;
    cashierName: string;
    openingFloat: number;
    targetTab?: 'pos' | 'dashboard' | 'kds' | 'reports';
  }) => {
    let enforcedRole: UserRole = params.role;
    let enforcedTab: ActiveTab =
      params.targetTab || (params.role === 'admin' ? 'dashboard' : params.role === 'accountant' ? 'reports' : 'pos');

    if (dedicatedMode === 'pos') {
      enforcedRole = params.role;
      enforcedTab = 'pos';
      try {
        localStorage.setItem('hisba_session_role_v1', enforcedRole === 'cashier' ? 'cashier' : enforcedRole);
      } catch (_e) {}
    } else if (dedicatedMode === 'kds') {
      enforcedRole = params.role;
      enforcedTab = 'kds';
      try {
        localStorage.setItem('hisba_session_role_v1', enforcedRole === 'cashier' ? 'cashier' : enforcedRole);
      } catch (_e) {}
    } else if (dedicatedMode === 'admin') {
      enforcedRole = params.role === 'manager' ? 'manager' : 'admin';
      enforcedTab = params.targetTab === 'reports' ? 'reports' : 'dashboard';
      try {
        localStorage.setItem('hisba_session_role_v1', enforcedRole);
      } catch (_e) {}
    } else if (params.role === 'admin') {
      enforcedRole = 'admin';
      enforcedTab = 'dashboard';
      try {
        localStorage.setItem('hisba_session_role_v1', 'admin');
        localStorage.removeItem('hisba_dedicated_app_mode_v1');
        const url = new URL(window.location.href);
        if (url.searchParams.get('app') === 'pos') {
          url.searchParams.delete('app');
          window.history.replaceState({}, '', url.toString());
        }
      } catch (_e) {}
      setDedicatedMode(null);
    } else if (params.role === 'manager') {
      enforcedRole = 'manager';
      enforcedTab = params.targetTab || 'dashboard';
      try {
        localStorage.setItem('hisba_session_role_v1', 'manager');
        localStorage.removeItem('hisba_dedicated_app_mode_v1');
      } catch (_e) {}
      setDedicatedMode(null);
    } else {
      try {
        localStorage.setItem('hisba_session_role_v1', 'cashier');
      } catch (_e) {}
    }

    setUserRole(enforcedRole);
    setCashierName(params.cashierName);
    setOpeningFloat(params.openingFloat);
    setActiveTab(enforcedTab);
    setIsTemporaryBreakLock(false);
    setLastClosedShiftMessage(null);
    if (enforcedRole === 'cashier') {
      recordCashierClockIn(params.cashierName);
    }
    openShiftSession({
      cashierName: params.cashierName,
      role: enforcedRole,
      branchName: activeBranch.name,
      openingCash: params.openingFloat,
      existingReports: zReports,
    });
    setIsPosSessionArmed(enforcedRole === 'cashier');
    setIsPosSessionUnlocked(true);
    setIsAuthenticated(true);
    // SECURITY (audit C-03/S-03): the role that opens the session must come from the PIN the
    // operator actually typed (LoginScreen verifies it). Nothing that merely rides along in the
    // URL — `?role=admin`, `?app=admin`, a shared link — may widen it, and a request for a HIGHER
    // privilege than was authenticated is refused by dropping back to the cashier scope.
    const roleRank: Record<string, number> = {
      cashier: 0,
      kds: 1,
      accountant: 2,
      manager: 3,
      admin: 4,
    };
    const urlParams = new URLSearchParams(window.location.search);
    const claimedUrlRole = urlParams.get('role');
    const rankOf = (role: string | null | undefined) =>
      role && role in roleRank ? roleRank[role] : -1;
    if (
      claimedUrlRole &&
      claimedUrlRole !== enforcedRole &&
      rankOf(claimedUrlRole) > rankOf(enforcedRole) &&
      enforcedRole !== 'admin' &&
      enforcedRole !== 'manager'
    ) {
      const narrowedRole: UserRole = 'cashier';
      enforcedRole = narrowedRole;
      handleAddAuditLog({
        actionType: 'post_print_edit',
        title: 'محاولة توسيع صلاحيات عبر رابط التشغيل',
        description: `الرابط طلب صلاحية (${claimedUrlRole}) أعلى من الصلاحية المُتحقَّق منها (${params.role}) — تم قصر الجلسة على (${narrowedRole}).`,
        cashierName: params.cashierName || 'غير معروف',
        approvedBy: 'حماية الصلاحيات (تلقائي)',
        reason: 'رابط تشغيل لا يمنح صلاحيات',
        amountImpact: 0,
      });
    }
  };

  // POS Session Lock verification — mirrors the LoginScreen credential acceptance rules exactly:
  // the matched employee's own password (or the shared cashier PIN when none is set), the manager
  // PIN only for an actual manager session, and the Owner PIN as a universal override. So every PIN
  // that opens a shift also opens this lock, and nothing weaker than the login screen is accepted.
  const verifyPosSessionPin = (enteredPin: string): boolean => {
    const clean = String(enteredPin || '').trim();
    if (!clean) return false;

    const matchedEmployee = employees.find(
      (emp) =>
        emp.name.trim().toLowerCase() === cashierName.trim().toLowerCase() ||
        cashierName.trim().includes(emp.name.trim())
    );

    if (matchedEmployee) {
      const hasCustomEmpPass = Boolean(matchedEmployee.password && matchedEmployee.password.trim());
      const isEmpPassValid = hasCustomEmpPass
        ? verifyPinInput(clean, matchedEmployee.password, 'cashier')
        : verifyPinInput(clean, cashierPin, 'cashier');
      if (isEmpPassValid) return true;
    }

    // Shared cashier PIN stays a fallback exactly like LoginScreen step 4, employee has a custom
    // password or not, so the PIN that just opened the shift also opens this lock.
    if (verifyPinInput(clean, cashierPin, 'cashier')) return true;

    if (userRole === 'manager' && verifyPinInput(clean, managerPin, 'manager')) return true;
    return verifyPinInput(clean, adminPin, 'admin');
  };

  // Cashier Temporary Break Lock (صلاة / أكل / حمام) — keeps shift open!
  const handleTemporaryBreakLock = () => {
    setIsTemporaryBreakLock(true);
    setIsAuthenticated(false);
  };

  // Cashier Final Irreversible Shift Logout
  const handleFinalCashierShiftLogout = () => {
    setIsTemporaryBreakLock(false);
    setLastClosedShiftMessage(
      `تم تقفيل الوردية للكاشير (${cashierName}) وتسليم الإيراد بنجاح.`
    );
    setIsPosSessionUnlocked(false);
    setIsAuthenticated(false);
  };

  const handleLogoutToLoginScreen = () => {
    try {
      localStorage.removeItem('hisba_session_role_v1');
    } catch (_e) {}
    setIsTemporaryBreakLock(false);
    setIsPosSessionUnlocked(false);
    setIsAuthenticated(false);
  };

  // Role switching inside app
  const handleOpenAdminLogin = () => {
    if (userRole === 'admin') {
      setActiveTab('dashboard');
      return;
    }
    setIsAdminPinModalOpen(true);
  };

  const handleAdminLoginSuccess = () => {
    setUserRole('admin');
    setActiveTab('dashboard');
    setIsPosSessionArmed(false);
    setIsPosSessionUnlocked(true);
    try {
      localStorage.setItem('hisba_session_role_v1', 'admin');
      localStorage.removeItem('hisba_dedicated_app_mode_v1');
      const url = new URL(window.location.href);
      if (url.searchParams.get('app') === 'pos') {
        url.searchParams.delete('app');
        window.history.replaceState({}, '', url.toString());
      }
    } catch (_e) {}
    setDedicatedMode(null);
  };

  const handleSwitchToCashier = () => {
    setActiveTab('pos');
  };

  // Commercial Preview Guard: Blocks real transactions (checkout, shift close, stock/financial writes) until a valid License Key is activated
  // Order Handlers
  const handleOrderCompleted = (
    newOrder: Order,
    precommittedProducts?: Product[]
  ): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    const existingOrder = orders.find((o) => o.orderNumber === newOrder.orderNumber);

    const orderWithPrintCount: Order = {
      ...newOrder,
      id: existingOrder ? existingOrder.id : newOrder.id,
      createdAtIso: newOrder.createdAtIso || existingOrder?.createdAtIso || new Date().toISOString(),
      printCount: existingOrder ? (existingOrder.printCount || 1) + 1 : 1,
      isEditedAfterPrint: Boolean(existingOrder),
    };

    // Enforce credit limit & match credit customer strictly before mutating state
    const isCreditSale =
      newOrder.paymentMethod === 'credit' || existingOrder?.paymentMethod === 'credit';
    const prevDebtAmount =
      existingOrder?.paymentMethod === 'credit' ? existingOrder.creditDueAmount || 0 : 0;
    const nextDebtAmount =
      newOrder.paymentMethod === 'credit' ? newOrder.creditDueAmount || 0 : 0;
    const debtDelta = subtractMoney(nextDebtAmount, prevDebtAmount);
    const totalDelta = existingOrder
      ? subtractMoney(newOrder.total, existingOrder.total)
      : newOrder.total;

    const cleanCustName = (newOrder.customerName || 'عميل آجل').trim();
    const cleanCustPhone = (newOrder.customerPhone || '').trim();
    const hasValidPhone = Boolean(cleanCustPhone && cleanCustPhone !== 'بدون هاتف');

    const findMatchingCreditCustomerIdx = (list: WholesaleCustomer[]) => {
      if (hasValidPhone) {
        const phoneIdx = list.findIndex((c) => (c.phone || '').trim() === cleanCustPhone);
        if (phoneIdx > -1) return phoneIdx;
      }
      return list.findIndex(
        (c) =>
          c.businessName.toLowerCase() === cleanCustName.toLowerCase() &&
          (!hasValidPhone || !c.phone || c.phone === 'بدون هاتف')
      );
    };

    if (isCreditSale && debtDelta > 0) {
      const existingCustIdx = findMatchingCreditCustomerIdx(wholesaleCustomers);
      if (existingCustIdx > -1) {
        const cust = wholesaleCustomers[existingCustIdx];
        const projectedBalance = addMoney(cust.balanceDue, debtDelta);
        if (cust.creditLimit > 0 && projectedBalance > cust.creditLimit) {
          return {
            ok: false,
            errorMessage: `تم رفض البيع الآجل: يتجاوز الحد الائتماني للعميل (${cust.businessName}) البالغ ${cust.creditLimit.toFixed(
              2
            )} ج.م.`,
          };
        }
      } else if (nextDebtAmount > 10000) {
        return {
          ok: false,
          errorMessage: 'قيمة الآجل لعميل غير مسجل تتجاوز الحد الافتراضي (10,000 ج.م). أضف العميل من قائمة الآجل أولاً.',
        };
      }
    }

    if (precommittedProducts) {
      // The sale was committed inside PosView against the list it rendered with, which can be older
      // than the list in state (another sale may have landed in between). Publish THIS sale's stock
      // movements onto the latest list instead of replacing it with that older copy.
      const saleMovements = extractOrderStockMovements(
        precommittedProducts,
        orderWithPrintCount.orderNumber
      );
      const publishedProducts =
        saleMovements.length > 0
          ? applyStockMovementsToLatest(productsRef.current, saleMovements)
          : precommittedProducts;
      productsRef.current = publishedProducts;
      setProducts(publishedProducts);
      persistProductsSafely(publishedProducts);
    } else {
      const stockCommit = commitOrderStockDeduction({
        products: productsRef.current,
        recipes,
        order: orderWithPrintCount,
        existingOrder: existingOrder || null,
        branchId: activeBranch.id,
        transactionKey: existingOrder
          ? `edit:${orderWithPrintCount.orderNumber}:${Date.now()}`
          : `sale:${orderWithPrintCount.orderNumber}`,
      });

      if (!stockCommit.ok) {
        productsRef.current = rollbackStockSnapshot(stockCommit.previousSnapshot);
        setProducts(productsRef.current);
        return {
          ok: false,
          errorMessage: stockCommit.errorMessage || 'تعذر خصم المخزون — تم التراجع عن العملية.',
        };
      }

      if (!stockCommit.alreadyCommitted) {
        productsRef.current = stockCommit.nextProducts;
        setProducts(stockCommit.nextProducts);
        persistProductsSafely(stockCommit.nextProducts);
      }
    }

    if (existingOrder) {
      setOrders((prev) =>
        prev.map((o) => (o.orderNumber === newOrder.orderNumber ? orderWithPrintCount : o))
      );
    } else {
      setOrders((prev) => [orderWithPrintCount, ...prev]);
    }

    if (isCreditSale && (debtDelta !== 0 || totalDelta !== 0)) {
      const todayIsoDate = new Date().toISOString().split('T')[0];
      let targetCustomerIdForLedger = '';

      setWholesaleCustomers((prev) => {
        const matchIdx = findMatchingCreditCustomerIdx(prev);
        if (matchIdx > -1) {
          targetCustomerIdForLedger = prev[matchIdx].id;
          return prev.map((c, idx) =>
            idx === matchIdx
              ? {
                  ...c,
                  balanceDue: addMoney(c.balanceDue, debtDelta),
                  totalPurchased: addMoney(c.totalPurchased || 0, totalDelta),
                  lastOrderDate: todayIsoDate,
                }
              : c
          );
        }
        const newCreditCustomerId = `ws-pos-${Date.now()}`;
        targetCustomerIdForLedger = newCreditCustomerId;
        const newCreditCustomer: WholesaleCustomer = {
          id: newCreditCustomerId,
          businessName: cleanCustName,
          contactPerson: cleanCustName,
          phone: cleanCustPhone || 'بدون هاتف',
          address: 'عميل آجل من نقطة البيع (الكاشير)',
          balanceDue: Math.max(0, nextDebtAmount),
          creditLimit: 10000,
          totalPurchased: newOrder.total,
          discountRate: 0,
          lastOrderDate: todayIsoDate,
        };
        return [newCreditCustomer, ...prev];
      });

      if (debtDelta > 0) {
        try {
          const existingLedger = readSectorScopedHubState<Array<Record<string, unknown>>>(
            'hisba_wholesale_ledger_v1',
            systemSetup.businessType,
            [],
            systemSetup.salonGenderMode
          );
          const ledgerEntry = {
            id: `wled-pos-${Date.now()}`,
            customerId: targetCustomerIdForLedger || cleanCustPhone || cleanCustName,
            date: todayIsoDate,
            refNumber: orderWithPrintCount.orderNumber,
            type: 'invoice',
            description: `فاتورة كاشير آجل (${orderWithPrintCount.orderNumber})`,
            debit: debtDelta,
            credit: 0,
          };
          writeSectorScopedHubState(
            'hisba_wholesale_ledger_v1',
            systemSetup.businessType,
            [ledgerEntry, ...(Array.isArray(existingLedger) ? existingLedger : [])],
            systemSetup.salonGenderMode
          );
        } catch {}
      }
    }

    // If delivery order, automatically save/update customer in Delivery Customers CRM
    if (newOrder.orderType === 'delivery') {
      const custPhone = (
        newOrder.customerPhone ||
        newOrder.deliveryDetails?.customerPhone ||
        ''
      ).trim();
      const custName = (newOrder.customerName || 'عميل دليفري').trim();
      const custAddress = (
        newOrder.deliveryDetails?.customerAddress || ''
      ).trim();
      const delivFee = newOrder.deliveryDetails?.deliveryFee ?? 0;

      if (custPhone) {
        setDeliveryCustomers((prev) => {
          const existingIdx = prev.findIndex(
            (c) => c.phone === custPhone || c.altPhone === custPhone
          );
          if (existingIdx > -1) {
            return prev.map((c, idx) =>
              idx === existingIdx
                ? {
                    ...c,
                    name: custName || c.name,
                    address: custAddress || c.address,
                    defaultDeliveryFee: delivFee,
                    ordersCount: existingOrder ? c.ordersCount : c.ordersCount + 1,
                    totalSpent: existingOrder
                      ? c.totalSpent
                      : addMoney(c.totalSpent, newOrder.total),
                    lastOrderDate: new Date().toISOString().split('T')[0],
                    lastOrderItems: newOrder.items,
                  }
                : c
            );
          }
          const newDeliveryCust: DeliveryCustomer = {
            id: `dc-auto-${Date.now()}`,
            name: custName,
            phone: custPhone,
            address: custAddress || 'عنوان دليفري مسجل من الكاشير',
            defaultDeliveryFee: delivFee,
            ordersCount: 1,
            totalSpent: newOrder.total,
            lastOrderDate: new Date().toISOString().split('T')[0],
            lastOrderItems: newOrder.items,
          };
          return [newDeliveryCust, ...prev];
        });
      }
    }

    // If delivery order, update driver's active and financial record ONLY IF it is an in-house local driver delivery (not an external aggregator platform)
    const isExternalAggregator =
      Boolean(newOrder.aggregatorPlatform && newOrder.aggregatorPlatform !== 'direct');

    if (
      !existingOrder &&
      newOrder.orderType === 'delivery' &&
      newOrder.deliveryDetails?.driverId &&
      !isExternalAggregator
    ) {
      const driverId = newOrder.deliveryDetails.driverId;
      const commission = newOrder.deliveryDetails.driverCommission || 0;
      const driverCashCollectedThisOrder =
        newOrder.paymentMethod === 'cash'
          ? newOrder.total
          : newOrder.paymentMethod === 'split'
          ? newOrder.splitCashAmount || 0
          : newOrder.paymentMethod === 'credit'
          ? newOrder.paidAmount || 0
          : 0;
      setDrivers((prev) =>
        prev.map((d) => {
          if (d.id === driverId) {
            const newCollected = addMoney(
              d.totalCollectedCashToday,
              driverCashCollectedThisOrder
            );
            const newCommission = addMoney(d.earnedCommissionToday, commission);
            return {
              ...d,
              completedOrdersToday: d.completedOrdersToday + 1,
              totalCollectedCashToday: newCollected,
              earnedCommissionToday: newCommission,
              storeDueAmountToday: subtractMoney(newCollected, newCommission),
            };
          }
          return d;
        })
      );
    }

    // If dine-in order, free the table if it was previously occupied
    if (newOrder.orderType === 'dine_in' && newOrder.tableNumber) {
      setTables((prev) =>
        prev.map((t) =>
          t.tableNumber === newOrder.tableNumber
            ? {
                ...t,
                status: 'available',
                activeOrder: undefined,
                elapsedMinutes: 0,
              }
            : t
        )
      );
    }

    // Automatically send or update ticket on live KDS Screen
    const kdsNowIso = new Date().toISOString();
    const mappedKdsItems = newOrder.items.map((i) => ({
      name: getCartItemDisplayTitle(i),
      quantity: i.quantity,
      category: i.product.category,
      grind: i.selectedGrind,
      modifiersText: i.selectedModifiers?.map((m) => m.optionName).join('، ') || undefined,
      notes: i.notes,
    }));
    const resolvedKdsCustomerName =
      newOrder.orderType === 'dine_in' && newOrder.tableNumber
        ? `طاولة ${newOrder.tableNumber}${newOrder.customerName ? ` (${newOrder.customerName})` : ''}`
        : newOrder.customerName;
    const resolvedKdsBranch =
      newOrder.deliveryDetails?.targetBranchName || newOrder.branch || activeBranch.name;

    setKdsTickets((prev) => {
      const existingTicketIdx = prev.findIndex((tk) => tk.orderNumber === newOrder.orderNumber);
      if (existingTicketIdx > -1) {
        if (!existingOrder) return prev;
        return prev.map((tk, idx) =>
          idx === existingTicketIdx
            ? {
                ...tk,
                branch: resolvedKdsBranch,
                customerName: resolvedKdsCustomerName,
                items: mappedKdsItems,
              }
            : tk
        );
      }
      const newKdsTicket: KdsTicket = {
        id: `kds-${Date.now()}`,
        orderNumber: newOrder.orderNumber,
        branch: resolvedKdsBranch,
        customerName: resolvedKdsCustomerName,
        timestamp: 'الآن',
        createdAtIso: kdsNowIso,
        elapsedMinutes: 0,
        status: 'new',
        items: mappedKdsItems,
      };
      return [newKdsTicket, ...prev];
    });

    // Real-time cloud event & offline-first outbox push
    pushStoreOrderRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      order: {
        ...orderWithPrintCount,
        createdAtIso: orderWithPrintCount.createdAtIso || new Date().toISOString(),
      },
    }).catch(() => {});

    // Auto-enqueue to Live E-Invoicing Queue (ZATCA Phase 2 / ETA Egypt) non-blockingly
    try {
      const einvMode = systemSetup.businessType || 'restaurant_cafe';
      const einvCfg = readEInvoiceConfig(
        einvMode,
        systemSetup.salonGenderMode,
        receiptSettings
      );
      if (einvCfg.autoSignOnInvoice) {
        const existingQueue = readEInvoiceQueue(
          einvMode,
          systemSetup.salonGenderMode
        );
        void buildEInvoiceQueueItem({
          order: orderWithPrintCount,
          settings: receiptSettings,
          existingQueue,
          config: einvCfg,
        }).then((qItem) => {
          const latest = readEInvoiceQueue(
            einvMode,
            systemSetup.salonGenderMode
          );
          if (!latest.some((x) => x.orderId === qItem.orderId && !x.isCreditNote)) {
            writeEInvoiceQueue(
              einvMode,
              [qItem, ...latest].slice(0, 500),
              systemSetup.salonGenderMode
            );
          }
        });
      }
    } catch (_einvErr) {}

    // Direct / Instant Checkout Printing without blocking cashier flow
    dispatchOrderAutoPrint(orderWithPrintCount);
    return { ok: true };
  };

  const dispatchOrderAutoPrint = (targetOrder: Order) => {
    const includeKitchenSlip = shouldIncludeKitchenSlip(
      systemSetup.businessType,
      systemSetup.kitchenWorkflow
    );
    const skipPreview = systemSetup.instantPrintSkipPreview !== false;

    if (systemSetup.autoPrintOnCheckout === false) {
      if (!skipPreview) {
        setReceiptOrder(targetOrder);
      }
      return;
    }

    const printerCfg = getSavedPrinterConfig();
    const canTryDirectEscPos =
      hasActiveDirectHardware() ||
      (printerCfg.mode === 'network_ip' && getDirectPrinterStatus().connected);

    if (canTryDirectEscPos) {
      printOrderDirectEscPos(
        targetOrder,
        receiptSettings,
        currency,
        false,
        includeKitchenSlip,
        'both'
      )
        .then((res) => {
          if (res.handledDirectly) {
            if (skipPreview) {
              setLastPrintToast({
                order: targetOrder,
                message: res.message,
                directPrinted: true,
              });
            } else {
              setReceiptOrder(targetOrder);
            }
          } else if (skipPreview) {
            const cleanOutcome = printOrderViaCleanIframe(
              targetOrder,
              receiptSettings,
              currency,
              undefined,
              includeKitchenSlip,
              'both'
            );
            setLastPrintToast({
              order: targetOrder,
              message: includeKitchenSlip
                ? `تم إرسال فاتورة العميل + بون المطبخ للطباعة (${targetOrder.orderNumber})`
                : `تم إرسال فاتورة ${targetOrder.orderNumber} للطباعة الفورية`,
              directPrinted: cleanOutcome.mode === 'electron',
              pendingKitchenHtml: cleanOutcome.pendingKitchenHtml,
            });
          } else {
            setReceiptOrder(targetOrder);
          }
        })
        .catch(() => {
          if (skipPreview) {
            const cleanOutcome = printOrderViaCleanIframe(
              targetOrder,
              receiptSettings,
              currency,
              undefined,
              includeKitchenSlip,
              'both'
            );
            setLastPrintToast({
              order: targetOrder,
              message: includeKitchenSlip
                ? `تم إرسال فاتورة العميل + بون المطبخ للطباعة (${targetOrder.orderNumber})`
                : `تم إرسال فاتورة ${targetOrder.orderNumber} للطباعة الفورية`,
              directPrinted: cleanOutcome.mode === 'electron',
              pendingKitchenHtml: cleanOutcome.pendingKitchenHtml,
            });
          } else {
            setReceiptOrder(targetOrder);
          }
        });
      return;
    }

    if (skipPreview) {
      const cleanOutcome = printOrderViaCleanIframe(
        targetOrder,
        receiptSettings,
        currency,
        undefined,
        includeKitchenSlip,
        'both'
      );
      setLastPrintToast({
        order: targetOrder,
        message: includeKitchenSlip
          ? cleanOutcome.mode === 'electron'
            ? `تمت طباعة فاتورة العميل وبون المطبخ منفصلين (${targetOrder.orderNumber})`
            : `تم إرسال فاتورة العميل أولاً، وسيُرسل بون المطبخ منفصلاً بعد الطباعة (${targetOrder.orderNumber})`
          : `تم إرسال فاتورة ${targetOrder.orderNumber} للطباعة الفورية`,
        directPrinted: cleanOutcome.mode === 'electron',
        pendingKitchenHtml: cleanOutcome.pendingKitchenHtml,
      });
    } else {
      setReceiptOrder(targetOrder);
    }
  };

  // Reprint Receipt with Copy Counter & Audit Log
  const handleReprintOrder = (order: Order) => {
    const newPrintCount = (order.printCount || 1) + 1;
    const updatedOrder: Order = {
      ...order,
      printCount: newPrintCount,
    };
    setOrders((prev) =>
      prev.map((o) => (o.id === order.id ? updatedOrder : o))
    );
    setReceiptOrder(updatedOrder);

    handleAddAuditLog({
      actionType: 'reprint_receipt',
      title: `إعادة طباعة بون الفاتورة ${order.orderNumber} (نسخة مكررة رقم ${newPrintCount})`,
      description: `إعادة طباعة بون الفاتورة ${order.orderNumber} (نسخة مكررة رقم ${newPrintCount})`,
      cashierName,
      approvedBy:
        userRole === 'admin' ? 'الأونر (المدير العام)' : 'تنبيه رقابي تلقائي',
      orderNumber: order.orderNumber,
      amountImpact: order.total,
    });
  };

  // Manager Override to Refund/Cancel or Reopen a Printed Order
  const [reopenedOrderForPos, setReopenedOrderForPos] = useState<Order | null>(null);
  const [scannedProductForPos, setScannedProductForPos] = useState<Product | null>(null);
  const [selectedTableForPos, setSelectedTableForPos] = useState<CafeTable | null>(null);
  const [selectedDeliveryCustomerForPos, setSelectedDeliveryCustomerForPos] = useState<{
    customer: DeliveryCustomer;
    repeatLastOrder?: boolean;
    targetBranchName?: string;
  } | null>(null);
  const [kdsReadyBannerTicket, setKdsReadyBannerTicket] = useState<KdsTicket | null>(null);
  const [tableActionError, setTableActionError] = useState<string | null>(null);

  const handleSaveDeliveryCustomer = (customer: DeliveryCustomer) => {
    setDeliveryCustomers((prev) => {
      const idx = prev.findIndex(
        (c) => c.id === customer.id || c.phone === customer.phone
      );
      if (idx > -1) {
        return prev.map((c, i) => (i === idx ? customer : c));
      }
      return [customer, ...prev];
    });
  };

  const handleImportDeliveryCustomers = (imported: DeliveryCustomer[]) => {
    setDeliveryCustomers((prev) => {
      const map = new Map<string, DeliveryCustomer>();
      prev.forEach((c) => map.set(c.phone, c));
      imported.forEach((c) => {
        if (c.phone) {
          const existing = map.get(c.phone);
          map.set(c.phone, existing ? { ...existing, ...c, id: existing.id } : c);
        }
      });
      return Array.from(map.values());
    });
  };

  const handleStartOrderForDeliveryCustomer = (
    customer: DeliveryCustomer,
    repeatLastOrder?: boolean,
    targetBranchName?: string
  ) => {
    setSelectedDeliveryCustomerForPos({
      customer,
      repeatLastOrder,
      targetBranchName,
    });
    setActiveTab('pos');
  };

  const handleRecordWasteStock = (product: Product, quantity: number) => {
    setProducts((prev) => {
      const next = deductProductStock(prev, product.id, quantity, activeBranch.id);
      persistProductsSafely(next);
      return next;
    });
  };

  const computeBomUnitCogs = (targetProduct: Product): number => {
    const itemNameLower = (targetProduct.nameEg || targetProduct.nameAr || '').trim().toLowerCase();
    const matchedRecipe = recipes.find(
      (r) =>
        (r.productId && r.productId === targetProduct.id) ||
        (itemNameLower && r.productName.trim().toLowerCase() === itemNameLower)
    );
    if (!matchedRecipe) return 0;

    let bomCost = 0;
    for (const ingredient of matchedRecipe.ingredients) {
      const ingNameLower = (ingredient.name || '').trim().toLowerCase();
      const rawProduct = ingredient.inventoryProductId
        ? products.find((p) => p.id === ingredient.inventoryProductId)
        : products.find(
            (p) =>
              p.id !== targetProduct.id &&
              ((p.nameEg || '').trim().toLowerCase() === ingNameLower ||
                (p.nameAr || '').trim().toLowerCase() === ingNameLower)
          );
      if (rawProduct && rawProduct.cost > 0) {
        const ingU = String(ingredient.unit || '').trim().toLowerCase();
        const rawU = String(rawProduct.unit || '').trim().toLowerCase();
        const factor =
          (ingU === 'جرام' || ingU === 'جم' || ingU === 'g' || ingU === 'gm' || ingU === 'gram') &&
          (rawU.includes('كيلو') || rawU.includes('كجم') || rawU === 'kg' || rawU === 'kilo')
            ? 0.001
            : (ingU === 'مل' || ingU === 'مللي' || ingU === 'ml') &&
              (rawU.includes('لتر') || rawU === 'l' || rawU === 'ltr' || rawU === 'liter')
            ? 0.001
            : 1;
        bomCost = addMoney(bomCost, multiplyMoney(rawProduct.cost, Math.max(0, ingredient.amount) * factor));
      }
    }
    return bomCost > 0 ? bomCost : Math.max(0, matchedRecipe.totalCost || 0);
  };

  const resolveOrderLineUnitCost = (
    order: Order,
    lineProduct: Product,
    lineIndex?: number
  ): number => {
    const matchedItem =
      lineIndex !== undefined && order.items[lineIndex]
        ? order.items[lineIndex]
        : order.items.find((item) => item.product.id === lineProduct.id);
    const directCost = getOrderItemUnitCost({
      product: lineProduct,
      quantity: 1,
      selectedVariantId: matchedItem?.selectedVariantId,
    });
    if (directCost > 0) return directCost;
    return computeBomUnitCogs(lineProduct);
  };

  const handleApplyPartialRefundRestock = (params: {
    order: Order;
    returnedLines: { product: Product; quantity: number; lineIndex?: number }[];
    restock: boolean;
    refundReason: string;
    totalRefundAmount: number;
    refundMode?: 'cash' | 'store_credit';
    refundTender?: 'original_tender' | 'cash_drawer';
  }): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    const latestOrder = orders.find((o) => o.id === params.order.id) || params.order;
    const deliveryFee = Math.max(0, latestOrder.deliveryDetails?.deliveryFee || 0);
    const refundableOrderTotal = Math.max(0, subtractMoney(latestOrder.total || 0, deliveryFee));
    const maxRemainingMoney = Math.max(
      0,
      subtractMoney(refundableOrderTotal, latestOrder.partialRefundAmount || 0)
    );
    if (params.totalRefundAmount > maxRemainingMoney + 0.01) {
      return {
        ok: false,
        errorMessage: `قيمة الاسترداد المطلوبة (${params.totalRefundAmount.toFixed(
          2
        )} ج.م) تتجاوز الرصيد المتبقي القابل للاسترداد على الفاتورة (${maxRemainingMoney.toFixed(
          2
        )} ج.م).`,
      };
    }

    const prevReturnedMap = latestOrder.partialReturnedQuantities || {};
    const nextReturnedMap: Record<string, number> = { ...prevReturnedMap };

    for (const line of params.returnedLines) {
      if (line.quantity <= 0) continue;
      const resolvedIdx =
        line.lineIndex !== undefined
          ? line.lineIndex
          : latestOrder.items.findIndex((it) => it.product.id === line.product.id);
      if (resolvedIdx < 0 || !latestOrder.items[resolvedIdx]) {
        return { ok: false, errorMessage: 'تعذر مطابقة الصنف المرتجع مع بنود الفاتورة الأصلية.' };
      }
      const key = String(resolvedIdx);
      const alreadyReturned = Math.max(0, prevReturnedMap[key] || 0);
      const maxAllowed = Math.max(0, latestOrder.items[resolvedIdx].quantity - alreadyReturned);
      if (line.quantity > maxAllowed + 0.0001) {
        return {
          ok: false,
          errorMessage: `الكمية المطلوب استرجاعها للصنف "${line.product.nameEg}" (${line.quantity}) تتجاوز المتبقي المتاح (${maxAllowed}).`,
        };
      }
      nextReturnedMap[key] = roundQuantity(alreadyReturned + line.quantity);
    }

    if (params.restock) {
      const refundItems: CartItem[] = params.returnedLines.map((line) => ({
        product: line.product,
        quantity: line.quantity,
      }));
      const stockRes = restoreStockFromRefund({
        products,
        recipes,
        items: refundItems,
        restockToInventory: true,
        branchId: latestOrder.branchId || activeBranch.id,
      });
      if (!stockRes.ok) {
        return { ok: false, errorMessage: stockRes.errorMessage || 'تعذر استرداد المخزون.' };
      }
      setProducts(stockRes.nextProducts);
      persistProductsSafely(stockRes.nextProducts);
    }
    const nowIso = new Date().toISOString();
    const returnedCogs = params.restock
      ? sumMoney(
          params.returnedLines.map((line) =>
            multiplyMoney(
              resolveOrderLineUnitCost(latestOrder, line.product, line.lineIndex),
              line.quantity
            )
          )
        )
      : 0;

    if (params.refundMode === 'store_credit') {
      // A store-credit return is still a return: it must consume the refundable balance
      // (`partialRefundAmount`), otherwise the same items could be returned again for cash —
      // previously this branch returned early and never recorded the amount at all.
      const storeCreditRefundAmount = Math.max(0, roundMoney(params.totalRefundAmount));
      if (storeCreditRefundAmount > maxRemainingMoney + 0.01) {
        return {
          ok: false,
          errorMessage: `قيمة الاسترداد المطلوبة (${storeCreditRefundAmount.toFixed(
            2
          )} ج.م) تتجاوز الرصيد المتبقي القابل للاسترداد على الفاتورة (${maxRemainingMoney.toFixed(
            2
          )} ج.م).`,
        };
      }
      const updatedStoreCreditOrder: Order = {
        ...latestOrder,
        partialReturnedQuantities: nextReturnedMap,
        partialRefundAmount: addMoney(
          latestOrder.partialRefundAmount || 0,
          storeCreditRefundAmount
        ),
        partialRefundCogsReversed: addMoney(
          latestOrder.partialRefundCogsReversed || 0,
          returnedCogs
        ),
        partialRefundAtIso: nowIso,
        // OWNER DECISION (store_credit): this is the moment the store's credit liability is
        // OPENED. Without it the return left no trace of the credit it created.
        storeCreditOpenedAmount: addMoney(
          latestOrder.storeCreditOpenedAmount || 0,
          storeCreditRefundAmount
        ),
        // OWNER DECISION (switchable validity): the expiry is a PERMISSION the owner can switch
        // off. When it is off (default) the stamp is cleared so the credit never expires.
        storeCreditOpenedExpiresAtIso: (() => {
          const days = Number(permissions?.cashier?.storeCreditValidityDays || 0);
          if (permissions?.cashier?.enforceStoreCreditValidity !== true || !(days > 0)) {
            return undefined;
          }
          const expiry = new Date(nowIso);
          expiry.setDate(expiry.getDate() + days);
          return expiry.toISOString();
        })(),
      };
      setOrders((prev) =>
        prev.map((o) => (o.id === latestOrder.id ? updatedStoreCreditOrder : o))
      );
      pushStoreOrderRealtime({
        user: cloudUser,
        brandName: receiptSettings.cafeName || 'حِسبة POS',
        businessType: systemSetup.businessType || 'restaurant_cafe',
        order: updatedStoreCreditOrder,
      }).catch(() => {});
      return { ok: true };
    }

    const ratio =
      refundableOrderTotal > 0
        ? Math.min(1, params.totalRefundAmount / refundableOrderTotal)
        : 0;
    const refundTax =
      (latestOrder.taxAmount || 0) > 0
        ? roundMoney((latestOrder.taxAmount || 0) * ratio)
        : 0;

    let creditReduction = 0;
    let cashOutflow = 0;
    const pm = latestOrder.paymentMethod;
    const forceCashDrawer = params.refundTender === 'cash_drawer';

    if (pm === 'cash') {
      cashOutflow = params.totalRefundAmount;
    } else if (pm === 'credit') {
      const remainingCreditDue = Math.max(
        0,
        subtractMoney(
          latestOrder.creditDueAmount ??
            subtractMoney(latestOrder.total || 0, latestOrder.paidAmount ?? 0),
          latestOrder.partialRefundAmount || 0
        )
      );
      creditReduction = Math.min(remainingCreditDue, params.totalRefundAmount);
      const excessAboveCredit = Math.max(
        0,
        subtractMoney(params.totalRefundAmount, creditReduction)
      );
      const remainingCashPaid = Math.max(
        0,
        subtractMoney(latestOrder.paidAmount ?? 0, latestOrder.partialRefundCashOutflow || 0)
      );
      cashOutflow = Math.min(remainingCashPaid, excessAboveCredit);
      if (creditReduction > 0) {
        const targetPhone = (latestOrder.customerPhone || '').trim();
        const targetName = (latestOrder.customerName || '').trim().toLowerCase();
        setWholesaleCustomers((prev) =>
          prev.map((c) => {
            const matchesPhone = Boolean(
              targetPhone && targetPhone !== 'بدون هاتف' && c.phone === targetPhone
            );
            const matchesName = Boolean(
              targetName && c.businessName.toLowerCase() === targetName
            );
            if (matchesPhone || matchesName) {
              return {
                ...c,
                balanceDue: Math.max(0, subtractMoney(c.balanceDue, creditReduction)),
              };
            }
            return c;
          })
        );
      }
    } else if (pm === 'split') {
      if (forceCashDrawer) {
        cashOutflow = params.totalRefundAmount;
      } else {
        const origCash = Math.min(
          latestOrder.total || 0,
          Math.max(0, latestOrder.splitCashAmount ?? 0)
        );
        const origCard = Math.max(0, subtractMoney(latestOrder.total || 0, origCash));
        const prevTotalRef = latestOrder.partialRefundAmount || 0;
        const prevCashOut = latestOrder.partialRefundCashOutflow || 0;
        const prevCardRef = Math.max(0, subtractMoney(prevTotalRef, prevCashOut));
        const remCard = Math.max(0, subtractMoney(origCard, prevCardRef));
        const remCash = Math.max(0, subtractMoney(origCash, prevCashOut));
        const cardAbsorbed = Math.min(remCard, params.totalRefundAmount);
        cashOutflow = Math.min(
          remCash,
          Math.max(0, subtractMoney(params.totalRefundAmount, cardAbsorbed))
        );
      }
    } else {
      // Non-cash card / wallet / mada / apple_pay / instapay / fawry / etc.
      cashOutflow = forceCashDrawer ? params.totalRefundAmount : 0;
    }

    const updatedPartialOrder: Order = {
      ...latestOrder,
      partialReturnedQuantities: nextReturnedMap,
      partialRefundAmount: addMoney(
        latestOrder.partialRefundAmount || 0,
        params.totalRefundAmount
      ),
      partialRefundTaxAmount: addMoney(latestOrder.partialRefundTaxAmount || 0, refundTax),
      partialRefundCogsReversed: addMoney(
        latestOrder.partialRefundCogsReversed || 0,
        returnedCogs
      ),
      partialRefundCashOutflow: addMoney(
        latestOrder.partialRefundCashOutflow || 0,
        cashOutflow
      ),
      partialRefundAtIso: nowIso,
    };

    setOrders((prev) =>
      prev.map((o) => (o.id === latestOrder.id ? updatedPartialOrder : o))
    );
    pushStoreOrderRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      order: updatedPartialOrder,
    }).catch(() => {});
    return { ok: true };
  };

  const handleApplyInstantExchangeStock = (params: {
    order: Order;
    returnedLines: { product: Product; quantity: number; lineIndex?: number }[];
    restockReturned: boolean;
    replacementProduct: Product;
    replacementQty: number;
    netPriceDiff: number;
  }): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    const latestOrder = orders.find((o) => o.id === params.order.id) || params.order;
    const prevReturnedMap = latestOrder.partialReturnedQuantities || {};
    const nextReturnedMap: Record<string, number> = { ...prevReturnedMap };

    for (const line of params.returnedLines) {
      if (line.quantity <= 0) continue;
      const resolvedIdx =
        line.lineIndex !== undefined
          ? line.lineIndex
          : latestOrder.items.findIndex((it) => it.product.id === line.product.id);
      if (resolvedIdx < 0 || !latestOrder.items[resolvedIdx]) {
        return { ok: false, errorMessage: 'تعذر مطابقة الصنف المستبدل مع بنود الفاتورة الأصلية.' };
      }
      const key = String(resolvedIdx);
      const alreadyReturned = Math.max(0, prevReturnedMap[key] || 0);
      const maxAllowed = Math.max(0, latestOrder.items[resolvedIdx].quantity - alreadyReturned);
      if (line.quantity > maxAllowed + 0.0001) {
        return {
          ok: false,
          errorMessage: `الكمية المطلوب استبدالها للصنف "${line.product.nameEg}" (${line.quantity}) تتجاوز المتبقي المتاح (${maxAllowed}).`,
        };
      }
      nextReturnedMap[key] = roundQuantity(alreadyReturned + line.quantity);
    }

    const stockResult = applyExchangeInventoryDelta({
      products,
      returnedLines: params.returnedLines,
      restockReturned: params.restockReturned,
      replacementProduct: params.replacementProduct,
      replacementQty: params.replacementQty,
      branchId: activeBranch.id,
    });
    if (!stockResult.ok) {
      return {
        ok: false,
        errorMessage: stockResult.errorMessage || 'تعذر تحديث مخزون الاستبدال.',
      };
    }

    setProducts(stockResult.nextProducts);
    persistProductsSafely(stockResult.nextProducts);

    const nowIso = new Date().toISOString();
    const returnedCogs = params.restockReturned
      ? sumMoney(
          params.returnedLines.map((line) =>
            multiplyMoney(
              resolveOrderLineUnitCost(latestOrder, line.product, line.lineIndex),
              line.quantity
            )
          )
        )
      : 0;
    const repUnitCost =
      (params.replacementProduct.cost || 0) > 0
        ? params.replacementProduct.cost
        : computeBomUnitCogs(params.replacementProduct);
    const replacementCogs = multiplyMoney(repUnitCost, params.replacementQty);

    const deliveryFee = Math.max(0, latestOrder.deliveryDetails?.deliveryFee || 0);
    const refundableOrderTotal = Math.max(0, subtractMoney(latestOrder.total || 0, deliveryFee));
    const effectiveTaxRatio =
      refundableOrderTotal > 0 && (latestOrder.taxAmount || 0) > 0
        ? Math.min(1, (latestOrder.taxAmount || 0) / refundableOrderTotal)
        : 0;
    const taxDelta = roundMoney(Math.abs(params.netPriceDiff) * effectiveTaxRatio);

    let creditReduction = 0;
    if (params.netPriceDiff < 0 && latestOrder.paymentMethod === 'credit') {
      const refundAbs = Math.abs(params.netPriceDiff);
      const remainingCreditDue = Math.max(
        0,
        subtractMoney(
          latestOrder.creditDueAmount ??
            subtractMoney(latestOrder.total || 0, latestOrder.paidAmount ?? 0),
          latestOrder.partialRefundAmount || 0
        )
      );
      creditReduction = Math.min(remainingCreditDue, refundAbs);
      if (creditReduction > 0) {
        const targetPhone = (latestOrder.customerPhone || '').trim();
        const targetName = (latestOrder.customerName || '').trim().toLowerCase();
        setWholesaleCustomers((prev) =>
          prev.map((c) => {
            const matchesPhone = Boolean(
              targetPhone && targetPhone !== 'بدون هاتف' && c.phone === targetPhone
            );
            const matchesName = Boolean(
              targetName && c.businessName.toLowerCase() === targetName
            );
            if (matchesPhone || matchesName) {
              return {
                ...c,
                balanceDue: Math.max(0, subtractMoney(c.balanceDue, creditReduction)),
              };
            }
            return c;
          })
        );
      }
    }

    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== latestOrder.id) return o;
        if (params.netPriceDiff > 0) {
          return {
            ...o,
            partialReturnedQuantities: nextReturnedMap,
            exchangeAdditionalCash: addMoney(o.exchangeAdditionalCash || 0, params.netPriceDiff),
            exchangeAdditionalTax: addMoney(o.exchangeAdditionalTax || 0, taxDelta),
            partialRefundCogsReversed: addMoney(o.partialRefundCogsReversed || 0, returnedCogs),
            exchangeAdditionalCogs: addMoney(o.exchangeAdditionalCogs || 0, replacementCogs),
            partialRefundAtIso: nowIso,
          };
        }
        if (params.netPriceDiff < 0) {
          const refundAbs = Math.abs(params.netPriceDiff);
          const cashOutflow = Math.max(0, subtractMoney(refundAbs, creditReduction));
          return {
            ...o,
            partialReturnedQuantities: nextReturnedMap,
            partialRefundAmount: addMoney(o.partialRefundAmount || 0, refundAbs),
            partialRefundTaxAmount: addMoney(o.partialRefundTaxAmount || 0, taxDelta),
            partialRefundCashOutflow: addMoney(o.partialRefundCashOutflow || 0, cashOutflow),
            partialRefundCogsReversed: addMoney(o.partialRefundCogsReversed || 0, returnedCogs),
            exchangeAdditionalCogs: addMoney(o.exchangeAdditionalCogs || 0, replacementCogs),
            partialRefundAtIso: nowIso,
          };
        }
        return {
          ...o,
          partialReturnedQuantities: nextReturnedMap,
          partialRefundCogsReversed: addMoney(o.partialRefundCogsReversed || 0, returnedCogs),
          exchangeAdditionalCogs: addMoney(o.exchangeAdditionalCogs || 0, replacementCogs),
          partialRefundAtIso: nowIso,
        };
      })
    );
    return { ok: true };
  };

  const getUnreturnedOrderItems = (targetOrder: Order): CartItem[] => {
    const prevReturnedMap = targetOrder.partialReturnedQuantities || {};
    return targetOrder.items
      .map((item, idx) => {
        const alreadyReturned = Math.max(0, prevReturnedMap[String(idx)] || 0);
        const remainingQty = Math.max(0, roundQuantity(item.quantity - alreadyReturned));
        return remainingQty > 0 ? { ...item, quantity: remainingQty } : null;
      })
      .filter((it): it is CartItem => it !== null);
  };

  const reverseWholesaleCreditReceivable = (
    targetOrder: Order,
    creditNoteRef: string,
    ledgerPrefix: string
  ) => {
    if (targetOrder.paymentMethod !== 'credit') return;
    const remainingCreditDue = Math.max(
      0,
      subtractMoney(
        targetOrder.creditDueAmount ??
          subtractMoney(targetOrder.total || 0, targetOrder.paidAmount ?? 0),
        targetOrder.partialRefundAmount || 0
      )
    );
    if (remainingCreditDue <= 0) return;

    const targetPhone = (targetOrder.customerPhone || '').trim();
    const targetName = (targetOrder.customerName || '').trim().toLowerCase();
    let reversedCustomerId = '';

    setWholesaleCustomers((prev) =>
      prev.map((c) => {
        const matchesPhone = Boolean(
          targetPhone && targetPhone !== 'بدون هاتف' && c.phone === targetPhone
        );
        const matchesName = Boolean(targetName && c.businessName.toLowerCase() === targetName);
        if (matchesPhone || matchesName) {
          reversedCustomerId = c.id;
          return {
            ...c,
            balanceDue: Math.max(0, subtractMoney(c.balanceDue, remainingCreditDue)),
          };
        }
        return c;
      })
    );

    try {
      const existingLedger = readSectorScopedHubState<Array<Record<string, unknown>>>(
        'hisba_wholesale_ledger_v1',
        systemSetup.businessType,
        [],
        systemSetup.salonGenderMode
      );
      const reversalEntry = {
        id: `${ledgerPrefix}-${Date.now()}`,
        customerId: reversedCustomerId || targetPhone || targetOrder.customerName || 'credit-refund',
        date: new Date().toISOString().split('T')[0],
        refNumber: creditNoteRef,
        type: 'collection',
        description: `تسوية عكس فاتورة آجل (${creditNoteRef} / أصل ${targetOrder.orderNumber})`,
        debit: 0,
        credit: remainingCreditDue,
      };
      writeSectorScopedHubState(
        'hisba_wholesale_ledger_v1',
        systemSetup.businessType,
        [reversalEntry, ...(Array.isArray(existingLedger) ? existingLedger : [])],
        systemSetup.salonGenderMode
      );
    } catch {}
  };

  const reverseInternalDeliveryDriverStats = (targetOrder: Order) => {
    const isExternalAggregator = Boolean(
      targetOrder.aggregatorPlatform && targetOrder.aggregatorPlatform !== 'direct'
    );
    if (
      targetOrder.orderType !== 'delivery' ||
      !targetOrder.deliveryDetails?.driverId ||
      isExternalAggregator
    ) {
      return;
    }
    const driverId = targetOrder.deliveryDetails.driverId;
    const commission = roundMoney(Math.max(0, targetOrder.deliveryDetails.driverCommission || 0));
    const orderCashCollected = Math.max(0, getOrderCashCollection(targetOrder));

    setDrivers((prev) =>
      prev.map((d) => {
        if (d.id !== driverId) return d;
        const nextCollected = Math.max(
          0,
          subtractMoney(d.totalCollectedCashToday, orderCashCollected)
        );
        const nextCommission = Math.max(
          0,
          subtractMoney(d.earnedCommissionToday, commission)
        );
        return {
          ...d,
          completedOrdersToday: Math.max(0, d.completedOrdersToday - 1),
          totalCollectedCashToday: nextCollected,
          earnedCommissionToday: nextCommission,
          storeDueAmountToday: Math.max(0, subtractMoney(nextCollected, nextCommission)),
        };
      })
    );
  };

  const handleDeleteInvoice = (invoiceId: string) => {
    if (!requireActivatedLicenseForOperation()) return;
    const targetInvoice = orders.find((inv) => inv.id === invoiceId);
    if (targetInvoice && !targetInvoice.isRefundCreditNote) {
      const lastClosedMs = getLastClosedShiftTimestampMs(
        zReports,
        targetInvoice.branch || activeBranch.name,
        targetInvoice.branchId || activeBranch.id
      );
      const orderTs = resolveInvoiceTimestampMs(targetInvoice);
      if (lastClosedMs > 0 && (!Number.isFinite(orderTs) || orderTs <= lastClosedMs)) {
        return;
      }
    }
    const result = deleteInvoiceIfAuthorized(orders, invoiceId, userRole);
    if (!result.ok) {
      return;
    }
    setOrders(result.nextInvoices);
    recordSyncDeletion('orders', [invoiceId]);
    // Audit A-04/C-06: the tombstone only hides the row locally — the cloud order document and
    // its `daily_summaries` contribution survived, so every other device and every report kept
    // counting a deleted sale. The cloud copy is now removed in one transaction.
    if (cloudUser) {
      deleteStoreOrderRealtime({
        user: cloudUser,
        brandName: receiptSettings.cafeName || 'حِسبة POS',
        businessType: systemSetup.businessType || 'restaurant_cafe',
        orderId: invoiceId,
      }).catch(() => {});
    }
    void removeArchivedRecordById(
      getModeStorageKeySuffix(
        systemSetup.businessType || 'restaurant_cafe',
        systemSetup.salonGenderMode
      ),
      'orders',
      invoiceId
    );
    if (targetInvoice) {
      const wasActiveSale =
        targetInvoice.status !== 'refunded' && !targetInvoice.isRefundCreditNote;
      if (wasActiveSale) {
        if (!targetInvoice.isWasteRefund) {
          const unreturnedItems = getUnreturnedOrderItems(targetInvoice);
          if (unreturnedItems.length > 0) {
            setProducts((prev) => {
              const stockRes = restoreStockFromRefund({
                products: prev,
                recipes,
                items: unreturnedItems,
                restockToInventory: true,
                refundTransactionKey: `delete:${targetInvoice.id}`,
                branchId: activeBranch.id,
              });
              persistProductsSafely(stockRes.nextProducts);
              return stockRes.nextProducts;
            });
          }
        }
        reverseWholesaleCreditReceivable(
          targetInvoice,
          `DEL-${targetInvoice.orderNumber}`,
          'wled-del'
        );
        reverseInternalDeliveryDriverStats(targetInvoice);
      }

      setKdsTickets((prev) =>
        prev.map((tk) =>
          tk.orderNumber === targetInvoice.orderNumber && tk.status !== 'delivered'
            ? { ...tk, status: 'delivered' }
            : tk
        )
      );
      handleAddAuditLog({
        actionType: 'refund_order',
        title: `حذف الفاتورة (${targetInvoice.orderNumber}) بواسطة الأدمن`,
        description: `تم حذف الفاتورة بقيمة ${targetInvoice.total.toFixed(2)} ج.م${
          wasActiveSale ? ' مع عكس أرصدة المخزون والذمم والطيار آلياً' : ''
        }`,
        cashierName,
        approvedBy: 'الأدمن',
        reason: 'حذف إداري من سجل الفواتير',
        orderNumber: targetInvoice.orderNumber,
        amountImpact: targetInvoice.total,
      });
    }
  };

  const handleConfirmManagerRefundOrder = (
    reason?: string,
    isWaste?: boolean,
    approvedByLabel?: string
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    if (!orderPendingManagerRefund) return;
    const targetOrder =
      orders.find((o) => o.id === orderPendingManagerRefund.id) || orderPendingManagerRefund;
    const resolvedApprover = approvedByLabel || 'مدير الفرع / الأونر (PIN)';

    if (reason && reason.includes('إعادة فتح الفاتورة في الكاشير')) {
      // Audit H-11/A-13: deleting an invoice after its shift is closed is refused, but re-opening
      // it for editing was not — an old invoice could be edited after the shift, cash count and
      // Z-Report were signed and handed over, silently diverging the ledger from the handover.
      const reopenClosedMs = getLastClosedShiftTimestampMs(
        zReports,
        targetOrder.branch || activeBranch.name,
        targetOrder.branchId || activeBranch.id
      );
      const reopenOrderTs = resolveInvoiceTimestampMs(targetOrder);
      if (
        reopenClosedMs > 0 &&
        (!Number.isFinite(reopenOrderTs) || reopenOrderTs <= reopenClosedMs)
      ) {
        handleAddAuditLog({
          actionType: 'post_print_edit',
          title: `مُنع تعديل الفاتورة (${targetOrder.orderNumber}) بعد تقفيل الوردية`,
          description: 'الفاتورة تخص وردية مقفولة وتم تسليمها — التعديل بعد التقفيل غير مسموح.',
          cashierName,
          approvedBy: resolvedApprover,
          reason: reason || 'محاولة تعديل بعد تقفيل الوردية',
          orderNumber: targetOrder.orderNumber,
          amountImpact: 0,
        });
        setOrderPendingManagerRefund(null);
        setReceiptOrder(null);
        return;
      }
      setReopenedOrderForPos(targetOrder);
      handleAddAuditLog({
        actionType: 'post_print_edit',
        title: `إعادة فتح الفاتورة المطبوعة (${targetOrder.orderNumber}) للتعديل في الكاشير`,
        description: `تم فك قفل الفاتورة بعد الطباعة لتعديل الأصناف أو الخصم`,
        cashierName,
        approvedBy: resolvedApprover,
        reason,
        orderNumber: targetOrder.orderNumber,
        amountImpact: targetOrder.total,
        isWaste: false,
      });
      setOrderPendingManagerRefund(null);
      setReceiptOrder(null);
      setActiveTab('pos');
      return;
    }

    if (targetOrder.status === 'refunded') {
      setOrderPendingManagerRefund(null);
      setReceiptOrder(null);
      return;
    }

    const refundReasonText = reason || 'استرجاع فاتورة بعد الطباعة';
    const creditNote = generateOfficialCreditNote(targetOrder, resolvedApprover, refundReasonText);
    const updatedOrder: Order = {
      ...targetOrder,
      status: 'refunded',
      refundedAtIso: creditNote.refundedAtIso,
      creditNoteNumber: creditNote.orderNumber,
      refundedBy: resolvedApprover,
      refundReason: refundReasonText,
      isWasteRefund: Boolean(isWaste),
      isEditedAfterPrint: true,
    };
    setOrders((prev) => [
      creditNote,
      ...prev.map((o) => (o.id === targetOrder.id ? updatedOrder : o)),
    ]);

    reverseWholesaleCreditReceivable(targetOrder, creditNote.orderNumber, 'wled-cn');
    reverseInternalDeliveryDriverStats(targetOrder);

    pushStoreOrderRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      order: updatedOrder,
      isRefundTransition: true,
    }).catch(() => {});

    setKdsTickets((prev) =>
      prev.map((tk) =>
        tk.orderNumber === targetOrder.orderNumber && tk.status !== 'delivered'
          ? { ...tk, status: 'delivered' }
          : tk
      )
    );

    if (!isWaste) {
      const unreturnedItems = getUnreturnedOrderItems(targetOrder);
      if (unreturnedItems.length > 0) {
        setProducts((prev) => {
          const result = restoreStockFromRefund({
            products: prev,
            recipes,
            items: unreturnedItems,
            restockToInventory: true,
            refundTransactionKey: `refund:${targetOrder.id}`,
            branchId: activeBranch.id,
          });
          persistProductsSafely(result.nextProducts);
          return result.nextProducts;
        });
      }
    }

    handleAddAuditLog({
      actionType: 'refund_order',
      title: `استرجاع وإصدار إشعار دائن (${creditNote.orderNumber}) لأصل ${targetOrder.orderNumber}`,
      description: `تم إصدار إشعار دائن رسمي رقم ${creditNote.orderNumber} بقيمة ${targetOrder.total.toFixed(2)} ج.م`,
      cashierName,
      approvedBy: resolvedApprover,
      reason: refundReasonText,
      orderNumber: targetOrder.orderNumber,
      amountImpact: targetOrder.total,
      isWaste: Boolean(isWaste),
    });

    setOrderPendingManagerRefund(null);
    setReceiptOrder(null);
  };

  const handleAddTable = (newTableData: Omit<CafeTable, 'id'>) => {
    if (!requireActivatedLicenseForOperation()) return;
    const newTable: CafeTable = {
      ...newTableData,
      id: `tbl-${Date.now()}`,
    };
    setTables((prev) => [...prev, newTable]);
  };

  const handleSelectTableForOrder = (table: CafeTable) => {
    setSelectedTableForPos(table);
    setActiveTab('pos');
  };

  const handleCloseTableTab = (
    table: CafeTable,
    paymentInfo?: {
      paymentMethod: 'cash' | 'card' | 'instapay' | 'mobile_wallet';
      paidAmount: number;
      changeAmount: number;
      partialItems?: CartItem[];
      partialItemIndices?: number[];
    }
  ) => {
    setTableActionError(null);
    if (!requireActivatedLicenseForOperation()) return;
    if (!table.activeOrder) return;
    const allTableItems = table.activeOrder.items;
    const isPartialByItem =
      paymentInfo?.partialItemIndices &&
      paymentInfo.partialItemIndices.length > 0 &&
      paymentInfo.partialItemIndices.length < allTableItems.length;

    const paidItems = isPartialByItem
      ? allTableItems.filter((_, idx) => paymentInfo?.partialItemIndices?.includes(idx))
      : allTableItems;

    const remainingItems = isPartialByItem
      ? allTableItems.filter((_, idx) => !paymentInfo?.partialItemIndices?.includes(idx))
      : [];

    const rawPaidSubtotal = sumMoney(
      paidItems.map((item) => multiplyMoney(getCartItemUnitPrice(item), item.quantity))
    );
    const paidTaxExemptSubtotal = sumMoney(
      paidItems
        .filter((item) => item.product.isTaxExempt)
        .map((item) => multiplyMoney(getCartItemUnitPrice(item), item.quantity))
    );
    const totals = calculateInvoiceTotals({
      subtotal: rawPaidSubtotal,
      taxExemptSubtotal: paidTaxExemptSubtotal,
      taxRatePercent: systemSetup.taxRatePercent ?? 14,
      taxPricingMode: receiptSettings.taxPricingMode,
      serviceChargePercent: receiptSettings.serviceChargePercent,
      enableServiceCharge: receiptSettings.enableServiceCharge,
    });

    const precheck = validateOrderStockAvailability({
      products,
      recipes,
      items: paidItems,
    });
    if (!precheck.ok) {
      setTableActionError(
        precheck.errorMessage ||
          'الكمية المتاحة في المخزن أو الخامات غير كافية لتقفيل حساب الطاولة.'
      );
      return;
    }

    const completedOrder = buildCompletedInvoice({
      existingInvoices: orders,
      items: paidItems,
      branchName: activeBranch.name,
      taxNumber: activeBranch.taxNumber,
      cashierName,
      orderType: 'dine_in',
      paymentMethod: paymentInfo?.paymentMethod ?? 'cash',
      tableNumber: table.tableNumber,
      guestCount: table.activeOrder.guestCount,
      customerName: table.activeOrder.customerName,
      taxRatePercent: systemSetup.taxRatePercent ?? 14,
      receiptSettings,
      paidAmount: paymentInfo?.paidAmount ?? totals.total,
      changeAmount: paymentInfo?.changeAmount ?? 0,
      businessType: systemSetup.businessType,
      salonGenderMode: systemSetup.salonGenderMode,
    });

    const stockCommit = commitOrderStockDeduction({
      products: productsRef.current,
      recipes,
      order: completedOrder,
      branchId: activeBranch.id,
      transactionKey: `sale:${completedOrder.orderNumber}`,
    });
    if (!stockCommit.ok) {
      productsRef.current = rollbackStockSnapshot(stockCommit.previousSnapshot);
      setProducts(productsRef.current);
      setTableActionError(
        stockCommit.errorMessage || 'تعذر خصم المخزون والخامات — لم يتم إغلاق حساب الطاولة.'
      );
      return;
    }

    setOrders((prev) => [completedOrder, ...prev]);
    if (!stockCommit.alreadyCommitted) {
      productsRef.current = stockCommit.nextProducts;
      setProducts(stockCommit.nextProducts);
      persistProductsSafely(stockCommit.nextProducts);
    }

    pushStoreOrderRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      order: {
        ...completedOrder,
        createdAtIso: completedOrder.createdAtIso || new Date().toISOString(),
      },
    }).catch(() => {});

    setTables((prev) =>
      prev.map((t) => {
        if (t.id !== table.id) return t;
        if (remainingItems.length > 0 && t.activeOrder) {
          const remainingSubtotal = sumMoney(
            remainingItems.map((item) => multiplyMoney(getCartItemUnitPrice(item), item.quantity))
          );
          return {
            ...t,
            status: 'occupied',
            activeOrder: {
              ...t.activeOrder,
              items: remainingItems,
              subtotal: remainingSubtotal,
            },
          };
        }
        return { ...t, status: 'available', activeOrder: undefined, elapsedMinutes: 0 };
      })
    );
    dispatchOrderAutoPrint(completedOrder);
    try {
      const einvMode = systemSetup.businessType || 'restaurant_cafe';
      const einvCfg = readEInvoiceConfig(
        einvMode,
        systemSetup.salonGenderMode,
        receiptSettings
      );
      if (einvCfg.autoSignOnInvoice) {
        const existingQueue = readEInvoiceQueue(
          einvMode,
          systemSetup.salonGenderMode
        );
        void buildEInvoiceQueueItem({
          order: completedOrder,
          settings: receiptSettings,
          existingQueue,
          config: einvCfg,
        }).then((qItem) => {
          const latest = readEInvoiceQueue(
            einvMode,
            systemSetup.salonGenderMode
          );
          if (!latest.some((x) => x.orderId === qItem.orderId && !x.isCreditNote)) {
            writeEInvoiceQueue(
              einvMode,
              [qItem, ...latest].slice(0, 500),
              systemSetup.salonGenderMode
            );
          }
        });
      }
    } catch (_einvErr) {}
  };

  const handleHoldTableOrder = (
    tableId: string,
    items: CartItem[],
    guestCount: number,
    customerName?: string
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    const targetTable = tables.find((t) => t.id === tableId);
    const resolvedOrderNumber =
      targetTable?.activeOrder?.orderNumber ||
      `TBL-${Math.floor(10000 + Math.random() * 90000)}`;

    const nowIso = new Date().toISOString();
    setTables((prev) =>
      prev.map((t) => {
        if (t.id === tableId) {
          const existingItems = t.activeOrder?.items || [];
          const combinedItems = [...existingItems, ...items];
          const newSubtotal = sumMoney(
            combinedItems.map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
          );
          return {
            ...t,
            status: 'occupied',
            elapsedMinutes: t.elapsedMinutes || 1,
            activeOrder: {
              orderNumber: resolvedOrderNumber,
              customerName: customerName || t.activeOrder?.customerName,
              guestCount,
              openedAt: t.activeOrder?.openedAt || 'الآن',
              openedAtIso: t.activeOrder?.openedAtIso || nowIso,
              items: combinedItems,
              subtotal: newSubtotal,
            },
          };
        }
        return t;
      })
    );

    // Immediately dispatch newly ordered table items to KDS kitchen/bar screen!
    if (items.length > 0) {
      const tableLabel = targetTable ? `طاولة ${targetTable.tableNumber}` : 'طاولة صالة';
      const newKdsTicket: KdsTicket = {
        id: `kds-tbl-${Date.now()}`,
        orderNumber: resolvedOrderNumber,
        branch: activeBranch.name,
        customerName: customerName ? `${tableLabel} (${customerName})` : tableLabel,
        timestamp: 'الآن',
        createdAtIso: nowIso,
        elapsedMinutes: 0,
        status: 'new',
        items: items.map((i) => ({
          name: getCartItemDisplayTitle(i),
          quantity: i.quantity,
          category: i.product.category,
          grind: i.selectedGrind,
          modifiersText: i.selectedModifiers?.map((m) => m.optionName).join('، ') || undefined,
          notes: i.notes,
        })),
      };
      setKdsTickets((prev) => [newKdsTicket, ...prev]);
    }
  };

  // Move or Merge Tables (نقل الشيك لطاولة أخرى أو دمج طاولتين أو نقل أصناف محددة)
  const handleMoveOrMergeTable = (
    sourceTableId: string,
    targetTableId: string,
    partialItemIndices?: number[]
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    const snapSource = tables.find((t) => t.id === sourceTableId);
    const snapTarget = tables.find((t) => t.id === targetTableId);
    if (!snapSource || !snapSource.activeOrder || !snapTarget || sourceTableId === targetTableId) {
      return;
    }

    const isPartialTransfer =
      Array.isArray(partialItemIndices) &&
      partialItemIndices.length > 0 &&
      partialItemIndices.length < snapSource.activeOrder.items.length;
    const movedOrderNum =
      snapTarget.activeOrder?.orderNumber ||
      snapSource.activeOrder.orderNumber ||
      `TBL-${Math.floor(10000 + Math.random() * 90000)}`;

    setTables((prev) => {
      const sourceTable = prev.find((t) => t.id === sourceTableId);
      const targetTable = prev.find((t) => t.id === targetTableId);
      if (!sourceTable || !sourceTable.activeOrder || !targetTable || sourceTableId === targetTableId) {
        return prev;
      }

      const isPartial =
        Array.isArray(partialItemIndices) &&
        partialItemIndices.length > 0 &&
        partialItemIndices.length < sourceTable.activeOrder.items.length;

      const itemsToMove = isPartial
        ? sourceTable.activeOrder.items.filter((_, idx) => partialItemIndices!.includes(idx))
        : sourceTable.activeOrder.items;

      const remainingSourceItems = isPartial
        ? sourceTable.activeOrder.items.filter((_, idx) => !partialItemIndices!.includes(idx))
        : [];

      // Merge items into target table (combine quantities of identical product IDs & variants without custom notes)
      const existingTargetItems = targetTable.activeOrder?.items || [];
      const mergedTargetItems: CartItem[] = [...existingTargetItems];

      for (const movedItem of itemsToMove) {
        const matchIndex = mergedTargetItems.findIndex(
          (existing) =>
            existing.product.id === movedItem.product.id &&
            (existing.notes || '') === (movedItem.notes || '') &&
            (existing.selectedRoast || '') === (movedItem.selectedRoast || '') &&
            (existing.selectedGrind || '') === (movedItem.selectedGrind || '') &&
            (existing.selectedVariantId || '') === (movedItem.selectedVariantId || '') &&
            (existing.selectedVariantLabel || '') === (movedItem.selectedVariantLabel || '')
        );
        if (matchIndex >= 0) {
          mergedTargetItems[matchIndex] = {
            ...mergedTargetItems[matchIndex],
            quantity: roundQuantity(
              mergedTargetItems[matchIndex].quantity + movedItem.quantity
            ),
          };
        } else {
          mergedTargetItems.push({ ...movedItem });
        }
      }

      const newTargetSubtotal = sumMoney(
        mergedTargetItems.map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
      );

      const newRemainingSubtotal = sumMoney(
        remainingSourceItems.map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
      );

      return prev.map((t) => {
        if (t.id === sourceTableId) {
          if (remainingSourceItems.length > 0 && t.activeOrder) {
            return {
              ...t,
              status: 'occupied',
              activeOrder: {
                ...t.activeOrder,
                items: remainingSourceItems,
                subtotal: newRemainingSubtotal,
              },
            };
          }
          return {
            ...t,
            status: 'available',
            activeOrder: undefined,
            elapsedMinutes: 0,
          };
        }

        if (t.id === targetTableId) {
          const combinedGuests =
            t.status === 'occupied' && t.activeOrder
              ? (t.activeOrder.guestCount || 0) + (isPartial ? 1 : sourceTable.activeOrder!.guestCount)
              : sourceTable.activeOrder!.guestCount;

          return {
            ...t,
            status: 'occupied',
            elapsedMinutes:
              t.status === 'occupied'
                ? Math.max(t.elapsedMinutes || 1, sourceTable.elapsedMinutes || 1)
                : sourceTable.elapsedMinutes || 1,
            activeOrder: {
              orderNumber:
                t.activeOrder?.orderNumber ||
                sourceTable.activeOrder!.orderNumber ||
                movedOrderNum,
              customerName:
                t.activeOrder?.customerName || sourceTable.activeOrder!.customerName,
              guestCount: combinedGuests,
              openedAt: t.activeOrder?.openedAt || sourceTable.activeOrder!.openedAt || 'الآن',
              openedAtIso:
                t.activeOrder?.openedAtIso || sourceTable.activeOrder!.openedAtIso,
              items: mergedTargetItems,
              subtotal: newTargetSubtotal,
              elapsedMinutes:
                t.activeOrder?.elapsedMinutes || sourceTable.activeOrder!.elapsedMinutes || 1,
            },
          };
        }

        return t;
      });
    });

    if (!isPartialTransfer && snapSource.activeOrder?.orderNumber) {
      const oldOrderNo = snapSource.activeOrder.orderNumber;
      const oldLabel = `طاولة ${snapSource.tableNumber}`;
      const newLabel = `طاولة ${snapTarget.tableNumber}`;
      setKdsTickets((prev) =>
        prev.map((tk) => {
          if (tk.orderNumber !== oldOrderNo) return tk;
          return {
            ...tk,
            orderNumber: movedOrderNum,
            customerName: tk.customerName
              ? tk.customerName.includes(oldLabel)
                ? tk.customerName.replace(oldLabel, newLabel)
                : `${newLabel} (${tk.customerName})`
              : newLabel,
          };
        })
      );
    }

    handleAddAuditLog({
      actionType: 'post_print_edit',
      title: isPartialTransfer
        ? `نقل أصناف محددة من طاولة ${snapSource.tableNumber} إلى طاولة ${snapTarget.tableNumber}`
        : `نقل / دمج شيك طاولة ${snapSource.tableNumber} إلى طاولة ${snapTarget.tableNumber}`,
      description: `رقم الشيك: ${movedOrderNum}`,
      cashierName,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : cashierName,
      orderNumber: movedOrderNum,
      amountImpact: snapSource.activeOrder.subtotal,
    });
  };

  // Driver Handlers
  const handleAddDriver = (
    newDriverData: Omit<
      DeliveryDriver,
      | 'id'
      | 'activeDeliveriesCount'
      | 'completedOrdersToday'
      | 'totalCollectedCashToday'
      | 'earnedCommissionToday'
      | 'storeDueAmountToday'
    >
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    const newDriver: DeliveryDriver = {
      ...newDriverData,
      id: `drv-${Date.now()}`,
      activeDeliveriesCount: 0,
      completedOrdersToday: 0,
      totalCollectedCashToday: 0,
      earnedCommissionToday: 0,
      storeDueAmountToday: 0,
    };
    setDrivers((prev) => [...prev, newDriver]);
  };

  const handleSettleDriver = (driverId: string) => {
    if (!requireActivatedLicenseForOperation()) return;
    const driver = drivers.find((d) => d.id === driverId);
    if (!driver) return;

    const collected = roundMoney(Math.max(0, driver.totalCollectedCashToday || 0));
    const commission = roundMoney(Math.max(0, driver.earnedCommissionToday || 0));
    const storeDue = roundMoney(
      Math.max(0, driver.storeDueAmountToday ?? subtractMoney(collected, commission))
    );

    if (collected > 0 || commission > 0 || storeDue > 0) {
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const todayDate = nowIso.split('T')[0];
      const openShiftSummary = calculateShiftExpectedSummary({
        orders,
        zReports,
        branchName: activeBranch.name,
        branchId: activeBranch.id,
        openingFloat,
        totalExpensesAndPayouts: effectiveDrawerPayoutsTotal,
      });
      const isFundedFromOpenShiftDrawer =
        collected > 0 && openShiftSummary.cashSales + 0.01 >= collected;

      if (commission > 0) {
        const commExpense: Expense = {
          id: isFundedFromOpenShiftDrawer
            ? `exp-drawer-drv-${nowMs}`
            : `exp-drv-${nowMs}`,
          title: `عمولة توصيل الطيار: ${driver.name}`,
          category: 'delivery_commissions',
          amount: commission,
          date: todayDate,
          createdAtIso: nowIso,
          branch: activeBranch.name,
          branchId: activeBranch.id,
          paidTo: driver.name,
          paymentMethod: isFundedFromOpenShiftDrawer ? 'كاش من الدرج' : 'الخزينة الرئيسية',
          vaultId: isFundedFromOpenShiftDrawer ? 'cashier_drawer' : 'main_safe',
          approvedBy:
            userRole === 'admin'
              ? 'الأونر (المدير العام)'
              : `${cashierName || 'إدارة الفرع'}`,
        };
        if (isFundedFromOpenShiftDrawer) {
          setDrawerPayoutsTotal((prev) => addMoney(prev, commission));
        }
        setExpenses((prev) => [commExpense, ...prev]);
        pushStoreExpenseRealtime({
          user: cloudUser,
          brandName: receiptSettings.cafeName || 'حِسبة POS',
          businessType: systemSetup.businessType || 'restaurant_cafe',
          expense: commExpense,
        }).catch(() => {});
      }

      if (storeDue > 0) {
        try {
          const existingVouchers = readSectorScopedHubState<Array<Record<string, unknown>>>(
            'hisba_treasury_vouchers_v1',
            systemSetup.businessType,
            [],
            systemSetup.salonGenderMode
          );
          const voucher = isFundedFromOpenShiftDrawer
            ? {
                id: `tv-${nowMs}-drv`,
                type: 'transfer',
                vaultId: 'cashier_drawer',
                targetVaultId: 'main_safe',
                amount: storeDue,
                branch: activeBranch.name,
                description: `تصفية عهدة الطيار (${driver.name}) وترحيل الصافي للخزينة الرئيسية`,
                date: todayDate,
                createdAtIso: nowIso,
                reference: `DRV-STL-${String(nowMs).slice(-4)}`,
              }
            : {
                id: `tv-${nowMs}-drv`,
                type: 'receipt',
                vaultId: 'main_safe',
                amount: storeDue,
                branch: activeBranch.name,
                description: `توريد صافي عهدة الطيار (${driver.name}) للخزينة الرئيسية`,
                date: todayDate,
                createdAtIso: nowIso,
                reference: `DRV-STL-${String(nowMs).slice(-4)}`,
              };
          writeSectorScopedHubState(
            'hisba_treasury_vouchers_v1',
            systemSetup.businessType,
            [voucher, ...(Array.isArray(existingVouchers) ? existingVouchers : [])],
            systemSetup.salonGenderMode
          );
        } catch (_e) {}
      }

      handleAddAuditLog({
        actionType: 'drawer_payout',
        title: `تصفية ومحاسبة الطيار (${driver.name})`,
        description: `تحصيل: ${collected.toFixed(2)} ج.م | عمولة الطيار: ${commission.toFixed(2)} ج.م | توريد الخزينة: ${storeDue.toFixed(2)} ج.م`,
        cashierName,
        approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : cashierName,
        amountImpact: storeDue,
      });
    }

    setDrivers((prev) =>
      prev.map((d) => {
        if (d.id === driverId) {
          return {
            ...d,
            totalCollectedCashToday: 0,
            earnedCommissionToday: 0,
            storeDueAmountToday: 0,
            activeDeliveriesCount: 0,
          };
        }
        return d;
      })
    );
  };

  const handleUpdateDeliveryOrderStatus = (
    orderId: string,
    newStatus: 'assigned' | 'out_for_delivery' | 'delivered'
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    let updatedOrderSnapshot: Order | null = null;
    setOrders((prev) =>
      prev.map((ord) => {
        if (ord.id === orderId && ord.deliveryDetails) {
          const nextOrd: Order = {
            ...ord,
            deliveryDetails: {
              ...ord.deliveryDetails,
              status: newStatus,
            },
          };
          updatedOrderSnapshot = nextOrd;
          return nextOrd;
        }
        return ord;
      })
    );
    if (updatedOrderSnapshot) {
      pushStoreOrderRealtime({
        user: cloudUser,
        brandName: receiptSettings.cafeName || 'حِسبة POS',
        businessType: systemSetup.businessType || 'restaurant_cafe',
        order: updatedOrderSnapshot,
      }).catch(() => {});
    }
  };

  const handleReassignOrderDriver = (orderId: string, newDriverId: string) => {
    if (!requireActivatedLicenseForOperation()) return;
    const targetOrder = orders.find((o) => o.id === orderId);
    if (!targetOrder || !targetOrder.deliveryDetails) return;
    const oldDriverId = targetOrder.deliveryDetails.driverId;
    if (oldDriverId === newDriverId) return;

    const newDriver = drivers.find((d) => d.id === newDriverId);
    if (!newDriver) return;

    const deliveryFee = targetOrder.deliveryDetails.deliveryFee || 0;
    const oldCommission = roundMoney(Math.max(0, targetOrder.deliveryDetails.driverCommission || 0));
    const newCommission =
      newDriver.commissionType === 'fixed_per_order'
        ? roundMoney(Math.max(0, newDriver.commissionValue || 0))
        : newDriver.commissionType === 'percent_of_fee'
        ? roundMoney(Math.max(0, (deliveryFee * (newDriver.commissionValue || 0)) / 100))
        : 0;

    const isExternalAggregator = Boolean(
      targetOrder.aggregatorPlatform && targetOrder.aggregatorPlatform !== 'direct'
    );
    const orderCashCollected =
      targetOrder.paymentMethod === 'cash'
        ? targetOrder.total
        : targetOrder.paymentMethod === 'split'
        ? targetOrder.splitCashAmount || 0
        : targetOrder.paymentMethod === 'credit'
        ? targetOrder.paidAmount || 0
        : 0;

    setOrders((prev) =>
      prev.map((ord) =>
        ord.id === orderId && ord.deliveryDetails
          ? {
              ...ord,
              deliveryDetails: {
                ...ord.deliveryDetails,
                driverId: newDriver.id,
                driverName: newDriver.name,
                driverCommission: newCommission,
              },
            }
          : ord
      )
    );

    if (!isExternalAggregator) {
      setDrivers((prev) =>
        prev.map((d) => {
          if (d.id === oldDriverId) {
            const nextCollected = Math.max(
              0,
              subtractMoney(d.totalCollectedCashToday, orderCashCollected)
            );
            const nextCommission = Math.max(
              0,
              subtractMoney(d.earnedCommissionToday, oldCommission)
            );
            return {
              ...d,
              completedOrdersToday: Math.max(0, d.completedOrdersToday - 1),
              totalCollectedCashToday: nextCollected,
              earnedCommissionToday: nextCommission,
              storeDueAmountToday: Math.max(0, subtractMoney(nextCollected, nextCommission)),
            };
          }
          if (d.id === newDriver.id) {
            const nextCollected = addMoney(d.totalCollectedCashToday, orderCashCollected);
            const nextCommission = addMoney(d.earnedCommissionToday, newCommission);
            return {
              ...d,
              completedOrdersToday: d.completedOrdersToday + 1,
              totalCollectedCashToday: nextCollected,
              earnedCommissionToday: nextCommission,
              storeDueAmountToday: subtractMoney(nextCollected, nextCommission),
            };
          }
          return d;
        })
      );
    }

    handleAddAuditLog({
      actionType: 'post_print_edit',
      title: `إعادة تعيين طيار التوصيل للفاتورة (${targetOrder.orderNumber})`,
      description: `تم تحويل الطلب إلى الطيار: ${newDriver.name}`,
      cashierName,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : cashierName,
      orderNumber: targetOrder.orderNumber,
    });
  };

  const handleUpdateKdsStatus = (
    ticketId: string,
    status: 'new' | 'preparing' | 'ready' | 'delivered'
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    const matchedTicket = kdsTickets.find((t) => t.id === ticketId);
    if (matchedTicket) {
      syncQrOrderFromKdsStatus(matchedTicket.orderNumber, status, {
        businessType: systemSetup.businessType,
        salonGenderMode: systemSetup.salonGenderMode,
      });
    }
    setKdsTickets((prev) => {
      const updated = prev.map((t) => (t.id === ticketId ? { ...t, status } : t));
      const targetTicket = updated.find((t) => t.id === ticketId);
      if (status === 'ready' && targetTicket) {
        playReadyBellSound();
        setKdsReadyBannerTicket(targetTicket);
      } else if (status === 'delivered' && kdsReadyBannerTicket?.id === ticketId) {
        setKdsReadyBannerTicket(null);
      }
      return updated;
    });
  };

  const handleAddWholesaleCustomer = (newCust: WholesaleCustomer) => {
    if (!requireActivatedLicenseForOperation()) return;
    setWholesaleCustomers((prev) => [newCust, ...prev]);
  };

  const handleRecordWholesaleSale = (
    customerId: string,
    amount: number,
    beanName: string,
    weightKg: number,
    productId?: string,
    productQty?: number,
    taxMeta?: { includesVat?: boolean; vatPercent?: number }
  ): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, errorMessage: 'إجمالي فاتورة الجملة يجب أن يكون أكبر من صفر.' };
    }

    const targetCust = wholesaleCustomers.find((c) => c.id === customerId);
    if (!targetCust) {
      return { ok: false, errorMessage: 'يرجى اختيار عميل جملة مسجل قبل اعتماد الفاتورة.' };
    }
    if (
      targetCust.creditLimit > 0 &&
      addMoney(targetCust.balanceDue, amount) > targetCust.creditLimit
    ) {
      return {
        ok: false,
        errorMessage: `تجاوز الحد الائتماني المسموح للعميل (${targetCust.creditLimit.toFixed(2)} ج.م).`,
      };
    }

    const qtyToBill = Math.max(0.01, Number(productQty ?? weightKg) || 1);
    const matchedProd = productId ? products.find((p) => p.id === productId) : undefined;
    if (productId && productQty && productQty > 0 && matchedProd) {
      if (matchedProd.stock + 0.0001 < productQty) {
        return {
          ok: false,
          errorMessage: `الرصيد المتاح بالمخزن للصنف "${matchedProd.nameEg}" هو ${matchedProd.stock} فقط ولا يكفي لخصم ${productQty}.`,
        };
      }
      setProducts((prev) => {
        const next = deductProductStock(prev, productId, productQty, activeBranch.id);
        persistProductsSafely(next);
        return next;
      });
    }

    setWholesaleCustomers((prev) =>
      prev.map((c) =>
        c.id === customerId
          ? {
              ...c,
              balanceDue: addMoney(c.balanceDue, amount),
              totalPurchased: addMoney(c.totalPurchased || 0, amount),
              lastOrderDate: new Date().toISOString().split('T')[0],
            }
          : c
      )
    );

    const lineUnitPrice = qtyToBill > 0 ? amount / qtyToBill : amount;
    const b2bCartItem: CartItem = {
      product: matchedProd
        ? { ...matchedProd, price: lineUnitPrice }
        : {
            id: `ws-item-${Date.now()}`,
            sku: 'B2B-ITEM',
            barcode: '',
            nameAr: beanName || 'توريد جملة B2B',
            nameEg: beanName || 'توريد جملة B2B',
            nameEn: beanName || 'B2B Supply',
            category: 'specialty_beans',
            price: lineUnitPrice,
            cost: 0,
            stock: 0,
            unit: 'وحدة',
            imageUrl: '',
            lowStockThreshold: 0,
          },
      quantity: qtyToBill,
    };

    const storeDefaultVat = systemSetup.taxRatePercent ?? 14;
    const effectiveTaxRate = taxMeta?.includesVat
      ? taxMeta.vatPercent && taxMeta.vatPercent > 0
        ? taxMeta.vatPercent
        : receiptSettings.taxPricingMode === 'tax_inclusive'
        ? storeDefaultVat
        : 0
      : storeDefaultVat;

    const b2bOrder = buildCompletedInvoice({
      existingInvoices: orders,
      items: [b2bCartItem],
      branchName: activeBranch.name,
      taxNumber: activeBranch.taxNumber,
      cashierName: `${cashierName} (B2B)`,
      orderType: 'takeaway',
      paymentMethod: 'credit',
      customerName: targetCust.businessName,
      customerPhone: targetCust.phone,
      taxRatePercent: effectiveTaxRate,
      receiptSettings: {
        ...receiptSettings,
        taxPricingMode: taxMeta?.includesVat
          ? 'tax_inclusive'
          : receiptSettings.taxPricingMode ?? 'tax_exclusive',
        serviceChargePercent: 0,
        enableServiceCharge: false,
      },
      paidAmount: 0,
      creditDueAmount: amount,
    });
    setOrders((prev) => [b2bOrder, ...prev]);

    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `فاتورة مبيعات جملة B2B (${targetCust.businessName})`,
      description: `${qtyToBill} × ${beanName} — الإجمالي: ${amount.toFixed(2)} ج.م`,
      cashierName,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : cashierName,
      orderNumber: b2bOrder.orderNumber,
      amountImpact: amount,
    });

    return { ok: true };
  };

  const handleCollectWholesalePayment = (
    customerId: string,
    amount: number,
    paymentMethodLabel?: string
  ): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, errorMessage: 'مبلغ التحصيل يجب أن يكون أكبر من صفر.' };
    }
    const targetCust = wholesaleCustomers.find((c) => c.id === customerId);
    if (!targetCust) {
      return { ok: false, errorMessage: 'تعذر العثور على حساب العميل المطلوب تحصيله.' };
    }
    if (amount > targetCust.balanceDue + 0.01) {
      return {
        ok: false,
        errorMessage: `مبلغ التحصيل (${amount.toFixed(2)} ج.م) يتجاوز المديونية القائمة على العميل (${targetCust.balanceDue.toFixed(2)} ج.م).`,
      };
    }

    // Compute + persist the new balance ourselves: the delayed persistence effect may still be
    // debounced when the tab closes, which silently rolled back a recorded B2B collection.
    const suffixForWholesale = getModeStorageKeySuffix(
      systemSetup.businessType || 'restaurant_cafe',
      systemSetup.salonGenderMode
    );
    const nextCustomers = wholesaleCustomers.map((c) =>
      c.id === customerId
        ? { ...c, balanceDue: Math.max(0, subtractMoney(c.balanceDue, amount)) }
        : c
    );
    setWholesaleCustomers(nextCustomers);
    try {
      writeEncryptedJson(`hesba_wholesale_v5_${suffixForWholesale}`, nextCustomers);
    } catch (_e) {
      // Storage quota errors are already surfaced by the persistence effect; keep the flow alive.
    }
    if (amount > 0) {
      const pmLower = (paymentMethodLabel || '').toLowerCase();
      const vaultId: TreasuryVaultId =
        pmLower.includes('بنك') || pmLower.includes('فيزا') || pmLower.includes('شيك')
          ? 'bank_account'
          : pmLower.includes('محفظ') || pmLower.includes('انستا') || pmLower.includes('فودافون')
          ? 'digital_wallet'
          : 'main_safe';
      try {
        const existingVouchers = readSectorScopedHubState<Array<Record<string, unknown>>>(
          'hisba_treasury_vouchers_v1',
          systemSetup.businessType,
          [],
          systemSetup.salonGenderMode
        );
        const now = new Date();
        const voucher = {
          id: `tv-ws-${Date.now()}`,
          type: 'receipt',
          vaultId,
          amount,
          branch: activeBranch.name,
          description: `تحصيل آجل جملة B2B (${targetCust.businessName})${
            paymentMethodLabel ? ` — ${paymentMethodLabel}` : ''
          }`,
          date: now.toISOString().split('T')[0],
          createdAtIso: now.toISOString(),
          reference: `WS-COL-${Math.floor(1000 + Math.random() * 9000)}`,
        };
        writeSectorScopedHubState(
          'hisba_treasury_vouchers_v1',
          systemSetup.businessType,
          [voucher, ...(Array.isArray(existingVouchers) ? existingVouchers : [])],
          systemSetup.salonGenderMode
        );
      } catch (_e) {}
    }

    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `تحصيل دفعة جملة B2B (${targetCust.businessName})`,
      description: `تم تحصيل ${amount.toFixed(2)} ج.م (${paymentMethodLabel || 'الخزينة الرئيسية'})`,
      cashierName,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : cashierName,
      amountImpact: amount,
    });

    return { ok: true };
  };

  const handleAddRecipe = (newRec: BOMRecipe) => {
    if (!requireActivatedLicenseForOperation()) return;
    clearSyncTombstone('recipes', [newRec.id]);
    setRecipes((prev) => [newRec, ...prev]);
  };

  const handleDeleteRecipe = (recipeId: string) => {
    if (!requireActivatedLicenseForOperation()) return;
    setRecipes((prev) => prev.filter((r) => r.id !== recipeId));
    recordSyncDeletion('recipes', [recipeId]);
  };

  const handleSyncRecipeCostToProduct = (
    productId: string,
    newCost: number,
    newPrice?: number
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    setProducts((prev) => {
      const next = prev.map((p) =>
        p.id === productId
          ? {
              ...p,
              cost: newCost,
              price: newPrice !== undefined && newPrice > 0 ? newPrice : p.price,
            }
          : p
      );
      persistProductsSafely(next);
      return next;
    });
  };

  // Guards handleConfirmCloseShift against double execution (fast double click / two tabs):
  // running it twice stamped a duplicate Z-report, a duplicate closing expense and a
  // duplicate treasury sweep voucher for the same shift.
  const closedShiftReportIdsRef = React.useRef<Set<string>>(new Set());

  const handleConfirmCloseShift = (report: ShiftZReport): boolean => {
    if (!requireActivatedLicenseForOperation()) return false;
    const reportKey = `${report.id}|${report.branchId || report.branch}`;
    if (closedShiftReportIdsRef.current.has(reportKey)) return true;
    // A shift report that already exists in the ledger was closed before (double submit, other
    // tab, or a re-opened modal) — never append it a second time.
    if (zReports.some((z) => z.id === report.id)) return true;
    closedShiftReportIdsRef.current.add(reportKey);
    const nowOutTime = new Date().toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });

    // Auto Clock-Out Employee when Shift is Closed (Foodics / Loyverse Attendance Sync)
    // Audit M-07/A-17: a shift used to be paid as a flat 8h whenever its measured duration was
    // missing or shorter than 15 minutes, which silently inflated payroll for quick closes and
    // for shifts opened before the duration was recorded. The measured duration is now the only
    // source of truth and an unmeasurable shift is flagged instead of invented.
    const measuredShiftHours =
      typeof report.shiftDurationHours === 'number' && report.shiftDurationHours > 0
        ? report.shiftDurationHours
        : typeof report.openedAtIso === 'string' && report.openedAtIso
        ? Math.max(
            0,
            (new Date(report.createdAtIso || Date.now()).getTime() -
              new Date(report.openedAtIso).getTime()) /
              3_600_000
          )
        : 0;
    const resolvedShiftHours = Math.round(measuredShiftHours * 100) / 100;
    if (measuredShiftHours <= 0) {
      handleAddAuditLog({
        actionType: 'shift_closed',
        title: 'تسجيل خروج تلقائي بدون مدة وردية',
        description: `الوردية ${report.shiftNumber || report.id} اتقفلت بدون مدة قابلة للقياس — لم تُحتسب ساعات إضافية في الحضور.`,
        details: 'راجع موعد فتح الوردية إن كان الافتتاح تم قبل تحديث النظام.',
        reason: 'حماية كشوف الرواتب من احتساب ساعات غير حقيقية',
        cashierName: report.cashierName || 'النظام',
        approvedBy: 'النظام (تلقائي)',
        amountImpact: 0,
      });
    }
    setEmployees((prev) =>
      prev.map((emp) => {
        if (
          emp.name.trim() === report.cashierName.trim() ||
          report.cashierName.includes(emp.name.trim())
        ) {
          return {
            ...emp,
            checkOutTime: nowOutTime,
            lastShiftHours: resolvedShiftHours,
            totalHoursThisMonth: roundQuantity((emp.totalHoursThisMonth || 0) + resolvedShiftHours),
          };
        }
        return emp;
      })
    );

    setZReports((prev) => {
      const next = [report, ...prev];
      try {
        const activeMode = systemSetup.businessType || 'restaurant_cafe';
        const suffix = getModeStorageKeySuffix(activeMode, systemSetup.salonGenderMode);
        writeEncryptedJson(`hesba_zreports_v5_${suffix}`, next, licenseState.deviceSerial);
      } catch (_e) {}
      return next;
    });
    // ACCOUNTING (audit H-08): the shift is closed only once its Z-report is on the ledger. If the
    // save above failed, the drawer would be reported as closed while nothing recorded it.
    const zReportStorageKey = `hesba_zreports_v5_${getModeStorageKeySuffix(
      systemSetup.businessType || 'restaurant_cafe',
      systemSetup.salonGenderMode
    )}`;
    const savedReports = loadStoredState<ShiftZReport[]>(zReportStorageKey, []);
    if (!Array.isArray(savedReports) || !savedReports.some((z) => z.id === report.id)) {
      closedShiftReportIdsRef.current.delete(reportKey);
      handleAddAuditLog({
        actionType: 'shift_closed',
        title: `فشل تقفيل الوردية ${report.shiftNumber}: لم يُحفظ تقرير Z`,
        description: 'محاولة تقفيل وردية لم تُكتمل لأن تقرير التقفيل لم يُكتب في الذاكرة المشفّرة.',
        details: 'أعد المحاولة، وإذا تكرر الفشل راجع مساحة التخزين المتاحة على الجهاز.',
        reason: 'منع إقفال الدرج بدون مستند محاسبي',
        cashierName: report.cashierName || 'النظام',
        approvedBy: 'النظام (حماية محاسبية)',
        amountImpact: 0,
      });
      return false;
    }
    pushStoreZReportRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      report,
    }).catch(() => {});

    // If cashier entered extra expenses before closing, add them to Expenses log
    const extraExpenseDiff = Math.max(
      0,
      subtractMoney(report.drawerPayouts || 0, computedDrawerExpensesSum)
    );
    if (extraExpenseDiff > 0) {
      const closeNowIso = new Date().toISOString();
      const closingExpense: Expense = {
        id: `exp-close-${Date.now()}`,
        title: report.extraExpensesTitle
          ? `مصاريف وردية (${report.shiftNumber}): ${report.extraExpensesTitle}`
          : `مصاريف نقدية مسجلة عند تقفيل الوردية (${report.shiftNumber})`,
        category: 'مشتريات ومصاريف وردية',
        amount: extraExpenseDiff,
        date: closeNowIso.split('T')[0],
        createdAtIso: closeNowIso,
        branch: report.branch,
        paymentMethod: 'كاش من الدرج',
        vaultId: 'cashier_drawer',
        approvedBy: report.cashierName,
      };
      setExpenses((prev) => {
        const nextExp = [closingExpense, ...prev];
        try {
          const activeMode = systemSetup.businessType || 'restaurant_cafe';
          const suffix = getModeStorageKeySuffix(activeMode, systemSetup.salonGenderMode);
          writeEncryptedJson(`hesba_expenses_v5_${suffix}`, nextExp, licenseState.deviceSerial);
        } catch (expenseWriteErr) {
          // ACCOUNTING (audit H-09): a closing expense that never reached the ledger is a shift that
          // reports a lower drawer outflow than it really had — never drop it silently.
          console.error('فشل حفظ مصروف تقفيل الوردية:', expenseWriteErr);
          handleAddAuditLog({
            actionType: 'drawer_payout',
            title: `فشل حفظ مصروف تقفيل الوردية (${report.shiftNumber})`,
            description: `مبلغ ${extraExpenseDiff.toFixed(2)} ج.م لم يُكتب في سجل المصاريف.`,
            details: String(expenseWriteErr instanceof Error ? expenseWriteErr.message : expenseWriteErr),
            reason: 'حماية تقرير الوردية من نقص المصاريف',
            cashierName: report.cashierName || 'النظام',
            approvedBy: 'النظام (حماية محاسبية)',
            amountImpact: extraExpenseDiff,
          });
        }
        return nextExp;
      });
      pushStoreExpenseRealtime({
        user: cloudUser,
        brandName: receiptSettings.cafeName || 'حِسبة POS',
        businessType: systemSetup.businessType || 'restaurant_cafe',
        expense: closingExpense,
      }).catch(() => {});
    }

    setDrawerPayoutsTotal(0);

    // Record automatic Treasury Receipt Voucher when net cash is swept from Cashier Drawer into Main Safe
    const netCashToSafe = Math.max(
      0,
      subtractMoney(report.actualCashCounted || 0, report.openingCash || 0)
    );
    if (netCashToSafe > 0) {
      try {
        const existingVouchers = readSectorScopedHubState<Array<Record<string, unknown>>>(
          'hisba_treasury_vouchers_v1',
          systemSetup.businessType,
          [],
          systemSetup.salonGenderMode
        );
        const alreadyRecorded = (Array.isArray(existingVouchers) ? existingVouchers : []).some(
          (v) => v && v.id === `tv-z-${report.id}`
        );
        if (!alreadyRecorded) {
          const nowIso = new Date().toISOString();
          const sweepVoucher = {
            id: `tv-z-${report.id}`,
            type: 'receipt',
            vaultId: 'main_safe',
            amount: netCashToSafe,
            branch: report.branch || activeBranch.name,
            description: `توريد نقدية تقفيل وردية (${report.shiftNumber}) للخزينة الرئيسية — ${report.cashierName}`,
            date: nowIso.split('T')[0],
            createdAtIso: nowIso,
            reference: report.shiftNumber,
          };
          writeSectorScopedHubState(
            'hisba_treasury_vouchers_v1',
            systemSetup.businessType,
            [sweepVoucher, ...(Array.isArray(existingVouchers) ? existingVouchers : [])],
            systemSetup.salonGenderMode
          );
        }
      } catch (sweepErr) {
        // ACCOUNTING (audit H-09): the drawer was emptied into the safe, so a lost sweep voucher
        // leaves the main safe short by that amount with nothing explaining it.
        console.error('فشل تسجيل سند توريد تقفيل الوردية:', sweepErr);
        handleAddAuditLog({
          actionType: 'drawer_payout',
          title: `فشل تسجيل سند توريد الخزينة (${report.shiftNumber})`,
          description: `مبلغ ${netCashToSafe.toFixed(2)} ج.م انتقل من الدرج إلى الخزينة دون سند.`,
          details: String(sweepErr instanceof Error ? sweepErr.message : sweepErr),
          reason: 'حماية مطابقة الخزينة الرئيسية',
          cashierName: report.cashierName || 'النظام',
          approvedBy: 'النظام (حماية محاسبية)',
          amountImpact: netCashToSafe,
        });
      }
    }

    // The shift is only marked closed now that the Z-report, its closing expense and the treasury
    // sweep voucher are all on disk (audit H-08).
    completeShiftSessionClose();

    const totalDiff =
      report.totalDifferenceAllMethods ?? report.difference;

    handleAddAuditLog({
      actionType: 'shift_closed',
      title: `تقفيل الوردية وتسليم الإيراد (${report.shiftNumber})`,
      description: `كاش مسلَّم: ${report.actualCashCounted.toFixed(2)} ج (المطلوب: ${report.expectedCash.toFixed(2)} ج) | فيزا: ${(report.actualVisaCounted ?? report.visaTotal).toFixed(2)} ج | إنستا باي/محافظ: ${(report.actualInstapayCounted ?? report.instapayTotal).toFixed(2)} ج`,
      details:
        Math.abs(totalDiff) < 0.01
          ? 'الوردية مظبوطة ومطابقة تماماً (كاش + فيزا + محافظ)'
          : totalDiff < 0
          ? `إجمالي عجز في الوردية: ${Math.abs(totalDiff).toFixed(2)} ج.م`
          : `إجمالي زيادة في الوردية: +${totalDiff.toFixed(2)} ج.م`,
      reason: report.notes || 'تقفيل وتسليم الوردية اليومية',
      cashierName: report.cashierName,
      approvedBy: 'تقرير تقفيل الوردية اليومي',
      amountImpact: Math.abs(totalDiff),
    });

    // 🛡️ OFFLINE STORAGE VAULT: Save mirror snapshot to local IndexedDB Vault (Tier 2 Local Storage)
    saveSnapshotToVault({
      storeName: receiptSettings.cafeName,
      businessType: systemSetup.businessType,
      source: `z_report_${report.shiftNumber}`,
    });

    // 💾 AUTO-BACKUP: Automatically download a full system snapshot file to the computer's hard drive if enabled
    if (isAutoBackupOnZReportEnabled()) {
      try {
        triggerLocalFileBackupDownload({
          shiftNumber: report.shiftNumber,
          businessType: systemSetup.businessType,
          storeName: receiptSettings.cafeName,
        });
      } catch (_downloadErr) {
        console.warn('Auto backup download skipped:', _downloadErr);
      }
    }
    return true;
  };

  const persistProductsSafely = (
    nextProducts: Product[],
    modeOverride?: BusinessActivityMode,
    salonGenderOverride?: 'men_barber' | 'women_salon' | 'both'
  ) => {
    const targetMode = modeOverride || systemSetup.businessType || 'restaurant_cafe';
    const targetSalonGender =
      (salonGenderOverride || systemSetup.salonGenderMode) === 'women_salon'
        ? 'women_salon'
        : 'men_barber';
    const suffix = getModeStorageKeySuffix(targetMode, targetSalonGender);
    const filtered = nextProducts.filter((p) =>
      isProductMatchingMode(p, targetMode, targetSalonGender)
    );
    const storageKey = `hesba_products_v5_${suffix}`;
    try {
      writeEncryptedJson(storageKey, filtered, licenseState.deviceSerial);
      return true;
    } catch (_err) {
      try {
        const slimProducts = filtered.map((p) => ({
          ...p,
          imageUrl:
            p.imageUrl && p.imageUrl.length > 60000 ? undefined : p.imageUrl,
        }));
        writeEncryptedJson(storageKey, slimProducts, licenseState.deviceSerial);
        return true;
      } catch (persistErr) {
        // Both attempts failed: the stock change lived only in memory and would be lost on
        // refresh. Surface it loudly instead of silently pretending the write succeeded.
        console.error('CRITICAL: تعذر حفظ ملف الأصناف على الجهاز.', persistErr);
        try {
          setStorageWriteError(
            'تعذر حفظ تعديلات الأصناف على مساحة التخزين (الذاكرة ممتلئة). برجاء أخذ نسخة احتياطية فوراً وإفراغ مساحة على الجهاز.'
          );
        } catch (_stateErr) {
          // ignore
        }
        return false;
      }
    }
  };

  const handleUpdateProductStock = (productId: string, newStock: number): boolean => {
    if (!requireActivatedLicenseForOperation()) return false;
    setProducts((prev) => {
      const next = setAbsoluteProductStock(prev, productId, newStock, activeBranch.id);
      persistProductsSafely(next);
      return next;
    });
    return true;
  };

  const handleTransferStockBetweenBranches = (params: {
    productId: string;
    sourceBranchId: string;
    sourceBranchName: string;
    targetBranchId: string;
    targetBranchName: string;
    quantity: number;
    isExternalCentralSupply?: boolean;
  }): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    const result = transferStockBetweenBranches({
      products,
      productId: params.productId,
      sourceBranchId: params.sourceBranchId,
      sourceBranchName: params.sourceBranchName,
      targetBranchId: params.targetBranchId,
      targetBranchName: params.targetBranchName,
      quantity: params.quantity,
      activeBranchId: activeBranch.id,
      isExternalCentralSupply: params.isExternalCentralSupply,
    });
    if (!result.ok) {
      return { ok: false, errorMessage: result.errorMessage };
    }
    setProducts(result.nextProducts);
    persistProductsSafely(result.nextProducts);
    const matchedProd = products.find((p) => p.id === params.productId);
    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `تحويل مخزني بين الفروع (${matchedProd?.nameEg || params.productId})`,
      description: `تم تحويل ${params.quantity} من ${params.sourceBranchName} إلى ${params.targetBranchName}`,
      cashierName,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : `مدير الفرع (${cashierName})`,
    });
    return { ok: true };
  };

  const handleAddManualBatchLot = (params: {
    productId: string;
    branchId: string;
    branchName: string;
    batchNumber: string;
    quantity: number;
    unitCost: number;
    expiryDate?: string;
    supplierName?: string;
  }) => {
    if (!requireActivatedLicenseForOperation()) return;
    setProducts((prev) => {
      const next = addManualBatchLotToProduct({
        products: prev,
        productId: params.productId,
        branchId: params.branchId,
        branchName: params.branchName,
        batchNumber: params.batchNumber,
        quantity: params.quantity,
        unitCost: params.unitCost,
        expiryDate: params.expiryDate,
        supplierName: params.supplierName,
        activeBranchId: activeBranch.id,
      });
      persistProductsSafely(next);
      return next;
    });
  };

  const handleAddProduct = (prod: Product) => {
    if (!requireActivatedLicenseForOperation()) return;
    const stamped: Product = {
      ...prod,
      activityMode: prod.activityMode || systemSetup.businessType || 'restaurant_cafe',
    };
    clearSyncTombstone('products', [stamped.id]);
    setProducts((prev) => {
      const next = [stamped, ...prev];
      persistProductsSafely(next);
      return next;
    });
  };

  const handleEditProduct = (updatedProd: Product) => {
    if (!requireActivatedLicenseForOperation()) return;
    const stamped: Product = {
      ...updatedProd,
      activityMode: updatedProd.activityMode || systemSetup.businessType || 'restaurant_cafe',
    };
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === stamped.id ? stamped : p));
      persistProductsSafely(next);
      return next;
    });
  };

  const handleBulkUpdateProducts = (
    updatedProducts: Product[],
    extraCustomCategories?: DynamicMenuCategory[]
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    const mode = systemSetup.businessType || 'restaurant_cafe';
    const stampedList = updatedProducts.map((p) => ({
      ...p,
      activityMode: p.activityMode || mode,
    }));
    const nextProductIds = new Set(stampedList.map((p) => p.id));
    const removedProductIds = products.filter((p) => !nextProductIds.has(p.id)).map((p) => p.id);
    if (removedProductIds.length > 0) {
      recordSyncDeletion('products', removedProductIds);
    }
    clearSyncTombstone(
      'products',
      stampedList.map((p) => p.id)
    );
    setProducts(stampedList);
    persistProductsSafely(stampedList);
    if (extraCustomCategories) {
      const nextCatIds = new Set(extraCustomCategories.map((c) => c.id));
      const removedCatIds = customCategories
        .filter((c) => !nextCatIds.has(c.id))
        .map((c) => c.id);
      if (removedCatIds.length > 0) {
        recordSyncDeletion('customCategories', removedCatIds);
      }
      clearSyncTombstone(
        'customCategories',
        extraCustomCategories.map((c) => c.id)
      );
      setCustomCategories(extraCustomCategories);
      persistCustomCategoriesSafely(extraCustomCategories);
    }
  };

  const handleImportMenuPackage = (
    pkg: HesbaMenuCatalogPackage,
    importMode: 'replace' | 'merge'
  ) => {
    if (!requireActivatedLicenseForOperation()) return;
    const activeMode = systemSetup.businessType || 'restaurant_cafe';
    const activeGender =
      systemSetup.salonGenderMode === 'women_salon' ? 'women_salon' : 'men_barber';
    const suffix = getModeStorageKeySuffix(activeMode, activeGender);

    const normalizedIncomingProducts: Product[] = pkg.products.map((p, idx) => ({
      ...p,
      activityMode: activeMode,
      id: p.id && p.id.startsWith('prod-') ? p.id : `prod-menu-${Date.now()}-${idx}`,
    }));

    if (importMode === 'replace') {
      try {
        localStorage.setItem(`hisba_preloaded_menu_only_v1_${suffix}`, '1');
      } catch (_e) {}
      const incomingProdIds = new Set(normalizedIncomingProducts.map((p) => p.id));
      const removedProdIds = products.filter((p) => !incomingProdIds.has(p.id)).map((p) => p.id);
      recordSyncDeletion('products', removedProdIds);
      clearSyncTombstone(
        'products',
        normalizedIncomingProducts.map((p) => p.id)
      );
      setProducts(normalizedIncomingProducts);
      persistProductsSafely(normalizedIncomingProducts, activeMode, activeGender);

      const nextCats = Array.isArray(pkg.categories) ? pkg.categories : [];
      const incomingCatIds = new Set(nextCats.map((c) => c.id));
      const removedCatIds = customCategories
        .filter((c) => !incomingCatIds.has(c.id))
        .map((c) => c.id);
      recordSyncDeletion('customCategories', removedCatIds);
      clearSyncTombstone(
        'customCategories',
        nextCats.map((c) => c.id)
      );
      setCustomCategories(nextCats);
      persistCustomCategoriesSafely(nextCats, activeMode, activeGender);
    } else {
      setProducts((prev) => {
        const mergedList = [...prev];
        normalizedIncomingProducts.forEach((incoming) => {
          const existingIdx = mergedList.findIndex(
            (x) =>
              x.id === incoming.id ||
              (incoming.sku && x.sku && x.sku.toLowerCase() === incoming.sku.toLowerCase()) ||
              (x.nameAr === incoming.nameAr && x.category === incoming.category)
          );
          if (existingIdx >= 0) {
            mergedList[existingIdx] = {
              ...mergedList[existingIdx],
              ...incoming,
              id: mergedList[existingIdx].id,
            };
          } else {
            mergedList.unshift(incoming);
          }
        });
        persistProductsSafely(mergedList, activeMode, activeGender);
        return mergedList;
      });

      setCustomCategories((prev) => {
        const map = new Map<string, DynamicMenuCategory>();
        prev.forEach((c) => map.set(c.id, c));
        (pkg.categories || []).forEach((c) => map.set(c.id, c));
        const nextCats = Array.from(map.values()).sort(
          (a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)
        );
        persistCustomCategoriesSafely(nextCats, activeMode, activeGender);
        return nextCats;
      });
    }

    if (pkg.storeName && pkg.storeName.trim()) {
      const cleanName = pkg.storeName.trim();
      setCustomStoreNameForActivity(activeMode, cleanName);
      setReceiptSettings((prev) => {
        const nextSettings = { ...prev, cafeName: cleanName };
        try {
          localStorage.setItem('royal_receipt_settings', JSON.stringify(nextSettings));
        } catch (_e) {}
        return nextSettings;
      });
    }
  };

  const handleAddSupplier = (sup: Supplier) => {
    if (!requireActivatedLicenseForOperation()) return;
    setSuppliers((prev) => [sup, ...prev]);
  };

  const handlePaySupplier = (
    supplierId: string,
    amount: number,
    paymentMethodLabel?: string
  ): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, errorMessage: 'مبلغ السداد يجب أن يكون أكبر من صفر.' };
    }
    const targetSup = suppliers.find((s) => s.id === supplierId);
    if (!targetSup) {
      return { ok: false, errorMessage: 'تعذر العثور على بيانات المورد المطلوب.' };
    }
    if (amount > targetSup.balanceDue + 0.01) {
      return {
        ok: false,
        errorMessage: `مبلغ السداد (${amount.toFixed(2)} ج.م) يتجاوز رصيد المديونية المستحق للمورد (${targetSup.balanceDue.toFixed(2)} ج.م).`,
      };
    }

    setSuppliers((prev) =>
      prev.map((s) =>
        s.id === supplierId
          ? {
              ...s,
              balanceDue: Math.max(0, subtractMoney(s.balanceDue, amount)),
            }
          : s
      )
    );
    const pmLower = (paymentMethodLabel || '').toLowerCase();
    const vaultId: TreasuryVaultId =
      pmLower.includes('بنك') || pmLower.includes('فيزا') || pmLower.includes('شيك')
        ? 'bank_account'
        : pmLower.includes('محفظ') || pmLower.includes('انستا') || pmLower.includes('فودافون')
        ? 'digital_wallet'
        : 'main_safe';
    const nowIso = new Date().toISOString();
    const supExpense: Expense = {
      id: `exp-sup-${Date.now()}`,
      title: `دفعة سداد مورد: ${targetSup.companyName || targetSup.name}`,
      category: 'raw_materials',
      amount,
      date: nowIso.split('T')[0],
      createdAtIso: nowIso,
      branch: activeBranch.name,
      paymentMethod: paymentMethodLabel || 'الخزينة الرئيسية',
      vaultId,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : `مدير الفرع (${cashierName})`,
    };
    setExpenses((prev) => [supExpense, ...prev]);

    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `سداد دفعة لمورد (${targetSup.companyName || targetSup.name})`,
      description: `تم سداد ${amount.toFixed(2)} ج.م (${paymentMethodLabel || 'الخزينة الرئيسية'})`,
      cashierName,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : `مدير الفرع (${cashierName})`,
      amountImpact: amount,
    });

    return { ok: true };
  };

  const recordSupplierCashRefundToSafe = (
    supplierName: string,
    cashRefundToSafe: number
  ) => {
    if (cashRefundToSafe <= 0) return;
    try {
      const existingVouchers = readSectorScopedHubState<Array<Record<string, unknown>>>(
        'hisba_treasury_vouchers_v1',
        systemSetup.businessType,
        [],
        systemSetup.salonGenderMode
      );
      const now = new Date();
      const refundVoucher = {
        id: `tv-sup-ret-${Date.now()}`,
        // ACCOUNTING (audit L-06): a cash refund received back from a supplier is NOT customer
        // revenue — booking it as a 'receipt' credited the customer receivable account 1200.
        type: 'supplier_refund',
        vaultId: 'main_safe',
        amount: cashRefundToSafe,
        branch: activeBranch.name,
        description: `استرداد نقدي من المورد (${supplierName}) — فائض مرتجع مشتريات`,
        date: now.toISOString().split('T')[0],
        createdAtIso: now.toISOString(),
        reference: `SUP-RET-${Math.floor(1000 + Math.random() * 9000)}`,
      };
      writeSectorScopedHubState(
        'hisba_treasury_vouchers_v1',
        systemSetup.businessType,
        [refundVoucher, ...(Array.isArray(existingVouchers) ? existingVouchers : [])],
        systemSetup.salonGenderMode
      );
    } catch (_e) {}
  };

  const handleReturnPurchaseOrder = (
    supplierId: string,
    returnAmount: number,
    items: { productId: string; quantity: number }[]
  ): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    if (!Number.isFinite(returnAmount) || returnAmount <= 0) {
      return { ok: false, errorMessage: 'قيمة مرتجع المشتريات يجب أن تكون أكبر من صفر.' };
    }
    const targetSup = suppliers.find((s) => s.id === supplierId);
    if (!targetSup) {
      return { ok: false, errorMessage: 'تعذر العثور على المورد المحدد.' };
    }
    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, errorMessage: 'يجب اختيار صنف واحد على الأقل لمرتجع المشتريات.' };
    }

    let nextProducts = [...products];
    const totalQty = items.reduce((sum, it) => sum + Math.max(0, it.quantity || 0), 0);
    for (const item of items) {
      if (!item.productId || !Number.isFinite(item.quantity) || item.quantity <= 0) {
        return { ok: false, errorMessage: 'الكمية المرتجعة للمورد غير صالحة.' };
      }
      const matchedProd = nextProducts.find((p) => p.id === item.productId);
      if (!matchedProd) {
        return { ok: false, errorMessage: 'الصنف المراد إرجاعه غير موجود بالمخزن.' };
      }
      if (matchedProd.stock + 0.0001 < item.quantity) {
        return {
          ok: false,
          errorMessage: `الرصيد المتاح للصنف "${matchedProd.nameEg}" (${matchedProd.stock}) لا يكفي لإرجاع ${item.quantity}.`,
        };
      }
      const itemReturnShare =
        totalQty > 0 ? roundMoney((returnAmount * item.quantity) / totalQty) : returnAmount;
      nextProducts = applyPurchaseReturnStock(nextProducts, {
        productId: item.productId,
        quantity: item.quantity,
        returnTotalValue: itemReturnShare,
        branchId: activeBranch.id,
      });
    }

    const cashRefundToSafe = Math.max(0, subtractMoney(returnAmount, targetSup.balanceDue));
    setSuppliers((prev) =>
      prev.map((s) =>
        s.id === supplierId
          ? {
              ...s,
              balanceDue: Math.max(0, subtractMoney(s.balanceDue, returnAmount)),
              totalPurchases: Math.max(0, subtractMoney(s.totalPurchases, returnAmount)),
            }
          : s
      )
    );
    setProducts(nextProducts);
    persistProductsSafely(nextProducts);

    const supDisplayName = targetSup.companyName || targetSup.name;
    recordSupplierCashRefundToSafe(supDisplayName, cashRefundToSafe);

    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `اعتماد مرتجع مشتريات للمورد (${supDisplayName})`,
      description: `إجمالي المرتجع: ${returnAmount.toFixed(2)} ج.م${
        cashRefundToSafe > 0
          ? ` | استرداد نقدي للخزينة الرئيسية: ${cashRefundToSafe.toFixed(2)} ج.م`
          : ''
      }`,
      cashierName,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : `مدير الفرع (${cashierName})`,
      amountImpact: returnAmount,
    });

    return { ok: true };
  };

  const handleReturnSupplierPurchase = (
    supplierId: string,
    returnAmount: number,
    productId?: string,
    quantity?: number
  ): { ok: boolean; errorMessage?: string } => {
    if (productId && quantity !== undefined) {
      return handleReturnPurchaseOrder(supplierId, returnAmount, [{ productId, quantity }]);
    }
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    if (!Number.isFinite(returnAmount) || returnAmount <= 0) {
      return { ok: false, errorMessage: 'قيمة مرتجع المشتريات يجب أن تكون أكبر من صفر.' };
    }
    const targetSup = suppliers.find((s) => s.id === supplierId);
    if (!targetSup) {
      return { ok: false, errorMessage: 'تعذر العثور على المورد المحدد.' };
    }
    const cashRefundToSafe = Math.max(0, subtractMoney(returnAmount, targetSup.balanceDue));
    setSuppliers((prev) =>
      prev.map((s) =>
        s.id === supplierId
          ? {
              ...s,
              balanceDue: Math.max(0, subtractMoney(s.balanceDue, returnAmount)),
              totalPurchases: Math.max(0, subtractMoney(s.totalPurchases, returnAmount)),
            }
          : s
      )
    );
    const supDisplayName = targetSup.companyName || targetSup.name;
    recordSupplierCashRefundToSafe(supDisplayName, cashRefundToSafe);
    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `إشعار مرتجع مالي لمورد (${supDisplayName})`,
      description: `قيمة المرتجع: ${returnAmount.toFixed(2)} ج.م`,
      cashierName,
      approvedBy: userRole === 'admin' ? 'الأونر (المدير العام)' : `مدير الفرع (${cashierName})`,
      amountImpact: returnAmount,
    });
    return { ok: true };
  };

  const handleReceivePurchaseOrder = (
    supplierId: string,
    totalAmount: number,
    paidAmount: number,
    grnItems: { productId: string; quantity: number; unitCost: number; expiryDate?: string }[],
    paymentMethodLabel?: string
  ): { ok: boolean; errorMessage?: string } => {
    if (!requireActivatedLicenseForOperation()) {
      return { ok: false, errorMessage: 'يرجى تفعيل نسخة النظام أولاً.' };
    }
    const targetSup = suppliers.find((s) => s.id === supplierId);
    if (!targetSup) {
      return { ok: false, errorMessage: 'تعذر العثور على المورد المحدد.' };
    }
    if (!Number.isFinite(totalAmount) || totalAmount <= 0) {
      return { ok: false, errorMessage: 'إجمالي إذن الاستلام يجب أن يكون أكبر من صفر.' };
    }
    if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > totalAmount + 0.01) {
      return {
        ok: false,
        errorMessage: 'المبلغ المسدد نقداً يجب ألا يقل عن صفر وألا يتجاوز إجمالي فاتورة المشتريات.',
      };
    }
    if (!Array.isArray(grnItems) || grnItems.length === 0) {
      return { ok: false, errorMessage: 'يجب إضافة صنف واحد على الأقل لإذن الاستلام.' };
    }
    for (const line of grnItems) {
      if (!line.productId || !Number.isFinite(line.quantity) || line.quantity <= 0) {
        return { ok: false, errorMessage: 'تأكد من تحديد الصنف وكمية صالحة أكبر من صفر.' };
      }
      if (!Number.isFinite(line.unitCost) || line.unitCost < 0) {
        return { ok: false, errorMessage: 'تكلفة الوحدة لا يمكن أن تكون قيمة سالبة.' };
      }
    }

    const creditPart = Math.max(0, subtractMoney(totalAmount, paidAmount));
    setSuppliers((prev) =>
      prev.map((sup) =>
        sup.id === supplierId
          ? {
              ...sup,
              totalPurchases: addMoney(sup.totalPurchases, totalAmount),
              balanceDue: addMoney(sup.balanceDue, creditPart),
              lastDelivery: new Date().toISOString().split('T')[0],
            }
          : sup
      )
    );
    const supName = targetSup.companyName || targetSup.name;
    setProducts((prev) => {
      const next = applyPurchaseReceiptStock(prev, grnItems, {
        branchId: activeBranch.id,
        branchName: activeBranch.name,
        supplierName: supName,
        grnRef: `GRN-${Date.now().toString().slice(-6)}`,
      });
      persistProductsSafely(next);
      return next;
    });
    const resolvedMethod = (paymentMethodLabel || '').trim() || 'الخزينة الرئيسية';
    const pmLower = resolvedMethod.toLowerCase();
    const resolvedVaultId: TreasuryVaultId =
      pmLower.includes('بنك') || pmLower.includes('فيزا') || pmLower.includes('شيك')
        ? 'bank_account'
        : pmLower.includes('محفظ') ||
          pmLower.includes('انستا') ||
          pmLower.includes('إنستا') ||
          pmLower.includes('instapay') ||
          pmLower.includes('فودافون')
        ? 'digital_wallet'
        : pmLower.includes('درج')
        ? 'cashier_drawer'
        : 'main_safe';

    if (paidAmount > 0) {
      const nowIso = new Date().toISOString();
      const grnExpense: Expense = {
        id: `exp-grn-${Date.now()}`,
        title: `سداد فاتورة توريد بضاعة وخامات (${supName})`,
        category: 'raw_materials',
        amount: paidAmount,
        date: nowIso.split('T')[0],
        createdAtIso: nowIso,
        branch: activeBranch.name,
        paymentMethod: resolvedMethod,
        vaultId: resolvedVaultId,
        approvedBy:
          userRole === 'admin' ? 'الأونر (المدير العام)' : `مدير الفرع (${cashierName})`,
      };
      setExpenses((prev) => [grnExpense, ...prev]);
    }
    handleAddAuditLog({
      actionType: 'drawer_payout',
      title: `اعتماد إذن استلام بضاعة GRN (${supName})`,
      description: `الإجمالي: ${totalAmount.toFixed(2)} ج.م | المدفوع: ${paidAmount.toFixed(2)} ج.م | الآجل: ${creditPart.toFixed(2)} ج.م`,
      cashierName,
      approvedBy:
        userRole === 'admin' ? 'الأونر (المدير العام)' : `مدير الفرع (${cashierName})`,
      amountImpact: totalAmount,
    });
    return { ok: true };
  };

  const handleAddExpense = (exp: Expense) => {
    if (!requireActivatedLicenseForOperation()) return;
    setExpenses((prev) => [exp, ...prev]);
    pushStoreExpenseRealtime({
      user: cloudUser,
      brandName: receiptSettings.cafeName || 'حِسبة POS',
      businessType: systemSetup.businessType || 'restaurant_cafe',
      expense: exp,
    }).catch(() => {});
  };

  // All drawer-funded expenses recorded in current open shift
  const shiftDrawerExpenses = getOpenShiftDrawerExpenses(expenses, zReports, activeBranch.name);
  const computedDrawerExpensesSum = sumMoney(shiftDrawerExpenses.map((e) => e.amount || 0));
  const effectiveDrawerPayoutsTotal =
    shiftDrawerExpenses.length > 0 ? computedDrawerExpensesSum : drawerPayoutsTotal;

  const handleToggleAttendance = (employeeId: string) => {
    if (!requireActivatedLicenseForOperation()) return;
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.id === employeeId) {
          const isCurrentlyPresent = emp.attendanceStatus === 'present';
          return {
            ...emp,
            attendanceStatus: isCurrentlyPresent ? 'absent' : 'present',
            checkInTime: !isCurrentlyPresent
              ? new Date().toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                })
              : undefined,
          };
        }
        return emp;
      })
    );
  };

  const handleAddEmployee = (emp: Employee) => {
    if (!requireActivatedLicenseForOperation()) return;
    setEmployees((prev) => [emp, ...prev]);
  };

  const handleBarcodeScanned = (product: Product) => {
    setScannedProductForPos(product);
    setActiveTab('pos');
  };

  const lowStockCount = products.filter(
    (p) => p.stock <= p.lowStockThreshold
  ).length;
  const activeKdsCount = kdsTickets.filter(
    (t) => t.status !== 'delivered'
  ).length;
  const occupiedTablesCount = tables.filter(
    (t) => t.status === 'occupied'
  ).length;
  const activeDeliveriesCount = orders.filter(
    (o) =>
      o.orderType === 'delivery' && o.deliveryDetails?.status !== 'delivered'
  ).length;


  // Standalone Customer Display Screen for 2nd Monitor (?app=customer_display)
  const isCdsStandalone =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('app') === 'customer_display';
  if (isCdsStandalone) {
    return <CustomerDisplayStandalone />;
  }

  // Standalone Customer QR Self-Order Storefront (?app=menu)
  const isQrMenuStandalone =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('app') === 'menu';
  if (isQrMenuStandalone) {
    return <CustomerSelfOrderView />;
  }

  // 1. SHOW LOGIN SCREEN FIRST IF NOT AUTHENTICATED (OR IN TEMPORARY BREAK LOCK)
  if (!isAuthenticated) {
    return (
      <>
        <LoginScreen
          branches={branches}
          activeBranch={activeBranch}
          onSelectBranch={handleSelectActiveBranch}
          employees={employees}
          adminPin={adminPin}
          managerPin={managerPin}
          cashierPin={cashierPin}
          cafeName={receiptSettings.cafeName}
          logoUrl={receiptSettings.logoUrl}
          softwareBrandId={systemSetup.softwareBrandId}
          businessType={systemSetup.businessType}
          onSelectBusinessType={handleSelectBusinessType}
          isTemporaryBreakLock={isTemporaryBreakLock}
          lockedCashierName={isTemporaryBreakLock ? cashierName : undefined}
          lockedOpeningFloat={isTemporaryBreakLock ? openingFloat : undefined}
          lastClosedShiftMessage={lastClosedShiftMessage}
          deviceSerial={licenseState.deviceSerial}
          isDeviceActivated={licenseState.isActivated}
          licenseState={licenseState}
          onOpenLicenseModal={() => {
            setIsLicenseModalOpen(true);
          }}
          dedicatedMode={dedicatedMode}
          onChangeDedicatedMode={handleChangeDedicatedMode}
          pairedDevices={pairedDevices}
          onReactivateDeviceWithCode={handleReactivateDeviceWithCode}
          onOpenDevicesModal={() => setIsDevicesModalOpen(true)}
          onLoginAsOwner={handleLoginAsOwner}
          onLoginAsCashier={handleLoginAsCashier}
          onLoginSuccess={handleUnifiedLoginSuccess}
          isDeviceLocked={Boolean(getLockedDeviceActivity())}
          webSyncSession={webSyncSession}
          webSyncConnected={webSyncConnected}
          colorMode={colorMode}
          onToggleColorMode={toggleColorMode}
        />

        <DeviceSetupWizardModal
          isOpen={isSetupWizardOpen}
          onClose={() => setIsSetupWizardOpen(false)}
          deviceSerial={licenseState.deviceSerial}
          currentBusinessType={systemSetup.businessType || 'restaurant_cafe'}
          currentSalonGender={
            systemSetup.salonGenderMode === 'women_salon'
              ? 'women_salon'
              : 'men_barber'
          }
          currentStoreName={receiptSettings.cafeName}
          currentDedicatedMode={dedicatedMode}
          licenseState={licenseState}
          onCompleteSetup={({
            activityMode,
            salonGenderMode,
            dedicatedMode: nextDedicated,
            customStoreName,
            nextLicenseState,
          }) => {
            if (customStoreName && customStoreName.trim()) {
              setCustomStoreNameForActivity(activityMode, customStoreName.trim());
            }
            handleChangeDedicatedMode(nextDedicated);
            handleSelectBusinessType(activityMode, salonGenderMode, false);
            setLicenseState(nextLicenseState);
            if (customStoreName && customStoreName.trim()) {
              setReceiptSettings((prev) => {
                const updated = { ...prev, cafeName: customStoreName.trim() };
                try {
                  localStorage.setItem('royal_receipt_settings', JSON.stringify(updated));
                } catch (_e) {}
                return updated;
              });
            }
            pushDeviceStateToLocalBridge(true);
          }}
        />

        <DevicesAndAppsModal
          isOpen={isDevicesModalOpen}
          onClose={() => setIsDevicesModalOpen(false)}
          dedicatedMode={dedicatedMode}
          onChangeDedicatedMode={handleChangeDedicatedMode}
          pairedDevices={pairedDevices}
          onUpdatePairedDevices={handleUpdatePairedDevices}
          branches={branches}
          activeBranch={activeBranch}
          businessType={systemSetup.businessType}
          storeName={receiptSettings.cafeName}
          onForceSyncNow={handleTriggerManualCloudSync}
          webSyncSession={webSyncSession}
          webSyncConnected={webSyncConnected}
          webConnectedDevices={webConnectedDevices}
          onWebSyncSessionChange={setWebSyncSession}
          lastCloudSyncTime={
            lastCloudSyncIso
              ? new Date(lastCloudSyncIso).toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit',
                })
              : null
          }
        />

        <LicenseActivationModal
          isOpen={isLicenseModalOpen}
          onClose={() => {
            setIsLicenseModalOpen(false);
          }}
          licenseState={licenseState}
          onUpdateLicenseState={setLicenseState}
          currentBusinessType={systemSetup.businessType}
          onSelectBusinessType={handleSelectBusinessType}
          onOpenSaasPortal={() => {
            setIsLicenseModalOpen(false);
            setIsSaasPortalOpen(true);
          }}
        />

        <SaasSubscriptionPortalModal
          isOpen={isSaasPortalOpen}
          onClose={() => setIsSaasPortalOpen(false)}
          deviceSerial={licenseState.deviceSerial}
          businessType={systemSetup.businessType || 'restaurant_cafe'}
          storeName={receiptSettings.cafeName}
          onLicenseUpdated={(nextState) => setLicenseState(nextState)}
        />

        {import.meta.env.DEV && (
          <div
            dir="rtl"
            className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-2xl bg-[#050C0A]/95 text-white border border-emerald-500/40 px-3 py-2 shadow-2xl backdrop-blur-md"
          >
            <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 font-mono text-[10px] font-extrabold">
              DEV
            </span>
            <a
              href="/owner-drive-sync"
              className="h-8 px-3 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#050C0A] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>استوديو المالك و Google Drive</span>
            </a>
          </div>
        )}
      </>
    );
  }

  // POS Session Lock evaluation for this render (only applies to cashier sessions; Admin/Manager switch freely)
  const isPosSessionLocked =
    isPosSessionArmed &&
    userRole === 'cashier' &&
    isAuthenticated &&
    activeTab === 'pos' &&
    !isPosSessionUnlocked;

  // 2. AUTHENTICATED APP VIEW
  const useManagementSidebar =
    dedicatedMode !== 'pos' &&
    dedicatedMode !== 'kds' &&
    userRole !== 'cashier' &&
    activeTab !== 'pos';

  const isPosOperationalTab = (tab: ActiveTab): boolean =>
    tab === 'pos' ||
    tab === 'tables' ||
    tab === 'delivery' ||
    tab === 'kds' ||
    (tab === 'inventory' && permissions.cashier.canEditPrices);

  const resolvedNavTab: ActiveTab =
    dedicatedMode === 'kds'
      ? 'kds'
      : (dedicatedMode === 'pos' || userRole === 'cashier') && !isPosOperationalTab(activeTab)
      ? 'pos'
      : activeTab;

  const handleNavTabSelect = (tab: ActiveTab) => {
    if (dedicatedMode === 'kds') {
      setActiveTab('kds');
      return;
    }
    if ((dedicatedMode === 'pos' || userRole === 'cashier') && !isPosOperationalTab(tab)) {
      setActiveTab('pos');
      return;
    }
    setActiveTab(tab);
  };

  const renderInnerApp = () => (
    <div
      data-sector={activeSectorKey}
      className={`flex flex-col text-[var(--md-sys-color-on-surface)] activity-${
        systemSetup.businessType || 'restaurant_cafe'
      } theme-${systemSetup.themeId} ${
        activeTab === 'pos'
          ? 'h-[100dvh] overflow-hidden bg-[var(--md-sys-color-surface-container-low)]'
          : 'min-h-screen bg-[var(--md-sys-color-surface)]'
      }`}
    >
      {/* POS Session Lock — PIN gate for cashier sessions with clean close/exit options */}
      {isPosSessionLocked && (
        <PosSessionLockScreen
          cashierName={cashierName}
          branchName={activeBranch.name}
          onVerifyPin={verifyPosSessionPin}
          onUnlock={() => setIsPosSessionUnlocked(true)}
          closeLabel={
            lastNonPosTabRef.current && lastNonPosTabRef.current !== 'pos'
              ? 'العودة للشاشة السابقة'
              : 'إغلاق'
          }
          onClose={() => {
            const fallbackTab = lastNonPosTabRef.current;
            if (fallbackTab && fallbackTab !== 'pos') {
              setActiveTab(fallbackTab);
            } else {
              handleLogoutToLoginScreen();
            }
          }}
          onSwitchAccount={handleLogoutToLoginScreen}
        />
      )}

      {/* Unified Top Sticky Bar */}
      <div className="shrink-0 bg-[var(--md-sys-color-surface-container-lowest)] z-40">
        {!licenseState.isActivated && (
          <div className="bg-amber-50/90 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 px-3 sm:px-5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold border-b border-amber-200 dark:border-amber-800/60">
            <div className="flex items-center gap-2">
              <span className="md3-status-pip pending shrink-0" />
              <span>
                وضع العرض والمعاينة فقط: يمكنك استكشاف الواجهات بحرية، ولكن إصدار الفواتير وتقفيل الورديات والحفظ الفعلي يتطلب كود تفعيل رسمي من المطور (م. محمد نبيل: 01151586158).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsLicenseModalOpen(true)}
              className="px-3.5 py-1 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-[11px] transition cursor-pointer whitespace-nowrap shrink-0"
            >
              إدخال كود التفعيل
            </button>
          </div>
        )}
        <Header
          branches={branches}
          activeBranch={activeBranch}
          onSelectBranch={setActiveBranch}
          dialect={dialect}
          onChangeDialect={setDialect}
          currency={currency}
          onChangeCurrency={setCurrency}
          userRole={userRole}
          cashierName={cashierName}
          onRequestSwitchRole={(targetRole) => {
            if (targetRole === 'admin') {
              handleOpenAdminLogin();
            } else {
              handleSwitchToCashier();
            }
          }}
          onLogout={handleLogoutToLoginScreen}
          onTakeBreakLock={handleTemporaryBreakLock}
          onOpenShiftClosing={() => {
            if (!requireActivatedLicenseForOperation()) return;
            setIsShiftClosingOpen(true);
          }}
          onOpenReceiptSettings={() => setIsReceiptSettingsOpen(true)}
          onOpenLicenseModal={() => setIsLicenseModalOpen(true)}
          onOpenCloudModal={() => setIsCloudModalOpen(true)}
          isCloudConnected={Boolean(cloudUser) || Boolean(webSyncSession && webSyncConnected)}
          isSyncingCloud={isSyncingCloud}
          licenseTrialDaysLeft={
            licenseState.isActivated
              ? licenseState.licenseDaysLeft
              : licenseState.trialDaysLeft
          }
          isLicenseActivated={licenseState.isActivated}
          isLicenseLifetime={
            licenseState.isActivated &&
            licenseState.expiresAt === null &&
            licenseState.licenseDaysLeft === null
          }
          licenseExpiresAt={licenseState.expiresAt}
          cafeName={receiptSettings.cafeName}
          businessType={systemSetup.businessType}
          onSelectBusinessType={handleSelectBusinessType}
          softwareBrandId={systemSetup.softwareBrandId}
          dedicatedMode={dedicatedMode}
          onOpenDevicesModal={() => setIsDevicesModalOpen(true)}
          onSyncNow={handleTriggerManualCloudSync}
          isOnline={isOnline}
          offlineQueueCount={pendingOutboxCount > 0 ? pendingOutboxCount : !isOnline ? orders.length : 0}
          onOpenQrMenuModal={(tab) => {
            setQrMenuModalInitialTab(tab || 'qr_menu');
            setIsQrMenuModalOpen(true);
          }}
          lowStockCount={lowStockCount}
          activeKdsCount={activeKdsCount}
          occupiedTablesCount={occupiedTablesCount}
          activeDeliveriesCount={activeDeliveriesCount}
          creditCustomersDueCount={
            wholesaleCustomers.filter((c) => c.balanceDue > 0).length
          }
          suppliersDueCount={suppliers.filter((s) => s.balanceDue > 0).length}
          activeTab={activeTab}
          onNavigateTab={(tab) => setActiveTab(tab)}
          colorMode={colorMode}
          onToggleColorMode={toggleColorMode}
        />

        {/* Top Navigation Rail (Shown always on POS/Cashier, or on Mobile/Tablet for Back-Office) */}
        <div className={useManagementSidebar ? 'lg:hidden' : ''}>
          <Navigation
            variant="topbar"
            activeTab={resolvedNavTab}
            onSelectTab={handleNavTabSelect}
            dialect={dialect}
            lowStockCount={lowStockCount}
            kdsCount={activeKdsCount}
            userRole={userRole}
            dedicatedMode={dedicatedMode}
            occupiedTablesCount={occupiedTablesCount}
            activeDeliveriesCount={activeDeliveriesCount}
            kitchenWorkflow={systemSetup.kitchenWorkflow}
            businessType={systemSetup.businessType}
            permissions={permissions}
            onOpenShiftClosing={() => {
              if (!requireActivatedLicenseForOperation()) return;
              setIsShiftClosingOpen(true);
            }}
          />
        </div>
      </div>

      {/* Workspace Body: Enterprise Sidebar (lg+ Back-Office) + Main Viewport */}
      <div className={`flex-1 flex min-h-0 ${activeTab === 'pos' ? 'overflow-hidden' : ''}`}>
        {useManagementSidebar && (
          <Navigation
            variant="sidebar"
            activeTab={resolvedNavTab}
            onSelectTab={handleNavTabSelect}
            dialect={dialect}
            lowStockCount={lowStockCount}
            kdsCount={activeKdsCount}
            userRole={userRole}
            dedicatedMode={dedicatedMode}
            occupiedTablesCount={occupiedTablesCount}
            activeDeliveriesCount={activeDeliveriesCount}
            kitchenWorkflow={systemSetup.kitchenWorkflow}
            businessType={systemSetup.businessType}
            permissions={permissions}
            onOpenShiftClosing={() => {
              if (!requireActivatedLicenseForOperation()) return;
              setIsShiftClosingOpen(true);
            }}
          />
        )}

        {/* Viewport Content Area */}
        <main
          className={`flex-1 min-w-0 min-h-0 ${
            activeTab === 'pos'
              ? 'px-2 sm:px-3 pt-1.5 pb-[60px] md:pb-1.5 flex flex-col overflow-hidden max-w-full w-full'
              : 'p-4 sm:p-6 lg:p-7 pb-24 md:pb-8 max-w-[1600px] mx-auto w-full'
          }`}
        >
        <Suspense fallback={<ViewSuspenseFallback />}>
        {/* v2: شاشات lazy تُحمّل عند أول فتح — الكاشير eager */}
        {/* Live KDS Order Ready Notification Banner with Sound */}
        {kdsReadyBannerTicket && (
          <div className="mb-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <BellRing className="h-4 w-4" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  طلب جاهز للاستلام: {kdsReadyBannerTicket.customerName || `طلب رقم ${kdsReadyBannerTicket.orderNumber.replace(/^#/, '')}`}
                </div>
                <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
                  الأصناف: {kdsReadyBannerTicket.items.map((it) => `${it.quantity}× ${it.name}`).join(' ، ')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleUpdateKdsStatus(kdsReadyBannerTicket.id, 'delivered');
                  setKdsReadyBannerTicket(null);
                }}
                className="px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>تم التسليم للعميل</span>
              </button>
              <button
                type="button"
                onClick={() => setKdsReadyBannerTicket(null)}
                className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                title="إخفاء التنبيه"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {(activeTab === 'pos' ||
          (userRole === 'cashier' &&
            activeTab !== 'tables' &&
            activeTab !== 'delivery' &&
            activeTab !== 'kds' &&
            !(activeTab === 'inventory' && permissions.cashier.canEditPrices))) && (
          <>
            {userRole === 'admin' && dedicatedMode !== 'pos' && (
              <div className="mb-1.5 shrink-0 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] px-3.5 py-1.5 flex items-center justify-between text-xs font-semibold shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="md3-status-pip online" />
                  <span>وضع نقطة البيع المباشر — صلاحية المالك</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="px-3 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)] hover:opacity-90 text-[var(--md-sys-color-on-secondary-container)] font-bold text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  <span>العودة للوحة الإدارة</span>
                </button>
              </div>
            )}
            <PosView
              key={`${systemSetup.businessType}-${systemSetup.salonGenderMode || 'men_barber'}`}
              products={products}
              recipes={recipes}
              customCategories={customCategories}
            currentBranch={activeBranch}
            branches={branches}
            currency={currency}
            dialect={dialect}
            isLicenseActivated={licenseState.isActivated}
            openingFloat={openingFloat}
            userRole={userRole}
            cashierName={cashierName}
            adminPin={adminPin}
            managerPin={managerPin}
            taxRatePercent={systemSetup.taxRatePercent ?? 14}
            defaultDeliveryFee={systemSetup.defaultDeliveryFee ?? 25}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            onOrderCompleted={handleOrderCompleted}
            onOpenBarcodeScanner={() => setIsBarcodeOpen(true)}
            onOpenDeliveryCrm={() => setActiveTab('delivery')}
            kdsTickets={kdsTickets}
            onUpdateTicketStatus={handleUpdateKdsStatus}
            permissions={permissions}
            tables={tables}
            drivers={drivers}
            wholesaleCustomers={wholesaleCustomers}
            deliveryCustomers={deliveryCustomers}
            onHoldTableOrder={handleHoldTableOrder}
            onAddProduct={handleAddProduct}
            onEditProduct={handleEditProduct}
            lastOrder={getVisibleInvoicesForRole(orders, userRole, cashierName)[0] || null}
            orders={orders}
            zReports={zReports}
            onReprintOrder={handleReprintOrder}
            onPreviewLastOrder={(ord) => setReceiptOrder(ord)}
            onUpdateOrderPaymentMethod={(orderId, newPaymentMethod) => {
              if (!requireActivatedLicenseForOperation()) return false;
              if (!canUserEditInvoice(userRole)) return false;
              const targetOrder = orders.find((o) => o.id === orderId);
              if (
                !targetOrder ||
                targetOrder.status === 'refunded' ||
                targetOrder.isRefundCreditNote ||
                targetOrder.paymentMethod === 'credit'
              ) {
                return false;
              }
              if (targetOrder.paymentMethod === newPaymentMethod) return true;

              const updatedOrder: Order = {
                ...targetOrder,
                paymentMethod: newPaymentMethod,
                splitCashAmount: undefined,
                splitCardAmount: undefined,
              };
              const oldCash = getOrderCashCollection(targetOrder);
              const newCash = getOrderCashCollection(updatedOrder);
              const cashDelta = subtractMoney(newCash, oldCash);

              setOrders((prev) =>
                prev.map((o) => (o.id === orderId ? updatedOrder : o))
              );

              const isExternalAggregator = Boolean(
                targetOrder.aggregatorPlatform && targetOrder.aggregatorPlatform !== 'direct'
              );
              if (
                cashDelta !== 0 &&
                targetOrder.orderType === 'delivery' &&
                targetOrder.deliveryDetails?.driverId &&
                !isExternalAggregator
              ) {
                const drvId = targetOrder.deliveryDetails.driverId;
                setDrivers((prev) =>
                  prev.map((d) => {
                    if (d.id !== drvId) return d;
                    const nextCollected = Math.max(
                      0,
                      addMoney(d.totalCollectedCashToday, cashDelta)
                    );
                    return {
                      ...d,
                      totalCollectedCashToday: nextCollected,
                      storeDueAmountToday: Math.max(
                        0,
                        subtractMoney(nextCollected, d.earnedCommissionToday)
                      ),
                    };
                  })
                );
              }

              pushStoreOrderRealtime({
                user: cloudUser,
                brandName: receiptSettings.cafeName || 'حِسبة POS',
                businessType: systemSetup.businessType || 'restaurant_cafe',
                order: updatedOrder,
              }).catch(() => {});
              return true;
            }}
            onRecordAuditLog={handleAddAuditLog}
            onAddAuditLog={handleAddAuditLog}
            onAddDrawerPayout={handleAddDrawerPayout}
            shiftDrawerExpenses={shiftDrawerExpenses}
            onEditDrawerPayout={handleEditExpense}
            onDeleteDrawerPayout={handleDeleteExpense}
            onRecordWasteStock={handleRecordWasteStock}
            onApplyPartialRefundRestock={handleApplyPartialRefundRestock}
            onApplyInstantExchangeStock={handleApplyInstantExchangeStock}
            reopenedOrder={reopenedOrderForPos}
            onClearReopenedOrder={() => setReopenedOrderForPos(null)}
            scannedProduct={scannedProductForPos}
            onClearScannedProduct={() => setScannedProductForPos(null)}
            preselectedTable={selectedTableForPos}
            onClearPreselectedTable={() => setSelectedTableForPos(null)}
            preselectedDeliveryCustomer={selectedDeliveryCustomerForPos}
            onClearPreselectedDeliveryCustomer={() =>
              setSelectedDeliveryCustomerForPos(null)
            }
            onRestoreDefaultProducts={handleRestoreDefaultProducts}
            receiptSettings={receiptSettings}
          />
          </>
        )}

        {activeTab === 'tables' && (
          <TablesView
            tables={tables}
            currency={currency}
            dialect={dialect}
            userRole={userRole}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            employees={employees}
            taxRatePercent={systemSetup.taxRatePercent ?? 14}
            taxPricingMode={receiptSettings.taxPricingMode}
            serviceChargePercent={receiptSettings.serviceChargePercent}
            enableServiceCharge={receiptSettings.enableServiceCharge}
            tableActionError={tableActionError}
            onClearTableActionError={() => setTableActionError(null)}
            onSelectTableForOrder={handleSelectTableForOrder}
            onCloseTableTab={handleCloseTableTab}
            onAddTable={handleAddTable}
            onMoveOrMergeTable={handleMoveOrMergeTable}
            onUpdateTableGuests={(tableId, guestCount) =>
              setTables((prev) =>
                prev.map((t) =>
                  t.id === tableId && t.activeOrder
                    ? { ...t, activeOrder: { ...t.activeOrder, guestCount } }
                    : t
                )
              )
            }
          />
        )}

        {activeTab === 'delivery' && (
          <DeliveryView
            drivers={drivers}
            orders={orders}
            deliveryCustomers={deliveryCustomers}
            branches={branches}
            activeBranch={activeBranch}
            onAddBranch={handleAddBranch}
            currency={currency}
            userRole={userRole}
            permissions={permissions}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            onRequireActivatedLicense={requireActivatedLicenseForOperation}
            onAddDriver={handleAddDriver}
            onSettleDriver={handleSettleDriver}
            onUpdateOrderStatus={handleUpdateDeliveryOrderStatus}
            onReassignOrderDriver={handleReassignOrderDriver}
            onSaveDeliveryCustomer={handleSaveDeliveryCustomer}
            onImportDeliveryCustomers={handleImportDeliveryCustomers}
            onStartOrderForCustomer={handleStartOrderForDeliveryCustomer}
          />
        )}

        {activeTab === 'kds' && (
          <KdsView
            tickets={kdsTickets.map((ticket) => ({
              id: ticket.id,
              orderNumber: ticket.orderNumber,
              branch: ticket.branch,
              customerName: ticket.customerName,
              timestamp: ticket.timestamp,
              createdAtIso: ticket.createdAtIso,
              elapsedMinutes: ticket.elapsedMinutes,
              status: ticket.status,
              items: (ticket.items || []).map((item) => ({
                name: item.name,
                quantity: item.quantity,
                category: item.category,
                grind: item.grind,
                modifiersText: item.modifiersText,
                notes: item.notes,
              })),
            }))}
            branches={branches}
            activeBranch={activeBranch}
            userRole={userRole}
            permissions={permissions}
            onUpdateTicketStatus={handleUpdateKdsStatus}
          />
        )}

        {/* Executive ERP Views — Protected by Role & Granular Permissions Matrix */}
        {(userRole === 'admin' ||
          (userRole === 'manager' && Boolean(permissions.manager.canViewNetProfits))) &&
          activeTab === 'dashboard' && (
          <DashboardView
            key={`${systemSetup.businessType}-${systemSetup.salonGenderMode || 'men_barber'}`}
            orders={orders}
            products={products}
            expenses={expenses}
            zReports={zReports}
            recipes={recipes}
            auditLogs={auditLogs}
            branches={branches}
            currency={currency}
            dialect={dialect}
            cashierName={cashierName}
            branchName={activeBranch.name}
            storeName={receiptSettings.cafeName}
            onSaveStoreName={(newName) =>
              handleSaveReceiptSettings({
                ...receiptSettings,
                cafeName: newName,
              })
            }
            openingFloat={openingFloat}
            shiftOpenHour={systemSetup.shiftOpenHour ?? 9}
            shiftCloseHour={systemSetup.shiftCloseHour ?? 23}
            businessType={systemSetup.businessType}
            onNavigateTab={(tab) => setActiveTab(tab)}
            onViewOrderReceipt={(order: Order) => setReceiptOrder(order)}
            onOpenShiftClosing={() => {
              if (!requireActivatedLicenseForOperation()) return;
              setIsShiftClosingOpen(true);
            }}
            onOpenQrMenuModal={(tab) => {
              setQrMenuModalInitialTab(tab || 'qr_menu');
              setIsQrMenuModalOpen(true);
            }}
            isCloudConnected={Boolean(cloudUser) || Boolean(webSyncSession && webSyncConnected)}
            isOnline={isOnline}
            isSyncingCloud={isSyncingCloud}
            storeCloudCode={webSyncSession?.storeCode || getActiveStoreCloudCode(cloudUser?.uid)}
            pendingOutboxCount={pendingOutboxCount}
            liveFeedState={liveStoreFeed}
            onSyncNow={handleTriggerManualCloudSync}
            onOpenCloudModal={() => setIsCloudModalOpen(true)}
          />
        )}

        {(userRole === 'admin' ||
          (userRole === 'manager' && Boolean(permissions.manager.canEditMenu)) ||
          (userRole === 'cashier' && Boolean(permissions.cashier.canEditPrices))) &&
          activeTab === 'inventory' && (
          <InventoryView
            key={`${systemSetup.businessType}-${systemSetup.salonGenderMode || 'men_barber'}`}
            products={products}
            customCategories={customCategories}
            recipes={recipes}
            branches={branches}
            currentBranch={activeBranch}
            currency={currency}
            dialect={dialect}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            userRole={userRole}
            storeName={receiptSettings.cafeName}
            onRecordAuditLog={handleAddAuditLog}
            onUpdateProductStock={handleUpdateProductStock}
            onAddProduct={handleAddProduct}
            onEditProduct={handleEditProduct}
            onBulkUpdateProducts={(updated) => handleBulkUpdateProducts(updated)}
            onImportMenuPackage={handleImportMenuPackage}
            onAddRecipe={handleAddRecipe}
            onDeleteRecipe={handleDeleteRecipe}
            onSyncRecipeCostToProduct={handleSyncRecipeCostToProduct}
            onOpenCloudModal={() => setIsCloudModalOpen(true)}
            onNavigateToPos={() => setActiveTab('pos')}
            onTransferStockBetweenBranches={handleTransferStockBetweenBranches}
            onAddBatchLot={handleAddManualBatchLot}
          />
        )}

        {(userRole === 'admin' ||
          (userRole === 'manager' && permissions.manager.canApproveExpenses !== false)) &&
          activeTab === 'wholesale' && (
          <WholesaleView
            key={`${systemSetup.businessType}-${systemSetup.salonGenderMode || 'men_barber'}`}
            customers={wholesaleCustomers}
            products={products}
            currency={currency}
            dialect={dialect}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            taxRatePercent={systemSetup.taxRatePercent ?? 14}
            taxPricingMode={receiptSettings.taxPricingMode}
            storeName={receiptSettings.cafeName}
            onAddCustomer={handleAddWholesaleCustomer}
            onRecordWholesaleSale={handleRecordWholesaleSale}
            onCollectPayment={handleCollectWholesalePayment}
            onRequireActivatedLicense={requireActivatedLicenseForOperation}
          />
        )}

        {(userRole === 'admin' ||
          (userRole === 'manager' && permissions.manager.canReceiveSupplies !== false)) &&
          activeTab === 'suppliers' && (
          <SuppliersView
            key={`${systemSetup.businessType}-${systemSetup.salonGenderMode || 'men_barber'}`}
            suppliers={suppliers}
            products={products}
            currency={currency}
            dialect={dialect}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            storeName={receiptSettings.cafeName}
            onAddSupplier={handleAddSupplier}
            onPaySupplier={handlePaySupplier}
            onReturnSupplierPurchase={handleReturnSupplierPurchase}
            onReturnPurchaseOrder={handleReturnPurchaseOrder}
            onReceivePurchaseOrder={handleReceivePurchaseOrder}
          />
        )}

        {(userRole === 'admin' ||
          (userRole === 'manager' && permissions.manager.canApproveExpenses !== false)) &&
          activeTab === 'expenses' && (
          <ExpensesView
            key={`${systemSetup.businessType}-${systemSetup.salonGenderMode || 'men_barber'}`}
            expenses={expenses}
            orders={orders}
            zReports={zReports}
            branches={branches}
            currentBranch={activeBranch}
            currency={currency}
            dialect={dialect}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            openingFloat={openingFloat}
            onAddExpense={handleAddExpense}
            onEditExpense={handleEditExpense}
            onDeleteExpense={handleDeleteExpense}
            onRequireActivatedLicense={requireActivatedLicenseForOperation}
          />
        )}

        {(userRole === 'admin' ||
          (userRole === 'manager' && permissions.manager.canReceiveSupplies !== false)) &&
          activeTab === 'staff' && (
          <StaffView
            key={`${systemSetup.businessType}-${systemSetup.salonGenderMode || 'men_barber'}`}
            employees={employees}
            currency={currency}
            dialect={dialect}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            onToggleAttendance={handleToggleAttendance}
            onAddEmployee={handleAddEmployee}
            onEditEmployee={(updatedEmp) => {
              if (!requireActivatedLicenseForOperation()) return;
              setEmployees((prev) =>
                prev.map((e) => (e.id === updatedEmp.id ? updatedEmp : e))
              );
            }}
            onRecordPayrollExpense={(title, amount) => {
              if (!requireActivatedLicenseForOperation()) return false;
              if (!Number.isFinite(amount) || amount <= 0) return false;
              const nowIso = new Date().toISOString();
              const payrollExp: Expense = {
                id: `exp-pay-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                title,
                category: 'salaries',
                amount,
                date: nowIso.split('T')[0],
                createdAtIso: nowIso,
                branch: activeBranch.name,
                paymentMethod: 'الخزينة الرئيسية',
                vaultId: 'main_safe',
                approvedBy:
                  userRole === 'admin'
                    ? 'الأونر (المدير العام)'
                    : `مدير الفرع (${cashierName})`,
              };
              setExpenses((prev) => [payrollExp, ...prev]);
              pushStoreExpenseRealtime({
                user: cloudUser,
                brandName: receiptSettings.cafeName || 'حِسبة POS',
                businessType: systemSetup.businessType || 'restaurant_cafe',
                expense: payrollExp,
              }).catch(() => {});
              handleAddAuditLog({
                actionType: 'drawer_payout',
                title,
                description: `صرف رواتب ومستحقات موظفين بقيمة ${amount.toFixed(2)} ج.م`,
                cashierName,
                approvedBy:
                  userRole === 'admin'
                    ? 'الأونر (المدير العام)'
                    : `مدير الفرع (${cashierName})`,
                amountImpact: amount,
              });
              return true;
            }}
          />
        )}

        {(userRole === 'admin' ||
          (userRole === 'manager' && permissions.manager.canCloseShiftZReport !== false)) &&
          activeTab === 'reports' && (
          <ReportsView
            orders={orders}
            expenses={expenses}
            products={products}
            recipes={recipes}
            receiptSettings={receiptSettings}
            zReports={zReports}
            auditLogs={auditLogs}
            currency={currency}
            dialect={dialect}
            branches={branches}
            activeBranch={activeBranch}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            userRole={userRole}
            cashierName={cashierName}
            onDeleteInvoice={userRole === 'admin' ? handleDeleteInvoice : undefined}
            ownerEmail={systemSetup.ownerAlertEmail || 'engmohnabil1@gmail.com'}
            isCloudConnected={Boolean(cloudUser) || Boolean(webSyncSession && webSyncConnected)}
            lastCloudSyncIso={lastCloudSyncIso}
            storeCloudCode={webSyncSession?.storeCode || getActiveStoreCloudCode(cloudUser?.uid)}
            pendingOutboxCount={pendingOutboxCount}
            onSyncNow={handleTriggerManualCloudSync}
            onOpenCloudModal={() => setIsCloudModalOpen(true)}
          />
        )}

        {userRole === 'admin' && activeTab === 'permissions' && (
          <PermissionsView
            permissions={permissions}
            onUpdatePermissions={setPermissions}
            adminPin={adminPin}
            onUpdateAdminPin={setAdminPin}
            managerPin={managerPin}
            onUpdateManagerPin={setManagerPin}
            cashierPin={cashierPin}
            onUpdateCashierPin={setCashierPin}
            receiptSettings={receiptSettings}
            onSaveReceiptSettings={handleSaveReceiptSettings}
            onOpenReceiptSettings={() => setIsReceiptSettingsOpen(true)}
            systemSetup={systemSetup}
            onUpdateSystemSetup={handleSaveSystemSetup}
            branches={branches}
            activeBranch={activeBranch}
            onSelectBranch={handleSelectActiveBranch}
            onUpdateBranches={(nextBranches) => {
              if (!Array.isArray(nextBranches) || nextBranches.length === 0) return;
              const sanitizedBranches = nextBranches
                .map((br) => ({
                  ...br,
                  name: (br.name || '').trim(),
                }))
                .filter((br) => br.name.length > 0);
              if (sanitizedBranches.length === 0) return;

              const renameMap = new Map<string, string>();
              for (const nextBr of sanitizedBranches) {
                const prevBr = branches.find((b) => b.id === nextBr.id);
                if (prevBr && prevBr.name !== nextBr.name) {
                  renameMap.set(prevBr.name, nextBr.name);
                }
              }
              setBranches(sanitizedBranches);
              try {
                localStorage.setItem('hesba_branches_v3', JSON.stringify(sanitizedBranches));
              } catch (_e) {}

              const matchedActive = sanitizedBranches.find((b) => b.id === activeBranch.id);
              if (matchedActive) {
                setActiveBranch(matchedActive);
              }

              if (renameMap.size > 0) {
                setOrders((prev) =>
                  prev.map((o) =>
                    o.branch && renameMap.has(o.branch)
                      ? { ...o, branch: renameMap.get(o.branch)! }
                      : o
                  )
                );
                setExpenses((prev) =>
                  prev.map((ex) =>
                    ex.branch && renameMap.has(ex.branch)
                      ? { ...ex, branch: renameMap.get(ex.branch)! }
                      : ex
                  )
                );
                setZReports((prev) =>
                  prev.map((z) =>
                    z.branch && renameMap.has(z.branch)
                      ? { ...z, branch: renameMap.get(z.branch)! }
                      : z
                  )
                );
                setKdsTickets((prev) =>
                  prev.map((tk) =>
                    tk.branch && renameMap.has(tk.branch)
                      ? { ...tk, branch: renameMap.get(tk.branch)! }
                      : tk
                  )
                );
              }
            }}
          />
        )}

        {userRole === 'admin' && activeTab === 'about' && (
          <AboutSoftwareView
            softwareBrandId={systemSetup.softwareBrandId}
            deviceSerial={licenseState.deviceSerial}
            storeName={receiptSettings.cafeName}
            licenseState={licenseState}
            onOpenLicenseModal={() => setIsLicenseModalOpen(true)}
            onOpenSaasPortal={() => setIsSaasPortalOpen(true)}
          />
        )}
                </Suspense>
      </main>
      </div>

      {/* Thermal Receipt Modal */}
      <ThermalReceiptModal
        order={receiptOrder}
        currency={currency}
        dialect={dialect}
        userRole={userRole}
        businessType={systemSetup.businessType}
        onClose={() => setReceiptOrder(null)}
        receiptSettings={receiptSettings}
        onOpenReceiptSettings={
          userRole === 'admin'
            ? () => {
                setReceiptOrder(null);
                setIsReceiptSettingsOpen(true);
              }
            : undefined
        }
        onEditPrintedOrder={(ord) => {
          setOrderPendingManagerRefund(ord);
        }}
        kitchenWorkflow={systemSetup.kitchenWorkflow}
        instantPrintSkipPreview={systemSetup.instantPrintSkipPreview !== false}
        onToggleSkipPreview={(nextSkip) => {
          handleSaveSystemSetup({
            ...systemSetup,
            instantPrintSkipPreview: nextSkip,
          });
        }}
      />

      {/* Manager Override Modal for Editing/Refunding a Printed Receipt */}
      <AdminPinModal
        isOpen={Boolean(orderPendingManagerRefund)}
        onClose={() => setOrderPendingManagerRefund(null)}
        onSuccess={handleConfirmManagerRefundOrder}
        correctPin={adminPin}
        managerPin={managerPin}
        allowManagerPin={true}
        actionTitle="تعديل / استرجاع فاتورة بعد الطباعة"
        actionDescription={
          orderPendingManagerRefund
            ? `الفاتورة ${orderPendingManagerRefund.orderNumber} بقيمة ${orderPendingManagerRefund.total.toFixed(2)} ج.م — لا يمكن للكاشير تعديل أو إلغاء فاتورة مطبوعة إلا بباسورد مدير الفرع المناوب أو مالك النشاط:`
            : undefined
        }
        requireReason={true}
        reasonOptions={[
          {
            label: 'إعادة فتح الفاتورة في الكاشير لتعديل الأصناف أو الخصم',
            isWaste: false,
          },
          {
            label: 'العميل طلب استرجاع الفاتورة بالكامل (ترجع للمخزن)',
            isWaste: false,
          },
          {
            label: 'خطأ من الكاشير في تسجيل الفاتورة (ترجع للمخزن)',
            isWaste: false,
          },
          {
            label: 'مرتجع بسبب جودة المشروب بعد التحضير (هالك لا يرجع للمخزن)',
            isWaste: true,
          },
        ]}
      />

      {/* Receipt Branding & Logo Settings Modal (Owner Only) */}
      {userRole === 'admin' && (
        <ReceiptSettingsModal
          isOpen={isReceiptSettingsOpen}
          onClose={() => setIsReceiptSettingsOpen(false)}
          settings={receiptSettings}
          onSaveSettings={handleSaveReceiptSettings}
        />
      )}

      {/* Device Serial Licensing Modal */}
      <LicenseActivationModal
        isOpen={isLicenseModalOpen}
        onClose={() => {
          setIsLicenseModalOpen(false);
        }}
        licenseState={licenseState}
        onUpdateLicenseState={setLicenseState}
        currentBusinessType={systemSetup.businessType}
        onSelectBusinessType={handleSelectBusinessType}
        onOpenSaasPortal={() => {
          setIsLicenseModalOpen(false);
          setIsSaasPortalOpen(true);
        }}
      />

      <SaasSubscriptionPortalModal
        isOpen={isSaasPortalOpen}
        onClose={() => setIsSaasPortalOpen(false)}
        deviceSerial={licenseState.deviceSerial}
        businessType={systemSetup.businessType || 'restaurant_cafe'}
        storeName={receiptSettings.cafeName}
        onLicenseUpdated={(nextState) => setLicenseState(nextState)}
      />

      {/* Barcode Scanner Modal */}
      <BarcodeScannerModal
        isOpen={isBarcodeOpen}
        products={products}
        onClose={() => setIsBarcodeOpen(false)}
        onScanSuccess={handleBarcodeScanned}
      />

      {/* Shift Z-Report Closing Modal (Irreversible Blind Close for Cashier!) */}
      <ShiftClosingModal
        isOpen={isShiftClosingOpen}
        onClose={() => setIsShiftClosingOpen(false)}
        orders={orders}
        zReports={zReports}
        currentBranch={activeBranch}
        currency={currency}
        dialect={dialect}
        userRole={userRole}
        cashierName={cashierName}
        openingFloat={openingFloat}
        drawerPayoutsTotal={effectiveDrawerPayoutsTotal}
        shiftDrawerExpenses={shiftDrawerExpenses}
        onEditDrawerPayout={handleEditExpense}
        onDeleteDrawerPayout={handleDeleteExpense}
        adminPin={adminPin}
        managerPin={managerPin}
        canPayoutDirectly={
          userRole === 'admin' ||
          (userRole === 'manager' && permissions?.manager?.canApproveExpenses !== false) ||
          (userRole === 'cashier' && Boolean(permissions?.cashier?.allowManualDrawerOpen))
        }
        blindShiftClosing={systemSetup.blindShiftClosing !== false}
        ownerWhatsappPhone={receiptSettings.ownerWhatsappPhone}
        onRequireActivatedLicense={requireActivatedLicenseForOperation}
        onConfirmCloseShift={handleConfirmCloseShift}
        onFinalCashierShiftLogout={handleFinalCashierShiftLogout}
      />

      {/* Admin Security PIN Modal for Switching Role */}
      <AdminPinModal
        isOpen={isAdminPinModalOpen}
        onClose={() => setIsAdminPinModalOpen(false)}
        onSuccess={handleAdminLoginSuccess}
        correctPin={adminPin}
        allowManagerPin={false}
        actionTitle="دخول لوحة مالك النشاط (الأونر)"
        actionDescription="أدخل الرقم السري الخاص بمالك النشاط (الأونر) فقط لفتح الأرباح الصافية والإعدادات"
      />

      {/* Cloud Sync, Excel Menu Import/Export & Hardware Printer Hub */}
      <CloudAndBackupModal
        isOpen={isCloudModalOpen}
        onClose={() => setIsCloudModalOpen(false)}
        cloudUser={cloudUser}
        lastCloudSyncIso={lastCloudSyncIso}
        cloudSyncError={lastCloudSyncError}
        isSyncingCloud={isSyncingCloud}
        onTriggerManualCloudSync={handleTriggerManualCloudSync}
        products={products}
        onBulkUpdateProducts={(updatedProducts) => {
          const mode = systemSetup.businessType || 'restaurant_cafe';
          const stamped = updatedProducts.map((p) => ({
            ...p,
            activityMode: p.activityMode || mode,
          }));
          setProducts(stamped);
          persistProductsSafely(stamped);
        }}
        currentStoreName={receiptSettings.cafeName}
        currentBusinessType={systemSetup.businessType}
        pendingOutboxCount={pendingOutboxCount}
        webSyncSession={webSyncSession}
        webSyncConnected={webSyncConnected}
        webConnectedDevices={webConnectedDevices}
        onWebSyncSessionChange={setWebSyncSession}
        onFactoryResetNewStore={(cfg) => {
          const nextSetup: SystemSetupConfig = {
            ...systemSetup,
            businessType: cfg.businessType,
          };
          try {
            localStorage.setItem('royal_system_setup', JSON.stringify(nextSetup));
            localStorage.setItem('hisba_business_activity_mode', cfg.businessType);
          } catch (_e) {}

          const nextReceipt: ReceiptSettings = {
            ...receiptSettings,
            cafeName: cfg.storeName,
            taxNumber: cfg.taxNumber,
            commercialRecord: cfg.commercialRecord,
          };
          handleSaveReceiptSettings(nextReceipt);

          // SECURITY (audit C-04): never fall back to a well-known PIN on a fresh store.
          const cleanNewPin = String(cfg.newAdminPin || '').trim();
          if (!/^\d{4,8}$/.test(cleanNewPin)) {
            console.error('تصفير الديمو مرفوض: كود PIN للمدير العام غير صالح.');
            return;
          }
          const encryptedPin = encryptPinForStorage(cleanNewPin);
          setAdminPin(encryptedPin);
          setRolePinHash('admin', encryptedPin);

          void executeDemoDataReset({
            businessType: cfg.businessType,
            salonGender: systemSetup.salonGenderMode,
            resetScope: cfg.resetScope,
            customStoreName: cfg.storeName,
            reloadPage: true,
          });
        }}
      />

      {/* 3 Dedicated Apps & Device Management Modal (Foodics / Square Style) */}
      <DevicesAndAppsModal
        isOpen={isDevicesModalOpen}
        onClose={() => setIsDevicesModalOpen(false)}
        dedicatedMode={dedicatedMode}
        onChangeDedicatedMode={handleChangeDedicatedMode}
        pairedDevices={pairedDevices}
        onUpdatePairedDevices={handleUpdatePairedDevices}
        branches={branches}
        activeBranch={activeBranch}
        businessType={systemSetup.businessType}
        storeName={receiptSettings.cafeName}
        onForceSyncNow={handleTriggerManualCloudSync}
        webSyncSession={webSyncSession}
        webSyncConnected={webSyncConnected}
        webConnectedDevices={webConnectedDevices}
        onWebSyncSessionChange={setWebSyncSession}
        lastCloudSyncTime={
          lastCloudSyncIso
            ? new Date(lastCloudSyncIso).toLocaleTimeString('ar-EG', {
                hour: '2-digit',
                minute: '2-digit',
              })
            : null
        }
      />

      {/* Smart QR Menu, Table Tent Printer & 1-Click WhatsApp Owner Report Hub */}
      <SmartQrMenuModal
        isOpen={isQrMenuModalOpen}
        onClose={() => setIsQrMenuModalOpen(false)}
        initialTab={qrMenuModalInitialTab}
        storeName={receiptSettings.cafeName}
        storeCode={webSyncSession?.storeCode || getActiveStoreCloudCode(cloudUser?.uid)}
        branch={activeBranch}
        businessType={systemSetup.businessType}
        products={products}
        orders={orders}
        zReports={zReports}
        expenses={expenses}
        openingFloat={openingFloat}
        ownerWhatsappPhone={receiptSettings.ownerWhatsappPhone}
        currency={currency}
        dialect={dialect}
        onSubmitCustomerQrOrder={(qrOrder) => {
          const precheck = validateOrderStockAvailability({
            products,
            recipes,
            items: qrOrder.items,
          });
          if (!precheck.ok) {
            return { ok: false, errorMessage: precheck.errorMessage };
          }
          const sequentialQrOrder = buildCompletedInvoice({
            existingInvoices: orders,
            items: qrOrder.items,
            branchName: qrOrder.branch || activeBranch.name,
            taxNumber: activeBranch.taxNumber,
            cashierName: qrOrder.cashierName || 'طلب ذاتي عبر QR Menu',
            orderType: qrOrder.orderType,
            paymentMethod: qrOrder.paymentMethod,
            tableNumber: qrOrder.tableNumber,
            customerName: qrOrder.customerName,
            customerPhone: qrOrder.customerPhone,
            taxRatePercent: systemSetup.taxRatePercent ?? 14,
            receiptSettings,
          });
          return handleOrderCompleted(sequentialQrOrder);
        }}
      />

      <DeviceSetupWizardModal
        isOpen={isSetupWizardOpen}
        onClose={() => setIsSetupWizardOpen(false)}
        deviceSerial={licenseState.deviceSerial}
        currentBusinessType={systemSetup.businessType || 'restaurant_cafe'}
        currentSalonGender={
          systemSetup.salonGenderMode === 'women_salon'
            ? 'women_salon'
            : 'men_barber'
        }
        currentStoreName={receiptSettings.cafeName}
        currentDedicatedMode={dedicatedMode}
        licenseState={licenseState}
        onCompleteSetup={({
          activityMode,
          salonGenderMode,
          dedicatedMode: nextDedicated,
          customStoreName,
          nextLicenseState,
        }) => {
          if (customStoreName && customStoreName.trim()) {
            setCustomStoreNameForActivity(activityMode, customStoreName.trim());
          }
          handleChangeDedicatedMode(nextDedicated);
          handleSelectBusinessType(activityMode, salonGenderMode, false);
          setLicenseState(nextLicenseState);
          if (customStoreName && customStoreName.trim()) {
            setReceiptSettings((prev) => {
              const updated = { ...prev, cafeName: customStoreName.trim() };
              try {
                localStorage.setItem('royal_receipt_settings', JSON.stringify(updated));
              } catch (_e) {}
              return updated;
            });
          }
          pushDeviceStateToLocalBridge(true);
        }}
      />

      {storageWriteError && (
        <div
          dir="rtl"
          role="alert"
          className="fixed top-4 left-4 z-[86] max-w-md rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/95 text-amber-900 dark:text-amber-100 px-4 py-3 shadow-xl flex items-start gap-3"
        >
          <div className="min-w-0 flex-1 text-xs font-bold" title={storageWriteError}>
            {storageWriteError}
          </div>
          <button
            type="button"
            onClick={() => setStorageWriteError(null)}
            aria-label="إغلاق تنبيه التخزين"
            className="px-2 py-1 rounded-full text-amber-700 dark:text-amber-200 hover:bg-amber-200/50 text-[11px] font-bold shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {lastCloudSyncError && !lastPrintToast && (
        <div
          dir="rtl"
          role="alert"
          className="fixed bottom-20 lg:bottom-4 left-4 z-[84] max-w-md rounded-2xl border border-rose-300 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/95 text-rose-900 dark:text-rose-100 px-4 py-3 shadow-xl flex items-center gap-3"
        >
          <div className="min-w-0 flex-1 text-xs font-bold truncate" title={lastCloudSyncError}>
            تعذر تحديث المزامنة السحابية: {lastCloudSyncError}
          </div>
          <button
            type="button"
            onClick={() => void handleTriggerManualCloudSync()}
            className="px-3 py-1 rounded-full bg-rose-700 hover:bg-rose-800 text-white text-[11px] font-bold shrink-0 cursor-pointer whitespace-nowrap"
          >
            إعادة المحاولة
          </button>
          <button
            type="button"
            onClick={() => setLastCloudSyncError(null)}
            aria-label="إغلاق تنبيه المزامنة"
            className="px-2 py-1 rounded-full text-rose-700 dark:text-rose-200 hover:bg-rose-200/50 text-[11px] font-bold shrink-0 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {lastPrintToast && (
        <div
          dir="rtl"
          className="fixed bottom-20 lg:bottom-4 left-4 z-[85] max-w-lg rounded-2xl border border-emerald-400/50 bg-[#0F172A] dark:bg-[#0D131D] text-white px-4 py-3 shadow-2xl flex flex-wrap items-center gap-2.5"
        >
          <div className="h-9 w-9 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
            <Printer className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">
              {lastPrintToast.message}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5">
              {lastPrintToast.directPrinted
                ? 'طباعة مباشرة وقص ورقي تلقائي بين فاتورة العميل والمطبخ'
                : lastPrintToast.pendingKitchenHtml
                ? 'تم فصل فاتورة العميل عن بون المطبخ — أتمم الطباعة أو اطبع المطبخ بضغطة'
                : 'يمكنك توصيل طابعة الشبكة أو USB من إعدادات الطابعة للطباعة الفورية'}
            </div>
          </div>
          {lastPrintToast.pendingKitchenHtml && (
            <button
              type="button"
              onClick={() => {
                const kHtml = lastPrintToast.pendingKitchenHtml;
                if (kHtml) {
                  printHtmlDocumentViaIframe(kHtml, {
                    paperWidth: receiptSettings.paperWidth || '80mm',
                  });
                }
              }}
              className="px-3 py-1.5 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold shrink-0 transition cursor-pointer whitespace-nowrap"
            >
              طباعة بون المطبخ
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const target = lastPrintToast.order;
              setLastPrintToast(null);
              setReceiptOrder(target);
            }}
            className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 transition cursor-pointer whitespace-nowrap"
          >
            معاينة / واتساب
          </button>
          <button
            type="button"
            onClick={() => setLastPrintToast(null)}
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer transition-colors"
            aria-label="إغلاق"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {isAuthenticated &&
        licenseState.isActivated &&
        !pinHardenedDismissed &&
        userRole === 'admin' &&
        (isUsingFactoryDefaultPin(adminPin, 'admin') ||
          isUsingFactoryDefaultPin(managerPin, 'manager') ||
          isUsingFactoryDefaultPin(cashierPin, 'cashier')) && (
          <div
            dir="rtl"
            className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="w-full max-w-md rounded-3xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] shadow-2xl p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                    تأمين رموز الدخول الافتراضية (مالك / مدير / كاشير)
                  </h3>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-1">
                    النسخة المفعّلة لا تزال تستخدم رمزاً افتراضياً من المصنع (
                    {isUsingFactoryDefaultPin(adminPin, 'admin') ? 'الأونر ' : ''}
                    {isUsingFactoryDefaultPin(managerPin, 'manager') ? 'المدير ' : ''}
                    {isUsingFactoryDefaultPin(cashierPin, 'cashier') ? 'الكاشير' : ''}
                    ). يرجى تعيين رمز PIN خاص من 4 إلى 8 أرقام لحماية التقارير المالية والمرتجعات.
                  </p>
                </div>
              </div>
              {forcePinSetupError && (
                <div className="p-3 rounded-2xl bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)] text-xs font-bold">
                  {forcePinSetupError}
                </div>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const p1 = forcePinSetupInput.trim();
                  const p2 = forcePinSetupConfirm.trim();
                  if (!/^\d{4,8}$/.test(p1)) {
                    setForcePinSetupError('يجب أن يتكون الرمز الجديد من 4 إلى 8 أرقام.');
                    return;
                  }
                  if (p1 === '1234' || p1 === '0000' || p1 === '2222') {
                    setForcePinSetupError('يرجى اختيار رمز غير الرموز الافتراضية.');
                    return;
                  }
                  if (p1 !== p2) {
                    setForcePinSetupError('الرمزان غير متطابقين.');
                    return;
                  }
                  // OWNER DECISION (factory PINs): the operator may only dismiss this gate once NO
                  // role is still running a shipped code. Every role must be personalised here, so
                  // the banner cannot `markInitialPinHardened()` while the cashier is still 0000.
                  const stillFactoryRoles: string[] = [];
                  if (isUsingFactoryDefaultPin(managerPin, 'manager')) stillFactoryRoles.push('المدير');
                  if (isUsingFactoryDefaultPin(cashierPin, 'cashier')) stillFactoryRoles.push('الكاشير');
                  const encryptedPin = encryptPinForStorage(p1);
                  setAdminPin(encryptedPin);
                  setRolePinHash('admin', encryptedPin);
                  if (stillFactoryRoles.length > 0) {
                    setForcePinSetupError(
                      `تم تأمين رمز الأونر. باقي تأمين: ${stillFactoryRoles.join(' و ')} — من إعدادات الصلاحيات.`
                    );
                    setForcePinSetupInput('');
                    setForcePinSetupConfirm('');
                    return;
                  }
                  markInitialPinHardened();
                  setPinHardenedDismissed(true);
                  setForcePinSetupInput('');
                  setForcePinSetupConfirm('');
                  setForcePinSetupError('');
                }}
                className="space-y-3 text-xs"
              >
                <div>
                  <label className="block font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                    رمز الأونر الجديد (4-8 أرقام):
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={forcePinSetupInput}
                    onChange={(e) => setForcePinSetupInput(e.target.value)}
                    placeholder="أدخل رمزاً سرياً جديداً"
                    className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-[var(--md-sys-color-on-surface)] mb-1">
                    تأكيد الرمز الجديد:
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    value={forcePinSetupConfirm}
                    onChange={(e) => setForcePinSetupConfirm(e.target.value)}
                    placeholder="أعد إدخال الرمز الجديد"
                    className="w-full h-11 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3.5 font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    required
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="submit"
                    className="w-full h-11 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer transition"
                  >
                    حفظ وتأمين رمز المالك
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      <OfflineIndicator />
    </div>
  );

  return renderInnerApp();
}
