// Operations views (tables / delivery / kitchen display) wiring, extracted
// verbatim from App.tsx renderInnerApp (Phase 7, step 40). App still owns
// every handler and state setter; callbacks are injected under their
// original names so the JSX bodies are unchanged. Loaded on demand
// (React.lazy) from App.
import React from 'react';
import { TablesView } from './TablesView';
import { DeliveryView } from './DeliveryView';
import { KdsView } from './KdsView';
import { KdsBoard } from './kds/KdsBoard';
import type { AppPermissions, Branch, BusinessActivityMode, CafeTable, Currency, DeliveryCustomer, DeliveryDriver, Dialect, Employee, Order, ReceiptSettings, SalonGenderMode, UserRole } from '../types';
import type { KdsTicket } from '../types';

export interface OperationsViewsProps {
  activeTab: string;
  tables: CafeTable[];
  currency: Currency;
  dialect: Dialect;
  userRole: UserRole;
  systemSetup: { businessType?: BusinessActivityMode; salonGenderMode?: SalonGenderMode; taxRatePercent?: number };
  employees: Employee[];
  taxPricingMode: ReceiptSettings['taxPricingMode'];
  serviceChargePercent: number;
  enableServiceCharge: boolean;
  tableActionError: string | null;
  onClearTableActionError: () => void;
  onSelectTableForOrder: (table: CafeTable) => void;
  onCloseTableTab: (table: CafeTable, paymentDetails?: { paymentMethod: 'cash' | 'card' | 'instapay'; paidAmount: number; changeAmount: number; partialItems?: import('../types').CartItem[]; partialItemIndices?: number[] }) => void;
  onAddTable: (...args: any[]) => void;
  onMoveOrMergeTable: (sourceTableId: string, targetTableId: string) => void;
  onUpdateTableGuests: (tableId: string, guestCount: number) => void;
  drivers: DeliveryDriver[];
  orders: Order[];
  deliveryCustomers: DeliveryCustomer[];
  branches: Branch[];
  activeBranch: Branch;
  onAddBranch: (...args: any[]) => void;
  permissions: AppPermissions;
  onRequireActivatedLicense: () => boolean;
  onAddDriver: (...args: any[]) => void;
  onSettleDriver: (...args: any[]) => void;
  onUpdateOrderStatus: (...args: any[]) => void;
  onReassignOrderDriver: (...args: any[]) => void;
  onSaveDeliveryCustomer: (...args: any[]) => void;
  onImportDeliveryCustomers: (...args: any[]) => void;
  onStartOrderForCustomer: (...args: any[]) => void;
  kdsTickets: KdsTicket[];
  onUpdateTicketStatus: (...args: any[]) => void;
}

