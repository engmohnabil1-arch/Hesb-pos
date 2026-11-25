import React, { useState } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  CheckCircle,
  Clock,
  Printer,
  Utensils,
  Bike,
  Store,
  ShoppingCart,
  Package,
  BarChart3,
  Building2,
  Truck,
  Wallet,
  Users,
  Shield,
  Award,
  AlertTriangle,
  ChevronLeft,
  FileCheck2,
  Search,
  X,
  MessageCircle,
  Lightbulb,
  Zap,
  Flame,
  Snowflake,
  Coins,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  FileText,
  Banknote,
  CreditCard,
  Smartphone,
  Check,
  Plus,
} from 'lucide-react';
import { analyzeBusinessAdvisor } from '../utils/businessAdvisorEngine';
import { normalizeLang } from '../utils/i18n';
import {
  Order,
  Product,
  Expense,
  Currency,
  Dialect,
  ActiveTab,
  BusinessActivityMode,
  ShiftZReport,
  StoreRealtimeFeedState,
  getCartItemUnitPrice,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { getActivityThemeConfig } from './AppLogo';
import { ExecutiveFinancialCharts } from './ExecutiveFinancialCharts';
import { LiveOwnerMonitorBanner } from './LiveOwnerMonitorBanner';

interface DashboardViewProps {
  orders: Order[];
  products: Product[];
  expenses?: Expense[];
  zReports?: ShiftZReport[];
  currency: Currency;
  dialect: Dialect;
  cashierName?: string;
  branchName?: string;
  storeName?: string;
  onSaveStoreName?: (newName: string) => void;
  openingFloat?: number;
  /** ساعة فتح المحل (24h) — من إعدادات الوردية */
  shiftOpenHour?: number;
  /** ساعة إقفال المحل (24h) — من إعدادات الوردية */
  shiftCloseHour?: number;
  businessType?: BusinessActivityMode;
  onNavigateTab: (tab: ActiveTab) => void;
  onViewOrderReceipt: (order: Order) => void;
  onOpenShiftClosing?: () => void;
  onOpenQrMenuModal?: (tab?: 'qr_menu' | 'customer_preview' | 'whatsapp_owner') => void;
  isCloudConnected?: boolean;
  isOnline?: boolean;
  isSyncingCloud?: boolean;
  storeCloudCode?: string;
  pendingOutboxCount?: number;
  liveFeedState?: StoreRealtimeFeedState | null;
  onSyncNow?: () => void;
  onOpenCloudModal?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  orders,
  products,
  expenses = [],
  zReports = [],
  currency,
  dialect,
  branchName = 'الفرع الرئيسي',
  storeName = '',
  cashierName,
  onSaveStoreName,
  openingFloat = 1500,
  shiftOpenHour = 9,
  shiftCloseHour = 23,
  businessType = 'restaurant_cafe',
  onNavigateTab,
  onViewOrderReceipt,
  onOpenShiftClosing,
  onOpenQrMenuModal,
  isCloudConnected = false,
  isOnline = true,
  isSyncingCloud = false,
  storeCloudCode = 'BRANCH-MAIN-01',
  pendingOutboxCount = 0,
  liveFeedState = null,
  onSyncNow,
  onOpenCloudModal,
}) => {
  const isEn = normalizeLang(dialect) === 'en';
  const [dashTab, setDashTab] = useState<
    'zreports' | 'top_items' | 'menu_matrix' | 'orders' | 'hours' | 'advisor'
  >('zreports');
  const advisorReport = analyzeBusinessAdvisor(products, orders);
  const [selectedZReport, setSelectedZReport] = useState<ShiftZReport | null>(null);
  const [matrixFilter, setMatrixFilter] = useState<
    'all' | 'stars' | 'plowhorses' | 'puzzles' | 'dogs'
  >('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [draftStoreName, setDraftStoreName] = useState<string>(storeName || '');
  const [storeNameSavedToast, setStoreNameSavedToast] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  React.useEffect(() => {
    if (storeName !== undefined) {
      setDraftStoreName(storeName);
    }
  }, [storeName]);

  const currentActivity = getActivityThemeConfig(businessType);
  const isFashion = businessType === 'retail_fashion';
  const isSupermarket = businessType === 'supermarket';
  const isProduce = businessType === 'produce_market';
  const isSalon = businessType === 'beauty_salon';
  const isGym = businessType === 'gym_fitness';
  const isElectrical = businessType === 'electrical_hardware';
  const isBookstore = businessType === 'bookstore_stationary';
  const isPerfumery = businessType === 'perfumery';
  const isCoffeeMill = businessType === 'coffee_mill_only';
  const isCafe = businessType === 'cafe_only';
  const showTablesAndKds =
    businessType === 'restaurant_cafe' ||
    businessType === 'cafe_only' ||
    businessType === 'both';

  const completedOrders = orders.filter((o) => o.status === 'completed');
  const refundedOrders = orders.filter((o) => o.status === 'refunded');

  const totalRevenue = completedOrders.reduce((sum, o) => sum + o.total, 0);
  const totalTaxCollected = completedOrders.reduce((sum, o) => sum + (o.taxAmount || 0), 0);
  const totalDeliveryFees = completedOrders.reduce(
    (sum, o) => sum + (o.deliveryDetails?.deliveryFee || 0),
    0
  );
  const netRevenueExTaxAndDelivery = Math.max(
    0,
    totalRevenue - totalTaxCollected - totalDeliveryFees
  );
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  const totalCOGS = completedOrders.reduce((sum, o) => {
    return (
      sum +
      o.items.reduce((itemSum, item) => itemSum + item.product.cost * item.quantity, 0)
    );
  }, 0);

  const grossProfit = netRevenueExTaxAndDelivery - totalCOGS;
  const netProfit = grossProfit - totalExpenses;
  const avgOrderValue =
    completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0;
  const profitMarginPct =
    netRevenueExTaxAndDelivery > 0
      ? Math.max(0, (grossProfit / netRevenueExTaxAndDelivery) * 100)
      : 0;
  const lowStockItems = products.filter((p) => p.stock <= p.lowStockThreshold);

  // ===== DAILY BRIEFING (ملخص يوم المالك في نظرة واحدة) =====
  const nowDate = new Date();
  const todayKey = nowDate.toDateString();

  const resolveOrderDate = (order: Order): Date | null => {
    if (order.createdAtIso) {
      const d = new Date(order.createdAtIso);
      if (!isNaN(d.getTime())) return d;
    }
    const raw = order.timestamp || '';
    if (raw.includes('اليوم')) return new Date();
    if (raw.includes('أمس') || raw.includes('امس')) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      return y;
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
      const d = new Date(raw);
      if (!isNaN(d.getTime())) return d;
    }
    // If timestamp is like "02:30 م", it was created during the active browser session today
    if (raw.includes('ص') || raw.includes('م') || raw.includes(':')) {
      return new Date();
    }
    return null;
  };

  const isSameDay = (raw?: string) => {
    if (!raw) return false;
    if (raw.includes('اليوم')) return true;
    const parsed = new Date(raw);
    return !isNaN(parsed.getTime()) && parsed.toDateString() === todayKey;
  };

  const todayOrders = completedOrders.filter((o) => {
    const d = resolveOrderDate(o);
    return d ? d.toDateString() === todayKey : false;
  });
  const todayRevenue = todayOrders.reduce((s, o) => s + o.total, 0);
  const todayTicketValue = todayOrders.length > 0 ? todayRevenue / todayOrders.length : 0;
  const todayCashCollected = todayOrders.reduce((s, o) => {
    if (o.paymentMethod === 'cash') return s + o.total;
    if (o.paymentMethod === 'split') return s + (o.splitCashAmount ?? o.total / 2);
    if (o.paymentMethod === 'credit') return s + (o.paidAmount ?? 0);
    return s;
  }, 0);
  const todayExpensesTotal = expenses
    .filter((e) => isSameDay(e.date))
    .reduce((s, e) => s + e.amount, 0);
  const expectedDrawerCash = openingFloat + todayCashCollected - todayExpensesTotal;
  const creditOutstanding = orders.reduce((s, o) => {
    if (o.paymentMethod !== 'credit' || o.status !== 'completed') return s;
    return s + Math.max(0, o.total - (o.paidAmount ?? 0));
  }, 0);
  const outOfStockCount = products.filter((p) => p.stock <= 0).length;
  const nowHour = nowDate.getHours();

  // ===== مقارنة بمبيعات امبارح (لنفس الساعة) + توقع إجمالي اليوم =====
  const yesterdayDate = new Date(nowDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = yesterdayDate.toDateString();

  const yesterdayOrders = completedOrders.filter((o) => {
    const d = resolveOrderDate(o);
    return d ? d.toDateString() === yesterdayKey : false;
  });
  const yesterdayRevenue = yesterdayOrders.reduce((s, o) => s + o.total, 0);
  const yesterdaySameTimeRevenue = yesterdayOrders
    .filter((o) => {
      const d = resolveOrderDate(o);
      return d !== null && !isNaN(d.getTime()) && d.getHours() <= nowHour;
    })
    .reduce((s, o) => s + o.total, 0);
  const compareBase = yesterdaySameTimeRevenue > 0 ? yesterdaySameTimeRevenue : yesterdayRevenue;
  const hasComparison = compareBase > 0;
  const growthPct = hasComparison ? ((todayRevenue - compareBase) / compareBase) * 100 : 0;

  // توقع الإقفال: مزيج 65% سرعة بيع اليوم + 35% متوسط آخر 7 أيام (لنفس الساعة)
  // ساعات التشغيل بتيجي من إعدادات الوردية (شاشة الصلاحيات) — ولو الإعداد غلط نرجع للافتراضي
  const hasValidShiftHours =
    Number.isFinite(shiftOpenHour) &&
    Number.isFinite(shiftCloseHour) &&
    shiftOpenHour >= 0 &&
    shiftOpenHour <= 23 &&
    shiftCloseHour > shiftOpenHour &&
    shiftCloseHour <= 24;
  const OPEN_HOUR = hasValidShiftHours ? shiftOpenHour : 9;
  const CLOSE_HOUR = hasValidShiftHours ? shiftCloseHour : 23;
  const hourNow = nowHour + nowDate.getMinutes() / 60;
  const elapsedHours = Math.min(CLOSE_HOUR - OPEN_HOUR, Math.max(1, hourNow - OPEN_HOUR));
  const remainingHours = Math.max(0, CLOSE_HOUR - hourNow);
  const todayRatePerHour = todayRevenue / elapsedHours;

  const last7DayKeys: string[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date(nowDate);
    d.setDate(d.getDate() - i);
    last7DayKeys.push(d.toDateString());
  }
  const weekSameTimeByDay = new Map<string, number>();
  const weekFullByDay = new Map<string, number>();
  completedOrders.forEach((o) => {
    const d = resolveOrderDate(o);
    if (!d || isNaN(d.getTime())) return;
    const key = d.toDateString();
    if (!last7DayKeys.includes(key)) return;
    weekFullByDay.set(key, (weekFullByDay.get(key) ?? 0) + o.total);
    if (d.getHours() <= nowHour) {
      weekSameTimeByDay.set(key, (weekSameTimeByDay.get(key) ?? 0) + o.total);
    }
  });
  const activeWeekDays = last7DayKeys.filter((k) => (weekFullByDay.get(k) ?? 0) > 0);
  const weekAvgSameTimeRevenue =
    activeWeekDays.length > 0
      ? activeWeekDays.reduce((sum, k) => sum + (weekSameTimeByDay.get(k) ?? 0), 0) /
        activeWeekDays.length
      : 0;
  const weekAvgFullDayRevenue =
    activeWeekDays.length > 0
      ? activeWeekDays.reduce((sum, k) => sum + (weekFullByDay.get(k) ?? 0), 0) /
        activeWeekDays.length
      : 0;
  const weekRatePerHour = activeWeekDays.length > 0 ? weekAvgSameTimeRevenue / elapsedHours : 0;
  // محتاجين يومين على الأقل بتاريخ فعلي عشان متوسط الأسبوع يبقى ذو معنى
  const hasWeekBaseline = activeWeekDays.length >= 2;
  const todayWeight = hasWeekBaseline ? 0.65 : 1;
  const weekWeight = hasWeekBaseline ? 0.35 : 0;
  const blendedRatePerHour = todayRatePerHour * todayWeight + weekRatePerHour * weekWeight;
  const projectedFullDay = blendedRatePerHour * (CLOSE_HOUR - OPEN_HOUR);

  const dayGreeting = nowHour < 12 ? 'صباح الخير' : nowHour < 17 ? 'طاب يومك' : 'مساء الخير';

  // Order Channels Breakdown
  const dineInOrders = completedOrders.filter((o) => o.orderType === 'dine_in');
  const takeawayOrders = completedOrders.filter(
    (o) => !o.orderType || o.orderType === 'takeaway'
  );
  const deliveryOrders = completedOrders.filter((o) => o.orderType === 'delivery');

  const dineInTotal = dineInOrders.reduce((s, o) => s + o.total, 0);
  const takeawayTotal = takeawayOrders.reduce((s, o) => s + o.total, 0);
  const deliveryTotal = deliveryOrders.reduce((s, o) => s + o.total, 0);

  const safeRev = Math.max(1, totalRevenue);
  const dineInPct = Math.round((dineInTotal / safeRev) * 100);
  const takeawayPct = Math.round((takeawayTotal / safeRev) * 100);
  const deliveryPct = Math.round((deliveryTotal / safeRev) * 100);

  // Cash vs Digital Wallet Breakdown
  const cashCollected = completedOrders.reduce((s, o) => {
    if (o.paymentMethod === 'cash') return s + o.total;
    if (o.paymentMethod === 'split') return s + (o.splitCashAmount ?? o.total / 2);
    if (o.paymentMethod === 'credit') return s + (o.paidAmount ?? 0);
    return s;
  }, 0);
  const digitalCollected = completedOrders.reduce((s, o) => {
    if (o.paymentMethod === 'split') return s + (o.splitCardAmount ?? o.total / 2);
    if (o.paymentMethod !== 'cash' && o.paymentMethod !== 'credit') return s + o.total;
    return s;
  }, 0);

  // Top Selling Products Aggregation
  const productSalesMap = new Map<
    string,
    { product: Product; qtySold: number; revenue: number; profit: number }
  >();
  completedOrders.forEach((order) => {
    order.items.forEach((item) => {
      const existing = productSalesMap.get(item.product.id);
      const unitPrice = getCartItemUnitPrice(item);
      const lineRev = unitPrice * item.quantity;
      const lineProfit = (unitPrice - item.product.cost) * item.quantity;
      if (existing) {
        existing.qtySold += item.quantity;
        existing.revenue += lineRev;
        existing.profit += lineProfit;
      } else {
        productSalesMap.set(item.product.id, {
          product: item.product,
          qtySold: item.quantity,
          revenue: lineRev,
          profit: lineProfit,
        });
      }
    });
  });

  const topSellingItems = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 8);

  // =========================================================================
  // MENU ENGINEERING MATRIX (BCG MATRIX: Stars, Plowhorses, Puzzles, Dogs)
  // =========================================================================
  const rawMenuEngineering = products.map((p) => {
    const recorded = productSalesMap.get(p.id);
    const qtySold = recorded?.qtySold ?? 0;
    const unitProfit = Math.max(0, p.price - p.cost);
    const marginPct = p.price > 0 ? Math.round((unitProfit / p.price) * 100) : 0;
    const totalItemProfit = Number((unitProfit * qtySold).toFixed(2));
    return {
      product: p,
      qtySold,
      unitProfit,
      marginPct,
      totalItemProfit,
    };
  });

  const avgMenuQty =
    rawMenuEngineering.length > 0 && completedOrders.length > 0
      ? rawMenuEngineering.reduce((s, i) => s + i.qtySold, 0) / rawMenuEngineering.length
      : 0;
  const avgMenuMargin =
    rawMenuEngineering.length > 0
      ? rawMenuEngineering.reduce((s, i) => s + i.marginPct, 0) / rawMenuEngineering.length
      : 0;

  const menuMatrixItems = rawMenuEngineering.map((item) => {
    const highPop = item.qtySold >= avgMenuQty;
    const highProfit = item.marginPct >= avgMenuMargin;
    const quadrant: 'stars' | 'plowhorses' | 'puzzles' | 'dogs' =
      highPop && highProfit
        ? 'stars'
        : highPop && !highProfit
        ? 'plowhorses'
        : !highPop && highProfit
        ? 'puzzles'
        : 'dogs';

    const metaMap = {
      stars: {
        label: 'نجم ذهبي (Star)',
        colorClass: 'text-emerald-700',
        action: 'حافظ على الجودة وثبّت الصنف في صدارة المنيو',
      },
      plowhorses: {
        label: 'مبيعات عالية (Plowhorse)',
        colorClass: 'text-sky-700',
        action: 'مبيعاته عالية وربحه أقل — راجع السعر أو تكلفة المكونات',
      },
      puzzles: {
        label: 'ربحية عالية (Puzzle)',
        colorClass: 'text-amber-700',
        action: 'ربحيته ممتازة ومبيعاته محدودة — أدخله في عروض الكومبو',
      },
      dogs: {
        label: 'صنف راكد (Dog)',
        colorClass: 'text-rose-700',
        action: 'مبيعاته وربحيته منخفضة — يُنصح باستبداله لتقليل الهدر',
      },
    };

    return {
      ...item,
      quadrant,
      meta: metaMap[quadrant],
    };
  });

  const filteredMatrixItems =
    matrixFilter === 'all'
      ? menuMatrixItems
      : menuMatrixItems.filter((i) => i.quadrant === matrixFilter);

  const filteredRecentOrders = orders.filter((o) => {
    if (!orderSearch.trim()) return true;
    const q = orderSearch.trim().toLowerCase();
    return (
      o.orderNumber.toLowerCase().includes(q) ||
      (o.cashierName && o.cashierName.toLowerCase().includes(q)) ||
      o.items.some((i) => i.product.nameEg.toLowerCase().includes(q))
    );
  });

  // Peak Hours Data (Real Aggregation from Today's Completed Orders)
  const hourlySlots = [
    { hour: '9 ص', startH: 9, endH: 11 },
    { hour: '11 ص', startH: 11, endH: 13 },
    { hour: '1 م', startH: 13, endH: 15 },
    { hour: '3 م', startH: 15, endH: 17 },
    { hour: '5 م', startH: 17, endH: 19 },
    { hour: '7 م', startH: 19, endH: 21 },
    { hour: '9 م', startH: 21, endH: 23 },
    { hour: '11 م', startH: 23, endH: 25 },
  ];
  const hourlySales = hourlySlots.map((slot, slotIdx) => {
    let amount = 0;
    let ordersCount = 0;
    todayOrders.forEach((o) => {
      const ts = o.timestamp || '';
      const matchH = ts.match(/(\d+):/);
      let ordHour: number | null = null;
      if (matchH) {
        ordHour = parseInt(matchH[1], 10);
        const isPM = ts.includes('م') || ts.includes('PM');
        const isAM = ts.includes('ص') || ts.includes('AM');
        if (isPM && ordHour < 12) ordHour += 12;
        if (isAM && ordHour === 12) ordHour = 0;
      } else {
        const resolved = resolveOrderDate(o);
        if (resolved) ordHour = resolved.getHours();
      }
      if (
        ordHour !== null &&
        ((ordHour >= slot.startH && ordHour < slot.endH) || (ordHour < 9 && slotIdx === 0))
      ) {
        amount += o.total;
        ordersCount += 1;
      }
    });
    return { hour: slot.hour, amount: Math.round(amount), ordersCount };
  });
  const maxSalesHour = Math.max(1, ...hourlySales.map((h) => h.amount));

  const erpModulesList = [
    {
      id: 'pos' as ActiveTab,
      title: 'نقطة البيع المباشرة (POS)',
      sub: 'إصدار الفواتير والباركود والمرتجعات',
      icon: ShoppingCart,
      stat: `${completedOrders.length} فاتورة`,
    },
    {
      id: 'inventory' as ActiveTab,
      title: 'الأصناف والمخزون والباركود',
      sub: 'كارت الصنف، الجرد، وإدارة الكميات',
      icon: Package,
      stat: `${products.length} صنف`,
    },
    {
      id: 'expenses' as ActiveTab,
      title: 'المصروفات والخزينة',
      sub: 'سندات الصرف وأرصدة الخزائن والبنوك',
      icon: Wallet,
      stat: formatCurrency(totalExpenses, currency, dialect),
    },
    {
      id: 'suppliers' as ActiveTab,
      title: 'الموردين والمشتريات',
      sub: 'أذون الإضافة المخزنية وكشوف حساب الموردين',
      icon: Truck,
      stat: 'توريد بضاعة',
    },
    {
      id: 'wholesale' as ActiveTab,
      title: 'حسابات العملاء والآجل',
      sub: 'مديونيات العملاء والتحصيل وكشوف الحساب',
      icon: Building2,
      stat: 'كشف حساب',
    },
    {
      id: 'staff' as ActiveTab,
      title: 'شؤون الموظفين والرواتب',
      sub: 'الحضور والانصراف والعمولات وصرف المرتبات',
      icon: Users,
      stat: 'إدارة الفريق',
    },
    {
      id: 'reports' as ActiveTab,
      title: 'التقارير المالية وسجل الرقابة',
      sub: 'قائمة الدخل وتقارير الورديات والضرائب',
      icon: BarChart3,
      stat: 'تحليل شامل',
    },
    {
      id: 'permissions' as ActiveTab,
      title: 'الإعدادات والصلاحيات',
      sub: 'إعدادات الطابعات والفروع وصلاحيات المستخدمين',
      icon: Shield,
      stat: 'إعدادات',
    },
  ];

  const todayIsoKey = new Date().toISOString().slice(0, 10);
  const liveTodaySummary =
    liveFeedState?.dailySummaries.find((s) => s.dateKey === todayIsoKey) ||
    liveFeedState?.dailySummaries[0] ||
    null;

  return (
    <div className="space-y-5 pb-16">
      <LiveOwnerMonitorBanner
        isCloudConnected={isCloudConnected}
        isOnline={isOnline}
        isSyncingCloud={isSyncingCloud}
        storeCloudCode={storeCloudCode}
        lastEventAtIso={liveFeedState?.lastEventAtIso || null}
        pendingOutboxCount={pendingOutboxCount}
        liveDailySummary={liveTodaySummary}
        connectedDevices={liveFeedState?.connectedDevices || []}
        recentOrders={
          liveFeedState && liveFeedState.recentOrders.length > 0
            ? liveFeedState.recentOrders
            : orders
        }
        recentZReports={
          liveFeedState && liveFeedState.recentZReports.length > 0
            ? liveFeedState.recentZReports
            : zReports
        }
        recentAuditLogs={liveFeedState?.recentAuditLogs || []}
        currency={currency}
        dialect={dialect}
        onSyncNow={onSyncNow || (() => {})}
        onOpenCloudModal={onOpenCloudModal || (() => {})}
        onViewOrderReceipt={onViewOrderReceipt}
      />

      {/* =====================================================================
          ROW 0: OBSIDIAN EXECUTIVE HERO COCKPIT + DAYLIGHT PACE BAR
         ===================================================================== */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden shadow-xs">
        {/* Dominant Obsidian Carbon Hero Strip */}
        <div className="bg-[#0B0F14] text-white p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap text-xs text-slate-400">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--hesba-accent-on-dark, #34D399)' }}
                >
                  {currentActivity.titleAr}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-semibold text-white">
                  {draftStoreName.trim() || storeName || branchName}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span>
                  {new Date().toLocaleDateString('ar-EG', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </span>
              </div>
              {(() => {
                const cleanCashier = (cashierName || '').trim();
                const firstToken = cleanCashier.split(/\s+/)[0] || '';
                const isGenericRoleTitle =
                  !cleanCashier ||
                  cleanCashier.startsWith('الإدارة') ||
                  cleanCashier.startsWith('مالك') ||
                  cleanCashier.startsWith('مدير النظام') ||
                  firstToken === 'مالك' ||
                  firstToken === 'الإدارة';
                return (
                  <h2 className="text-lg sm:text-2xl font-bold text-white tracking-tight flex items-center gap-2 flex-wrap">
                    <span>{dayGreeting}</span>
                    {!isGenericRoleTitle && firstToken && (
                      <span style={{ color: 'var(--hesba-accent-on-dark, #34D399)' }}>
                        يا {firstToken}
                      </span>
                    )}
                    <span className="text-slate-500 font-medium text-base sm:text-lg">— لوحة المتابعة الفورية</span>
                  </h2>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('pos')}
                className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-100 px-4 py-2.5 text-xs font-bold text-[#0B0F14] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingCart
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--hesba-accent, #059669)' }}
                />
                <span>فتح نقطة البيع (POS)</span>
              </button>
              {onOpenShiftClosing && (
                <button
                  type="button"
                  onClick={onOpenShiftClosing}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs font-bold text-[#0B0F14] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileCheck2 className="h-4 w-4 shrink-0" />
                  <span>تقفيل الوردية وتقرير Z</span>
                </button>
              )}
              {onOpenQrMenuModal && (
                <button
                  type="button"
                  onClick={() => onOpenQrMenuModal('whatsapp_owner')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#131A22] border border-white/10 hover:bg-[#1C2632] px-3.5 py-2.5 text-xs font-semibold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="إرسال ملخص الوردية لواتساب المالك"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-400" />
                  <span className="hidden sm:inline">واتساب المالك</span>
                </button>
              )}
            </div>
          </div>

          {/* 5-Metric Executive Ledger inside Obsidian Surface (Hairline Dividers) */}
          <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
            {/* Vital 1: Today's Sales */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>مبيعات اليوم</span>
                <Coins className="h-4 w-4 text-emerald-400 shrink-0" />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-white tabular-nums tracking-tight">
                {formatCurrency(todayRevenue, currency, dialect)}
              </div>
              <div className="text-[11px] text-slate-400">
                إجمالي فواتير اليوم المسددة
              </div>
            </div>

            {/* Vital 2: Expected Drawer Cash */}
            <div className="space-y-1 lg:border-r lg:border-white/10 lg:pr-5">
              <div className="flex items-center justify-between text-xs font-medium text-emerald-300">
                <span>المتوقع بالدرج الآن</span>
                <Wallet className="h-4 w-4 text-emerald-400 shrink-0" />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-400 tabular-nums tracking-tight">
                {formatCurrency(expectedDrawerCash, currency, dialect)}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums truncate">
                عهدة {formatCurrency(openingFloat, currency, dialect)} + كاش − مصروفات
              </div>
            </div>

            {/* Vital 3: Invoices Count */}
            <div className="space-y-1 lg:border-r lg:border-white/10 lg:pr-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>عدد الفواتير</span>
                <ShoppingBag className="h-4 w-4 text-slate-400 shrink-0" />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-white tabular-nums tracking-tight">
                {todayOrders.length}
              </div>
              <div className="text-[11px] text-slate-400">
                طلبات منفذة بنجاح
              </div>
            </div>

            {/* Vital 4: Avg Ticket */}
            <div className="space-y-1 lg:border-r lg:border-white/10 lg:pr-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>متوسط الفاتورة</span>
                <Activity className="h-4 w-4 text-slate-400 shrink-0" />
              </div>
              <div className="text-xl sm:text-2xl font-bold font-mono text-white tabular-nums tracking-tight">
                {formatCurrency(todayTicketValue, currency, dialect)}
              </div>
              <div className="text-[11px] text-slate-400">
                معدل إنفاق العميل للطلب
              </div>
            </div>

            {/* Vital 5: Outstanding Credit */}
            <div className="space-y-1 col-span-2 lg:col-span-1 lg:border-r lg:border-white/10 lg:pr-5">
              <div className="flex items-center justify-between text-xs font-medium text-slate-400">
                <span>آجل مستحق بالذمة</span>
                <Clock className="h-4 w-4 text-amber-400 shrink-0" />
              </div>
              <div
                className={`text-xl sm:text-2xl font-bold font-mono tabular-nums tracking-tight ${
                  creditOutstanding > 0 ? 'text-amber-300' : 'text-white'
                }`}
              >
                {formatCurrency(creditOutstanding, currency, dialect)}
              </div>
              <div className="text-[11px] text-slate-400">
                مبالغ مؤجلة قيد التحصيل
              </div>
            </div>
          </div>
        </div>

        {/* Daylight Pacing & Store Identity Footer Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 bg-white border-b border-[#E4E4DF] divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[#E4E4DF]">
          <div
            className="px-5 py-3.5 flex items-center justify-between gap-3"
            title={
              hasComparison
                ? `إجمالي مبيعات أمس كاملة: ${formatCurrency(yesterdayRevenue, currency, dialect)}`
                : undefined
            }
          >
            <div>
              <div className="text-xs font-medium text-slate-500">
                مبيعات أمس لنفس الساعة ({nowHour}:00)
              </div>
              <div className="text-sm sm:text-base font-bold font-mono text-[#0B0F14] mt-0.5 tabular-nums">
                {hasComparison
                  ? formatCurrency(compareBase, currency, dialect)
                  : 'لا توجد بيانات مقارنة مسجلة لأمس'}
              </div>
            </div>
            {hasComparison && (
              <span
                className={`text-xs font-bold px-2.5 py-1 rounded-md border shrink-0 flex items-center gap-1 font-mono tabular-nums ${
                  growthPct >= 0
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {growthPct >= 0 ? (
                  <ArrowUpRight className="h-3.5 w-3.5" />
                ) : (
                  <ArrowDownRight className="h-3.5 w-3.5" />
                )}
                <span>{Math.abs(growthPct).toFixed(0)}%</span>
              </span>
            )}
          </div>

          <div
            className="px-5 py-3.5 flex items-center justify-between gap-3"
            title={
              hasWeekBaseline
                ? `متوسط إقفال آخر ${activeWeekDays.length} يوم: ${formatCurrency(
                    weekAvgFullDayRevenue,
                    currency,
                    dialect
                  )}`
                : 'يتطلب يومين على الأقل لتفعيل متوسط الأسبوع'
            }
          >
            <div>
              <div className="text-xs font-medium text-slate-500">
                التوقع التقديري لإقفال اليوم
              </div>
              <div className="text-sm sm:text-base font-bold font-mono text-emerald-700 mt-0.5 tabular-nums">
                {todayOrders.length === 0
                  ? 'في انتظار أول فاتورة'
                  : formatCurrency(projectedFullDay, currency, dialect)}
              </div>
            </div>
            {todayOrders.length > 0 && (
              <div className="text-right text-xs text-slate-500 font-mono tabular-nums">
                <span className="text-[#0B0F14] font-semibold">~{remainingHours.toFixed(1)} س</span> متبقية
              </div>
            )}
          </div>
        </div>

        {/* Store Name Quick Editor & Alerts Strip */}
        {(onSaveStoreName || lowStockItems.length > 0 || creditOutstanding > 0) && (
          <div className="px-5 py-3.5 bg-[#F9F9F7] flex flex-col gap-3">
            {onSaveStoreName && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label
                  htmlFor="dashboard-store-name-input"
                  className="text-xs font-semibold text-slate-700 flex items-center gap-1.5 shrink-0"
                >
                  <Store className="h-4 w-4 text-slate-500 shrink-0" />
                  <span>اسم المنشأة (الهيدر والفاتورة):</span>
                </label>
                <div className="flex items-center gap-2 flex-1">
                  <input
                    id="dashboard-store-name-input"
                    type="text"
                    value={draftStoreName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftStoreName(val);
                      onSaveStoreName(val);
                    }}
                    placeholder="اكتب اسم متجرك أو مطعمك هنا..."
                    className="flex-1 rounded-lg border border-[#E4E4DF] bg-white px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#0B0F14] placeholder-slate-400 focus:outline-none focus:border-emerald-600 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onSaveStoreName(draftStoreName.trim() || draftStoreName);
                      setStoreNameSavedToast(true);
                      setTimeout(() => setStoreNameSavedToast(false), 2500);
                    }}
                    className="rounded-lg bg-[#0B0F14] hover:bg-[#131A22] text-white font-semibold text-xs px-3.5 py-2 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CheckCircle className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>{storeNameSavedToast ? 'تم الحفظ' : 'حفظ الاسم'}</span>
                  </button>
                </div>
              </div>
            )}

            {(lowStockItems.length > 0 || creditOutstanding > 0) && (
              <div className="flex flex-wrap items-center gap-2.5">
                {lowStockItems.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('inventory')}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 hover:bg-amber-100/70 px-3 py-1.5 text-xs font-semibold text-amber-900 transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    <span>
                      {lowStockItems.length} صنف وصل حد الطلب (منهم {outOfStockCount} نافد) — مراجعة المخزون
                    </span>
                  </button>
                )}
                {creditOutstanding > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('reports')}
                    className="inline-flex items-center gap-2 rounded-lg bg-white border border-[#E4E4DF] hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                  >
                    <Wallet className="h-3.5 w-3.5 text-slate-600" />
                    <span>توجد مديونيات آجل غير محصلة — مراجعة الحسابات</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* =====================================================================
          ROW 1: UNIFIED 4-COLUMN EXECUTIVE LEDGER STRIP
         ===================================================================== */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x lg:divide-x-reverse divide-[#E4E4DF]">
        {/* KPI 1: Total Revenue */}
        <button
          type="button"
          onClick={() => onNavigateTab('reports')}
          className="text-right w-full p-5 hover:bg-[#F9F9F7] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 transition-colors flex flex-col justify-between gap-3 group"
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600 group-hover:text-[#0B0F14] transition-colors">
              صافي المبيعات التراكمي
            </span>
            <span className="font-mono font-medium text-slate-500 tabular-nums">
              {completedOrders.length} طلب
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-[#0B0F14] tabular-nums tracking-tight">
            {formatCurrency(totalRevenue, currency, dialect)}
          </div>
          <div className="w-full text-xs text-slate-500 flex items-center justify-between pt-2.5 border-t border-[#E4E4DF]">
            <span>متوسط الطلب:</span>
            <span className="font-mono font-semibold text-[#0B0F14] tabular-nums">
              {formatCurrency(avgOrderValue, currency, dialect)}
            </span>
          </div>
        </button>

        {/* KPI 2: Net Profit & Margin */}
        <button
          type="button"
          onClick={() => onNavigateTab('reports')}
          className="text-right w-full p-5 hover:bg-[#F9F9F7] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 transition-colors flex flex-col justify-between gap-3 group"
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600 group-hover:text-[#0B0F14] transition-colors">
              صافي الأرباح
            </span>
            <span className="font-mono font-semibold text-emerald-700 tabular-nums">
              {profitMarginPct.toFixed(0)}% هامش
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-700 tabular-nums tracking-tight">
            {formatCurrency(netProfit, currency, dialect)}
          </div>
          <div className="w-full text-xs text-slate-500 flex items-center justify-between pt-2.5 border-t border-[#E4E4DF]">
            <span>تكلفة البضاعة (COGS):</span>
            <span className="font-mono font-semibold text-[#0B0F14] tabular-nums">
              {formatCurrency(totalCOGS, currency, dialect)}
            </span>
          </div>
        </button>

        {/* KPI 3: Cash Drawer & Digital Liquidity */}
        <button
          type="button"
          onClick={() => onNavigateTab('expenses')}
          className="text-right w-full p-5 hover:bg-[#F9F9F7] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 transition-colors flex flex-col justify-between gap-3 group"
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600 group-hover:text-[#0B0F14] transition-colors">
              نقدية الدرج الفعلية
            </span>
            <span className="font-mono font-medium text-slate-500 tabular-nums">
              العهدة: {openingFloat}
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-[#0B0F14] tabular-nums tracking-tight">
            {formatCurrency(cashCollected + openingFloat, currency, dialect)}
          </div>
          <div className="w-full text-xs text-slate-500 flex items-center justify-between pt-2.5 border-t border-[#E4E4DF]">
            <span>البطاقات والإنستا باي:</span>
            <span className="font-mono font-semibold text-[#0B0F14] tabular-nums">
              {formatCurrency(digitalCollected, currency, dialect)}
            </span>
          </div>
        </button>

        {/* KPI 4: Inventory & Audit Status */}
        <button
          type="button"
          onClick={() => onNavigateTab('inventory')}
          className="text-right w-full p-5 hover:bg-[#F9F9F7] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-emerald-600 transition-colors flex flex-col justify-between gap-3 group"
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-600 group-hover:text-[#0B0F14] transition-colors">
              المخزون والرقابة
            </span>
            <span
              className={`font-mono font-semibold tabular-nums ${
                lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {lowStockItems.length > 0 ? `${lowStockItems.length} نواقص` : 'مكتمل'}
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-[#0B0F14] tabular-nums tracking-tight">
            {products.length} صنف مسجل
          </div>
          <div className="w-full text-xs text-slate-500 flex items-center justify-between pt-2.5 border-t border-[#E4E4DF]">
            <span>المرتجعات:</span>
            <span className="font-mono font-semibold text-rose-700 tabular-nums">
              {refundedOrders.length} فواتير
            </span>
          </div>
        </button>
      </div>

      {/* =====================================================================
          ROW 2: EXECUTIVE FINANCIAL CHARTS
         ===================================================================== */}
      <ExecutiveFinancialCharts
        orders={orders}
        expenses={expenses}
        products={products}
        currency={currency}
        dialect={dialect}
      />

      {/* =====================================================================
          ROW 2.5: VISUAL FINANCIAL FLOW PIPELINE
         ===================================================================== */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E4E4DF] px-5 sm:px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[#0B0F14] text-emerald-400 flex items-center justify-center shrink-0">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0B0F14]">
                مسار التدفق المالي وقائمة الدخل اللحظية
              </h3>
              <p className="text-xs text-slate-500">
                من إجمالي المبيعات وحتى صافي النقدية بعد خصم تكلفة الخامات والمصروفات التشغيلية
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold text-emerald-700 self-start sm:self-auto tabular-nums">
            كفاءة التشغيل: {totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0.0'}%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#E4E4DF]">
          {/* Step 1: Gross Sales */}
          <div className="p-5 flex flex-col justify-between gap-2 bg-white">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>١. إجمالي المبيعات</span>
              <span className="text-[#0B0F14] font-mono font-semibold tabular-nums">100%</span>
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono text-[#0B0F14] tabular-nums">
              {formatCurrency(totalRevenue, currency, dialect)}
            </div>
            <div className="text-[11px] text-slate-500">
              {completedOrders.length} فاتورة مدفوعة بالكامل
            </div>
          </div>

          {/* Step 2: Cost of Goods Sold */}
          <div className="p-5 flex flex-col justify-between gap-2 bg-white">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>٢. تكلفة البضاعة (COGS)</span>
              <span className="text-rose-700 font-mono font-semibold tabular-nums">
                {totalRevenue > 0 ? ((totalCOGS / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono text-rose-700 tabular-nums">
              -{formatCurrency(totalCOGS, currency, dialect)}
            </div>
            <div className="text-[11px] text-slate-500">
              تكلفة الخامات والمشتريات المباعة
            </div>
          </div>

          {/* Step 3: Operating Expenses */}
          <div className="p-5 flex flex-col justify-between gap-2 bg-white">
            <div className="flex items-center justify-between text-xs font-medium text-slate-600">
              <span>٣. المصروفات التشغيلية</span>
              <span className="text-amber-700 font-mono font-semibold tabular-nums">
                {totalRevenue > 0 ? ((totalExpenses / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono text-amber-700 tabular-nums">
              -{formatCurrency(totalExpenses, currency, dialect)}
            </div>
            <div className="text-[11px] text-slate-500">
              إيجار، عمالة، فواتير ونثريات
            </div>
          </div>

          {/* Step 4: True Net Cash Profit (Obsidian Highlight Cell) */}
          <div className="p-5 flex flex-col justify-between gap-2 bg-[#0B0F14] text-white">
            <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
              <span>٤. صافي الربح الفعلي</span>
              <span className="text-emerald-400 font-mono font-bold tabular-nums">
                {totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-bold font-mono text-emerald-400 tabular-nums">
              {formatCurrency(netProfit, currency, dialect)}
            </div>
            <div className="text-[11px] text-slate-400 font-medium">
              صافي التدفق المالي المتاح
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ROW 3: 12-COLUMN ANALYTICAL WORKSPACE
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* RIGHT 8 COLS: HIGH-DENSITY DATA TABLES & CHARTS */}
        <div className="lg:col-span-8 rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden">
          {/* Tab Header */}
          <div className="p-4 border-b border-[#E4E4DF] bg-[#F9F9F7] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-[#F4F4F2] p-1 rounded-lg border border-[#E4E4DF] overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap">
              {[
                {
                  id: 'zreports',
                  label: `تقارير الورديات (${zReports.length})`,
                  icon: FileCheck2,
                },
                { id: 'top_items', label: isGym ? 'الأعلى اشتراكاً ومبيعاً' : 'الأعلى مبيعاً', icon: Award },
                {
                  id: 'menu_matrix',
                  label: isProduce
                    ? 'ربحية الخضار والفاكهة'
                    : isSalon
                    ? 'ربحية خدمات الكوافير والعناية'
                    : isGym
                    ? 'ربحية الباقات والمكملات'
                    : isElectrical
                    ? 'ربحية الكابلات والعدد'
                    : isBookstore
                    ? 'ربحية الكتب والتصوير'
                    : isPerfumery
                    ? 'ربحية العطور والزيوت الخام'
                    : isFashion
                    ? 'ربحية الموديلات'
                    : isSupermarket || isCoffeeMill
                    ? 'تحليل ربحية الأصناف'
                    : 'هندسة المنيو',
                  icon: TrendingUp,
                },
                { id: 'orders', label: isEn ? `Orders Log (${orders.length})` : `سجل الفواتير (${orders.length})`, icon: ShoppingBag },
                { id: 'hours', label: isEn ? 'Peak Hours' : 'ساعات الذروة', icon: Clock },
                { id: 'advisor', label: isEn ? 'Smart Advisor' : 'المستشار الذكي', icon: Lightbulb },
              ].map((t) => {
                const Icon = t.icon;
                const active = dashTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDashTab(t.id as any)}
                    className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? 'text-emerald-400' : 'text-slate-500'}`} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {dashTab === 'orders' && (
              <div className="relative w-full sm:w-64">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="بحث برقم الفاتورة أو الصنف..."
                  className="w-full rounded-lg border border-slate-200 bg-white pr-8.5 pl-8 py-1.5 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-emerald-600 transition-colors"
                />
                {orderSearch && (
                  <button
                    type="button"
                    aria-label="مسح البحث"
                    onClick={() => setOrderSearch('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* TAB 0: CLOSED SHIFT Z-REPORTS TABLE */}
          {dashTab === 'zreports' && (
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2 pb-3 border-b border-slate-200">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    سجل تقارير تقفيل الورديات واستلام الإيراد والمصاريف (Z-Reports)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    جميع الورديات التي تم تقفيلها بواسطة الكاشير مع مطابقة الكاش والفيزا وإنستا باي والمصاريف
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('reports')}
                  className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 transition-colors flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>فتح شاشة التقارير الكاملة</span>
                  <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                </button>
              </div>

              {zReports.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 font-medium bg-slate-50 rounded-xl border border-slate-200">
                  لا توجد ورديات مقفلة حتى الآن. سيتم توثيق كل وردية تلقائياً فور تقفيلها من الكاشير.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                        <th className="py-3 px-3.5">رقم الوردية والتاريخ</th>
                        <th className="py-3 px-3.5">الكاشير والفرع</th>
                        <th className="py-3 px-3.5">المصاريف الخارجة</th>
                        <th className="py-3 px-3.5">المطلوب بالسيستم</th>
                        <th className="py-3 px-3.5">المسلَّم الفعلي</th>
                        <th className="py-3 px-3.5">نتيجة المطابقة</th>
                        <th className="py-3 px-3.5">التفاصيل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700">
                      {zReports.map((zr) => {
                        const totalExpected =
                          zr.totalExpectedAllMethods ??
                          zr.expectedCash + zr.visaTotal + zr.instapayTotal;
                        const totalActual =
                          zr.totalActualAllMethods ??
                          zr.actualCashCounted +
                            (zr.actualVisaCounted ?? zr.visaTotal) +
                            (zr.actualInstapayCounted ?? zr.instapayTotal);
                        const diff = zr.totalDifferenceAllMethods ?? zr.difference;

                        return (
                          <tr key={zr.id} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3 px-3.5">
                              <div className="font-mono font-bold text-slate-900 tabular-nums">
                                {zr.shiftNumber}
                              </div>
                              <div className="text-[11px] text-slate-500">{zr.date}</div>
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="font-semibold text-slate-900">{zr.cashierName}</div>
                              <div className="text-[11px] text-slate-500">{zr.branch}</div>
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="font-mono font-semibold text-rose-700 tabular-nums">
                                {formatCurrency(zr.drawerPayouts || 0, currency, dialect)}
                              </div>
                              {zr.extraExpensesTitle && (
                                <div className="text-[11px] text-slate-500 max-w-[180px] truncate">
                                  {zr.extraExpensesTitle}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-medium text-slate-700 tabular-nums">
                              {formatCurrency(totalExpected, currency, dialect)}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-bold text-slate-900 tabular-nums">
                              {formatCurrency(totalActual, currency, dialect)}
                            </td>
                            <td className="py-3 px-3.5">
                              {Math.abs(diff) < 0.01 ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                                  <Check className="h-3.5 w-3.5" />
                                  <span>مطابق تماماً</span>
                                </span>
                              ) : diff < 0 ? (
                                <span className="inline-flex items-center gap-1 text-rose-700 font-semibold text-xs font-mono tabular-nums">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  <span>عجز {formatCurrency(Math.abs(diff), currency, dialect)}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-amber-700 font-semibold text-xs font-mono tabular-nums">
                                  <Plus className="h-3.5 w-3.5" />
                                  <span>زيادة +{formatCurrency(diff, currency, dialect)}</span>
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedZReport(zr)}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Printer className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                                  <span>عرض التقرير</span>
                                </button>
                                {onOpenQrMenuModal && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenQrMenuModal('whatsapp_owner')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    title="إرسال ملخص الوردية لواتساب المالك"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                                    <span>واتساب</span>
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 1: TOP SELLING PRODUCTS TABLE */}
          {dashTab === 'top_items' && (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">الصنف</th>
                    <th className="py-3 px-4">الكمية المباعة</th>
                    <th className="py-3 px-4">الرصيد المتبقي</th>
                    <th className="py-3 px-4">إجمالي المبيعات</th>
                    <th className="py-3 px-4">صافي الربح</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {topSellingItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-500">
                        لا توجد مبيعات مسجلة حتى الآن — ستظهر الأصناف الأكثر مبيعاً هنا فور إصدار أول فاتورة.
                      </td>
                    </tr>
                  ) : (
                    topSellingItems.map((entry, idx) => (
                      <tr key={entry.product.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-mono font-semibold text-slate-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {entry.product.imageUrl && !failedImages[entry.product.id] ? (
                              <img
                                src={entry.product.imageUrl}
                                alt={entry.product.nameEg}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedImages((prev) => ({
                                    ...prev,
                                    [entry.product.id]: true,
                                  }))
                                }
                                className="h-9 w-9 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                              />
                            ) : (
                              <div className="h-9 w-9 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                                <Package className="h-4 w-4" />
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-slate-900">{entry.product.nameEg}</div>
                              <div className="text-[11px] text-slate-500 font-mono">
                                {entry.product.sku}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 tabular-nums">
                          {entry.qtySold} {entry.product.unit}
                        </td>
                        <td className="py-3 px-4 font-mono tabular-nums">
                          <span
                            className={`font-semibold ${
                              entry.product.stock <= entry.product.lowStockThreshold
                                ? 'text-amber-700'
                                : 'text-slate-600'
                            }`}
                          >
                            {entry.product.stock} {entry.product.unit}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 tabular-nums">
                          {formatCurrency(entry.revenue, currency, dialect)}
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-emerald-700 tabular-nums">
                          +{formatCurrency(entry.profit, currency, dialect)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: MENU ENGINEERING BCG MATRIX */}
          {dashTab === 'menu_matrix' && (
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-lg border border-slate-200/80 w-fit">
                {[
                  { id: 'all', label: `الكل (${menuMatrixItems.length})` },
                  {
                    id: 'stars',
                    label: `النجوم (${menuMatrixItems.filter((i) => i.quadrant === 'stars').length})`,
                  },
                  {
                    id: 'plowhorses',
                    label: `مبيعات عالية (${
                      menuMatrixItems.filter((i) => i.quadrant === 'plowhorses').length
                    })`,
                  },
                  {
                    id: 'puzzles',
                    label: `ربحية عالية (${
                      menuMatrixItems.filter((i) => i.quadrant === 'puzzles').length
                    })`,
                  },
                  {
                    id: 'dogs',
                    label: `أصناف راكدة (${
                      menuMatrixItems.filter((i) => i.quadrant === 'dogs').length
                    })`,
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMatrixFilter(f.id as any)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      matrixFilter === f.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="py-3 px-3.5">الصنف</th>
                      <th className="py-3 px-3.5">التصنيف</th>
                      <th className="py-3 px-3.5">الكمية</th>
                      <th className="py-3 px-3.5">هامش الربح</th>
                      <th className="py-3 px-3.5">إجمالي الربح</th>
                      <th className="py-3 px-3.5">التوصية الإدارية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-700">
                    {filteredMatrixItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-500">
                          <div className="space-y-2">
                            <div>لا توجد أصناف ضمن هذا التصنيف حالياً</div>
                            {matrixFilter !== 'all' && (
                              <button
                                type="button"
                                onClick={() => setMatrixFilter('all')}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                              >
                                عرض جميع الأصناف
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredMatrixItems.map((item) => (
                        <tr key={item.product.id} className="hover:bg-slate-50 transition-colors">
                          <td className="py-3 px-3.5 font-bold text-slate-900">
                            {item.product.nameEg}
                          </td>
                          <td
                            className={`py-3 px-3.5 font-semibold ${
                              item.quadrant === 'stars'
                                ? 'text-emerald-700'
                                : item.quadrant === 'plowhorses'
                                ? 'text-sky-700'
                                : item.quadrant === 'puzzles'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                            }`}
                          >
                            {item.meta.label}
                          </td>
                          <td className="py-3 px-3.5 font-mono tabular-nums text-slate-700">
                            {item.qtySold}
                          </td>
                          <td className="py-3 px-3.5 font-mono font-bold text-emerald-700 tabular-nums">
                            {item.marginPct}%
                          </td>
                          <td className="py-3 px-3.5 font-mono font-bold text-slate-900 tabular-nums">
                            {formatCurrency(item.totalItemProfit, currency, dialect)}
                          </td>
                          <td className="py-3 px-3.5 text-slate-600">{item.meta.action}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: RECENT INVOICES TABLE */}
          {dashTab === 'orders' && (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="py-3 px-4">رقم الفاتورة</th>
                    <th className="py-3 px-4">الأصناف</th>
                    <th className="py-3 px-4">القناة والدفع</th>
                    <th className="py-3 px-4">الإجمالي</th>
                    <th className="py-3 px-4">الحالة</th>
                    <th className="py-3 px-4">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {filteredRecentOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-xs text-slate-500">
                        <div className="space-y-2">
                          <div>
                            {orderSearch.trim()
                              ? 'لا توجد فواتير مطابقة لعبارة البحث'
                              : 'لا توجد فواتير مسجلة حتى الآن'}
                          </div>
                          {orderSearch.trim() && (
                            <button
                              type="button"
                              onClick={() => setOrderSearch('')}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer"
                            >
                              مسح البحث
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredRecentOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-emerald-700 tabular-nums">
                          {o.orderNumber}
                          <div className="text-[11px] text-slate-500 font-normal">{o.timestamp}</div>
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate font-medium text-slate-900">
                          {o.items
                            .map((i) => `${i.quantity}× ${i.product.nameEg || i.product.nameAr}`)
                            .join(' ، ')}
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          <div className="font-medium">
                            {isSalon
                              ? 'حجز / خدمة كوافير وبيوتي سنتر'
                              : isProduce
                              ? o.orderType === 'delivery'
                                ? 'توصيل خضار وفاكهة للمنازل'
                                : 'بيع مباشر بالميزان'
                              : isGym
                              ? 'عضوية / كاشير الجيم المباشر'
                              : isElectrical
                              ? o.orderType === 'delivery'
                                ? 'توريد موقع تشطيبات'
                                : 'بيع مباشر بالمعرض'
                              : isBookstore
                              ? o.orderType === 'delivery'
                                ? 'شحن وتوصيل كتب'
                                : 'بيع وتصوير بالمكتبة'
                              : isPerfumery
                              ? o.orderType === 'delivery'
                                ? 'شحن وتوصيل عطور'
                                : 'تركيب وبيع بمعمل العطور'
                              : isCoffeeMill
                              ? o.orderType === 'delivery'
                                ? 'توصيل مخبوزات وفرن'
                                : 'بيع مباشر بالمخبز والفرن'
                              : isSupermarket
                              ? o.orderType === 'delivery'
                                ? 'دليفري سوبر ماركت'
                                : 'بيع كاشير سريع'
                              : isFashion
                              ? o.orderType === 'delivery'
                                ? 'شحن أونلاين'
                                : 'بيع مباشر بالفرع'
                              : o.orderType === 'dine_in'
                              ? `صالة ${o.tableNumber ? `(${o.tableNumber})` : ''}`
                              : o.orderType === 'delivery'
                              ? 'دليفري'
                              : 'تيك أواي'}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {o.paymentMethod === 'card'
                              ? 'فيزا بنكية'
                              : o.paymentMethod === 'cash'
                              ? 'نقدي (كاش)'
                              : 'محفظة / إنستا باي'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 tabular-nums">
                          {formatCurrency(o.total, currency, dialect)}
                        </td>
                        <td className="py-3 px-4">
                          {o.status === 'refunded' ? (
                            <span className="text-rose-700 font-semibold">مسترجع</span>
                          ) : (
                            <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                              <CheckCircle className="h-3.5 w-3.5 shrink-0" />
                              <span>مكتمل</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onViewOrderReceipt(o)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span>البون</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 4: PEAK HOURS CHART */}
          {dashTab === 'hours' && (
            <div className="p-6 overflow-x-auto">
              <div className="grid grid-cols-8 gap-3 items-end h-48 border-b border-slate-200 pb-3 min-w-[460px]">
                {hourlySales.map((h, idx) => {
                  const heightPercent =
                    h.amount > 0 ? Math.max(6, Math.round((h.amount / maxSalesHour) * 100)) : 0;
                  const isPeak = h.amount > 0 && h.amount === maxSalesHour;
                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <div className="text-[11px] text-slate-500 font-mono font-semibold tabular-nums">
                        {h.ordersCount} طلب
                      </div>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[42px] rounded-t-lg transition-colors ${
                          isPeak
                            ? 'bg-emerald-600'
                            : 'bg-slate-200 hover:bg-slate-300'
                        }`}
                      />
                      <span className="text-xs text-slate-700 font-mono font-semibold tabular-nums">
                        {h.hour}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: SMART BUSINESS ADVISOR */}
          {dashTab === 'advisor' && (
            <div className="p-5 space-y-5">
              {/* Advisor Header & Summary Cards */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                    <Lightbulb className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {isEn
                        ? 'Smart Business Advisor & Depletion Intelligence'
                        : 'المستشار التجاري الذكي وتحليل سرعة سحب المخزون'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {isEn
                        ? 'Predicts stockouts in days via Daily Burn Rate & identifies tied-up capital in dead stock'
                        : 'توقع موعد نفاد الأصناف بالأيام استناداً لمعدل السحب اليومي وكشف رأس المال المجمد في الرواكد'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('inventory')}
                  className="rounded-lg bg-slate-900 hover:bg-slate-800 text-white px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Package className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>{isEn ? 'Manage Inventory' : 'إدارة المخزون والتوريد'}</span>
                </button>
              </div>

              {/* 4 Quick Stat KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-xl bg-rose-50/70 border border-rose-200">
                  <div className="flex items-center justify-between text-xs font-semibold text-rose-800">
                    <span>{isEn ? 'Critical Stockouts' : 'خطر نفاد وشيك'}</span>
                    <Flame className="h-4 w-4 text-rose-600" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-rose-700 mt-1 tabular-nums">
                    {advisorReport.criticalStockouts.length}
                  </div>
                  <div className="text-[11px] text-rose-700/80 font-medium mt-0.5">
                    {isEn ? '< 3 days remaining' : 'أقل من 3 أيام أو نافد'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
                  <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
                    <span>{isEn ? 'Reorder Alert' : 'تنبيه إعادة طلب'}</span>
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-amber-700 mt-1 tabular-nums">
                    {advisorReport.warningStockouts.length}
                  </div>
                  <div className="text-[11px] text-amber-700/80 font-medium mt-0.5">
                    {isEn ? '< 7 days remaining' : 'أقل من أسبوع'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-200">
                  <div className="flex items-center justify-between text-xs font-semibold text-sky-800">
                    <span>{isEn ? 'Dead Stock Items' : 'أصناف راكدة'}</span>
                    <Snowflake className="h-4 w-4 text-sky-600" />
                  </div>
                  <div className="text-2xl font-bold font-mono text-sky-700 mt-1 tabular-nums">
                    {advisorReport.deadStockItems.length}
                  </div>
                  <div className="text-[11px] text-sky-700/80 font-medium mt-0.5">
                    {isEn ? 'Zero movement' : 'بدون أي مبيعات حديثة'}
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>{isEn ? 'Frozen Capital' : 'رأس مال مجمد'}</span>
                    <Wallet className="h-4 w-4 text-slate-500" />
                  </div>
                  <div className="text-lg font-bold font-mono text-slate-900 mt-1 tabular-nums">
                    {formatCurrency(advisorReport.totalDeadCapitalEgp, currency, dialect)}
                  </div>
                  <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                    {isEn ? 'Requires liquidation promo' : 'يوصى بتصريفه في كومبو'}
                  </div>
                </div>
              </div>

              {/* Actionable Insights List */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-amber-600" />
                  <span>
                    {isEn
                      ? 'Priority Actionable Recommendations'
                      : 'توصيات التشغيل التلقائية ذات الأولوية القصوى'}
                  </span>
                </h4>

                <div className="space-y-2">
                  {advisorReport.criticalStockouts.slice(0, 3).map((item) => (
                    <div
                      key={item.productId}
                      className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {isEn ? item.nameEn : item.nameAr}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-rose-700 text-xs font-semibold">
                            {isEn ? item.statusEn : item.statusAr}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {isEn ? item.actionRecommendationEn : item.actionRecommendationAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right sm:text-left">
                          <div className="text-[11px] text-slate-500">
                            {isEn ? 'Daily Burn Rate' : 'معدل السحب'}
                          </div>
                          <div className="font-mono font-bold text-slate-900 tabular-nums">
                            {item.dailyBurnRate} {item.unit}/{isEn ? 'day' : 'يوم'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('suppliers')}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold text-xs hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isEn ? 'Order Restock' : 'طلب توريد'}
                        </button>
                      </div>
                    </div>
                  ))}

                  {advisorReport.deadStockItems.slice(0, 2).map((item) => (
                    <div
                      key={item.productId}
                      className="p-3.5 rounded-xl bg-sky-50/60 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900">
                            {isEn ? item.nameEn : item.nameAr}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-sky-700 text-xs font-semibold">
                            {isEn ? item.statusEn : item.statusAr}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600">
                          {isEn ? item.actionRecommendationEn : item.actionRecommendationAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right sm:text-left">
                          <div className="text-[11px] text-slate-500">
                            {isEn ? 'Stock Quantity' : 'الرصيد الراكد'}
                          </div>
                          <div className="font-mono font-bold text-slate-900 tabular-nums">
                            {item.currentStock} {item.unit}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('pos')}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold text-xs hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isEn ? 'Create Combo' : 'إدراج بكومبو'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Comprehensive Product Velocity Table */}
              <div className="space-y-2 pt-3 border-t border-slate-200">
                <h4 className="text-xs font-bold text-slate-800">
                  {isEn
                    ? 'Inventory Velocity & Stockout Risk Table'
                    : 'جدول سرعة دوران المخزون ومخاطر النفاد'}
                </h4>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-3.5">{isEn ? 'Product' : 'الصنف'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Current Stock' : 'الرصيد الحالي'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Daily Burn' : 'السحب اليومي'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Depletion In' : 'ينفد خلال'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Status' : 'الحالة'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Recommendation' : 'التوصية'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-700">
                      {[
                        ...advisorReport.criticalStockouts,
                        ...advisorReport.warningStockouts,
                        ...advisorReport.deadStockItems,
                      ]
                        .slice(0, 10)
                        .map((p) => (
                          <tr key={p.productId} className="hover:bg-slate-50 transition-colors">
                            <td className="py-3 px-3.5 font-bold text-slate-900">
                              {isEn ? p.nameEn : p.nameAr}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-semibold text-slate-700 tabular-nums">
                              {p.currentStock} {p.unit}
                            </td>
                            <td className="py-3 px-3.5 font-mono text-slate-600 tabular-nums">
                              {p.dailyBurnRate} {p.unit}/{isEn ? 'd' : 'يوم'}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-bold text-slate-900 tabular-nums">
                              {p.daysUntilStockout >= 999
                                ? isEn
                                  ? 'N/A'
                                  : 'غير محدد'
                                : `${p.daysUntilStockout} ${isEn ? 'days' : 'يوم'}`}
                            </td>
                            <td className="py-3 px-3.5">
                              <span
                                className={`text-xs font-semibold ${
                                  p.status === 'critical'
                                    ? 'text-rose-700'
                                    : p.status === 'warning'
                                    ? 'text-amber-700'
                                    : 'text-sky-700'
                                }`}
                              >
                                {isEn ? p.statusEn : p.statusAr}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-xs text-slate-600 max-w-xs truncate">
                              {isEn ? p.actionRecommendationEn : p.actionRecommendationAr}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* LEFT 4 COLS: CHANNELS BREAKDOWN & QUICK ERP DIRECTORY */}
        <div className="lg:col-span-4 space-y-5">
          {/* Sales Channels / Activity Revenue Breakdown Card */}
          <div className="rounded-2xl border border-[#E4E4DF] bg-white p-5 space-y-4">
            <h3 className="text-sm font-bold text-[#0B0F14] border-b border-[#E4E4DF] pb-3">
              {isSalon
                ? 'توزيع إيرادات الصالون وجلسات البروتين والعناية'
                : isProduce
                ? 'توزيع مبيعات الميزان المباشر وتوصيل المنازل'
                : isGym
                ? 'توزيع إيرادات الجيم والعضويات والـ PT'
                : isElectrical
                ? 'توزيع مبيعات المعرض وتوريدات المواقع'
                : isBookstore
                ? 'توزيع مبيعات الكتب ومركز التصوير'
                : isPerfumery
                ? 'توزيع مبيعات معمل العطور والعود والتوصيل'
                : 'توزيع المبيعات حسب القنوات'}
            </h3>

            <div className="space-y-4 text-xs">
              {(isGym
                ? (() => {
                    const memRev = completedOrders.reduce(
                      (s, o) =>
                        s +
                        o.items
                          .filter(
                            (i) =>
                              i.product.category === 'specialty_beans' ||
                              i.product.category === 'pastries'
                          )
                          .reduce((acc, i) => acc + getCartItemUnitPrice(i) * i.quantity, 0),
                      0
                    );
                    const ptRev = completedOrders.reduce(
                      (s, o) =>
                        s +
                        o.items
                          .filter((i) => i.product.category === 'espresso_drinks')
                          .reduce((acc, i) => acc + getCartItemUnitPrice(i) * i.quantity, 0),
                      0
                    );
                    const suppRev = Math.max(0, totalRevenue - memRev - ptRev);
                    return [
                      {
                        label: 'باقات العضوية وتجديد الاشتراكات',
                        count: completedOrders.length,
                        amount: memRev,
                        pct: Math.round((memRev / safeRev) * 100),
                        icon: Award,
                        tab: 'pos' as ActiveTab,
                      },
                      {
                        label: 'التدريب الشخصي (PT) والتأهيل',
                        count: Math.max(1, Math.floor(completedOrders.length / 2)),
                        amount: ptRev,
                        pct: Math.round((ptRev / safeRev) * 100),
                        icon: Users,
                        tab: 'pos' as ActiveTab,
                      },
                      {
                        label: 'مبيعات البروتين بار والمكملات',
                        count: Math.max(1, Math.ceil(completedOrders.length / 2)),
                        amount: suppRev,
                        pct: Math.round((suppRev / safeRev) * 100),
                        icon: Package,
                        tab: 'inventory' as ActiveTab,
                      },
                    ];
                  })()
                : [
                    ...(showTablesAndKds
                      ? [
                          {
                            label: isCafe
                              ? 'طلبات الصالة واللاونج'
                              : 'مبيعات الصالة والطاولات',
                            count: dineInOrders.length,
                            amount: dineInTotal,
                            pct: dineInPct,
                            icon: Utensils,
                            tab: 'tables' as ActiveTab,
                          },
                        ]
                      : []),
                    {
                      label: isSalon
                        ? 'خدمات القص والصبغة والبروتين بالصالون'
                        : isProduce
                        ? 'مبيعات الميزان والكاشير السريع بالمحل'
                        : isElectrical
                        ? 'مبيعات معرض الكهرباء والعدد المباشرة'
                        : isBookstore
                        ? 'مبيعات الكتب والتصوير بالمكتبة'
                        : isPerfumery
                        ? 'مبيعات معمل تركيب العطور والعود المباشرة'
                        : isCoffeeMill
                        ? 'مبيعات المخبز والفرن المباشرة'
                        : isFashion
                        ? 'مبيعات الفرع والقياس المباشر'
                        : isSupermarket
                        ? 'مبيعات الكاشير السريع بالفرع'
                        : 'مبيعات التيك أواي والكاشير السريع',
                      count: takeawayOrders.length + (!showTablesAndKds ? dineInOrders.length : 0),
                      amount: takeawayTotal + (!showTablesAndKds ? dineInTotal : 0),
                      pct: takeawayPct + (!showTablesAndKds ? dineInPct : 0),
                      icon: Store,
                      tab: 'pos' as ActiveTab,
                    },
                    {
                      label: isSalon
                        ? 'حجوزات الباقات الملكية وخدمات الـ VIP'
                        : isProduce
                        ? 'طلبات توصيل الخضار والفاكهة للمنازل'
                        : isElectrical
                        ? 'توريدات مواقع التشطيبات والمقاولات'
                        : isBookstore
                        ? 'توصيل الكتب وتوريدات المدارس'
                        : isPerfumery
                        ? 'شحن وتوصيل العطور وبوكسات الهدايا'
                        : isCoffeeMill
                        ? 'توصيل طلبات المخبوزات والفطائر'
                        : isFashion
                        ? 'شحن الأوردرات والمناديب أونلاين'
                        : 'طلبات التوصيل والدليفري',
                      count: deliveryOrders.length,
                      amount: deliveryTotal,
                      pct: deliveryPct,
                      icon: Bike,
                      tab: 'delivery' as ActiveTab,
                    },
                  ]
              ).map((ch, idx) => {
                const Icon = ch.icon;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onNavigateTab(ch.tab)}
                    className="w-full text-right space-y-2 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded-md"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 group-hover:text-emerald-700 transition-colors">
                        <Icon className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{ch.label}</span>
                        <span className="text-slate-400 font-mono tabular-nums">({ch.count})</span>
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums shrink-0">
                        {formatCurrency(ch.amount, currency, dialect)} ({ch.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                        style={{ width: `${Math.max(4, ch.pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct ERP Modules Directory */}
          <div className="rounded-2xl border border-[#E4E4DF] bg-white p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#0B0F14] border-b border-[#E4E4DF] pb-3">
              إدارات النظام الأساسية
            </h3>

            <div className="divide-y divide-slate-100">
              {erpModulesList.map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => onNavigateTab(mod.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50 rounded-lg px-2 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-8 w-8 rounded-lg bg-slate-100 group-hover:bg-slate-900 text-slate-700 group-hover:text-emerald-400 flex items-center justify-center shrink-0 transition-colors">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {mod.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{mod.sub}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-mono font-medium text-slate-500 tabular-nums">
                        {mod.stat}
                      </span>
                      <ChevronLeft className="h-3.5 w-3.5 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Printable Shift Z-Report Modal for Owner */}
      {selectedZReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px] overflow-y-auto"
          dir="rtl"
          onClick={() => setSelectedZReport(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تقرير تقفيل الوردية التفصيلي"
            className="w-full max-w-xl rounded-xl bg-white border border-slate-200 shadow-xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <FileText className="h-5 w-5 text-emerald-400 shrink-0" />
                  <span>تقرير تقفيل الوردية التفصيلي ({selectedZReport.shiftNumber})</span>
                </h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  {selectedZReport.date} · {selectedZReport.branch}
                </p>
              </div>
              <button
                type="button"
                aria-label="إغلاق التقرير"
                onClick={() => setSelectedZReport(null)}
                className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors shrink-0 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-700">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-lg border border-slate-200">
                <div>
                  <span className="text-slate-500 block text-[11px]">اسم الكاشير</span>
                  <strong className="text-slate-900 font-bold text-sm">
                    {selectedZReport.cashierName}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">عهدة بداية الوردية</span>
                  <strong className="font-mono text-slate-900 font-bold text-sm tabular-nums">
                    {formatCurrency(selectedZReport.openingCash, currency, dialect)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[11px]">إجمالي مبيعات الوردية</span>
                  <strong className="font-mono text-emerald-700 font-bold text-sm tabular-nums">
                    {formatCurrency(selectedZReport.totalShiftSales, currency, dialect)}
                  </strong>
                  <span className="text-[11px] text-slate-500 block font-mono tabular-nums">
                    ({selectedZReport.ordersCount} فاتورة)
                  </span>
                </div>
              </div>

              {/* Shift Expenses Box */}
              <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-rose-900">
                    إجمالي المصاريف الخارجة من الدرج بالوردية
                  </span>
                  <strong className="font-mono text-sm font-bold text-rose-700 tabular-nums">
                    {formatCurrency(selectedZReport.drawerPayouts || 0, currency, dialect)}
                  </strong>
                </div>
                <div className="text-rose-800 text-xs">
                  بيان المصاريف:{' '}
                  {selectedZReport.extraExpensesTitle ||
                    selectedZReport.notes ||
                    'لا توجد مصاريف مسجلة في هذه الوردية'}
                </div>
              </div>

              {/* Comparison Table: Expected vs Actual */}
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                      <th className="py-3 px-3.5">وسيلة الدفع</th>
                      <th className="py-3 px-3.5">المطلوب بالسيستم</th>
                      <th className="py-3 px-3.5">المسلَّم من الكاشير</th>
                      <th className="py-3 px-3.5">الفرق (عجز / زيادة)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono text-slate-800">
                    <tr>
                      <td className="py-3 px-3.5 font-sans font-semibold text-slate-900 flex items-center gap-2">
                        <Banknote className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>النقدية بالدرج (كاش)</span>
                      </td>
                      <td className="py-3 px-3.5 text-slate-600 tabular-nums">
                        {formatCurrency(selectedZReport.expectedCash, currency, dialect)}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900 tabular-nums">
                        {formatCurrency(selectedZReport.actualCashCounted, currency, dialect)}
                      </td>
                      <td
                        className={`py-3 px-3.5 font-bold tabular-nums ${
                          selectedZReport.difference < 0
                            ? 'text-rose-700'
                            : selectedZReport.difference > 0
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {formatCurrency(selectedZReport.difference, currency, dialect)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3.5 font-sans font-semibold text-slate-900 flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-sky-600 shrink-0" />
                        <span>ماكينة الفيزا (الكارت)</span>
                      </td>
                      <td className="py-3 px-3.5 text-slate-600 tabular-nums">
                        {formatCurrency(selectedZReport.visaTotal, currency, dialect)}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900 tabular-nums">
                        {formatCurrency(
                          selectedZReport.actualVisaCounted ?? selectedZReport.visaTotal,
                          currency,
                          dialect
                        )}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900 tabular-nums">
                        {formatCurrency(
                          selectedZReport.visaDifference ?? 0,
                          currency,
                          dialect
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3.5 font-sans font-semibold text-slate-900 flex items-center gap-2">
                        <Smartphone className="h-4 w-4 text-slate-600 shrink-0" />
                        <span>إنستا باي والمحافظ</span>
                      </td>
                      <td className="py-3 px-3.5 text-slate-600 tabular-nums">
                        {formatCurrency(selectedZReport.instapayTotal, currency, dialect)}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900 tabular-nums">
                        {formatCurrency(
                          selectedZReport.actualInstapayCounted ??
                            selectedZReport.instapayTotal,
                          currency,
                          dialect
                        )}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900 tabular-nums">
                        {formatCurrency(
                          selectedZReport.instapayDifference ?? 0,
                          currency,
                          dialect
                        )}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Printer className="h-4 w-4 shrink-0" />
                  <span>طباعة تقرير التقفيل</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedZReport(null)}
                  className="rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
