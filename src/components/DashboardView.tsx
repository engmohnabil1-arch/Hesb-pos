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
  ShieldAlert,
  Undo2,
} from 'lucide-react';
import { analyzeBusinessAdvisor } from '../utils/businessAdvisorEngine';
import { readSectorScopedHubState } from '../utils/sectorHubSync';
import { normalizeLang } from '../utils/i18n';
import { sanitizeImageUrl } from '../utils/urlSecurity';
import {
  Order,
  Product,
  Expense,
  Branch,
  Currency,
  Dialect,
  ActiveTab,
  BusinessActivityMode,
  ShiftZReport,
  StoreRealtimeFeedState,
  BOMRecipe,
  AuditLogEntry,
  getCartItemUnitPrice,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { getActivityThemeConfig } from './AppLogo';
import { ExecutiveFinancialCharts } from './ExecutiveFinancialCharts';
import { LiveOwnerMonitorBanner } from './LiveOwnerMonitorBanner';
import { AdvancedAnalyticsPanel } from './AdvancedAnalyticsPanel';
import {
  getEffectiveOrderTax,
  getEffectiveOrderTotal,
  getOpenShiftDrawerExpenses,
  getOrderCardCollection,
  getOrderCashCollection,
  getOrderCOGS,
  getOrderCreditReceivable,
  getOrderItemUnitCost,
  getOrderLineNetRevenueMap,
  getOrderNetRevenueExTaxAndDelivery,
  getOrderWalletCollection,
  isOperatingExpense,
  resolveCanonicalOrderDate,
} from '../utils/accountingEngine';
import { calculateShiftExpectedSummary } from '../services/posService';
import {
  Md3DataTableShell,
  Md3KpiGrid,
  EmptyStateView,
  SideDrawer,
  StatusIndicator,
} from './ui/SaasPrimitives';

interface DashboardViewProps {
  orders: Order[];
  products: Product[];
  expenses?: Expense[];
  zReports?: ShiftZReport[];
  recipes?: BOMRecipe[];
  auditLogs?: AuditLogEntry[];
  currency: Currency;
  dialect: Dialect;
  cashierName?: string;
  branchName?: string;
  branches?: Branch[];
  storeName?: string;
  onSaveStoreName?: (newName: string) => void;
  openingFloat?: number;
  /** ساعة فتح المحل (24h) — من إعدادات الوردية */
  shiftOpenHour?: number;
  /** ساعة إقفال المحل (24h) — من إعدادات الوردية */
  shiftCloseHour?: number;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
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
  recipes = [],
  auditLogs = [],
  currency,
  dialect,
  branchName = 'الفرع الرئيسي',
  branches = [],
  storeName = '',
  cashierName,
  onSaveStoreName,
  openingFloat = 1500,
  shiftOpenHour = 9,
  shiftCloseHour = 23,
  businessType = 'restaurant_cafe',
  salonGenderMode,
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
  const [branchScope, setBranchScope] = useState<'current_branch' | 'all_branches'>('current_branch');
  const hasSingleBranch = branches.length <= 1;
  // ACCOUNTING (audit H-07): the active branch is resolved once by ID, and any record that names a
  // DIFFERENT branch ID is excluded even if its branch name happens to match the selected one.
  const activeBranchId = branches.find((b) => b.name === branchName)?.id || '';
  // Audit M-09: an invoice without a branch used to be counted inside EVERY branch, so the
  // per-branch revenue numbers were inflated by the same records once per branch. A record is
  // now counted for the selected branch only when it carries no branch at all AND the store has
  // a single branch (nothing to disambiguate); a multi-branch store never double counts.
  const matchesActiveBranch = React.useCallback(
    (rec: { branch?: string; branchId?: string }) => {
      if (branchScope === 'all_branches' || !branchName) return true;
      if (activeBranchId && rec.branchId) return rec.branchId === activeBranchId;
      if (rec.branch) return rec.branch === branchName;
      return hasSingleBranch && !rec.branchId;
    },
    [branchScope, branchName, activeBranchId, hasSingleBranch]
  );
  const scopedOrders = React.useMemo(
    () => orders.filter(matchesActiveBranch),
    [orders, matchesActiveBranch]
  );
  const scopedExpenses = React.useMemo(
    () => expenses.filter(matchesActiveBranch),
    [expenses, matchesActiveBranch]
  );
  const scopedZReports = React.useMemo(
    () => zReports.filter(matchesActiveBranch),
    [zReports, matchesActiveBranch]
  );
  const [dashTab, setDashTab] = useState<
    'zreports' | 'top_items' | 'menu_matrix' | 'orders' | 'hours' | 'advisor' | 'advanced_analytics'
  >('zreports');
  const advisorReport = analyzeBusinessAdvisor(products, scopedOrders);

  /* v2: شريط «يحتاج تدخّلك» — مهام تشغيلية مشتقة من البيانات، بقرار مباشر لكل مهمة */
  const attentionTasks = React.useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const isToday = (iso?: string) => (iso || '').slice(0, 10) === todayIso;
    // أصناف موقوفة 86 من الكاشير (محفوظة في hub القطاع) — تُحسب نافدة
    let oos86Set: Set<string> | null = null;
    try {
      const saved86 = readSectorScopedHubState<Record<string, boolean> | null>('hisba_pos_86_items_v1', businessType, null, salonGenderMode);
      if (saved86 && typeof saved86 === 'object') {
        oos86Set = new Set(Object.keys(saved86).filter((id) => saved86[id]));
      }
    } catch { oos86Set = null; }
    const is86 = (id: string) => Boolean(oos86Set?.has(id));
    const outOfStock = products.filter(
      (p) => (p.trackStock !== false && p.stock <= 0) || p.isOutOfStock86 || is86(p.id)
    );
    const lowStock = products.filter(
      (p) => p.trackStock !== false && p.stock > 0 && p.stock <= p.lowStockThreshold
    );
    const pendingInvoices = scopedOrders.filter((o) => o.status === 'pending');
    const refundsToday = scopedOrders.filter((o) => o.status === 'refunded' && isToday(o.refundedAtIso || o.timestamp));
    const tasks: Array<{ id: string; icon: 'package' | 'warn' | 'invoice' | 'undo'; title: string; detail: string; count: number; tab: 'inventory' | 'reports' }> = [];
    if (outOfStock.length > 0) {
      tasks.push({ id: 'oos', icon: 'warn', title: 'أصناف نافدة', detail: 'أعد التوريد أو أوقفها عن البيع', count: outOfStock.length, tab: 'inventory' });
    }
    if (lowStock.length > 0) {
      tasks.push({ id: 'low', icon: 'package', title: 'تحت حد التنبيه', detail: 'اقترب من النفاد — راجعها قبل الوردية القادمة', count: lowStock.length, tab: 'inventory' });
    }
    if (refundsToday.length > 0) {
      tasks.push({ id: 'refund', icon: 'undo', title: 'مرتجعات اليوم', detail: 'تأكد من أسباب الإرجاع وتسويتها', count: refundsToday.length, tab: 'reports' });
    }
    if (pendingInvoices.length > 0) {
      tasks.push({ id: 'pending', icon: 'invoice', title: 'فواتير معلقة', detail: 'لم تُكمل تحصيلها — راجعها من التقارير', count: pendingInvoices.length, tab: 'reports' });
    }
    return tasks;
  }, [products, scopedOrders, businessType, salonGenderMode]);
  const [selectedZReport, setSelectedZReport] = useState<ShiftZReport | null>(null);
  const [matrixFilter, setMatrixFilter] = useState<
    'all' | 'stars' | 'plowhorses' | 'puzzles' | 'dogs'
  >('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [tableDensity, setTableDensity] = useState<'standard' | 'compact'>('standard');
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

  const completedOrders = scopedOrders.filter((o) => o.status === 'completed');
  const refundedOrders = scopedOrders.filter((o) => o.status === 'refunded' && !o.isRefundCreditNote);

  const totalRevenue = completedOrders.reduce((sum, o) => sum + getEffectiveOrderTotal(o), 0);
  const totalTaxCollected = completedOrders.reduce((sum, o) => sum + getEffectiveOrderTax(o), 0);
  const totalDeliveryFees = completedOrders.reduce(
    (sum, o) => sum + (o.deliveryDetails?.deliveryFee || 0),
    0
  );
  const netRevenueExTaxAndDelivery = completedOrders.reduce(
    (sum, o) => sum + getOrderNetRevenueExTaxAndDelivery(o),
    0
  );
  // Supplier purchase & inventory GRN payouts settle payables/inventory and must not double-count COGS in P&L
  const totalExpenses = scopedExpenses
    .filter(isOperatingExpense)
    .reduce((sum, e) => sum + e.amount, 0);

  const totalCOGS = completedOrders.reduce((sum, o) => sum + getOrderCOGS(o), 0);

  const grossProfit = netRevenueExTaxAndDelivery - totalCOGS;
  const netProfit = grossProfit - totalExpenses;
  const avgOrderValue =
    completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0;
  const profitMarginPct =
    netRevenueExTaxAndDelivery > 0
      ? (grossProfit / netRevenueExTaxAndDelivery) * 100
      : 0;
  const lowStockItems = products.filter(
    (p) => p.trackStock !== false && p.stock <= p.lowStockThreshold
  );

  // ===== DAILY BRIEFING (ملخص يوم المالك في نظرة واحدة) =====
  const nowDate = new Date();
  const todayKey = nowDate.toDateString();

  const todayOrders = completedOrders.filter((o) => {
    const d = resolveCanonicalOrderDate(o);
    return d ? d.toDateString() === todayKey : false;
  });
  const todayRevenue = todayOrders.reduce((s, o) => s + getEffectiveOrderTotal(o), 0);
  const todayTicketValue = todayOrders.length > 0 ? todayRevenue / todayOrders.length : 0;

  const activeScopeBranchFilter = branchScope === 'all_branches' ? '' : branchName;
  const openShiftDrawerExpenses = getOpenShiftDrawerExpenses(
    scopedExpenses,
    scopedZReports,
    activeScopeBranchFilter
  );
  const openShiftDrawerExpensesSum = openShiftDrawerExpenses.reduce((s, e) => s + e.amount, 0);
  const openShiftSummary = calculateShiftExpectedSummary({
    orders: scopedOrders,
    zReports: scopedZReports,
    branchName: activeScopeBranchFilter,
    openingFloat,
    totalExpensesAndPayouts: openShiftDrawerExpensesSum,
  });
  const expectedDrawerCash = openShiftSummary.expectedCashInDrawer;
  const creditOutstanding = scopedOrders.reduce((s, o) => s + getOrderCreditReceivable(o), 0);
  const outOfStockCount = products.filter(
    (p) => p.trackStock !== false && p.stock <= 0
  ).length;
  const nowHour = nowDate.getHours();

  // ===== مقارنة بمبيعات امبارح (لنفس الساعة) + توقع إجمالي اليوم =====
  const yesterdayDate = new Date(nowDate);
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterdayKey = yesterdayDate.toDateString();

  const yesterdayOrders = completedOrders.filter((o) => {
    const d = resolveCanonicalOrderDate(o);
    return d ? d.toDateString() === yesterdayKey : false;
  });
  const yesterdayRevenue = yesterdayOrders.reduce((s, o) => s + getEffectiveOrderTotal(o), 0);
  const yesterdaySameTimeRevenue = yesterdayOrders
    .filter((o) => {
      const d = resolveCanonicalOrderDate(o);
      return d !== null && !isNaN(d.getTime()) && d.getHours() <= nowHour;
    })
    .reduce((s, o) => s + getEffectiveOrderTotal(o), 0);
  const compareBase = yesterdaySameTimeRevenue > 0 ? yesterdaySameTimeRevenue : yesterdayRevenue;
  const hasComparison = compareBase > 0;
  const growthPct = hasComparison ? ((todayRevenue - compareBase) / compareBase) * 100 : 0;

  // توقع الإقفال: مزيج 65% سرعة بيع اليوم + 35% متوسط آخر 7 أيام (لنفس الساعة)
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
    const d = resolveCanonicalOrderDate(o);
    if (!d || isNaN(d.getTime())) return;
    const key = d.toDateString();
    if (!last7DayKeys.includes(key)) return;
    const ordTotal = getEffectiveOrderTotal(o);
    weekFullByDay.set(key, (weekFullByDay.get(key) ?? 0) + ordTotal);
    if (d.getHours() <= nowHour) {
      weekSameTimeByDay.set(key, (weekSameTimeByDay.get(key) ?? 0) + ordTotal);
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

  const dineInTotal = dineInOrders.reduce((s, o) => s + getEffectiveOrderTotal(o), 0);
  const takeawayTotal = takeawayOrders.reduce((s, o) => s + getEffectiveOrderTotal(o), 0);
  const deliveryTotal = deliveryOrders.reduce((s, o) => s + getEffectiveOrderTotal(o), 0);

  const safeRev = Math.max(1, totalRevenue);
  const dineInPct = Math.round((dineInTotal / safeRev) * 100);
  const takeawayPct = Math.round((takeawayTotal / safeRev) * 100);
  const deliveryPct = Math.round((deliveryTotal / safeRev) * 100);

  // Cash vs Digital Wallet Breakdown (strictly excluding external delivery aggregators)
  const cashCollected = completedOrders.reduce((s, o) => s + getOrderCashCollection(o), 0);
  const digitalCollected = completedOrders.reduce(
    (s, o) => s + getOrderCardCollection(o) + getOrderWalletCollection(o),
    0
  );

  // Top Selling Products Aggregation (reconciled net revenue & variant cost)
  const productSalesMap = new Map<
    string,
    { product: Product; qtySold: number; revenue: number; profit: number }
  >();
  completedOrders.forEach((order) => {
    const allocatedLineRevs = getOrderLineNetRevenueMap(order);
    order.items.forEach((item, idx) => {
      const existing = productSalesMap.get(item.product.id);
      const lineRev = allocatedLineRevs[idx] ?? getCartItemUnitPrice(item) * item.quantity;
      const unitCost = getOrderItemUnitCost(item);
      const lineProfit = lineRev - unitCost * item.quantity;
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
        colorClass: 'text-[var(--md-sys-color-on-primary-container)]',
        action: 'حافظ على الجودة وثبّت الصنف في صدارة المنيو',
      },
      plowhorses: {
        label: 'مبيعات عالية (Plowhorse)',
        colorClass: 'text-[var(--md-sys-color-on-secondary-container)]',
        action: 'مبيعاته عالية وربحه أقل — راجع السعر أو تكلفة المكونات',
      },
      puzzles: {
        label: 'ربحية عالية (Puzzle)',
        colorClass: 'text-[var(--hesba-warn)]',
        action: 'ربحيته ممتازة ومبيعاته محدودة — أدخله في عروض الكومبو',
      },
      dogs: {
        label: 'صنف راكد (Dog)',
        colorClass: 'text-[var(--md-sys-color-on-error-container)]',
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

  const filteredRecentOrders = scopedOrders.filter((o) => {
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
        const resolved = resolveCanonicalOrderDate(o);
        if (resolved) ordHour = resolved.getHours();
      }
      if (
        ordHour !== null &&
        ((ordHour >= slot.startH && ordHour < slot.endH) || (ordHour < 9 && slotIdx === 0))
      ) {
        amount += getEffectiveOrderTotal(o);
        ordersCount += 1;
      }
    });
    return { hour: slot.hour, amount: Math.round(amount), ordersCount };
  });
  const maxSalesHour = Math.max(1, ...hourlySales.map((h) => h.amount));

  const erpModulesList = [
    {
      id: 'pos' as ActiveTab,
      title: 'نقطة البيع المباشرة',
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
            : scopedOrders
        }
        recentZReports={
          liveFeedState && liveFeedState.recentZReports.length > 0
            ? liveFeedState.recentZReports
            : scopedZReports
        }
        recentAuditLogs={liveFeedState?.recentAuditLogs || []}
        feedTruncation={liveFeedState?.feedTruncation}
        currency={currency}
        dialect={dialect}
        onSyncNow={onSyncNow || (() => {})}
        onOpenCloudModal={onOpenCloudModal || (() => {})}
        onViewOrderReceipt={onViewOrderReceipt}
      />
      {/* =====================================================================
          v2: شريط «يحتاج تدخّلك» — مهام مبنية من البيانات الحية (اقتصاد لون هادئ)
         ===================================================================== */}
      {attentionTasks.length > 0 && (
        <section aria-label="مهام تحتاج تدخلك" className="md3-card p-3.5 sm:p-4">
          <div className="flex items-center gap-2 mb-3">
            <span className="inline-flex items-center justify-center h-7 w-7 rounded-full bg-[var(--hesba-warn)]/15 text-[var(--hesba-warn)]">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] m-0">يحتاج تدخّلك</h2>
            <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
              {attentionTasks.length} مهام
            </span>
          </div>
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {attentionTasks.map((task) => (
              <div
                key={task.id}
                className="shrink-0 min-w-[230px] max-w-[260px] rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3 flex flex-col gap-2"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center justify-center h-6 w-6 rounded-full shrink-0 ${task.icon === 'warn' ? 'bg-[var(--hesba-warn)]/15 text-[var(--hesba-warn)]' : 'bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]'}`}
                  >
                    {task.icon === 'warn' ? (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    ) : task.icon === 'package' ? (
                      <Package className="h-3.5 w-3.5" />
                    ) : task.icon === 'undo' ? (
                      <Undo2 className="h-3.5 w-3.5" />
                    ) : (
                      <FileCheck2 className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] truncate">{task.title}</span>
                  <span
                    className={`ms-auto text-xs font-extrabold font-mono tabular-nums px-1.5 py-0.5 rounded-full ${task.icon === 'warn' ? 'bg-[var(--hesba-warn)]/15 text-[var(--hesba-warn)]' : 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)]'}`}
                  >
                    {task.count}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] leading-relaxed m-0 line-clamp-2">{task.detail}</p>
                <button
                  type="button"
                  onClick={() => onNavigateTab(task.tab)}
                  className="mt-auto self-start px-3 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-[11px] font-extrabold cursor-pointer hover:opacity-90 transition-opacity"
                >
                  {task.tab === 'inventory' ? 'افحص المخزون' : 'راجع التقارير'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}


      {/* =====================================================================
          ROW 0: MD3 EXECUTIVE HERO COCKPIT + DAYLIGHT PACE BAR
         ===================================================================== */}
      <div className="md3-card overflow-hidden animate-hesba-fade-up">
        {/* Dominant MD3 Executive Hero Strip */}
        <div className="bg-[#0B1118] dark:bg-[#0B1118] text-white p-5 sm:p-7">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1.5 flex-wrap text-xs text-slate-400">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--hesba-accent-on-dark, #22D3EE)' }}
                >
                  {currentActivity.titleAr}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="font-semibold text-white">
                  {draftStoreName.trim() || storeName || branchName}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#22D3EE]/15 border border-[#22D3EE]/30 text-[#A5F3FC] font-bold text-[11px]">
                  {branchScope === 'all_branches' ? `كل الفروع (${branches.length || 1})` : branchName}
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
                  <h2 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight flex items-center gap-2 flex-wrap">
                    <span>{dayGreeting}</span>
                    {!isGenericRoleTitle && firstToken && (
                      <span style={{ color: 'var(--hesba-accent-on-dark, #22D3EE)' }}>
                        يا {firstToken}
                      </span>
                    )}
                    <span className="text-slate-400 font-semibold text-base sm:text-lg">— لوحة المتابعة الفورية</span>
                  </h2>
                );
              })()}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {branches.length > 1 && (
                <div className="inline-flex rounded-full bg-[#1B1E22] border border-white/15 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setBranchScope('current_branch')}
                    className={`px-3 py-1.5 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                      branchScope === 'current_branch'
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    الفرع الحالي
                  </button>
                  <button
                    type="button"
                    onClick={() => setBranchScope('all_branches')}
                    className={`px-3 py-1.5 rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                      branchScope === 'all_branches'
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    كل الفروع ({branches.length})
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => onNavigateTab('pos')}
                className="inline-flex items-center gap-2 rounded-full bg-white hover:bg-slate-100 px-4 py-2.5 text-xs font-extrabold text-[#131518] transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ShoppingCart
                  className="h-4 w-4 shrink-0"
                  style={{ color: 'var(--hesba-accent, #0082DF)' }}
                />
                <span>فتح نقطة البيع</span>
              </button>
              {onOpenShiftClosing && (
                <button
                  type="button"
                  onClick={onOpenShiftClosing}
                  className="inline-flex items-center gap-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 px-4 py-2.5 text-xs font-extrabold text-[var(--md-sys-color-on-primary)] transition-all duration-150 active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileCheck2 className="h-4 w-4 shrink-0" />
                  <span>إغلاق الوردية والملخص</span>
                </button>
              )}
              {onOpenQrMenuModal && (
                <button
                  type="button"
                  onClick={() => onOpenQrMenuModal('whatsapp_owner')}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1B1E22] border border-white/15 hover:bg-[#2B2F34] px-3.5 py-2.5 text-xs font-bold text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="إرسال ملخص الوردية لواتساب المالك"
                >
                  <MessageCircle className="h-4 w-4 text-[#22D3EE]" />
                  <span className="hidden sm:inline">واتساب المالك</span>
                </button>
              )}
            </div>
          </div>

          {/* 5-Metric Executive Ledger inside Hero Surface (Hairline Dividers) */}
          <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-5">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>مبيعات اليوم</span>
                <Coins className="h-4 w-4 text-[#22D3EE] shrink-0" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white tabular-nums tracking-tight">
                {formatCurrency(todayRevenue, currency, dialect)}
              </div>
              <div className="text-[11px] text-slate-400">
                إجمالي فواتير اليوم المسددة
              </div>
            </div>

            <div className="space-y-1 lg:border-r lg:border-white/10 lg:pr-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                <span>المتوقع بالدرج الآن</span>
                <Wallet className="h-4 w-4 text-[var(--hesba-accent-on-dark)] shrink-0" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white tabular-nums tracking-tight">
                {formatCurrency(expectedDrawerCash, currency, dialect)}
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums truncate">
                عهدة {formatCurrency(openingFloat, currency, dialect)} + كاش − مصروفات
              </div>
            </div>

            <div className="space-y-1 lg:border-r lg:border-white/10 lg:pr-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>عدد الفواتير</span>
                <ShoppingBag className="h-4 w-4 text-slate-400 shrink-0" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white tabular-nums tracking-tight">
                {todayOrders.length}
              </div>
              <div className="text-[11px] text-slate-400">
                طلبات منفذة بنجاح
              </div>
            </div>

            <div className="space-y-1 lg:border-r lg:border-white/10 lg:pr-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>متوسط الفاتورة</span>
                <Activity className="h-4 w-4 text-slate-400 shrink-0" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold font-mono text-white tabular-nums tracking-tight">
                {formatCurrency(todayTicketValue, currency, dialect)}
              </div>
              <div className="text-[11px] text-slate-400">
                معدل إنفاق العميل للطلب
              </div>
            </div>

            <div className="space-y-1 col-span-2 lg:col-span-1 lg:border-r lg:border-white/10 lg:pr-5">
              <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
                <span>آجل مستحق بالذمة</span>
                <Clock className="h-4 w-4 text-[var(--hesba-warn)] shrink-0" />
              </div>
              <div
                className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums tracking-tight ${
                  creditOutstanding > 0 ? 'text-[var(--hesba-warn)]' : 'text-white'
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
        <div className="grid grid-cols-1 sm:grid-cols-2 bg-[var(--md-sys-color-surface-container-lowest)] border-b border-[var(--md-sys-color-outline-variant)] divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-[var(--md-sys-color-outline-variant)]">
          <div
            className="px-5 py-3.5 flex items-center justify-between gap-3"
            title={
              hasComparison
                ? `إجمالي مبيعات أمس كاملة: ${formatCurrency(yesterdayRevenue, currency, dialect)}`
                : undefined
            }
          >
            <div>
              <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                مبيعات أمس لنفس الساعة ({nowHour}:00)
              </div>
              <div className="text-sm sm:text-base font-extrabold font-mono text-[var(--md-sys-color-on-surface)] mt-0.5 tabular-nums">
                {hasComparison
                  ? formatCurrency(compareBase, currency, dialect)
                  : 'لا توجد بيانات مقارنة مسجلة لأمس'}
              </div>
            </div>
            {hasComparison && (
              <span
                className={`text-xs font-extrabold px-3 py-1 rounded-full border shrink-0 flex items-center gap-1 font-mono tabular-nums ${
                  growthPct >= 0
                    ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                    : 'bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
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
              <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                التوقع التقديري لإقفال اليوم
              </div>
              <div className="text-sm sm:text-base font-extrabold font-mono text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] mt-0.5 tabular-nums">
                {todayOrders.length === 0
                  ? 'في انتظار أول فاتورة'
                  : formatCurrency(projectedFullDay, currency, dialect)}
              </div>
            </div>
            {todayOrders.length > 0 && (
              <div className="text-right text-xs text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                <span className="text-[var(--md-sys-color-on-surface)] font-bold">~{remainingHours.toFixed(1)} س</span> متبقية
              </div>
            )}
          </div>
        </div>

        {/* Store Name Quick Editor & Alerts Strip */}
        {(onSaveStoreName || lowStockItems.length > 0 || creditOutstanding > 0) && (
          <div className="px-5 py-3.5 bg-[var(--md-sys-color-surface-container-low)] border-t border-[var(--md-sys-color-outline-variant)] flex flex-col gap-3">
            {onSaveStoreName && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <label
                  htmlFor="dashboard-store-name-input"
                  className="text-xs font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5 shrink-0"
                >
                  <Store className="h-4 w-4 text-[var(--md-sys-color-primary)] shrink-0" />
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
                    className="flex-1 h-9 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3.5 text-xs sm:text-sm font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onSaveStoreName(draftStoreName.trim() || draftStoreName);
                      setStoreNameSavedToast(true);
                      setTimeout(() => setStoreNameSavedToast(false), 2500);
                    }}
                    className="h-9 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] font-bold text-xs px-4 flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <CheckCircle className="h-3.5 w-3.5 shrink-0" />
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
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 border border-[var(--hesba-warn)] dark:border-[var(--md-sys-color-secondary-container)]/60 hover:bg-[var(--md-sys-color-secondary-container)]/70 dark:hover:bg-[var(--md-sys-color-secondary-container)]/50 px-3.5 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] transition-colors cursor-pointer"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]" />
                    <span>
                      {lowStockItems.length} صنف وصل حد الطلب (منهم {outOfStockCount} نافد) — مراجعة المخزون
                    </span>
                  </button>
                )}
                {creditOutstanding > 0 && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('reports')}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer"
                  >
                    <Wallet className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)]" />
                    <span>توجد مديونيات آجل غير محصلة — مراجعة الحسابات</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* =====================================================================
          ROW 1: UNIFIED 4-COLUMN M3 EXECUTIVE LEDGER STRIP
         ===================================================================== */}
      <div className="animate-hesba-fade-up" style={{ animationDelay: '60ms' }}>
        <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigateTab('reports')}
          className="text-right w-full p-5 hover:bg-[var(--md-sys-color-surface-container-low)] cursor-pointer focus-visible:outline-none transition-colors flex flex-col justify-between gap-3 group"
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] transition-colors">
              صافي المبيعات التراكمي
            </span>
            <span className="font-mono font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
              {completedOrders.length} طلب
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[var(--md-sys-color-on-surface)] tabular-nums tracking-tight">
            {formatCurrency(totalRevenue, currency, dialect)}
          </div>
          <div className="w-full text-xs text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-between pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
            <span>متوسط الطلب:</span>
            <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
              {formatCurrency(avgOrderValue, currency, dialect)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('reports')}
          className="text-right w-full p-5 hover:bg-[var(--md-sys-color-surface-container-low)] cursor-pointer focus-visible:outline-none transition-colors flex flex-col justify-between gap-3 group"
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] transition-colors">
              صافي الأرباح
            </span>
            <span className="font-mono font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
              {profitMarginPct.toFixed(0)}% هامش
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums tracking-tight">
            {formatCurrency(netProfit, currency, dialect)}
          </div>
          <div className="w-full text-xs text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-between pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
            <span>تكلفة البضاعة المباعة:</span>
            <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
              {formatCurrency(totalCOGS, currency, dialect)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('expenses')}
          className="text-right w-full p-5 hover:bg-[var(--md-sys-color-surface-container-low)] cursor-pointer focus-visible:outline-none transition-colors flex flex-col justify-between gap-3 group"
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] transition-colors">
              نقدية الدرج الفعلية
            </span>
            <span className="font-mono font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
              العهدة: {openingFloat}
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[var(--md-sys-color-on-surface)] tabular-nums tracking-tight">
            {formatCurrency(cashCollected + openingFloat, currency, dialect)}
          </div>
          <div className="w-full text-xs text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-between pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
            <span>البطاقات والإنستا باي:</span>
            <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
              {formatCurrency(digitalCollected, currency, dialect)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('inventory')}
          className="text-right w-full p-5 hover:bg-[var(--md-sys-color-surface-container-low)] cursor-pointer focus-visible:outline-none transition-colors flex flex-col justify-between gap-3 group"
        >
          <div className="w-full flex items-center justify-between text-xs">
            <span className="font-semibold text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-surface)] transition-colors">
              المخزون والرقابة
            </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                lowStockItems.length > 0
                  ? 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]'
                  : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
              }`}
            >
              {lowStockItems.length > 0 ? `${lowStockItems.length} نواقص` : 'مكتمل'}
            </span>
          </div>
          <div className="text-2xl sm:text-3xl font-extrabold font-mono text-[var(--md-sys-color-on-surface)] tabular-nums tracking-tight">
            {products.length} صنف مسجل
          </div>
          <div className="w-full text-xs text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-between pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
            <span>المرتجعات:</span>
            <span className="font-mono font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
              {refundedOrders.length} فواتير
            </span>
          </div>
        </button>
      </Md3KpiGrid>
      </div>

      <ExecutiveFinancialCharts
        orders={scopedOrders}
        expenses={scopedExpenses}
        products={products}
        currency={currency}
        dialect={dialect}
      />

      <div className="md3-card overflow-hidden animate-hesba-fade-up" style={{ animationDelay: '120ms' }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--md-sys-color-outline-variant)] px-5 sm:px-6 py-4 bg-[var(--md-sys-color-surface-container-low)]">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <Zap className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                مسار التدفق المالي وقائمة الدخل اللحظية
              </h3>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                من إجمالي المبيعات وحتى صافي النقدية بعد خصم تكلفة الخامات والمصروفات التشغيلية
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] self-start sm:self-auto tabular-nums">
            كفاءة التشغيل: {totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0.0'}%
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[var(--md-sys-color-outline-variant)]">
          <div className="p-5 flex flex-col justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)]">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              <span>١. إجمالي المبيعات</span>
              <span className="text-[var(--md-sys-color-on-surface)] font-mono font-bold tabular-nums">100%</span>
            </div>
            <div className="text-lg sm:text-xl font-extrabold font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
              {formatCurrency(totalRevenue, currency, dialect)}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              {completedOrders.length} فاتورة مدفوعة بالكامل
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)]">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              <span>٢. تكلفة البضاعة المباعة</span>
              <span className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-mono font-bold tabular-nums">
                {totalRevenue > 0 ? ((totalCOGS / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-extrabold font-mono text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
              -{formatCurrency(totalCOGS, currency, dialect)}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              تكلفة الخامات والمشتريات المباعة
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-2 bg-[var(--md-sys-color-surface-container-lowest)]">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              <span>٣. المصروفات التشغيلية</span>
              <span className="text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-mono font-bold tabular-nums">
                {totalRevenue > 0 ? ((totalExpenses / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-extrabold font-mono text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] tabular-nums">
              -{formatCurrency(totalExpenses, currency, dialect)}
            </div>
            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
              إيجار، عمالة، فواتير ونثريات
            </div>
          </div>

          <div className="p-5 flex flex-col justify-between gap-2 bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)]">
            <div className="flex items-center justify-between text-xs font-bold opacity-85">
              <span>٤. صافي الربح الفعلي</span>
              <span className="font-mono font-extrabold tabular-nums">
                {totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0.0'}%
              </span>
            </div>
            <div className="text-lg sm:text-xl font-extrabold font-mono tabular-nums">
              {formatCurrency(netProfit, currency, dialect)}
            </div>
            <div className="text-[11px] opacity-80 font-medium">
              صافي التدفق المالي المتاح
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ROW 3: 12-COLUMN ANALYTICAL WORKSPACE
         ===================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 md3-card overflow-hidden">
          <div className="p-4 border-b border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] flex flex-wrap items-center justify-between gap-3">
            <div className="md3-segmented overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap">
              {[
                {
                  id: 'zreports',
                  label: `تقارير الورديات (${scopedZReports.length})`,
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
                { id: 'orders', label: isEn ? `Orders Log (${scopedOrders.length})` : `سجل الفواتير (${scopedOrders.length})`, icon: ShoppingBag },
                { id: 'hours', label: isEn ? 'Peak Hours' : 'ساعات الذروة', icon: Clock },
                { id: 'advisor', label: isEn ? 'Smart Advisor' : 'المستشار الذكي', icon: Lightbulb },
                { id: 'advanced_analytics', label: isEn ? 'Advanced Intelligence' : 'تحليلات المخاطر والريسبي', icon: ShieldAlert },
              ].map((t) => {
                const Icon = t.icon;
                const active = dashTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDashTab(t.id as any)}
                    className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      active ? 'is-active' : ''
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? 'text-[var(--md-sys-color-on-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)]'}`} />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {dashTab === 'orders' && (
              <div className="relative w-full sm:w-64">
                <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                <input
                  type="text"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="بحث برقم الفاتورة أو الصنف..."
                  className="w-full h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] pr-9 pl-8 text-xs font-semibold text-[var(--md-sys-color-on-surface)] placeholder-[var(--md-sys-color-on-surface-variant)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                {orderSearch && (
                  <button
                    type="button"
                    aria-label="مسح البحث"
                    onClick={() => setOrderSearch('')}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* TAB 0: CLOSED SHIFT Z-REPORTS TABLE */}
          {dashTab === 'zreports' && (
            <div className="p-4 sm:p-5 space-y-3">
              {scopedZReports.length === 0 ? (
                <EmptyStateView
                  icon={<FileCheck2 className="h-5 w-5" />}
                  title="لا توجد ورديات مقفلة حتى الآن"
                  description="سيتم توثيق كل وردية تلقائياً هنا فور تقفيلها من شاشة الكاشير."
                />
              ) : (
                <Md3DataTableShell
                  title="سجل تقارير تقفيل الورديات"
                  meta={`${scopedZReports.length} وردية`}
                  density={tableDensity}
                  onToggleDensity={() =>
                    setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
                  }
                  toolbar={
                    <button
                      type="button"
                      onClick={() => onNavigateTab('reports')}
                      className="h-8 px-3 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-xs font-bold text-[var(--md-sys-color-primary)] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>شاشة التقارير</span>
                      <ChevronLeft className="h-3.5 w-3.5 shrink-0" />
                    </button>
                  }
                >
                  <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''} text-right`}>
                    <thead>
                      <tr>
                        <th>رقم الوردية والتاريخ</th>
                        <th>الكاشير والفرع</th>
                        <th>المصاريف الخارجة</th>
                        <th>المطلوب بالسيستم</th>
                        <th>المسلَّم الفعلي</th>
                        <th>نتيجة المطابقة</th>
                        <th>التفاصيل</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scopedZReports.map((zr) => {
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
                          <tr key={zr.id} className="transition-colors">
                            <td className="py-3 px-3.5">
                              <div className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                                {zr.shiftNumber}
                              </div>
                              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">{zr.date}</div>
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="font-semibold text-[var(--md-sys-color-on-surface)]">{zr.cashierName}</div>
                              <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">{zr.branch}</div>
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="font-mono font-semibold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                                {formatCurrency(zr.drawerPayouts || 0, currency, dialect)}
                              </div>
                              {zr.extraExpensesTitle && (
                                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] max-w-[180px] truncate">
                                  {zr.extraExpensesTitle}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {formatCurrency(totalExpected, currency, dialect)}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {formatCurrency(totalActual, currency, dialect)}
                            </td>
                            <td className="py-3 px-3.5">
                              {Math.abs(diff) < 0.01 ? (
                                <span className="inline-flex items-center gap-1 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold text-xs">
                                  <Check className="h-3.5 w-3.5" />
                                  <span>مطابق تماماً</span>
                                </span>
                              ) : diff < 0 ? (
                                <span className="inline-flex items-center gap-1 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-semibold text-xs font-mono tabular-nums">
                                  <AlertTriangle className="h-3.5 w-3.5" />
                                  <span>عجز {formatCurrency(Math.abs(diff), currency, dialect)}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-semibold text-xs font-mono tabular-nums">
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
                                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] px-3.5 py-1.5 text-xs font-bold transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Printer className="h-3.5 w-3.5 shrink-0" />
                                  <span>عرض التقرير</span>
                                </button>
                                {onOpenQrMenuModal && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenQrMenuModal('whatsapp_owner')}
                                    className="inline-flex items-center gap-1 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                    title="إرسال ملخص الوردية لواتساب المالك"
                                  >
                                    <MessageCircle className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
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
                </Md3DataTableShell>
              )}
            </div>
          )}

          {/* TAB 1: TOP SELLING PRODUCTS TABLE */}
          {dashTab === 'top_items' && (
            <div className="p-4 sm:p-5">
              <Md3DataTableShell
                title="الأصناف الأعلى مبيعاً وربحية"
                meta={`${topSellingItems.length} صنف`}
                density={tableDensity}
                onToggleDensity={() =>
                  setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
                }
              >
                <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''} text-right`}>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>الصنف</th>
                      <th>الكمية المباعة</th>
                      <th>الرصيد المتبقي</th>
                      <th>إجمالي المبيعات</th>
                      <th>صافي الربح</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topSellingItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          لا توجد مبيعات مسجلة حتى الآن — ستظهر الأصناف الأكثر مبيعاً هنا فور إصدار أول فاتورة.
                        </td>
                      </tr>
                    ) : (
                      topSellingItems.map((entry, idx) => (
                        <tr key={entry.product.id}>
                          <td className="font-mono font-bold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                            {idx + 1}
                          </td>
                          <td>
                            <div className="flex items-center gap-3">
                              {sanitizeImageUrl(entry.product.imageUrl) && !failedImages[entry.product.id] ? (
                                <img
                                  src={sanitizeImageUrl(entry.product.imageUrl)}
                                  alt={entry.product.nameEg}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImages((prev) => ({
                                      ...prev,
                                      [entry.product.id]: true,
                                    }))
                                  }
                                  className="h-9 w-9 rounded-xl object-cover bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] shrink-0"
                                />
                              ) : (
                                <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                                  <Package className="h-4 w-4" />
                                </div>
                              )}
                              <div>
                                <div className="font-bold text-[var(--md-sys-color-on-surface)]">{entry.product.nameEg}</div>
                                <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono">
                                  {entry.product.sku}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                            {entry.qtySold} {entry.product.unit}
                          </td>
                          <td className="font-mono tabular-nums">
                            <span
                              className={`font-bold ${
                                entry.product.trackStock !== false &&
                                entry.product.stock <= entry.product.lowStockThreshold
                                  ? 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]'
                                  : 'text-[var(--md-sys-color-on-surface-variant)]'
                              }`}
                            >
                              {entry.product.trackStock === false
                                ? 'خدمة'
                                : `${entry.product.stock} ${entry.product.unit}`}
                            </span>
                          </td>
                          <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                            {formatCurrency(entry.revenue, currency, dialect)}
                          </td>
                          <td className="font-mono font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                            +{formatCurrency(entry.profit, currency, dialect)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </Md3DataTableShell>
            </div>
          )}

          {/* TAB 2: MENU ENGINEERING BCG MATRIX */}
          {dashTab === 'menu_matrix' && (
            <div className="p-5 space-y-4">
              <div className="md3-segmented flex-wrap">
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
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      matrixFilter === f.id ? 'is-active' : ''
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="md3-table-wrap">
                <table className="md3-table is-compact text-right">
                  <thead>
                    <tr>
                      <th>الصنف</th>
                      <th>التصنيف</th>
                      <th>الكمية</th>
                      <th>هامش الربح</th>
                      <th>إجمالي الربح</th>
                      <th>التوصية الإدارية</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredMatrixItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-10 px-4 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          <div className="space-y-2">
                            <div>لا توجد أصناف ضمن هذا التصنيف حالياً</div>
                            {matrixFilter !== 'all' && (
                              <button
                                type="button"
                                onClick={() => setMatrixFilter('all')}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-1.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer"
                              >
                                عرض جميع الأصناف
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : (
                      filteredMatrixItems.map((item) => (
                        <tr key={item.product.id}>
                          <td className="font-bold text-[var(--md-sys-color-on-surface)]">
                            {item.product.nameEg}
                          </td>
                          <td>
                            <StatusIndicator
                              label={item.meta.label}
                              tone={
                                item.quadrant === 'stars'
                                  ? 'success'
                                  : item.quadrant === 'plowhorses'
                                  ? 'info'
                                  : item.quadrant === 'puzzles'
                                  ? 'warning'
                                  : 'danger'
                              }
                            />
                          </td>
                          <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                            {item.qtySold}
                          </td>
                          <td className="font-mono font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                            {item.marginPct}%
                          </td>
                          <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                            {formatCurrency(item.totalItemProfit, currency, dialect)}
                          </td>
                          <td className="text-[var(--md-sys-color-on-surface-variant)]">{item.meta.action}</td>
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
            <div className="p-4 sm:p-5">
              <Md3DataTableShell
                title={isEn ? 'Recent Invoices Ledger' : 'دفتر الفواتير الصادرة'}
                meta={`${filteredRecentOrders.length} فاتورة`}
                density={tableDensity}
                onToggleDensity={() =>
                  setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
                }
              >
                <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''} text-right`}>
                  <thead>
                    <tr>
                      <th>رقم الفاتورة</th>
                      <th>الأصناف</th>
                      <th>القناة والدفع</th>
                      <th>الإجمالي</th>
                      <th>الحالة</th>
                      <th>إجراء</th>
                    </tr>
                  </thead>
                  <tbody>
                  {filteredRecentOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 px-4 text-center text-xs text-[var(--md-sys-color-on-surface-variant)]">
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
                              className="inline-flex items-center gap-1 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] cursor-pointer"
                            >
                              مسح البحث
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredRecentOrders.map((o) => (
                      <tr key={o.id} className="transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-[var(--md-sys-color-primary)] tabular-nums">
                          {o.orderNumber}
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-normal">{o.timestamp}</div>
                        </td>
                        <td className="py-3 px-4 max-w-xs truncate font-medium text-[var(--md-sys-color-on-surface)]">
                          {o.items
                            .map((i) => `${i.quantity}× ${i.product.nameEg || i.product.nameAr}`)
                            .join(' ، ')}
                        </td>
                        <td className="py-3 px-4 text-[var(--md-sys-color-on-surface-variant)]">
                          <div className="font-medium text-[var(--md-sys-color-on-surface)]">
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
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                            {o.paymentMethod === 'card'
                              ? 'فيزا بنكية'
                              : o.paymentMethod === 'cash'
                              ? 'نقدي (كاش)'
                              : 'محفظة / إنستا باي'}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {formatCurrency(o.total, currency, dialect)}
                        </td>
                        <td className="py-3 px-4">
                          {o.status === 'refunded' ? (
                            <span className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-semibold">مسترجع</span>
                          ) : (
                            <span className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold inline-flex items-center gap-1">
                              <CheckCircle className="h-3.5 w-3.5 shrink-0" />
                              <span>مكتمل</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            type="button"
                            onClick={() => onViewOrderReceipt(o)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] px-3.5 py-1.5 text-xs font-semibold text-[var(--md-sys-color-on-surface)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)] shrink-0" />
                            <span>البون</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                </table>
              </Md3DataTableShell>
            </div>
          )}

          {/* TAB 4: PEAK HOURS CHART */}
          {dashTab === 'hours' && (
            <div className="p-6 overflow-x-auto">
              <div className="grid grid-cols-8 gap-3 items-end h-48 border-b border-[var(--md-sys-color-outline-variant)] pb-3 min-w-[460px]">
                {hourlySales.map((h, idx) => {
                  const heightPercent =
                    h.amount > 0 ? Math.max(6, Math.round((h.amount / maxSalesHour) * 100)) : 0;
                  const isPeak = h.amount > 0 && h.amount === maxSalesHour;
                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono font-semibold tabular-nums">
                        {h.ordersCount} طلب
                      </div>
                      <div
                        style={{ height: `${heightPercent}%` }}
                        className={`w-full max-w-[42px] rounded-t-xl transition-colors ${
                          isPeak
                            ? 'bg-[var(--md-sys-color-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-highest)] hover:bg-[var(--md-sys-color-primary-container)]'
                        }`}
                      />
                      <span className="text-xs text-[var(--md-sys-color-on-surface)] font-mono font-semibold tabular-nums">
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
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--md-sys-color-outline-variant)] pb-4">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                    <Lightbulb className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                      {isEn
                        ? 'Smart Business Advisor & Depletion Intelligence'
                        : 'المستشار التجاري الذكي وتحليل سرعة سحب المخزون'}
                    </h3>
                    <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                      {isEn
                        ? 'Predicts stockouts in days via Daily Burn Rate & identifies tied-up capital in dead stock'
                        : 'توقع موعد نفاد الأصناف بالأيام استناداً لمعدل السحب اليومي وكشف رأس المال المجمد في الرواكد'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('inventory')}
                  className="rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] px-4 py-2 text-xs font-bold flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Package className="h-4 w-4 shrink-0" />
                  <span>{isEn ? 'Manage Inventory' : 'إدارة المخزون والتوريد'}</span>
                </button>
              </div>

              {/* 4 Quick Stat KPIs (M3 Hairline Strip) */}
              <Md3KpiGrid columnsClass="grid-cols-2 sm:grid-cols-4">
                <div className="p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                    <span>{isEn ? 'Critical Stockouts' : 'خطر نفاد وشيك'}</span>
                    <Flame className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]" />
                  </div>
                  <div className="text-2xl font-extrabold font-mono text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] mt-1 tabular-nums">
                    {advisorReport.criticalStockouts.length}
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                    {isEn ? '< 3 days remaining' : 'أقل من 3 أيام أو نافد'}
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]">
                    <span>{isEn ? 'Reorder Alert' : 'تنبيه إعادة طلب'}</span>
                    <AlertTriangle className="h-4 w-4 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]" />
                  </div>
                  <div className="text-2xl font-extrabold font-mono text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] mt-1 tabular-nums">
                    {advisorReport.warningStockouts.length}
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                    {isEn ? '< 7 days remaining' : 'أقل من أسبوع'}
                  </div>
                </div>

                <div className="p-4">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]">
                    <span>{isEn ? 'Dead Stock Items' : 'أصناف راكدة'}</span>
                    <Snowflake className="h-4 w-4 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]" />
                  </div>
                  <div className="text-2xl font-extrabold font-mono text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] mt-1 tabular-nums">
                    {advisorReport.deadStockItems.length}
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                    {isEn ? 'Zero movement' : 'بدون أي مبيعات حديثة'}
                  </div>
                </div>

                <div className="p-4 bg-[var(--md-sys-color-surface-container-low)]">
                  <div className="flex items-center justify-between text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                    <span>{isEn ? 'Frozen Capital' : 'رأس مال مجمد'}</span>
                    <Wallet className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
                  </div>
                  <div className="text-lg font-extrabold font-mono text-[var(--md-sys-color-on-surface)] mt-1 tabular-nums">
                    {formatCurrency(advisorReport.totalDeadCapitalEgp, currency, dialect)}
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                    {isEn ? 'Requires liquidation promo' : 'يوصى بتصريفه في كومبو'}
                  </div>
                </div>
              </Md3KpiGrid>

              {/* Actionable Insights List */}
              <div className="space-y-3">
                <h4 className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]" />
                  <span>
                    {isEn
                      ? 'Priority Actionable Recommendations'
                      : 'توصيات التشغيل التلقائية ذات الأولوية القصوى'}
                  </span>
                </h4>

                <div className="space-y-2.5">
                  {advisorReport.criticalStockouts.slice(0, 3).map((item) => (
                    <div
                      key={item.productId}
                      className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-[var(--md-sys-color-on-surface)]">
                            {isEn ? item.nameEn : item.nameAr}
                          </span>
                          <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                          <StatusIndicator label={isEn ? item.statusEn : item.statusAr} tone="danger" />
                        </div>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          {isEn ? item.actionRecommendationEn : item.actionRecommendationAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right sm:text-left">
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                            {isEn ? 'Daily Burn Rate' : 'معدل السحب'}
                          </div>
                          <div className="font-mono font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">
                            {item.dailyBurnRate} {item.unit}/{isEn ? 'day' : 'يوم'}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('suppliers')}
                          className="px-4 py-2 rounded-full bg-[var(--md-sys-color-error)] text-white font-bold text-xs hover:bg-[var(--md-sys-color-error)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isEn ? 'Order Restock' : 'طلب توريد'}
                        </button>
                      </div>
                    </div>
                  ))}

                  {advisorReport.deadStockItems.slice(0, 2).map((item) => (
                    <div
                      key={item.productId}
                      className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-[var(--md-sys-color-on-surface)]">
                            {isEn ? item.nameEn : item.nameAr}
                          </span>
                          <span aria-hidden="true" className="text-[var(--md-sys-color-outline)]">·</span>
                          <StatusIndicator label={isEn ? item.statusEn : item.statusAr} tone="info" />
                        </div>
                        <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                          {isEn ? item.actionRecommendationEn : item.actionRecommendationAr}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right sm:text-left">
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                            {isEn ? 'Stock Quantity' : 'الرصيد الراكد'}
                          </div>
                          <div className="font-mono font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">
                            {item.currentStock} {item.unit}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigateTab('pos')}
                          className="px-4 py-2 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-xs hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {isEn ? 'Create Combo' : 'إدراج بكومبو'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Comprehensive Product Velocity Table */}
              <div className="pt-2">
                <Md3DataTableShell
                  title={
                    isEn
                      ? 'Inventory Velocity & Stockout Risk Table'
                      : 'جدول سرعة دوران المخزون ومخاطر النفاد'
                  }
                  density={tableDensity}
                  onToggleDensity={() =>
                    setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
                  }
                >
                  <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''} text-right`}>
                    <thead>
                      <tr>
                        <th>{isEn ? 'Product' : 'الصنف'}</th>
                        <th>{isEn ? 'Current Stock' : 'الرصيد الحالي'}</th>
                        <th>{isEn ? 'Daily Burn' : 'السحب اليومي'}</th>
                        <th>{isEn ? 'Depletion In' : 'ينفد خلال'}</th>
                        <th>{isEn ? 'Status' : 'الحالة'}</th>
                        <th>{isEn ? 'Recommendation' : 'التوصية'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        ...advisorReport.criticalStockouts,
                        ...advisorReport.warningStockouts,
                        ...advisorReport.deadStockItems,
                      ]
                        .slice(0, 10)
                        .map((p) => (
                          <tr key={p.productId}>
                            <td className="font-bold text-[var(--md-sys-color-on-surface)]">
                              {isEn ? p.nameEn : p.nameAr}
                            </td>
                            <td className="font-mono font-semibold text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {p.currentStock} {p.unit}
                            </td>
                            <td className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {p.dailyBurnRate} {p.unit}/{isEn ? 'd' : 'يوم'}
                            </td>
                            <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {p.daysUntilStockout >= 999
                                ? isEn
                                  ? 'N/A'
                                  : 'غير محدد'
                                : `${p.daysUntilStockout} ${isEn ? 'days' : 'يوم'}`}
                            </td>
                            <td>
                              <StatusIndicator
                                label={isEn ? p.statusEn : p.statusAr}
                                tone={
                                  p.status === 'critical'
                                    ? 'danger'
                                    : p.status === 'warning'
                                    ? 'warning'
                                    : 'info'
                                }
                              />
                            </td>
                            <td className="text-xs text-[var(--md-sys-color-on-surface-variant)] max-w-xs truncate">
                              {isEn ? p.actionRecommendationEn : p.actionRecommendationAr}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </Md3DataTableShell>
              </div>
            </div>
          )}

          {/* TAB 6: ADVANCED ANALYTICS PANEL */}
          {dashTab === 'advanced_analytics' && (
            <div className="p-4 sm:p-5">
              <AdvancedAnalyticsPanel
                orders={scopedOrders}
                products={products}
                recipes={recipes}
                auditLogs={auditLogs}
                zReports={scopedZReports}
                branchName={branchScope === 'all_branches' ? undefined : branchName}
                currency={currency}
                dialect={dialect}
              />
            </div>
          )}
        </div>

        {/* LEFT 4 COLS: CHANNELS BREAKDOWN & QUICK ERP DIRECTORY */}
        <div className="lg:col-span-4 space-y-5">
          {/* Sales Channels / Activity Revenue Breakdown Card */}
          <div className="md3-card p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] border-b border-[var(--md-sys-color-outline-variant)] pb-3">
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
                    className="w-full text-right space-y-2 cursor-pointer group focus-visible:outline-none rounded-xl"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors">
                        <Icon className="h-4 w-4 text-[var(--md-sys-color-primary)] shrink-0" />
                        <span>{ch.label}</span>
                        <span className="text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">({ch.count})</span>
                      </span>
                      <span className="font-mono font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums shrink-0">
                        {formatCurrency(ch.amount, currency, dialect)} ({ch.pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--md-sys-color-surface-container-high)] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[var(--md-sys-color-primary)] transition-all duration-300"
                        style={{ width: `${Math.max(4, ch.pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Direct ERP Modules Directory */}
          <div className="md3-card p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] border-b border-[var(--md-sys-color-outline-variant)] pb-3">
              إدارات النظام الأساسية
            </h3>

            <div className="divide-y divide-[var(--md-sys-color-outline-variant)]">
              {erpModulesList.map((mod) => {
                const Icon = mod.icon;
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => onNavigateTab(mod.id)}
                    className="w-full py-2.5 flex items-center justify-between gap-3 text-right hover:bg-[var(--md-sys-color-surface-container)] rounded-xl px-2 transition-colors group cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-8 w-8 rounded-xl bg-[var(--md-sys-color-surface-container)] group-hover:bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-primary)] flex items-center justify-center shrink-0 transition-colors">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] truncate">
                          {mod.title}
                        </div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] truncate">{mod.sub}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px] font-mono font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        {mod.stat}
                      </span>
                      <ChevronLeft className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-primary)] transition-colors" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Printable Shift Report MD3 SideDrawer Inspector */}
      <SideDrawer
        isOpen={Boolean(selectedZReport)}
        onClose={() => setSelectedZReport(null)}
        title={selectedZReport ? `تقرير تقفيل الوردية (${selectedZReport.shiftNumber})` : ''}
        subtitle={selectedZReport ? `${selectedZReport.date} · ${selectedZReport.branch}` : undefined}
        icon={<FileText className="h-4 w-4" />}
        widthClass="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] px-4 py-2 text-xs font-bold flex items-center gap-1.5 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="h-4 w-4 shrink-0" />
              <span>طباعة تقرير التقفيل</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedZReport(null)}
              className="rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إغلاق
            </button>
          </>
        }
      >
        {selectedZReport && (
          <div className="space-y-4 text-xs text-[var(--md-sys-color-on-surface)]">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-[var(--md-sys-color-surface-container-low)] p-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
              <div>
                <span className="text-[var(--md-sys-color-on-surface-variant)] block text-[11px]">اسم الكاشير</span>
                <strong className="text-[var(--md-sys-color-on-surface)] font-extrabold text-sm">
                  {selectedZReport.cashierName}
                </strong>
              </div>
              <div>
                <span className="text-[var(--md-sys-color-on-surface-variant)] block text-[11px]">عهدة بداية الوردية</span>
                <strong className="font-mono text-[var(--md-sys-color-on-surface)] font-extrabold text-sm tabular-nums">
                  {formatCurrency(selectedZReport.openingCash, currency, dialect)}
                </strong>
              </div>
              <div>
                <span className="text-[var(--md-sys-color-on-surface-variant)] block text-[11px]">إجمالي مبيعات الوردية</span>
                <strong className="font-mono text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-extrabold text-sm tabular-nums">
                  {formatCurrency(selectedZReport.totalShiftSales, currency, dialect)}
                </strong>
                <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] block font-mono tabular-nums">
                  ({selectedZReport.ordersCount} فاتورة)
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                  إجمالي المصاريف الخارجة من الدرج بالوردية
                </span>
                <strong className="font-mono text-sm font-extrabold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                  {formatCurrency(selectedZReport.drawerPayouts || 0, currency, dialect)}
                </strong>
              </div>
              <div className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] text-xs">
                بيان المصاريف:{' '}
                {selectedZReport.extraExpensesTitle ||
                  selectedZReport.notes ||
                  'لا توجد مصاريف مسجلة في هذه الوردية'}
              </div>
            </div>

            <div className="md3-table-wrap">
              <table className="md3-table is-compact text-right">
                <thead>
                  <tr>
                    <th>وسيلة الدفع</th>
                    <th>المطلوب بالسيستم</th>
                    <th>المسلَّم من الكاشير</th>
                    <th>الفرق (عجز / زيادة)</th>
                  </tr>
                </thead>
                <tbody className="font-mono">
                  <tr>
                    <td className="font-sans font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                      <Banknote className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                      <span>النقدية بالدرج (كاش)</span>
                    </td>
                    <td className="text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {formatCurrency(selectedZReport.expectedCash, currency, dialect)}
                    </td>
                    <td className="font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                      {formatCurrency(selectedZReport.actualCashCounted, currency, dialect)}
                    </td>
                    <td
                      className={`font-bold tabular-nums ${
                        selectedZReport.difference < 0
                          ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                          : selectedZReport.difference > 0
                          ? 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]'
                          : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                      }`}
                    >
                      {formatCurrency(selectedZReport.difference, currency, dialect)}
                    </td>
                  </tr>
                  <tr>
                    <td className="font-sans font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] shrink-0" />
                      <span>ماكينة الفيزا (الكارت)</span>
                    </td>
                    <td className="text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {formatCurrency(selectedZReport.visaTotal, currency, dialect)}
                    </td>
                    <td className="font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                      {formatCurrency(
                        selectedZReport.actualVisaCounted ?? selectedZReport.visaTotal,
                        currency,
                        dialect
                      )}
                    </td>
                    <td className="font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                      {formatCurrency(selectedZReport.visaDifference ?? 0, currency, dialect)}
                    </td>
                  </tr>
                  <tr>
                    <td className="font-sans font-bold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)] shrink-0" />
                      <span>إنستا باي والمحافظ</span>
                    </td>
                    <td className="text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {formatCurrency(selectedZReport.instapayTotal, currency, dialect)}
                    </td>
                    <td className="font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                      {formatCurrency(
                        selectedZReport.actualInstapayCounted ?? selectedZReport.instapayTotal,
                        currency,
                        dialect
                      )}
                    </td>
                    <td className="font-bold text-[#131518] tabular-nums">
                      {formatCurrency(selectedZReport.instapayDifference ?? 0, currency, dialect)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
};
