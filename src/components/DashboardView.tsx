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
  QrCode,
  MessageCircle,
  Sparkles,
  Zap,
  Flame,
  Snowflake,
  Coins,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  FileText,
} from 'lucide-react';
import { analyzeBusinessAdvisor } from '../utils/businessAdvisorEngine';
import { normalizeLang } from '../utils/i18n';
import {
  Order,
  Product,
  RoastingBatch,
  Expense,
  Currency,
  Dialect,
  ActiveTab,
  BusinessActivityMode,
  ShiftZReport,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { BUSINESS_ACTIVITY_MODES, getActivityThemeConfig } from './AppLogo';
import { ExecutiveFinancialCharts } from './ExecutiveFinancialCharts';

interface DashboardViewProps {
  orders: Order[];
  products: Product[];
  batches: RoastingBatch[];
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
  onSelectBusinessType?: (mode: BusinessActivityMode) => void;
  onNavigateTab: (tab: ActiveTab) => void;
  onViewOrderReceipt: (order: Order) => void;
  onOpenShiftClosing?: () => void;
  onOpenQrMenuModal?: (tab?: 'qr_menu' | 'customer_preview' | 'whatsapp_owner') => void;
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
  onSelectBusinessType,
  onNavigateTab,
  onViewOrderReceipt,
  onOpenShiftClosing,
  onOpenQrMenuModal,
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
  const isGeneralCommercial = businessType === 'general_commercial';
  const isCafe = businessType === 'cafe_only';
  const showTablesAndKds =
    businessType === 'restaurant_cafe' ||
    businessType === 'cafe_only' ||
    businessType === 'both';

  const completedOrders = orders.filter((o) => o.status === 'completed');
  const refundedOrders = orders.filter((o) => o.status === 'refunded');

  const totalRevenue = completedOrders.reduce((sum, o) => sum + o.total, 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  const totalCOGS = completedOrders.reduce((sum, o) => {
    return (
      sum +
      o.items.reduce((itemSum, item) => itemSum + item.product.cost * item.quantity, 0)
    );
  }, 0);

  const grossProfit = totalRevenue - totalCOGS;
  const netProfit = grossProfit - totalExpenses;
  const avgOrderValue =
    completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0;
  const profitMarginPct =
    totalRevenue > 0 ? Math.max(0, (grossProfit / totalRevenue) * 100) : 55;
  const lowStockItems = products.filter((p) => p.stock <= p.lowStockThreshold);

  // ===== DAILY BRIEFING (ملخص يوم المالك في نظرة واحدة) =====
  const nowDate = new Date();
  const todayKey = nowDate.toDateString();
  const isSameDay = (raw?: string) => {
    if (!raw) return false;
    const parsed = new Date(raw);
    return !isNaN(parsed.getTime()) && parsed.toDateString() === todayKey;
  };
  const todayOrders = completedOrders.filter((o) => isSameDay(o.timestamp));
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
  const isYesterday = (raw?: string) => {
    if (!raw) return false;
    const parsed = new Date(raw);
    return !isNaN(parsed.getTime()) && parsed.toDateString() === yesterdayKey;
  };
  const yesterdayOrders = completedOrders.filter((o) => isYesterday(o.timestamp));
  const yesterdayRevenue = yesterdayOrders.reduce((s, o) => s + o.total, 0);
  const yesterdaySameTimeRevenue = yesterdayOrders
    .filter((o) => {
      const d = new Date(o.timestamp);
      return !isNaN(d.getTime()) && d.getHours() <= nowHour;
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
    const d = new Date(o.timestamp);
    if (isNaN(d.getTime())) return;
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
      const lineRev = item.product.price * item.quantity;
      const lineProfit = (item.product.price - item.product.cost) * item.quantity;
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

  const topSellingItems =
    productSalesMap.size > 0
      ? Array.from(productSalesMap.values())
          .sort((a, b) => b.revenue - a.revenue)
          .slice(0, 8)
      : products.slice(0, 8).map((p, i) => ({
          product: p,
          qtySold: Math.max(2, 16 - i * 2),
          revenue: p.price * Math.max(2, 16 - i * 2),
          profit: (p.price - p.cost) * Math.max(2, 16 - i * 2),
        }));

  // =========================================================================
  // MENU ENGINEERING MATRIX (BCG MATRIX: Stars, Plowhorses, Puzzles, Dogs)
  // =========================================================================
  const rawMenuEngineering = products.map((p, idx) => {
    const recorded = productSalesMap.get(p.id);
    const qtySold =
      recorded?.qtySold ??
      (idx % 4 === 0 ? 22 : idx % 4 === 1 ? 19 : idx % 4 === 2 ? 6 : 4);
    const unitProfit = Math.max(1, p.price - p.cost);
    const marginPct = p.price > 0 ? Math.round((unitProfit / p.price) * 100) : 50;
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
    rawMenuEngineering.length > 0
      ? rawMenuEngineering.reduce((s, i) => s + i.qtySold, 0) / rawMenuEngineering.length
      : 10;
  const avgMenuMargin =
    rawMenuEngineering.length > 0
      ? rawMenuEngineering.reduce((s, i) => s + i.marginPct, 0) / rawMenuEngineering.length
      : 45;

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

  // Peak Hours Data
  const hourlySales = [
    { hour: '9 ص', amount: 1450, ordersCount: 14 },
    { hour: '11 ص', amount: 2380, ordersCount: 22 },
    { hour: '1 م', amount: 4290, ordersCount: 36 },
    { hour: '3 م', amount: 5150, ordersCount: 44 },
    { hour: '5 م', amount: 4820, ordersCount: 39 },
    { hour: '7 م', amount: 6890, ordersCount: 58 },
    { hour: '9 م', amount: 6410, ordersCount: 52 },
    { hour: '11 م', amount: 3980, ordersCount: 31 },
  ];
  const maxSalesHour = Math.max(...hourlySales.map((h) => h.amount));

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

  return (
    <div className="space-y-5 pb-16">
      {/* =====================================================================
          ROW 0: DAILY BRIEFING — غرفة العمليات التنفيذية وملخص اليوم الفوري
         ===================================================================== */}
      <div className="rounded-3xl border border-emerald-500/30 bg-gradient-to-bl from-emerald-950/40 via-slate-900/95 to-slate-950/95 p-5 sm:p-6 shadow-2xl backdrop-blur-xl relative overflow-hidden">
        {/* Subtle ambient corner glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shadow-xs">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>مزامنة مباشرة (Live Telemetry)</span>
              </span>
              <span className="text-slate-500 text-xs">·</span>
              <span className="text-slate-300 font-bold text-xs">{branchName}</span>
              <span className="text-slate-500 text-xs">·</span>
              <span className="text-slate-400 font-medium text-xs">
                {new Date().toLocaleDateString('ar-EG', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
            <h2 className="text-lg sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <span>{dayGreeting}</span>
              {cashierName && (
                <span className="text-emerald-400">يا {cashierName.split(' ')[0]}</span>
              )}
              <span className="text-slate-400 font-bold text-base sm:text-lg">— مؤشرات الأداء الحية</span>
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenShiftClosing && (
              <button
                type="button"
                onClick={onOpenShiftClosing}
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-4 py-2.5 text-xs font-black text-white shadow-lg shadow-emerald-950/50 transition-all active:scale-95 cursor-pointer"
              >
                <FileCheck2 className="h-4 w-4" />
                <span>تقفيل الوردية وتقرير Z</span>
              </button>
            )}
            {onOpenQrMenuModal && (
              <button
                type="button"
                onClick={() => onOpenQrMenuModal('whatsapp_owner')}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white/5 border border-white/10 hover:bg-white/10 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition cursor-pointer"
                title="إرسال ملخص الوردية لواتساب المالك"
              >
                <MessageCircle className="h-4 w-4 text-emerald-400" />
                <span className="hidden sm:inline">تقرير واتساب</span>
              </button>
            )}
          </div>
        </div>

        {/* 5-Metric Executive Vitals Grid */}
        <div className="mt-5 grid grid-cols-2 lg:grid-cols-5 gap-3 relative z-10">
          {/* Vital 1: Today's Sales */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-700/60 p-3.5 flex flex-col justify-between shadow-inner">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
              <span>مبيعات اليوم</span>
              <Coins className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="text-base sm:text-xl font-black font-mono text-emerald-400 mt-1 tabular-nums">
              {formatCurrency(todayRevenue, currency, dialect)}
            </div>
            <div className="text-[10px] text-slate-400 font-medium mt-1">
              إجمالي فواتير اليوم المسددة
            </div>
          </div>

          {/* Vital 2: Invoices Count */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-700/60 p-3.5 flex flex-col justify-between shadow-inner">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
              <span>عدد الفواتير</span>
              <ShoppingBag className="h-4 w-4 text-sky-400" />
            </div>
            <div className="text-base sm:text-xl font-black font-mono text-white mt-1 tabular-nums">
              {todayOrders.length}
            </div>
            <div className="text-[10px] text-slate-400 font-medium mt-1">
              طلبات منفذة بنجاح
            </div>
          </div>

          {/* Vital 3: Avg Ticket */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-700/60 p-3.5 flex flex-col justify-between shadow-inner">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
              <span>متوسط الفاتورة</span>
              <Activity className="h-4 w-4 text-teal-400" />
            </div>
            <div className="text-base sm:text-xl font-black font-mono text-teal-300 mt-1 tabular-nums">
              {formatCurrency(todayTicketValue, currency, dialect)}
            </div>
            <div className="text-[10px] text-slate-400 font-medium mt-1">
              معدل إنفاق العميل للطلب
            </div>
          </div>

          {/* Vital 4: Expected Drawer Cash */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-700/60 p-3.5 flex flex-col justify-between shadow-inner">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
              <span>المتوقع بالدرج الآن</span>
              <Wallet className="h-4 w-4 text-amber-400" />
            </div>
            <div className="text-base sm:text-xl font-black font-mono text-amber-300 mt-1 tabular-nums">
              {formatCurrency(expectedDrawerCash, currency, dialect)}
            </div>
            <div className="text-[10px] text-slate-500 font-medium mt-1">
              عهدة {formatCurrency(openingFloat, currency, dialect)} + كاش − مصروفات
            </div>
          </div>

          {/* Vital 5: Outstanding Credit */}
          <div className="rounded-2xl bg-slate-900/80 border border-slate-700/60 p-3.5 flex flex-col justify-between shadow-inner">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
              <span>آجل مستحق بالذمة</span>
              <Clock className="h-4 w-4 text-rose-400" />
            </div>
            <div
              className={`text-base sm:text-xl font-black font-mono mt-1 tabular-nums ${
                creditOutstanding > 0 ? 'text-amber-400' : 'text-slate-300'
              }`}
            >
              {formatCurrency(creditOutstanding, currency, dialect)}
            </div>
            <div className="text-[10px] text-slate-400 font-medium mt-1">
              مبالغ مؤجلة قيد التحصيل
            </div>
          </div>
        </div>

        {/* Pacing vs Yesterday & Daily Projection Strip */}
        <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-10">
          <div
            className="rounded-2xl bg-slate-900/60 border border-slate-700/50 p-3.5 flex items-center justify-between gap-3 shadow-sm"
            title={hasComparison ? `إجمالي مبيعات أمس كاملة: ${formatCurrency(yesterdayRevenue, currency, dialect)}` : undefined}
          >
            <div>
              <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                <span>مبيعات أمس لنفس الساعة ({nowHour}:00)</span>
              </div>
              <div className="text-sm sm:text-base font-black font-mono text-slate-200 mt-0.5 tabular-nums">
                {hasComparison
                  ? formatCurrency(compareBase, currency, dialect)
                  : 'لا توجد بيانات مقارنة مسجلة لأمس'}
              </div>
            </div>
            {hasComparison && (
              <span
                className={`text-xs font-black px-2.5 py-1.5 rounded-xl border shrink-0 flex items-center gap-1 font-mono ${
                  growthPct >= 0
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                }`}
              >
                {growthPct >= 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                <span>{Math.abs(growthPct).toFixed(0)}%</span>
              </span>
            )}
          </div>

          <div
            className="rounded-2xl bg-slate-900/60 border border-slate-700/50 p-3.5 flex items-center justify-between gap-3 shadow-sm"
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
              <div className="text-[11px] font-bold text-slate-400">التوقع التقديري لإقفال اليوم</div>
              <div className="text-sm sm:text-base font-black font-mono text-emerald-300 mt-0.5 tabular-nums">
                {todayOrders.length === 0
                  ? 'في انتظار أول فاتورة'
                  : formatCurrency(projectedFullDay, currency, dialect)}
              </div>
            </div>
            {todayOrders.length > 0 && (
              <div className="text-right text-[10px] text-slate-400 font-mono">
                <span className="text-slate-300 font-bold">~{remainingHours.toFixed(1)} س</span> متبقية
              </div>
            )}
          </div>
        </div>

        {/* Quick Action Alerts Strip */}
        {(lowStockItems.length > 0 || creditOutstanding > 0) && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-800/80 relative z-10">
            {lowStockItems.length > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('inventory')}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500/15 border border-amber-500/30 hover:bg-amber-500/25 px-3 py-1.5 text-xs font-black text-amber-300 transition cursor-pointer"
              >
                <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                <span>
                  {lowStockItems.length} صنف وصل حد الطلب (منهم {outOfStockCount} نافد) — افتح كارت المخزون
                </span>
              </button>
            )}
            {creditOutstanding > 0 && (
              <button
                type="button"
                onClick={() => onNavigateTab('reports')}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-800/80 border border-slate-700/60 hover:bg-slate-800 px-3 py-1.5 text-xs font-black text-slate-200 transition cursor-pointer"
              >
                <Wallet className="h-3.5 w-3.5 text-amber-400" />
                <span>توجد مديونيات آجل غير محصلة — مراجعة كشف الحسابات</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* =====================================================================
          ROW 1: EXECUTIVE BOARDROOM TELEMETRY BAR + DIRECT STORE NAME EDITOR
         ===================================================================== */}
      <div className="rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-5 shadow-2xl backdrop-blur-xl flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-slate-400 flex items-center gap-2 flex-wrap">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0 shadow-[0_0_8px_currentColor]"
                style={{ backgroundColor: currentActivity.primaryHex, color: currentActivity.primaryHex }}
              />
              <span className="text-slate-300 font-semibold">{currentActivity.titleAr}</span>
              <span className="text-slate-600">·</span>
              <span className="font-black text-emerald-400">
                {draftStoreName.trim() || storeName || branchName}
              </span>
              <span className="text-slate-600">·</span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-300 bg-slate-800/80 border border-slate-700/60 px-2 py-0.5 rounded-md">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>متصل لايف</span>
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-white mt-1 tracking-tight">
              غرفة العمليات والمؤشرات التنفيذية — {draftStoreName.trim() || storeName || currentActivity.titleAr}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('pos')}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-4 py-2.5 text-xs font-black text-white shadow-lg shadow-emerald-950/40 transition active:scale-95 cursor-pointer"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>فتح نقطة البيع (POS)</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-slate-700/60 bg-slate-800/80 hover:bg-slate-800 px-3.5 py-2.5 text-xs font-bold text-slate-200 transition cursor-pointer"
            >
              <BarChart3 className="h-4 w-4 text-emerald-400" />
              <span>التقارير المالية (P&L)</span>
            </button>
          </div>
        </div>

        {/* Direct Store Name Bar inside Admin Dashboard */}
        {onSaveStoreName && (
          <div className="pt-3.5 border-t border-slate-800/80 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <label className="text-xs font-black text-slate-300 flex items-center gap-1.5 shrink-0">
              <Store className="h-4 w-4 text-emerald-400" />
              <span>اسم المكان / المنشأة (يظهر في الهيدر والفاتورة وشاشة الدخول):</span>
            </label>
            <div className="flex items-center gap-2 flex-1">
              <input
                type="text"
                value={draftStoreName}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraftStoreName(val);
                  onSaveStoreName(val);
                }}
                placeholder="اكتب اسم متجرك أو مطعمك أو محلك هنا..."
                className="flex-1 rounded-xl border border-slate-700/70 bg-slate-950 px-3.5 py-2 text-xs sm:text-sm font-black text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveStoreName(draftStoreName.trim() || draftStoreName);
                  setStoreNameSavedToast(true);
                  setTimeout(() => setStoreNameSavedToast(false), 2500);
                }}
                className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs px-4 py-2.5 flex items-center gap-1.5 shadow-md shadow-emerald-950/30 transition shrink-0 cursor-pointer"
              >
                <CheckCircle className="h-4 w-4" />
                <span>{storeNameSavedToast ? 'تم تثبيت الاسم ✓' : 'حفظ الاسم'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          ROW 2: 4-COLUMN EXECUTIVE KPI STRIP (Elevated Boardroom Cards)
         ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Total Revenue */}
        <div
          onClick={() => onNavigateTab('reports')}
          className="rounded-3xl border border-slate-800/80 border-r-4 border-r-teal-500 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-5 cursor-pointer hover:border-slate-700 hover:shadow-xl transition-all flex flex-col justify-between gap-3 shadow-lg backdrop-blur-xl group"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-400 group-hover:text-slate-200 transition">صافي المبيعات</span>
            <span className="font-mono font-bold text-teal-400 bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 rounded-lg tabular-nums">
              {completedOrders.length} طلب
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono text-white tabular-nums tracking-tight">
            {formatCurrency(totalRevenue, currency, dialect)}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-2.5 border-t border-slate-800/80">
            <span>متوسط الطلب:</span>
            <span className="font-mono font-bold text-teal-300 tabular-nums">
              {formatCurrency(avgOrderValue, currency, dialect)}
            </span>
          </div>
        </div>

        {/* KPI 2: Net Profit & Margin */}
        <div
          onClick={() => onNavigateTab('reports')}
          className="rounded-3xl border border-slate-800/80 border-r-4 border-r-emerald-500 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-5 cursor-pointer hover:border-slate-700 hover:shadow-xl transition-all flex flex-col justify-between gap-3 shadow-lg backdrop-blur-xl group"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-400 group-hover:text-slate-200 transition">صافي الأرباح</span>
            <span className="font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-lg tabular-nums">
              {profitMarginPct.toFixed(0)}% هامش
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono text-emerald-400 tabular-nums tracking-tight">
            {formatCurrency(netProfit, currency, dialect)}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-2.5 border-t border-slate-800/80">
            <span>تكلفة البضاعة (COGS):</span>
            <span className="font-mono font-bold text-slate-300 tabular-nums">
              {formatCurrency(totalCOGS, currency, dialect)}
            </span>
          </div>
        </div>

        {/* KPI 3: Cash Drawer & Digital Liquidity */}
        <div
          onClick={() => onNavigateTab('expenses')}
          className="rounded-3xl border border-slate-800/80 border-r-4 border-r-amber-500 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-5 cursor-pointer hover:border-slate-700 hover:shadow-xl transition-all flex flex-col justify-between gap-3 shadow-lg backdrop-blur-xl group"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-400 group-hover:text-slate-200 transition">نقدية الدرج الفعلية</span>
            <span className="font-mono font-bold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-lg tabular-nums">
              العهدة: {openingFloat}
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono text-amber-300 tabular-nums tracking-tight">
            {formatCurrency(cashCollected + openingFloat, currency, dialect)}
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-2.5 border-t border-slate-800/80">
            <span>البطاقات والإنستا باي:</span>
            <span className="font-mono font-bold text-amber-200 tabular-nums">
              {formatCurrency(digitalCollected, currency, dialect)}
            </span>
          </div>
        </div>

        {/* KPI 4: Inventory & Audit Status */}
        <div
          onClick={() => onNavigateTab('inventory')}
          className="rounded-3xl border border-slate-800/80 border-r-4 border-r-indigo-500 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-5 cursor-pointer hover:border-slate-700 hover:shadow-xl transition-all flex flex-col justify-between gap-3 shadow-lg backdrop-blur-xl group"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-400 group-hover:text-slate-200 transition">المخزون والرقابة</span>
            <span
              className={`font-mono font-bold px-2 py-0.5 rounded-lg border tabular-nums ${
                lowStockItems.length > 0
                  ? 'text-amber-300 bg-amber-500/10 border-amber-500/20'
                  : 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
              }`}
            >
              {lowStockItems.length > 0 ? `${lowStockItems.length} نواقص` : 'مكتمل'}
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono text-white tabular-nums tracking-tight">
            {products.length} صنف مسجل
          </div>
          <div className="text-[11px] text-slate-400 flex items-center justify-between pt-2.5 border-t border-slate-800/80">
            <span>المرتجعات:</span>
            <span className="font-mono font-bold text-rose-400 tabular-nums">
              {refundedOrders.length} فواتير
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ROW 2.2: EXECUTIVE FINANCIAL CHARTS (منحنيات المبيعات والأرباح والمكسب والخسارة)
         ===================================================================== */}
      <ExecutiveFinancialCharts
        orders={orders}
        expenses={expenses}
        products={products}
        currency={currency}
        dialect={dialect}
      />

      {/* =====================================================================
          ROW 2.5: VISUAL FINANCIAL FLOW PIPELINE (مخطط التدفق المالي وقائمة الدخل اللحظية)
         ===================================================================== */}
      <div className="rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-5 sm:p-6 shadow-2xl backdrop-blur-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3.5 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center font-bold shadow-inner">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">
                مسار التدفق المالي وقائمة الدخل اللحظية (Financial Flow Pipeline)
              </h3>
              <p className="text-xs text-slate-400">
                من إجمالي المبيعات وحتى صافي النقدية الحقيقية بعد خصم تكلفة الخامات والمصروفات التشغيلية
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-black text-emerald-400 bg-emerald-500/15 border border-emerald-500/30 px-3 py-1 rounded-xl self-start sm:self-auto shadow-xs">
            كفاءة التشغيل: {totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0.0'}%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 relative">
          {/* Step 1: Gross Sales */}
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400">
              <span>١. إجمالي المبيعات (Revenue)</span>
              <span className="text-teal-400 font-mono">100%</span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono text-white tabular-nums">
              {formatCurrency(totalRevenue, currency, dialect)}
            </div>
            <div className="text-[11px] text-slate-400">
              {completedOrders.length} فاتورة مدفوعة بالكامل
            </div>
          </div>

          {/* Step 2: Cost of Goods Sold */}
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400">
              <span>٢. تكلفة البضاعة (COGS)</span>
              <span className="text-rose-400 font-mono font-bold">
                {totalRevenue > 0 ? ((totalCOGS / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono text-rose-400 tabular-nums">
              -{formatCurrency(totalCOGS, currency, dialect)}
            </div>
            <div className="text-[11px] text-slate-400">
              تكلفة الخامات والمشتريات المباعة
            </div>
          </div>

          {/* Step 3: Operating Expenses */}
          <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800/80 flex flex-col justify-between gap-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-slate-400">
              <span>٣. المصروفات التشغيلية (OPEX)</span>
              <span className="text-amber-400 font-mono font-bold">
                {totalRevenue > 0 ? ((totalExpenses / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono text-amber-300 tabular-nums">
              -{formatCurrency(totalExpenses, currency, dialect)}
            </div>
            <div className="text-[11px] text-slate-400">
              إيجار، عمالة، فواتير ونثريات
            </div>
          </div>

          {/* Step 4: True Net Cash Profit */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-950/60 to-slate-950/90 border border-emerald-500/30 flex flex-col justify-between gap-2.5 shadow-inner">
            <div className="flex items-center justify-between text-xs font-bold text-emerald-300">
              <span>٤. صافي الربح الفعلي (Net Profit)</span>
              <span className="text-emerald-400 font-mono font-black">
                {totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-black font-mono text-emerald-400 tabular-nums">
              {formatCurrency(netProfit, currency, dialect)}
            </div>
            <div className="text-[11px] text-emerald-300/90 font-bold">
              صافي التدفق المالي المتاح للتوزيع
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ROW 3: 12-COLUMN ANALYTICAL WORKSPACE
          Right 8 Cols: Data Tables & Intelligence | Left 4 Cols: Channels & Quick Modules
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* RIGHT 8 COLS: HIGH-DENSITY DATA TABLES & CHARTS */}
        <div className="lg:col-span-8 rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/95 to-slate-950/95 overflow-hidden shadow-2xl backdrop-blur-xl">
          {/* Tab Header */}
          <div className="p-4 border-b border-slate-800/80 bg-slate-950/90 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-2xl border border-slate-800/80 overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap shadow-inner">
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
                { id: 'advisor', label: isEn ? 'Smart Advisor' : 'المستشار الذكي', icon: Sparkles },
              ].map((t) => {
                const Icon = t.icon;
                const active = dashTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDashTab(t.id as any)}
                    className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                      active
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black shadow-md shadow-emerald-950/40'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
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
                  className="w-full rounded-xl border border-slate-700/70 bg-slate-950 pr-8.5 pl-8 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition"
                />
                {orderSearch && (
                  <button
                    type="button"
                    onClick={() => setOrderSearch('')}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* TAB 0: CLOSED SHIFT Z-REPORTS TABLE (VISIBLE IMMEDIATELY IN ADMIN DASHBOARD) */}
          {dashTab === 'zreports' && (
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-slate-800/80">
                <div>
                  <h3 className="text-sm font-black text-white">
                    سجل تقارير تقفيل الورديات واستلام الإيراد والمصاريف (Z-Reports)
                  </h3>
                  <p className="text-xs text-slate-400">
                    جميع الورديات التي تم تقفيلها بواسطة الكاشير مع مطابقة الكاش والفيزا وإنستا باي والمصاريف
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('reports')}
                  className="text-xs font-black text-emerald-400 hover:text-emerald-300 transition flex items-center gap-1 cursor-pointer"
                >
                  <span>فتح شاشة التقارير الكاملة</span>
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              </div>

              {zReports.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400 font-bold bg-slate-950/60 rounded-2xl border border-slate-800/80">
                  لا توجد ورديات مقفلة حتى الآن. سيتم توثيق كل وردية تلقائياً فور تقفيلها من الكاشير.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-2xl border border-slate-800/80">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-800/80 bg-slate-950 text-slate-300 font-black">
                        <th className="py-3 px-3.5">رقم الوردية والتاريخ</th>
                        <th className="py-3 px-3.5">الكاشير والفرع</th>
                        <th className="py-3 px-3.5">المصاريف الخارجة</th>
                        <th className="py-3 px-3.5">المطلوب بالسيستم</th>
                        <th className="py-3 px-3.5">المسلَّم الفعلي</th>
                        <th className="py-3 px-3.5">نتيجة المطابقة</th>
                        <th className="py-3 px-3.5">التفاصيل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 text-slate-200">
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
                          <tr key={zr.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="py-3.5 px-3.5">
                              <div className="font-mono font-black text-white">
                                {zr.shiftNumber}
                              </div>
                              <div className="text-[11px] text-slate-400">{zr.date}</div>
                            </td>
                            <td className="py-3.5 px-3.5">
                              <div className="font-bold text-white">{zr.cashierName}</div>
                              <div className="text-[11px] text-slate-400">{zr.branch}</div>
                            </td>
                            <td className="py-3.5 px-3.5">
                              <div className="font-mono font-black text-rose-400">
                                {formatCurrency(zr.drawerPayouts || 0, currency, dialect)}
                              </div>
                              {zr.extraExpensesTitle && (
                                <div className="text-[10px] text-slate-400 max-w-[180px] truncate">
                                  {zr.extraExpensesTitle}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-3.5 font-mono font-bold text-slate-300">
                              {formatCurrency(totalExpected, currency, dialect)}
                            </td>
                            <td className="py-3.5 px-3.5 font-mono font-black text-white">
                              {formatCurrency(totalActual, currency, dialect)}
                            </td>
                            <td className="py-3.5 px-3.5">
                              {Math.abs(diff) < 0.01 ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-2.5 py-1 text-[11px] font-black">
                                  ✓ مطابق تماماً
                                </span>
                              ) : diff < 0 ? (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 px-2.5 py-1 text-[11px] font-black font-mono">
                                  ⚠️ عجز {formatCurrency(Math.abs(diff), currency, dialect)}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-300 px-2.5 py-1 text-[11px] font-black font-mono">
                                  ➕ زيادة +{formatCurrency(diff, currency, dialect)}
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-3.5">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedZReport(zr)}
                                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-3 py-1.5 text-xs font-black transition cursor-pointer shadow-xs"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span>عرض التقرير</span>
                                </button>
                                {onOpenQrMenuModal && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenQrMenuModal('whatsapp_owner')}
                                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 hover:bg-emerald-500/25 text-emerald-300 px-2.5 py-1.5 text-xs font-black transition cursor-pointer"
                                    title="إرسال ملخص الوردية لواتساب المالك"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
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
                  <tr className="border-b border-slate-800/80 bg-slate-950 text-slate-400 font-bold">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">الصنف</th>
                    <th className="py-3 px-4">الكمية المباعة</th>
                    <th className="py-3 px-4">الرصيد المتبقي</th>
                    <th className="py-3 px-4">إجمالي المبيعات</th>
                    <th className="py-3 px-4">صافي الربح</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-200">
                  {topSellingItems.map((entry, idx) => (
                    <tr key={entry.product.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <img
                            src={entry.product.imageUrl}
                            alt={entry.product.nameEg}
                            referrerPolicy="no-referrer"
                            className="h-10 w-10 rounded-xl object-cover bg-slate-950 border border-slate-800 shrink-0"
                          />
                          <div>
                            <div className="font-black text-white">{entry.product.nameEg}</div>
                            <div className="text-[11px] text-slate-400 font-mono">
                              {entry.product.sku}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-black text-white tabular-nums">
                        {entry.qtySold} {entry.product.unit}
                      </td>
                      <td className="py-3.5 px-4 font-mono tabular-nums">
                        <span
                          className={`px-2 py-0.5 rounded-md font-bold ${
                            entry.product.stock <= entry.product.lowStockThreshold
                              ? 'text-amber-300 bg-amber-500/10 border border-amber-500/20'
                              : 'text-slate-300'
                          }`}
                        >
                          {entry.product.stock} {entry.product.unit}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-black text-amber-300 tabular-nums">
                        {formatCurrency(entry.revenue, currency, dialect)}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-black text-emerald-400 tabular-nums">
                        +{formatCurrency(entry.profit, currency, dialect)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: MENU ENGINEERING BCG MATRIX */}
          {dashTab === 'menu_matrix' && (
            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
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
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      matrixFilter === f.id
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-transparent shadow-md'
                        : 'bg-slate-950/80 text-slate-300 border-slate-800 hover:bg-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-800/80">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-800/80 bg-slate-950 text-slate-400 font-bold">
                      <th className="py-3 px-3.5">الصنف</th>
                      <th className="py-3 px-3.5">التصنيف</th>
                      <th className="py-3 px-3.5">الكمية</th>
                      <th className="py-3 px-3.5">هامش الربح</th>
                      <th className="py-3 px-3.5">إجمالي الربح</th>
                      <th className="py-3 px-3.5">التوصية الإدارية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-200">
                    {filteredMatrixItems.map((item) => (
                      <tr key={item.product.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-3 px-3.5 font-black text-white">
                          {item.product.nameEg}
                        </td>
                        <td className={`py-3 px-3.5 font-bold ${
                          item.quadrant === 'stars'
                            ? 'text-emerald-400'
                            : item.quadrant === 'plowhorses'
                            ? 'text-sky-400'
                            : item.quadrant === 'puzzles'
                            ? 'text-amber-300'
                            : 'text-rose-400'
                        }`}>
                          {item.meta.label}
                        </td>
                        <td className="py-3 px-3.5 font-mono tabular-nums text-slate-300">{item.qtySold}</td>
                        <td className="py-3 px-3.5 font-mono font-black text-emerald-400 tabular-nums">
                          {item.marginPct}%
                        </td>
                        <td className="py-3 px-3.5 font-mono font-black text-amber-300 tabular-nums">
                          {formatCurrency(item.totalItemProfit, currency, dialect)}
                        </td>
                        <td className="py-3 px-3.5 text-slate-300">{item.meta.action}</td>
                      </tr>
                    ))}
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
                  <tr className="border-b border-slate-800/80 bg-slate-950 text-slate-400 font-bold">
                    <th className="py-3 px-4">رقم الفاتورة</th>
                    <th className="py-3 px-4">الأصناف</th>
                    <th className="py-3 px-4">القناة والدفع</th>
                    <th className="py-3 px-4">الإجمالي</th>
                    <th className="py-3 px-4">الحالة</th>
                    <th className="py-3 px-4">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-200">
                  {filteredRecentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-emerald-400 tabular-nums">
                        {o.orderNumber}
                        <div className="text-[10px] text-slate-500 font-normal">{o.timestamp}</div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs truncate font-semibold text-slate-200">
                        {o.items
                          .map((i) => `${i.quantity}× ${i.product.nameEg || i.product.nameAr}`)
                          .join(' ، ')}
                      </td>
                      <td className="py-3.5 px-4 text-slate-300">
                        <div>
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
                              ? 'شحن وتوصيل بن'
                              : 'بيع وطحن بالمحمصة'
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
                        <div className="text-[11px] text-slate-400">
                          {o.paymentMethod === 'card'
                            ? 'فيزا بنكية'
                            : o.paymentMethod === 'cash'
                            ? 'نقدي (كاش)'
                            : 'محفظة / إنستا باي'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono font-black text-white tabular-nums">
                        {formatCurrency(o.total, currency, dialect)}
                      </td>
                      <td className="py-3.5 px-4">
                        {o.status === 'refunded' ? (
                          <span className="text-rose-400 font-bold">مسترجع</span>
                        ) : (
                          <span className="text-emerald-400 font-bold inline-flex items-center gap-1">
                            <CheckCircle className="h-3.5 w-3.5" />
                            <span>مكتمل</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <button
                          type="button"
                          onClick={() => onViewOrderReceipt(o)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/60 bg-slate-800/80 hover:bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200 transition cursor-pointer"
                        >
                          <Printer className="h-3.5 w-3.5 text-emerald-400" />
                          <span>البون</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 4: PEAK HOURS CHART */}
          {dashTab === 'hours' && (
            <div className="p-6">
              <div className="grid grid-cols-8 gap-3 items-end h-48 border-b border-slate-800/80 pb-3">
                {hourlySales.map((h, idx) => {
                  const heightPercent = Math.round((h.amount / maxSalesHour) * 100);
                  const isPeak = h.amount === maxSalesHour;
                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <div className="text-[10px] text-slate-400 font-mono font-bold tabular-nums">
                        {h.ordersCount} طلب
                      </div>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[42px] rounded-t-xl transition-all ${
                          isPeak
                            ? 'bg-gradient-to-t from-emerald-600 to-teal-400 shadow-[0_0_15px_rgba(16,185,129,0.35)]'
                            : 'bg-slate-800 hover:bg-slate-700'
                        }`}
                      />
                      <span className="text-[11px] text-slate-300 font-mono font-bold">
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
            <div className="p-5 space-y-6">
              {/* Advisor Header & Summary Cards */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-950/40">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-white">
                      {isEn ? 'Smart Business Advisor & Depletion Intelligence' : 'المستشار التجاري الذكي وتحليل سرعة سحب المخزون'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {isEn
                        ? 'Predicts stockouts in days via Daily Burn Rate & identifies tied-up capital in dead stock'
                        : 'توقع موعد نفاد الأصناف بالأيام استناداً لمعدل السحب اليومي وكشف رأس المال المجمد في الرواكد'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('inventory')}
                  className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-3.5 py-2 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Package className="h-4 w-4" />
                  <span>{isEn ? 'Manage Inventory' : 'إدارة المخزون والتوريد'}</span>
                </button>
              </div>

              {/* 4 Quick Stat KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-800/50">
                  <div className="flex items-center justify-between text-xs font-bold text-rose-300">
                    <span>{isEn ? 'Critical Stockouts' : 'خطر نفاد وشيك'}</span>
                    <Flame className="h-4 w-4 text-rose-400" />
                  </div>
                  <div className="text-2xl font-black font-mono text-rose-200 mt-1">
                    {advisorReport.criticalStockouts.length}
                  </div>
                  <div className="text-[10px] text-rose-400 font-bold mt-0.5">
                    {isEn ? '< 3 days remaining' : 'أقل من 3 أيام أو نافد'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-800/50">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                    <span>{isEn ? 'Reorder Alert' : 'تنبيه إعادة طلب'}</span>
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-black font-mono text-amber-200 mt-1">
                    {advisorReport.warningStockouts.length}
                  </div>
                  <div className="text-[10px] text-amber-400 font-bold mt-0.5">
                    {isEn ? '< 7 days remaining' : 'أقل من أسبوع'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-sky-950/40 border border-sky-800/50">
                  <div className="flex items-center justify-between text-xs font-bold text-sky-300">
                    <span>{isEn ? 'Dead Stock Items' : 'أصناف راكدة'}</span>
                    <Snowflake className="h-4 w-4 text-sky-400" />
                  </div>
                  <div className="text-2xl font-black font-mono text-sky-200 mt-1">
                    {advisorReport.deadStockItems.length}
                  </div>
                  <div className="text-[10px] text-sky-400 font-bold mt-0.5">
                    {isEn ? 'Zero movement' : 'بدون أي مبيعات حديثة'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-800/50">
                  <div className="flex items-center justify-between text-xs font-bold text-indigo-300">
                    <span>{isEn ? 'Frozen Capital' : 'رأس مال مجمد'}</span>
                    <Wallet className="h-4 w-4 text-indigo-400" />
                  </div>
                  <div className="text-lg font-black font-mono text-indigo-200 mt-1">
                    {formatCurrency(advisorReport.totalDeadCapitalEgp, currency, dialect)}
                  </div>
                  <div className="text-[10px] text-indigo-400 font-bold mt-0.5">
                    {isEn ? 'Requires liquidation promo' : 'يوصى بتصريفه في كومبو'}
                  </div>
                </div>
              </div>

              {/* Actionable Insights List */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-slate-200 flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-amber-400" />
                  <span>{isEn ? 'Priority Actionable Recommendations' : 'توصيات التشغيل التلقائية ذات الأولوية القصوى'}</span>
                </h4>

                <div className="space-y-2">
                  {advisorReport.criticalStockouts.slice(0, 3).map((item) => (
                    <div
                      key={item.productId}
                      className="p-3.5 rounded-2xl bg-rose-950/30 border border-rose-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-white">{isEn ? item.nameEn : item.nameAr}</span>
                          <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black">
                            {isEn ? item.statusEn : item.statusAr}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 font-medium">
                          {isEn ? item.actionRecommendationEn : item.actionRecommendationAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right sm:text-left">
                          <div className="text-[10px] text-slate-400 font-bold">{isEn ? 'Daily Burn Rate' : 'معدل السحب'}</div>
                          <div className="font-mono font-black text-white">
                            {item.dailyBurnRate} {item.unit}/{isEn ? 'day' : 'يوم'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('suppliers')}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-black text-xs hover:bg-rose-500 transition cursor-pointer"
                        >
                          {isEn ? 'Order Restock' : 'طلب توريد'}
                        </button>
                      </div>
                    </div>
                  ))}

                  {advisorReport.deadStockItems.slice(0, 2).map((item) => (
                    <div
                      key={item.productId}
                      className="p-3.5 rounded-2xl bg-sky-950/30 border border-sky-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-white">{isEn ? item.nameEn : item.nameAr}</span>
                          <span className="px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-black">
                            {isEn ? item.statusEn : item.statusAr}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 font-medium">
                          {isEn ? item.actionRecommendationEn : item.actionRecommendationAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right sm:text-left">
                          <div className="text-[10px] text-slate-400 font-bold">{isEn ? 'Stock Quantity' : 'الرصيد الراكد'}</div>
                          <div className="font-mono font-black text-white">
                            {item.currentStock} {item.unit}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('pos')}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs hover:bg-amber-400 transition cursor-pointer"
                        >
                          {isEn ? 'Create Combo' : 'إدراج بكومبو'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Comprehensive Product Velocity Table */}
              <div className="space-y-2 pt-2 border-t border-slate-800/80">
                <h4 className="text-xs font-black text-slate-200">
                  {isEn ? 'Inventory Velocity & Stockout Risk Table' : 'جدول سرعة دوران المخزون ومخاطر النفاد'}
                </h4>
                <div className="overflow-x-auto rounded-2xl border border-slate-800/80">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-950 text-[11px] font-black text-slate-400 border-b border-slate-800/80">
                      <tr>
                        <th className="py-3 px-3.5">{isEn ? 'Product' : 'الصنف'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Current Stock' : 'الرصيد الحالي'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Daily Burn' : 'السحب اليومي'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Depletion In' : 'ينفد خلال'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Status' : 'الحالة'}</th>
                        <th className="py-3 px-3.5">{isEn ? 'Recommendation' : 'التوصية'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-medium text-slate-200">
                      {[...advisorReport.criticalStockouts, ...advisorReport.warningStockouts, ...advisorReport.deadStockItems]
                        .slice(0, 10)
                        .map((p) => (
                          <tr key={p.productId} className="hover:bg-slate-800/40 transition-colors">
                            <td className="py-3 px-3.5 font-black text-white">
                              {isEn ? p.nameEn : p.nameAr}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-bold text-slate-300">
                              {p.currentStock} {p.unit}
                            </td>
                            <td className="py-3 px-3.5 font-mono text-slate-400">
                              {p.dailyBurnRate} {p.unit}/{isEn ? 'd' : 'يوم'}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-black text-white">
                              {p.daysUntilStockout >= 999
                                ? (isEn ? 'N/A' : 'غير محدد')
                                : `${p.daysUntilStockout} ${isEn ? 'days' : 'يوم'}`}
                            </td>
                            <td className="py-3 px-3.5">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                  p.status === 'critical'
                                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                                    : p.status === 'warning'
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                    : 'bg-sky-500/20 text-sky-300 border border-sky-500/30'
                                }`}
                              >
                                {isEn ? p.statusEn : p.statusAr}
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-[11px] text-slate-400 max-w-xs truncate">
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
          <div className="rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-5 space-y-4 shadow-2xl backdrop-blur-xl">
            <h3 className="text-sm font-black text-white border-b border-slate-800/80 pb-3">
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
                          .reduce((acc, i) => acc + i.product.price * i.quantity, 0),
                      0
                    );
                    const ptRev = completedOrders.reduce(
                      (s, o) =>
                        s +
                        o.items
                          .filter((i) => i.product.category === 'espresso_drinks')
                          .reduce((acc, i) => acc + i.product.price * i.quantity, 0),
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
                        ? 'مبيعات وطحن البن المباشر بالمحمصة'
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
                        ? 'شحن وتوصيل طلبات البن والتوابل'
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
                  <div
                    key={idx}
                    onClick={() => onNavigateTab(ch.tab)}
                    className="space-y-2 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-300 group-hover:text-emerald-400 transition">
                        <Icon className="h-4 w-4 text-emerald-400" />
                        <span>{ch.label}</span>
                        <span className="text-slate-500 font-mono">({ch.count})</span>
                      </span>
                      <span className="font-mono font-bold text-white tabular-nums">
                        {formatCurrency(ch.amount, currency, dialect)} ({ch.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-950 overflow-hidden border border-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500"
                        style={{ width: `${Math.max(4, ch.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Direct ERP Modules Directory */}
          <div className="rounded-3xl border border-slate-800/80 bg-gradient-to-b from-slate-900/95 to-slate-950/95 p-5 space-y-3 shadow-2xl backdrop-blur-xl">
            <h3 className="text-sm font-black text-white border-b border-slate-800/80 pb-3">
              إدارات النظام الأساسية
            </h3>

            <div className="divide-y divide-slate-800/60">
              {erpModulesList.map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => onNavigateTab(mod.id)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-right hover:bg-slate-800/40 rounded-2xl px-2.5 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-slate-950 group-hover:bg-gradient-to-tr group-hover:from-emerald-600 group-hover:to-teal-600 text-emerald-400 group-hover:text-white flex items-center justify-center shrink-0 transition-all border border-slate-800">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-200 group-hover:text-white transition truncate">
                          {mod.title}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">{mod.sub}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-mono font-bold text-slate-400 tabular-nums">
                        {mod.stat}
                      </span>
                      <ChevronLeft className="h-3.5 w-3.5 text-slate-500 group-hover:text-emerald-400 transition" />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md overflow-y-auto"
          dir="rtl"
        >
          <div className="w-full max-w-xl rounded-3xl bg-slate-900 border border-slate-700/80 shadow-2xl overflow-hidden my-auto">
            <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white px-6 py-4 flex items-center justify-between shadow-md">
              <div>
                <h3 className="text-base font-black flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  <span>تقرير تقفيل الوردية التفصيلي ({selectedZReport.shiftNumber})</span>
                </h3>
                <p className="text-xs text-emerald-100 mt-0.5">
                  {selectedZReport.date} · {selectedZReport.branch}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedZReport(null)}
                className="h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-200">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-950 p-4 rounded-2xl border border-slate-800">
                <div>
                  <span className="text-slate-400 block text-[11px]">اسم الكاشير:</span>
                  <strong className="text-white font-black text-sm">
                    {selectedZReport.cashierName}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">عهدة بداية الوردية:</span>
                  <strong className="font-mono text-white font-black text-sm">
                    {formatCurrency(selectedZReport.openingCash, currency, dialect)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block text-[11px]">إجمالي مبيعات الوردية:</span>
                  <strong className="font-mono text-emerald-400 font-black text-sm">
                    {formatCurrency(selectedZReport.totalShiftSales, currency, dialect)}
                  </strong>
                  <span className="text-[10px] text-slate-400 block font-mono">
                    ({selectedZReport.ordersCount} فاتورة)
                  </span>
                </div>
              </div>

              {/* Shift Expenses Box */}
              <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-black text-rose-300">
                    إجمالي المصاريف الخارجة من الدرج بالوردية:
                  </span>
                  <strong className="font-mono text-sm font-black text-rose-400">
                    {formatCurrency(selectedZReport.drawerPayouts || 0, currency, dialect)}
                  </strong>
                </div>
                <div className="text-slate-300 font-medium text-[11px]">
                  بيان المصاريف:{' '}
                  {selectedZReport.extraExpensesTitle ||
                    selectedZReport.notes ||
                    'لا توجد مصاريف مسجلة في هذه الوردية'}
                </div>
              </div>

              {/* Comparison Table: Expected vs Actual */}
              <div className="overflow-x-auto rounded-2xl border border-slate-800">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-slate-950 border-b border-slate-800 font-black text-slate-300">
                      <th className="py-3 px-3.5">وسيلة الدفع</th>
                      <th className="py-3 px-3.5">المطلوب بالسيستم</th>
                      <th className="py-3 px-3.5">المسلَّم من الكاشير</th>
                      <th className="py-3 px-3.5">الفرق (عجز / زيادة)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 font-mono text-slate-200">
                    <tr>
                      <td className="py-3 px-3.5 font-sans font-black text-white">
                        💵 النقدية بالدرج (كاش)
                      </td>
                      <td className="py-3 px-3.5 text-slate-300">
                        {formatCurrency(selectedZReport.expectedCash, currency, dialect)}
                      </td>
                      <td className="py-3 px-3.5 font-black text-white">
                        {formatCurrency(selectedZReport.actualCashCounted, currency, dialect)}
                      </td>
                      <td
                        className={`py-3 px-3.5 font-black ${
                          selectedZReport.difference < 0
                            ? 'text-rose-400'
                            : selectedZReport.difference > 0
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                        }`}
                      >
                        {formatCurrency(selectedZReport.difference, currency, dialect)}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3.5 font-sans font-black text-white">
                        💳 ماكينة الفيزا (الكارت)
                      </td>
                      <td className="py-3 px-3.5 text-slate-300">
                        {formatCurrency(selectedZReport.visaTotal, currency, dialect)}
                      </td>
                      <td className="py-3 px-3.5 font-black text-white">
                        {formatCurrency(
                          selectedZReport.actualVisaCounted ?? selectedZReport.visaTotal,
                          currency,
                          dialect
                        )}
                      </td>
                      <td className="py-3 px-3.5 font-black text-white">
                        {formatCurrency(
                          selectedZReport.visaDifference ?? 0,
                          currency,
                          dialect
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3 px-3.5 font-sans font-black text-white">
                        📱 إنستا باي والمحافظ
                      </td>
                      <td className="py-3 px-3.5 text-slate-300">
                        {formatCurrency(selectedZReport.instapayTotal, currency, dialect)}
                      </td>
                      <td className="py-3 px-3.5 font-black text-white">
                        {formatCurrency(
                          selectedZReport.actualInstapayCounted ??
                            selectedZReport.instapayTotal,
                          currency,
                          dialect
                        )}
                      </td>
                      <td className="py-3 px-3.5 font-black text-white">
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

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white px-4 py-2.5 text-xs font-black flex items-center gap-1.5 transition cursor-pointer shadow-md shadow-emerald-950/30"
                >
                  <Printer className="h-4 w-4" />
                  <span>طباعة تقرير التقفيل</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedZReport(null)}
                  className="rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 px-4 py-2.5 text-xs font-bold transition cursor-pointer"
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
