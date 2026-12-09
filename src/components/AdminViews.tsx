// Admin views (staff / reports / permissions / about) wiring, extracted
// verbatim from App.tsx renderInnerApp (Phase 7, step 43). App still owns
// every handler and setter; callbacks are injected under their original
// names so the JSX bodies are unchanged (the payroll-expense builder and
// the branch-rename cascade stay in App and are injected as single
// callbacks with identical effect). Loaded on demand (React.lazy) from App.
import React from 'react';
import { StaffView } from './StaffView';
import { ReportsView } from './ReportsView';
import { PermissionsView } from './PermissionsView';
import { AboutSoftwareView } from './AboutSoftwareView';
import type { AppPermissions, AuditLogEntry, Branch, Currency, Dialect, Employee, Expense, Order, Product, ReceiptSettings, ShiftZReport, SystemSetupConfig, UserRole } from '../types';
import type { DeviceLicenseState } from '../utils/licenseManager';

export interface AdminViewsProps {
  activeTab: string;
  userRole: UserRole;
  permissions: AppPermissions;
  systemSetup: SystemSetupConfig;
  employees: Employee[];
  currency: Currency;
  dialect: Dialect;
  onToggleAttendance: (employeeId: string) => void;
  onAddEmployee: (emp: Employee) => void;
  onReplaceEmployees: (updater: (prev: Employee[]) => Employee[]) => void;
  onRequireActivatedLicense: () => boolean;
  onRecordPayrollExpense: (title: string, amount: number, paidTo: string) => boolean | void;
  onRecordAuditLog: (...args: any[]) => void;
  orders: Order[];
  expenses: Expense[];
  products: Product[];
  recipes: import('../types').BOMRecipe[];
  receiptSettings: ReceiptSettings;
  zReports: ShiftZReport[];
  auditLogs: AuditLogEntry[];
  branches: Branch[];
  activeBranch: Branch;
  cashierName: string;
  onDeleteInvoice: (orderId: string) => void;
  cloudUser: { uid: string } | null;
  webSyncSession: { storeCode?: string } | null;
  webSyncConnected: boolean;
  lastCloudSyncIso: string | null;
  pendingOutboxCount: number;
  onSyncNow: () => Promise<void>;
  onOpenCloudModal: () => void;
  onUpdatePermissions: (next: AppPermissions) => void;
  onUpdateAdminPin: (pin: string) => void;
  onUpdateManagerPin: (pin: string) => void;
  onUpdateCashierPin: (pin: string) => void;
  onSaveReceiptSettings: (next: ReceiptSettings) => void;
  onOpenReceiptSettings: () => void;
  onUpdateSystemSetup: (next: SystemSetupConfig) => void;
  onSelectBranch: (branch: Branch) => void;
  onUpdateBranches: (nextBranches: Branch[]) => void;
  licenseState: DeviceLicenseState;
  adminPin: string;
  managerPin: string;
  cashierPin: string;
  onOpenLicenseModal: () => void;
  onOpenSaasPortal: () => void;
}

