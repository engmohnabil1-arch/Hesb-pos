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
  DeliveryCustomer,
  UserRole,
  Branch,
  AppPermissions,
  BusinessActivityMode,
  getCartItemDisplayTitle,
  getCartItemUnitPrice,
} from '../types';
import { multiplyMoney } from '../utils/money';
import { downloadCsvFile } from '../utils/csv';
import { INITIAL_BRANCHES } from '../data/initialData';
import { AggregatorsManagementView } from './AggregatorsManagementView';
import {
  EmptyStateView,
  MetricCell,
  ModalShell,
  PageHeader,
  SearchToolbar,
  StatusIndicator,
} from './ui/SaasPrimitives';

interface DeliveryViewProps {
  drivers: DeliveryDriver[];
  orders: Order[];
  deliveryCustomers: DeliveryCustomer[];
  branches?: Branch[];
  activeBranch?: Branch;
  onAddBranch?: (name: string, city?: string) => void;
  currency: Currency;
  userRole?: UserRole;
  permissions?: AppPermissions;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
  onRequireActivatedLicense?: () => boolean;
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
  onReassignOrderDriver?: (orderId: string, driverId: string) => void;
  onSaveDeliveryCustomer: (customer: DeliveryCustomer) => void;
  onImportDeliveryCustomers: (customers: DeliveryCustomer[]) => void;
  onStartOrderForCustomer: (
    customer: DeliveryCustomer,
    repeatLastOrder?: boolean,
    targetBranchName?: string
  ) => void;
}

