// Executive views (dashboard + inventory) wiring, extracted verbatim from
// App.tsx renderInnerApp (Phase 7, step 41). App still owns every handler
// and state setter; callbacks are injected under their original names so
// the JSX bodies are unchanged (the two inline setters that only flipped
// App-owned flags now call injected openers with identical effect).
// Loaded on demand (React.lazy) from App.
import React from 'react';
import { DashboardView } from './DashboardView';
import { InventoryView } from './InventoryView';
import type { AuditLogEntry, BOMRecipe, Branch, Currency, Dialect, DynamicMenuCategory, Expense, Order, Product, ShiftZReport, StoreRealtimeFeedState, UserRole } from '../types';

export interface ManagementViewsProps {
  activeTab: string;
  userRole: UserRole;
  permissions: { manager: { canViewNetProfits?: boolean; canEditMenu?: boolean; canApproveExpenses?: boolean }; cashier: { canEditPrices?: boolean } };
  systemSetup: { businessType?: import('../types').BusinessActivityMode; salonGenderMode?: import('../types').SalonGenderMode; shiftOpenHour?: number; shiftCloseHour?: number };
  orders: Order[];
  products: Product[];
  expenses: Expense[];
  zReports: ShiftZReport[];
  recipes: BOMRecipe[];
  auditLogs: AuditLogEntry[];
  branches: Branch[];
  currency: Currency;
  dialect: Dialect;
  cashierName: string;
  activeBranch: Branch;
  receiptSettings: { cafeName: string };
  openingFloat: number;
  cloudUser: { uid: string } | null;
  webSyncSession: { storeCode?: string } | null;
  webSyncConnected: boolean;
  isOnline: boolean;
  isSyncingCloud: boolean;
  pendingOutboxCount: number;
  liveStoreFeed: StoreRealtimeFeedState | null;
  customCategories: DynamicMenuCategory[];
  onNavigateTab: (tab: import('../types').ActiveTab) => void;
  onViewOrderReceipt: (order: Order) => void;
  onRequireActivatedLicense: () => boolean;
  onOpenShiftClosing: () => void;
  onOpenQrMenuModal: (tab?: 'qr_menu' | 'customer_preview' | 'whatsapp_owner') => void;
  onOpenCloudModal: () => void;
  onSyncNow: () => Promise<void>;
  onSaveStoreName: (newName: string) => void;
  onRecordAuditLog: (...args: any[]) => void;
  onUpdateProductStock: (...args: any[]) => void;
  // ACCOUNTING (audit H-02): shared branch-scoped waste deduction forwarded to InventoryView.
  onRecordWasteStock?: (...args: any[]) => void;
  onAddProduct: (...args: any[]) => void;
  onEditProduct: (...args: any[]) => void;
  onBulkUpdateProducts: (...args: any[]) => void;
  onImportMenuPackage: (...args: any[]) => void;
  onAddRecipe: (...args: any[]) => void;
  onDeleteRecipe: (...args: any[]) => void;
  onSyncRecipeCostToProduct: (...args: any[]) => void;
  onNavigateToPos: () => void;
  onTransferStockBetweenBranches: (params: { productId: string; sourceBranchId: string; sourceBranchName: string; targetBranchId: string; targetBranchName: string; quantity: number; isExternalCentralSupply?: boolean }) => { ok: boolean; errorMessage?: string };
  onAddBatchLot: (...args: any[]) => void;
}

