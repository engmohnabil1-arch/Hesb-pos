import React, { useState } from 'react';
import {
  Plus,
  Minus,
  Clock,
  Users,
  Receipt,
  CheckCircle2,
  X,
  CreditCard,
  Banknote,
  Smartphone,
  Split,
  AlertTriangle,
  Lock,
  Check,
  ArrowRightLeft,
  Combine,
  MoveRight,
  CalendarClock,
  Phone,
  Printer,
  UserCheck,
} from 'lucide-react';
import {
  BusinessActivityMode,
  CafeTable,
  Currency,
  Dialect,
  CartItem,
  Employee,
  UserRole,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from '../types';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../services/resetService';
import { Md3KpiGrid, MetricCell, ModalShell, StatusIndicator } from './ui/SaasPrimitives';
import { formatCurrency } from '../utils/formatters';
import { DiningTableGraphic, RealTableIcon } from './DiningTableGraphic';
import {
  getSectorScopedHubStorageKey,
  notifySectorHubChanged,
  readEncryptedOrPlainHubState,
  readSectorScopedHubState,
  writeSectorScopedHubState,
} from '../utils/sectorHubSync';
import {
  getSavedPrinterConfig,
  printHtmlDocumentViaIframe,
  wrapThermalDocumentHtml,
} from '../utils/directPrinter';
import {
  calculateCashChange,
  calculateInvoiceTotals,
  multiplyMoney,
  roundQuantity,
  sumMoney,
} from '../utils/money';

interface TablesViewProps {
  tables: CafeTable[];
  currency: Currency;
  dialect: Dialect;
  onSelectTableForOrder: (table: CafeTable) => void;
  onCloseTableTab: (
    table: CafeTable,
    paymentDetails?: {
      paymentMethod: 'cash' | 'card' | 'instapay';
      paidAmount: number;
      changeAmount: number;
      partialItems?: CartItem[];
      partialItemIndices?: number[];
    }
  ) => void;
  onAddTable: (newTable: Omit<CafeTable, 'id'>) => void;
  onMoveOrMergeTable?: (
    sourceTableId: string,
    targetTableId: string,
    partialItemIndices?: number[]
  ) => void;
  onUpdateTableGuests?: (tableId: string, guestCount: number) => void;
  userRole?: UserRole;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  employees?: Employee[];
  taxRatePercent?: number;
  taxPricingMode?: 'tax_inclusive' | 'tax_exclusive';
  serviceChargePercent?: number;
  enableServiceCharge?: boolean;
  tableActionError?: string | null;
  onClearTableActionError?: () => void;
}

export const TablesView: React.FC<TablesViewProps> = ({
  tables,
  currency,
  dialect,
  onSelectTableForOrder,
  onCloseTableTab,
  onAddTable,
  onMoveOrMergeTable,
  onUpdateTableGuests,
  userRole = 'cashier',
  businessType = 'restaurant_cafe',
  salonGenderMode,
  employees = [],
  taxRatePercent = 14,
  taxPricingMode = 'tax_inclusive',
  serviceChargePercent = 12,
  enableServiceCharge = false,
  tableActionError = null,
  onClearTableActionError,
}) => {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  React.useEffect(() => {
    const ticker = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(ticker);
  }, []);
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [isAddTableOpen, setIsAddTableOpen] = useState<boolean>(false);
  const [newTableNum, setNewTableNum] = useState<string>('');
  const [newTableSection, setNewTableSection] = useState<CafeTable['section']>('الصالة الداخلية');
  const [newTableCapacity, setNewTableCapacity] = useState<number>(4);
  const [tableGuestCounts, setTableGuestCounts] = useState<Record<string, number>>({});

  // Waiter Assignment & Pre-Check (Guest Check / شيك مبدئي قبل الدفع) State
  const dynamicWaiters = employees
    .filter((e) => e.role === 'senior_barista' || e.role === 'branch_manager' || e.role === 'cashier')
    .map((e) => e.name);
  const WAITERS_LIST =
    dynamicWaiters.length > 0
      ? dynamicWaiters
      : ['كابتن حسام', 'كابتن محمود', 'كابتن عمر', 'كابتن سارة'];
  const [tableWaiters, setTableWaiters] = useState<Record<string, string>>(() =>
    readSectorScopedHubState<Record<string, string>>(
      'hisba_table_waiters_v1',
      businessType,
      {},
      salonGenderMode
    )
  );
  React.useEffect(() => {
    setTableWaiters(
      readSectorScopedHubState<Record<string, string>>(
        'hisba_table_waiters_v1',
        businessType,
        {},
        salonGenderMode
      )
    );
  }, [businessType, salonGenderMode]);
  const [billRequestedTables, setBillRequestedTables] = useState<Record<string, boolean>>({});
  const [preCheckTable, setPreCheckTable] = useState<CafeTable | null>(null);

  const assignWaiterToTable = (tableId: string, waiter: string) => {
    setTableWaiters((prev) => {
      const next = { ...prev, [tableId]: waiter };
      writeSectorScopedHubState(
        'hisba_table_waiters_v1',
        businessType,
        next,
        salonGenderMode
      );
      return next;
    });
  };

  const getTableWaiter = (table: CafeTable, idx = 0) => {
    return (
      tableWaiters[table.id] ||
      table.waiterName ||
      table.activeOrder?.waiterName ||
      WAITERS_LIST[idx % WAITERS_LIST.length]
    );
  };

  const getTableGuests = (table: CafeTable) => {
    if (tableGuestCounts[table.id] !== undefined) {
      return tableGuestCounts[table.id];
    }
    return table.activeOrder?.guestCount || Math.min(4, table.capacity || 4);
  };

  const updateTableGuests = (table: CafeTable, delta: number) => {
    const current = getTableGuests(table);
    const next = Math.max(1, Math.min(12, current + delta));
    setTableGuestCounts((prev) => ({ ...prev, [table.id]: next }));
    if (onUpdateTableGuests) {
      onUpdateTableGuests(table.id, next);
    }
  };

  // Table Checkout & Split Bill Modal State
  const [checkoutTable, setCheckoutTable] = useState<CafeTable | null>(null);
  const [splitMode, setSplitMode] = useState<'full' | 'equal' | 'by_item'>('full');
  const [equalSplitCount, setEqualSplitCount] = useState<number>(2);
  const [selectedItemIndices, setSelectedItemIndices] = useState<number[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'card' | 'instapay'>('cash');
  const [cashTendered, setCashTendered] = useState<string>('');

  // Move / Merge Table Modal State (نقل ودمج الطاولات)
  const [moveSourceTable, setMoveSourceTable] = useState<CafeTable | null>(null);
  const [moveTargetTableId, setMoveTargetTableId] = useState<string>('');
  const [transferScope, setTransferScope] = useState<'all_items' | 'selected_items'>('all_items');
  const [transferItemIndices, setTransferItemIndices] = useState<number[]>([]);

  // Table Reservations & Waitlist State (حجز الطاولات وقائمة الانتظار)
  const [showReservationsModal, setShowReservationsModal] = useState(false);
  const buildInitialReservations = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ) => {
    const saved = readSectorScopedHubState<
      | {
          id: string;
          tableId: string;
          tableNumber: string;
          customerName: string;
          phone: string;
          guests: number;
          time: string;
          deposit: number;
          notes: string;
          status: 'confirmed' | 'waitlist' | 'seated';
        }[]
      | null
    >('hisba_table_reservations_v1', targetBusinessType, null, targetSalonGender);
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) {
      return [];
    }
    return [
      {
        id: 'res-1',
        tableId: tables.find((t) => t.status === 'available')?.id || 'tbl-3',
        tableNumber: tables.find((t) => t.status === 'available')?.tableNumber || 'T3',
        customerName: 'د. مروان عبد العزيز',
        phone: '01008823411',
        guests: 4,
        time: '08:30 م',
        deposit: 200,
        notes: 'حجز عشاء عائلي VIP — طاولة هادئة',
        status: 'confirmed' as const,
      },
      {
        id: 'res-2',
        tableId: '',
        tableNumber: 'انتظار',
        customerName: 'أ/ سارة المنشاوي',
        phone: '01229910442',
        guests: 3,
        time: 'خلال 15 د',
        deposit: 0,
        notes: 'قائمة انتظار أولوية (التراس الخارجي)',
        status: 'waitlist' as const,
      },
    ];
  };

  const [reservations, setReservations] = useState<
    {
      id: string;
      tableId: string;
      tableNumber: string;
      customerName: string;
      phone: string;
      guests: number;
      time: string;
      deposit: number;
      notes: string;
      status: 'confirmed' | 'waitlist' | 'seated';
    }[]
  >(() => buildInitialReservations(businessType, salonGenderMode));

  React.useEffect(() => {
    setReservations(buildInitialReservations(businessType, salonGenderMode));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessType, salonGenderMode]);

  React.useEffect(() => {
    if (isResetInProgress()) return;
    writeSectorScopedHubState(
      'hisba_table_reservations_v1',
      businessType,
      reservations,
      salonGenderMode
    );
  }, [reservations, businessType, salonGenderMode]);

  React.useEffect(() => {
    const waitersScopedKey = getSectorScopedHubStorageKey(
      'hisba_table_waiters_v1',
      businessType,
      salonGenderMode
    );
    const reservationsScopedKey = getSectorScopedHubStorageKey(
      'hisba_table_reservations_v1',
      businessType,
      salonGenderMode
    );
    const onHubsUpdated = () => {
      const nextWaiters = readEncryptedOrPlainHubState<Record<string, string> | null>(
        waitersScopedKey,
        null
      );
      if (nextWaiters && typeof nextWaiters === 'object' && !Array.isArray(nextWaiters)) {
        setTableWaiters(nextWaiters);
      }
      const nextRes = readEncryptedOrPlainHubState<typeof reservations | null>(
        reservationsScopedKey,
        null
      );
      if (Array.isArray(nextRes)) setReservations(nextRes);
    };
    window.addEventListener('hesba-hubs-updated', onHubsUpdated);
    return () => window.removeEventListener('hesba-hubs-updated', onHubsUpdated);
  }, [businessType, salonGenderMode]);

  const [resCustomerName, setResCustomerName] = useState('');
  const [resPhone, setResPhone] = useState('');
  const [resGuests, setResGuests] = useState(4);
  const [resTime, setResTime] = useState('09:00 م');
  const [resDeposit, setResDeposit] = useState(100);
  const [resTableId, setResTableId] = useState(
    tables.find((t) => t.status === 'available')?.id || ''
  );
  const [resNotes, setResNotes] = useState('');
  const [resMode, setResMode] = useState<'confirmed' | 'waitlist'>('confirmed');

  // Statistics
  const totalTables = tables.length;
  const occupiedTables = tables.filter((t) => t.status === 'occupied');
  const availableTables = tables.filter((t) => t.status === 'available');
  const totalOpenTabsAmount = sumMoney(
    occupiedTables.map((t) => t.activeOrder?.subtotal || 0)
  );

  // Filtered tables (supports both normalized section names)
  const filteredTables =
    selectedSection === 'all'
      ? tables
      : tables.filter((t) => {
          if (selectedSection === 'الصالة الداخلية') {
            return t.section === 'الصالة الداخلية' || t.section === 'صالة داخلية';
          }
          if (selectedSection === 'التراس الخارجي') {
            return t.section === 'التراس الخارجي' || t.section === 'تراس خارجي';
          }
          if (selectedSection === 'ركن العائلات VIP') {
            return t.section === 'ركن العائلات VIP' || t.section === 'بار الاسبريسو';
          }
          return t.section === selectedSection;
        });

  const handleAddNewTableSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableNum.trim()) return;

    onAddTable({
      tableNumber: newTableNum.trim(),
      section: newTableSection,
      capacity: newTableCapacity,
      status: 'available',
    });

    setNewTableNum('');
    setIsAddTableOpen(false);
  };

  const openTableCheckoutModal = (table: CafeTable) => {
    setCheckoutTable(table);
    setSplitMode('full');
    setEqualSplitCount(table.activeOrder?.guestCount || 2);
    setSelectedItemIndices([]);
    setPaymentMethod('cash');
    setCashTendered('');
  };

  const openMoveMergeModal = (table: CafeTable) => {
    setMoveSourceTable(table);
    const firstOther = tables.find((t) => t.id !== table.id);
    setMoveTargetTableId(firstOther?.id || '');
    setTransferScope('all_items');
    setTransferItemIndices([]);
  };

  const handleConfirmMoveMerge = () => {
    if (!moveSourceTable || !moveTargetTableId || !onMoveOrMergeTable) return;
    if (transferScope === 'selected_items' && transferItemIndices.length === 0) return;

    onMoveOrMergeTable(
      moveSourceTable.id,
      moveTargetTableId,
      transferScope === 'selected_items' ? transferItemIndices : undefined
    );
    setMoveSourceTable(null);
    setMoveTargetTableId('');
    setTransferItemIndices([]);
  };

  // Calculations for the active checkout table
  const activeTableItems = checkoutTable?.activeOrder?.items || [];
  const itemsToPay =
    splitMode === 'by_item'
      ? activeTableItems.filter((_, idx) => selectedItemIndices.includes(idx))
      : activeTableItems;

  const currentSubtotal = sumMoney(
    itemsToPay.map((item) => multiplyMoney(getCartItemUnitPrice(item), item.quantity))
  );
  const currentTaxExemptSubtotal = sumMoney(
    itemsToPay
      .filter((item) => item.product.isTaxExempt)
      .map((item) => multiplyMoney(getCartItemUnitPrice(item), item.quantity))
  );
  const tableCheckoutTotals = calculateInvoiceTotals({
    subtotal: currentSubtotal,
    taxExemptSubtotal: currentTaxExemptSubtotal,
    taxRatePercent,
    taxPricingMode,
    serviceChargePercent,
    enableServiceCharge,
  });
  const currentServiceCharge = tableCheckoutTotals.serviceChargeAmount;
  const currentTax = tableCheckoutTotals.taxAmount;
  const currentTotal = tableCheckoutTotals.total;

  const hasCashInput = cashTendered.trim() !== '';
  const parsedCashInput = hasCashInput ? parseFloat(cashTendered) : null;
  const cashBreakdown = calculateCashChange(
    currentTotal,
    hasCashInput
      ? Number.isFinite(parsedCashInput as number)
        ? (parsedCashInput as number)
        : 0
      : null
  );
  const parsedCash = cashBreakdown.tendered;
  const isCashUnderpaid = paymentMethod === 'cash' && cashBreakdown.isUnderpaid;
  const cashShortfall = cashBreakdown.shortfall;
  const cashChange = paymentMethod === 'cash' ? cashBreakdown.change : 0;

  const canConfirmTablePayment =
    currentTotal > 0 && (paymentMethod !== 'cash' || !isCashUnderpaid);

  const handleConfirmTableCheckout = () => {
    if (!checkoutTable || !canConfirmTablePayment) return;

    onCloseTableTab(checkoutTable, {
      paymentMethod,
      paidAmount: paymentMethod === 'cash' ? parsedCash : currentTotal,
      changeAmount: paymentMethod === 'cash' ? cashChange : 0,
      partialItems: splitMode === 'by_item' ? itemsToPay : undefined,
      partialItemIndices: splitMode === 'by_item' ? selectedItemIndices : undefined,
    });
    setCheckoutTable(null);
  };

  const selectedTargetTable = tables.find((t) => t.id === moveTargetTableId);

  return (
    <div className="space-y-4">
      {tableActionError && (
        <div className="rounded-2xl border border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/60 bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 px-4 py-3 text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] shrink-0" />
            <span>{tableActionError}</span>
          </div>
          {onClearTableActionError && (
            <button
              type="button"
              onClick={onClearTableActionError}
              aria-label="إغلاق التنبيه"
              className="p-1 rounded-full text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
      {/* Top Stats Hairline-Divided M3 Strip */}
      <Md3KpiGrid columnsClass="grid-cols-2 sm:grid-cols-4">
        <MetricCell
          label="إجمالي الطاولات"
          value={totalTables}
          icon={<RealTableIcon className="h-4 w-4" />}
        />
        <MetricCell
          label="طاولات مشغولة"
          value={occupiedTables.length}
          tone="warning"
          icon={<Clock className="h-4 w-4 text-[var(--hesba-warn)]" />}
        />
        <MetricCell
          label="طاولات شاغرة"
          value={availableTables.length}
          tone="success"
          icon={<CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />}
        />
        <MetricCell
          label="الطلبات المفتوحة"
          value={
            <>
              {totalOpenTabsAmount.toFixed(0)}{' '}
              <span className="text-xs font-sans font-normal text-slate-600 dark:text-slate-400">ج.م</span>
            </>
          }
          tone="obsidian"
          icon={<Receipt className="h-4 w-4" />}
        />
      </Md3KpiGrid>

      {/* Filter and Table Management Bar */}
      <div className="md3-card p-3 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
        <div className="md3-segmented overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap">
          {[
            { id: 'all', label: 'الكل' },
            { id: 'الصالة الداخلية', label: 'الصالة الداخلية' },
            { id: 'التراس الخارجي', label: 'التراس الخارجي' },
            { id: 'ركن العائلات VIP', label: 'ركن العائلات VIP' },
          ].map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSelectedSection(sec.id)}
              className={selectedSection === sec.id ? 'is-active' : ''}
            >
              {sec.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowReservationsModal(true)}
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span>
              الحجوزات (<span className="font-mono tabular-nums">{reservations.filter((r) => r.status !== 'seated').length}</span>)
            </span>
          </button>

          {occupiedTables.length > 0 && onMoveOrMergeTable && (
            <button
              type="button"
              onClick={() => openMoveMergeModal(occupiedTables[0])}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold text-xs transition-colors border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRightLeft className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
              <span>نقل / دمج</span>
            </button>
          )}

          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setIsAddTableOpen(true)}
              className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>طاولة جديدة</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Square POS Touch Floor Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {filteredTables.map((table, idx) => {
          const isOccupied = table.status === 'occupied';
          const openedAtIso = table.activeOrder?.openedAtIso;
          const liveOpenedTs = openedAtIso ? Date.parse(openedAtIso) : NaN;
          const elapsedMins = isOccupied
            ? Number.isFinite(liveOpenedTs)
              ? Math.max(1, Math.floor((nowMs - liveOpenedTs) / 60_000))
              : table.activeOrder?.elapsedMinutes ?? table.elapsedMinutes ?? 1
            : 0;
          const isIdleAlert = isOccupied && elapsedMins >= 60;
          const activeRes = !isOccupied
            ? reservations.find((r) => r.tableId === table.id && r.status === 'confirmed')
            : undefined;

          const topBandClass = isIdleAlert
            ? 'bg-[var(--md-sys-color-error)]'
            : isOccupied
            ? 'bg-[var(--hesba-warn)]'
            : activeRes
            ? 'bg-[var(--md-sys-color-secondary-container)]'
            : 'bg-[var(--md-sys-color-primary)]';

          return (
            <div
              key={table.id}
              className={`rounded-2xl border bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden flex flex-col justify-between transition-colors ${
                isIdleAlert
                  ? 'border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]/70'
                  : isOccupied
                  ? 'border-[var(--hesba-warn)] dark:border-[var(--hesba-warn)]/70'
                  : 'border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-primary)]'
              }`}
            >
              <div>
                <div className={`h-1.5 w-full ${topBandClass}`} />
                <div className="p-3.5">
                  {/* Tier 1: Table Info & StatusIndicator */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--md-sys-color-outline-variant)]">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`h-10 w-10 rounded-full flex items-center justify-center font-extrabold font-mono tabular-nums text-xs shrink-0 ${
                          isIdleAlert
                            ? 'bg-[var(--md-sys-color-error)] text-white dark:text-[#4A130D]'
                            : isOccupied
                            ? 'bg-[var(--hesba-warn)] text-white dark:text-[#3D2706]'
                            : 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        }`}
                      >
                        {table.tableNumber}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs truncate">{table.section}</div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          السعة: <span className="font-mono tabular-nums">{table.capacity}</span> مقاعد
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-0.5 shrink-0">
                      <StatusIndicator
                        label={isIdleAlert ? 'متأخرة' : isOccupied ? 'مشغولة' : activeRes ? 'محجوزة' : 'شاغرة'}
                        tone={isIdleAlert ? 'danger' : isOccupied ? 'warning' : activeRes ? 'info' : 'success'}
                      />
                      {isOccupied && billRequestedTables[table.id] && (
                        <span className="text-[10px] font-bold text-[var(--md-sys-color-primary)]">
                          طلب الشيك
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Waiter Assignment Row */}
                  <div className="mt-2 flex items-center justify-between gap-2 pb-2 border-b border-[var(--md-sys-color-outline-variant)] text-[11px]">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold flex items-center gap-1.5">
                      <UserCheck className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>الكابتن:</span>
                    </span>
                    <select
                      aria-label={`الكابتن المسؤول عن طاولة ${table.tableNumber}`}
                      value={getTableWaiter(table, idx)}
                      onChange={(e) => assignWaiterToTable(table.id, e.target.value)}
                      className="h-8 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] rounded-full px-2.5 text-[11px] font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)] cursor-pointer"
                    >
                      {WAITERS_LIST.map((w) => (
                        <option key={w} value={w}>
                          {w}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tier 2: Interactive Architectural Table Graphic + Touch Guest Stepper */}
                  <div className="my-2.5 py-2 px-2 bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] rounded-2xl flex items-center justify-between gap-2">
                    <DiningTableGraphic
                      tableNumber={table.tableNumber}
                      guestCount={getTableGuests(table)}
                      capacity={table.capacity}
                      status={
                        isIdleAlert
                          ? 'alert'
                          : isOccupied
                          ? 'occupied'
                          : activeRes
                          ? 'reserved'
                          : 'available'
                      }
                      size="sm"
                    />

                    <div className="flex flex-col items-end gap-1.5">
                      <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                        <Users className="h-3 w-3 text-[var(--md-sys-color-on-surface-variant)]" />
                        <span>الضيوف</span>
                      </span>
                      <div className="inline-flex items-center gap-1 bg-[var(--md-sys-color-surface-container-lowest)] rounded-full border border-[var(--md-sys-color-outline-variant)] p-1">
                        <button
                          type="button"
                          aria-label="تقليل عدد الضيوف"
                          onClick={() => updateTableGuests(table, -1)}
                          disabled={getTableGuests(table) <= 1}
                          className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/50 hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] disabled:opacity-40 text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition-colors cursor-pointer"
                          title="تقليل الضيوف"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>

                        <div className="min-w-[38px] text-center px-1">
                          <span className="font-mono tabular-nums text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                            {getTableGuests(table)}
                          </span>
                        </div>

                        <button
                          type="button"
                          aria-label="زيادة عدد الضيوف"
                          onClick={() => updateTableGuests(table, 1)}
                          className="h-9 w-9 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] flex items-center justify-center transition-all cursor-pointer"
                          title="زيادة الضيوف"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Occupied details / Reservation preview */}
                  {isOccupied && table.activeOrder ? (
                    <div className="py-1.5 space-y-2 text-xs border-t border-[var(--md-sys-color-outline-variant)]">
                      <div className="flex items-center justify-between text-[var(--md-sys-color-on-surface-variant)] pt-1">
                        <span
                          className={`flex items-center gap-1 text-[11px] font-bold ${
                            isIdleAlert ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]' : 'text-[var(--md-sys-color-on-surface-variant)]'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]" />
                          <span>منذ <span className="font-mono tabular-nums">{elapsedMins}</span> دقيقة</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                          <span className="font-mono tabular-nums">{getTableGuests(table)}</span> أفراد
                        </span>
                      </div>

                      {isIdleAlert && (
                        <div className="px-2.5 py-1.5 rounded-xl bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[11px] text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-semibold">
                          مضى أكثر من ساعة — يُنصح بمتابعة الطاولة
                        </div>
                      )}

                      {table.activeOrder.customerName && (
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface)] font-semibold truncate">
                          العميل: {table.activeOrder.customerName}
                        </div>
                      )}

                      <div className="divide-y divide-[var(--md-sys-color-outline-variant)] border-y border-[var(--md-sys-color-outline-variant)] py-1">
                        {table.activeOrder.items.slice(0, 3).map((item, i) => (
                          <div key={i} className="flex justify-between py-1 text-[11px] text-[var(--md-sys-color-on-surface)]">
                            <span className="truncate max-w-[145px] font-medium">
                              <span className="font-mono tabular-nums">{item.quantity}×</span> {getCartItemDisplayTitle(item)}
                            </span>
                            <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface-variant)]">
                              {multiplyMoney(getCartItemUnitPrice(item), item.quantity).toFixed(0)} ج.م
                            </span>
                          </div>
                        ))}
                        {table.activeOrder.items.length > 3 && (
                          <div className="text-[11px] text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-semibold pt-1">
                            + <span className="font-mono tabular-nums">{table.activeOrder.items.length - 3}</span> أصناف أخرى...
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-1">
                        <span className="text-[var(--md-sys-color-on-surface-variant)] text-xs font-semibold">حساب الأصناف:</span>
                        <span className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] text-base">
                          {table.activeOrder.subtotal.toFixed(2)} ج.م
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="py-2 border-t border-[var(--md-sys-color-outline-variant)] text-center">
                      {activeRes ? (
                        <div className="w-full p-2.5 rounded-2xl bg-[var(--md-sys-color-secondary-container)]/70 dark:bg-[var(--md-sys-color-secondary-container)]/30 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 text-right space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]">
                              محجوزة (<span className="font-mono tabular-nums">{activeRes.time}</span>)
                            </span>
                            {activeRes.deposit > 0 && (
                              <span className="text-[11px] font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                                عربون: <span className="font-mono tabular-nums">{activeRes.deposit}</span> ج.م
                              </span>
                            )}
                          </div>
                          <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs">
                            {activeRes.customerName}
                          </div>
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5">
                            <Phone className="h-3 w-3 shrink-0" />
                            <span className="font-mono tabular-nums">{activeRes.phone}</span>
                            <span aria-hidden="true">·</span>
                            <span><span className="font-mono tabular-nums">{activeRes.guests}</span> ضيوف</span>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] font-semibold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)]/70 dark:bg-[var(--md-sys-color-primary)]/30 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-primary)]/60 rounded-2xl py-2 px-3 w-full">
                          الطاولة جاهزة لاستقبال (<span className="font-mono tabular-nums">{getTableGuests(table)}</span> ضيوف)
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Tier 3: Touch-First Actions Dock */}
              <div className="p-3 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] space-y-1.5">
                {isOccupied ? (
                  <>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectTableForOrder({
                            ...table,
                            capacity: getTableGuests(table),
                          })
                        }
                        className="flex-1 min-h-[40px] px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-bold text-[11px] flex items-center justify-center gap-1 transition-colors border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap shrink-0 cursor-pointer"
                        title="إضافة أصناف للطاولة"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>إضافة أصناف</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setBillRequestedTables((prev) => ({
                            ...prev,
                            [table.id]: true,
                          }));
                          setPreCheckTable(table);
                        }}
                        className="min-h-[40px] px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] font-bold text-[11px] flex items-center justify-center gap-1 transition-colors border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap shrink-0 cursor-pointer"
                        title="طباعة شيك مبدئي لمراجعة العميل قبل الدفع (Guest Check)"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>شيك مبدئي</span>
                      </button>

                      {onMoveOrMergeTable && (
                        <button
                          type="button"
                          onClick={() => openMoveMergeModal(table)}
                          className="min-h-[40px] px-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] font-bold text-[11px] flex items-center justify-center gap-1 transition-colors border border-[var(--md-sys-color-outline-variant)] whitespace-nowrap shrink-0 cursor-pointer"
                          title="نقل أو دمج الطاولة"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          <span>نقل</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openTableCheckoutModal(table)}
                      className="pos-touch-btn w-full min-h-[46px] px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      title="تحصيل حساب الطاولة"
                    >
                      <Split className="h-4 w-4" />
                      <span>حساب الطاولة</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onSelectTableForOrder({
                        ...table,
                        capacity: getTableGuests(table),
                      })
                    }
                    className="pos-touch-btn w-full min-h-[46px] px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-extrabold text-xs flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RealTableIcon className="h-4 w-4" />
                    <span>فتح طاولة (<span className="font-mono tabular-nums">{getTableGuests(table)}</span> ضيوف)</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal 1: Move / Merge Tables */}
      <ModalShell
        isOpen={Boolean(moveSourceTable && moveSourceTable.activeOrder)}
        onClose={() => setMoveSourceTable(null)}
        title={
          moveSourceTable
            ? `نقل أو دمج طاولة (${moveSourceTable.tableNumber} — ${moveSourceTable.section})`
            : 'نقل أو دمج الطاولات والأصناف'
        }
        subtitle="انقل الشيك لطاولة فارغة أو ادمجه مع طاولة مشغولة بخطوة واحدة"
        icon={<ArrowRightLeft className="h-4 w-4" />}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setMoveSourceTable(null)}
              className="py-2 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleConfirmMoveMerge}
              disabled={
                !moveTargetTableId ||
                (transferScope === 'selected_items' && transferItemIndices.length === 0)
              }
              className="py-2 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 disabled:opacity-50 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <ArrowRightLeft className="h-4 w-4" />
              <span>
                {selectedTargetTable?.status === 'occupied'
                  ? `تأكيد الدمج في طاولة (${selectedTargetTable.tableNumber})`
                  : `تأكيد النقل إلى طاولة (${selectedTargetTable?.tableNumber || ''})`}
              </span>
            </button>
          </>
        }
      >
        {moveSourceTable && moveSourceTable.activeOrder && (
          <div className="space-y-4 text-xs text-[var(--md-sys-color-on-surface)]">
            {occupiedTables.length > 1 && (
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                  1. الطاولة المصدر (المراد النقل منها):
                </label>
                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  {occupiedTables.map((occ) => (
                    <button
                      key={occ.id}
                      type="button"
                      onClick={() => {
                        setMoveSourceTable(occ);
                        setTransferItemIndices([]);
                        if (moveTargetTableId === occ.id) {
                          const other = tables.find((t) => t.id !== occ.id);
                          setMoveTargetTableId(other?.id || '');
                        }
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        moveSourceTable.id === occ.id
                          ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      طاولة <span className="font-mono tabular-nums">{occ.tableNumber}</span>{' '}
                      <span className="opacity-75 font-mono tabular-nums">
                        ({occ.activeOrder?.subtotal.toFixed(0)} ج.م)
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="md3-segmented grid grid-cols-2 w-full">
              <button
                type="button"
                onClick={() => setTransferScope('all_items')}
                className={`flex items-center justify-center gap-1.5 ${
                  transferScope === 'all_items' ? 'is-active' : ''
                }`}
              >
                <MoveRight className="h-4 w-4" />
                <span>نقل / دمج الشيك بالكامل</span>
              </button>
              <button
                type="button"
                onClick={() => setTransferScope('selected_items')}
                className={`flex items-center justify-center gap-1.5 ${
                  transferScope === 'selected_items' ? 'is-active' : ''
                }`}
              >
                <Split className="h-4 w-4" />
                <span>نقل أصناف محددة فقط</span>
              </button>
            </div>

            {transferScope === 'selected_items' && (
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5 max-h-40 overflow-y-auto">
                <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  حدد الأصناف المراد نقلها إلى الطاولة الجديدة:
                </div>
                {moveSourceTable.activeOrder.items.map((item, idx) => {
                  const isChecked = transferItemIndices.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setTransferItemIndices((prev) =>
                          prev.includes(idx)
                            ? prev.filter((i) => i !== idx)
                            : [...prev, idx]
                        )
                      }
                      className={`w-full p-2.5 rounded-2xl border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                        isChecked
                          ? 'bg-[var(--md-sys-color-primary-container)]/50 border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-4 w-4 rounded flex items-center justify-center border ${
                            isChecked
                              ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                              : 'border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)]'
                          }`}
                        >
                          {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                        <span className="font-bold">
                          <span className="font-mono tabular-nums">{item.quantity}×</span> {getCartItemDisplayTitle(item)}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)]">
                        {multiplyMoney(getCartItemUnitPrice(item), item.quantity).toFixed(2)} ج.م
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
                اختر الطاولة الهدف (طاولة فارغة للنقل أو مشغولة للدمج):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-0.5">
                {tables
                  .filter((t) => t.id !== moveSourceTable.id)
                  .map((target) => {
                    const isSelected = moveTargetTableId === target.id;
                    const isTargetOccupied = target.status === 'occupied';
                    return (
                      <button
                        key={target.id}
                        type="button"
                        onClick={() => setMoveTargetTableId(target.id)}
                        className={`p-3 rounded-2xl border text-right transition-colors flex flex-col justify-between gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--md-sys-color-primary-container)]/40 border-[var(--md-sys-color-primary)] ring-1 ring-[var(--md-sys-color-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] hover:border-[var(--md-sys-color-outline)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono tabular-nums font-extrabold text-sm text-[var(--md-sys-color-on-surface)]">
                            {target.tableNumber}
                          </span>
                          <StatusIndicator
                            label={isTargetOccupied ? 'دمج شيكين' : 'متاحة'}
                            tone={isTargetOccupied ? 'warning' : 'success'}
                          />
                        </div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium truncate">
                          {target.section}
                        </div>
                        {isTargetOccupied && target.activeOrder && (
                          <div className="text-[11px] font-mono tabular-nums font-bold text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] pt-1 border-t border-[var(--md-sys-color-outline-variant)]">
                            شيك حالي: {target.activeOrder.subtotal.toFixed(0)} ج.م
                          </div>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>

            {selectedTargetTable && (
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Combine className="h-4 w-4 text-[var(--md-sys-color-primary)] shrink-0" />
                  <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                    {selectedTargetTable.status === 'occupied'
                      ? `سيتم دمج الأصناف مع شيك طاولة (${selectedTargetTable.tableNumber})`
                      : `سيتم نقل الأصناف إلى طاولة (${selectedTargetTable.tableNumber}) المتاحة`}
                  </span>
                </div>
                <span className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] shrink-0">
                  {moveSourceTable.tableNumber} → {selectedTargetTable.tableNumber}
                </span>
              </div>
            )}
          </div>
        )}
      </ModalShell>

      {/* Modal 2: Table Checkout & Split Bill */}
      <ModalShell
        isOpen={Boolean(checkoutTable && checkoutTable.activeOrder)}
        onClose={() => setCheckoutTable(null)}
        title={
          checkoutTable
            ? `تحصيل وتقفيل شيك طاولة (${checkoutTable.tableNumber})`
            : 'تحصيل وتقفيل شيك الطاولة'
        }
        subtitle="اختر دفع الشيك بالكامل أو تقسيم الحساب بالتساوي أو بالأصناف"
        icon={<Receipt className="h-4 w-4" />}
        maxWidthClass="max-w-lg"
        footer={
          checkoutTable && checkoutTable.activeOrder ? (
            <button
              type="button"
              onClick={handleConfirmTableCheckout}
              disabled={!canConfirmTablePayment}
              className={`w-full py-2.5 px-4 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                canConfirmTablePayment
                  ? 'bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white cursor-pointer'
                  : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border border-[var(--md-sys-color-outline-variant)] opacity-60 cursor-not-allowed'
              }`}
            >
              {canConfirmTablePayment ? (
                <Receipt className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>
                {isCashUnderpaid ? (
                  <>مقفول: متبقي تحصيل <span className="font-mono tabular-nums">{cashShortfall.toFixed(2)}</span> ج.م</>
                ) : splitMode === 'by_item' && selectedItemIndices.length === 0 ? (
                  'اختر صنفاً واحداً على الأقل للدفع الجزئي'
                ) : (
                  <>تأكيد التحصيل وطباعة البون (<span className="font-mono tabular-nums">{formatCurrency(currentTotal, currency, dialect)}</span>)</>
                )}
              </span>
            </button>
          ) : undefined
        }
      >
        {checkoutTable && checkoutTable.activeOrder && (
          <div className="space-y-4 text-xs text-[var(--md-sys-color-on-surface)]">
            <div className="md3-segmented grid grid-cols-3 w-full">
              <button
                type="button"
                onClick={() => setSplitMode('full')}
                className={splitMode === 'full' ? 'is-active' : ''}
              >
                دفع الشيك بالكامل
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('equal')}
                className={splitMode === 'equal' ? 'is-active' : ''}
              >
                تقسيم بالتساوي
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('by_item')}
                className={splitMode === 'by_item' ? 'is-active' : ''}
              >
                تقسيم بالأصناف
              </button>
            </div>

            {splitMode === 'equal' && (
              <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--md-sys-color-on-surface-variant)]">تقسيم إجمالي الفاتورة على عدد الأفراد:</span>
                  <div className="flex items-center gap-1.5">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEqualSplitCount(n)}
                        className={`h-8 w-8 rounded-full font-mono tabular-nums font-bold cursor-pointer transition-colors ${
                          equalSplitCount === n
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] font-bold">
                    المطلوب من كل فرد (<span className="font-mono tabular-nums">{equalSplitCount}</span> أفراد):
                  </span>
                  <span className="text-base font-extrabold font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                    {formatCurrency(currentTotal / equalSplitCount, currency, dialect)} / للفرد
                  </span>
                </div>
              </div>
            )}

            {splitMode === 'by_item' && (
              <div className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2 text-xs max-h-48 overflow-y-auto">
                <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  حدد الأصناف التي يريد العميل دفعها الآن (وتبقى باقي الأصناف مفتوحة للطاولة):
                </div>
                {activeTableItems.map((item, idx) => {
                  const selected = selectedItemIndices.includes(idx);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setSelectedItemIndices((prev) =>
                          prev.includes(idx)
                            ? prev.filter((i) => i !== idx)
                            : [...prev, idx]
                        )
                      }
                      className={`w-full p-2.5 rounded-2xl border flex items-center justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[var(--md-sys-color-primary-container)]/70 dark:bg-[var(--md-sys-color-primary)]/40 border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-4 w-4 rounded flex items-center justify-center border ${
                            selected
                              ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-white'
                              : 'border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-lowest)]'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                        <span className="font-bold">
                          <span className="font-mono tabular-nums">{item.quantity}×</span> {getCartItemDisplayTitle(item)}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)]">
                        {multiplyMoney(getCartItemUnitPrice(item), item.quantity).toFixed(2)} ج.م
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5 text-xs">
              <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                <span>المجموع الفرعي للأصناف:</span>
                <span className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)]">{currentSubtotal.toFixed(2)} ج.م</span>
              </div>
              {currentServiceCharge > 0 && (
                <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                  <span>رسوم الخدمة ({serviceChargePercent}%):</span>
                  <span className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)]">+{currentServiceCharge.toFixed(2)} ج.م</span>
                </div>
              )}
              <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                <span>
                  ضريبة القيمة المضافة ({taxRatePercent}%{' '}
                  {taxPricingMode === 'tax_inclusive' ? 'شاملة' : 'مضافة'}):
                </span>
                <span className="font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)]">
                  {taxPricingMode === 'tax_inclusive' ? '' : '+'}
                  {currentTax.toFixed(2)} ج.م
                </span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                <span className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm">الإجمالي المطلوب تحصيله:</span>
                <span className="font-mono tabular-nums font-extrabold text-lg text-[var(--md-sys-color-on-surface)]">
                  {formatCurrency(currentTotal, currency, dialect)}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2.5 px-3 rounded-full font-bold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-white'
                    : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>كاش نقدي</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`py-2.5 px-3 rounded-full font-bold flex items-center justify-center gap-1.5 border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>فيزا / كارت</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('instapay')}
                className={`py-2.5 px-3 rounded-full font-bold flex items-center justify-center gap-1.5 border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'instapay'
                    ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>انستاباي</span>
              </button>
            </div>

            {paymentMethod === 'cash' && (
              <div
                className={`p-3.5 rounded-2xl border space-y-2 text-xs ${
                  isCashUnderpaid
                    ? 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60'
                    : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[var(--md-sys-color-on-surface)]">المبلغ المستلم كاش:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCashTendered(currentTotal.toFixed(2))}
                      className="px-3 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      بالظبط ({currentTotal.toFixed(0)} ج)
                    </button>
                    <input
                      type="number"
                      step="any"
                      aria-label="المبلغ المستلم كاش"
                      placeholder={currentTotal.toFixed(0)}
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-24 h-8 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-center font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                    />
                  </div>
                </div>

                {isCashUnderpaid && (
                  <div className="p-2.5 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] flex items-center gap-2 font-bold">
                    <AlertTriangle className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] shrink-0" />
                    <span>
                      مرفوض: المدفوع أقل من المطلوب! متبقي تحصيل <span className="font-mono tabular-nums">{cashShortfall.toFixed(2)}</span> ج.م
                    </span>
                  </div>
                )}

                {!isCashUnderpaid && hasCashInput && cashChange > 0 && (
                  <div className="flex justify-between items-center pt-2 border-t border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-extrabold">
                    <span>الباقي للعميل:</span>
                    <span className="font-mono tabular-nums text-sm">
                      {formatCurrency(cashChange, currency, dialect)}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </ModalShell>

      {/* Modal: Table Reservations & Live Waitlist */}
      <ModalShell
        isOpen={showReservationsModal}
        onClose={() => setShowReservationsModal(false)}
        title="نظام حجز الطاولات المسبق وقائمة الانتظار"
        subtitle="إدارة حجوزات الطاولات، العرابين المدفوعة، وقائمة انتظار الذروة"
        icon={<CalendarClock className="h-4 w-4" />}
        maxWidthClass="max-w-3xl"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          {/* Left Form: Add Reservation or Waitlist */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!resCustomerName.trim()) return;
              const chosenTable = tables.find((t) => t.id === resTableId);
              setReservations((prev) => [
                {
                  id: `res-${Date.now()}`,
                  tableId: resMode === 'confirmed' ? resTableId : '',
                  tableNumber:
                    resMode === 'confirmed'
                      ? chosenTable?.tableNumber || 'T1'
                      : 'انتظار',
                  customerName: resCustomerName.trim(),
                  phone: resPhone.trim() || '01000000000',
                  guests: resGuests,
                  time: resTime,
                  deposit: resMode === 'confirmed' ? resDeposit : 0,
                  notes: resNotes,
                  status: resMode,
                },
                ...prev,
              ]);
              setResCustomerName('');
              setResPhone('');
              setResNotes('');
            }}
            className="lg:col-span-5 bg-[var(--md-sys-color-surface-container-low)] p-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)] space-y-3"
          >
            <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs pb-2 border-b border-[var(--md-sys-color-outline-variant)]">
              تسجيل حجز جديد أو عميل انتظار
            </div>

            <div className="md3-segmented w-full grid grid-cols-2">
              <button
                type="button"
                onClick={() => setResMode('confirmed')}
                className={resMode === 'confirmed' ? 'is-active' : ''}
              >
                حجز طاولة مؤكد
              </button>
              <button
                type="button"
                onClick={() => setResMode('waitlist')}
                className={resMode === 'waitlist' ? 'is-active' : ''}
              >
                قائمة انتظار
              </button>
            </div>

            <div>
              <label htmlFor="res-customer-name" className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">اسم العميل:</label>
              <input
                id="res-customer-name"
                type="text"
                required
                value={resCustomerName}
                onChange={(e) => setResCustomerName(e.target.value)}
                placeholder="مثال: أ/ كريم محمود"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="res-customer-phone" className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">رقم الموبايل:</label>
                <input
                  id="res-customer-phone"
                  type="tel"
                  value={resPhone}
                  onChange={(e) => setResPhone(e.target.value)}
                  placeholder="010..."
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
              <div>
                <label htmlFor="res-guests-count" className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">عدد الأفراد:</label>
                <input
                  id="res-guests-count"
                  type="number"
                  min="1"
                  max="20"
                  value={resGuests}
                  onChange={(e) => setResGuests(Number(e.target.value))}
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold text-center focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
            </div>

            {resMode === 'confirmed' && (
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="res-table-select" className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">الطاولة:</label>
                  <select
                    id="res-table-select"
                    value={resTableId}
                    onChange={(e) => setResTableId(e.target.value)}
                    className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 py-2 text-[var(--md-sys-color-on-surface)] font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  >
                    {availableTables.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.tableNumber} ({t.section})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="res-deposit-amount" className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">عربون الحجز (ج.م):</label>
                  <input
                    id="res-deposit-amount"
                    type="number"
                    min="0"
                    value={resDeposit}
                    onChange={(e) => setResDeposit(Number(e.target.value))}
                    className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums font-bold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="res-time-input" className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">الموعد:</label>
                <input
                  id="res-time-input"
                  type="text"
                  value={resTime}
                  onChange={(e) => setResTime(e.target.value)}
                  placeholder="09:00 م"
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-semibold focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
              <div>
                <label htmlFor="res-notes-input" className="block text-[var(--md-sys-color-on-surface-variant)] font-semibold mb-1">ملاحظات:</label>
                <input
                  id="res-notes-input"
                  type="text"
                  value={resNotes}
                  onChange={(e) => setResNotes(e.target.value)}
                  placeholder="عيد ميلاد / VIP"
                  className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              تأكيد وحفظ في القائمة
            </button>
          </form>

          {/* Right List: Active Reservations & Waitlist */}
          <div className="lg:col-span-7 space-y-2.5 max-h-[420px] overflow-y-auto">
            {reservations.map((res) => (
              <div
                key={res.id}
                className={`md3-card p-3.5 flex items-center justify-between gap-3 ${
                  res.status === 'seated'
                    ? 'bg-[var(--md-sys-color-surface-container-low)] opacity-60'
                    : res.status === 'waitlist'
                    ? 'bg-[var(--md-sys-color-secondary-container)]/40 dark:bg-[var(--md-sys-color-secondary-container)]/30 border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60'
                    : ''
                }`}
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <StatusIndicator
                      label={res.status === 'waitlist' ? 'قائمة انتظار' : `طاولة ${res.tableNumber}`}
                      tone={res.status === 'waitlist' ? 'warning' : res.status === 'seated' ? 'neutral' : 'info'}
                    />
                    <span className="font-bold text-[var(--md-sys-color-on-surface)] text-sm">
                      {res.customerName}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {res.guests} أفراد · {res.time}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-3 flex-wrap">
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Phone className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>{res.phone}</span>
                    </span>
                    {res.deposit > 0 && (
                      <span className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold font-mono tabular-nums">
                        عربون مسدد: {res.deposit} ج.م
                      </span>
                    )}
                  </div>
                  {res.notes && (
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                      {res.notes}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {res.status !== 'seated' && (
                    <button
                      type="button"
                      onClick={() => {
                        setReservations((prev) =>
                          prev.map((r) =>
                            r.id === res.id ? { ...r, status: 'seated' } : r
                          )
                        );
                        const targetT =
                          tables.find((t) => t.id === res.tableId) ||
                          availableTables[0];
                        if (targetT) {
                          setShowReservationsModal(false);
                          onSelectTableForOrder(targetT);
                        }
                      }}
                      className="px-3.5 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      تسكين وفتح الشيك
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label="حذف الحجز"
                    onClick={() =>
                      setReservations((prev) =>
                        prev.filter((r) => r.id !== res.id)
                      )
                    }
                    className="p-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-error-container)] dark:hover:bg-[var(--md-sys-color-error)]/40 hover:border-[var(--md-sys-color-error-container)] dark:hover:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-error-container)] dark:hover:text-[var(--md-sys-color-on-error-container)] cursor-pointer transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </ModalShell>

      {/* Add New Table Modal */}
      <ModalShell
        isOpen={isAddTableOpen}
        onClose={() => setIsAddTableOpen(false)}
        title="إضافة طاولة جديدة للكافيه"
        subtitle="تخصيص رقم الطاولة، منطقة الصالة، وعدد الكراسي المتاحة"
        icon={<RealTableIcon className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAddNewTableSubmit} className="space-y-4 text-xs">
          <div>
            <label htmlFor="new-table-number" className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1.5">
              رقم الطاولة أو اسمها:
            </label>
            <input
              id="new-table-number"
              type="text"
              required
              placeholder="مثال: T8 أو طاولة 5 أو بار 3"
              value={newTableNum}
              onChange={(e) => setNewTableNum(e.target.value)}
              className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2.5 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-sm focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div>
            <label htmlFor="new-table-section" className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1.5">
              القسم ومكان الجلوس:
            </label>
            <select
              id="new-table-section"
              value={newTableSection}
              onChange={(e) => setNewTableSection(e.target.value as CafeTable['section'])}
              className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2.5 text-[var(--md-sys-color-on-surface)] text-xs font-semibold focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            >
              <option value="الصالة الداخلية">الصالة الداخلية</option>
              <option value="التراس الخارجي">التراس الخارجي</option>
              <option value="ركن العائلات VIP">ركن العائلات VIP</option>
            </select>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1.5">
              سعة الكراسي:
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[1, 2, 4, 6].map((cap) => (
                <button
                  key={cap}
                  type="button"
                  onClick={() => setNewTableCapacity(cap)}
                  className={`py-2.5 rounded-full font-semibold text-xs border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    newTableCapacity === cap
                      ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  <span className="font-mono tabular-nums">{cap}</span> أفراد
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex gap-2">
            <button
              type="button"
              onClick={() => setIsAddTableOpen(false)}
              className="flex-1 py-2.5 px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold hover:bg-[var(--md-sys-color-surface-container)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              حفظ الطاولة
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Modal 4: 80mm Thermal Pre-Check / Guest Check Preview (شيك مبدئي لمراجعة العميل قبل الدفع) */}
      <ModalShell
        isOpen={Boolean(preCheckTable && preCheckTable.activeOrder)}
        onClose={() => setPreCheckTable(null)}
        title="شيك مراجعة مبدئي للعميل (Guest Check)"
        subtitle="يُقدم للطاولة قبل الدفع — الطاولة تظل مفتوحة لحين التحصيل الفعلي"
        icon={<Printer className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        {preCheckTable && preCheckTable.activeOrder && (() => {
          const ord = preCheckTable.activeOrder!;
          const sub = ord.subtotal;
          const taxExemptSub = sumMoney(
            ord.items
              .filter((it) => it.product.isTaxExempt)
              .map((it) => multiplyMoney(getCartItemUnitPrice(it), it.quantity))
          );
          const preCheckTotals = calculateInvoiceTotals({
            subtotal: sub,
            taxExemptSubtotal: taxExemptSub,
            taxRatePercent,
            taxPricingMode,
            serviceChargePercent,
            enableServiceCharge,
          });
          const serviceCharge = preCheckTotals.serviceChargeAmount;
          const tax = preCheckTotals.taxAmount;
          const grand = preCheckTotals.total;
          const assignedWaiter = getTableWaiter(preCheckTable, 0);

          return (
            <div className="space-y-4 text-xs">
              {/* 80mm Thermal Guest Check Paper Preview */}
              <div className="rounded-2xl border border-dashed border-[var(--md-sys-color-outline)] bg-[var(--md-sys-color-surface-container-low)] p-4 font-mono text-[var(--md-sys-color-on-surface)] space-y-2.5">
                <div className="text-center border-b border-dashed border-[var(--md-sys-color-outline-variant)] pb-2.5">
                  <div className="font-sans font-bold text-sm text-[var(--md-sys-color-on-surface)]">
                    شيك مراجعة مبدئي — غير خالص الدفع
                  </div>
                  <div className="text-[11px] font-sans font-semibold text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    طاولة: <span className="font-mono tabular-nums">{preCheckTable.tableNumber}</span> ({preCheckTable.section}) · الضيوف:{' '}
                    <span className="font-mono tabular-nums">{getTableGuests(preCheckTable)}</span>
                  </div>
                  <div className="text-[11px] font-sans font-semibold text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                    الكابتن المضيف: {assignedWaiter} · شيك <span className="font-mono tabular-nums">#{ord.orderNumber}</span>
                  </div>
                </div>

                <div className="space-y-1.5 py-1">
                  {ord.items.map((item, i) => (
                    <div key={i} className="flex items-center justify-between text-xs">
                      <span className="font-sans font-semibold text-[var(--md-sys-color-on-surface)]">
                        <span className="font-mono tabular-nums">{item.quantity}×</span> {getCartItemDisplayTitle(item)}
                      </span>
                      <span className="font-mono tabular-nums font-bold">
                        {multiplyMoney(getCartItemUnitPrice(item), item.quantity).toFixed(2)} ج.م
                      </span>
                    </div>
                  ))}
                </div>

                <div className="border-t border-dashed border-[var(--md-sys-color-outline-variant)] pt-2 space-y-1 text-xs">
                  <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] font-sans">
                    <span>المجموع الفرعي للأصناف:</span>
                    <span className="font-mono tabular-nums font-bold">{sub.toFixed(2)} ج.م</span>
                  </div>
                  {serviceCharge > 0 && (
                    <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] font-sans">
                      <span>رسوم الخدمة ({serviceChargePercent}%):</span>
                      <span className="font-mono tabular-nums font-bold">+{serviceCharge.toFixed(2)} ج.م</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] font-sans">
                    <span>
                      ضريبة القيمة المضافة ({taxRatePercent}%{' '}
                      {taxPricingMode === 'tax_inclusive' ? 'شاملة' : 'مضافة'}):
                    </span>
                    <span className="font-mono tabular-nums font-bold">{tax.toFixed(2)} ج.م</span>
                  </div>
                  <div className="flex justify-between font-sans font-bold text-sm text-[var(--md-sys-color-on-surface)] pt-1.5 border-t border-[var(--md-sys-color-outline-variant)]">
                    <span>الإجمالي المطلوب سداده:</span>
                    <span className="font-mono tabular-nums text-base text-[var(--md-sys-color-on-surface)]">
                      {formatCurrency(grand, currency, dialect)}
                    </span>
                  </div>
                </div>

                <div className="text-center text-[10px] font-sans font-medium text-[var(--md-sys-color-on-surface-variant)] pt-2 border-t border-dashed border-[var(--md-sys-color-outline-variant)]">
                  شكراً لتشريفكم — هذا الإيصال للمراجعة قبل السداد النهائي
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const esc = (raw: string) =>
                      String(raw || '')
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/"/g, '&quot;');
                    const itemsRows = (preCheckTable.activeOrder?.items || [])
                      .map((it: CartItem) => {
                        const unitPrice = getCartItemUnitPrice(it);
                        const lineTotal = multiplyMoney(unitPrice, it.quantity);
                        const modsText =
                          it.selectedModifiers && it.selectedModifiers.length > 0
                            ? `<div class="item-extra">+ ${it.selectedModifiers.map((m) => esc(m.optionName)).join('، ')}</div>`
                            : '';
                        const noteText = it.notes
                          ? `<div class="item-extra">ملاحظة: ${esc(it.notes)}</div>`
                          : '';
                        return `<tr><td class="col-item">${esc(getCartItemDisplayTitle(it))}${modsText}${noteText}</td><td class="col-qty">${roundQuantity(it.quantity)}</td><td class="col-total">${lineTotal.toFixed(2)}</td></tr>`;
                      })
                      .join('');
                    const bodyHtml = [
                      `<div class="receipt-page">`,
                      `  <div class="center">`,
                      `    <div class="badge-outline">شيك حساب مبدئي للمراجعة</div>`,
                      `    <div class="title">طاولة رقم ${esc(String(preCheckTable.tableNumber))}</div>`,
                      `  </div>`,
                      `  <div class="hr"></div>`,
                      `  <div class="row"><span>التاريخ والوقت:</span><span dir="ltr">${esc(new Date().toLocaleString('ar-EG'))}</span></div>`,
                      `  <div class="hr"></div>`,
                      `  <table>`,
                      `    <colgroup><col style="width:52%" /><col style="width:16%" /><col style="width:32%" /></colgroup>`,
                      `    <thead><tr><th class="col-item">الصنف</th><th class="col-qty">ك</th><th class="col-total">الإجمالي</th></tr></thead>`,
                      `    <tbody>${itemsRows}</tbody>`,
                      `  </table>`,
                      `  <div class="hr"></div>`,
                      `  <div class="row"><span>المجموع الفرعي:</span><span dir="ltr">${sub.toFixed(2)} ج.م</span></div>`,
                      `  <div class="row"><span>الضريبة والخدمة (${taxRatePercent}%):</span><span dir="ltr">${tax.toFixed(2)} ج.م</span></div>`,
                      `  <div class="total-box"><span>الإجمالي المطلوب:</span><span dir="ltr">${esc(formatCurrency(grand, currency, dialect))}</span></div>`,
                      `  <div class="center sub" style="margin-top:4px;">هذا الشيك للمراجعة قبل السداد النهائي</div>`,
                      `  <div class="cutter-feed-space" aria-hidden="true"></div>`,
                      `</div>`,
                    ].join('\n');
                    const checkHtml = wrapThermalDocumentHtml(
                      bodyHtml,
                      `شيك حساب مبدئي - طاولة ${preCheckTable.tableNumber}`,
                      '80mm'
                    );
                    const printerCfg = getSavedPrinterConfig();
                    printHtmlDocumentViaIframe(checkHtml, {
                      paperWidth: '80mm',
                      printerName: printerCfg.cashierPrinterName || undefined,
                    });
                    setPreCheckTable(null);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-all"
                >
                  <Printer className="h-4 w-4" />
                  <span>طباعة الشيك المبدئي (80mm)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = preCheckTable;
                    setPreCheckTable(null);
                    openTableCheckoutModal(target);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Banknote className="h-4 w-4" />
                  <span>الانتقال للتحصيل النهائي</span>
                </button>
              </div>
            </div>
          );
        })()}
      </ModalShell>
    </div>
  );
};
