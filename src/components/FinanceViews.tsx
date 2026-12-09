// Finance views (wholesale / suppliers / expenses) wiring, extracted
// verbatim from App.tsx renderInnerApp (Phase 7, step 42). App still owns
// every handler; callbacks are injected under their original names so the
// JSX bodies are unchanged. Loaded on demand (React.lazy) from App.
import React from 'react';
import { WholesaleView } from './WholesaleView';
import { SuppliersView } from './SuppliersView';
import { ExpensesView } from './ExpensesView';
import type { Branch, Currency, Dialect, Expense, Order, Product, ShiftZReport, Supplier, UserRole, WholesaleCustomer } from '../types';

export interface FinanceViewsProps {
  activeTab: string;
  userRole: UserRole;
  permissions: { manager: { canApproveExpenses?: boolean; canReceiveSupplies?: boolean } };
  systemSetup: { businessType?: import('../types').BusinessActivityMode; salonGenderMode?: import('../types').SalonGenderMode; taxRatePercent?: number };
  receiptSettings: { taxPricingMode?: import('../types').ReceiptSettings['taxPricingMode']; cafeName: string };
  wholesaleCustomers: WholesaleCustomer[];
  products: Product[];
  currency: Currency;
  dialect: Dialect;
  onAddCustomer: (...args: any[]) => void;
  onRecordWholesaleSale: (...args: any[]) => void;
  onCollectPayment: (...args: any[]) => void;
  onRequireActivatedLicense: () => boolean;
  suppliers: Supplier[];
  onAddSupplier: (...args: any[]) => void;
  onPaySupplier: (...args: any[]) => void;
  onReturnSupplierPurchase: (...args: any[]) => void;
  onReturnPurchaseOrder: (...args: any[]) => void;
  onReceivePurchaseOrder: (...args: any[]) => void;
  expenses: Expense[];
  orders: Order[];
  zReports: ShiftZReport[];
  branches: Branch[];
  activeBranch: Branch;
  openingFloat: number;
  onAddExpense: (...args: any[]) => void;
  onEditExpense: (...args: any[]) => void;
  onDeleteExpense: (...args: any[]) => void;
}

export function FinanceViews(props: FinanceViewsProps) {
  const activeTab = props.activeTab;
  const userRole = props.userRole;
  const permissions = props.permissions;
  const systemSetup = props.systemSetup;
  const receiptSettings = props.receiptSettings;
  const wholesaleCustomers = props.wholesaleCustomers;
  const products = props.products;
  const currency = props.currency;
  const dialect = props.dialect;
  const onAddCustomer = props.onAddCustomer;
  const onRecordWholesaleSale = props.onRecordWholesaleSale;
  const onCollectPayment = props.onCollectPayment;
  const onRequireActivatedLicense = props.onRequireActivatedLicense;
  const suppliers = props.suppliers;
  const onAddSupplier = props.onAddSupplier;
  const onPaySupplier = props.onPaySupplier;
  const onReturnSupplierPurchase = props.onReturnSupplierPurchase;
  const onReturnPurchaseOrder = props.onReturnPurchaseOrder;
  const onReceivePurchaseOrder = props.onReceivePurchaseOrder;
  const expenses = props.expenses;
  const orders = props.orders;
  const zReports = props.zReports;
  const branches = props.branches;
  const activeBranch = props.activeBranch;
  const openingFloat = props.openingFloat;
  const onAddExpense = props.onAddExpense;
  const onEditExpense = props.onEditExpense;
  const onDeleteExpense = props.onDeleteExpense;

  return (
    <>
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
            onAddCustomer={onAddCustomer}
            onRecordWholesaleSale={onRecordWholesaleSale}
            onCollectPayment={onCollectPayment}
            onRequireActivatedLicense={onRequireActivatedLicense}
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
            onAddSupplier={onAddSupplier}
            onPaySupplier={onPaySupplier}
            onReturnSupplierPurchase={onReturnSupplierPurchase}
            onReturnPurchaseOrder={onReturnPurchaseOrder}
            onReceivePurchaseOrder={onReceivePurchaseOrder}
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
            onAddExpense={onAddExpense}
            onEditExpense={onEditExpense}
            onDeleteExpense={onDeleteExpense}
            onRequireActivatedLicense={onRequireActivatedLicense}
          />
        )}
    </>
  );
}
