import React, { useState, useRef } from 'react';
import {
  Bike,
  Plus,
  Phone,
  MapPin,
  Receipt,
  Banknote,
  CheckCircle2,
  Clock,
  X,
  Users,
  Search,
  Download,
  Upload,
  FileSpreadsheet,
  PhoneIncoming,
  RotateCcw,
  Edit3,
  Headphones,
  ShoppingBag,
  Store,
} from 'lucide-react';
import {
  DeliveryDriver,
  DriverCommissionType,
  Order,
  Currency,
  Dialect,
  DeliveryCustomer,
  UserRole,
  Branch,
  AppPermissions,
} from '../types';
import { INITIAL_BRANCHES } from '../data/initialData';
import { AggregatorsManagementView } from './AggregatorsManagementView';

interface DeliveryViewProps {
  drivers: DeliveryDriver[];
  orders: Order[];
  deliveryCustomers: DeliveryCustomer[];
  branches?: Branch[];
  activeBranch?: Branch;
  onAddBranch?: (name: string, city?: string) => void;
  currency: Currency;
  dialect: Dialect;
  userRole?: UserRole;
  permissions?: AppPermissions;
  onAddDriver: (
    newDriver: Omit<
      DeliveryDriver,
      | 'id'
      | 'activeDeliveriesCount'
      | 'completedOrdersToday'
      | 'totalCollectedCashToday'
      | 'earnedCommissionToday'
      | 'storeDueAmountToday'
    >
  ) => void;
  onSettleDriver: (driverId: string) => void;
  onUpdateOrderStatus?: (
    orderId: string,
    status: 'assigned' | 'out_for_delivery' | 'delivered'
  ) => void;
  onSaveDeliveryCustomer: (customer: DeliveryCustomer) => void;
  onImportDeliveryCustomers: (customers: DeliveryCustomer[]) => void;
  onStartOrderForCustomer: (
    customer: DeliveryCustomer,
    repeatLastOrder?: boolean,
    targetBranchName?: string
  ) => void;
  onSimulateIncomingCall?: (phone: string) => void;
}