export function OperationsViews(props: OperationsViewsProps) {
  const activeTab = props.activeTab;
  const tables = props.tables;
  const currency = props.currency;
  const dialect = props.dialect;
  const userRole = props.userRole;
  const systemSetup = props.systemSetup;
  const employees = props.employees;
  const taxPricingMode = props.taxPricingMode;
  const serviceChargePercent = props.serviceChargePercent;
  const enableServiceCharge = props.enableServiceCharge;
  const tableActionError = props.tableActionError;
  const onClearTableActionError = props.onClearTableActionError;
  const onSelectTableForOrder = props.onSelectTableForOrder;
  const onCloseTableTab = props.onCloseTableTab;
  const onAddTable = props.onAddTable;
  const onMoveOrMergeTable = props.onMoveOrMergeTable;
  const onUpdateTableGuests = props.onUpdateTableGuests;
  const onAddBranch = props.onAddBranch;
  const drivers = props.drivers;
  const orders = props.orders;
  const deliveryCustomers = props.deliveryCustomers;
  const branches = props.branches;
  const activeBranch = props.activeBranch;
  const permissions = props.permissions;
  const onRequireActivatedLicense = props.onRequireActivatedLicense;
  const onAddDriver = props.onAddDriver;
  const onSettleDriver = props.onSettleDriver;
  const onUpdateOrderStatus = props.onUpdateOrderStatus;
  const onReassignOrderDriver = props.onReassignOrderDriver;
  const onSaveDeliveryCustomer = props.onSaveDeliveryCustomer;
  const onImportDeliveryCustomers = props.onImportDeliveryCustomers;
  const onStartOrderForCustomer = props.onStartOrderForCustomer;
  const kdsTickets = props.kdsTickets;
  const onUpdateTicketStatus = props.onUpdateTicketStatus;
  const receiptSettings = { taxPricingMode: props.taxPricingMode, serviceChargePercent: props.serviceChargePercent, enableServiceCharge: props.enableServiceCharge };
  const setTables = (updater: (prev: CafeTable[]) => CafeTable[]) => { const next = updater(props.tables); props.onUpdateTableGuests(next[0]?.id || '', next[0]?.activeOrder?.guestCount || 0); };

  // SECURITY (audit T7-wiring): زر تبديل واجهة المطبخ الجديدة اختيارية فقط.
  // القانون الحالي في KdsView: الكاشير بدون صلاحية call-center يرى فرعه فقط،
  // وغيره يرى الكل — نكرر نفس القاعدة حرفيًا هنا حتى لا تتسرب تذاكر فرع آخر.
  // الحالة الافتراضية «قديمة» ولا تتغير إلا بضغطة صريحة من المستخدم.
  const canSwitchKdsBranches =
    userRole !== 'cashier' || Boolean(permissions?.cashier?.canAccessCallCenter);
  const [useNewKdsUi, setUseNewKdsUi] = React.useState<boolean>(() => {
    try {
      return localStorage.getItem('hisba_ui_kds_v2') === '1';
    } catch {
      return false;
    }
  });
  const toggleNewKdsUi = () => {
    setUseNewKdsUi((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('hisba_ui_kds_v2', next ? '1' : '0');
      } catch {
        // التخزين غير متاح — التبديل يبقى في الذاكرة فقط
      }
      return next;
    });
  };
  // زمن الانتظار: نفس معادلة KdsView الحالية بالحرف (createdAtIso، وإلا القيمة المخزنة)
  const kdsNowMs = React.useMemo(() => Date.now(), [kdsTickets]);
  const toLiveKdsTicket = (ticket: KdsTicket): KdsTicket => {
    let elapsedMinutes = Math.max(0, ticket.elapsedMinutes || 0);
    if (ticket.createdAtIso) {
      const createdTs = Date.parse(ticket.createdAtIso);
      if (Number.isFinite(createdTs)) {
        elapsedMinutes = Math.max(0, Math.floor((kdsNowMs - createdTs) / 60_000));
      }
    }
    return { ...ticket, elapsedMinutes };
  };

  return (
    <>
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
            onClearTableActionError={() => onClearTableActionError()}
            onSelectTableForOrder={onSelectTableForOrder}
            onCloseTableTab={onCloseTableTab}
            onAddTable={onAddTable}
            onMoveOrMergeTable={onMoveOrMergeTable}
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
            onAddBranch={onAddBranch}
            currency={currency}
            userRole={userRole}
            permissions={permissions}
            businessType={systemSetup.businessType}
            salonGenderMode={systemSetup.salonGenderMode}
            onRequireActivatedLicense={onRequireActivatedLicense}
            onAddDriver={onAddDriver}
            onSettleDriver={onSettleDriver}
            onUpdateOrderStatus={onUpdateOrderStatus}
            onReassignOrderDriver={onReassignOrderDriver}
            onSaveDeliveryCustomer={onSaveDeliveryCustomer}
            onImportDeliveryCustomers={onImportDeliveryCustomers}
            onStartOrderForCustomer={onStartOrderForCustomer}
          />
        )}

        {activeTab === 'kds' && (
          <>
            <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3.5 py-2 text-xs font-semibold text-[var(--md-sys-color-on-surface)]">
              <span>واجهة المطبخ — {useNewKdsUi ? 'الجديدة (shadcn)' : 'الحالية'}</span>
              <button
                type="button"
                onClick={toggleNewKdsUi}
                className="px-3 py-1 rounded-full bg-[var(--md-sys-color-secondary-container)] hover:opacity-90 text-[var(--md-sys-color-on-secondary-container)] font-bold text-xs transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {useNewKdsUi ? 'العودة للواجهة الحالية' : 'تجربة الواجهة الجديدة'}
              </button>
            </div>
            {useNewKdsUi ? (
              <KdsBoard
                tickets={kdsTickets
                  .filter(
                    (ticket) =>
                      canSwitchKdsBranches ||
                      !activeBranch?.name ||
                      (ticket.branch || branches[0]?.name) === activeBranch.name,
                  )
                  .map(toLiveKdsTicket)}
                onAdvanceTicket={(ticket) => {
                  const nextStatus =
                    ticket.status === 'new'
                      ? 'preparing'
                      : ticket.status === 'preparing'
                        ? 'ready'
                        : ticket.status === 'ready'
                          ? 'delivered'
                          : ticket.status;
                  if (nextStatus !== ticket.status) {
                    onUpdateTicketStatus(ticket.id, nextStatus);
                  }
                }}
              />
            ) : (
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
            onUpdateTicketStatus={onUpdateTicketStatus}
          />
            )}
          </>
        )}
    </>
  );
}