export const DeliveryView: React.FC<DeliveryViewProps> = ({
  drivers,
  orders,
  deliveryCustomers,
  branches = INITIAL_BRANCHES,
  activeBranch,
  onAddBranch,
  currency,
  userRole = 'cashier',
  permissions,
  businessType = 'restaurant_cafe',
  salonGenderMode,
  onRequireActivatedLicense,
  onAddDriver,
  onSettleDriver,
  onUpdateOrderStatus,
  onReassignOrderDriver,
  onSaveDeliveryCustomer,
  onImportDeliveryCustomers,
  onStartOrderForCustomer,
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

    const rows = deliveryCustomers.map((c) => [
      c.name,
      c.phone,
      c.altPhone || '',
      c.zone || '',
      c.address,
      c.buildingFloor || '',
      c.landmark || '',
      c.defaultDeliveryFee,
      c.ordersCount,
      c.totalSpent.toFixed(2),
      c.lastOrderDate,
      c.notes || '',
    ]);

    const dateStr = new Date().toISOString().split('T')[0];
    downloadCsvFile(`delivery-customers-${dateStr}.csv`, headers, rows);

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

  return (
    <div className="space-y-4">
      {/* Top Stats Hairline-Divided Ledger Strip */}
      <div className="md3-card overflow-hidden grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--md-sys-color-outline-variant)]">
        <MetricCell
          label="كباتن الدليفري النشطين"
          value={drivers.length}
          footnote="موتوسيكلات وسكوتر وعجل"
          icon={<Bike className="h-4 w-4" />}
        />
        {canViewCustomerDb ? (
          <MetricCell
            label="قاعدة عملاء الدليفري"
            value={deliveryCustomers.length}
            footnote="محفوظين بالاسم والرقم والعنوان"
            icon={<Users className="h-4 w-4" />}
          />
        ) : (
          <MetricCell
            label="أوردرات التوصيل الجارية"
            value={activeDeliveries.length}
            footnote="قيد التوصيل والتحصيل الآن"
            icon={<Clock className="h-4 w-4" />}
          />
        )}
        <MetricCell
          label="إجمالي نقدية مع الطيارين"
          value={
            <>
              {totalCashWithDrivers.toFixed(0)}{' '}
              <span className="text-xs font-sans font-semibold text-[var(--md-sys-color-on-surface-variant)]">ج.م</span>
            </>
          }
          footnote="كاش تم تحصيله من الزبائن"
          icon={<Banknote className="h-4 w-4" />}
        />
        <MetricCell
          label="صافي مستحق للمحل للدرج"
          value={
            <>
              {totalStoreDueFromDrivers.toFixed(0)}{' '}
              <span className="text-xs font-sans font-semibold text-[var(--md-sys-color-on-surface-variant)]">ج.م</span>
            </>
          }
          footnote="بعد خصم عمولات المشاوير"
          tone="obsidian"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      {/* Sub-Tabs Navigation */}
      <div className="md3-card p-2">
        <div className="md3-segmented overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap w-full">
          <button
            type="button"
            onClick={() => setActiveSubTab('drivers')}
            className={activeSubTab === 'drivers' ? 'is-active' : ''}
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
              className={activeSubTab === 'customers' ? 'is-active' : ''}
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
              className={activeSubTab === 'call_center' ? 'is-active' : ''}
            >
              <Headphones className="h-4 w-4" />
              <span>الكول سنتر وتوجيه الفروع</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveSubTab('aggregators')}
            className={activeSubTab === 'aggregators' ? 'is-active' : ''}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>
              تسويات وحسابات المنصات الخارجية (<span className="font-mono tabular-nums">{allPlatformOrders.length}</span>)
            </span>
          </button>
        </div>
      </div>

      {backupBannerMessage && (
        <div className="px-4 py-2.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-xs font-semibold flex items-center justify-between gap-2">
          <span>{backupBannerMessage}</span>
          <button
            type="button"
            aria-label="إغلاق التنبيه"
            onClick={() => setBackupBannerMessage('')}
            className="p-1 rounded-full text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] hover:bg-[var(--md-sys-color-primary-container)] dark:hover:bg-[var(--md-sys-color-primary)]/50 hover:text-[var(--md-sys-color-on-primary-container)] dark:hover:text-[var(--md-sys-color-on-primary-container)] transition-colors cursor-pointer shrink-0"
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
          <PageHeader
            title="كشف طيارين الدليفري وتسوية العهد اليومية"
            subtitle="إدارة عمولات المشاوير، احتساب نسب التوصيل، وتسوية كاش الوردية بدقة"
            icon={<Bike className="h-5 w-5" />}
            actions={
              isAdmin ? (
                <button
                  type="button"
                  onClick={() => setIsAddDriverOpen(true)}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة كابتن / طيار جديد</span>
                </button>
              ) : undefined
            }
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {drivers.map((driver) => {
              const isSettled = driver.totalCollectedCashToday === 0;

              return (
                <div
                  key={driver.id}
                  className="md3-card-interactive p-4 flex flex-col justify-between divide-y divide-[var(--md-sys-color-outline-variant)]"
                >
                  {/* Tier 1: Driver Identity + StatusIndicator */}
                  <div className="flex items-center justify-between gap-2 pb-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-10 w-10 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center text-[var(--md-sys-color-on-surface)] shrink-0">
                        <Bike className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm truncate">
                          {driver.name}
                        </h3>
                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                            <Phone className="h-3 w-3" />
                            <span>{driver.phone}</span>
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{driver.vehicle}</span>
                        </div>
                      </div>
                    </div>

                    <StatusIndicator
                      label={
                        driver.status === 'on_delivery'
                          ? 'في مشوار'
                          : driver.status === 'available'
                          ? 'متاح بالفرع'
                          : 'إجازة'
                      }
                      tone={
                        driver.status === 'on_delivery'
                          ? 'warning'
                          : driver.status === 'available'
                          ? 'success'
                          : 'neutral'
                      }
                    />
                  </div>

                  {/* Tier 2: Commission Profile & Cash Ledger */}
                  <div className="py-3 space-y-2.5">
                    <div className="px-3 py-2 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] text-[11px] space-y-1">
                      <div className="flex justify-between items-center text-[var(--md-sys-color-on-surface-variant)] gap-2">
                        <span className="font-semibold">نظام العمولة:</span>
                        <span className="font-bold text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">
                          {driver.commissionType === 'fixed_per_order'
                            ? `ثابت: ${driver.commissionValue} ج.م / مشوار`
                            : driver.commissionType === 'percent_of_fee'
                            ? `نسبة: ${driver.commissionValue}% من رسوم التوصيل`
                            : 'مرتب شهري ثابت'}
                        </span>
                      </div>
                      {driver.licensePlate && (
                        <div className="flex justify-between items-center text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                          <span>لوحة المركبة:</span>
                          <span className="font-mono text-[var(--md-sys-color-on-surface)] font-bold">
                            {driver.licensePlate}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                        <span>عدد مشاوير اليوم:</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                          {driver.completedOrdersToday} طلبات
                        </span>
                      </div>

                      <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                        <span>كاش تم تحصيله من الزبائن:</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                          {driver.totalCollectedCashToday.toFixed(2)} ج.م
                        </span>
                      </div>

                      <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                        <span>عمولة الكابتن المستحقة له:</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                          {driver.earnedCommissionToday.toFixed(2)} ج.م
                        </span>
                      </div>

                      <div className="flex justify-between items-center pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                        <span className="font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-xs">
                          الصافي الواجب توريده للدرج:
                        </span>
                        <span className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-sm">
                          {driver.storeDueAmountToday.toFixed(2)} ج.م
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Tier 3: Settlement Action Footer */}
                  <div className="pt-3">
                    <button
                      type="button"
                      onClick={() => setSettlementDriver(driver)}
                      disabled={isSettled}
                      className={`w-full py-2.5 px-3 rounded-full font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                        isSettled
                          ? 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] opacity-60 cursor-not-allowed'
                          : 'bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white cursor-pointer'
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
            <div className="md3-card p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                  <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm">
                    أوردرات الدليفري الجارية بالشارع الآن (<span className="font-mono tabular-nums">{activeDeliveries.length}</span>)
                  </h3>
                </div>

                {canAccessCallCenter && (
                  <div className="md3-segmented flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setActiveDeliveryBranchFilter('all')}
                      className={activeDeliveryBranchFilter === 'all' ? 'is-active' : ''}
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
                          className={activeDeliveryBranchFilter === b.name ? 'is-active' : ''}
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
                    className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex flex-col justify-between space-y-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center justify-between pb-2 border-b border-[var(--md-sys-color-outline-variant)] gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)]">
                            {ord.orderNumber}
                          </span>
                          <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                          <span className="inline-flex items-center gap-1 text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-bold">
                            <Store className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                            <span>
                              {ord.deliveryDetails?.targetBranchName || ord.branch}
                            </span>
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                          {ord.timestamp}
                        </span>
                      </div>

                      <div className="pt-2 space-y-1 text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                        <div className="flex items-center gap-1.5 font-bold text-[var(--md-sys-color-on-surface)]">
                          <span>العميل: {ord.customerName || 'عميل اتصال'}</span>
                          {ord.customerPhone && (
                            <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                              ({ord.customerPhone})
                            </span>
                          )}
                        </div>
                        <div className="flex items-start gap-1.5 text-[var(--md-sys-color-on-surface-variant)]">
                          <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>{ord.deliveryDetails?.customerAddress}</span>
                        </div>
                        <div className="flex justify-between items-center text-[var(--md-sys-color-on-surface-variant)] pt-1 gap-2">
                          <span>الكابتن المسؤول:</span>
                          {onReassignOrderDriver && drivers.length > 0 ? (
                            <select
                              aria-label={`تغيير طيار طلب ${ord.orderNumber}`}
                              value={ord.deliveryDetails?.driverId || ''}
                              onChange={(e) => {
                                if (e.target.value) {
                                  onReassignOrderDriver(ord.id, e.target.value);
                                }
                              }}
                              className="h-7 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2.5 text-[11px] font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)] cursor-pointer"
                            >
                              {!ord.deliveryDetails?.driverId && (
                                <option value="">اختر طيار...</option>
                              )}
                              {drivers.map((drv) => (
                                <option key={drv.id} value={drv.id}>
                                  {drv.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="font-bold text-[var(--md-sys-color-on-surface)]">
                              {ord.deliveryDetails?.driverName || 'لم يعين'}
                            </span>
                          )}
                        </div>
                        <div className="flex justify-between items-center text-[var(--md-sys-color-on-surface-variant)]">
                          <span>خدمة التوصيل:</span>
                          <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                            {ord.deliveryDetails?.deliveryFee} ج.م
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[var(--md-sys-color-on-surface)]">
                          <span className="font-bold">إجمالي المطلوب من الزبون:</span>
                          <span className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)]">
                            {ord.total.toFixed(2)} ج.م
                          </span>
                        </div>
                      </div>
                    </div>

                    {onUpdateOrderStatus && (
                      <div className="flex flex-col gap-1.5">
                        {ord.deliveryDetails?.status === 'assigned' && (
                          <button
                            type="button"
                            onClick={() => onUpdateOrderStatus(ord.id, 'out_for_delivery')}
                            className="w-full py-2 px-3 rounded-full bg-[var(--hesba-warn)] hover:bg-[var(--hesba-warn)] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Bike className="h-4 w-4" />
                            <span>تحرك للتوصيل مع الطيار</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onUpdateOrderStatus(ord.id, 'delivered')}
                          className="w-full py-2.5 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>تأكيد استلام الزبون وتحصيل الكاش</span>
                        </button>
                      </div>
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
          <PageHeader
            title="سجل وقاعدة بيانات عملاء الدليفري"
            subtitle="أي عميل يطلب دليفري من الكاشير يُحفظ تلقائياً بالاسم والرقم والعنوان، مع إمكانية التصدير والنسخ الاحتياطي"
            icon={<Users className="h-5 w-5" />}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={handleExportCustomersCsv}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                      <span>تصدير Excel</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportBackupJson}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Download className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>نسخة احتياطية</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Upload className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                      <span>استرجاع ملف</span>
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
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>إضافة عميل دليفري</span>
                </button>
              </div>
            }
          />

          <SearchToolbar
            value={customerSearch}
            onChange={setCustomerSearch}
            placeholder="ابحث برقم الموبايل، اسم العميل، المنطقة، أو الشارع..."
            rightSlot={
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                عدد النتائج: <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">{filteredCustomers.length}</span>
              </span>
            }
          />

          {filteredCustomers.length === 0 ? (
            <EmptyStateView
              icon={<Search className="h-5 w-5" />}
              title="لم يتم العثور على عملاء مطابقين"
              description="جرب البحث برقم هاتف آخر أو قم بتسجيل عميل دليفري جديد الآن."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredCustomers.map((cust) => (
                <div
                  key={cust.id}
                  className="md3-card-interactive p-4 flex flex-col justify-between divide-y divide-[var(--md-sys-color-outline-variant)]"
                >
                  {/* Tier 1: Customer Header */}
                  <div className="flex items-start justify-between gap-2 pb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm">
                          {cust.name}
                        </h3>
                        {cust.zone && (
                          <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                            · {cust.zone}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)] mt-1">
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                          <span>{cust.phone}</span>
                        </span>
                        {cust.altPhone && (
                          <span className="text-[var(--md-sys-color-on-surface-variant)] text-[11px]">
                            · بديل: {cust.altPhone}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      aria-label="تعديل بيانات وعنوان العميل"
                      onClick={() => handleOpenEditCustomerModal(cust)}
                      className="p-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer shrink-0"
                      title="تعديل بيانات وعنوان العميل"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Tier 2: Address + Stats Divider Strip */}
                  <div className="py-3 space-y-3">
                    <div className="space-y-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)]">
                      <div className="flex items-start gap-1.5">
                        <MapPin className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold text-[var(--md-sys-color-on-surface)]">
                            {cust.address}
                          </div>
                          {(cust.buildingFloor || cust.landmark) && (
                            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                              {cust.buildingFloor && (
                                <span>{cust.buildingFloor} </span>
                              )}
                              {cust.landmark && (
                                <span className="text-[var(--md-sys-color-on-surface-variant)]">
                                  ({cust.landmark})
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {cust.notes && (
                        <div className="px-2.5 py-1.5 rounded-2xl bg-[var(--md-sys-color-secondary-container)]/70 dark:bg-[var(--md-sys-color-secondary-container)]/30 border border-[var(--md-sys-color-secondary-container)]/70 dark:border-[var(--md-sys-color-secondary-container)]/50 text-[11px] text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] font-medium">
                          تفضيلات العميل: {cust.notes}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-3 divide-x divide-x-reverse divide-[var(--md-sys-color-outline-variant)] rounded-2xl bg-[var(--md-sys-color-surface-container-low)] py-2 text-center">
                      <div className="px-2">
                        <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">رسوم التوصيل</div>
                        <div className="font-mono tabular-nums font-extrabold text-xs text-[var(--md-sys-color-on-surface)] mt-0.5">
                          {cust.defaultDeliveryFee} ج.م
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">عدد الأوردرات</div>
                        <div className="font-mono tabular-nums font-extrabold text-xs text-[var(--md-sys-color-on-surface)] mt-0.5">
                          {cust.ordersCount} طلب
                        </div>
                      </div>
                      <div className="px-2">
                        <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                          {isAdmin ? 'إجمالي مسحوباته' : 'آخر طلب'}
                        </div>
                        <div className="font-mono tabular-nums font-extrabold text-xs text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] mt-0.5">
                          {isAdmin ? `${cust.totalSpent.toFixed(0)} ج.م` : cust.lastOrderDate}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tier 3: One-click Order Actions with Target Branch Selection */}
                  <div className="pt-3 space-y-2">
                    <div className="flex items-center justify-between gap-2 bg-[var(--md-sys-color-surface-container-low)] px-3 py-1.5 rounded-2xl text-[11px]">
                      <span className="font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1 shrink-0">
                        <Store className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                        <span>توجيه لفرع:</span>
                      </span>
                      <select
                        aria-label={`توجيه طلب ${cust.name} إلى فرع`}
                        value={dispatchTargetBranch}
                        onChange={(e) => setDispatchTargetBranch(e.target.value)}
                        className="flex-1 bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] rounded-full px-2.5 py-1 text-[11px] font-bold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                        className="flex-1 py-2.5 px-3 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center gap-1.5 transition-all whitespace-nowrap shrink-0 cursor-pointer"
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
                          className="py-2.5 px-3 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          )}
        </div>
      )}

      {/* TAB 3: CALL CENTER INSTANT PHONE LOOKUP & MULTI-BRANCH DISPATCH */}
      {activeSubTab === 'call_center' && canAccessCallCenter && (
        <div className="space-y-4">
          <PageHeader
            title="شاشة موظف الكول سنتر المركزي وتوجيه الفروع"
            subtitle={`اكتب رقم المتصل ليظهر اسمه وعنوانه فوراً، وحدد الفرع الذي سيستلم الأوردر ويجهزه (${branches.length} فروع)`}
            icon={<Headphones className="h-5 w-5" />}
            actions={
              isAdmin ? (
                <button
                  type="button"
                  onClick={() => setIsAddingNewBranch((prev) => !prev)}
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة فرع جديد للسلسلة</span>
                </button>
              ) : undefined
            }
          />

          <div className="md3-card p-5 space-y-4">
            {isAddingNewBranch && (
              <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center gap-2.5">
                <Store className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] shrink-0">
                  اسم الفرع الجديد:
                </span>
                <input
                  type="text"
                  aria-label="اسم الفرع الجديد"
                  value={newBranchNameInput}
                  onChange={(e) => setNewBranchNameInput(e.target.value)}
                  placeholder="مثال: فرع التجمع الخامس - شارع التسعين..."
                  className="flex-1 min-w-[200px] h-9 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-4 text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
                  className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  حفظ الفرع
                </button>
              </div>
            )}

            <div className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <Store className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  <span>
                    1. اختر الفرع المستلم للأوردر (الكاشير وشاشة المطبخ):
                  </span>
                </span>
                {callCenterMatchedCustomer && (
                  <StatusIndicator
                    tone="success"
                    icon={<MapPin className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
                    label={`تم اقتراح الفرع الأقرب (${callCenterMatchedCustomer.zone || 'تلقائياً'})`}
                  />
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {branches.map((b, idx) => {
                  const isSelected = dispatchTargetBranch === b.name;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setDispatchTargetBranch(b.name)}
                      className={`p-3 rounded-2xl border text-right transition-all flex items-center justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                          : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate">
                          فرع (<span className="font-mono tabular-nums">{idx + 1}</span>): {b.name}
                        </div>
                        <div
                          className={`text-[11px] truncate mt-0.5 ${
                            isSelected ? 'opacity-80' : 'text-[var(--md-sys-color-on-surface-variant)]'
                          }`}
                        >
                          {b.city}
                        </div>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <label htmlFor="call-center-phone-input" className="block text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                2. رقم تليفون المتصل الآن:
              </label>
              <div className="flex gap-2">
                <input
                  id="call-center-phone-input"
                  type="tel"
                  value={callCenterPhoneInput}
                  onChange={(e) => setCallCenterPhoneInput(e.target.value)}
                  placeholder="أدخل رقم الموبايل مثل: 01224455667 أو 01002233445..."
                  className="flex-1 h-11 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-4 text-base font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                {callCenterPhoneInput && (
                  <button
                    type="button"
                    onClick={() => setCallCenterPhoneInput('')}
                    className="px-4 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    مسح
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                  أرقام مسجلة للتجربة السريعة:
                </span>
                {deliveryCustomers.slice(0, 4).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCallCenterPhoneInput(c.phone)}
                    className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {c.phone} · {c.name}
                  </button>
                ))}
              </div>
            </div>

            {callCenterCleanPhone.length >= 4 && (
              <div className="pt-2">
                {callCenterMatchedCustomer ? (
                  <div className="rounded-2xl border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-primary)]/60 bg-[var(--md-sys-color-primary-container)]/40 dark:bg-[var(--md-sys-color-primary)]/25 p-4 sm:p-5 space-y-3.5">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap mb-1 text-xs">
                          <StatusIndicator label="عميل مسجل" tone="success" />
                          <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                          <span className="inline-flex items-center gap-1 font-bold text-[var(--md-sys-color-on-surface-variant)]">
                            <Store className="h-3.5 w-3.5" />
                            التوجيه إلى: {dispatchTargetBranch}
                          </span>
                        </div>
                        <h4 className="text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                          {callCenterMatchedCustomer.name}
                        </h4>
                        <div className="text-xs font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                          {callCenterMatchedCustomer.phone}
                          {callCenterMatchedCustomer.altPhone &&
                            ` · بديل: ${callCenterMatchedCustomer.altPhone}`}
                        </div>
                      </div>

                      <div className="text-left">
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          إجمالي الطلبات
                        </div>
                        <div className="text-sm font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                          {callCenterMatchedCustomer.ordersCount} أوردر ·{' '}
                          {callCenterMatchedCustomer.totalSpent.toFixed(0)} {currency}
                        </div>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] space-y-1 text-xs">
                      <div className="text-[var(--md-sys-color-on-surface-variant)] text-[11px] font-semibold">
                        العنوان المسجل للتوصيل:
                      </div>
                      <div className="font-bold text-[var(--md-sys-color-on-surface)]">
                        {callCenterMatchedCustomer.address}
                      </div>
                      {(callCenterMatchedCustomer.buildingFloor ||
                        callCenterMatchedCustomer.landmark) && (
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {callCenterMatchedCustomer.buildingFloor}{' '}
                          {callCenterMatchedCustomer.landmark &&
                            `· (${callCenterMatchedCustomer.landmark})`}
                        </div>
                      )}
                      {callCenterMatchedCustomer.notes && (
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] pt-1.5 border-t border-[var(--md-sys-color-outline-variant)]">
                          ملاحظة ثابتة: {callCenterMatchedCustomer.notes}
                        </div>
                      )}
                    </div>

                    {callCenterMatchedCustomer.lastOrderItems &&
                      callCenterMatchedCustomer.lastOrderItems.length > 0 && (
                        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] space-y-1.5 text-xs">
                          <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
                            آخر أوردر طلبه العميل (<span className="font-mono tabular-nums">{callCenterMatchedCustomer.lastOrderDate}</span>):
                          </div>
                          <div className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                            {callCenterMatchedCustomer.lastOrderItems.map(
                              (item, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center justify-between py-1.5 text-xs text-[var(--md-sys-color-on-surface-variant)]"
                                >
                                  <span>
                                    <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">{item.quantity}×</span> {getCartItemDisplayTitle(item)}
                                    {item.selectedGrind
                                      ? ` (${item.selectedGrind})`
                                      : ''}
                                  </span>
                                  <span className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                                    {multiplyMoney(
                                      getCartItemUnitPrice(item),
                                      item.quantity
                                    ).toFixed(2)}{' '}
                                    {currency}
                                  </span>
                                </div>
                              )
                            )}
                          </div>
                        </div>
                      )}

                    {callCenterPastOrders.length > 0 && (
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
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
                        className="flex-1 py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                            className="py-2.5 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] font-bold text-xs flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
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
                  <div className="rounded-2xl border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 bg-[var(--md-sys-color-secondary-container)]/50 dark:bg-[var(--md-sys-color-secondary-container)]/30 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                        رقم متصل جديد غير مسجل (<span className="font-mono tabular-nums">{callCenterCleanPhone}</span>) — التوجيه إلى ({dispatchTargetBranch})
                      </div>
                      <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                        يمكنك تسجيل بياناته وعنوانه الآن أو فتح فاتورة دليفري مباشرة وسيحفظه النظام تلقائياً
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleOpenAddCustomerModal(callCenterCleanPhone)
                      }
                      className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
          businessType={businessType}
          salonGenderMode={salonGenderMode}
          currentBranchName={activeBranch?.name}
          onRequireActivatedLicense={onRequireActivatedLicense}
        />
      )}

      {/* Add / Edit Delivery Customer Modal */}
      <ModalShell
        isOpen={isCustomerModalOpen}
        onClose={() => setIsCustomerModalOpen(false)}
        title={
          editingCustomer
            ? `تعديل بيانات العميل: ${editingCustomer.name}`
            : 'إضافة عميل دليفري جديد لقاعدة البيانات'
        }
        subtitle="بيانات التوصيل والعنوان الدقيق ورسوم المنطقة"
        icon={<Users className="h-4 w-4" />}
        maxWidthClass="max-w-lg"
      >
        <form
          onSubmit={handleSaveCustomerSubmit}
          className="space-y-3 text-xs"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                اسم العميل *
              </label>
              <input
                type="text"
                required
                value={custName}
                onChange={(e) => setCustName(e.target.value)}
                placeholder="مثال: م/ شريف عثمان"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                رقم الموبايل الأساسي *
              </label>
              <input
                type="tel"
                required
                value={custPhone}
                onChange={(e) => setCustPhone(e.target.value)}
                placeholder="01XXXXXXXXX"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                رقم موبايل بديل
              </label>
              <input
                type="tel"
                value={custAltPhone}
                onChange={(e) => setCustAltPhone(e.target.value)}
                placeholder="اختياري"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                المنطقة / الحي
              </label>
              <input
                type="text"
                value={custZone}
                onChange={(e) => setCustZone(e.target.value)}
                placeholder="مثال: المعادي - دجلة"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                رسوم التوصيل الثابتة ({currency})
              </label>
              <input
                type="number"
                min="0"
                value={custFee}
                onChange={(e) => setCustFee(Number(e.target.value))}
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
              العنوان التفصيلي بالكامل *
            </label>
            <input
              type="text"
              required
              value={custAddress}
              onChange={(e) => setCustAddress(e.target.value)}
              placeholder="اسم الشارع، رقم العمارة، الدور، الشقة..."
              className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                العمارة / الدور / الشقة
              </label>
              <input
                type="text"
                value={custBuildingFloor}
                onChange={(e) => setCustBuildingFloor(e.target.value)}
                placeholder="مثال: عمارة 14 - الدور 3 - شقة 6"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                علامة مميزة بجوار العميل
              </label>
              <input
                type="text"
                value={custLandmark}
                onChange={(e) => setCustLandmark(e.target.value)}
                placeholder="مثال: بجوار المدرسة الأمريكية"
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
              ملاحظات وتفضيلات العميل (تظهر للكاشير تلقائياً)
            </label>
            <input
              type="text"
              value={custNotes}
              onChange={(e) => setCustNotes(e.target.value)}
              placeholder="مثال: يفضل البن التركي محوج زيادة هيل..."
              className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="pt-3 border-t border-[var(--md-sys-color-outline-variant)] flex gap-2">
            <button
              type="button"
              onClick={() => setIsCustomerModalOpen(false)}
              className="flex-1 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              حفظ بيانات العميل
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Driver Settlement Modal */}
      <ModalShell
        isOpen={Boolean(settlementDriver)}
        onClose={() => setSettlementDriver(null)}
        title="كشف تسوية عهدة طيار دليفري"
        subtitle="مراجعة المتحصلات النقدية وخصم عمولة التوصيل المستحقة"
        icon={<Receipt className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
        maxWidthClass="max-w-sm"
      >
        {settlementDriver && (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] p-4 font-mono tabular-nums text-xs space-y-2 border border-dashed border-[var(--md-sys-color-outline)]">
              <div className="text-center pb-2 border-b border-dashed border-[var(--md-sys-color-outline-variant)] space-y-0.5">
                <div className="font-sans font-bold text-sm">
                  منظومة حِسبة — إدارة الدليفري
                </div>
                <div className="font-sans text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                  كشف تصفية حساب طيار دليفري اليومي
                </div>
                <div className="text-[11px] font-semibold">
                  {new Date().toLocaleDateString('ar-EG')}
                </div>
              </div>

              <div className="space-y-1 text-[11px] pb-2 border-b border-dashed border-[var(--md-sys-color-outline-variant)] font-sans">
                <div className="flex justify-between">
                  <span className="text-[var(--md-sys-color-on-surface-variant)]">اسم الكابتن:</span>
                  <span className="font-bold text-[var(--md-sys-color-on-surface)]">{settlementDriver.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--md-sys-color-on-surface-variant)]">رقم الهاتف:</span>
                  <span className="font-mono tabular-nums">{settlementDriver.phone}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--md-sys-color-on-surface-variant)]">المركبة:</span>
                  <span>{settlementDriver.vehicle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--md-sys-color-on-surface-variant)]">عدد الأوردرات المسلّمة:</span>
                  <span className="font-mono tabular-nums font-bold">
                    {settlementDriver.completedOrdersToday} طلبات
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs py-1">
                <div className="flex justify-between">
                  <span className="font-sans">(+) إجمالي كاش الزباين:</span>
                  <span className="font-bold">
                    {settlementDriver.totalCollectedCashToday.toFixed(2)} {currency}
                  </span>
                </div>
                <div className="flex justify-between text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                  <span className="font-sans">(-) عمولة الكابتن المستحقة:</span>
                  <span className="font-bold">
                    -{settlementDriver.earnedCommissionToday.toFixed(2)} {currency}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-2 border-t border-[var(--md-sys-color-outline)]">
                  <span className="font-sans">الصافي المورد لدرج الكاشير:</span>
                  <span>
                    {settlementDriver.storeDueAmountToday.toFixed(2)} {currency}
                  </span>
                </div>
              </div>

              <div className="text-center font-sans text-[10px] text-[var(--md-sys-color-on-surface-variant)] pt-2 border-t border-dashed border-[var(--md-sys-color-outline-variant)]">
                تمت مراجعة النقدية واستلام المبلغ في درج الكاشير بنجاح.
              </div>
            </div>

            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={() => setSettlementDriver(null)}
                className="flex-1 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmSettlement}
                className="flex-1 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                تأكيد الاستلام والتسوية
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Add New Driver Modal */}
      <ModalShell
        isOpen={isAddDriverOpen}
        onClose={() => setIsAddDriverOpen(false)}
        title="تسجيل كابتن دليفري جديد وتحديد عمولته"
        subtitle="بيانات المركبة، رقم الاتصال، وسياسة حساب عمولة التوصيل"
        icon={<Bike className="h-4 w-4" />}
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={handleAddDriverSubmit}
          className="space-y-3.5 text-xs"
        >
          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
              اسم الكابتن
            </label>
            <input
              type="text"
              required
              placeholder="مثال: أحمد عبد الله"
              value={driverName}
              onChange={(e) => setDriverName(e.target.value)}
              className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
                رقم الهاتف
              </label>
              <input
                type="tel"
                required
                placeholder="010XXXXXXXX"
                value={driverPhone}
                onChange={(e) => setDriverPhone(e.target.value)}
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-xs focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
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
                className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)] cursor-pointer"
              >
                <option value="موتوسيكل">موتوسيكل</option>
                <option value="سكوتر">سكوتر</option>
                <option value="عجلة">عجلة</option>
                <option value="سيارة">سيارة</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[var(--md-sys-color-on-surface)] font-semibold mb-1">
              رقم اللوحة (اختياري)
            </label>
            <input
              type="text"
              placeholder="مثال: أ ب ج 1234"
              value={licensePlate}
              onChange={(e) => setLicensePlate(e.target.value)}
              className="w-full rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 py-2 text-[var(--md-sys-color-on-surface)] text-xs focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            />
          </div>

          <div className="space-y-2 p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
            <label className="block text-[var(--md-sys-color-on-surface)] font-semibold">
              طريقة حساب عمولة المشوار للكابتن:
            </label>

            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="commissionType"
                  checked={commissionType === 'fixed_per_order'}
                  onChange={() => setCommissionType('fixed_per_order')}
                  className="accent-[var(--md-sys-color-primary)]"
                />
                <span className="text-[var(--md-sys-color-on-surface)] font-medium">
                  مبلغ ثابت عن كل مشوار (Fixed {currency})
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="commissionType"
                  checked={commissionType === 'percent_of_fee'}
                  onChange={() => setCommissionType('percent_of_fee')}
                  className="accent-[var(--md-sys-color-primary)]"
                />
                <span className="text-[var(--md-sys-color-on-surface)] font-medium">
                  نسبة مئوية % من رسوم التوصيل
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="commissionType"
                  checked={commissionType === 'fixed_salary'}
                  onChange={() => setCommissionType('fixed_salary')}
                  className="accent-[var(--md-sys-color-primary)]"
                />
                <span className="text-[var(--md-sys-color-on-surface)] font-medium">
                  مرتب شهري ثابت (0 عمولة - الرسوم كاملة للمحل)
                </span>
              </label>
            </div>

            {commissionType === 'fixed_per_order' && (
              <div className="pt-2 flex items-center gap-2">
                <span className="text-[var(--md-sys-color-on-surface-variant)]">قيمة عمولة المشوار:</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={commissionValue}
                  onChange={(e) =>
                    setCommissionValue(Number(e.target.value))
                  }
                  className="w-24 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2 py-1 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-center focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <span className="text-[var(--md-sys-color-on-surface-variant)]">{currency}</span>
              </div>
            )}

            {commissionType === 'percent_of_fee' && (
              <div className="pt-2 flex items-center gap-2">
                <span className="text-[var(--md-sys-color-on-surface-variant)]">نسبة الكابتن:</span>
                <input
                  type="number"
                  min="1"
                  max="100"
                  step="5"
                  value={commissionValue}
                  onChange={(e) =>
                    setCommissionValue(Number(e.target.value))
                  }
                  className="w-20 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-2 py-1 text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-center focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <span className="text-[var(--md-sys-color-on-surface-variant)]">% من رسوم التوصيل</span>
              </div>
            )}
          </div>

          <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex gap-2">
            <button
              type="button"
              onClick={() => setIsAddDriverOpen(false)}
              className="flex-1 py-2.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="submit"
              className="flex-1 py-2.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              حفظ الكابتن
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
};