export const DeliveryView: React.FC<DeliveryViewProps> = ({
  drivers,
  orders,
  deliveryCustomers,
  branches = INITIAL_BRANCHES,
  activeBranch,
  onAddBranch,
  currency,
  dialect,
  userRole = 'cashier',
  permissions,
  onAddDriver,
  onSettleDriver,
  onUpdateOrderStatus,
  onSaveDeliveryCustomer,
  onImportDeliveryCustomers,
  onStartOrderForCustomer,
  onSimulateIncomingCall,
}) => {
  const isCashier = userRole === 'cashier';
  const isAdmin = !isCashier;
  const canViewCustomerDb =
    isAdmin || Boolean(permissions?.cashier?.canViewCustomerDatabase);
  const canAccessCallCenter =
    isAdmin || Boolean(permissions?.cashier?.canAccessCallCenter);

  const [activeSubTab, setActiveSubTab] = useState<
    'drivers' | 'customers' | 'call_center' | 'aggregators'
  >(() => (canViewCustomerDb ? 'customers' : 'drivers'));

  React.useEffect(() => {
    if (activeSubTab === 'customers' && !canViewCustomerDb) {
      setActiveSubTab('drivers');
    } else if (activeSubTab === 'call_center' && !canAccessCallCenter) {
      setActiveSubTab('drivers');
    }
  }, [activeSubTab, canViewCustomerDb, canAccessCallCenter]);

  const [isAddDriverOpen, setIsAddDriverOpen] = useState<boolean>(false);
  const [settlementDriver, setSettlementDriver] =
    useState<DeliveryDriver | null>(null);

  // New Driver Form State
  const [driverName, setDriverName] = useState<string>('');
  const [driverPhone, setDriverPhone] = useState<string>('');
  const [vehicle, setVehicle] = useState<
    'موتوسيكل' | 'سكوتر' | 'عجلة' | 'سيارة'
  >('موتوسيكل');
  const [licensePlate, setLicensePlate] = useState<string>('');
  const [commissionType, setCommissionType] =
    useState<DriverCommissionType>('fixed_per_order');
  const [commissionValue, setCommissionValue] = useState<number>(15);

  // Delivery Customers CRM State
  const [customerSearch, setCustomerSearch] = useState<string>('');
  const [isCustomerModalOpen, setIsCustomerModalOpen] =
    useState<boolean>(false);
  const [editingCustomer, setEditingCustomer] =
    useState<DeliveryCustomer | null>(null);
  const [custName, setCustName] = useState<string>('');
  const [custPhone, setCustPhone] = useState<string>('');
  const [custAltPhone, setCustAltPhone] = useState<string>('');
  const [custZone, setCustZone] = useState<string>('');
  const [custAddress, setCustAddress] = useState<string>('');
  const [custBuildingFloor, setCustBuildingFloor] = useState<string>('');
  const [custLandmark, setCustLandmark] = useState<string>('');
  const [custFee, setCustFee] = useState<number>(25);
  const [custNotes, setCustNotes] = useState<string>('');
  const [backupBannerMessage, setBackupBannerMessage] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Call Center Agent State & Multi-Branch Dispatch Target
  const [callCenterPhoneInput, setCallCenterPhoneInput] = useState<string>('');
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);
  const [dispatchTargetBranch, setDispatchTargetBranch] = useState<string>(
    activeBranch?.name || branches[0]?.name || 'الفرع الرئيسي - المعادي'
  );
  const [activeDeliveryBranchFilter, setActiveDeliveryBranchFilter] = useState<string>('all');
  const [isAddingNewBranch, setIsAddingNewBranch] = useState<boolean>(false);
  const [newBranchNameInput, setNewBranchNameInput] = useState<string>('');

  // Auto-suggest nearest branch based on customer zone or address keywords
  const suggestBranchForCustomer = (cust?: DeliveryCustomer): string => {
    if (!cust) return activeBranch?.name || branches[0]?.name || 'الفرع الرئيسي - المعادي';
    if (cust.preferredBranch) return cust.preferredBranch;
    const text = `${cust.zone || ''} ${cust.address || ''}`.toLowerCase();
    for (const b of branches) {
      if (
        (b.name.includes('مدينة نصر') &&
          (text.includes('مدينة نصر') ||
            text.includes('عباس') ||
            text.includes('مصر الجديدة') ||
            text.includes('التجمع') ||
            text.includes('الرحاب'))) ||
        (b.name.includes('زايد') &&
          (text.includes('زايد') ||
            text.includes('أكتوبر') ||
            text.includes('المهندسين') ||
            text.includes('الدقي') ||
            text.includes('الهرم'))) ||
        (b.name.includes('المعادي') &&
          (text.includes('المعادي') ||
            text.includes('زهراء') ||
            text.includes('دجلة') ||
            text.includes('حلوان') ||
            text.includes('المقطم')))
      ) {
        return b.name;
      }
    }
    return activeBranch?.name || branches[0]?.name || 'الفرع الرئيسي - المعادي';
  };

  // Filter in-house delivery orders (EXCLUDING third-party aggregators which have their own separate ledger)
  const deliveryOrders = orders.filter(
    (o) => o.orderType === 'delivery' && (!o.aggregatorPlatform || o.aggregatorPlatform === 'direct')
  );
  const activeDeliveriesAll = deliveryOrders.filter(
    (o) => o.deliveryDetails?.status !== 'delivered'
  );
  const effectiveBranchFilter =
    !canAccessCallCenter && activeBranch?.name
      ? activeBranch.name
      : activeDeliveryBranchFilter;
  const activeDeliveries =
    effectiveBranchFilter === 'all'
      ? activeDeliveriesAll
      : activeDeliveriesAll.filter(
          (o) =>
            (o.deliveryDetails?.targetBranchName || o.branch) ===
            effectiveBranchFilter
        );

  const allPlatformOrders = orders.filter(
    (o) => o.orderType === 'delivery' && o.aggregatorPlatform && o.aggregatorPlatform !== 'direct'
  );

  // Overall statistics
  const totalCashWithDrivers = drivers.reduce(
    (acc, d) => acc + d.totalCollectedCashToday,
    0
  );
  const totalStoreDueFromDrivers = drivers.reduce(
    (acc, d) => acc + d.storeDueAmountToday,
    0
  );

  // Filtered delivery customers
  const filteredCustomers = deliveryCustomers.filter((c) => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      (c.altPhone && c.altPhone.includes(q)) ||
      c.address.toLowerCase().includes(q) ||
      (c.zone && c.zone.toLowerCase().includes(q))
    );
  });

  // Call Center Lookup match
  const callCenterCleanPhone = callCenterPhoneInput.trim();
  const callCenterMatchedCustomer =
    callCenterCleanPhone.length >= 4
      ? deliveryCustomers.find(
          (c) =>
            c.phone === callCenterCleanPhone ||
            c.altPhone === callCenterCleanPhone ||
            c.phone.includes(callCenterCleanPhone)
        )
      : undefined;

  // Automatically update suggested target branch when Call Center matches a customer
  React.useEffect(() => {
    if (callCenterMatchedCustomer) {
      setDispatchTargetBranch(suggestBranchForCustomer(callCenterMatchedCustomer));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [callCenterMatchedCustomer?.id]);

  const callCenterPastOrders = callCenterMatchedCustomer
    ? orders.filter(
        (o) =>
          o.customerPhone === callCenterMatchedCustomer.phone ||
          o.deliveryDetails?.customerPhone === callCenterMatchedCustomer.phone
      )
    : [];

  const handleAddDriverSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driverName.trim() || !driverPhone.trim()) return;

    onAddDriver({
      name: driverName.trim(),
      phone: driverPhone.trim(),
      vehicle,
      licensePlate: licensePlate.trim() || undefined,
      commissionType,
      commissionValue: commissionType === 'fixed_salary' ? 0 : commissionValue,
      status: 'available',
    });

    setDriverName('');
    setDriverPhone('');
    setLicensePlate('');
    setCommissionValue(15);
    setIsAddDriverOpen(false);
  };

  const handleConfirmSettlement = () => {
    if (!settlementDriver) return;
    onSettleDriver(settlementDriver.id);
    setSettlementDriver(null);
  };

  const handleOpenAddCustomerModal = (prefillPhone?: string) => {
    setEditingCustomer(null);
    setCustName('');
    setCustPhone(prefillPhone || '');
    setCustAltPhone('');
    setCustZone('');
    setCustAddress('');
    setCustBuildingFloor('');
    setCustLandmark('');
    setCustFee(25);
    setCustNotes('');
    setIsCustomerModalOpen(true);
  };

  const handleOpenEditCustomerModal = (cust: DeliveryCustomer) => {
    setEditingCustomer(cust);
    setCustName(cust.name);
    setCustPhone(cust.phone);
    setCustAltPhone(cust.altPhone || '');
    setCustZone(cust.zone || '');
    setCustAddress(cust.address);
    setCustBuildingFloor(cust.buildingFloor || '');
    setCustLandmark(cust.landmark || '');
    setCustFee(cust.defaultDeliveryFee || 25);
    setCustNotes(cust.notes || '');
    setIsCustomerModalOpen(true);
  };

  const handleSaveCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName.trim() || !custPhone.trim() || !custAddress.trim()) return;

    const saved: DeliveryCustomer = {
      id: editingCustomer ? editingCustomer.id : `dc-${Date.now()}`,
      name: custName.trim(),
      phone: custPhone.trim(),
      altPhone: custAltPhone.trim() || undefined,
      zone: custZone.trim() || undefined,
      address: custAddress.trim(),
      buildingFloor: custBuildingFloor.trim() || undefined,
      landmark: custLandmark.trim() || undefined,
      defaultDeliveryFee: Number(custFee) || 25,
      notes: custNotes.trim() || undefined,
      ordersCount: editingCustomer ? editingCustomer.ordersCount : 0,
      totalSpent: editingCustomer ? editingCustomer.totalSpent : 0,
      lastOrderDate: editingCustomer
        ? editingCustomer.lastOrderDate
        : new Date().toISOString().split('T')[0],
      lastOrderItems: editingCustomer?.lastOrderItems,
    };

    onSaveDeliveryCustomer(saved);
    setIsCustomerModalOpen(false);
    setBackupBannerMessage(
      `تم حفظ بيانات العميل (${saved.name} - ${saved.phone}) في قاعدة البيانات بنجاح`
    );
    setTimeout(() => setBackupBannerMessage(''), 4000);
  };

  // 1. Export Delivery Customers to Excel-compatible UTF-8 CSV
  const handleExportCustomersCsv = () => {
    const headers = [
      'اسم العميل',
      'رقم الموبايل الأساسي',
      'رقم بديل',
      'المنطقة',
      'العنوان التفصيلي',
      'العمارة والدور',
      'علامة مميزة',
      'رسوم التوصيل',
      'عدد الطلبات',
      'إجمالي المسحوبات (ج.م)',
      'تاريخ آخر طلب',
      'ملاحظات العميل',
    ];

    const escapeCsv = (val: string | number | undefined) => {
      const str = String(val ?? '').replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = deliveryCustomers.map((c) =>
      [
        escapeCsv(c.name),
        escapeCsv(c.phone),
        escapeCsv(c.altPhone || ''),
        escapeCsv(c.zone || ''),
        escapeCsv(c.address),
        escapeCsv(c.buildingFloor || ''),
        escapeCsv(c.landmark || ''),
        escapeCsv(c.defaultDeliveryFee),
        escapeCsv(c.ordersCount),
        escapeCsv(c.totalSpent.toFixed(2)),
        escapeCsv(c.lastOrderDate),
        escapeCsv(c.notes || ''),
      ].join(',')
    );

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    link.href = url;
    link.setAttribute('download', `delivery-customers-${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setBackupBannerMessage(
      `تم تحميل شيت إكسيل عملاء الدليفري (${deliveryCustomers.length} عميل) على جهازك بنجاح`
    );
    setTimeout(() => setBackupBannerMessage(''), 4500);
  };

  // 2. Export Full JSON Backup File to Device
  const handleExportBackupJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      totalCustomers: deliveryCustomers.length,
      customers: deliveryCustomers,
    };
    const jsonString = JSON.stringify(payload, null, 2);
    const blob = new Blob([jsonString], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().split('T')[0];
    link.href = url;
    link.setAttribute(
      'download',
      `bunni-delivery-customers-backup-${dateStr}.json`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setBackupBannerMessage(
      `تم حفظ ملف النسخة الاحتياطية لقاعدة بيانات العملاء (${deliveryCustomers.length} عميل) على الجهاز`
    );
    setTimeout(() => setBackupBannerMessage(''), 4500);
  };

  // 3. Import / Restore Customers from JSON or CSV File
  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = String(event.target?.result || '');
        if (file.name.endsWith('.json')) {
          const parsed = JSON.parse(text);
          const list: DeliveryCustomer[] = Array.isArray(parsed)
            ? parsed
            : Array.isArray(parsed.customers)
            ? parsed.customers
            : [];
          if (list.length > 0) {
            onImportDeliveryCustomers(list);
            setBackupBannerMessage(
              `تم استرجاع ودمج (${list.length}) عميل دليفري من النسخة الاحتياطية بنجاح`
            );
            setTimeout(() => setBackupBannerMessage(''), 5000);
          }
        } else if (file.name.endsWith('.csv')) {
          const lines = text
            .replace(/^\uFEFF/, '')
            .split(/\r?\n/)
            .filter((l) => l.trim().length > 0);
          const imported: DeliveryCustomer[] = [];
          for (let i = 1; i < lines.length; i++) {
            const cols = lines[i]
              .split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/)
              .map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim());
            if (cols[0] && cols[1]) {
              imported.push({
                id: `dc-imp-${Date.now()}-${i}`,
                name: cols[0],
                phone: cols[1],
                altPhone: cols[2] || undefined,
                zone: cols[3] || undefined,
                address: cols[4] || 'عنوان مستورد',
                buildingFloor: cols[5] || undefined,
                landmark: cols[6] || undefined,
                defaultDeliveryFee: Number(cols[7]) || 25,
                ordersCount: Number(cols[8]) || 0,
                totalSpent: Number(cols[9]) || 0,
                lastOrderDate:
                  cols[10] || new Date().toISOString().split('T')[0],
                notes: cols[11] || undefined,
              });
            }
          }
          if (imported.length > 0) {
            onImportDeliveryCustomers(imported);
            setBackupBannerMessage(
              `تم استيراد (${imported.length}) عميل دليفري من شيت الإكسيل بنجاح`
            );
            setTimeout(() => setBackupBannerMessage(''), 5000);
          }
        }
      } catch (_err) {
        setBackupBannerMessage(
          'تعذر قراءة الملف — تأكد من اختيار ملف نسخة احتياطية (.json) أو إكسيل (.csv) سليم'
        );
        setTimeout(() => setBackupBannerMessage(''), 5000);
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    };
    reader.readAsText(file, 'UTF-8');
  };

  const callerWebhookUrl = `${window.location.origin}/?caller=%NUMBER%`;

  const handleCopyWebhookUrl = () => {
    navigator.clipboard?.writeText(callerWebhookUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  return (
    <div className="space-y-4">
      {/* Top Stats Banner */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 text-xs font-medium">
              كباتن الدليفري النشطين
            </span>
            <Bike className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {drivers.length}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            موتوسيكلات وسكوتر وعجل
          </div>
        </div>

        {canViewCustomerDb ? (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 text-xs font-medium">
                قاعدة عملاء الدليفري
              </span>
              <Users className="h-4 w-4 text-slate-600" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {deliveryCustomers.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              محفوظين بالاسم والرقم والعنوان
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-slate-600 text-xs font-medium">
                أوردرات التوصيل الجارية
              </span>
              <Clock className="h-4 w-4 text-slate-600" />
            </div>
            <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
              {activeDeliveries.length}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              قيد التوصيل والتحصيل الآن
            </div>
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-600 text-xs font-medium">
              إجمالي نقدية مع الطيارين
            </span>
            <Banknote className="h-4 w-4 text-slate-600" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-slate-900 font-mono tabular-nums">
            {totalCashWithDrivers.toFixed(0)}{' '}
            <span className="text-xs font-sans font-semibold text-slate-500">ج.م</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            كاش تم تحصيله من الزبائن
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-emerald-800 text-xs font-semibold">
              صافي مستحق للمحل للدرج
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold text-emerald-800 font-mono tabular-nums">
            {totalStoreDueFromDrivers.toFixed(0)}{' '}
            <span className="text-xs font-sans font-semibold text-emerald-700">ج.م</span>
          </div>
          <div className="text-[11px] text-emerald-700 mt-0.5">
            بعد خصم عمولات المشاوير
          </div>
        </div>
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 bg-white border border-slate-200 p-1.5 rounded-xl">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap">
          <button
            type="button"
            onClick={() => setActiveSubTab('drivers')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSubTab === 'drivers'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Bike className="h-4 w-4" />
            <span>
              دليفري المحل والطيارين (<span className="font-mono tabular-nums">{activeDeliveries.length}</span>)
            </span>
          </button>

          {canViewCustomerDb && (
            <button
              type="button"
              onClick={() => setActiveSubTab('customers')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'customers'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Users className="h-4 w-4" />
              <span>
                سجل عملاء الدليفري (<span className="font-mono tabular-nums">{deliveryCustomers.length}</span>)
              </span>
            </button>
          )}

          {canAccessCallCenter && (
            <button
              type="button"
              onClick={() => setActiveSubTab('call_center')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeSubTab === 'call_center'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Headphones className="h-4 w-4" />
              <span>الكول سنتر وتوجيه الفروع</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSubTab('aggregators')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeSubTab === 'aggregators'
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>
              تسويات وحسابات المنصات الخارجية (<span className="font-mono tabular-nums">{allPlatformOrders.length}</span>)
            </span>
          </button>
        </div>
      </div>

      {backupBannerMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{backupBannerMessage}</span>
          <button
            type="button"
            aria-label="إغلاق التنبيه"
            onClick={() => setBackupBannerMessage('')}
            className="p-1 rounded-md text-emerald-700 hover:bg-emerald-100 hover:text-emerald-950 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: DRIVERS & ACTIVE ORDERS                                        */}
      {/* ===================================================================== */}
      {activeSubTab === 'drivers' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 p-4 rounded-xl">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                <Bike className="h-4 w-4 text-slate-700" />
                <span>كشف طيارين الدليفري وتسوية العهد اليومية</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                إدارة عمولات المشاوير، احتساب نسب التوصيل، وتسوية كاش الوردية بدقة
              </p>
            </div>

            {isAdmin && (
              <button
                type="button"
                onClick={() => setIsAddDriverOpen(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة كابتن / طيار جديد</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {drivers.map((driver) => {
              const isSettled = driver.totalCollectedCashToday === 0;

              return (
                <div
                  key={driver.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between divide-y divide-slate-100"
                >
                  <div className="space-y-3 pb-3">
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                          <Bike className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                            {driver.name}
                          </h3>
                          <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5">
                            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                              <Phone className="h-3 w-3" />
                              <span>{driver.phone}</span>
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{driver.vehicle}</span>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                          driver.status === 'on_delivery'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : driver.status === 'available'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {driver.status === 'on_delivery'
                          ? 'في مشوار'
                          : driver.status === 'available'
                          ? 'متاح بالفرع'
                          : 'إجازة / غير متاح'}
                      </span>
                    </div>

                    <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 text-[11px] space-y-1">
                      <div className="flex justify-between items-center text-slate-700 gap-2">
                        <span className="font-medium">نظام المحاسبة والعمولة:</span>
                        <span className="font-semibold text-slate-900 font-mono tabular-nums">
                          {driver.commissionType === 'fixed_per_order'
                            ? `ثابت: ${driver.commissionValue} ج.م / مشوار`
                            : driver.commissionType === 'percent_of_fee'
                            ? `نسبة: ${driver.commissionValue}% من رسوم التوصيل`
                            : 'مرتب شهري ثابت (0 عمولة)'}
                        </span>
                      </div>
                      {driver.licensePlate && (
                        <div className="flex justify-between items-center text-[10px] text-slate-500">
                          <span>لوحة المركبة:</span>
                          <span className="font-mono text-slate-800 font-semibold">
                            {driver.licensePlate}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-slate-700">
                        <span>عدد مشاوير اليوم:</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900">
                          {driver.completedOrdersToday} طلبات
                        </span>
                      </div>

                      <div className="flex justify-between text-slate-700">
                        <span>كاش تم تحصيله من الزبائن:</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900">
                          {driver.totalCollectedCashToday.toFixed(2)} ج.م
                        </span>
                      </div>

                      <div className="flex justify-between text-slate-700">
                        <span>عمولة الكابتن المستحقة له:</span>
                        <span className="font-mono tabular-nums font-bold text-slate-900">
                          {driver.earnedCommissionToday.toFixed(2)} ج.م
                        </span>
                      </div>

                      <div className="flex justify-between items-center pt-2 border-t border-slate-100">
                        <span className="font-bold text-emerald-700 text-xs">
                          الصافي الواجب توريده للدرج:
                        </span>
                        <span className="font-mono tabular-nums font-bold text-emerald-700 text-sm">
                          {driver.storeDueAmountToday.toFixed(2)} ج.م
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={() => setSettlementDriver(driver)}
                      disabled={isSettled}
                      className={`w-full py-2.5 px-3 rounded-lg font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isSettled
                          ? 'bg-slate-100 text-slate-500 cursor-not-allowed'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                      }`}
                    >
                      <Receipt className="h-4 w-4" />
                      <span>
                        {isSettled ? (
                          'تمت تسوية الوردية بالكامل'
                        ) : (
                          <>
                            تسوية عهدة الكابتن وتوريد (<span className="font-mono tabular-nums">{driver.storeDueAmountToday.toFixed(0)}</span> ج.م)
                          </>
                        )}
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {activeDeliveriesAll.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-slate-700" />
                  <h3 className="font-bold text-slate-900 text-xs sm:text-sm">
                    أوردرات الدليفري الجارية بالشارع الآن (<span className="font-mono tabular-nums">{activeDeliveries.length}</span>)
                  </h3>
                </div>

                {/* Multi-Branch Filter for Active Deliveries (Only for Admin/Manager or Call Center Agent) */}
                {canAccessCallCenter && (
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setActiveDeliveryBranchFilter('all')}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeDeliveryBranchFilter === 'all'
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      كل الفروع (<span className="font-mono tabular-nums">{activeDeliveriesAll.length}</span>)
                    </button>
                    {branches.map((b) => {
                      const count = activeDeliveriesAll.filter(
                        (o) =>
                          (o.deliveryDetails?.targetBranchName || o.branch) === b.name
                      ).length;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setActiveDeliveryBranchFilter(b.name)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            activeDeliveryBranchFilter === b.name
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {b.name} (<span className="font-mono tabular-nums">{count}</span>)
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {activeDeliveries.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between space-y-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between pb-2 border-b border-slate-200 gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums font-bold text-slate-900">
                            {ord.orderNumber}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-700 text-[11px] font-semibold">
                            <Store className="h-3.5 w-3.5 text-slate-500" />
                            <span>
                              {ord.deliveryDetails?.targetBranchName || ord.branch}
                            </span>
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {ord.timestamp}
                        </span>
                      </div>

                      <div className="pt-2 space-y-1 text-[11px] text-slate-700">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                          <span>العميل: {ord.customerName || 'عميل اتصال'}</span>
                          {ord.customerPhone && (
                            <span className="font-mono tabular-nums text-slate-500">
                              ({ord.customerPhone})
                            </span>
                          )}
                        </div>
                        <div className="flex items-start gap-1.5 text-slate-600">
                          <MapPin className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
                          <span>{ord.deliveryDetails?.customerAddress}</span>
                        </div>
                        <div className="flex justify-between items-center text-slate-700 pt-1">
                          <span>الكابتن المسؤول:</span>
                          <span className="font-semibold text-slate-900">
                            {ord.deliveryDetails?.driverName || 'لم يعين'}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-700">
                          <span>خدمة التوصيل:</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900">
                            {ord.deliveryDetails?.deliveryFee} ج.م
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-slate-900">
                          <span className="font-semibold">إجمالي المطلوب من الزبون:</span>
                          <span className="font-mono tabular-nums font-bold text-slate-900">
                            {ord.total.toFixed(2)} ج.م
                          </span>
                        </div>
                      </div>
                    </div>

                    {onUpdateOrderStatus && (
                      <button
                        type="button"
                        onClick={() => onUpdateOrderStatus(ord.id, 'delivered')}
                        className="w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>تأكيد استلام الزبون وتحصيل الكاش</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: DELIVERY CUSTOMERS CRM & DEVICE BACKUP/EXPORT                  */}
      {/* ===================================================================== */}
      {activeSubTab === 'customers' && canViewCustomerDb && (
        <div className="space-y-4">
          {/* Header & Backup/Export Controls */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <Users className="h-4 w-4 text-slate-700" />
                  <span>
                    سجل وقاعدة بيانات عملاء الدليفري (حفظ تلقائي + نسخ على الجهاز)
                  </span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  أي عميل يطلب دليفري من الكاشير يُحفظ تلقائياً بالاسم والرقم والعنوان، ويمكنك تحميل نسخة إكسيل أو Backup على جهازك في أي وقت
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportCustomersCsv}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                      <span>تصدير شيت إكسيل (CSV)</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportBackupJson}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="h-4 w-4 text-slate-700" />
                      <span>حفظ نسخة (Backup)</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Upload className="h-4 w-4 text-slate-700" />
                      <span>استرجاع ملف عملاء</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,.csv"
                      onChange={handleImportFileChange}
                      className="hidden"
                    />
                  </>
                )}

                <button
                  type="button"
                  onClick={() => handleOpenAddCustomerModal()}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة عميل دليفري</span>
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="بحث في عملاء الدليفري"
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
                placeholder="ابحث برقم الموبايل، اسم العميل، المنطقة، أو الشارع..."
                className="w-full rounded-lg bg-slate-50 border border-slate-200 pr-10 pl-4 py-2 text-xs text-slate-900 focus:outline-none focus:bg-white focus:border-slate-900"
              />
            </div>
          </div>

          {/* Customers Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredCustomers.map((cust) => (
              <div
                key={cust.id}
                className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col justify-between divide-y divide-slate-100"
              >
                <div className="space-y-3 pb-3">
                  <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-100">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-slate-900 text-sm">
                          {cust.name}
                        </h3>
                        {cust.zone && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="text-xs font-medium text-slate-600">
                              {cust.zone}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-slate-700 mt-1">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          <span>{cust.phone}</span>
                        </span>
                        {cust.altPhone && (
                          <span className="text-slate-500 text-[11px]">
                            · بديل: {cust.altPhone}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label="تعديل بيانات وعنوان العميل"
                      onClick={() => handleOpenEditCustomerModal(cust)}
                      className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer shrink-0"
                      title="تعديل بيانات وعنوان العميل"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-700">
                    <div className="flex items-start gap-1.5">
                      <MapPin className="h-4 w-4 text-slate-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-slate-900">
                          {cust.address}
                        </div>
                        {(cust.buildingFloor || cust.landmark) && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {cust.buildingFloor && (
                              <span>{cust.buildingFloor} </span>
                            )}
                            {cust.landmark && (
                              <span className="text-slate-700">
                                ({cust.landmark})
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {cust.notes && (
                      <div className="px-2.5 py-1.5 rounded-lg bg-amber-50/70 border border-amber-200 text-[11px] text-slate-800">
                        تفضيلات العميل: {cust.notes}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-200 rounded-lg bg-slate-50 border border-slate-200 py-2 text-center">
                    <div className="px-2">
                      <div className="text-[10px] text-slate-500">رسوم التوصيل</div>
                      <div className="font-mono tabular-nums font-bold text-xs text-slate-900 mt-0.5">
                        {cust.defaultDeliveryFee} ج.م
                      </div>
                    </div>
                    <div className="px-2">
                      <div className="text-[10px] text-slate-500">عدد الأوردرات</div>
                      <div className="font-mono tabular-nums font-bold text-xs text-slate-900 mt-0.5">
                        {cust.ordersCount} طلب
                      </div>
                    </div>
                    <div className="px-2">
                      <div className="text-[10px] text-slate-500">
                        {isAdmin ? 'إجمالي مسحوباته' : 'آخر طلب'}
                      </div>
                      <div className="font-mono tabular-nums font-bold text-xs text-emerald-700 mt-0.5">
                        {isAdmin ? `${cust.totalSpent.toFixed(0)} ج.م` : cust.lastOrderDate}
                      </div>
                    </div>
                  </div>
                </div>

                {/* One-click Order Actions with Target Branch Selection */}
                <div className="pt-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px]">
                    <span className="font-semibold text-slate-700 flex items-center gap-1 shrink-0">
                      <Store className="h-3.5 w-3.5 text-slate-500" />
                      <span>توجيه لفرع:</span>
                    </span>
                    <select
                      aria-label={`توجيه طلب ${cust.name} إلى فرع`}
                      value={dispatchTargetBranch}
                      onChange={(e) => setDispatchTargetBranch(e.target.value)}
                      className="flex-1 bg-white border border-slate-200 rounded-md px-2 py-1 text-[11px] font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onStartOrderForCustomer(cust, false, dispatchTargetBranch)
                      }
                      className="flex-1 py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      <span>فتح أوردر وتوجيهه للفرع</span>
                    </button>

                    {cust.lastOrderItems && cust.lastOrderItems.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          onStartOrderForCustomer(cust, true, dispatchTargetBranch)
                        }
                        className="py-2 px-3 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title="فتح الكاشير مع تحميل أصناف آخر أوردر طلبه العميل"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>تكرار آخر أوردر</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: CALL CENTER INSTANT PHONE LOOKUP & MULTI-BRANCH DISPATCH       */}
      {/* ===================================================================== */}
      {activeSubTab === 'call_center' && canAccessCallCenter && (
        <div className="grid grid-cols-1 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
                  <Headphones className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    شاشة موظف الكول سنتر المركزي وتوجيه الفروع
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    اكتب رقم المتصل ليظهر اسمه وعنوانه فوراً، وحدد الفرع الذي سيستلم الأوردر ويجهزه (<span className="font-mono tabular-nums">{branches.length}</span> فروع)
                  </p>
                </div>
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setIsAddingNewBranch((prev) => !prev)}
                  className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-slate-700" />
                  <span>إضافة فرع جديد للسلسلة</span>
                </button>
              )}
            </div>

            {/* Optional Quick Add Branch Bar */}
            {isAddingNewBranch && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2.5">
                <Store className="h-4 w-4 text-slate-700 shrink-0" />
                <span className="text-xs font-semibold text-slate-900 shrink-0">
                  اسم الفرع الجديد:
                </span>
                <input
                  type="text"
                  aria-label="اسم الفرع الجديد"
                  value={newBranchNameInput}
                  onChange={(e) => setNewBranchNameInput(e.target.value)}
                  placeholder="مثال: فرع التجمع الخامس - شارع التسعين..."
                  className="flex-1 min-w-[200px] rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-900 focus:outline-none focus:border-slate-900"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newBranchNameInput.trim()) return;
                    if (onAddBranch) {
                      onAddBranch(newBranchNameInput.trim());
                    }
                    setDispatchTargetBranch(newBranchNameInput.trim());
                    setNewBranchNameInput('');
                    setIsAddingNewBranch(false);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  حفظ الفرع
                </button>
              </div>
            )}

            {/* Multi-Branch Selector Bar */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <Store className="h-4 w-4 text-slate-700" />
                  <span>
                    1. اختر الفرع المستلم للأوردر (الكاشير وشاشة المطبخ):
                  </span>
                </span>
                {callCenterMatchedCustomer && (
                  <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>
                      تم اقتراح الفرع الأقرب لعنوان العميل ({callCenterMatchedCustomer.zone || 'تلقائياً'})
                    </span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {branches.map((b, idx) => {
                  const isSelected = dispatchTargetBranch === b.name;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setDispatchTargetBranch(b.name)}
                      className={`p-3 rounded-lg border text-right transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white hover:bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          فرع (<span className="font-mono tabular-nums">{idx + 1}</span>): {b.name}
                        </div>
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          {b.city}
                        </div>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Phone Lookup Input */}
            <div className="space-y-2">
              <label htmlFor="call-center-phone-input" className="block text-xs font-semibold text-slate-800">
                2. رقم تليفون المتصل الآن:
              </label>
              <div className="flex gap-2">
                <input
                  id="call-center-phone-input"
                  type="tel"
                  value={callCenterPhoneInput}
                  onChange={(e) => setCallCenterPhoneInput(e.target.value)}
                  placeholder="أدخل رقم الموبايل مثل: 01224455667 أو 01002233445..."
                  className="flex-1 rounded-lg bg-white border border-slate-300 px-4 py-2.5 text-base font-mono tabular-nums font-bold text-slate-900 focus:outline-none focus:border-slate-900"
                />
                {callCenterPhoneInput && (
                  <button
                    type="button"
                    onClick={() => setCallCenterPhoneInput('')}
                    className="px-4 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    مسح
                  </button>
                )}
              </div>

              {/* Quick Sample Caller Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-500">
                  أرقام مسجلة للتجربة السريعة:
                </span>
                {deliveryCustomers.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCallCenterPhoneInput(c.phone)}
                    className="px-2.5 py-1 rounded-md bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-mono tabular-nums text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {c.phone} · {c.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Lookup Result Box */}
            {callCenterCleanPhone.length >= 4 && (
              <div className="pt-2">
                {callCenterMatchedCustomer ? (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap mb-1 text-xs">
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            عميل مسجل
                          </span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                            <Store className="h-3.5 w-3.5" />
                            التوجيه إلى: {dispatchTargetBranch}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-900">
                          {callCenterMatchedCustomer.name}
                        </h4>
                        <div className="text-xs font-mono tabular-nums text-slate-700 mt-0.5">
                          {callCenterMatchedCustomer.phone}
                          {callCenterMatchedCustomer.altPhone &&
                            ` · بديل: ${callCenterMatchedCustomer.altPhone}`}
                        </div>
                      </div>

                      <div className="text-left">
                        <div className="text-[11px] text-slate-500">
                          إجمالي الطلبات
                        </div>
                        <div className="text-sm font-mono tabular-nums font-bold text-emerald-700">
                          {callCenterMatchedCustomer.ordersCount} أوردر ·{' '}
                          {callCenterMatchedCustomer.totalSpent.toFixed(0)} {currency}
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1 text-xs">
                      <div className="text-slate-500 text-[11px]">
                        العنوان المسجل للتوصيل:
                      </div>
                      <div className="font-semibold text-slate-900">
                        {callCenterMatchedCustomer.address}
                      </div>
                      {(callCenterMatchedCustomer.buildingFloor ||
                        callCenterMatchedCustomer.landmark) && (
                        <div className="text-[11px] text-slate-600">
                          {callCenterMatchedCustomer.buildingFloor}{' '}
                          {callCenterMatchedCustomer.landmark &&
                            `· (${callCenterMatchedCustomer.landmark})`}
                        </div>
                      )}
                      {callCenterMatchedCustomer.notes && (
                        <div className="text-[11px] text-slate-700 pt-1 border-t border-slate-100">
                          ملاحظة ثابتة: {callCenterMatchedCustomer.notes}
                        </div>
                      )}
                    </div>

                    {/* Last Order Items Preview */}
                    {callCenterMatchedCustomer.lastOrderItems &&
                      callCenterMatchedCustomer.lastOrderItems.length > 0 && (
                        <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-1.5 text-xs">
                          <div className="text-[11px] font-semibold text-slate-800">
                            آخر أوردر طلبه العميل (<span className="font-mono tabular-nums">{callCenterMatchedCustomer.lastOrderDate}</span>):
                          </div>
                          <div className="divide-y divide-slate-100">
                            {callCenterMatchedCustomer.lastOrderItems.map(
                              (item, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between py-1 text-xs text-slate-700"
                                >
                                  <span>
                                    <span className="font-mono tabular-nums font-semibold">{item.quantity}×</span> {item.product.nameEg}
                                    {item.selectedGrind
                                      ? ` (${item.selectedGrind})`
                                      : ''}
                                  </span>
                                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                                    {(
                                      item.product.price * item.quantity
                                    ).toFixed(0)}{' '}
                                    {currency}
                                  </span>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      )}

                    {/* Past Invoices History if any */}
                    {callCenterPastOrders.length > 0 && (
                      <div className="text-[11px] text-slate-600 font-mono tabular-nums">
                        فواتير العميل في هذه الوردية:{' '}
                        {callCenterPastOrders
                          .map((o) => `${o.orderNumber} (${o.total} ${currency} - ${o.branch})`)
                          .join(' · ')}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          onStartOrderForCustomer(
                            callCenterMatchedCustomer,
                            false,
                            dispatchTargetBranch
                          )
                        }
                        className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="h-4 w-4" />
                        <span>
                          فتح أوردر للمتصل وتوجيهه إلى ({dispatchTargetBranch})
                        </span>
                      </button>

                      {callCenterMatchedCustomer.lastOrderItems &&
                        callCenterMatchedCustomer.lastOrderItems.length > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onStartOrderForCustomer(
                                callCenterMatchedCustomer,
                                true,
                                dispatchTargetBranch
                              )
                            }
                            className="py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <RotateCcw className="h-4 w-4" />
                            <span>
                              تكرار آخر أوردر وتوجيهه إلى ({dispatchTargetBranch})
                            </span>
                          </button>
                        )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-slate-900">
                        رقم متصل جديد غير مسجل (<span className="font-mono tabular-nums">{callCenterCleanPhone}</span>) — التوجيه إلى ({dispatchTargetBranch})
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        يمكنك تسجيل بياناته وعنوانه الآن أو فتح فاتورة دليفري مباشرة وسيحفظه النظام تلقائياً
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenAddCustomerModal(callCenterCleanPhone)
                      }
                      className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="h-4 w-4" />
                      <span>تسجيل العميل الجديد</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Aggregators & Platforms Reconciliation Hub */}
      {activeSubTab === 'aggregators' && (
        <AggregatorsManagementView
          orders={orders}
          currency={currency}
          dialect={dialect}
        />
      )}

      {/* Add / Edit Delivery Customer Modal */}
      {isCustomerModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
          onClick={() => setIsCustomerModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              editingCustomer
                ? `تعديل بيانات العميل: ${editingCustomer.name}`
                : 'إضافة عميل دليفري جديد'
            }
            className="relative w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-slate-800 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-slate-700" />
                <h3 className="font-bold text-slate-900 text-sm">
                  {editingCustomer
                    ? `تعديل بيانات العميل: ${editingCustomer.name}`
                    : 'إضافة عميل دليفري جديد لقاعدة البيانات'}
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsCustomerModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveCustomerSubmit}
              className="space-y-3 text-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    اسم العميل *
                  </label>
                  <input
                    type="text"
                    required
                    value={custName}
                    onChange={(e) => setCustName(e.target.value)}
                    placeholder="مثال: م/ شريف عثمان"
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    رقم الموبايل الأساسي *
                  </label>
                  <input
                    type="tel"
                    required
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    رقم موبايل بديل
                  </label>
                  <input
                    type="tel"
                    value={custAltPhone}
                    onChange={(e) => setCustAltPhone(e.target.value)}
                    placeholder="اختياري"
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    المنطقة / الحي
                  </label>
                  <input
                    type="text"
                    value={custZone}
                    onChange={(e) => setCustZone(e.target.value)}
                    placeholder="مثال: المعادي - دجلة"
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    رسوم التوصيل الثابتة ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={custFee}
                    onChange={(e) => setCustFee(Number(e.target.value))}
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-800 font-semibold mb-1">
                  العنوان التفصيلي بالكامل *
                </label>
                <input
                  type="text"
                  required
                  value={custAddress}
                  onChange={(e) => setCustAddress(e.target.value)}
                  placeholder="اسم الشارع، رقم العمارة، الدور، الشقة..."
                  className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    العمارة / الدور / الشقة
                  </label>
                  <input
                    type="text"
                    value={custBuildingFloor}
                    onChange={(e) => setCustBuildingFloor(e.target.value)}
                    placeholder="مثال: عمارة 14 - الدور 3 - شقة 6"
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    علامة مميزة بجوار العميل
                  </label>
                  <input
                    type="text"
                    value={custLandmark}
                    onChange={(e) => setCustLandmark(e.target.value)}
                    placeholder="مثال: بجوار المدرسة الأمريكية"
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-800 font-semibold mb-1">
                  ملاحظات وتفضيلات العميل (تظهر للكاشير تلقائياً)
                </label>
                <input
                  type="text"
                  value={custNotes}
                  onChange={(e) => setCustNotes(e.target.value)}
                  placeholder="مثال: يفضل البن التركي محوج زيادة هيل..."
                  className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsCustomerModalOpen(false)}
                  className="flex-1 py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  حفظ بيانات العميل
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Driver Settlement Modal */}
      {settlementDriver && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
          onClick={() => setSettlementDriver(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="كشف تسوية عهدة طيار دليفري"
            className="relative w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-slate-800 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-emerald-700" />
                <h3 className="font-bold text-slate-900 text-sm">
                  كشف تسوية عهدة طيار دليفري
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setSettlementDriver(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-lg bg-slate-50 text-slate-900 p-4 font-mono tabular-nums text-xs space-y-2 border border-slate-200">
              <div className="text-center pb-2 border-b border-dashed border-slate-300 space-y-0.5">
                <div className="font-bold text-sm">
                  منظومة حِسبة — إدارة الدليفري
                </div>
                <div className="text-[11px] text-slate-600">
                  كشف تصفية حساب طيار دليفري اليومي
                </div>
                <div className="text-[11px] font-semibold">
                  {new Date().toLocaleDateString('ar-EG')}
                </div>
              </div>

              <div className="space-y-1 text-[11px] pb-2 border-b border-dashed border-slate-300">
                <div className="flex justify-between">
                  <span>اسم الكابتن:</span>
                  <span className="font-bold">{settlementDriver.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>رقم الهاتف:</span>
                  <span>{settlementDriver.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span>المركبة:</span>
                  <span>{settlementDriver.vehicle}</span>
                </div>
                <div className="flex justify-between">
                  <span>عدد الأوردرات المسلّمة:</span>
                  <span className="font-bold">
                    {settlementDriver.completedOrdersToday} طلبات
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs py-1">
                <div className="flex justify-between">
                  <span>(+) إجمالي كاش الزباين:</span>
                  <span className="font-bold">
                    {settlementDriver.totalCollectedCashToday.toFixed(2)} {currency}
                  </span>
                </div>
                <div className="flex justify-between text-rose-700">
                  <span>(-) عمولة الكابتن المستحقة:</span>
                  <span className="font-bold">
                    -{settlementDriver.earnedCommissionToday.toFixed(2)} {currency}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-900">
                  <span>الصافي المورد لدرج الكاشير:</span>
                  <span>
                    {settlementDriver.storeDueAmountToday.toFixed(2)} {currency}
                  </span>
                </div>
              </div>

              <div className="text-center text-[10px] text-slate-600 pt-2 border-t border-dashed border-slate-300">
                تمت مراجعة النقدية واستلام المبلغ في درج الكاشير بنجاح.
              </div>
            </div>

            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={() => setSettlementDriver(null)}
                className="flex-1 py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmSettlement}
                className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                تأكيد الاستلام والتسوية
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Driver Modal */}
      {isAddDriverOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-4 overflow-y-auto"
          onClick={() => setIsAddDriverOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تسجيل كابتن دليفري جديد"
            className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl text-slate-800 space-y-4 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Bike className="h-5 w-5 text-slate-700" />
                <h3 className="font-bold text-slate-900 text-sm">
                  تسجيل كابتن دليفري جديد وتحديد عمولته
                </h3>
              </div>
              <button
                type="button"
                aria-label="إغلاق"
                onClick={() => setIsAddDriverOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleAddDriverSubmit}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block text-slate-800 font-semibold mb-1">
                  اسم الكابتن
                </label>
                <input
                  type="text"
                  required
                  placeholder="مثال: أحمد عبد الله"
                  value={driverName}
                  onChange={(e) => setDriverName(e.target.value)}
                  className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    رقم الهاتف
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="010XXXXXXXX"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 font-mono tabular-nums text-xs focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-800 font-semibold mb-1">
                    نوع المركبة
                  </label>
                  <select
                    value={vehicle}
                    onChange={(e) =>
                      setVehicle(
                        e.target.value as
                          | 'موتوسيكل'
                          | 'سكوتر'
                          | 'عجلة'
                          | 'سيارة'
                      )
                    }
                    className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-slate-900 cursor-pointer"
                  >
                    <option value="موتوسيكل">موتوسيكل</option>
                    <option value="سكوتر">سكوتر</option>
                    <option value="عجلة">عجلة</option>
                    <option value="سيارة">سيارة</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-800 font-semibold mb-1">
                  رقم اللوحة (اختياري)
                </label>
                <input
                  type="text"
                  placeholder="مثال: أ ب ج 1234"
                  value={licensePlate}
                  onChange={(e) => setLicensePlate(e.target.value)}
                  className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-slate-900 text-xs focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="space-y-2 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <label className="block text-slate-900 font-semibold">
                  طريقة حساب عمولة المشوار للكابتن:
                </label>

                <div className="space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="commissionType"
                      checked={commissionType === 'fixed_per_order'}
                      onChange={() => setCommissionType('fixed_per_order')}
                      className="accent-slate-900"
                    />
                    <span className="text-slate-900 font-medium">
                      مبلغ ثابت عن كل مشوار (Fixed {currency})
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="commissionType"
                      checked={commissionType === 'percent_of_fee'}
                      onChange={() => setCommissionType('percent_of_fee')}
                      className="accent-slate-900"
                    />
                    <span className="text-slate-900 font-medium">
                      نسبة مئوية % من رسوم التوصيل
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="commissionType"
                      checked={commissionType === 'fixed_salary'}
                      onChange={() => setCommissionType('fixed_salary')}
                      className="accent-slate-900"
                    />
                    <span className="text-slate-900 font-medium">
                      مرتب شهري ثابت (0 عمولة - الرسوم كاملة للمحل)
                    </span>
                  </label>
                </div>

                {commissionType === 'fixed_per_order' && (
                  <div className="pt-2 flex items-center gap-2">
                    <span className="text-slate-800">قيمة عمولة المشوار:</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={commissionValue}
                      onChange={(e) =>
                        setCommissionValue(Number(e.target.value))
                      }
                      className="w-24 rounded-lg bg-white border border-slate-300 px-2 py-1 text-slate-900 font-mono tabular-nums text-center focus:outline-none focus:border-slate-900"
                    />
                    <span className="text-slate-600">{currency}</span>
                  </div>
                )}

                {commissionType === 'percent_of_fee' && (
                  <div className="pt-2 flex items-center gap-2">
                    <span className="text-slate-800">نسبة الكابتن:</span>
                    <input
                      type="number"
                      min="1"
                      max="100"
                      step="5"
                      value={commissionValue}
                      onChange={(e) =>
                        setCommissionValue(Number(e.target.value))
                      }
                      className="w-20 rounded-lg bg-white border border-slate-300 px-2 py-1 text-slate-900 font-mono tabular-nums text-center focus:outline-none focus:border-slate-900"
                    />
                    <span className="text-slate-600">% من رسوم التوصيل</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddDriverOpen(false)}
                  className="flex-1 py-2.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  حفظ الكابتن
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
