// POS host wiring (PosView render + direct-mode banner), extracted
// verbatim from App.tsx renderInnerApp (Phase 7, step 45). App still owns
// every handler and state setter; PosView props are injected under their
// original names so the JSX body is unchanged. Loaded on demand
// (React.lazy) from App.
import React from 'react';
import { PosView } from './PosView';
import { LayoutDashboard } from 'lucide-react';
import type { PosViewProps } from './pos/posViewTypes';

export interface PosViewHostProps extends Omit<PosViewProps, 'onUpdateOrderPaymentMethod' | 'onPreviewLastOrder' | 'onOpenBarcodeScanner' | 'onOpenDeliveryCrm' | 'onClearReopenedOrder' | 'onClearScannedProduct' | 'onClearPreselectedTable' | 'onClearPreselectedDeliveryCustomer'> {
  userRole: PosViewProps['userRole'];
  dedicatedMode: import('../types').AppDedicatedMode | null;
  onBackToDashboard: () => void;
  onUpdateOrderPaymentMethod: PosViewProps['onUpdateOrderPaymentMethod'];
  onPreviewLastOrder: PosViewProps['onPreviewLastOrder'];
  onOpenBarcodeScanner: () => void;
  onOpenDeliveryCrm: () => void;
  onClearReopenedOrder: () => void;
  onClearScannedProduct: () => void;
  onClearPreselectedTable: () => void;
  onClearPreselectedDeliveryCustomer: () => void;
}

export function PosViewHost(props: PosViewHostProps) {
  const userRole = props.userRole;
  const dedicatedMode = props.dedicatedMode;
  const onBackToDashboard = props.onBackToDashboard;
  const onUpdateOrderPaymentMethod = props.onUpdateOrderPaymentMethod;
  const onPreviewLastOrder = props.onPreviewLastOrder;
  const onOpenBarcodeScanner = props.onOpenBarcodeScanner;
  const onOpenDeliveryCrm = props.onOpenDeliveryCrm;
  const onClearReopenedOrder = props.onClearReopenedOrder;
  const onClearScannedProduct = props.onClearScannedProduct;
  const onClearPreselectedTable = props.onClearPreselectedTable;
  const onClearPreselectedDeliveryCustomer = props.onClearPreselectedDeliveryCustomer;
  const products = props.products;
  const recipes = props.recipes;
  const customCategories = props.customCategories;
  const currentBranch = props.currentBranch;
  const branches = props.branches;
  const currency = props.currency;
  const dialect = props.dialect;
  const isLicenseActivated = props.isLicenseActivated;
  const openingFloat = props.openingFloat;
  const cashierName = props.cashierName;
  const adminPin = props.adminPin;
  const managerPin = props.managerPin;
  const taxRatePercent = props.taxRatePercent;
  const defaultDeliveryFee = props.defaultDeliveryFee;
  const businessType = props.businessType;
  const salonGenderMode = props.salonGenderMode;
  const onOrderCompleted = props.onOrderCompleted;
  const kdsTickets = props.kdsTickets;
  const onUpdateTicketStatus = props.onUpdateTicketStatus;
  const permissions = props.permissions;
  const tables = props.tables;
  const drivers = props.drivers;
  const wholesaleCustomers = props.wholesaleCustomers;
  const deliveryCustomers = props.deliveryCustomers;
  const onHoldTableOrder = props.onHoldTableOrder;
  const onAddProduct = props.onAddProduct;
  const onEditProduct = props.onEditProduct;
  const lastOrder = props.lastOrder;
  const orders = props.orders;
  const zReports = props.zReports;
  const onReprintOrder = props.onReprintOrder;
  const onRecordAuditLog = props.onRecordAuditLog;
  const onAddAuditLog = props.onAddAuditLog;
  const onAddDrawerPayout = props.onAddDrawerPayout;
  const shiftDrawerExpenses = props.shiftDrawerExpenses;
  const onEditDrawerPayout = props.onEditDrawerPayout;
  const onDeleteDrawerPayout = props.onDeleteDrawerPayout;
  const onRecordWasteStock = props.onRecordWasteStock;
  const onApplyPartialRefundRestock = props.onApplyPartialRefundRestock;
  const onApplyInstantExchangeStock = props.onApplyInstantExchangeStock;
  const reopenedOrder = props.reopenedOrder;
  const scannedProduct = props.scannedProduct;
  const preselectedTable = props.preselectedTable;
  const preselectedDeliveryCustomer = props.preselectedDeliveryCustomer;
  const onRestoreDefaultProducts = props.onRestoreDefaultProducts;
  const receiptSettings = props.receiptSettings;
  const systemSetup = { businessType: props.businessType, salonGenderMode: props.salonGenderMode };

  return (
    <>
            <PosView
              key={`${systemSetup.businessType}-${systemSetup.salonGenderMode || 'men_barber'}`}
              products={products}
              recipes={recipes}
              customCategories={customCategories}
            currentBranch={currentBranch}
            branches={branches}
            currency={currency}
            dialect={dialect}
            isLicenseActivated={isLicenseActivated}
            openingFloat={openingFloat}
            userRole={userRole}
            cashierName={cashierName}
            adminPin={adminPin}
            managerPin={managerPin}
            taxRatePercent={taxRatePercent}
            defaultDeliveryFee={defaultDeliveryFee}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            onOrderCompleted={onOrderCompleted}
            onOpenBarcodeScanner={onOpenBarcodeScanner}
            onOpenDeliveryCrm={onOpenDeliveryCrm}
            kdsTickets={kdsTickets}
            onUpdateTicketStatus={onUpdateTicketStatus}
            permissions={permissions}
            tables={tables}
            drivers={drivers}
            wholesaleCustomers={wholesaleCustomers}
            deliveryCustomers={deliveryCustomers}
            onHoldTableOrder={onHoldTableOrder}
            onAddProduct={onAddProduct}
            onEditProduct={onEditProduct}
            lastOrder={lastOrder}
            orders={orders}
            zReports={zReports}
            onReprintOrder={onReprintOrder}
            onPreviewLastOrder={onPreviewLastOrder}
            onUpdateOrderPaymentMethod={onUpdateOrderPaymentMethod}
            onRecordAuditLog={onRecordAuditLog}
            onAddAuditLog={onRecordAuditLog}
            onAddDrawerPayout={onAddDrawerPayout}
            shiftDrawerExpenses={shiftDrawerExpenses}
            onEditDrawerPayout={onEditDrawerPayout}
            onDeleteDrawerPayout={onDeleteDrawerPayout}
            onRecordWasteStock={onRecordWasteStock}
            onApplyPartialRefundRestock={onApplyPartialRefundRestock}
            onApplyInstantExchangeStock={onApplyInstantExchangeStock}
            reopenedOrder={reopenedOrder}
            onClearReopenedOrder={onClearReopenedOrder}
            scannedProduct={scannedProduct}
            onClearScannedProduct={onClearScannedProduct}
            preselectedTable={preselectedTable}
            onClearPreselectedTable={onClearPreselectedTable}
            preselectedDeliveryCustomer={preselectedDeliveryCustomer}
            onClearPreselectedDeliveryCustomer={onClearPreselectedDeliveryCustomer}
            onRestoreDefaultProducts={onRestoreDefaultProducts}
            receiptSettings={receiptSettings}
          />
    </>
  );
}
