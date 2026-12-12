// App shell top bar (trial banner + Header + mobile navigation) wiring,
// extracted verbatim from App.tsx renderInnerApp (Phase 7, step 44). App
// still owns every handler and state setter; callbacks are injected under
// their original names so the JSX body is unchanged. Loaded on demand
// (React.lazy) from App.
import React from 'react';
import { Header } from './Header';
import { Navigation } from './Navigation';
import type { ActiveTab, AppDedicatedMode, AppPermissions, Branch, Currency, Dialect, KitchenWorkflowMode, Supplier, UserRole, WholesaleCustomer } from '../types';
import type { DeviceLicenseState } from '../utils/licenseManager';
import type { UiColorMode } from './ui/SaasPrimitives';

export interface AppTopBarProps {
  licenseState: DeviceLicenseState;
  onOpenLicenseModal: () => void;
  branches: Branch[];
  activeBranch: Branch;
  onSelectBranch: (branch: Branch) => void;
  dialect: Dialect;
  onChangeDialect: (d: Dialect) => void;
  currency: Currency;
  onChangeCurrency: (c: Currency) => void;
  userRole: UserRole;
  onOpenAdminLogin: () => void;
  onSwitchToCashier: () => void;
  onLogout: () => void;
  onTakeBreakLock: () => void;
  onRequireActivatedLicense: () => boolean;
  onOpenShiftClosing: () => void;
  onOpenReceiptSettings: () => void;
  onOpenCloudModal: () => void;
  colorMode: UiColorMode;
  toggleColorMode: () => void;
  cashierName: string;
  receiptSettings: { cafeName: string };
  systemSetup: { businessType?: import('../types').BusinessActivityMode; softwareBrandId?: import('../types').SoftwareBrandId; kitchenWorkflow?: KitchenWorkflowMode };
  onSelectBusinessType: (...args: any[]) => void;
  onOpenDevicesModal: () => void;
  onSyncNow: () => Promise<void>;
  isOnline: boolean;
  isSyncingCloud: boolean;
  cloudUser: { uid: string } | null;
  webSyncSession: { storeCode?: string } | null;
  webSyncConnected: boolean;
  suppliers: Supplier[];
  wholesaleCustomers: WholesaleCustomer[];
  orders: { id: string }[];
  pendingOutboxCount: number;
  onOpenQrMenuModal: (tab?: 'qr_menu' | 'customer_preview' | 'whatsapp_owner') => void;
  onOpenQrMenuModalDone: () => void;
  lowStockCount: number;
  activeKdsCount: number;
  occupiedTablesCount: number;
  activeDeliveriesCount: number;
  activeTab: ActiveTab;
  resolvedNavTab: ActiveTab;
  dedicatedMode: AppDedicatedMode | null;
  permissions: AppPermissions;
  useManagementSidebar: boolean;
  /** SECURITY (audit UI-finalize3): الشل الجديد يعمل متى كان التنقّل الإداري ظاهرًا — عندها يُخفى شريط Navigation القديم. */
  useManagementShell?: boolean;
  onSelectTab: (tab: ActiveTab) => void;
  onNavigateTab: (tab: ActiveTab) => void;
}

