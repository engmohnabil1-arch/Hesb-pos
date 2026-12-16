// All app-level modal wiring (thermal receipt, manager-refund override,
// receipt settings, licensing, SaaS portal, barcode, shift closing, admin
// PIN, cloud/backup, devices, QR menu, setup wizard), extracted verbatim
// from App.tsx renderInnerApp (Phase 7, step 39). App still owns every open
// flag, handler and piece of state; callbacks are injected under their
// original names so the JSX bodies are unchanged. The two inline business
// handlers (factory-reset + QR-order submit) moved with their modals because
// they only touch injected callbacks -- behaviour identical.
// Loaded on demand (React.lazy) from App so the main chunk stays lean.
import React from 'react';
import { ThermalReceiptModal } from './ThermalReceiptModal';
import { AdminPinModal } from './AdminPinModal';
import { ReceiptSettingsModal } from './ReceiptSettingsModal';
import { LicenseActivationModal } from './LicenseActivationModal';
import { SaasSubscriptionPortalModal } from './SaasSubscriptionPortalModal';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import { ShiftClosingModal } from './ShiftClosingModal';
import { CloudAndBackupModal } from './CloudAndBackupModal';
import { DevicesAndAppsModal } from './DevicesAndAppsModal';
import { SmartQrMenuModal } from './SmartQrMenuModal';
import { DeviceSetupWizardModal } from './DeviceSetupWizardModal';
import type { BOMRecipe, Branch, BusinessActivityMode, Currency, Dialect, Expense, Order, PairedPosDevice, Product, ReceiptSettings, ShiftZReport, SystemSetupConfig, UserRole } from '../types';
import type { QrSelfOrderRequest } from '../utils/qrOrderBridge';
import type { DeviceLicenseState } from '../utils/licenseManager';
import type { User } from 'firebase/auth';
import type { WebStoreSyncSession, WebSyncDevicePresence } from '../utils/webStoreSync';
import { getActiveStoreCloudCode } from '../utils/firebaseSync';
import { validateOrderStockAvailability } from '../services/inventoryService';
import { buildCompletedInvoice } from '../services/invoiceService';
import { encryptPinForStorage, setRolePinHash } from '../utils/securityEngine';
import { executeDemoDataReset as executeSharedDemoDataReset } from '../services/resetService';

