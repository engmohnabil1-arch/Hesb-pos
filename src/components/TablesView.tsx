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
import { CafeTable, Currency, Dialect, CartItem, UserRole, getCartItemDisplayTitle, getCartItemUnitPrice } from '../types';
import { formatCurrency } from '../utils/formatters';
import { DiningTableGraphic, RealTableIcon } from './DiningTableGraphic';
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
  userRole?: UserRole;
  taxRatePercent?: number;
}

export const TablesView: React.FC<TablesViewProps> = ({
  tables,
  currency,
  dialect,
  onSelectTableForOrder,
  onCloseTableTab,
  onAddTable,
  onMoveOrMergeTable,
  userRole = 'cashier',
  taxRatePercent = 14,
}) => {
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [isAddTableOpen, setIsAddTableOpen] = useState<boolean>(false);
  const [newTableNum, setNewTableNum] = useState<string>('');
  const [newTableSection, setNewTableSection] = useState<CafeTable['section']>('الصالة الداخلية');
  const [newTableCapacity, setNewTableCapacity] = useState<number>(4);
  const [tableGuestCounts, setTableGuestCounts] = useState<Record<string, number>>({});

  // Waiter Assignment & Pre-Check (Guest Check / شيك مبدئي قبل الدفع) State
  const WAITERS_LIST = ['كابتن حسام', 'كابتن محمود', 'كابتن عمر', 'كابتن سارة'];
  const [tableWaiters, setTableWaiters] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem('hisba_table_waiters_v1');
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
    return {};
  });
  const [billRequestedTables, setBillRequestedTables] = useState<Record<string, boolean>>({});
  const [preCheckTable, setPreCheckTable] = useState<CafeTable | null>(null);

  const assignWaiterToTable = (tableId: string, waiter: string) => {
    setTableWaiters((prev) => {
      const next = { ...prev, [tableId]: waiter };
      try {
        localStorage.setItem('hisba_table_waiters_v1', JSON.stringify(next));
      } catch (_e) {}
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
    if (table.activeOrder) {
      table.activeOrder.guestCount = next;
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
  >(() => {
    try {
      const saved = localStorage.getItem('hisba_table_reservations_v1');
      if (saved) return JSON.parse(saved);
    } catch (_e) {}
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
        status: 'confirmed',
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
        status: 'waitlist',
      },
    ];
  });

  React.useEffect(() => {
    try {
      localStorage.setItem('hisba_table_reservations_v1', JSON.stringify(reservations));
    } catch (_e) {}
  }, [reservations]);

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
  });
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
      {/* Top Stats Hairline-Divided Ledger Strip */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E4E4DF]">
        <div className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 text-xs font-bold">إجمالي الطاولات</span>
            <RealTableIcon className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-[#0B0F14] font-mono tabular-nums">
            {totalTables}
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 text-xs font-bold">مشغولة</span>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-amber-700 font-mono tabular-nums">
            {occupiedTables.length}
          </div>
        </div>

        <div className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 text-xs font-bold">شاغرة</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-emerald-700 font-mono tabular-nums">
            {availableTables.length}
          </div>
        </div>

        <div className="p-4 bg-[#0B0F14] text-white">
          <div className="flex items-center justify-between">
            <span className="text-slate-400 text-xs font-bold">الطلبات المفتوحة</span>
            <Receipt className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-white font-mono tabular-nums">
            {totalOpenTabsAmount.toFixed(0)}{' '}
            <span className="text-xs font-normal text-slate-400">ج.م</span>
          </div>
        </div>
      </div>

      {/* Filter and Table Management Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white border border-[#E4E4DF] p-3 rounded-2xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap">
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
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                selectedSection === sec.id
                  ? 'bg-[#0B0F14] text-white'
                  : 'bg-[#F4F4F2] text-slate-700 hover:bg-[#E9E9E3]'
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowReservationsModal(true)}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B0F14] hover:bg-[#1B2430] text-white font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <CalendarClock className="h-3.5 w-3.5 text-[var(--hesba-accent-on-dark,#FBBF24)]" />
            <span>
              الحجوزات (<span className="font-mono tabular-nums">{reservations.filter((r) => r.status !== 'seated').length}</span>)
            </span>
          </button>

          {occupiedTables.length > 0 && onMoveOrMergeTable && (
            <button
              type="button"
              onClick={() => openMoveMergeModal(occupiedTables[0])}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F9F9F7] hover:bg-[#F4F4F2] text-[#0B0F14] font-bold text-xs transition-colors border border-[#E4E4DF] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowRightLeft className="h-3.5 w-3.5 text-slate-600" />
              <span>نقل / دمج</span>
            </button>
          )}

          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setIsAddTableOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>طاولة جديدة</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Tables Visual Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {filteredTables.map((table, idx) => {
          const isOccupied = table.status === 'occupied';
          const elapsedMins =
            table.activeOrder?.elapsedMinutes ??
            table.elapsedMinutes ??
            (isOccupied ? (idx % 2 === 0 ? 68 : 25) : 0);
          const isIdleAlert = isOccupied && elapsedMins >= 60;

          return (
            <div
              key={table.id}
              className={`relative rounded-2xl p-4 transition-colors border bg-white flex flex-col justify-between ${
                isIdleAlert
                  ? 'border-rose-300 ring-1 ring-rose-500/15'
                  : isOccupied
                  ? 'border-amber-300'
                  : 'border-[#E4E4DF] hover:border-[#CECEC6]'
              }`}
            >
              <div>
                {/* Header row: Table Info & Status Badge */}
                <div className="flex items-center justify-between pb-2.5 border-b border-[#E4E4DF]/70">
                  <div className="flex items-center gap-2">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center font-bold font-mono tabular-nums text-xs ${
                        isIdleAlert
                          ? 'bg-rose-600 text-white'
                          : isOccupied
                          ? 'bg-amber-600 text-white'
                          : 'bg-[#0B0F14] text-white'
                      }`}
                    >
                      {table.tableNumber}
                    </div>
                    <div>
                      <div className="font-semibold text-slate-900 text-xs">{table.section}</div>
                      <div className="text-[11px] text-slate-500">
                        السعة الافتراضية: <span className="font-mono tabular-nums">{table.capacity}</span> مقاعد
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isOccupied && billRequestedTables[table.id] && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[10px] font-semibold">
                        طلب الشيك
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                        isIdleAlert
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : isOccupied
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {isIdleAlert ? 'متأخرة' : isOccupied ? 'مشغولة' : 'شاغرة'}
                    </span>
                  </div>
                </div>

                {/* Waiter Assignment Row */}
                <div className="mt-2.5 flex items-center justify-between gap-2 pb-2 border-b border-slate-100 text-[11px]">
                  <span className="text-slate-600 font-medium flex items-center gap-1.5">
                    <UserCheck className="h-3.5 w-3.5 text-slate-600" />
                    <span>الكابتن المسؤول:</span>
                  </span>
                  <select
                    aria-label={`الكابتن المسؤول عن طاولة ${table.tableNumber}`}
                    value={getTableWaiter(table, idx)}
                    onChange={(e) => assignWaiterToTable(table.id, e.target.value)}
                    className="bg-white border border-slate-200 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-900 focus:outline-none focus:border-slate-900 cursor-pointer"
                  >
                    {WAITERS_LIST.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Interactive Architectural Table Graphic + Live Guest Counter (- / +) */}
                <div className="my-2.5 py-2 px-1 bg-slate-50/70 rounded-lg flex items-center justify-between gap-2">
                  <DiningTableGraphic
                    tableNumber={table.tableNumber}
                    guestCount={getTableGuests(table)}
                    capacity={table.capacity}
                    status={
                      isIdleAlert
                        ? 'alert'
                        : isOccupied
                        ? 'occupied'
                        : reservations.some(
                            (r) => r.tableId === table.id && r.status === 'confirmed'
                          )
                        ? 'reserved'
                        : 'available'
                    }
                    size="sm"
                  />

                  <div className="flex flex-col items-end gap-1.5">
                    <span className="text-[11px] font-medium text-slate-600 flex items-center gap-1">
                      <Users className="h-3 w-3 text-slate-500" />
                      <span>الضيوف</span>
                    </span>
                    <div className="inline-flex items-center gap-1 bg-white rounded-lg border border-slate-200 p-1">
                      <button
                        type="button"
                        aria-label="تقليل عدد الضيوف"
                        onClick={() => updateTableGuests(table, -1)}
                        disabled={getTableGuests(table) <= 1}
                        className="h-7 w-7 rounded-md bg-slate-100 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 text-slate-800 flex items-center justify-center transition-colors cursor-pointer"
                        title="تقليل الضيوف"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>

                      <div className="min-w-[52px] text-center px-1">
                        <span className="font-mono tabular-nums text-sm font-bold text-slate-900">
                          {getTableGuests(table)}
                        </span>
                        <span className="text-[10px] font-medium text-slate-500 mr-1">
                          ضيوف
                        </span>
                      </div>

                      <button
                        type="button"
                        aria-label="زيادة عدد الضيوف"
                        onClick={() => updateTableGuests(table, 1)}
                        className="h-7 w-7 rounded-md bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center transition-colors cursor-pointer"
                        title="زيادة الضيوف"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Body: Occupied details + Table Timer */}
                {isOccupied && table.activeOrder ? (
                  <div className="py-1.5 space-y-2 text-xs border-t border-slate-100">
                    <div className="flex items-center justify-between text-slate-700 pt-1">
                      <span
                        className={`flex items-center gap-1 text-[11px] font-semibold ${
                          isIdleAlert ? 'text-rose-700' : 'text-slate-700'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                        <span>منذ <span className="font-mono tabular-nums">{elapsedMins}</span> دقيقة</span>
                      </span>
                      <span className="text-[11px] font-medium text-slate-600">
                        <span className="font-mono tabular-nums">{getTableGuests(table)}</span> أفراد
                      </span>
                    </div>

                    {isIdleAlert && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700 font-medium">
                        مضى أكثر من ساعة — يُنصح بمتابعة الطاولة
                      </div>
                    )}

                    {table.activeOrder.customerName && (
                      <div className="text-[11px] text-slate-700 font-medium truncate">
                        العميل: {table.activeOrder.customerName}
                      </div>
                    )}

                    {/* Items quick preview */}
                    <div className="divide-y divide-slate-100 border-y border-slate-100 py-1">
                      {table.activeOrder.items.slice(0, 3).map((item, i) => (
                        <div key={i} className="flex justify-between py-1 text-[11px] text-slate-800">
                          <span className="truncate max-w-[145px] font-medium">
                            <span className="font-mono tabular-nums">{item.quantity}×</span> {item.product.nameEg}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-slate-700">
                            {(item.quantity * item.product.price).toFixed(0)} ج.م
                          </span>
                        </div>
                      ))}
                      {table.activeOrder.items.length > 3 && (
                        <div className="text-[11px] text-amber-700 font-medium pt-1">
                          + <span className="font-mono tabular-nums">{table.activeOrder.items.length - 3}</span> أصناف أخرى...
                        </div>
                      )}
                    </div>

                    {/* Subtotal */}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-slate-600 text-xs font-medium">حساب الأصناف:</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 text-base">
                        {table.activeOrder.subtotal.toFixed(2)} ج.م
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="py-2 border-t border-slate-100 flex flex-col items-center justify-center text-center text-slate-500">
                    {(() => {
                      const activeRes = reservations.find(
                        (r) => r.tableId === table.id && r.status === 'confirmed'
                      );
                      if (activeRes) {
                        return (
                          <div className="w-full p-2.5 rounded-lg bg-sky-50/70 border border-sky-200 text-right space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="text-[11px] font-semibold text-sky-900">
                                محجوزة (<span className="font-mono tabular-nums">{activeRes.time}</span>)
                              </span>
                              {activeRes.deposit > 0 && (
                                <span className="text-[11px] font-semibold text-emerald-700">
                                  عربون: <span className="font-mono tabular-nums">{activeRes.deposit}</span> ج.م
                                </span>
                              )}
                            </div>
                            <div className="font-semibold text-slate-900 text-xs">
                              {activeRes.customerName}
                            </div>
                            <div className="text-[11px] text-slate-600 flex items-center gap-1.5">
                              <Phone className="h-3 w-3 text-slate-500 shrink-0" />
                              <span className="font-mono tabular-nums">{activeRes.phone}</span>
                              <span aria-hidden="true">·</span>
                              <span><span className="font-mono tabular-nums">{activeRes.guests}</span> ضيوف</span>
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div className="text-[11px] font-medium text-emerald-800 bg-emerald-50/60 border border-emerald-200/70 rounded-lg py-1.5 px-3 w-full">
                          الطاولة جاهزة لاستقبال (<span className="font-mono tabular-nums">{getTableGuests(table)}</span> ضيوف)
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Actions Footer */}
              <div className="pt-3 border-t border-slate-100 space-y-1.5">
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
                        className="flex-1 py-2 px-2 rounded-lg bg-white hover:bg-slate-50 text-slate-800 font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors border border-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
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
                        className="py-2 px-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors border border-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                        title="طباعة شيك مبدئي لمراجعة العميل قبل الدفع (Guest Check)"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>شيك مبدئي</span>
                      </button>

                      {onMoveOrMergeTable && (
                        <button
                          type="button"
                          onClick={() => openMoveMergeModal(table)}
                          className="py-2 px-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] flex items-center justify-center gap-1 transition-colors border border-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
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
                      className="w-full py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                    className="w-full py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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

      {/* Modal 1: Move / Merge Tables (نقل أو دمج الطاولات والأصناف) */}
      {moveSourceTable && moveSourceTable.activeOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setMoveSourceTable(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="نقل أو دمج الطاولات والأصناف"
            className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-slate-900 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <ArrowRightLeft className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    نقل أو دمج طاولة (<span className="font-mono tabular-nums">{moveSourceTable.tableNumber}</span> — {moveSourceTable.section})
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    انقل الشيك لطاولة فارغة أو ادمجه مع طاولة مشغولة بخطوة واحدة
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setMoveSourceTable(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Source Table Selector (if multiple occupied tables exist) */}
            {occupiedTables.length > 1 && (
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-700">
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
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                        moveSourceTable.id === occ.id
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      طاولة <span className="font-mono tabular-nums">{occ.tableNumber}</span> (<span className="font-mono tabular-nums">{occ.activeOrder?.subtotal.toFixed(0)}</span> ج.م)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Transfer Scope: Full Check vs Specific Items */}
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setTransferScope('all_items')}
                className={`py-2 px-3 rounded-md font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  transferScope === 'all_items'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MoveRight className="h-4 w-4" />
                <span>نقل / دمج الشيك بالكامل</span>
              </button>
              <button
                type="button"
                onClick={() => setTransferScope('selected_items')}
                className={`py-2 px-3 rounded-md font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                  transferScope === 'selected_items'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Split className="h-4 w-4" />
                <span>نقل أصناف محددة فقط</span>
              </button>
            </div>

            {/* Specific Items Selector when transferScope === 'selected_items' */}
            {transferScope === 'selected_items' && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 max-h-40 overflow-y-auto">
                <div className="text-[11px] font-semibold text-slate-700 mb-1">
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
                      className={`w-full p-2 rounded-lg border flex items-center justify-between text-xs transition-colors cursor-pointer ${
                        isChecked
                          ? 'bg-slate-100 border-slate-900 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-4 w-4 rounded flex items-center justify-center border ${
                            isChecked
                              ? 'bg-slate-900 border-slate-900 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                        <span className="font-semibold">
                          <span className="font-mono tabular-nums">{item.quantity}×</span> {item.product.nameEg}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {(item.quantity * item.product.price).toFixed(2)} ج.م
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Target Table Grid Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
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
                        className={`p-3 rounded-lg border text-right transition-colors flex flex-col justify-between gap-1.5 cursor-pointer ${
                          isSelected
                            ? 'bg-slate-50 border-slate-900 ring-1 ring-slate-900'
                            : isTargetOccupied
                            ? 'bg-amber-50/40 border-amber-200 hover:border-amber-300'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono tabular-nums font-bold text-sm text-slate-900">
                            {target.tableNumber}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold whitespace-nowrap ${
                              isTargetOccupied
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {isTargetOccupied ? 'دمج شيكين' : 'طاولة متاحة'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-medium truncate">
                          {target.section}
                        </div>
                        {isTargetOccupied && target.activeOrder && (
                          <div className="text-[11px] font-mono tabular-nums font-semibold text-amber-900 pt-1 border-t border-amber-200/70">
                            شيك حالي: {target.activeOrder.subtotal.toFixed(0)} ج.م
                          </div>
                        )}
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Action Summary Banner */}
            {selectedTargetTable && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <Combine className="h-4 w-4 text-slate-700 shrink-0" />
                  <span className="font-semibold text-slate-800">
                    {selectedTargetTable.status === 'occupied'
                      ? `سيتم دمج الأصناف مع شيك طاولة (${selectedTargetTable.tableNumber})`
                      : `سيتم نقل الأصناف إلى طاولة (${selectedTargetTable.tableNumber}) المتاحة`}
                  </span>
                </div>
                <span className="font-mono tabular-nums font-bold text-slate-900 shrink-0">
                  {moveSourceTable.tableNumber} → {selectedTargetTable.tableNumber}
                </span>
              </div>
            )}

            {/* Confirm / Cancel Footer */}
            <div className="flex gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setMoveSourceTable(null)}
                className="flex-1 py-2.5 px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                className="flex-[2] py-2.5 px-5 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-100 disabled:text-slate-400 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
              >
                <ArrowRightLeft className="h-4 w-4" />
                <span>
                  {selectedTargetTable?.status === 'occupied'
                    ? `تأكيد الدمج في طاولة (${selectedTargetTable.tableNumber})`
                    : `تأكيد النقل إلى طاولة (${selectedTargetTable?.tableNumber || ''})`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Table Checkout & Split Bill (تقسيم الشيك والتحقق الصارم من الدفع) */}
      {checkoutTable && checkoutTable.activeOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setCheckoutTable(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تحصيل وتقفيل شيك الطاولة"
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-slate-800 space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-slate-900 text-white font-bold flex items-center justify-center font-mono tabular-nums text-sm shrink-0">
                  {checkoutTable.tableNumber}
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    تحصيل وتقفيل شيك طاولة (<span className="font-mono tabular-nums">{checkoutTable.tableNumber}</span>)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    اختر دفع الشيك بالكامل أو تقسيم الحساب بالتساوي أو بالأصناف
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setCheckoutTable(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Split Mode Selector */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setSplitMode('full')}
                className={`py-2 px-2 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  splitMode === 'full'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                دفع الشيك بالكامل
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('equal')}
                className={`py-2 px-2 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  splitMode === 'equal'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                تقسيم بالتساوي
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('by_item')}
                className={`py-2 px-2 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  splitMode === 'by_item'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                تقسيم بالأصناف
              </button>
            </div>

            {/* Equal Split Calculator */}
            {splitMode === 'equal' && (
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">تقسيم إجمالي الفاتورة على عدد الأفراد:</span>
                  <div className="flex items-center gap-1.5">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEqualSplitCount(n)}
                        className={`h-7 w-7 rounded-md font-mono tabular-nums font-bold cursor-pointer transition-colors ${
                          equalSplitCount === n
                            ? 'bg-slate-900 text-white'
                            : 'bg-white border border-slate-200 text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-slate-800 font-semibold">
                    المطلوب من كل فرد (<span className="font-mono tabular-nums">{equalSplitCount}</span> أفراد):
                  </span>
                  <span className="text-base font-bold font-mono tabular-nums text-slate-900">
                    {formatCurrency(currentTotal / equalSplitCount, currency, dialect)} / للفرد
                  </span>
                </div>
              </div>
            )}

            {/* Split By Item Selector */}
            {splitMode === 'by_item' && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-2 text-xs max-h-48 overflow-y-auto">
                <div className="text-[11px] font-semibold text-slate-700 mb-1">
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
                      className={`w-full p-2.5 rounded-lg border flex items-center justify-between transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-50/70 border-emerald-500 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-4 w-4 rounded flex items-center justify-center border ${
                            selected
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 bg-white'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                        <span className="font-semibold">
                          <span className="font-mono tabular-nums">{item.quantity}×</span> {item.product.nameEg}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-slate-900">
                        {(item.quantity * item.product.price).toFixed(2)} ج.م
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Totals Breakdown */}
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>المجموع قبل الضريبة:</span>
                <span className="font-mono tabular-nums">{currentSubtotal.toFixed(2)} ج.م</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>ضريبة القيمة المضافة (<span className="font-mono tabular-nums">{taxRatePercent}%</span>):</span>
                <span className="font-mono tabular-nums">+{currentTax.toFixed(2)} ج.م</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-slate-200">
                <span className="font-bold text-slate-900 text-sm">الإجمالي المطلوب تحصيله:</span>
                <span className="font-mono tabular-nums font-bold text-lg text-slate-900">
                  {formatCurrency(currentTotal, currency, dialect)}
                </span>
              </div>
            </div>

            {/* Payment Method & Cash Validation */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2.5 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>كاش نقدي</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`py-2.5 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>فيزا / كارت</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('instapay')}
                className={`py-2.5 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  paymentMethod === 'instapay'
                    ? 'bg-slate-900 border-slate-900 text-white'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>انستاباي</span>
              </button>
            </div>

            {paymentMethod === 'cash' && (
              <div
                className={`p-3 rounded-lg border space-y-2 text-xs ${
                  isCashUnderpaid
                    ? 'bg-rose-50 border-rose-300'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-800">المبلغ المستلم كاش:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCashTendered(currentTotal.toFixed(2))}
                      className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] font-mono tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                      className="w-24 rounded-lg bg-white border border-slate-300 px-2.5 py-1 text-center font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                {isCashUnderpaid && (
                  <div className="p-2 rounded-lg bg-white border border-rose-300 text-rose-700 flex items-center gap-2 font-semibold">
                    <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
                    <span>
                      مرفوض: المدفوع أقل من المطلوب! متبقي تحصيل <span className="font-mono tabular-nums">{cashShortfall.toFixed(2)}</span> ج.م
                    </span>
                  </div>
                )}

                {!isCashUnderpaid && hasCashInput && cashChange > 0 && (
                  <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-emerald-700 font-bold">
                    <span>الباقي للعميل:</span>
                    <span className="font-mono tabular-nums text-sm">
                      {formatCurrency(cashChange, currency, dialect)}
                    </span>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmTableCheckout}
              disabled={!canConfirmTablePayment}
              className={`w-full py-2.5 px-4 rounded-lg font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 ${
                canConfirmTablePayment
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                  : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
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
          </div>
        </div>
      )}

      {/* Modal: Table Reservations & Live Waitlist */}
      {showReservationsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setShowReservationsModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="نظام حجز الطاولات المسبق وقائمة الانتظار"
            className="w-full max-w-3xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-slate-900 space-y-4 my-auto text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                  <CalendarClock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                    نظام حجز الطاولات المسبق وقائمة الانتظار
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    إدارة حجوزات الطاولات، العرابين المدفوعة، وقائمة انتظار الذروة
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setShowReservationsModal(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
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
                className="lg:col-span-5 bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3"
              >
                <div className="font-bold text-slate-900 text-xs pb-2 border-b border-slate-200">
                  تسجيل حجز جديد أو عميل انتظار
                </div>

                <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setResMode('confirmed')}
                    className={`py-2 px-2 rounded-md font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      resMode === 'confirmed'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    حجز طاولة مؤكد
                  </button>
                  <button
                    type="button"
                    onClick={() => setResMode('waitlist')}
                    className={`py-2 px-2 rounded-md font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      resMode === 'waitlist'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    قائمة انتظار
                  </button>
                </div>

                <div>
                  <label htmlFor="res-customer-name" className="block text-slate-700 font-semibold mb-1">اسم العميل:</label>
                  <input
                    id="res-customer-name"
                    type="text"
                    required
                    value={resCustomerName}
                    onChange={(e) => setResCustomerName(e.target.value)}
                    placeholder="مثال: أ/ كريم محمود"
                    className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="res-customer-phone" className="block text-slate-700 font-semibold mb-1">رقم الموبايل:</label>
                    <input
                      id="res-customer-phone"
                      type="tel"
                      value={resPhone}
                      onChange={(e) => setResPhone(e.target.value)}
                      placeholder="010..."
                      className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-guests-count" className="block text-slate-700 font-semibold mb-1">عدد الأفراد:</label>
                    <input
                      id="res-guests-count"
                      type="number"
                      min="1"
                      max="20"
                      value={resGuests}
                      onChange={(e) => setResGuests(Number(e.target.value))}
                      className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 font-mono tabular-nums font-bold text-center focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                {resMode === 'confirmed' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="res-table-select" className="block text-slate-700 font-semibold mb-1">الطاولة:</label>
                      <select
                        id="res-table-select"
                        value={resTableId}
                        onChange={(e) => setResTableId(e.target.value)}
                        className="w-full rounded-lg bg-white border border-slate-200 px-2.5 py-2 font-semibold focus:outline-none focus:border-slate-900"
                      >
                        {availableTables.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.tableNumber} ({t.section})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="res-deposit-amount" className="block text-slate-700 font-semibold mb-1">عربون الحجز (ج.م):</label>
                      <input
                        id="res-deposit-amount"
                        type="number"
                        min="0"
                        value={resDeposit}
                        onChange={(e) => setResDeposit(Number(e.target.value))}
                        className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 font-mono tabular-nums font-bold focus:outline-none focus:border-slate-900"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="res-time-input" className="block text-slate-700 font-semibold mb-1">الموعد:</label>
                    <input
                      id="res-time-input"
                      type="text"
                      value={resTime}
                      onChange={(e) => setResTime(e.target.value)}
                      placeholder="09:00 م"
                      className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 font-semibold focus:outline-none focus:border-slate-900"
                    />
                  </div>
                  <div>
                    <label htmlFor="res-notes-input" className="block text-slate-700 font-semibold mb-1">ملاحظات:</label>
                    <input
                      id="res-notes-input"
                      type="text"
                      value={resNotes}
                      onChange={(e) => setResNotes(e.target.value)}
                      placeholder="عيد ميلاد / VIP"
                      className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 focus:outline-none focus:border-slate-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  تأكيد وحفظ في القائمة
                </button>
              </form>

              {/* Right List: Active Reservations & Waitlist */}
              <div className="lg:col-span-7 space-y-2.5 max-h-[420px] overflow-y-auto">
                {reservations.map((res) => (
                  <div
                    key={res.id}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                      res.status === 'seated'
                        ? 'bg-slate-50 border-slate-200 opacity-60'
                        : res.status === 'waitlist'
                        ? 'bg-amber-50/50 border-amber-200'
                        : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap ${
                            res.status === 'waitlist'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-900 text-white'
                          }`}
                        >
                          {res.status === 'waitlist'
                            ? 'قائمة انتظار'
                            : `طاولة ${res.tableNumber}`}
                        </span>
                        <span className="font-bold text-slate-900 text-sm">
                          {res.customerName}
                        </span>
                        <span className="font-mono tabular-nums text-[11px] text-slate-500">
                          {res.guests} أفراد · {res.time}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 flex items-center gap-3 flex-wrap">
                        <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                          <Phone className="h-3.5 w-3.5 text-slate-500" />
                          <span>{res.phone}</span>
                        </span>
                        {res.deposit > 0 && (
                          <span className="text-emerald-700 font-semibold font-mono tabular-nums">
                            عربون مسدد: {res.deposit} ج.م
                          </span>
                        )}
                      </div>
                      {res.notes && (
                        <div className="text-[11px] text-slate-500">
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
                          className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                        className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-700 cursor-pointer transition-colors"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add New Table Modal */}
      {isAddTableOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4"
          onClick={() => setIsAddTableOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إضافة طاولة جديدة"
            className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl text-slate-800 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <RealTableIcon className="h-5 w-5 text-slate-900" />
                <h3 className="font-bold text-slate-900 text-sm">
                  إضافة طاولة جديدة للكافيه
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsAddTableOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAddNewTableSubmit} className="space-y-3.5 text-xs">
              <div>
                <label htmlFor="new-table-number" className="block text-slate-800 font-semibold mb-1">
                  رقم الطاولة أو اسمها:
                </label>
                <input
                  id="new-table-number"
                  type="text"
                  required
                  placeholder="مثال: T8 أو طاولة 5 أو بار 3"
                  value={newTableNum}
                  onChange={(e) => setNewTableNum(e.target.value)}
                  className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono tabular-nums text-sm focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label htmlFor="new-table-section" className="block text-slate-800 font-semibold mb-1">
                  القسم ومكان الجلوس:
                </label>
                <select
                  id="new-table-section"
                  value={newTableSection}
                  onChange={(e) => setNewTableSection(e.target.value as CafeTable['section'])}
                  className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                >
                  <option value="الصالة الداخلية">الصالة الداخلية</option>
                  <option value="التراس الخارجي">التراس الخارجي</option>
                  <option value="ركن العائلات VIP">ركن العائلات VIP</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-800 font-semibold mb-1">
                  سعة الكراسي:
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 4, 6].map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => setNewTableCapacity(cap)}
                      className={`py-2 rounded-lg font-semibold text-xs border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        newTableCapacity === cap
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span className="font-mono tabular-nums">{cap}</span> أفراد
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddTableOpen(false)}
                  className="flex-1 py-2.5 px-4 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  حفظ الطاولة
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal 4: 80mm Thermal Pre-Check / Guest Check Preview (شيك مبدئي لمراجعة العميل قبل الدفع) */}
      {preCheckTable && preCheckTable.activeOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4 overflow-y-auto"
          onClick={() => setPreCheckTable(null)}
        >
          {(() => {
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
            });
            const tax = preCheckTotals.taxAmount;
            const grand = preCheckTotals.total;
            const assignedWaiter = getTableWaiter(preCheckTable, 0);

            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="شيك مراجعة مبدئي للعميل"
                className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl space-y-4 my-auto text-xs"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
                      <Printer className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm">
                        شيك مراجعة مبدئي للعميل (Guest Check)
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        يُقدم للطاولة قبل الدفع — الطاولة تظل مفتوحة لحين التحصيل الفعلي
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="إغلاق"
                    onClick={() => setPreCheckTable(null)}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* 80mm Thermal Guest Check Paper */}
                <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4 font-mono text-slate-900 space-y-2.5">
                  <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
                    <div className="font-sans font-bold text-sm text-slate-950">
                      شيك مراجعة مبدئي — غير خالص الدفع
                    </div>
                    <div className="text-[11px] font-sans font-semibold text-slate-600 mt-0.5">
                      طاولة: <span className="font-mono tabular-nums">{preCheckTable.tableNumber}</span> ({preCheckTable.section}) · الضيوف:{' '}
                      <span className="font-mono tabular-nums">{getTableGuests(preCheckTable)}</span>
                    </div>
                    <div className="text-[11px] font-sans font-semibold text-slate-700 mt-0.5">
                      الكابتن المضيف: {assignedWaiter} · شيك <span className="font-mono tabular-nums">#{ord.orderNumber}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 py-1">
                    {ord.items.map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="font-sans font-semibold text-slate-900">
                          <span className="font-mono tabular-nums">{item.quantity}×</span> {item.product.nameEg}
                        </span>
                        <span className="font-mono tabular-nums font-bold">
                          {multiplyMoney(getCartItemUnitPrice(item), item.quantity).toFixed(2)} ج.م
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600 font-sans">
                      <span>المجموع الفرعي للأصناف:</span>
                      <span className="font-mono tabular-nums font-bold">{sub.toFixed(2)} ج.م</span>
                    </div>
                    <div className="flex justify-between text-slate-600 font-sans">
                      <span>الضريبة والخدمة ({taxRatePercent}%):</span>
                      <span className="font-mono tabular-nums font-bold">{tax.toFixed(2)} ج.م</span>
                    </div>
                    <div className="flex justify-between font-sans font-bold text-sm text-slate-950 pt-1.5 border-t border-slate-300">
                      <span>الإجمالي المطلوب سداده:</span>
                      <span className="font-mono tabular-nums text-base text-slate-900">
                        {formatCurrency(grand, currency, dialect)}
                      </span>
                    </div>
                  </div>

                  <div className="text-center text-[10px] font-sans font-medium text-slate-500 pt-2 border-t border-dashed border-slate-300">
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
                    className="flex-1 py-2.5 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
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
                    className="flex-1 py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Banknote className="h-4 w-4" />
                    <span>الانتقال للتحصيل النهائي</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
};