export function AppTopBar(props: AppTopBarProps) {
  const licenseState = props.licenseState;
  const onOpenLicenseModal = props.onOpenLicenseModal;
  const branches = props.branches;
  const activeBranch = props.activeBranch;
  const onSelectBranch = props.onSelectBranch;
  const dialect = props.dialect;
  const onChangeDialect = props.onChangeDialect;
  const currency = props.currency;
  const onChangeCurrency = props.onChangeCurrency;
  const userRole = props.userRole;
  const onOpenAdminLogin = props.onOpenAdminLogin;
  const onSwitchToCashier = props.onSwitchToCashier;
  const onLogout = props.onLogout;
  const onTakeBreakLock = props.onTakeBreakLock;
  const onRequireActivatedLicense = props.onRequireActivatedLicense;
  const onOpenShiftClosing = props.onOpenShiftClosing;
  const onOpenReceiptSettings = props.onOpenReceiptSettings;
  const onOpenCloudModal = props.onOpenCloudModal;
  const colorMode = props.colorMode;
  const toggleColorMode = props.toggleColorMode;
  const cashierName = props.cashierName;
  const receiptSettings = props.receiptSettings;
  const systemSetup = props.systemSetup;
  const onSelectBusinessType = props.onSelectBusinessType;
  const onOpenDevicesModal = props.onOpenDevicesModal;
  const onSyncNow = props.onSyncNow;
  const isOnline = props.isOnline;
  const isSyncingCloud = props.isSyncingCloud;
  const cloudUser = props.cloudUser;
  const webSyncSession = props.webSyncSession;
  const webSyncConnected = props.webSyncConnected;
  const suppliers = props.suppliers;
  const wholesaleCustomers = props.wholesaleCustomers;
  const orders = props.orders;
  const pendingOutboxCount = props.pendingOutboxCount;
  const onOpenQrMenuModal = props.onOpenQrMenuModal;
  const onOpenQrMenuModalDone = props.onOpenQrMenuModalDone;
  const lowStockCount = props.lowStockCount;
  const activeKdsCount = props.activeKdsCount;
  const occupiedTablesCount = props.occupiedTablesCount;
  const activeDeliveriesCount = props.activeDeliveriesCount;
  const activeTab = props.activeTab;
  const resolvedNavTab = props.resolvedNavTab;
  const dedicatedMode = props.dedicatedMode;
  const permissions = props.permissions;
  const useManagementSidebar = props.useManagementSidebar;
  const useManagementShell = props.useManagementShell ?? false;
  const onSelectTab = props.onSelectTab;
  const onNavigateTab = props.onNavigateTab;

  return (
    <>
      {/* Unified Top Sticky Bar */}
      <div className="shrink-0 bg-[var(--md-sys-color-surface-container-lowest)] z-40">
        {!licenseState.isActivated && (
          <div className="bg-amber-50/90 dark:bg-amber-950/50 text-amber-950 dark:text-amber-100 px-3 sm:px-4 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold border-b border-amber-200 dark:border-amber-800/60">
            <div className="flex items-center gap-1.5">
              <span className="md3-status-pip pending shrink-0" />
              <span>
                وضع العرض والمعاينة فقط: يمكنك استكشاف الواجهات بحرية، ولكن إصدار الفواتير وتقفيل الورديات والحفظ الفعلي يتطلب كود تفعيل رسمي من المطور (م. محمد نبيل: 01151586158).
              </span>
            </div>
            <button
              type="button"
              onClick={() => onOpenLicenseModal()}
              className="px-2.5 py-0.5 rounded-lg bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-[10.5px] transition cursor-pointer whitespace-nowrap shrink-0"
            >
              إدخال كود التفعيل
            </button>
          </div>
        )}
        <Header
          branches={branches}
          activeBranch={activeBranch}
          onSelectBranch={onSelectBranch}
          dialect={dialect}
          onChangeDialect={onChangeDialect}
          currency={currency}
          onChangeCurrency={onChangeCurrency}
          userRole={userRole}
          cashierName={cashierName}
          onRequestSwitchRole={(targetRole) => {
            if (targetRole === 'admin') {
              onOpenAdminLogin();
            } else {
              onSwitchToCashier();
            }
          }}
          onLogout={onLogout}
          onTakeBreakLock={onTakeBreakLock}
          onOpenShiftClosing={() => {
            if (!onRequireActivatedLicense()) return;
            onOpenShiftClosing();
          }}
          onOpenReceiptSettings={() => onOpenReceiptSettings()}
          onOpenLicenseModal={() => onOpenLicenseModal()}
          onOpenCloudModal={() => onOpenCloudModal()}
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
          onSelectBusinessType={onSelectBusinessType}
          softwareBrandId={systemSetup.softwareBrandId}
          dedicatedMode={dedicatedMode}
          onOpenDevicesModal={() => onOpenDevicesModal()}
          onSyncNow={onSyncNow}
          isOnline={isOnline}
          offlineQueueCount={pendingOutboxCount > 0 ? pendingOutboxCount : !isOnline ? orders.length : 0}
          onOpenQrMenuModal={(tab) => {
            onOpenQrMenuModal(tab);
            onOpenQrMenuModalDone();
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
          onNavigateTab={(tab) => onNavigateTab(tab)}
          colorMode={colorMode}
          onToggleColorMode={toggleColorMode}
        />

        {/* SECURITY (audit UI-finalize3): الشريط القديم يظهر فقط خارج الإدارة العادية (وضع pos/kds المخصص)؛ في الإدارة العادية يحل الشل الجديد. */}
        <div className={useManagementSidebar && !useManagementShell ? 'lg:hidden' : 'hidden'}>
          <Navigation
            variant="topbar"
            activeTab={resolvedNavTab}
            onSelectTab={onSelectTab}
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
              if (!onRequireActivatedLicense()) return;
              onOpenShiftClosing();
            }}
          />
        </div>
      </div>
    </>
  );
}
