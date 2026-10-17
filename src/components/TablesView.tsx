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
  Sparkles,
  Printer,
  UserCheck,
} from 'lucide-react';
import { CafeTable, Currency, Dialect, CartItem, UserRole } from '../types';
import { formatCurrency } from '../utils/formatters';
import { DiningTableGraphic, RealTableIcon } from './DiningTableGraphic';
import { printHtmlDocumentViaIframe } from '../utils/directPrinter';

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
  const occupancyRate =
    totalTables > 0 ? Math.round((occupiedTables.length / totalTables) * 100) : 0;
  const totalOpenTabsAmount = occupiedTables.reduce(
    (acc, t) => acc + (t.activeOrder?.subtotal || 0),
    0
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

  const currentSubtotal = itemsToPay.reduce(
    (sum, item) => sum + item.product.price * item.quantity,
    0
  );
  const currentTax = Number(((currentSubtotal * taxRatePercent) / 100).toFixed(2));
  const currentTotal = Number((currentSubtotal + currentTax).toFixed(2));

  const hasCashInput = cashTendered.trim() !== '';
  const parsedCash = hasCashInput ? parseFloat(cashTendered) : currentTotal;
  const isCashUnderpaid =
    paymentMethod === 'cash' &&
    hasCashInput &&
    (isNaN(parsedCash) || parsedCash < currentTotal - 0.01);
  const cashShortfall = isCashUnderpaid
    ? Number((currentTotal - (isNaN(parsedCash) ? 0 : parsedCash)).toFixed(2))
    : 0;
  const cashChange =
    paymentMethod === 'cash' && !isCashUnderpaid && hasCashInput
      ? Math.max(0, Number((parsedCash - currentTotal).toFixed(2)))
      : 0;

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
      {/* Top Stats Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 text-xs font-bold">إجمالي الطاولات</span>
            <RealTableIcon className="h-4 w-4 text-[#0F4C5C]" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black text-slate-900 font-mono">
            {totalTables}
          </div>
        </div>

        <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-amber-900 text-xs font-black">مشغولة</span>
            <div className="h-2.5 w-2.5 rounded-full bg-amber-500 animate-ping" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black text-slate-900 font-mono">
            {occupiedTables.length}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-300 bg-emerald-50/70 p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-emerald-900 text-xs font-black">شاغرة</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black text-emerald-800 font-mono">
            {availableTables.length}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 text-xs font-bold">الطلبات المفتوحة</span>
            <Receipt className="h-4 w-4 text-[#0F4C5C]" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-black text-slate-900 font-mono">
            {totalOpenTabsAmount.toFixed(0)}{' '}
            <span className="text-xs text-slate-600">ج.م</span>
          </div>
        </div>
      </div>

      {/* Filter and Table Management Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 bg-white border border-slate-200 p-3 rounded-2xl shadow-xs">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap pb-1">
          {[
            { id: 'all', label: 'الكل' },
            { id: 'الصالة الداخلية', label: 'الصالة الداخلية' },
            { id: 'التراس الخارجي', label: 'التراس الخارجي' },
            { id: 'ركن العائلات VIP', label: 'ركن العائلات VIP' },
          ].map((sec) => (
            <button
              key={sec.id}
              onClick={() => setSelectedSection(sec.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap transition-all ${
                selectedSection === sec.id
                  ? 'bg-[#0F4C5C] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-800 hover:bg-slate-200'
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
            className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white font-black text-xs transition-all shadow-xs"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span>
              الحجوزات ({reservations.filter((r) => r.status !== 'seated').length})
            </span>
          </button>

          {occupiedTables.length > 0 && onMoveOrMergeTable && (
            <button
              type="button"
              onClick={() => openMoveMergeModal(occupiedTables[0])}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-500 text-amber-900 hover:text-white font-black text-xs transition-all border border-amber-300"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" />
              <span>نقل / دمج</span>
            </button>
          )}

          {userRole === 'admin' && (
            <button
              onClick={() => setIsAddTableOpen(true)}
              className="flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-900 font-black text-xs transition-all border border-slate-200"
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
              className={`relative rounded-3xl p-4 transition-all duration-200 border flex flex-col justify-between ${
                isIdleAlert
                  ? 'bg-gradient-to-b from-rose-50/90 to-white border-rose-300 shadow-md'
                  : isOccupied
                  ? 'bg-gradient-to-b from-amber-50/90 to-white border-amber-300 shadow-md'
                  : 'bg-white border-slate-200 hover:border-[#0F4C5C]/40 hover:shadow-md shadow-xs'
              }`}
            >
              <div>
                {/* Header row: Table Info & Status Badge */}
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/80">
                  <div className="flex items-center gap-2">
                    <div
                      className={`h-9 w-9 rounded-xl flex items-center justify-center font-black font-mono text-xs shadow-2xs ${
                        isIdleAlert
                          ? 'bg-rose-600 text-white'
                          : isOccupied
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-[#0F4C5C] text-white'
                      }`}
                    >
                      {table.tableNumber}
                    </div>
                    <div>
                      <div className="font-black text-slate-900 text-xs">{table.section}</div>
                      <div className="text-[10px] text-slate-500 font-bold">
                        السعة الافتراضية: {table.capacity} مقاعد
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {isOccupied && billRequestedTables[table.id] && (
                      <span className="px-2 py-0.5 rounded-lg bg-[#0F4C5C] text-white text-[10px] font-black">
                        طلب الشيك 🧾
                      </span>
                    )}
                    <span
                      className={`px-2.5 py-1 rounded-xl text-[10px] font-black border ${
                        isIdleAlert
                          ? 'bg-rose-100 text-rose-800 border-rose-300'
                          : isOccupied
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      }`}
                    >
                      {isIdleAlert ? 'متأخرة' : isOccupied ? 'مشغولة' : 'شاغرة'}
                    </span>
                  </div>
                </div>

                {/* Waiter Assignment Row */}
                <div className="mt-2 flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200/70 text-[11px]">
                  <span className="text-slate-600 font-bold flex items-center gap-1">
                    <UserCheck className="h-3.5 w-3.5 text-[#0F4C5C]" />
                    <span>الكابتن المسؤول:</span>
                  </span>
                  <select
                    value={getTableWaiter(table, idx)}
                    onChange={(e) => assignWaiterToTable(table.id, e.target.value)}
                    className="bg-white border border-slate-200 rounded-lg px-2 py-0.5 text-[11px] font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
                  >
                    {WAITERS_LIST.map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Interactive Architectural Table Graphic + Live Guest Counter (- / +) */}
                <div className="my-2.5 p-2.5 rounded-2xl bg-slate-50/90 border border-slate-200/70 flex items-center justify-between gap-2">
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
                    <span className="text-[10px] font-black text-slate-600 flex items-center gap-1">
                      <Users className="h-3 w-3 text-[#0F4C5C]" />
                      <span>الضيوف</span>
                    </span>
                    <div className="inline-flex items-center gap-1 bg-white rounded-xl border border-slate-200 p-1 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => updateTableGuests(table, -1)}
                        disabled={getTableGuests(table) <= 1}
                        className="h-7 w-7 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40 text-slate-800 flex items-center justify-center font-black transition active:scale-90"
                        title="تقليل الضيوف"
                      >
                        <Minus className="h-3.5 w-3.5 stroke-[2.5]" />
                      </button>

                      <div className="min-w-[54px] text-center px-1">
                        <span className="font-mono text-sm font-black text-slate-900">
                          {getTableGuests(table)}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500 mr-1">
                          ضيوف
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => updateTableGuests(table, 1)}
                        className="h-7 w-7 rounded-lg bg-[#0F4C5C] hover:bg-[#159A9C] text-white flex items-center justify-center font-black transition active:scale-90 shadow-2xs"
                        title="زيادة الضيوف"
                      >
                        <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Body: Occupied details + Table Timer */}
                {isOccupied && table.activeOrder ? (
                  <div className="py-1.5 space-y-2 text-xs">
                    <div className="flex items-center justify-between text-slate-800">
                      <span
                        className={`flex items-center gap-1 text-[11px] font-black ${
                          isIdleAlert ? 'text-rose-700' : 'text-slate-700'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                        <span>منذ {elapsedMins} دقيقة</span>
                      </span>
                      <span className="font-mono text-[11px] font-black text-amber-900 bg-amber-100/80 px-2 py-0.5 rounded-lg border border-amber-200">
                        {getTableGuests(table)} أفراد جالسين
                      </span>
                    </div>

                    {isIdleAlert && (
                      <div className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-[10px] text-rose-700 font-bold">
                        مضى أكثر من ساعة — يُنصح بمتابعة الطاولة
                      </div>
                    )}

                    {table.activeOrder.customerName && (
                      <div className="text-[11px] text-slate-800 font-bold truncate">
                        العميل: {table.activeOrder.customerName}
                      </div>
                    )}

                    {/* Items quick preview */}
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 space-y-1">
                      {table.activeOrder.items.slice(0, 3).map((item, i) => (
                        <div key={i} className="flex justify-between text-[11px] text-slate-800">
                          <span className="truncate max-w-[145px] font-bold">
                            {item.quantity}× {item.product.nameEg}
                          </span>
                          <span className="font-mono font-bold text-slate-700">
                            {(item.quantity * item.product.price).toFixed(0)} ج.م
                          </span>
                        </div>
                      ))}
                      {table.activeOrder.items.length > 3 && (
                        <div className="text-[10px] text-amber-800 font-black pt-0.5">
                          + {table.activeOrder.items.length - 3} أصناف أخرى...
                        </div>
                      )}
                    </div>

                    {/* Subtotal */}
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-slate-600 text-xs font-bold">حساب الأصناف:</span>
                      <span className="font-mono font-black text-slate-900 text-base">
                        {table.activeOrder.subtotal.toFixed(2)} ج.م
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="py-2 flex flex-col items-center justify-center text-center text-slate-500">
                    {(() => {
                      const activeRes = reservations.find(
                        (r) => r.tableId === table.id && r.status === 'confirmed'
                      );
                      if (activeRes) {
                        return (
                          <div className="w-full p-2.5 rounded-2xl bg-sky-50 border border-sky-200 text-right space-y-1">
                            <div className="flex items-center justify-between">
                              <span className="px-2 py-0.5 rounded-md bg-[#0F4C5C] text-white text-[10px] font-black">
                                محجوزة ({activeRes.time})
                              </span>
                              {activeRes.deposit > 0 && (
                                <span className="text-[10px] font-mono font-black text-emerald-700">
                                  عربون: {activeRes.deposit} ج.م
                                </span>
                              )}
                            </div>
                            <div className="font-black text-slate-900 text-xs">
                              {activeRes.customerName}
                            </div>
                            <div className="text-[10px] text-slate-600 font-mono">
                              📞 {activeRes.phone} · {activeRes.guests} ضيوف
                            </div>
                          </div>
                        );
                      }
                      return (
                        <div className="text-[11px] font-bold text-emerald-800 bg-emerald-50/70 border border-emerald-200/70 rounded-xl py-1.5 px-3 w-full">
                          الطاولة جاهزة لاستقبال ({getTableGuests(table)} ضيوف)
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Actions Footer */}
              <div className="pt-2.5 border-t border-slate-200/80 space-y-1.5">
                {isOccupied ? (
                  <>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() =>
                          onSelectTableForOrder({
                            ...table,
                            capacity: getTableGuests(table),
                          })
                        }
                        className="flex-1 py-2.5 px-2 rounded-xl bg-[#0F4C5C]/10 hover:bg-[#0F4C5C] text-[#0F4C5C] hover:text-white font-black text-[11px] flex items-center justify-center gap-1.5 transition-all active:scale-95 border border-[#0F4C5C]/25"
                        title="إضافة أصناف للطاولة"
                      >
                        <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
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
                        className="py-2.5 px-2.5 rounded-xl bg-slate-100 hover:bg-slate-800 text-slate-800 hover:text-white font-black text-[11px] flex items-center justify-center gap-1 transition-all active:scale-95 border border-slate-200"
                        title="طباعة شيك مبدئي لمراجعة العميل قبل الدفع (Guest Check)"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>شيك مبدئي</span>
                      </button>

                      {onMoveOrMergeTable && (
                        <button
                          type="button"
                          onClick={() => openMoveMergeModal(table)}
                          className="py-2.5 px-2.5 rounded-xl bg-sky-50 hover:bg-sky-600 text-sky-900 hover:text-white font-black text-[11px] flex items-center justify-center gap-1 transition-all active:scale-95 border border-sky-200"
                          title="نقل أو دمج الطاولة"
                        >
                          <ArrowRightLeft className="h-3.5 w-3.5" />
                          <span>نقل</span>
                        </button>
                      )}
                    </div>

                    <button
                      onClick={() => openTableCheckoutModal(table)}
                      className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-sm"
                      title="تحصيل حساب الطاولة"
                    >
                      <Split className="h-4 w-4" />
                      <span>حساب الطاولة</span>
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() =>
                      onSelectTableForOrder({
                        ...table,
                        capacity: getTableGuests(table),
                      })
                    }
                    className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#0F4C5C] to-[#159A9C] hover:from-[#0b3946] hover:to-[#0F4C5C] text-white font-black text-xs flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"
                  >
                    <RealTableIcon className="h-4 w-4" />
                    <span>فتح طاولة ({getTableGuests(table)} ضيوف)</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal 1: Move / Merge Tables (نقل أو دمج الطاولات والأصناف) */}
      {moveSourceTable && moveSourceTable.activeOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl text-slate-900 space-y-4 my-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-11 w-11 rounded-2xl bg-sky-50 border border-sky-200 text-sky-700 font-black flex items-center justify-center">
                  <ArrowRightLeft className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-sm sm:text-base">
                    نقل أو دمج طاولة ({moveSourceTable.tableNumber} — {moveSourceTable.section})
                  </h3>
                  <p className="text-[11px] text-slate-500 font-bold">
                    انقل الشيك لطاولة فارغة أو ادمجه مع طاولة مشغولة بخطوة واحدة
                  </p>
                </div>
              </div>
              <button
                onClick={() => setMoveSourceTable(null)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Source Table Selector (if multiple occupied tables exist) */}
            {occupiedTables.length > 1 && (
              <div className="space-y-1.5">
                <label className="block text-xs font-black text-slate-700">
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border whitespace-nowrap transition-all ${
                        moveSourceTable.id === occ.id
                          ? 'bg-amber-500 border-amber-500 text-slate-950'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      طاولة {occ.tableNumber} ({occ.activeOrder?.subtotal.toFixed(0)} ج.م)
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Transfer Scope: Full Check vs Specific Items */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-2xl border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setTransferScope('all_items')}
                className={`py-2 px-3 rounded-xl font-black transition-all flex items-center justify-center gap-1.5 ${
                  transferScope === 'all_items'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <MoveRight className="h-4 w-4 text-sky-600" />
                <span>نقل / دمج الشيك بالكامل</span>
              </button>
              <button
                type="button"
                onClick={() => setTransferScope('selected_items')}
                className={`py-2 px-3 rounded-xl font-black transition-all flex items-center justify-center gap-1.5 ${
                  transferScope === 'selected_items'
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Split className="h-4 w-4 text-amber-600" />
                <span>نقل أصناف محددة فقط</span>
              </button>
            </div>

            {/* Specific Items Selector when transferScope === 'selected_items' */}
            {transferScope === 'selected_items' && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 max-h-40 overflow-y-auto">
                <div className="text-[11px] font-black text-slate-700 mb-1">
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
                      className={`w-full p-2 rounded-xl border flex items-center justify-between text-xs transition-all ${
                        isChecked
                          ? 'bg-sky-50 border-sky-400 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-4 w-4 rounded flex items-center justify-center border ${
                            isChecked
                              ? 'bg-sky-600 border-sky-600 text-white'
                              : 'border-slate-300'
                          }`}
                        >
                          {isChecked && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                        <span className="font-bold">
                          {item.quantity}× {item.product.nameEg}
                        </span>
                      </div>
                      <span className="font-mono font-black text-slate-900">
                        {(item.quantity * item.product.price).toFixed(2)} ج.م
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Target Table Grid Selector */}
            <div className="space-y-2">
              <label className="block text-xs font-black text-slate-700">
                اختر الطاولة الهدف (طاولة فارغة للنقل أو مشغولة للدمج):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-56 overflow-y-auto p-1">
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
                        className={`p-3 rounded-2xl border text-right transition-all flex flex-col justify-between gap-1.5 ${
                          isSelected
                            ? 'bg-sky-50 border-sky-500 ring-2 ring-sky-500/20'
                            : isTargetOccupied
                            ? 'bg-amber-50/50 border-amber-200 hover:border-amber-400'
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-mono font-black text-sm text-slate-900">
                            {target.tableNumber}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                              isTargetOccupied
                                ? 'bg-amber-100 text-amber-900'
                                : 'bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            {isTargetOccupied ? 'دمج شيكين' : 'نقل لطاولة متاحة'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-bold truncate">
                          {target.section}
                        </div>
                        {isTargetOccupied && target.activeOrder && (
                          <div className="text-[11px] font-mono font-black text-amber-900 pt-1 border-t border-amber-200/60">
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
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <Combine className="h-4 w-4 text-sky-600 shrink-0" />
                  <span className="font-bold text-slate-800">
                    {selectedTargetTable.status === 'occupied'
                      ? `سيتم دمج الأصناف مع شيك طاولة (${selectedTargetTable.tableNumber})`
                      : `سيتم نقل الأصناف إلى طاولة (${selectedTargetTable.tableNumber}) المتاحة`}
                  </span>
                </div>
                <span className="font-mono font-black text-sky-800">
                  {moveSourceTable.tableNumber} ⬅ {selectedTargetTable.tableNumber}
                </span>
              </div>
            )}

            {/* Confirm / Cancel Footer */}
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setMoveSourceTable(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-black text-xs"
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
                className="flex-2 py-2.5 px-5 rounded-xl bg-[#0F4C5C] hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-black text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl text-slate-800 space-y-4 my-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-2xl bg-amber-500 text-slate-950 font-black flex items-center justify-center font-mono">
                  {checkoutTable.tableNumber}
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-sm">
                    تحصيل وتقفيل شيك طاولة ({checkoutTable.tableNumber})
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    اختر دفع الشيك بالكامل أو تقسيم الحساب بالتساوي أو بالأصناف
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCheckoutTable(null)}
                className="text-slate-600 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Split Mode Selector */}
            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-2xl border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setSplitMode('full')}
                className={`py-2 px-2 rounded-xl font-bold transition-all ${
                  splitMode === 'full'
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                دفع الشيك بالكامل
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('equal')}
                className={`py-2 px-2 rounded-xl font-bold transition-all ${
                  splitMode === 'equal'
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                تقسيم بالتساوي
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('by_item')}
                className={`py-2 px-2 rounded-xl font-bold transition-all ${
                  splitMode === 'by_item'
                    ? 'bg-amber-500 text-slate-950 font-black'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                تقسيم بالأصناف
              </button>
            </div>

            {/* Equal Split Calculator */}
            {splitMode === 'equal' && (
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-amber-300 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">تقسيم إجمالي الفاتورة على عدد الأفراد:</span>
                  <div className="flex items-center gap-1.5">
                    {[2, 3, 4, 5, 6].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setEqualSplitCount(n)}
                        className={`h-7 w-7 rounded-lg font-mono font-bold ${
                          equalSplitCount === n
                            ? 'bg-amber-500 text-slate-950 font-black'
                            : 'bg-white border border-slate-200 text-slate-800'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-slate-900 font-bold">المطلوب من كل فرد ({equalSplitCount} أفراد):</span>
                  <span className="text-base font-black font-mono text-slate-900">
                    {formatCurrency(currentTotal / equalSplitCount, currency, dialect)} / للفرد
                  </span>
                </div>
              </div>
            )}

            {/* Split By Item Selector */}
            {splitMode === 'by_item' && (
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs max-h-48 overflow-y-auto">
                <div className="text-[11px] font-bold text-slate-900 mb-1">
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
                      className={`w-full p-2.5 rounded-xl border flex items-center justify-between transition-all ${
                        selected
                          ? 'bg-amber-50 border-amber-400 text-slate-900'
                          : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div
                          className={`h-4 w-4 rounded flex items-center justify-center border ${
                            selected
                              ? 'bg-amber-500 border-amber-400 text-slate-950'
                              : 'border-slate-300'
                          }`}
                        >
                          {selected && <Check className="h-3 w-3 stroke-[3]" />}
                        </div>
                        <span className="font-bold">
                          {item.quantity}× {item.product.nameEg}
                        </span>
                      </div>
                      <span className="font-mono font-bold text-slate-900">
                        {(item.quantity * item.product.price).toFixed(2)} ج.م
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Totals Breakdown */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>المجموع قبل الضريبة:</span>
                <span className="font-mono">{currentSubtotal.toFixed(2)} ج.م</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>ضريبة القيمة المضافة ({taxRatePercent}%):</span>
                <span className="font-mono">+{currentTax.toFixed(2)} ج.م</span>
              </div>
              <div className="flex justify-between items-center pt-1.5 border-t border-slate-200">
                <span className="font-black text-slate-900 text-sm">الإجمالي المطلوب تحصيله:</span>
                <span className="font-mono font-black text-lg text-slate-900">
                  {formatCurrency(currentTotal, currency, dialect)}
                </span>
              </div>
            </div>

            {/* Payment Method & Cash Validation */}
            <div className="grid grid-cols-3 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                <Banknote className="h-4 w-4" />
                <span>كاش نقدي</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 ${
                  paymentMethod === 'card'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                <CreditCard className="h-4 w-4" />
                <span>فيزا / كارت</span>
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('instapay')}
                className={`py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 ${
                  paymentMethod === 'instapay'
                    ? 'bg-purple-600 text-white'
                    : 'bg-slate-100 text-slate-800'
                }`}
              >
                <Smartphone className="h-4 w-4" />
                <span>انستاباي</span>
              </button>
            </div>

            {paymentMethod === 'cash' && (
              <div
                className={`p-3 rounded-2xl border space-y-2 text-xs ${
                  isCashUnderpaid
                    ? 'bg-rose-50 border-rose-500'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-800">المبلغ المستلم كاش:</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCashTendered(currentTotal.toFixed(2))}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 text-white font-black text-[11px]"
                    >
                      بالظبط ({currentTotal.toFixed(0)}ج)
                    </button>
                    <input
                      type="number"
                      step="any"
                      placeholder={currentTotal.toFixed(0)}
                      value={cashTendered}
                      onChange={(e) => setCashTendered(e.target.value)}
                      className="w-24 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-center font-mono font-black text-slate-900 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {isCashUnderpaid && (
                  <div className="p-2 rounded-xl bg-rose-50 border border-rose-500 text-rose-700 flex items-center gap-2 font-bold">
                    <AlertTriangle className="h-4 w-4 text-rose-700 shrink-0" />
                    <span>
                      مرفوض: المدفوع أقل من المطلوب! متبقي تحصيل {cashShortfall.toFixed(2)} ج.م
                    </span>
                  </div>
                )}

                {!isCashUnderpaid && hasCashInput && cashChange > 0 && (
                  <div className="flex justify-between items-center pt-1 border-t border-slate-200 text-emerald-800 font-black">
                    <span>الباقي للعميل:</span>
                    <span className="font-mono text-sm">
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
              className={`w-full py-3 rounded-2xl font-black text-xs sm:text-sm flex items-center justify-center gap-2 transition-all ${
                canConfirmTablePayment
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20'
                  : 'bg-slate-100 text-slate-500 cursor-not-allowed'
              }`}
            >
              {canConfirmTablePayment ? (
                <Receipt className="h-4 w-4" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
              <span>
                {isCashUnderpaid
                  ? `مقفول: متبقي تحصيل ${cashShortfall.toFixed(2)} ج.م`
                  : splitMode === 'by_item' && selectedItemIndices.length === 0
                  ? 'اختر صنفاً واحداً على الأقل للدفع الجزئي'
                  : `تأكيد التحصيل وطباعة البون (${formatCurrency(currentTotal, currency, dialect)})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Modal: Table Reservations & Live Waitlist */}
      {showReservationsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl text-slate-900 space-y-4 my-auto text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="h-10 w-10 rounded-xl bg-[#0F4C5C]/10 border border-[#0F4C5C]/20 text-[#0F4C5C] flex items-center justify-center">
                  <CalendarClock className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-black text-slate-900 text-sm sm:text-base">
                    نظام حجز الطاولات المسبق وقائمة الانتظار (Reservations & Waitlist)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-bold">
                    إدارة حجوزات الـ VIP، العرابين المدفوعة، وقائمة انتظار الذروة
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReservationsModal(false)}
                className="p-1.5 rounded-xl bg-slate-100 text-slate-600 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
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
                className="lg:col-span-5 bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3"
              >
                <div className="font-black text-[#0F4C5C] text-xs pb-1 border-b border-slate-200">
                  + تسجيل حجز جديد أو عميل انتظار
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setResMode('confirmed')}
                    className={`py-2 rounded-xl font-black text-xs border ${
                      resMode === 'confirmed'
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    حجز طاولة مؤكد
                  </button>
                  <button
                    type="button"
                    onClick={() => setResMode('waitlist')}
                    className={`py-2 rounded-xl font-black text-xs border ${
                      resMode === 'waitlist'
                        ? 'bg-amber-500 text-slate-950 border-amber-500'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    قائمة انتظار (Waitlist)
                  </button>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">اسم العميل:</label>
                  <input
                    type="text"
                    required
                    value={resCustomerName}
                    onChange={(e) => setResCustomerName(e.target.value)}
                    placeholder="مثال: أ/ كريم محمود"
                    className="w-full rounded-xl bg-white border border-slate-200 p-2 text-slate-900 font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">رقم الموبايل:</label>
                    <input
                      type="tel"
                      value={resPhone}
                      onChange={(e) => setResPhone(e.target.value)}
                      placeholder="010..."
                      className="w-full rounded-xl bg-white border border-slate-200 p-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">عدد الأفراد:</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={resGuests}
                      onChange={(e) => setResGuests(Number(e.target.value))}
                      className="w-full rounded-xl bg-white border border-slate-200 p-2 font-mono font-bold text-center"
                    />
                  </div>
                </div>

                {resMode === 'confirmed' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">الطاولة:</label>
                      <select
                        value={resTableId}
                        onChange={(e) => setResTableId(e.target.value)}
                        className="w-full rounded-xl bg-white border border-slate-200 p-2 font-bold"
                      >
                        {availableTables.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.tableNumber} ({t.section})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-slate-700 font-bold mb-1">عربون الحجز (ج.م):</label>
                      <input
                        type="number"
                        min="0"
                        value={resDeposit}
                        onChange={(e) => setResDeposit(Number(e.target.value))}
                        className="w-full rounded-xl bg-white border border-slate-200 p-2 font-mono font-bold"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">الموعد:</label>
                    <input
                      type="text"
                      value={resTime}
                      onChange={(e) => setResTime(e.target.value)}
                      placeholder="09:00 م"
                      className="w-full rounded-xl bg-white border border-slate-200 p-2 font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">ملاحظات:</label>
                    <input
                      type="text"
                      value={resNotes}
                      onChange={(e) => setResNotes(e.target.value)}
                      placeholder="عيد ميلاد / VIP"
                      className="w-full rounded-xl bg-white border border-slate-200 p-2"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-black shadow-sm"
                >
                  تأكيد وحفظ في القائمة
                </button>
              </form>

              {/* Right List: Active Reservations & Waitlist */}
              <div className="lg:col-span-7 space-y-2.5 max-h-[420px] overflow-y-auto">
                {reservations.map((res) => (
                  <div
                    key={res.id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                      res.status === 'seated'
                        ? 'bg-slate-50 border-slate-200 opacity-60'
                        : res.status === 'waitlist'
                        ? 'bg-amber-50/70 border-amber-200'
                        : 'bg-white border-slate-200 shadow-xs'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-black ${
                            res.status === 'waitlist'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-[#0F4C5C] text-white'
                          }`}
                        >
                          {res.status === 'waitlist'
                            ? 'قائمة انتظار'
                            : `طاولة ${res.tableNumber}`}
                        </span>
                        <span className="font-black text-slate-900 text-sm">
                          {res.customerName}
                        </span>
                        <span className="font-mono text-[11px] text-slate-600">
                          ({res.guests} أفراد · {res.time})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 flex items-center gap-3">
                        <span className="font-mono">📞 {res.phone}</span>
                        {res.deposit > 0 && (
                          <span className="text-emerald-700 font-black">
                            عربون مسدد: {res.deposit} ج.م
                          </span>
                        )}
                      </div>
                      {res.notes && (
                        <div className="text-[11px] text-slate-500 font-medium">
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
                          className="px-3 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-black text-[11px]"
                        >
                          تسكين وفتح الشيك
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setReservations((prev) =>
                            prev.filter((r) => r.id !== res.id)
                          )
                        }
                        className="p-2 rounded-xl bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-700"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl text-slate-800 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <RealTableIcon className="h-5 w-5 text-slate-900" />
                <h3 className="font-bold text-slate-900 text-sm">
                  إضافة طاولة جديدة للكافيه
                </h3>
              </div>
              <button
                onClick={() => setIsAddTableOpen(false)}
                className="text-slate-600 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddNewTableSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="block text-slate-800 font-semibold mb-1">
                  رقم الطاولة أو اسمها:
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: T8 أو طاولة 5 أو بار 3"
                  value={newTableNum}
                  onChange={(e) => setNewTableNum(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 font-mono text-sm focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="block text-slate-800 font-semibold mb-1">
                  القسم ومكان الجلوس:
                </label>
                <select
                  value={newTableSection}
                  onChange={(e: any) => setNewTableSection(e.target.value)}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-amber-400"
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
                      className={`py-2 rounded-xl font-bold font-mono text-xs transition-all ${
                        newTableCapacity === cap
                          ? 'bg-amber-500 text-slate-950 shadow-md'
                          : 'bg-slate-100 text-slate-800 border border-slate-200'
                      }`}
                    >
                      {cap} أفراد
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddTableOpen(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-800 font-bold hover:bg-slate-200"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-md"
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-4 overflow-y-auto">
          {(() => {
            const ord = preCheckTable.activeOrder!;
            const sub = ord.subtotal;
            const tax = Number(((sub * taxRatePercent) / 100).toFixed(2));
            const grand = Number((sub + tax).toFixed(2));
            const assignedWaiter = getTableWaiter(preCheckTable, 0);

            return (
              <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl space-y-4 my-auto text-xs">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <div className="h-9 w-9 rounded-xl bg-[#0F4C5C] text-white flex items-center justify-center">
                      <Printer className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-black text-slate-900 text-sm">
                        شيك مراجعة مبدئي للعميل (Guest Check)
                      </h3>
                      <p className="text-[10px] text-slate-500 font-bold">
                        يُقدم للطاولة قبل الدفع — الطاولة تظل مفتوحة لحين التحصيل الفعلي
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreCheckTable(null)}
                    className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* 80mm Thermal Guest Check Paper */}
                <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-amber-50/30 p-4 font-mono text-slate-900 space-y-2.5">
                  <div className="text-center border-b border-dashed border-slate-300 pb-2.5">
                    <div className="font-sans font-black text-sm text-slate-950">
                      شيك مراجعة مبدئي — غير خالص الدفع
                    </div>
                    <div className="text-[11px] font-sans font-bold text-slate-600 mt-0.5">
                      طاولة: {preCheckTable.tableNumber} ({preCheckTable.section}) · الضيوف:{' '}
                      {getTableGuests(preCheckTable)}
                    </div>
                    <div className="text-[10px] font-sans font-bold text-[#0F4C5C] mt-0.5">
                      الكابتن المضيف: {assignedWaiter} · شيك #{ord.orderNumber}
                    </div>
                  </div>

                  <div className="space-y-1.5 py-1">
                    {ord.items.map((item, i) => (
                      <div key={i} className="flex items-center justify-between text-xs">
                        <span className="font-sans font-bold text-slate-900">
                          {item.quantity}× {item.product.nameEg}
                        </span>
                        <span className="font-bold">
                          {(item.quantity * item.product.price).toFixed(2)} ج.م
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="border-t border-dashed border-slate-300 pt-2 space-y-1 text-xs">
                    <div className="flex justify-between text-slate-600 font-sans">
                      <span>المجموع الفرعي للأصناف:</span>
                      <span className="font-mono font-bold">{sub.toFixed(2)} ج.م</span>
                    </div>
                    <div className="flex justify-between text-slate-600 font-sans">
                      <span>الضريبة والخدمة ({taxRatePercent}%):</span>
                      <span className="font-mono font-bold">{tax.toFixed(2)} ج.م</span>
                    </div>
                    <div className="flex justify-between font-sans font-black text-sm text-slate-950 pt-1.5 border-t border-slate-300">
                      <span>الإجمالي المطلوب سداده:</span>
                      <span className="font-mono text-base text-[#0F4C5C]">
                        {formatCurrency(grand, currency, dialect)}
                      </span>
                    </div>
                  </div>

                  <div className="text-center text-[10px] font-sans font-bold text-slate-500 pt-2 border-t border-dashed border-slate-300">
                    شكراً لتشريفكم — هذا الإيصال للمراجعة قبل السداد النهائي
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const itemsRows = (preCheckTable.activeOrder?.items || [])
                        .map(
                          (it: CartItem) =>
                            `<tr><td>${it.product.nameEg || it.product.nameAr}</td><td style="text-align:center">${it.quantity}</td><td style="text-align:left">${(it.product.price * it.quantity).toFixed(2)}</td></tr>`
                        )
                        .join('');
                      const checkHtml = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><style>@page{size:80mm auto;margin:0}body{width:76mm;margin:0 auto;padding:8px;font-family:Tahoma,Arial,sans-serif;font-size:12px;color:#000;background:#fff}h2{text-align:center;margin:0 0 6px;font-size:15px}table{width:100%;border-collapse:collapse;margin:6px 0}th,td{border-bottom:1px dashed #aaa;padding:4px 2px;font-weight:bold;text-align:right}.r{display:flex;justify-content:space-between;padding:2px 0;font-weight:bold}</style></head><body><h2>شيك حساب مبدئي — طاولة ${preCheckTable.tableNumber}</h2><div class="r"><span>التاريخ:</span><span>${new Date().toLocaleString('ar-EG')}</span></div><table><thead><tr><th>الصنف</th><th style="text-align:center">ك</th><th style="text-align:left">الإجمالي</th></tr></thead><tbody>${itemsRows}</tbody></table><div class="r"><span>المجموع الفرعي:</span><span>${sub.toFixed(2)} ج.م</span></div><div class="r"><span>الضريبة والخدمة (${taxRatePercent}%):</span><span>${tax.toFixed(2)} ج.م</span></div><div class="r" style="font-size:14px;border-top:2px solid #000;margin-top:4px;padding-top:5px"><span>الإجمالي المطلوب:</span><span>${formatCurrency(grand, currency, dialect)}</span></div></body></html>`;
                      printHtmlDocumentViaIframe(checkHtml);
                      setPreCheckTable(null);
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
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
                    className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-sm"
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