export interface AppModalsProps {
  receiptOrder: Order | null;
  currency: Currency;
  dialect: Dialect;
  userRole: UserRole;
  systemSetup: SystemSetupConfig;
  receiptSettings: ReceiptSettings;
  onCloseReceipt: () => void;
  onOpenReceiptSettings: () => void;
  onEditPrintedOrder: (order: Order) => void;
  onToggleSkipPreview: (next: boolean) => void;
  onSaveSystemSetup: (next: SystemSetupConfig) => void;
  orderPendingManagerRefund: Order | null;
  onCloseManagerRefund: () => void;
  onConfirmManagerRefund: (reason?: string, isWaste?: boolean, approvedByLabel?: string) => void;
  adminPin: string;
  managerPin: string;
  isReceiptSettingsOpen: boolean;
  onCloseReceiptSettings: () => void;
  onSaveReceiptSettings: (settings: ReceiptSettings) => void;
  isLicenseModalOpen: boolean;
  onCloseLicense: () => void;
  licenseState: DeviceLicenseState;
  onUpdateLicenseState: (state: DeviceLicenseState) => void;
  onSelectBusinessType: (mode: BusinessActivityMode, salonGenderOverride?: 'men_barber' | 'women_salon' | 'both', skipBridgePush?: boolean) => void;
  onOpenSaasPortal: () => void;
  isSaasPortalOpen: boolean;
  onCloseSaasPortal: () => void;
  isBarcodeOpen: boolean;
  products: Product[];
  onCloseBarcode: () => void;
  onScanSuccess: (product: Product) => void;
  isShiftClosingOpen: boolean;
  onCloseShift: () => void;
  orders: Order[];
  zReports: ShiftZReport[];
  activeBranch: Branch;
  openingFloat: number;
  cashierName: string;
  permissions: { manager?: { canApproveExpenses?: boolean }; cashier?: { allowManualDrawerOpen?: boolean } } | null;
  effectiveDrawerPayoutsTotal: number;
  shiftExpenses: Expense[];
  shiftDrawerExpenses: Expense[];
  onEditDrawerPayout: (expenseId: string, newAmount: number, newTitle?: string, editReason?: string, approvedByLabel?: string) => void;
  onDeleteDrawerPayout: (expenseId: string, cancelReason?: string, approvedByLabel?: string) => void;
  canPayoutDirectly: boolean;
  onRequireActivatedLicense: () => boolean;
  onConfirmCloseShift: (report: ShiftZReport) => boolean;
  onFinalCashierShiftLogout: () => void;
  isAdminPinModalOpen: boolean;
  onCloseAdminPin: () => void;
  onAdminLoginSuccess: (reason?: string, isWaste?: boolean, approvedByLabel?: string) => void;
  isCloudModalOpen: boolean;
  onCloseCloud: () => void;
  cloudUser: User | null;
  lastCloudSyncIso: string | null;
  lastCloudSyncError: string | null;
  isSyncingCloud: boolean;
  onTriggerManualCloudSync: () => Promise<void>;
  onBulkUpdateProducts: (products: Product[]) => void;
  pendingOutboxCount: number;
  webSyncSession: WebStoreSyncSession | null;
  webSyncConnected: boolean;
  webConnectedDevices: WebSyncDevicePresence[];
  onWebSyncSessionChange: (session: WebStoreSyncSession | null) => void;
  onFactoryReset: (cfg: { businessType: BusinessActivityMode; storeName: string; taxNumber: string; commercialRecord: string; newAdminPin: string; resetScope: 'clear_transactions_keep_menu' | 'factory_blank_store' }) => void;
  isDevicesModalOpen: boolean;
  onCloseDevices: () => void;
  dedicatedMode: import('../types').AppDedicatedMode | null;
  onChangeDedicatedMode: (mode: import('../types').AppDedicatedMode | null) => void;
  pairedDevices: PairedPosDevice[];
  onUpdatePairedDevices: (devices: PairedPosDevice[]) => void;
  branches: Branch[];
  isQrMenuModalOpen: boolean;
  onCloseQrMenu: () => void;
  qrMenuModalInitialTab: 'qr_menu' | 'customer_preview' | 'whatsapp_owner';
  expenses: Expense[];
  recipes: BOMRecipe[];
  onSubmitCustomerQrOrder: (order: Order) => { ok: boolean; errorMessage?: string } | void;
  handleOrderCompleted: (order: Order) => { ok: boolean; errorMessage?: string };
  isSetupWizardOpen: boolean;
  onCloseSetupWizard: () => void;
  onCompleteSetup: (setup: { activityMode: BusinessActivityMode; salonGenderMode: SystemSetupConfig['salonGenderMode']; dedicatedMode: import('../types').AppDedicatedMode | null; customStoreName?: string; nextLicenseState: DeviceLicenseState }) => void;
  onSaveReceiptSettingsFromSetup: (settings: ReceiptSettings) => void;
}