export function ManagementViews(props: ManagementViewsProps) {
  const activeTab = props.activeTab;
  const userRole = props.userRole;
  const permissions = props.permissions;
  const systemSetup = props.systemSetup;
  const orders = props.orders;
  const products = props.products;
  const expenses = props.expenses;
  const zReports = props.zReports;
  const recipes = props.recipes;
  const auditLogs = props.auditLogs;
  const branches = props.branches;
  const currency = props.currency;
  const dialect = props.dialect;
  const cashierName = props.cashierName;
  const activeBranch = props.activeBranch;
  const receiptSettings = props.receiptSettings;
  const openingFloat = props.openingFloat;
  const cloudUser = props.cloudUser;
  const webSyncSession = props.webSyncSession;
  const webSyncConnected = props.webSyncConnected;
  const isOnline = props.isOnline;
  const isSyncingCloud = props.isSyncingCloud;
  const pendingOutboxCount = props.pendingOutboxCount;
  const liveStoreFeed = props.liveStoreFeed;
  const customCategories = props.customCategories;
  const onNavigateTab = props.onNavigateTab;
  const onViewOrderReceipt = props.onViewOrderReceipt;
  const onRequireActivatedLicense = props.onRequireActivatedLicense;
  const onOpenShiftClosing = props.onOpenShiftClosing;
  const onOpenQrMenuModal = props.onOpenQrMenuModal;
  const onOpenCloudModal = props.onOpenCloudModal;
  const onSyncNow = props.onSyncNow;
  const onSaveStoreName = props.onSaveStoreName;
  const onRecordAuditLog = props.onRecordAuditLog;
  const onUpdateProductStock = props.onUpdateProductStock;
  const onRecordWasteStock = props.onRecordWasteStock;
  const onAddProduct = props.onAddProduct;
  const onEditProduct = props.onEditProduct;
  const onBulkUpdateProducts = props.onBulkUpdateProducts;
  const onImportMenuPackage = props.onImportMenuPackage;
  const onAddRecipe = props.onAddRecipe;
  const onDeleteRecipe = props.onDeleteRecipe;
  const onSyncRecipeCostToProduct = props.onSyncRecipeCostToProduct;
  const onNavigateToPos = props.onNavigateToPos;
  const onTransferStockBetweenBranches = props.onTransferStockBetweenBranches;
  const onAddBatchLot = props.onAddBatchLot;
  const handleSaveReceiptSettings = (_next: unknown) => { void _next; };
  const handleTriggerManualCloudSync = props.onSyncNow;
  const getActiveStoreCloudCode = (uid?: string) => { void uid; return props.webSyncSession?.storeCode || ''; };

  return (
    <>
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
            onNavigateTab={onNavigateTab}
            onViewOrderReceipt={onViewOrderReceipt}
            onOpenShiftClosing={() => {
              if (!onRequireActivatedLicense()) return;
              onOpenShiftClosing();
            }}
            onOpenQrMenuModal={onOpenQrMenuModal}
            isCloudConnected={Boolean(cloudUser) || Boolean(webSyncSession && webSyncConnected)}
            isOnline={isOnline}
            isSyncingCloud={isSyncingCloud}
            storeCloudCode={webSyncSession?.storeCode || getActiveStoreCloudCode(cloudUser?.uid)}
            pendingOutboxCount={pendingOutboxCount}
            liveFeedState={liveStoreFeed}
            onSyncNow={handleTriggerManualCloudSync}
            onOpenCloudModal={onOpenCloudModal}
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
            onRecordAuditLog={onRecordAuditLog}
            onUpdateProductStock={onUpdateProductStock}
            onRecordWasteStock={onRecordWasteStock}
            onAddProduct={onAddProduct}
            onEditProduct={onEditProduct}
            onBulkUpdateProducts={(updated) => onBulkUpdateProducts(updated)}
            onImportMenuPackage={onImportMenuPackage}
            onAddRecipe={onAddRecipe}
            onDeleteRecipe={onDeleteRecipe}
            onSyncRecipeCostToProduct={onSyncRecipeCostToProduct}
            onOpenCloudModal={onOpenCloudModal}
            onNavigateToPos={onNavigateToPos}
            onTransferStockBetweenBranches={onTransferStockBetweenBranches}
            onAddBatchLot={onAddBatchLot}
          />
        )}
    </>
  );
}