export function AdminViews(props: AdminViewsProps) {
  const activeTab = props.activeTab;
  const userRole = props.userRole;
  const permissions = props.permissions;
  const systemSetup = props.systemSetup;
  const employees = props.employees;
  const currency = props.currency;
  const dialect = props.dialect;
  const onToggleAttendance = props.onToggleAttendance;
  const onAddEmployee = props.onAddEmployee;
  const onReplaceEmployees = props.onReplaceEmployees;
  const onRequireActivatedLicense = props.onRequireActivatedLicense;
  const onRecordPayrollExpense = props.onRecordPayrollExpense;
  const onRecordAuditLog = props.onRecordAuditLog;
  const orders = props.orders;
  const expenses = props.expenses;
  const products = props.products;
  const recipes = props.recipes;
  const receiptSettings = props.receiptSettings;
  const zReports = props.zReports;
  const auditLogs = props.auditLogs;
  const branches = props.branches;
  const activeBranch = props.activeBranch;
  const cashierName = props.cashierName;
  const onDeleteInvoice = props.onDeleteInvoice;
  const cloudUser = props.cloudUser;
  const webSyncSession = props.webSyncSession;
  const webSyncConnected = props.webSyncConnected;
  const lastCloudSyncIso = props.lastCloudSyncIso;
  const pendingOutboxCount = props.pendingOutboxCount;
  const onSyncNow = props.onSyncNow;
  const onOpenCloudModal = props.onOpenCloudModal;
  const onUpdatePermissions = props.onUpdatePermissions;
  const onUpdateAdminPin = props.onUpdateAdminPin;
  const onUpdateManagerPin = props.onUpdateManagerPin;
  const onUpdateCashierPin = props.onUpdateCashierPin;
  const onSaveReceiptSettings = props.onSaveReceiptSettings;
  const onOpenReceiptSettings = props.onOpenReceiptSettings;
  const onUpdateSystemSetup = props.onUpdateSystemSetup;
  const onSelectBranch = props.onSelectBranch;
  const onUpdateBranches = props.onUpdateBranches;
  const licenseState = props.licenseState;
  const adminPin = props.adminPin;
  const managerPin = props.managerPin;
  const cashierPin = props.cashierPin;
  const onOpenLicenseModal = props.onOpenLicenseModal;
  const onOpenSaasPortal = props.onOpenSaasPortal;
  const getActiveStoreCloudCode = (_uid?: string) => { void _uid; return props.webSyncSession?.storeCode || ''; };

  return (
    <>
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
            onToggleAttendance={onToggleAttendance}
            onAddEmployee={onAddEmployee}
            onEditEmployee={(updatedEmp) => {
              if (!onRequireActivatedLicense()) return;
              onReplaceEmployees((prev) =>
                prev.map((e) => (e.id === updatedEmp.id ? updatedEmp : e))
              );
            }}
            onRecordPayrollExpense={onRecordPayrollExpense}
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
            onDeleteInvoice={userRole === 'admin' ? onDeleteInvoice : undefined}
            ownerEmail={systemSetup.ownerAlertEmail || 'engmohnabil1@gmail.com'}
            isCloudConnected={Boolean(cloudUser) || Boolean(webSyncSession && webSyncConnected)}
            lastCloudSyncIso={lastCloudSyncIso}
            storeCloudCode={webSyncSession?.storeCode || getActiveStoreCloudCode(cloudUser?.uid)}
            pendingOutboxCount={pendingOutboxCount}
            onSyncNow={onSyncNow}
            onOpenCloudModal={() => onOpenCloudModal()}
          />
        )}

        {userRole === 'admin' && activeTab === 'permissions' && (
          <PermissionsView
            permissions={permissions}
            onUpdatePermissions={onUpdatePermissions}
            adminPin={adminPin}
            onUpdateAdminPin={onUpdateAdminPin}
            managerPin={managerPin}
            onUpdateManagerPin={onUpdateManagerPin}
            cashierPin={cashierPin}
            onUpdateCashierPin={onUpdateCashierPin}
            receiptSettings={receiptSettings}
            onSaveReceiptSettings={onSaveReceiptSettings}
            onOpenReceiptSettings={() => onOpenReceiptSettings()}
            systemSetup={systemSetup}
            onUpdateSystemSetup={onUpdateSystemSetup}
            branches={branches}
            activeBranch={activeBranch}
            onSelectBranch={onSelectBranch}
            onUpdateBranches={onUpdateBranches}
          />
        )}

        {userRole === 'admin' && activeTab === 'about' && (
          <AboutSoftwareView
            softwareBrandId={systemSetup.softwareBrandId}
            deviceSerial={licenseState.deviceSerial}
            storeName={receiptSettings.cafeName}
            licenseState={licenseState}
            onOpenLicenseModal={() => onOpenLicenseModal()}
            onOpenSaasPortal={() => onOpenSaasPortal()}
          />
        )}
    </>
  );
}
