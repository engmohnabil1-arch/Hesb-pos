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
  onSaveStoreName,
  openingFloat = 1500,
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
          ROW 1: CLEAN EXECUTIVE HEADER BAR + DIRECT STORE NAME EDITOR
         ===================================================================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold text-slate-500 flex items-center gap-2 flex-wrap">
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: currentActivity.primaryHex }}
              />
              <span>{currentActivity.titleAr}</span>
              <span>·</span>
              <span className="font-black text-slate-900">
                {draftStoreName.trim() || storeName || branchName}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-0.5">
              لوحة المؤشرات وملخص العمليات — {draftStoreName.trim() || storeName || currentActivity.titleAr}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('pos')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0F4C5C] hover:bg-[#0D9488] px-4 py-2 text-xs font-black text-white transition cursor-pointer"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>فتح نقطة البيع</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-800 transition cursor-pointer"
            >
              <BarChart3 className="h-4 w-4 text-[#0F4C5C]" />
              <span>التقارير المالية</span>
            </button>

            {onOpenQrMenuModal && (
              <button
                type="button"
                onClick={() => onOpenQrMenuModal('whatsapp_owner')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-black text-white shadow-2xs transition cursor-pointer whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4 shrink-0" />
                <span>تقرير واتساب الفوري</span>
              </button>
            )}
          </div>
        </div>

        {/* Direct Store Name Bar inside Admin Dashboard */}
        {onSaveStoreName && (
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <label className="text-xs font-black text-slate-700 flex items-center gap-1.5 shrink-0">
              <Store className="h-4 w-4 text-[#0F4C5C]" />
              <span>اسم المكان / النشاط التجاري (يظهر في الهيدر والفاتورة وشاشة الدخول):</span>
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
                placeholder="اكتب اسم مكانك أو مطعمك أو محلك هنا..."
                className="flex-1 rounded-xl border-2 border-slate-200 bg-slate-50 focus:bg-white px-3.5 py-2 text-xs sm:text-sm font-black text-slate-900 focus:outline-none focus:border-[#0F4C5C]"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveStoreName(draftStoreName.trim() || draftStoreName);
                  setStoreNameSavedToast(true);
                  setTimeout(() => setStoreNameSavedToast(false), 2500);
                }}
                className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs px-4 py-2.5 flex items-center gap-1.5 transition shrink-0 cursor-pointer"
              >
                <CheckCircle className="h-4 w-4" />
                <span>{storeNameSavedToast ? 'تم تثبيت الاسم ✓' : 'حفظ الاسم'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =====================================================================
          ROW 2: 4-COLUMN EXECUTIVE KPI STRIP (Single-Elevation, Tabular Nums)
         ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* KPI 1: Total Revenue */}
        <div
          onClick={() => onNavigateTab('reports')}
          className="rounded-2xl border border-slate-200 border-r-4 border-r-[#0F4C5C] bg-white p-4 sm:p-5 cursor-pointer hover:border-slate-300 transition-colors flex flex-col justify-between gap-2.5 sm:gap-3 shadow-2xs"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-500">صافي المبيعات</span>
            <span className="font-mono font-bold text-[#0F4C5C] tabular-nums">
              {completedOrders.length} طلب
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 tabular-nums">
            {formatCurrency(totalRevenue, currency, dialect)}
          </div>
          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
            <span>متوسط الطلب:</span>
            <span className="font-mono font-bold text-slate-800 tabular-nums">
              {formatCurrency(avgOrderValue, currency, dialect)}
            </span>
          </div>
        </div>

        {/* KPI 2: Net Profit & Margin */}
        <div
          onClick={() => onNavigateTab('reports')}
          className="rounded-2xl border border-slate-200 border-r-4 border-r-emerald-600 bg-white p-4 sm:p-5 cursor-pointer hover:border-slate-300 transition-colors flex flex-col justify-between gap-2.5 sm:gap-3 shadow-2xs"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-500">صافي الربح</span>
            <span className="font-mono font-bold text-emerald-700 tabular-nums">
              {profitMarginPct.toFixed(0)}%
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono text-emerald-700 tabular-nums">
            {formatCurrency(netProfit, currency, dialect)}
          </div>
          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
            <span>تكلفة المبيعات:</span>
            <span className="font-mono font-bold text-slate-800 tabular-nums">
              {formatCurrency(totalCOGS, currency, dialect)}
            </span>
          </div>
        </div>

        {/* KPI 3: Cash Drawer & Digital Liquidity */}
        <div
          onClick={() => onNavigateTab('expenses')}
          className="rounded-2xl border border-slate-200 border-r-4 border-r-amber-500 bg-white p-4 sm:p-5 cursor-pointer hover:border-slate-300 transition-colors flex flex-col justify-between gap-2.5 sm:gap-3 shadow-2xs"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-500">نقدية الدرج</span>
            <span className="font-mono font-bold text-amber-700 tabular-nums">
              العهدة: {openingFloat}
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 tabular-nums">
            {formatCurrency(cashCollected + openingFloat, currency, dialect)}
          </div>
          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
            <span>البطاقات والمحافظ:</span>
            <span className="font-mono font-bold text-slate-800 tabular-nums">
              {formatCurrency(digitalCollected, currency, dialect)}
            </span>
          </div>
        </div>

        {/* KPI 4: Inventory & Audit Status */}
        <div
          onClick={() => onNavigateTab('inventory')}
          className="rounded-2xl border border-slate-200 border-r-4 border-r-slate-800 bg-white p-4 sm:p-5 cursor-pointer hover:border-slate-300 transition-colors flex flex-col justify-between gap-2.5 sm:gap-3 shadow-2xs"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-500">المخزون</span>
            <span
              className={`font-mono font-bold tabular-nums ${
                lowStockItems.length > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {lowStockItems.length > 0 ? `${lowStockItems.length} نواقص` : 'مكتمل'}
            </span>
          </div>
          <div className="text-xl sm:text-2xl font-black font-mono text-slate-900 tabular-nums">
            {products.length} صنف
          </div>
          <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
            <span>المرتجعات:</span>
            <span className="font-mono font-bold text-rose-600 tabular-nums">
              {refundedOrders.length}
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ROW 3: 12-COLUMN ANALYTICAL WORKSPACE
          Right 8 Cols: Data Tables & Intelligence | Left 4 Cols: Channels & Quick Modules
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* RIGHT 8 COLS: HIGH-DENSITY DATA TABLES & CHARTS */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          {/* Tab Header */}
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap">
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
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold whitespace-nowrap transition-all ${
                      active
                        ? 'bg-[#0F4C5C] text-white font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {dashTab === 'orders' && (
              <div className="relative w-full sm:w-56">
                <Search className="absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="بحث برقم الفاتورة أو الصنف..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 pr-8 pl-3 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          {/* TAB 0: CLOSED SHIFT Z-REPORTS TABLE (VISIBLE IMMEDIATELY IN ADMIN DASHBOARD) */}
          {dashTab === 'zreports' && (
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900">
                    سجل تقارير تقفيل الورديات واستلام الإيراد والمصاريف (Z-Reports)
                  </h3>
                  <p className="text-xs text-slate-500">
                    جميع الورديات التي تم تقفيلها بواسطة الكاشير مع مطابقة الكاش والفيزا وإنستا باي والمصاريف
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('reports')}
                  className="text-xs font-black text-[#0F4C5C] hover:underline"
                >
                  فتح شاشة التقارير الكاملة &larr;
                </button>
              </div>

              {zReports.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 font-bold bg-slate-50 rounded-2xl border border-slate-200">
                  لا توجد ورديات مقفلة حتى الآن.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-right text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-black">
                        <th className="py-3 px-3">رقم الوردية والتاريخ</th>
                        <th className="py-3 px-3">الكاشير والفرع</th>
                        <th className="py-3 px-3">المصاريف الخارجة</th>
                        <th className="py-3 px-3">المطلوب بالسيستم</th>
                        <th className="py-3 px-3">المسلَّم الفعلي</th>
                        <th className="py-3 px-3">نتيجة المطابقة</th>
                        <th className="py-3 px-3">التفاصيل</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 text-slate-800">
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
                          <tr key={zr.id} className="hover:bg-slate-50">
                            <td className="py-3 px-3">
                              <div className="font-mono font-black text-slate-900">
                                {zr.shiftNumber}
                              </div>
                              <div className="text-[11px] text-slate-500">{zr.date}</div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-bold text-slate-900">{zr.cashierName}</div>
                              <div className="text-[11px] text-slate-500">{zr.branch}</div>
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-mono font-black text-rose-700">
                                {formatCurrency(zr.drawerPayouts || 0, currency, dialect)}
                              </div>
                              {zr.extraExpensesTitle && (
                                <div className="text-[10px] text-slate-600 max-w-[180px] truncate">
                                  {zr.extraExpensesTitle}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-slate-700">
                              {formatCurrency(totalExpected, currency, dialect)}
                            </td>
                            <td className="py-3 px-3 font-mono font-black text-slate-900">
                              {formatCurrency(totalActual, currency, dialect)}
                            </td>
                            <td className="py-3 px-3">
                              {Math.abs(diff) < 0.01 ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-1 text-[11px] font-black">
                                  ✓ مطابق تماماً
                                </span>
                              ) : diff < 0 ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 text-rose-800 px-2.5 py-1 text-[11px] font-black font-mono">
                                  ⚠️ عجز {formatCurrency(Math.abs(diff), currency, dialect)}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-1 text-[11px] font-black font-mono">
                                  ➕ زيادة +{formatCurrency(diff, currency, dialect)}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedZReport(zr)}
                                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white px-3 py-1.5 text-xs font-black transition cursor-pointer"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span>عرض التقرير</span>
                                </button>
                                {onOpenQrMenuModal && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenQrMenuModal('whatsapp_owner')}
                                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1.5 text-xs font-black transition cursor-pointer"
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
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold">
                    <th className="py-3 px-4">#</th>
                    <th className="py-3 px-4">الصنف</th>
                    <th className="py-3 px-4">الكمية المباعة</th>
                    <th className="py-3 px-4">الرصيد المتبقي</th>
                    <th className="py-3 px-4">إجمالي المبيعات</th>
                    <th className="py-3 px-4">صافي الربح</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {topSellingItems.map((entry, idx) => (
                    <tr key={entry.product.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-400 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={entry.product.imageUrl}
                            alt={entry.product.nameEg}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded-lg object-cover bg-slate-100 border border-slate-200 shrink-0"
                          />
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
                          className={
                            entry.product.stock <= entry.product.lowStockThreshold
                              ? 'text-amber-700 font-bold'
                              : 'text-slate-600'
                          }
                        >
                          {entry.product.stock} {entry.product.unit}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-black text-slate-900 tabular-nums">
                        {formatCurrency(entry.revenue, currency, dialect)}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-700 tabular-nums">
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
            <div className="p-4 space-y-4">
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
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      matrixFilter === f.id
                        ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold">
                      <th className="py-2.5 px-3">الصنف</th>
                      <th className="py-2.5 px-3">التصنيف</th>
                      <th className="py-2.5 px-3">الكمية</th>
                      <th className="py-2.5 px-3">هامش الربح</th>
                      <th className="py-2.5 px-3">إجمالي الربح</th>
                      <th className="py-2.5 px-3">التوصية الإدارية</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredMatrixItems.map((item) => (
                      <tr key={item.product.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {item.product.nameEg}
                        </td>
                        <td className={`py-2.5 px-3 font-bold ${item.meta.colorClass}`}>
                          {item.meta.label}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums">{item.qtySold}</td>
                        <td className="py-2.5 px-3 font-mono font-bold text-emerald-700 tabular-nums">
                          {item.marginPct}%
                        </td>
                        <td className="py-2.5 px-3 font-mono font-black text-slate-900 tabular-nums">
                          {formatCurrency(item.totalItemProfit, currency, dialect)}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600">{item.meta.action}</td>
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
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-bold">
                    <th className="py-3 px-4">رقم الفاتورة</th>
                    <th className="py-3 px-4">الأصناف</th>
                    <th className="py-3 px-4">القناة والدفع</th>
                    <th className="py-3 px-4">الإجمالي</th>
                    <th className="py-3 px-4">الحالة</th>
                    <th className="py-3 px-4">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredRecentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900 tabular-nums">
                        {o.orderNumber}
                        <div className="text-[10px] text-slate-400 font-normal">{o.timestamp}</div>
                      </td>
                      <td className="py-3 px-4 max-w-xs truncate font-semibold text-slate-800">
                        {o.items
                          .map((i) => `${i.quantity}× ${i.product.nameEg || i.product.nameAr}`)
                          .join(' ، ')}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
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
                      <td className="py-3 px-4 font-mono font-black text-slate-900 tabular-nums">
                        {formatCurrency(o.total, currency, dialect)}
                      </td>
                      <td className="py-3 px-4">
                        {o.status === 'refunded' ? (
                          <span className="text-rose-600 font-bold">مسترجع</span>
                        ) : (
                          <span className="text-emerald-700 font-bold inline-flex items-center gap-1">
                            <CheckCircle className="h-3.5 w-3.5" />
                            <span>مكتمل</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onViewOrderReceipt(o)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-800"
                        >
                          <Printer className="h-3.5 w-3.5 text-[#0F4C5C]" />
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
              <div className="grid grid-cols-8 gap-3 items-end h-48 border-b border-slate-200 pb-3">
                {hourlySales.map((h, idx) => {
                  const heightPercent = Math.round((h.amount / maxSalesHour) * 100);
                  const isPeak = h.amount === maxSalesHour;
                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <div className="text-[10px] text-slate-600 font-mono font-bold tabular-nums">
                        {h.ordersCount} طلب
                      </div>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[38px] rounded-t-lg transition-all ${
                          isPeak ? 'bg-[#0F4C5C]' : 'bg-slate-200'
                        }`}
                      />
                      <span className="text-[11px] text-slate-700 font-mono font-bold">
                        {h.hour}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 5: SMART BUSINESS ADVISOR (Daily Burn Rate, Depletion Days, Dead Stock Liquidation) */}
          {dashTab === 'advisor' && (
            <div className="p-5 space-y-6">
              {/* Advisor Header & Summary Cards */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-[#0F4C5C] to-teal-500 text-white flex items-center justify-center shadow-sm">
                    <Sparkles className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-black text-slate-900">
                      {isEn ? 'Smart Business Advisor & Depletion Intelligence' : 'المستشار التجاري الذكي وتحليل سرعة سحب المخزون'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {isEn
                        ? 'Predicts stockouts in days via Daily Burn Rate & identifies tied-up capital in dead stock'
                        : 'توقع موعد نفاد الأصناف بالأيام استناداً لمعدل السحب اليومي وكشف رأس المال المجمد في الرواكد'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('inventory')}
                  className="rounded-xl bg-[#0F4C5C] hover:bg-teal-900 text-white px-3.5 py-2 text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Package className="h-4 w-4" />
                  <span>{isEn ? 'Manage Inventory' : 'إدارة المخزون والتوريد'}</span>
                </button>
              </div>

              {/* 4 Quick Stat KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
                  <div className="flex items-center justify-between text-xs font-bold text-rose-700">
                    <span>{isEn ? 'Critical Stockouts' : 'خطر نفاد وشيك'}</span>
                    <Flame className="h-4 w-4 text-rose-600" />
                  </div>
                  <div className="text-2xl font-black font-mono text-rose-900 mt-1">
                    {advisorReport.criticalStockouts.length}
                  </div>
                  <div className="text-[10px] text-rose-600 font-bold mt-0.5">
                    {isEn ? '< 3 days remaining' : 'أقل من 3 أيام أو نافد'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                  <div className="flex items-center justify-between text-xs font-bold text-amber-700">
                    <span>{isEn ? 'Reorder Alert' : 'تنبيه إعادة طلب'}</span>
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-black font-mono text-amber-900 mt-1">
                    {advisorReport.warningStockouts.length}
                  </div>
                  <div className="text-[10px] text-amber-600 font-bold mt-0.5">
                    {isEn ? '< 7 days remaining' : 'أقل من أسبوع'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-200">
                  <div className="flex items-center justify-between text-xs font-bold text-sky-700">
                    <span>{isEn ? 'Dead Stock Items' : 'أصناف راكدة'}</span>
                    <Snowflake className="h-4 w-4 text-sky-600" />
                  </div>
                  <div className="text-2xl font-black font-mono text-sky-900 mt-1">
                    {advisorReport.deadStockItems.length}
                  </div>
                  <div className="text-[10px] text-sky-600 font-bold mt-0.5">
                    {isEn ? 'Zero movement' : 'بدون أي مبيعات حديثة'}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-indigo-50 border border-indigo-200">
                  <div className="flex items-center justify-between text-xs font-bold text-indigo-700">
                    <span>{isEn ? 'Frozen Capital' : 'رأس مال مجمد'}</span>
                    <Wallet className="h-4 w-4 text-indigo-600" />
                  </div>
                  <div className="text-lg font-black font-mono text-indigo-950 mt-1">
                    {formatCurrency(advisorReport.totalDeadCapitalEgp, currency, dialect)}
                  </div>
                  <div className="text-[10px] text-indigo-600 font-bold mt-0.5">
                    {isEn ? 'Requires liquidation promo' : 'يوصى بتصريفه في كومبو'}
                  </div>
                </div>
              </div>

              {/* Actionable Insights List */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-amber-500" />
                  <span>{isEn ? 'Priority Actionable Recommendations' : 'توصيات التشغيل التلقائية ذات الأولوية القصوى'}</span>
                </h4>

                <div className="space-y-2">
                  {advisorReport.criticalStockouts.slice(0, 3).map((item) => (
                    <div
                      key={item.productId}
                      className="p-3.5 rounded-2xl bg-rose-50/60 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-slate-900">{isEn ? item.nameEn : item.nameAr}</span>
                          <span className="px-2 py-0.5 rounded-md bg-rose-600 text-white text-[10px] font-black">
                            {isEn ? item.statusEn : item.statusAr}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-bold">
                          {isEn ? item.actionRecommendationEn : item.actionRecommendationAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right sm:text-left">
                          <div className="text-[10px] text-slate-500 font-bold">{isEn ? 'Daily Burn Rate' : 'معدل السحب'}</div>
                          <div className="font-mono font-black text-slate-900">
                            {item.dailyBurnRate} {item.unit}/{isEn ? 'day' : 'يوم'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('suppliers')}
                          className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-black text-xs hover:bg-rose-700 transition"
                        >
                          {isEn ? 'Order Restock' : 'طلب توريد'}
                        </button>
                      </div>
                    </div>
                  ))}

                  {advisorReport.deadStockItems.slice(0, 2).map((item) => (
                    <div
                      key={item.productId}
                      className="p-3.5 rounded-2xl bg-sky-50/60 border border-sky-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-slate-900">{isEn ? item.nameEn : item.nameAr}</span>
                          <span className="px-2 py-0.5 rounded-md bg-sky-600 text-white text-[10px] font-black">
                            {isEn ? item.statusEn : item.statusAr}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 font-bold">
                          {isEn ? item.actionRecommendationEn : item.actionRecommendationAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="text-right sm:text-left">
                          <div className="text-[10px] text-slate-500 font-bold">{isEn ? 'Stock Quantity' : 'الرصيد الراكد'}</div>
                          <div className="font-mono font-black text-slate-900">
                            {item.currentStock} {item.unit}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('pos')}
                          className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs hover:bg-amber-600 transition"
                        >
                          {isEn ? 'Create Combo' : 'إدراج بكومبو'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Comprehensive Product Velocity Table */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <h4 className="text-xs font-black text-slate-800">
                  {isEn ? 'Inventory Velocity & Stockout Risk Table' : 'جدول سرعة دوران المخزون ومخاطر النفاد'}
                </h4>
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-slate-50 text-[11px] font-black text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">{isEn ? 'Product' : 'الصنف'}</th>
                        <th className="py-2.5 px-3">{isEn ? 'Current Stock' : 'الرصيد الحالي'}</th>
                        <th className="py-2.5 px-3">{isEn ? 'Daily Burn' : 'السحب اليومي'}</th>
                        <th className="py-2.5 px-3">{isEn ? 'Depletion In' : 'ينفد خلال'}</th>
                        <th className="py-2.5 px-3">{isEn ? 'Status' : 'الحالة'}</th>
                        <th className="py-2.5 px-3">{isEn ? 'Recommendation' : 'التوصية'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium">
                      {[...advisorReport.criticalStockouts, ...advisorReport.warningStockouts, ...advisorReport.deadStockItems]
                        .slice(0, 10)
                        .map((p) => (
                          <tr key={p.productId} className="hover:bg-slate-50/70">
                            <td className="py-2.5 px-3 font-black text-slate-900">
                              {isEn ? p.nameEn : p.nameAr}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold">
                              {p.currentStock} {p.unit}
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              {p.dailyBurnRate} {p.unit}/{isEn ? 'd' : 'يوم'}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-black">
                              {p.daysUntilStockout >= 999
                                ? (isEn ? 'N/A' : 'غير محدد')
                                : `${p.daysUntilStockout} ${isEn ? 'days' : 'يوم'}`}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-black ${
                                  p.status === 'critical'
                                    ? 'bg-rose-100 text-rose-700'
                                    : p.status === 'warning'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-sky-100 text-sky-800'
                                }`}
                              >
                                {isEn ? p.statusEn : p.statusAr}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-[11px] text-slate-600 max-w-xs truncate">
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
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2.5">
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

            <div className="space-y-3 text-xs">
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
                    className="space-y-1.5 cursor-pointer group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 group-hover:text-[#0F4C5C]">
                        <Icon className="h-3.5 w-3.5 text-[#0F4C5C]" />
                        <span>{ch.label}</span>
                        <span className="text-slate-400 font-mono">({ch.count})</span>
                      </span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatCurrency(ch.amount, currency, dialect)} ({ch.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#0F4C5C]"
                        style={{ width: `${Math.max(4, ch.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Direct ERP Modules Directory */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900 border-b border-slate-100 pb-2.5">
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
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-right hover:bg-slate-50 rounded-xl px-2 transition-colors group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-8 w-8 rounded-lg bg-slate-100 group-hover:bg-[#0F4C5C] text-[#0F4C5C] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">
                          {mod.title}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">{mod.sub}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="text-[11px] font-mono font-bold text-slate-500 tabular-nums">
                        {mod.stat}
                      </span>
                      <ChevronLeft className="h-3.5 w-3.5 text-slate-400" />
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs overflow-y-auto"
          dir="rtl"
        >
          <div className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto">
            <div className="bg-[#0F4C5C] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">
                  تقرير تقفيل الوردية التفصيلي ({selectedZReport.shiftNumber})
                </h3>
                <p className="text-xs text-teal-100">
                  {selectedZReport.date} · {selectedZReport.branch}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedZReport(null)}
                className="h-8 w-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs text-slate-800">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
                <div>
                  <span className="text-slate-500 block">اسم الكاشير:</span>
                  <strong className="text-slate-900 font-black">
                    {selectedZReport.cashierName}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">عهدة بداية الوردية:</span>
                  <strong className="font-mono text-slate-900 font-black">
                    {formatCurrency(selectedZReport.openingCash, currency, dialect)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">إجمالي مبيعات الوردية:</span>
                  <strong className="font-mono text-emerald-700 font-black">
                    {formatCurrency(selectedZReport.totalShiftSales, currency, dialect)} (
                    {selectedZReport.ordersCount} فاتورة)
                  </strong>
                </div>
              </div>

              {/* Shift Expenses Box */}
              <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-black text-rose-900">
                    إجمالي المصاريف الخارجة من الدرج بالوردية:
                  </span>
                  <strong className="font-mono text-sm font-black text-rose-700">
                    {formatCurrency(selectedZReport.drawerPayouts || 0, currency, dialect)}
                  </strong>
                </div>
                <div className="text-slate-700 font-semibold">
                  بيان المصاريف:{' '}
                  {selectedZReport.extraExpensesTitle ||
                    selectedZReport.notes ||
                    'لا توجد مصاريف مسجلة في هذه الوردية'}
                </div>
              </div>

              {/* Comparison Table: Expected vs Actual */}
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 font-black text-slate-700">
                      <th className="p-3">وسيلة الدفع</th>
                      <th className="p-3">المطلوب بالسيستم</th>
                      <th className="p-3">المسلَّم من الكاشير</th>
                      <th className="p-3">الفرق (عجز / زيادة)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-mono">
                    <tr>
                      <td className="p-3 font-sans font-black text-slate-900">
                        💵 النقدية بالدرج (كاش)
                      </td>
                      <td className="p-3">
                        {formatCurrency(selectedZReport.expectedCash, currency, dialect)}
                      </td>
                      <td className="p-3 font-black">
                        {formatCurrency(selectedZReport.actualCashCounted, currency, dialect)}
                      </td>
                      <td
                        className={`p-3 font-black ${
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
                      <td className="p-3 font-sans font-black text-slate-900">
                        💳 ماكينة الفيزا (الكارت)
                      </td>
                      <td className="p-3">
                        {formatCurrency(selectedZReport.visaTotal, currency, dialect)}
                      </td>
                      <td className="p-3 font-black">
                        {formatCurrency(
                          selectedZReport.actualVisaCounted ?? selectedZReport.visaTotal,
                          currency,
                          dialect
                        )}
                      </td>
                      <td className="p-3 font-black">
                        {formatCurrency(
                          selectedZReport.visaDifference ?? 0,
                          currency,
                          dialect
                        )}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-sans font-black text-slate-900">
                        📱 إنستا باي والمحافظ
                      </td>
                      <td className="p-3">
                        {formatCurrency(selectedZReport.instapayTotal, currency, dialect)}
                      </td>
                      <td className="p-3 font-black">
                        {formatCurrency(
                          selectedZReport.actualInstapayCounted ??
                            selectedZReport.instapayTotal,
                          currency,
                          dialect
                        )}
                      </td>
                      <td className="p-3 font-black">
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

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white px-4 py-2.5 text-xs font-black flex items-center gap-1.5"
                >
                  <Printer className="h-4 w-4" />
                  <span>طباعة تقرير التقفيل</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedZReport(null)}
                  className="rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 px-4 py-2.5 text-xs font-bold"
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