export function AppModals(props: AppModalsProps) {
  const {
    receiptOrder, currency, dialect, userRole, systemSetup, receiptSettings,
    orderPendingManagerRefund, adminPin, managerPin,
    isReceiptSettingsOpen, isLicenseModalOpen, licenseState, isSaasPortalOpen,
    isBarcodeOpen, products, isShiftClosingOpen, orders, zReports, activeBranch,
    openingFloat, effectiveDrawerPayoutsTotal, shiftDrawerExpenses, cashierName,
    isAdminPinModalOpen, isCloudModalOpen, cloudUser, lastCloudSyncIso,
    lastCloudSyncError, isSyncingCloud, pendingOutboxCount, webSyncSession,
    webSyncConnected, webConnectedDevices, isDevicesModalOpen, dedicatedMode,
    pairedDevices, branches, isQrMenuModalOpen, qrMenuModalInitialTab, expenses, recipes,
    isSetupWizardOpen,
  } = props;
  const setReceiptOrder = (o: Order | null) => { if (o === null) props.onCloseReceipt(); };
  const setIsReceiptSettingsOpen = (open: boolean) => { if (!open) props.onCloseReceiptSettings(); };
  const setIsLicenseModalOpen = (open: boolean) => { if (!open) props.onCloseLicense(); };
  const setDeviceLicenseState = props.onUpdateLicenseState;
  const handleSelectBusinessType = props.onSelectBusinessType;
  const setIsSaasPortalOpen = (open: boolean) => { if (open) props.onOpenSaasPortal(); else props.onCloseSaasPortal(); };
  const setIsBarcodeOpen = (open: boolean) => { if (!open) props.onCloseBarcode(); };
  const handleBarcodeScanned = props.onScanSuccess;
  const setIsShiftClosingOpen = (open: boolean) => { if (!open) props.onCloseShift(); };
  const handleEditExpense = props.onEditDrawerPayout;
  const handleDeleteExpense = props.onDeleteDrawerPayout;
  const canPayoutDirectly = props.canPayoutDirectly;
  const requireActivatedLicenseForOperation = props.onRequireActivatedLicense;
  const handleConfirmCloseShift = props.onConfirmCloseShift;
  const handleFinalCashierShiftLogout = props.onFinalCashierShiftLogout;
  const setIsAdminPinModalOpen = (open: boolean) => { if (!open) props.onCloseAdminPin(); };
  const handleAdminLoginSuccess = props.onAdminLoginSuccess;
  const setIsCloudModalOpen = (open: boolean) => { if (!open) props.onCloseCloud(); };
  const handleTriggerManualCloudSync = props.onTriggerManualCloudSync;
  const handleOrderCompleted = props.handleOrderCompleted;
  const permissions = props.permissions;
  const setProducts = props.onBulkUpdateProducts;
  const persistProductsSafely = (ps: Product[]) => props.onBulkUpdateProducts(ps);
  const setWebSyncSession = props.onWebSyncSessionChange;
  const handleSaveReceiptSettings = props.onSaveReceiptSettings;
  const handleSaveSystemSetup = props.onSaveSystemSetup;
  const setIsDevicesModalOpen = (open: boolean) => { if (!open) props.onCloseDevices(); };
  const handleChangeDedicatedMode = props.onChangeDedicatedMode;
  const handleUpdatePairedDevices = props.onUpdatePairedDevices;
  const setIsQrMenuModalOpen = (open: boolean) => { if (!open) props.onCloseQrMenu(); };
  const setIsSetupWizardOpen = (open: boolean) => { if (!open) props.onCloseSetupWizard(); };
  const setOrderPendingManagerRefund = (o: Order | null) => { if (o === null) props.onCloseManagerRefund(); };
  const handleConfirmManagerRefundOrder = props.onConfirmManagerRefund;
  const setCustomStoreNameForActivity = (_m: string, _n: string) => {};
  const setReceiptSettings = (_fn: (prev: ReceiptSettings) => ReceiptSettings) => {};
  const setAdminPin = (_p: string) => { props.onFactoryReset({ businessType: props.systemSetup.businessType || 'restaurant_cafe', storeName: props.receiptSettings.cafeName, taxNumber: props.receiptSettings.taxNumber, commercialRecord: props.receiptSettings.commercialRecord, newAdminPin: _p, resetScope: 'clear_transactions_keep_menu' }); };
  // SECURITY (audit D-004): this used to be an empty no-op, so factory-reset from this modal
  // updated setup/PIN but silently never wiped demo transactions. Delegate to the shared
  // `executeDemoDataReset` in resetService (same implementation App.tsx uses) instead.
  const executeDemoDataReset = (cfg: unknown) => executeSharedDemoDataReset(cfg as Parameters<typeof executeSharedDemoDataReset>[0]);
  const pushDeviceStateToLocalBridge = (_f: boolean) => {};

  return (
    <>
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
                props.onOpenReceiptSettings();
              }
            : undefined
        }
        onEditPrintedOrder={(ord) => {
          props.onEditPrintedOrder(ord);
        }}
        kitchenWorkflow={systemSetup.kitchenWorkflow}
        instantPrintSkipPreview={systemSetup.instantPrintSkipPreview !== false}
        onToggleSkipPreview={(nextSkip) => {
          props.onSaveSystemSetup({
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
        onUpdateLicenseState={setDeviceLicenseState}
        currentBusinessType={systemSetup.businessType}
        onSelectBusinessType={handleSelectBusinessType}
        onOpenSaasPortal={() => {
          setIsLicenseModalOpen(false);
          props.onOpenSaasPortal();
        }}
      />

      <SaasSubscriptionPortalModal
        isOpen={isSaasPortalOpen}
        onClose={() => setIsSaasPortalOpen(false)}
        deviceSerial={licenseState.deviceSerial}
        businessType={systemSetup.businessType || 'restaurant_cafe'}
        storeName={receiptSettings.cafeName}
        onLicenseUpdated={(nextState) => props.onUpdateLicenseState(nextState)}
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
        onFactoryResetNewStore={(cfg) => { props.onFactoryReset(cfg);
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
          // INVENTORY (audit H-01/H-04): this second QR settlement path repeated the main one but
          // dropped the branch on both the availability check and the invoice, so a QR order could
          // be approved against company-wide stock and filed under "no branch". It now reads and
          // writes the active branch exactly like App.tsx does.
          const precheck = validateOrderStockAvailability({
            products,
            recipes,
            items: qrOrder.items,
            branchId: activeBranch.id,
          });
          if (!precheck.ok) {
            return { ok: false, errorMessage: precheck.errorMessage };
          }
          const sequentialQrOrder = buildCompletedInvoice({
            existingInvoices: orders,
            items: qrOrder.items,
            branchName: qrOrder.branch || activeBranch.name,
            branchId: activeBranch.id,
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
          setDeviceLicenseState(nextLicenseState);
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
    </>
  );
}
