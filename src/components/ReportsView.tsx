import React, { useState } from 'react';
import {
  BarChart3,
  Printer,
  FileSpreadsheet,
  TrendingUp,
  PieChart,
  AlertTriangle,
  History,
  Calculator,
  Flame,
  CheckCircle2,
  Mail,
  Ban,
  Percent,
  Clock,
  UserCheck,
  Send,
  Copy,
  Check,
  Utensils,
  ShoppingBag,
  Bike,
  Scale,
  Receipt,
  Layers,
  Filter,
  Banknote,
  CreditCard,
  Smartphone,
  BookOpen,
  RefreshCw,
} from 'lucide-react';
import {
  Order,
  Expense,
  Product,
  Currency,
  Dialect,
  AuditLogEntry,
  ShiftZReport,
  Branch,
  BusinessActivityMode,
  UserRole,
  getCartItemUnitPrice,
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { ExecutiveFinancialCharts } from './ExecutiveFinancialCharts';
import {
  addMoney,
  roundMoney,
  subtractMoney,
  sumMoney,
} from '../utils/money';
import {
  canUserDeleteInvoice,
  getVisibleInvoicesForRole,
} from '../services/invoiceService';

interface ReportsViewProps {
  orders: Order[];
  expenses: Expense[];
  products: Product[];
  currency: Currency;
  dialect: Dialect;
  auditLogs?: AuditLogEntry[];
  zReports?: ShiftZReport[];
  activeBranch?: Branch;
  ownerEmail?: string;
  businessType?: BusinessActivityMode;
  userRole?: UserRole;
  cashierName?: string;
  onDeleteInvoice?: (invoiceId: string) => void;
  isCloudConnected?: boolean;
  lastCloudSyncIso?: string | null;
  storeCloudCode?: string;
  pendingOutboxCount?: number;
  onSyncNow?: () => void;
  onOpenCloudModal?: () => void;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  orders,
  expenses,
  products,
  currency,
  dialect,
  auditLogs = [],
  zReports = [],
  activeBranch,
  ownerEmail: initialOwnerEmail = 'engmohnabil1@gmail.com',
  businessType = 'restaurant_cafe',
  userRole = 'admin',
  cashierName = '',
  onDeleteInvoice,
  isCloudConnected = false,
  lastCloudSyncIso = null,
  storeCloudCode = 'BRANCH-MAIN-01',
  pendingOutboxCount = 0,
  onSyncNow,
  onOpenCloudModal,
}) => {
  const isGym = businessType === 'gym_fitness';
  const isProduce = businessType === 'produce_market';
  const isSalon = businessType === 'beauty_salon';
  const isElectrical = businessType === 'electrical_hardware';
  const isBookstore = businessType === 'bookstore_stationary';
  const isPerfumery = businessType === 'perfumery';
  const isCoffeeMill = businessType === 'coffee_mill_only';
  const isFashion = businessType === 'retail_fashion';
  const isSupermarket = businessType === 'supermarket';
  const isCafe = businessType === 'cafe_only';
  const showDineIn =
    businessType === 'restaurant_cafe' ||
    businessType === 'cafe_only' ||
    businessType === 'both';
  const [activeReportSubTab, setActiveReportSubTab] = useState<
    | 'Enterprise_channels'
    | 'Enterprise_variance'
    | 'five_receipts'
    | 'forensic_rates'
    | 'z_reports'
    | 'audit_log'
    | 'pnl'
    | 'menu_engineering'
  >('Enterprise_channels');

  // Interactive Enterprise Filters (Period + Order Channel + Payment Method)
  const [periodFilter, setPeriodFilter] = useState<'today' | 'yesterday' | 'week' | 'month'>('today');
  const [channelFilter, setChannelFilter] = useState<'all' | 'dine_in' | 'takeaway' | 'delivery'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'cash' | 'card' | 'instapay' | 'credit'>('all');

  const resolveReportOrderDate = (order: Order): Date | null => {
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
    if (raw.includes('ص') || raw.includes('م') || raw.includes(':')) {
      return new Date();
    }
    return null;
  };

  const isDateInPeriod = (
    d: Date | null,
    period: 'today' | 'yesterday' | 'week' | 'month'
  ): boolean => {
    if (!d || isNaN(d.getTime())) return period === 'today';
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const endOfToday = startOfToday + 24 * 60 * 60 * 1000 - 1;
    const targetMs = d.getTime();
    if (period === 'today') {
      return d.toDateString() === now.toDateString();
    }
    if (period === 'yesterday') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      return d.toDateString() === y.toDateString();
    }
    if (period === 'week') {
      const startOfWeek = startOfToday - 6 * 24 * 60 * 60 * 1000;
      return targetMs >= startOfWeek && targetMs <= endOfToday;
    }
    const startOfMonth = startOfToday - 29 * 24 * 60 * 60 * 1000;
    return targetMs >= startOfMonth && targetMs <= endOfToday;
  };

  const resolveExpenseDate = (raw?: string): Date | null => {
    if (!raw) return null;
    if (raw.includes('اليوم')) return new Date();
    if (raw.includes('أمس') || raw.includes('امس')) {
      const y = new Date();
      y.setDate(y.getDate() - 1);
      return y;
    }
    const d = new Date(raw);
    return isNaN(d.getTime()) ? null : d;
  };

  // Owner Email & Alert Thresholds Configuration
  const [ownerEmail, setOwnerEmail] = useState<string>(() => {
    return localStorage.getItem('bunni_owner_alert_email') || initialOwnerEmail;
  });
  const [voidOrdersThreshold, setVoidOrdersThreshold] = useState<number>(5);
  const [discountPctThreshold, setDiscountPctThreshold] = useState<number>(10);
  const [showEmailPreviewModal, setShowEmailPreviewModal] = useState<boolean>(false);
  const [emailSentToast, setEmailSentToast] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [, setSentEmailLogs] = useState<
    { id: string; time: string; to: string; subject: string; reason: string }[]
  >([
    {
      id: 'em-1',
      time: 'اليوم - تلقائي',
      to: initialOwnerEmail,
      subject: 'تقرير المراقبة اللحظية لحركات الكاشير والخصومات',
      reason: 'مراقبة دورية مفعلة',
    },
  ]);

  const handleSaveEmail = (val: string) => {
    setOwnerEmail(val);
    localStorage.setItem('bunni_owner_alert_email', val);
  };

  const roleVisibleOrders = getVisibleInvoicesForRole(orders, userRole, cashierName);
  const periodOrders = roleVisibleOrders.filter((invoice) =>
    isDateInPeriod(resolveReportOrderDate(invoice), periodFilter)
  );
  const filteredOrders = periodOrders.filter((invoice) => {
    if (channelFilter !== 'all') {
      const normalizedType = invoice.orderType || 'takeaway';
      if (normalizedType !== channelFilter) return false;
    }
    if (paymentFilter !== 'all') {
      if (paymentFilter === 'instapay') {
        if (invoice.paymentMethod !== 'instapay' && invoice.paymentMethod !== 'mobile_wallet') return false;
      } else if (invoice.paymentMethod !== paymentFilter) {
        return false;
      }
    }
    return true;
  });

  const completedOrders = filteredOrders.filter((invoice) => invoice.status === 'completed');
  const refundedOrders = filteredOrders.filter((invoice) => invoice.status === 'refunded');

  const grossSales = sumMoney(completedOrders.map((invoice) => invoice.subtotal));
  const totalTaxCollected = sumMoney(completedOrders.map((invoice) => invoice.taxAmount));
  const totalDiscountsFromOrders = sumMoney(completedOrders.map((invoice) => invoice.discountAmount));
  const totalDeliveryFees = sumMoney(
    completedOrders.map((invoice) => invoice.deliveryDetails?.deliveryFee || 0)
  );
  const netSales = Math.max(0, subtractMoney(grossSales, totalDiscountsFromOrders));
  const totalGrossWithTaxAndDelivery = addMoney(addMoney(netSales, totalTaxCollected), totalDeliveryFees);
  const scaledOrdersCount = completedOrders.length;
  const avgTicketValue =
    scaledOrdersCount > 0 ? roundMoney(netSales / scaledOrdersCount) : 0;

  const nowRef = new Date();
  const yRef = new Date(nowRef);
  yRef.setDate(yRef.getDate() - 1);
  const todayRealRevenue = sumMoney(
    roleVisibleOrders
      .filter((invoice) => {
        if (invoice.status !== 'completed') return false;
        const d = resolveReportOrderDate(invoice);
        return d ? d.toDateString() === nowRef.toDateString() : false;
      })
      .map((invoice) => invoice.total)
  );
  const yesterdayRealRevenue = sumMoney(
    roleVisibleOrders
      .filter((invoice) => {
        if (invoice.status !== 'completed') return false;
        const d = resolveReportOrderDate(invoice);
        return d ? d.toDateString() === yRef.toDateString() : false;
      })
      .map((invoice) => invoice.total)
  );
  const realGrowthPct =
    yesterdayRealRevenue > 0
      ? ((todayRealRevenue - yesterdayRealRevenue) / yesterdayRealRevenue) * 100
      : null;

  const allCompletedOrders = periodOrders.filter((invoice) => invoice.status === 'completed');
  const dineInOrders = allCompletedOrders.filter((invoice) => invoice.orderType === 'dine_in');
  const takeawayOrders = allCompletedOrders.filter(
    (invoice) => !invoice.orderType || invoice.orderType === 'takeaway'
  );
  const deliveryOrders = allCompletedOrders.filter((invoice) => invoice.orderType === 'delivery');

  const dineInRevenue = sumMoney(dineInOrders.map((invoice) => invoice.total));
  const takeawayRevenue = sumMoney(takeawayOrders.map((invoice) => invoice.total));
  const deliveryRevenue = sumMoney(deliveryOrders.map((invoice) => invoice.total));
  const totalAllChannelsRevenue = Math.max(
    1,
    sumMoney([dineInRevenue, takeawayRevenue, deliveryRevenue])
  );

  // 3. Voids, Cancellations & Waste Analytics
  const voidAuditEntries = auditLogs.filter(
    (l) =>
      l.actionType === 'void_item' ||
      l.actionType === 'waste_item' ||
      l.actionType === 'clear_cart' ||
      l.actionType === 'refund_order'
  );

  const wasteOnlyEntries = auditLogs.filter(
    (l) => l.actionType === 'waste_item' || Boolean(l.isWaste)
  );
  const returnToStockEntries = voidAuditEntries.filter(
    (l) => l.actionType !== 'waste_item' && !l.isWaste
  );

  const totalWasteCostValue =
    wasteOnlyEntries.reduce((s, e) => s + (e.amountImpact || 0), 0) +
    refundedOrders.filter((o) => o.isWasteRefund).reduce((s, o) => s + o.total, 0);

  const totalReturnToStockValue =
    returnToStockEntries.reduce((s, e) => s + (e.amountImpact || 0), 0) +
    refundedOrders.filter((o) => !o.isWasteRefund).reduce((s, o) => s + o.total, 0);

  const totalCancellationEventsCount =
    refundedOrders.length +
    voidAuditEntries.filter((e) => e.actionType !== 'refund_order').length;

  const totalCancelledMoneyValue =
    refundedOrders.reduce((s, o) => s + o.total, 0) +
    voidAuditEntries
      .filter((e) => e.actionType !== 'refund_order')
      .reduce((s, e) => s + (e.amountImpact || 0), 0);

  const cancellationRatePct =
    grossSales + totalCancelledMoneyValue > 0
      ? (totalCancelledMoneyValue / (grossSales + totalCancelledMoneyValue)) * 100
      : 0;

  // 4. Discounts Analytics
  const discountedOrders = completedOrders.filter((o) => o.discountAmount > 0);
  const discountAuditEntries = auditLogs.filter(
    (l) => l.actionType === 'discount_applied'
  );
  const totalDiscountValue = Math.max(
    totalDiscountsFromOrders,
    discountAuditEntries.reduce((s, e) => s + (e.amountImpact || 0), 0)
  );
  const discountRatePct =
    grossSales > 0 ? (totalDiscountValue / grossSales) * 100 : 0;

  // Anomaly Detection Flags
  const isHighVoidsAlert = totalCancellationEventsCount >= voidOrdersThreshold;
  const isHighDiscountAlert = discountRatePct >= discountPctThreshold;

  const cashSalesTotal = sumMoney(
    completedOrders.map((invoice) => {
      if (invoice.paymentMethod === 'cash') return invoice.total;
      if (invoice.paymentMethod === 'split') return invoice.splitCashAmount || 0;
      if (invoice.paymentMethod === 'credit') return invoice.paidAmount || 0;
      return 0;
    })
  );

  const cardSalesTotal = sumMoney(
    completedOrders.map((invoice) => {
      if (invoice.paymentMethod === 'card') return invoice.total;
      if (invoice.paymentMethod === 'split') return invoice.splitCardAmount || 0;
      return 0;
    })
  );

  const instapaySalesTotal = sumMoney(
    completedOrders
      .filter(
        (invoice) =>
          invoice.paymentMethod === 'instapay' || invoice.paymentMethod === 'mobile_wallet'
      )
      .map((invoice) => invoice.total)
  );

  const creditDueTotal = sumMoney(
    completedOrders
      .filter((invoice) => invoice.paymentMethod === 'credit')
      .map((invoice) =>
        invoice.creditDueAmount || subtractMoney(invoice.total, invoice.paidAmount || 0)
      )
  );

  // 6. Category Matrix (Sales, COGS, Cost %, Net Profit per Category - Adapted to Activity)
  const categoryDefinitions: { id: Product['category']; name: string }[] = isGym
    ? [
        { id: 'specialty_beans', name: 'باقات واشتراكات العضوية' },
        { id: 'espresso_drinks', name: 'التدريب الشخصي (PT) والتأهيل' },
        { id: 'cold_signature', name: 'المكملات الغذائية والبروتين بار' },
        { id: 'pastries', name: 'الحصص اليومية وInBody والساونا' },
        { id: 'gear', name: 'الإكسسوارات والمستلزمات الرياضية' },
      ]
    : isProduce
    ? [
        { id: 'specialty_beans', name: 'الخضروات اليومية الطازجة بالوزن' },
        { id: 'espresso_drinks', name: 'فواكه الموسم والمانجو والفواكه المستوردة' },
        { id: 'cold_signature', name: 'الورقيات وخضرة المحشي والسلطة' },
        { id: 'pastries', name: 'الخضار المجهز والمقور الجاهز للطبخ' },
        { id: 'gear', name: 'شنط وبوكسات التوفير العائلية والتمور' },
      ]
    : isSalon
    ? [
        { id: 'specialty_beans', name: 'خدمات القص والتدريج والتصفيف والسشوار' },
        { id: 'espresso_drinks', name: 'تنظيف البشرة والهيدرافيشال والباديكير' },
        { id: 'cold_signature', name: 'جلسات البروتين والفيلر والصبغات' },
        { id: 'pastries', name: 'باقات العرسان والعرايس VIP والميك آب' },
        { id: 'gear', name: 'مستحضرات العناية المنزلية والسيروم والواكس' },
      ]
    : isElectrical
    ? [
        { id: 'specialty_beans', name: 'الأسلاك والكابلات ولوحات التوزيع' },
        { id: 'espresso_drinks', name: 'الإضاءة الليد والكشافات والسبوتات' },
        { id: 'pastries', name: 'المفاتيح والبرايز والتشطيبات' },
        { id: 'gear', name: 'العدد اليدوية والمعدات الكهربائية' },
        { id: 'cold_signature', name: 'الشفاطات ومستلزمات التركيب' },
      ]
    : isBookstore
    ? [
        { id: 'specialty_beans', name: 'الكتب الخارجية والمناهج الدراسية' },
        { id: 'espresso_drinks', name: 'خدمات التصوير والطباعة والتغليف' },
        { id: 'pastries', name: 'الكشاكيل والدفاتر والأقلام' },
        { id: 'cold_signature', name: 'الأدوات الهندسية والفنية' },
        { id: 'gear', name: 'الشنط المدرسية والآلات الحاسبة' },
      ]
    : isPerfumery
    ? [
        { id: 'specialty_beans', name: 'العطور المركبة الجاهزة والخلطات الملكية' },
        { id: 'espresso_drinks', name: 'دهن العود والمسك الأبيض والتولات' },
        { id: 'cold_signature', name: 'الزيوت العطرية الخام (سويسري وفرنسي)' },
        { id: 'pastries', name: 'البخور الملكي والمعطرات' },
        { id: 'gear', name: 'الزجاجات الكريستال وبوكسات الهدايا' },
      ]
    : isCoffeeMill
    ? [
        { id: 'specialty_beans', name: 'حبوب البن المحمص والتوليفات' },
        { id: 'cold_signature', name: 'الحبهان والزعفران والتوابل' },
        { id: 'espresso_drinks', name: 'مشروبات التذوق والإسبريسو' },
        { id: 'pastries', name: 'التمور الفاخرة والمكسرات' },
        { id: 'gear', name: 'معدات القهوة والكنك والفلاتر' },
      ]
    : isFashion
    ? [
        { id: 'specialty_beans', name: 'الملابس الرجالي والكاجوال' },
        { id: 'espresso_drinks', name: 'الأزياء الحريمي والعبايات' },
        { id: 'cold_signature', name: 'ملابس الأطفال وحديثي الولادة' },
        { id: 'pastries', name: 'الأحذية والشنط والجلود' },
        { id: 'gear', name: 'الإكسسوارات والساعات والعطور' },
      ]
    : isSupermarket
    ? [
        { id: 'specialty_beans', name: 'البقالة الجافة والسلع الأساسية' },
        { id: 'espresso_drinks', name: 'الألبان والأجبان والمبردات' },
        { id: 'cold_signature', name: 'المشروبات والعصائر والمياه' },
        { id: 'pastries', name: 'السناكس والحلويات والمخبوزات' },
        { id: 'gear', name: 'المنظفات والعناية المنزلية' },
      ]
    : isCafe
    ? [
        { id: 'espresso_drinks', name: 'بار الإسبريسو والمشروبات الساخنة' },
        { id: 'cold_signature', name: 'الآيس كوفي والفرابيه والسموزي' },
        { id: 'specialty_beans', name: 'الكرواسون وساندوتشات الكافيه' },
        { id: 'pastries', name: 'الوافل والكريب والتشيز كيك' },
        { id: 'gear', name: 'الإضافات والآيس كريم والصوصات' },
      ]
    : [
        { id: 'specialty_beans', name: 'المشويات والأطباق الرئيسية' },
        { id: 'espresso_drinks', name: 'الساندوتشات والبيتزا والبرجر' },
        { id: 'cold_signature', name: 'المشروبات الساخنة والباردة' },
        { id: 'pastries', name: 'الحلويات الشرقية والغربية' },
        { id: 'gear', name: 'المقبلات والسلطات والإضافات' },
      ];

  const categoryAnalytics = categoryDefinitions.map((catDef) => {
    let soldQty = 0;
    let revenue = 0;
    let cogs = 0;

    completedOrders.forEach((ord) => {
      ord.items
        .filter((it) => it.product.category === catDef.id)
        .forEach((it) => {
          soldQty += it.quantity;
          revenue += getCartItemUnitPrice(it) * it.quantity;
          cogs += it.product.cost * it.quantity;
        });
    });

    soldQty = Number(soldQty.toFixed(2));
    const profit = Math.max(0, revenue - cogs);
    const foodCostPct = revenue > 0 ? (cogs / revenue) * 100 : 0;

    return {
      ...catDef,
      soldQty,
      revenue,
      cogs,
      profit,
      foodCostPct,
    };
  });

  const mainMealsSalesTotal =
    categoryAnalytics.find((c) => c.id === 'specialty_beans')?.revenue || 0;
  const sandwichesAndDrinksSalesTotal =
    (categoryAnalytics.find((c) => c.id === 'espresso_drinks')?.revenue || 0) +
    (categoryAnalytics.find((c) => c.id === 'cold_signature')?.revenue || 0);

  // 7. Enterprise Inventory Variance Report (Adapted per Business Activity)
  const inventoryVarianceItems = isGym
    ? [
        {
          id: 'var-gym-1',
          item: 'بودرة واي بروتين أيزوليت (سيرفنج بالبار)',
          unit: 'سكوب',
          unitCost: 42,
          theoreticalQty: 45,
          actualQty: 47,
          reason: 'زيادة معيار السكوب في تحضير مشروبات البروتين بار للأعضاء',
        },
        {
          id: 'var-gym-2',
          item: 'مكمل طاقة Pre-Workout (سيرفنج قبل التمرين)',
          unit: 'سكوب',
          unitCost: 28,
          theoreticalQty: 32,
          actualQty: 32,
          reason: 'مطابق تماماً للمعيار القياسي (0% انحراف)',
        },
        {
          id: 'var-gym-3',
          item: 'عبوات مياه معدنية ومشروبات طاقة بالثلاجة',
          unit: 'عبوة',
          unitCost: 8,
          theoreticalQty: 85,
          actualQty: 87,
          reason: 'ضيافة كباتن التدريب الشخصي عند التعاقد مع مشتركين VIP',
        },
        {
          id: 'var-gym-4',
          item: 'ورق تقارير جهاز تحليل الجسم (InBody Rolls)',
          unit: 'تقرير',
          unitCost: 15,
          theoreticalQty: 24,
          actualQty: 25,
          reason: 'إعادة طباعة تقرير InBody واحد بسبب ضبط الورق',
        },
      ]
    : isElectrical
    ? [
        {
          id: 'var-elc-1',
          item: 'كابل نحاس السويدي 6 مم (قص بالمتر)',
          unit: 'متر',
          unitCost: 46,
          theoreticalQty: 120,
          actualQty: 121.5,
          reason: 'هامش قص البكرات بالمتر للعملاء والفنيين',
        },
        {
          id: 'var-elc-2',
          item: 'خرطوم كهرباء مرن وخراطيم سقف (متر)',
          unit: 'متر',
          unitCost: 7,
          theoreticalQty: 210,
          actualQty: 210,
          reason: 'مطابق تماماً لرصيد المخزن الفعلي (0% انحراف)',
        },
        {
          id: 'var-elc-3',
          item: 'شريط لحام كهرباء عازل أصلي (لفة)',
          unit: 'لفة',
          unitCost: 14,
          theoreticalQty: 40,
          actualQty: 41,
          reason: 'عينة تجربة داخل المعرض',
        },
      ]
    : isBookstore
    ? [
        {
          id: 'var-bks-1',
          item: 'ورق تصوير أبيض A4 80 جرام (بالورقة)',
          unit: 'ورقة',
          unitCost: 0.45,
          theoreticalQty: 2500,
          actualQty: 2540,
          reason: 'فاقد طبيعي في ماكينة التصوير وتجربة الطباعة (أقل من 1.6%)',
        },
        {
          id: 'var-bks-2',
          item: 'سلك حلزوني وكعب تغليف ملازم ومذكرات',
          unit: 'قطعة',
          unitCost: 8,
          theoreticalQty: 65,
          actualQty: 66,
          reason: 'استبدال سلك حلزوني واحد أثناء التغليف الحراري',
        },
        {
          id: 'var-bks-3',
          item: 'أفلام تغليف حراري (Lamination Pouches)',
          unit: 'غلاف',
          unitCost: 4,
          theoreticalQty: 90,
          actualQty: 90,
          reason: 'مطابق تماماً للمعيار القياسي (0% انحراف)',
        },
      ]
    : isPerfumery
    ? [
        {
          id: 'var-prf-1',
          item: 'زيت خام سوفاج إكسترا سويسري (Givaudan)',
          unit: 'جرام',
          unitCost: 5.5,
          theoreticalQty: 180,
          actualQty: 183,
          reason: 'قطرات إضافية لتعزيز التركيز أو عينات تجربة للعملاء',
        },
        {
          id: 'var-prf-2',
          item: 'زيت خام بكرات روج 540 سويسري (Luzi)',
          unit: 'جرام',
          unitCost: 7.0,
          theoreticalQty: 140,
          actualQty: 140,
          reason: 'مطابق تماماً لرصيد أسطوانة الألومنيوم (0% انحراف)',
        },
        {
          id: 'var-prf-3',
          item: 'كحول إيثيلي طبي عالي النقاوة 96% ومثبت',
          unit: 'مل',
          unitCost: 0.25,
          theoreticalQty: 1200,
          actualQty: 1225,
          reason: 'تطاير طبيعي طفيف أثناء الكبس والتحضير بالمعمل',
        },
        {
          id: 'var-prf-4',
          item: 'زجاجات كريستال وبمب كبس ذهبي 50 مل',
          unit: 'زجاجة',
          unitCost: 18,
          theoreticalQty: 35,
          actualQty: 36,
          reason: 'استبدال بخاخ واحد للعميل ضمن ضمان التغليف',
        },
      ]
    : isCoffeeMill
    ? [
        {
          id: 'var-mil-1',
          item: 'بن كولومبي وبرازيلي محمص (تحميص وسط/غامق)',
          unit: 'كجم',
          unitCost: 340,
          theoreticalQty: 14.5,
          actualQty: 14.7,
          reason: 'فاقد طبيعي في المطحنة عند طحن الأوزان للعملاء',
        },
        {
          id: 'var-mil-2',
          item: 'حبهان أخضر جامبو وجوزة الطيب (تحويجة)',
          unit: 'جرام',
          unitCost: 1.4,
          theoreticalQty: 650,
          actualQty: 650,
          reason: 'مطابق تماماً للميزان الرقمي (0% انحراف)',
        },
      ]
    : isFashion
    ? [
        {
          id: 'var-fsh-1',
          item: 'موديلات ملابس كاجوال وجينز (جرد الباركود)',
          unit: 'قطعة',
          unitCost: 420,
          theoreticalQty: 28,
          actualQty: 28,
          reason: 'مطابق تماماً لجرد الرفوف والباركود (0% انحراف)',
        },
        {
          id: 'var-fsh-2',
          item: 'شنط تغليف مطبوعة واستيكرات باركود مقاسات',
          unit: 'قطعة',
          unitCost: 6,
          theoreticalQty: 45,
          actualQty: 47,
          reason: 'تغليف هدايا واستبدال مقاسات للعملاء',
        },
      ]
    : isSupermarket
    ? [
        {
          id: 'var-mkt-1',
          item: 'أجبان رومي وشيدر ولانشون بالوزن (ثلاجة الألبان)',
          unit: 'كجم',
          unitCost: 210,
          theoreticalQty: 11.0,
          actualQty: 11.2,
          reason: 'هامش تقطيع وتغليف أطباق الميزان الإلكتروني',
        },
        {
          id: 'var-mkt-2',
          item: 'سلع البقالة الجافة والمعلبات (باركود)',
          unit: 'عبوة',
          unitCost: 45,
          theoreticalQty: 120,
          actualQty: 120,
          reason: 'مطابق تماماً لجرد الباركود (0% انحراف)',
        },
      ]
    : [
        {
          id: 'var-1',
          item: 'لحم بقري بلدي مفروم وشرايح (كجم)',
          unit: 'كجم',
          unitCost: 380,
          theoreticalQty: 8.5,
          actualQty: 9.1,
          reason: 'زيادة وزن الفرد في الكفتة والبرجر عن الريسبي المعياري',
        },
        {
          id: 'var-2',
          item: 'صدور دجاج فيليه وكرسبي (كجم)',
          unit: 'كجم',
          unitCost: 195,
          theoreticalQty: 12.0,
          actualQty: 12.2,
          reason: 'انحراف طبيعي مقبول ضمن حدود التحضير (أقل من 2%)',
        },
        {
          id: 'var-3',
          item: 'جبنة موتزاريلا وشيدر طبيعي (كجم)',
          unit: 'كجم',
          unitCost: 240,
          theoreticalQty: 6.4,
          actualQty: 7.2,
          reason: 'إكسترا جبنة على البيتزا والساندوتشات بدون تسجيلها كإضافة مدفوعة',
        },
        {
          id: 'var-4',
          item: 'بطاطس فارم فريتس نصف مقلية (كجم)',
          unit: 'كجم',
          unitCost: 65,
          theoreticalQty: 18.0,
          actualQty: 19.5,
          reason: 'فاقد قلي وتقديم حصص أكبر في أطباق الصالة',
        },
        {
          id: 'var-5',
          item: 'زيت قلي عباد الشمس نقي (لتر)',
          unit: 'لتر',
          unitCost: 85,
          theoreticalQty: 9.0,
          actualQty: 9.0,
          reason: 'مطابق تماماً للمعيار القياسي (0% انحراف)',
        },
        {
          id: 'var-6',
          item: 'حليب كامل الدسم وكريمة خفق (لتر)',
      unit: 'لتر',
      unitCost: 45,
      theoreticalQty: 14.5,
      actualQty: 15.0,
      reason: 'هدير تبخير الحليب في بار الكافيه',
    },
  ];

  // 8. Delivery Drivers Financial Settlement (Enterprise Drivers Report)
  const driverSettlements = React.useMemo(() => {
    const map = new Map<
      string,
      {
        driverName: string;
        ordersCount: number;
        ordersRevenue: number;
        deliveryFeesTotal: number;
        cashToCollect: number;
      }
    >();

    deliveryOrders.forEach((ord) => {
      const dName = ord.deliveryDetails?.driverName || 'كابتن حسن عبدالله (طيار الفرع)';
      const existing = map.get(dName) || {
        driverName: dName,
        ordersCount: 0,
        ordersRevenue: 0,
        deliveryFeesTotal: 0,
        cashToCollect: 0,
      };
      const fee = ord.deliveryDetails?.deliveryFee || 25;
      existing.ordersCount += 1;
      existing.ordersRevenue += ord.total;
      existing.deliveryFeesTotal += fee;
      if (ord.paymentMethod === 'cash') {
        existing.cashToCollect += ord.total;
      }
      map.set(dName, existing);
    });

    return Array.from(map.values());
  }, [deliveryOrders]);

  // 9. Cashier Forensic Matrix
  const cashierNames = Array.from(
    new Set([
      ...periodOrders.map((o) => o.cashierName),
      ...auditLogs.map((a) => a.cashierName),
    ])
  ).filter(Boolean);

  const cashierStats = cashierNames.map((cName) => {
    const cOrders = completedOrders.filter((o) => o.cashierName === cName);
    const cSales = cOrders.reduce((s, o) => s + o.total, 0);
    const cDiscounts = cOrders.reduce((s, o) => s + o.discountAmount, 0);
    const cVoids = auditLogs.filter(
      (a) =>
        a.cashierName === cName &&
        (a.actionType === 'void_item' ||
          a.actionType === 'waste_item' ||
          a.actionType === 'clear_cart' ||
          a.actionType === 'refund_order')
    );
    const cReprints = auditLogs.filter(
      (a) => a.cashierName === cName && a.actionType === 'reprint_receipt'
    );
    return {
      name: cName,
      ordersCount: cOrders.length,
      totalSales: cSales,
      totalDiscounts: cDiscounts,
      voidsCount: cVoids.length,
      voidsValue: cVoids.reduce((s, a) => s + (a.amountImpact || 0), 0),
      reprintsCount: cReprints.length,
    };
  });

  // 10. COGS & P&L
  const estimatedCogs = completedOrders.reduce((sum, o) => {
    return (
      sum +
      o.items.reduce((iSum, item) => iSum + item.product.cost * item.quantity, 0)
    );
  }, 0);
  const periodExpenses = expenses.filter((e) =>
    isDateInPeriod(resolveExpenseDate(e.date), periodFilter)
  );
  const totalExpenses = periodExpenses.reduce((sum, e) => sum + e.amount, 0);
  const grossProfit = netSales - estimatedCogs;
  const netOperatingProfit = grossProfit - totalExpenses;

  // 11. Menu Engineering
  const productPerformance = products.map((prod) => {
    const soldQty = completedOrders.reduce((acc, ord) => {
      const matchingItems = ord.items.filter((i) => i.product.id === prod.id);
      return acc + matchingItems.reduce((s, i) => s + i.quantity, 0);
    }, 0);
    const unitProfit = Math.max(0, prod.price - prod.cost);
    const profitMarginPct =
      prod.price > 0 ? Math.round((unitProfit / prod.price) * 100) : 0;
    const totalProfitGenerated = soldQty * unitProfit;

    return {
      product: prod,
      soldQty,
      unitProfit,
      profitMarginPct,
      totalProfitGenerated,
    };
  });

  const starProducts = [...productPerformance]
    .sort((a, b) => b.totalProfitGenerated - a.totalProfitGenerated)
    .slice(0, 5);
  const slowProducts = [...productPerformance]
    .filter((p) => p.soldQty <= 1)
    .slice(0, 5);

  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);

  // Build real flagged receipts (actual refunded or discounted orders only, no fake test receipts)
  const flaggedReceipts: Order[] = React.useMemo(() => {
    const combined = [...refundedOrders, ...discountedOrders];
    const unique = Array.from(new Map(combined.map((o) => [o.id, o])).values());
    return unique.slice(0, 5);
  }, [refundedOrders, discountedOrders]);

  const buildFiveReceiptsEmailText = () => {
    return flaggedReceipts
      .map((bon, idx) => {
        const itemsLines = bon.items
          .map(
            (it) =>
              `   • ${it.quantity}× ${it.product.nameEg || it.product.nameAr} (${(
                getCartItemUnitPrice(it) * it.quantity
              ).toFixed(0)} ج.م)${it.notes ? ` - ${it.notes}` : ''}`
          )
          .join('\n');

        const statusBadge =
          bon.status === 'refunded'
            ? bon.isWasteRefund
              ? 'ملغي (هالك بعد التحضير بالمطبخ)'
              : 'ملغي / مسترجع'
            : `خصم (${bon.discountAmount} ج.م)`;

        return [
          `┌──────────────────────────────────────────┐`,
          `│ بون (${idx + 1}/5) : #${bon.orderNumber}   |   ⏰ ${bon.timestamp}`,
          `├──────────────────────────────────────────┤`,
          `│ الكاشير: ${bon.cashierName}   |   الحالة: ${statusBadge}`,
          `├──────────────────────────────────────────┤`,
          itemsLines,
          `├──────────────────────────────────────────┤`,
          bon.discountAmount > 0
            ? `│ قبل الخصم: ${bon.subtotal} ج.م  |  الخصم: -${bon.discountAmount} ج.م`
            : null,
          `│ الإجمالي: ${bon.total.toFixed(0)} ج.م   |   السبب: ${
            bon.refundReason || 'تجاوز حد الخصم'
          }`,
          `└──────────────────────────────────────────┘`,
        ]
          .filter(Boolean)
          .join('\n');
      })
      .join('\n\n');
  };

  const handleDispatchAlertEmail = async (isAutoTriggered: boolean = false) => {
    if (isSendingEmail) return;
    setIsSendingEmail(true);

    const subject = `5 بونات (${activeBranch?.name || 'المطعم والكافيه'}) — ${new Date().toLocaleTimeString(
      'ar-EG',
      {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }
    )}`;

    try {
      const payload: Record<string, string> = {
        _subject: subject,
        _template: 'box',
        _captcha: 'false',
      };
      flaggedReceipts.forEach((bon, idx) => {
        const itemsSummary = bon.items
          .map(
            (i) =>
              `${i.quantity}× ${i.product.nameEg || i.product.nameAr} (${
                getCartItemUnitPrice(i) * i.quantity
              } ج.م)`
          )
          .join(' + ');
        payload[`بون رقم ${idx + 1} (#${bon.orderNumber})`] =
          `الوقت: ${bon.timestamp} | الكاشير: ${bon.cashierName} | الأصناف: ${itemsSummary} | الإجمالي: ${bon.total} ج.م | السبب: ${
            bon.refundReason || 'خصم'
          }`;
      });

      await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(ownerEmail)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      }).catch(() => {});
    } catch {}

    setSentEmailLogs((prev) => [
      {
        id: `em-${Date.now()}`,
        time: new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
        to: ownerEmail,
        subject: `إرسال الـ 5 بونات مباشرة إلى ${ownerEmail}`,
        reason: isAutoTriggered
          ? 'إرسال تلقائي فور وصول 5 بونات'
          : 'إرسال مباشر من داخل النظام',
      },
      ...prev,
    ]);

    setIsSendingEmail(false);
    setEmailSentToast(
      `تم إرسال البونات المحددة مباشرة في الخلفية إلى (${ownerEmail}) بنجاح!`
    );
    setTimeout(() => setEmailSentToast(null), 5000);
  };

  // Export Comprehensive CSV / Excel (Enterprise Standard)
  const exportToExcel = () => {
    let csvContent = '\uFEFF';
    csvContent +=
      'رقم البون,نوع الطلب (القناة),الحالة,الوقت والتاريخ,الفرع,الكاشير,طريقة الدفع,المجموع قبل الضريبة,ضريبة القيمة المضافة 14%,رسوم التوصيل,الخصم,الإجمالي الصافي بالجنيه\n';

    filteredOrders.forEach((o) => {
      const channelName =
        o.orderType === 'dine_in'
          ? 'صالة (Dine-In)'
          : o.orderType === 'delivery'
          ? 'دليفري (Delivery)'
          : 'تيك أواي (Takeaway)';
      csvContent += `"${o.orderNumber}","${channelName}","${
        o.status === 'refunded' ? 'ملغي/مسترجع' : 'مكتمل'
      }","${o.timestamp}","${o.branch}","${o.cashierName}","${
        o.paymentMethod
      }","${o.subtotal.toFixed(2)}","${o.taxAmount.toFixed(2)}","${(
        o.deliveryDetails?.deliveryFee || 0
      ).toFixed(2)}","${o.discountAmount.toFixed(2)}","${o.total.toFixed(2)}"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `royal_pos_report_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* LIVE SYNC BAR FOR MOBILE & OWNER REPORTING */}
      <div className="rounded-2xl border border-white/10 bg-[#0B0F14] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              isCloudConnected ? 'bg-emerald-400' : 'bg-amber-400'
            }`}
          />
          <span className="font-bold">
            {isCloudConnected
              ? 'تقارير سحابية لحظية مُفعّلة — أي فاتورة أو تقرير Z من الكاشير يسمع هنا فوراً'
              : 'وضع محلي أوفلاين — اربط حساب Google لعرض تقارير الكاشير لحظياً على موبايلك'}
          </span>
          <span className="px-2 py-0.5 rounded-lg bg-[#131A22] border border-white/10 font-mono text-[11px] text-emerald-300" dir="ltr">
            {storeCloudCode}
          </span>
          {pendingOutboxCount > 0 && (
            <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-200 font-bold text-[11px]">
              {pendingOutboxCount} حركة بانتظار المزامنة
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {lastCloudSyncIso && (
            <span className="text-[11px] text-slate-300 hidden sm:inline tabular-nums">
              آخر تحديث:{' '}
              {new Date(lastCloudSyncIso).toLocaleTimeString('ar-EG', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          )}
          {isCloudConnected && onSyncNow ? (
            <button
              type="button"
              onClick={onSyncNow}
              className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              <span>تحديث التقارير</span>
            </button>
          ) : (
            onOpenCloudModal && (
              <button
                type="button"
                onClick={onOpenCloudModal}
                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer"
              >
                ربط البث اللحظي
              </button>
            )
          )}
        </div>
      </div>

      {/* ROW 1: EXECUTIVE INTERACTIVE FILTER BAR */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex items-center gap-1.5 text-xs font-bold text-[#0B0F14]">
            <Filter className="h-3.5 w-3.5 text-emerald-600" />
            <span>نطاق التقرير</span>
          </span>

          {/* Period Selector */}
          <div className="flex items-center bg-[#F4F4F2] p-1 rounded-xl border border-[#E4E4DF]">
            {[
              { id: 'today', label: 'اليوم' },
              { id: 'yesterday', label: 'الأمس' },
              { id: 'week', label: 'هذا الأسبوع' },
              { id: 'month', label: 'هذا الشهر' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriodFilter(p.id as any)}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  periodFilter === p.id
                    ? 'bg-[#0B0F14] text-white'
                    : 'text-[#525A65] hover:text-[#0B0F14]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Order Channel Filter */}
          {!isGym && (
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as any)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600"
            >
              <option value="all">كل قنوات البيع (شامل)</option>
              {showDineIn && (
                <option value="dine_in">الصالة والطاولات (Dine-In)</option>
              )}
              <option value="takeaway">
                {isElectrical
                  ? 'مبيعات المعرض المباشرة'
                  : isBookstore
                  ? 'مبيعات وتصوير المكتبة'
                  : isFashion || isSupermarket
                  ? 'مبيعات الفرع المباشرة'
                  : 'التيك أواي السريع (Takeaway)'}
              </option>
              <option value="delivery">
                {isElectrical
                  ? 'توريدات المواقع والتشطيبات'
                  : isBookstore
                  ? 'شحن وتوصيل الكتب'
                  : isFashion
                  ? 'شحن الأوردرات أونلاين'
                  : 'الدليفري والتوصيل (Delivery)'}
              </option>
            </select>
          )}

          {/* Payment Method Filter */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as any)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-600"
          >
            <option value="all">كل طرق الدفع</option>
            <option value="cash">كاش فقط</option>
            <option value="card">فيزا / ماستر كارد</option>
            <option value="instapay">إنستا باي ومحافظ</option>
            <option value="credit">مبيعات آجلة (ذمم)</option>
          </select>
        </div>

        {/* Actions: Export Excel, Print */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={exportToExcel}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>تصدير Excel</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-slate-600" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* ROW 2: 8 EXECUTIVE ANALYTICS & FORENSIC SUB-TABS */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap">
        {[
          {
            id: 'Enterprise_channels',
            label: 'المبيعات والأقسام والضرائب',
            icon: Layers,
          },
          {
            id: 'Enterprise_variance',
            label: isGym
              ? 'جرد البروتين بار والمستهلكات'
              : isElectrical
              ? 'مطابقة قص الكابلات والمخزون'
              : isBookstore
              ? 'جرد ورق التصوير والأحبار'
              : 'انحراف الخامات والهدر والطيارين',
            icon: Scale,
          },
          {
            id: 'five_receipts',
            label: 'تنبيهات الإدارة والفواتير الموقوفة',
            icon: Mail,
          },
          {
            id: 'forensic_rates',
            label: 'رقابة المرتجعات والخصومات',
            icon: Ban,
          },
          {
            id: 'z_reports',
            label: `إغلاق الورديات (${zReports.length})`,
            icon: Calculator,
          },
          {
            id: 'audit_log',
            label: `السجل الرقابي (${auditLogs.length})`,
            icon: History,
          },
          {
            id: 'pnl',
            label: 'قائمة الدخل والأرباح (P&L)',
            icon: BarChart3,
          },
          {
            id: 'menu_engineering',
            label: 'تحليل ربحية الأصناف',
            icon: PieChart,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeReportSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveReportSubTab(tab.id as any)}
              className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B0F14] text-white'
                  : 'text-[#525A65] hover:bg-[#F4F4F2] hover:text-[#0B0F14]'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-emerald-400' : 'text-[#737B86]'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ROW 2.5: EXECUTIVE KPI LEDGER STRIP FOR REPORTS */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden grid grid-cols-2 md:grid-cols-5 divide-y md:divide-y-0 md:divide-x md:divide-x-reverse divide-[#E4E4DF]">
        <div className="p-4">
          <div className="text-[11px] font-semibold text-[#525A65]">صافي المبيعات</div>
          <div className="text-lg font-bold font-mono text-[#0B0F14] mt-1 tabular-nums">
            {formatCurrency(netSales, currency, dialect)}
          </div>
          <div className="text-[11px] text-[#737B86] font-mono mt-1 tabular-nums">
            {filteredOrders.length} فاتورة مسجلة
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-semibold text-[#525A65]">تكلفة البضاعة (COGS)</div>
          <div className="text-lg font-bold font-mono text-rose-700 mt-1 tabular-nums">
            {formatCurrency(estimatedCogs, currency, dialect)}
          </div>
          <div className="text-[11px] text-rose-600 font-mono mt-1 tabular-nums">
            {netSales > 0 ? ((estimatedCogs / netSales) * 100).toFixed(1) : '0.0'}% من الإيراد
          </div>
        </div>

        <div className="p-4">
          <div className="text-[11px] font-semibold text-[#525A65]">المصروفات التشغيلية</div>
          <div className="text-lg font-bold font-mono text-amber-700 mt-1 tabular-nums">
            {formatCurrency(totalExpenses, currency, dialect)}
          </div>
          <div className="text-[11px] text-[#737B86] mt-1">
            سندات صرف وخزينة
          </div>
        </div>

        <div className="p-4 bg-[#0B0F14] text-white">
          <div className="text-[11px] font-semibold text-slate-300">صافي أرباح التشغيل</div>
          <div className="text-lg font-bold font-mono text-emerald-400 mt-1 tabular-nums">
            {formatCurrency(netOperatingProfit, currency, dialect)}
          </div>
          <div className="text-[11px] text-emerald-300/90 font-mono mt-1 font-semibold tabular-nums">
            هامش: {netSales > 0 ? ((netOperatingProfit / netSales) * 100).toFixed(1) : '0.0'}%
          </div>
        </div>

        <div className="p-4 col-span-2 md:col-span-1">
          <div className="text-[11px] font-semibold text-[#525A65]">ضريبة القيمة المضافة المحصلة</div>
          <div className="text-lg font-bold font-mono text-[#0B0F14] mt-1 tabular-nums">
            {formatCurrency(totalTaxCollected, currency, dialect)}
          </div>
          <div className="text-[11px] text-[#737B86] mt-1">
            ضريبة محصلة فعلياً من الفواتير
          </div>
        </div>
      </div>

      {/* Email Dispatched Toast */}
      {emailSentToast && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
            <span>{emailSentToast}</span>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB A: CHANNELS, CATEGORIES & OFFICIAL VAT TAX REPORT
         ===================================================================== */}
      {activeReportSubTab === 'Enterprise_channels' && (
        <div className="space-y-5">
          {/* 1. Order Channels / Activity Revenue Matrix */}
          <div className="rounded-2xl border border-[#E4E4DF] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E4DF]">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-600" />
                  <span>
                    {isGym
                      ? 'تحليل إيرادات الجيم حسب القطاعات (باقات العضوية / التدريب الشخصي PT / المكملات)'
                      : isElectrical
                      ? 'تحليل المبيعات حسب القنوات (مبيعات المعرض / توريدات المواقع / الكابلات والعدد)'
                      : isBookstore
                      ? 'تحليل المبيعات حسب القنوات (الكتب والقرطاسية / مركز التصوير والطباعة / التوصيل)'
                      : 'تحليل المبيعات حسب قنوات التشغيل (الصالة / التيك أواي / الدليفري)'}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isGym
                    ? 'مقارنة إيرادات اشتراكات العضوية مقابل جلسات التدريب الشخصي PT ومبيعات البروتين بار'
                    : 'مقارنة أداء قنوات البيع من حيث عدد الفواتير، متوسط الفاتورة، ونسبة المساهمة'}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 font-semibold text-xs tabular-nums">
                {realGrowthPct !== null
                  ? `معدل النمو مقارنة بأمس: ${realGrowthPct >= 0 ? '+' : ''}${realGrowthPct.toFixed(1)}%`
                  : `${completedOrders.length} فاتورة فعلية في النطاق المحدد`}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(isGym
                ? [
                    {
                      id: 'gym_memberships',
                      title: 'باقات العضوية وتجديد الاشتراكات',
                      ordersCount: completedOrders.length,
                      revenue:
                        (categoryAnalytics.find((c) => c.id === 'specialty_beans')?.revenue || 0) +
                        (categoryAnalytics.find((c) => c.id === 'pastries')?.revenue || 0),
                      sharePct:
                        (((categoryAnalytics.find((c) => c.id === 'specialty_beans')?.revenue || 0) +
                          (categoryAnalytics.find((c) => c.id === 'pastries')?.revenue || 0)) /
                          Math.max(1, totalAllChannelsRevenue)) *
                        100,
                      icon: UserCheck,
                      ringColor: '#059669',
                    },
                    {
                      id: 'gym_pt',
                      title: 'التدريب الشخصي (PT) والتأهيل',
                      ordersCount: completedOrders.filter((o) =>
                        o.items.some((i) => i.product.category === 'espresso_drinks')
                      ).length,
                      revenue: categoryAnalytics.find((c) => c.id === 'espresso_drinks')?.revenue || 0,
                      sharePct:
                        ((categoryAnalytics.find((c) => c.id === 'espresso_drinks')?.revenue || 0) /
                          Math.max(1, totalAllChannelsRevenue)) *
                        100,
                      icon: Flame,
                      ringColor: '#0F172A',
                    },
                    {
                      id: 'gym_supplements',
                      title: 'البروتين بار والمكملات والإكسسوارات',
                      ordersCount: completedOrders.filter((o) =>
                        o.items.some(
                          (i) =>
                            i.product.category === 'cold_signature' ||
                            i.product.category === 'gear'
                        )
                      ).length,
                      revenue:
                        (categoryAnalytics.find((c) => c.id === 'cold_signature')?.revenue || 0) +
                        (categoryAnalytics.find((c) => c.id === 'gear')?.revenue || 0),
                      sharePct:
                        (((categoryAnalytics.find((c) => c.id === 'cold_signature')?.revenue || 0) +
                          (categoryAnalytics.find((c) => c.id === 'gear')?.revenue || 0)) /
                          Math.max(1, totalAllChannelsRevenue)) *
                        100,
                      icon: ShoppingBag,
                      ringColor: '#D97706',
                    },
                  ]
                : [
                    {
                      id: 'dine_in',
                      title: showDineIn
                        ? 'الصالة والطاولات (Dine-In)'
                        : isElectrical
                        ? 'الكابلات ولوحات التوزيع'
                        : isBookstore
                        ? 'مركز التصوير والطباعة الليزر'
                        : 'مبيعات الجملة والتعاقدات',
                      ordersCount: dineInOrders.length,
                      revenue: showDineIn
                        ? dineInRevenue
                        : categoryAnalytics[0]?.revenue || dineInRevenue,
                      sharePct:
                        ((showDineIn
                          ? dineInRevenue
                          : categoryAnalytics[0]?.revenue || dineInRevenue) /
                          Math.max(1, totalAllChannelsRevenue)) *
                        100,
                      icon: showDineIn ? Utensils : Layers,
                      ringColor: '#059669',
                    },
                    {
                      id: 'takeaway',
                      title: isElectrical
                        ? 'مبيعات المعرض المباشرة'
                        : isBookstore
                        ? 'مبيعات الكتب والأدوات المكتبية'
                        : isFashion || isSupermarket
                        ? 'مبيعات الفرع المباشرة'
                        : 'التيك أواي السريع (Takeaway)',
                      ordersCount: takeawayOrders.length,
                      revenue: takeawayRevenue,
                      sharePct: (takeawayRevenue / totalAllChannelsRevenue) * 100,
                      icon: ShoppingBag,
                      ringColor: '#0F172A',
                    },
                    {
                      id: 'delivery',
                      title: isElectrical
                        ? 'توريدات المواقع والتشطيبات'
                        : isBookstore
                        ? 'توصيل الكتب وتوريدات المدارس'
                        : isFashion
                        ? 'شحن الأوردرات والمناديب'
                        : 'الدليفري والطيارين (Delivery)',
                      ordersCount: deliveryOrders.length,
                      revenue: deliveryRevenue,
                      sharePct: (deliveryRevenue / totalAllChannelsRevenue) * 100,
                      icon: Bike,
                      ringColor: '#0284C7',
                    },
                  ]
              ).map((ch) => {
                const Icon = ch.icon;
                const avgOrder = ch.ordersCount > 0 ? ch.revenue / ch.ordersCount : 0;
                const safePct = Math.max(0, Math.min(100, ch.sharePct));
                const radius = 32;
                const circumference = 2 * Math.PI * radius;
                const offset = circumference - (safePct / 100) * circumference;

                return (
                  <div
                    key={ch.id}
                    className="rounded-2xl border border-[#E4E4DF] bg-[#F9F9F7] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 font-bold text-slate-900 text-xs sm:text-sm">
                          <Icon className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>{ch.title}</span>
                        </div>
                        <div className="text-2xl font-bold font-mono text-slate-900 tracking-tight tabular-nums">
                          {formatCurrency(ch.revenue, currency, dialect)}
                        </div>
                      </div>

                      {/* Circular Ring */}
                      <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 76 76">
                          <circle
                            cx="38"
                            cy="38"
                            r={radius}
                            fill="transparent"
                            stroke="#E2E8F0"
                            strokeWidth="7"
                          />
                          <circle
                            cx="38"
                            cy="38"
                            r={radius}
                            fill="transparent"
                            stroke={ch.ringColor}
                            strokeWidth="7"
                            strokeDasharray={circumference}
                            strokeDashoffset={offset}
                            strokeLinecap="round"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                          <span className="text-xs font-bold font-mono text-slate-900 tabular-nums">
                            {safePct.toFixed(0)}%
                          </span>
                          <span className="text-[10px] font-medium text-slate-500">
                            الحصة
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-200 text-[11px]">
                      <div>
                        <span className="text-slate-500 block">عدد الطلبات</span>
                        <strong className="font-mono text-slate-900 tabular-nums">
                          {ch.ordersCount} طلب
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">متوسط الفاتورة</span>
                        <strong className="font-mono text-slate-900 tabular-nums">
                          {avgOrder.toFixed(0)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">نسبة المساهمة</span>
                        <strong className="font-mono text-emerald-700 tabular-nums">
                          {ch.sharePct.toFixed(1)}%
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Sales & Cost % by Category Table */}
          <div className="rounded-2xl border border-[#E4E4DF] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E4E4DF]">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#0B0F14] flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-emerald-600" />
                  <span>
                    {!isGym && !isElectrical && !isBookstore && !isFashion && !isPerfumery
                      ? 'أداء الأقسام ونسبة تكلفة الخامات'
                      : 'أداء الأقسام ونسبة التكلفة المباشرة (COGS)'}
                  </span>
                </h3>
                <p className="text-xs text-[#525A65] mt-0.5">
                  تحليل إيرادات كل قسم رئيسي ومقارنتها بتكلفة الخامات المباشرة وصافي الربح المحقق
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E4E4DF]">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-[#E4E4DF] bg-[#F9F9F7] text-[#525A65] font-bold">
                    <th className="p-3">القسم الرئيسي</th>
                    <th className="p-3">الكمية المباعة</th>
                    <th className="p-3">إجمالي المبيعات</th>
                    <th className="p-3">تكلفة الخامات (COGS)</th>
                    <th className="p-3">نسبة التكلفة</th>
                    <th className="p-3">مجمل الربح الصافي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4DF] text-[#0B0F14]">
                  {categoryAnalytics.map((cat) => (
                    <tr key={cat.id} className="hover:bg-[#F9F9F7] transition-colors">
                      <td className="p-3 font-bold text-slate-900">{cat.name}</td>
                      <td className="p-3 font-mono font-semibold text-slate-700 tabular-nums">
                        {cat.soldQty} وحدة
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-900 tabular-nums">
                        {formatCurrency(cat.revenue, currency, dialect)}
                      </td>
                      <td className="p-3 font-mono font-semibold text-rose-700 tabular-nums">
                        {formatCurrency(cat.cogs, currency, dialect)}
                      </td>
                      <td className="p-3 font-mono font-bold tabular-nums">
                        <span
                          className={
                            cat.foodCostPct > 45 ? 'text-rose-700' : 'text-emerald-700'
                          }
                        >
                          {cat.foodCostPct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="p-3 font-mono font-bold text-emerald-700 tabular-nums">
                        +{formatCurrency(cat.profit, currency, dialect)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 3. Official VAT Tax & Payment Methods Reconciliation Table */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Tax / VAT Table */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-emerald-600" />
                  <span>التقرير الضريبي الرسمي (VAT 14%)</span>
                </h3>
                <span className="text-[11px] font-semibold bg-amber-50 text-amber-800 px-2.5 py-0.5 rounded-md border border-amber-200">
                  جاهز للإقرار الضريبي
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-600 font-medium">إجمالي المبيعات قبل الخصم والضريبة</span>
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {formatCurrency(grossSales, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-600 font-medium">إجمالي الخصومات الممنوحة (−)</span>
                  <strong className="font-mono text-rose-700 tabular-nums">
                    -{formatCurrency(totalDiscountValue, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-600 font-medium">صافي المبيعات الخاضعة للضريبة</span>
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {formatCurrency(netSales, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-lg bg-amber-50/70 border border-amber-200">
                  <span className="text-amber-900 font-semibold">
                    ضريبة القيمة المضافة المحصلة (VAT 14%)
                  </span>
                  <strong className="font-mono font-bold text-amber-800 tabular-nums">
                    {formatCurrency(totalTaxCollected, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-slate-600 font-medium">إجمالي رسوم توصيل الدليفري</span>
                  <strong className="font-mono text-sky-700 tabular-nums">
                    {formatCurrency(totalDeliveryFees, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-sm">
                  <span className="text-emerald-900 font-bold">الإجمالي الشامل المحصل</span>
                  <strong className="font-mono font-bold text-emerald-700 tabular-nums">
                    {formatCurrency(totalGrossWithTaxAndDelivery, currency, dialect)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Payment Methods Breakdown Table */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-emerald-600" />
                  <span>تقرير طرق التحصيل والمدفوعات</span>
                </h3>
              </div>

              <div className="space-y-2.5 text-xs">
                {[
                  {
                    label: 'النقدية بالدرج (كاش)',
                    amount: cashSalesTotal,
                    icon: Banknote,
                    tint: 'bg-emerald-50/70 border-emerald-200 text-emerald-900',
                    iconColor: 'text-emerald-600',
                  },
                  {
                    label: 'بطاقات بنكية وفيزا',
                    amount: cardSalesTotal,
                    icon: CreditCard,
                    tint: 'bg-sky-50/70 border-sky-200 text-sky-900',
                    iconColor: 'text-sky-600',
                  },
                  {
                    label: 'إنستا باي ومحافظ إلكترونية',
                    amount: instapaySalesTotal,
                    icon: Smartphone,
                    tint: 'bg-slate-50 border-slate-200 text-slate-900',
                    iconColor: 'text-slate-600',
                  },
                  {
                    label: 'مبيعات آجلة على الحساب (ذمم)',
                    amount: creditDueTotal,
                    icon: BookOpen,
                    tint: 'bg-rose-50/70 border-rose-200 text-rose-900',
                    iconColor: 'text-rose-600',
                  },
                ].map((pm, idx) => {
                  const totalPayments = Math.max(
                    1,
                    cashSalesTotal + cardSalesTotal + instapaySalesTotal + creditDueTotal
                  );
                  const pct = (pm.amount / totalPayments) * 100;
                  const PmIcon = pm.icon;
                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-lg border flex items-center justify-between ${pm.tint}`}
                    >
                      <div className="flex items-center gap-2.5">
                        <PmIcon className={`h-4 w-4 shrink-0 ${pm.iconColor}`} />
                        <div>
                          <div className="font-bold">{pm.label}</div>
                          <div className="text-[11px] opacity-75 font-mono mt-0.5 tabular-nums">
                            نسبة التحصيل: {pct.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                      <div className="font-mono font-bold text-sm tabular-nums">
                        {formatCurrency(pm.amount, currency, dialect)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                سجل الفواتير الصادرة ({filteredOrders.length})
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                {canUserDeleteInvoice(userRole)
                  ? 'صلاحية المالك: عرض وحذف الفواتير متاح'
                  : 'صلاحية الكاشير: عرض مبيعاتك فقط (الحذف مغلق)'}
              </span>
            </div>
            {filteredOrders.length === 0 ? (
              <div className="py-6 text-center text-xs font-bold text-slate-400">
                لا توجد فواتير مطابقة للفلتر الحالي.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="p-2.5">رقم الفاتورة</th>
                      <th className="p-2.5">الوقت</th>
                      <th className="p-2.5">الكاشير</th>
                      <th className="p-2.5">القناة</th>
                      <th className="p-2.5">طريقة الدفع</th>
                      <th className="p-2.5">الإجمالي</th>
                      {canUserDeleteInvoice(userRole) && onDeleteInvoice && (
                        <th className="p-2.5 text-center">إجراء</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800">
                    {filteredOrders.slice(0, 50).map((invoice) => (
                      <tr key={invoice.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-bold text-slate-900">
                          {invoice.orderNumber}
                        </td>
                        <td className="p-2.5 text-slate-600">{invoice.timestamp}</td>
                        <td className="p-2.5 font-semibold">{invoice.cashierName}</td>
                        <td className="p-2.5">
                          {invoice.orderType === 'dine_in'
                            ? 'صالة'
                            : invoice.orderType === 'delivery'
                            ? 'دليفري'
                            : 'تيك أواي'}
                        </td>
                        <td className="p-2.5 font-mono">{invoice.paymentMethod}</td>
                        <td className="p-2.5 font-mono font-bold tabular-nums text-emerald-700">
                          {formatCurrency(invoice.total, currency, dialect)}
                        </td>
                        {canUserDeleteInvoice(userRole) && onDeleteInvoice && (
                          <td className="p-2.5 text-center">
                            <button
                              type="button"
                              onClick={() => onDeleteInvoice(invoice.id)}
                              className="px-2.5 py-1 rounded-md bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 text-[11px] font-bold transition cursor-pointer"
                            >
                              حذف
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB B: INVENTORY VARIANCE, WASTE VS RETURN & DRIVERS
         ===================================================================== */}
      {activeReportSubTab === 'Enterprise_variance' && (
        <div className="space-y-5">
          {/* 1. Inventory Variance Report */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <Scale className="h-4 w-4 text-emerald-600" />
                  <span>تقرير الانحراف المعياري للمخزون والريسبي</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  يقارن بين الاستهلاك النظري المفترض حسب الريسبي للمبيعات وبين الجرد الفعلي لكشف الهدر أو العجز
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-800 font-semibold text-xs font-mono tabular-nums">
                إجمالي قيمة انحراف الخامات: -
                {inventoryVarianceItems
                  .reduce(
                    (s, v) => s + Math.max(0, v.actualQty - v.theoreticalQty) * v.unitCost,
                    0
                  )
                  .toFixed(0)}{' '}
                ج.م
              </span>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="p-3">الخامة / المكون الأساسي</th>
                    <th className="p-3">الاستهلاك النظري</th>
                    <th className="p-3">الاستهلاك الفعلي (الجرد)</th>
                    <th className="p-3">كمية الانحراف</th>
                    <th className="p-3">قيمة العجز</th>
                    <th className="p-3">التشخيص التلقائي للسبب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {inventoryVarianceItems.map((v) => {
                    const diffQty = v.actualQty - v.theoreticalQty;
                    const diffCost = diffQty * v.unitCost;
                    const diffPct =
                      v.theoreticalQty > 0 ? (diffQty / v.theoreticalQty) * 100 : 0;
                    return (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="p-3 font-bold text-slate-900">{v.item}</td>
                        <td className="p-3 font-mono font-medium text-slate-700 tabular-nums">
                          {v.theoreticalQty} {v.unit}
                        </td>
                        <td className="p-3 font-mono font-bold text-slate-900 tabular-nums">
                          {v.actualQty} {v.unit}
                        </td>
                        <td className="p-3 font-mono font-bold tabular-nums">
                          {diffQty <= 0.01 ? (
                            <span className="text-emerald-700">0.00 (مطابق)</span>
                          ) : (
                            <span className="text-rose-700">
                              +{diffQty.toFixed(2)} {v.unit} ({diffPct.toFixed(1)}%)
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono font-bold tabular-nums">
                          {diffCost <= 1 ? (
                            <span className="text-emerald-700">0 ج.م</span>
                          ) : (
                            <span className="text-rose-700">-{diffCost.toFixed(0)} ج.م</span>
                          )}
                        </td>
                        <td className="p-3 text-slate-600">{v.reason}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. Waste vs Return to Stock + Delivery Drivers Settlement */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Waste vs Return to Stock */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <div className="pb-2.5 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  تحليل المرتجعات: هالك فعلي مقابل مرتجع سليم للمخزن
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  يفصل بين الأصناف التي تلفت بعد دخولها التحضير وبين الأصناف التي أُلغيت وعادت للمخزن
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-xl bg-rose-50/70 border border-rose-200 space-y-1">
                  <span className="text-xs font-semibold text-rose-800 flex items-center gap-1.5">
                    <Flame className="h-3.5 w-3.5 text-rose-600" />
                    <span>هالك بعد التحضير</span>
                  </span>
                  <div className="text-xl font-bold font-mono text-rose-700 tabular-nums">
                    {formatCurrency(totalWasteCostValue, currency, dialect)}
                  </div>
                  <p className="text-[11px] text-rose-700/90">
                    تم خصمه نهائياً من المخزون ولا يعود للرف
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <span className="text-xs font-semibold text-emerald-800 flex items-center gap-1.5">
                    <RefreshCw className="h-3.5 w-3.5 text-emerald-600" />
                    <span>مرتجع سليم للمخزن</span>
                  </span>
                  <div className="text-xl font-bold font-mono text-emerald-700 tabular-nums">
                    {formatCurrency(totalReturnToStockValue, currency, dialect)}
                  </div>
                  <p className="text-[11px] text-emerald-700/90">
                    إلغاء قبل التحضير — تمت إعادته لرصيد المخزن
                  </p>
                </div>
              </div>
            </div>

            {/* Delivery Drivers Financial Settlement OR PT Trainers Commission Settlement */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <div className="pb-2.5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    {isGym ? (
                      <UserCheck className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Bike className="h-4 w-4 text-slate-700" />
                    )}
                    <span>
                      {isGym
                        ? 'تقرير عمولات كباتن التدريب الشخصي (PT)'
                        : 'تقرير تصفية عهدة الطيارين والمناديب'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isGym
                      ? 'حصر جلسات التدريب الشخصي PT المنفذة ونسبة عمولة كل كابتن مدرب'
                      : 'المبالغ النقدية المطلوب تحصيلها من كل طيار/مندوب في نهاية الوردية'}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                      <th className="p-2.5">{isGym ? 'اسم الكابتن المدرب' : 'اسم الطيار (الكابتن)'}</th>
                      <th className="p-2.5">{isGym ? 'باقات وحصص PT' : 'عدد الطلبات'}</th>
                      <th className="p-2.5">{isGym ? 'عمولة الكابتن (30%)' : 'رسوم التوصيل'}</th>
                      <th className="p-2.5">{isGym ? 'صافي إيراد الجيم' : 'المطلوب توريده للخزينة'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800">
                    {(!isGym && driverSettlements.length === 0) ? (
                      <tr>
                        <td colSpan={4} className="p-4 text-center text-slate-500 font-medium">
                          لا توجد طلبات توصيل (دليفري) مسجلة في هذه الفترة حتى الآن.
                        </td>
                      </tr>
                    ) : (
                      (isGym
                        ? [
                            {
                              driverName: 'كابتن سيف الدين طارق (Head Coach)',
                              ordersCount: 9,
                              deliveryFeesTotal: 3240,
                              cashToCollect: 7560,
                            },
                            {
                              driverName: 'كابتن مريم وائل (Fitness & Rehab)',
                              ordersCount: 6,
                              deliveryFeesTotal: 2160,
                              cashToCollect: 5040,
                            },
                            {
                              driverName: 'كابتن عمر الجبالي (CrossFit & Strength)',
                              ordersCount: 5,
                              deliveryFeesTotal: 1800,
                              cashToCollect: 4200,
                            },
                          ]
                        : driverSettlements
                      ).map((drv, idx) => (
                        <tr key={idx} className="hover:bg-slate-50">
                          <td className="p-2.5 font-bold text-slate-900">
                            {drv.driverName}
                          </td>
                          <td className="p-2.5 font-mono font-medium tabular-nums">
                            {drv.ordersCount} {isGym ? 'مشترك' : 'أوردر'}
                          </td>
                          <td className="p-2.5 font-mono text-sky-700 font-semibold tabular-nums">
                            {drv.deliveryFeesTotal} ج.م
                          </td>
                          <td className="p-2.5 font-mono font-bold text-emerald-700 tabular-nums">
                            {drv.cashToCollect} ج.م
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 0: THE 5 RECEIPTS & OWNER EMAIL */}
      {activeReportSubTab === 'five_receipts' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  الإشعارات الرقابية المرسلة لبريد الإدارة العامة
                </h3>
                <span className="text-xs font-mono text-slate-600">{ownerEmail}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={() => handleDispatchAlertEmail(false)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-xs transition-colors cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {isSendingEmail ? 'جاري الإرسال...' : 'إرسال التقرير الرقابي الآن'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(buildFiveReceiptsEmailText());
                  setCopiedReport(true);
                  setTimeout(() => setCopiedReport(false), 2000);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                {copiedReport ? 'تم النسخ' : 'نسخ التقرير'}
              </button>
            </div>
          </div>

          {/* Compact Settings Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <label className="block text-slate-600 font-semibold mb-1">البريد الإلكتروني للإدارة</label>
              <input
                type="email"
                dir="ltr"
                value={ownerEmail}
                onChange={(e) => handleSaveEmail(e.target.value)}
                className="w-full rounded-lg bg-white border border-slate-200 px-3 py-1.5 font-mono text-slate-900"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                حد الإرسال التلقائي (عدد البونات)
              </label>
              <input
                type="number"
                min={1}
                max={25}
                value={voidOrdersThreshold}
                onChange={(e) =>
                  setVoidOrdersThreshold(Math.max(1, parseInt(e.target.value) || 5))
                }
                className="w-full rounded-lg bg-white border border-slate-200 px-3 py-1.5 font-mono font-bold text-rose-700 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-semibold mb-1">
                حد نسبة الخصم (%)
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={discountPctThreshold}
                onChange={(e) =>
                  setDiscountPctThreshold(Math.max(1, parseInt(e.target.value) || 10))
                }
                className="w-full rounded-lg bg-white border border-slate-200 px-3 py-1.5 font-mono font-bold text-slate-900 tabular-nums"
              />
            </div>
          </div>

          {/* Visual Receipts Grid */}
          {flaggedReceipts.length === 0 ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-8 text-center text-xs font-medium text-slate-500">
              لا توجد فواتير ملغاة أو بخصومات استثنائية في هذه الوردية حتى الآن.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {flaggedReceipts.map((bon, idx) => {
                const isRefund = bon.status === 'refunded';
                return (
                  <div
                    key={bon.id}
                    className="rounded-xl bg-slate-50 text-slate-900 p-3.5 border border-slate-200 flex flex-col justify-between text-[11px]"
                  >
                    <div>
                      <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-2 mb-2">
                        <span className="font-bold text-xs text-slate-900">
                          بون {idx + 1}
                        </span>
                        <span className="font-mono font-bold text-slate-700 tabular-nums">
                          #{bon.orderNumber}
                        </span>
                      </div>

                      <div className="space-y-0.5 text-[11px] text-slate-500 border-b border-dashed border-slate-300 pb-2 mb-2">
                        <div className="flex justify-between">
                          <span>الوقت:</span>
                          <strong className="text-slate-900 font-mono tabular-nums">{bon.timestamp}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>الكاشير:</span>
                          <strong className="text-slate-900">{bon.cashierName}</strong>
                        </div>
                      </div>

                      <div className="space-y-1.5 mb-3">
                        {bon.items.map((it, iIdx) => (
                          <div
                            key={iIdx}
                            className="bg-white rounded-md p-1.5 border border-slate-200"
                          >
                            <div className="flex justify-between font-semibold text-slate-900">
                              <span>
                                {it.quantity}× {it.product.nameEg || it.product.nameAr}
                              </span>
                              <span className="font-mono tabular-nums">
                                {(getCartItemUnitPrice(it) * it.quantity).toFixed(0)} ج
                              </span>
                            </div>
                            {it.notes && (
                              <div className="text-[10px] text-slate-500 mt-0.5">
                                {it.notes}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-dashed border-slate-300 pt-2 space-y-1.5">
                      {bon.discountAmount > 0 && (
                        <div className="flex justify-between text-[11px] text-amber-700 font-semibold font-mono tabular-nums">
                          <span>الخصم:</span>
                          <span>-{bon.discountAmount} ج.م</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center font-bold text-xs text-slate-900">
                        <span>الإجمالي:</span>
                        <span className="font-mono text-sm text-rose-700 tabular-nums">
                          {bon.total.toFixed(0)} ج.م
                        </span>
                      </div>

                      <div
                        className={`text-center py-1 px-2 rounded-md font-semibold text-[10px] ${
                          isRefund
                            ? 'bg-rose-50 text-rose-800 border border-rose-200'
                            : 'bg-amber-50 text-amber-900 border border-amber-200'
                        }`}
                      >
                        {bon.refundReason || 'خصم على الفاتورة'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 1: FORENSIC SALES, VOIDS & DISCOUNTS BREAKDOWN */}
      {activeReportSubTab === 'forensic_rates' && (
        <div className="space-y-5">
          {/* 4 Key Rate Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Sales Velocity */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600 font-semibold">
                <span>معدل وصافي المبيعات</span>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="text-xl font-bold font-mono text-emerald-700 tabular-nums">
                {formatCurrency(netSales, currency, dialect)}
              </div>
              <div className="text-xs text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
                <span>
                  عدد الأوردرات:{' '}
                  <strong className="text-slate-900 font-mono tabular-nums">{scaledOrdersCount}</strong>
                </span>
                <span>
                  متوسط البون:{' '}
                  <strong className="text-slate-900 font-mono tabular-nums">{avgTicketValue.toFixed(0)} ج</strong>
                </span>
              </div>
            </div>

            {/* Cancellation & Void Rate */}
            <div
              className={`rounded-xl border p-4 space-y-2 ${
                isHighVoidsAlert
                  ? 'border-rose-300 bg-rose-50/70'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-rose-700 font-semibold">
                <span>معدل الإلغاء والحذف والمرتجع</span>
                <Ban className="h-4 w-4 text-rose-600" />
              </div>
              <div className="flex items-baseline justify-between">
                <div className="text-xl font-bold font-mono text-rose-700 tabular-nums">
                  {totalCancellationEventsCount} عمليات إلغاء
                </div>
                <span className="text-xs font-mono font-semibold text-rose-700 tabular-nums">
                  ({cancellationRatePct.toFixed(1)}%)
                </span>
              </div>
              <div className="text-xs text-slate-600 flex items-center justify-between pt-2 border-t border-slate-200/70">
                <span>
                  قيمة الملغي:{' '}
                  <strong className="text-rose-700 font-mono tabular-nums">
                    {totalCancelledMoneyValue.toFixed(2)} ج.م
                  </strong>
                </span>
                <span className="font-mono tabular-nums">حد الإنذار: {voidOrdersThreshold}</span>
              </div>
            </div>

            {/* Discount Rate */}
            <div
              className={`rounded-xl border p-4 space-y-2 ${
                isHighDiscountAlert
                  ? 'border-amber-300 bg-amber-50/70'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-700 font-semibold">
                <span>معدل ونسبة الخصومات</span>
                <Percent className="h-4 w-4 text-amber-600" />
              </div>
              <div className="flex items-baseline justify-between">
                <div className="text-xl font-bold font-mono text-slate-900 tabular-nums">
                  {formatCurrency(totalDiscountValue, currency, dialect)}
                </div>
                <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                  ({discountRatePct.toFixed(1)}%)
                </span>
              </div>
              <div className="text-xs text-slate-600 flex items-center justify-between pt-2 border-t border-slate-200/70">
                <span>
                  فواتير بخصم:{' '}
                  <strong className="text-slate-900 font-mono tabular-nums">
                    {discountedOrders.length} فاتورة
                  </strong>
                </span>
                <span className="font-mono tabular-nums">حد الإنذار: {discountPctThreshold}%</span>
              </div>
            </div>

            {/* Category & Payment Split */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600 font-semibold">
                <span>توزيع المبيعات حسب النوع</span>
                <BarChart3 className="h-4 w-4 text-sky-600" />
              </div>
              <div className="space-y-1 text-xs pt-0.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">الأصناف الرئيسية:</span>
                  <strong className="font-mono text-slate-900 tabular-nums">
                    {mainMealsSalesTotal.toFixed(0)} ج.م
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">الطلبات والمشروبات:</span>
                  <strong className="font-mono text-emerald-700 tabular-nums">
                    {sandwichesAndDrinksSalesTotal.toFixed(0)} ج.م
                  </strong>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-100 text-[11px] font-mono tabular-nums">
                  <span className="text-slate-500">كاش: {cashSalesTotal.toFixed(0)} ج</span>
                  <span className="text-slate-500">
                    فيزا/انستا: {(cardSalesTotal + instapaySalesTotal).toFixed(0)} ج
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION A: DETAILED CANCELLED / VOIDED / REFUNDED ORDERS TABLE */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Ban className="h-4 w-4 text-rose-600" />
                  <span>
                    كشف الأوردرات والأصناف الملغاة والمرتجعة بالتفصيل
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  يعرض أي فاتورة تم استرجاعها بعد الطباعة أو أي صنف تم حذفه من الشاشة بعد نزوله
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-700 font-semibold text-xs font-mono tabular-nums">
                إجمالي الملغي: {totalCancellationEventsCount} حركات (
                {totalCancelledMoneyValue.toFixed(2)} ج.م)
              </span>
            </div>

            {refundedOrders.length === 0 && voidAuditEntries.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-xs">
                لا توجد أي أوردرات ملغاة أو أصناف محذوفة اليوم حتى الآن.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 font-semibold bg-slate-50">
                      <th className="p-3">رقم الأوردر / الحركة</th>
                      <th className="p-3">التاريخ والوقت</th>
                      <th className="p-3">نوع الإلغاء والأصناف</th>
                      <th className="p-3">السبب المسجل</th>
                      <th className="p-3">الكاشير</th>
                      <th className="p-3">حالة المخزن</th>
                      <th className="p-3">المبلغ الملغي</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800">
                    {refundedOrders.map((ord) => (
                      <tr key={ord.id} className="bg-rose-50/40">
                        <td className="p-3 font-mono font-bold text-rose-700 tabular-nums">
                          {ord.orderNumber}
                        </td>
                        <td className="p-3 font-mono text-slate-700 tabular-nums">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            <span>{ord.timestamp}</span>
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="font-bold text-rose-700 block">
                            إلغاء واسترجاع فاتورة مطبوعة بالكامل
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {ord.items
                              .map((i) => `${i.product.nameEg} (×${i.quantity})`)
                              .join(' + ')}
                          </span>
                        </td>
                        <td className="p-3 text-slate-900 font-medium">
                          {ord.refundReason || 'مرتجع فاتورة مطبوعة باعتماد المدير (PIN)'}
                        </td>
                        <td className="p-3 text-slate-700">{ord.cashierName}</td>
                        <td className="p-3 text-slate-600 text-xs">
                          تمت معالجة المخزن
                        </td>
                        <td className="p-3 font-mono font-bold text-rose-700 tabular-nums">
                          {ord.total.toFixed(2)} ج.م
                        </td>
                      </tr>
                    ))}

                    {voidAuditEntries.map((log) => {
                      const isWaste =
                        log.actionType === 'waste_item' || Boolean(log.isWaste);
                      return (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-900 tabular-nums">
                            {log.orderNumber || 'أثناء الطلب'}
                          </td>
                          <td className="p-3 font-mono text-slate-700 tabular-nums">
                            <div className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-slate-400" />
                              <span>{log.timestamp}</span>
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-slate-900">
                              {log.title || log.description}
                            </div>
                            {log.details && (
                              <div className="text-[11px] text-slate-500">
                                {log.details}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-emerald-700 font-medium">
                            {log.reason || 'بدون سبب'}
                          </td>
                          <td className="p-3 text-slate-700">{log.cashierName}</td>
                          <td className="p-3">
                            {isWaste ? (
                              <span className="text-rose-700 font-semibold text-xs">
                                هالك (خصم من المخزن)
                              </span>
                            ) : (
                              <span className="text-emerald-700 font-semibold text-xs">
                                رجع للمخزن سليم
                              </span>
                            )}
                          </td>
                          <td className="p-3 font-mono font-bold text-rose-700 tabular-nums">
                            {log.amountImpact ? `${log.amountImpact.toFixed(2)} ج.م` : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SECTION B: DETAILED DISCOUNTS TABLE */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Percent className="h-4 w-4 text-amber-600" />
                  <span>
                    كشف الخصومات التفصيلي (الأوردرات المخصومة، نسبة الخصم، الكاشير، والتوقيت)
                  </span>
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-900 font-semibold text-xs font-mono tabular-nums">
                إجمالي الخصومات: {totalDiscountValue.toFixed(2)} ج.م (
                {discountRatePct.toFixed(1)}% من المبيعات)
              </span>
            </div>

            {discountedOrders.length === 0 && discountAuditEntries.length === 0 ? (
              <div className="py-8 text-center text-slate-500 text-xs">
                لم يتم منح أي خصومات على الفواتير اليوم.
              </div>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 font-semibold bg-slate-50">
                      <th className="p-3">رقم الفاتورة</th>
                      <th className="p-3">التوقيت</th>
                      <th className="p-3">الأصل قبل الخصم</th>
                      <th className="p-3">قيمة الخصم</th>
                      <th className="p-3">نسبة الخصم %</th>
                      <th className="p-3">الصافي المدفوع</th>
                      <th className="p-3">الكاشير</th>
                      <th className="p-3">العميل / السبب</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-800">
                    {discountedOrders.map((ord) => {
                      const pct =
                        ord.subtotal > 0
                          ? ((ord.discountAmount / ord.subtotal) * 100).toFixed(1)
                          : '0';
                      return (
                        <tr key={ord.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-900 tabular-nums">
                            {ord.orderNumber}
                          </td>
                          <td className="p-3 font-mono text-slate-700 tabular-nums">{ord.timestamp}</td>
                          <td className="p-3 font-mono text-slate-700 tabular-nums">
                            {ord.subtotal.toFixed(2)} ج.م
                          </td>
                          <td className="p-3 font-mono font-bold text-rose-700 tabular-nums">
                            -{ord.discountAmount.toFixed(2)} ج.م
                          </td>
                          <td className="p-3 font-mono font-bold text-amber-700 tabular-nums">
                            {pct}%
                          </td>
                          <td className="p-3 font-mono font-bold text-emerald-700 tabular-nums">
                            {ord.total.toFixed(2)} ج.م
                          </td>
                          <td className="p-3 text-slate-700">{ord.cashierName}</td>
                          <td className="p-3 text-slate-600">
                            {ord.customerName || 'موافقة المدير (PIN)'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* SECTION C: CASHIER PERFORMANCE & RISK MATRIX */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-emerald-600" />
                  <span>
                    تقييم أداء ورقابة موظفي الكاشير (المبيعات مقابل الإلغاءات والخصومات)
                  </span>
                </h3>
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 font-semibold bg-slate-50">
                    <th className="p-3">اسم الكاشير</th>
                    <th className="p-3">عدد الفواتير المكتملة</th>
                    <th className="p-3">إجمالي المبيعات</th>
                    <th className="p-3">عدد مرات الإلغاء/الحذف</th>
                    <th className="p-3">قيمة الملغي عنده</th>
                    <th className="p-3">الخصومات الممنوحة</th>
                    <th className="p-3">إعادة طباعة البون (COPY)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {cashierStats.map((cs, idx) => (
                    <tr key={idx} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{cs.name}</td>
                      <td className="p-3 font-mono text-slate-700 tabular-nums">
                        {cs.ordersCount} فاتورة
                      </td>
                      <td className="p-3 font-mono font-bold text-emerald-700 tabular-nums">
                        {cs.totalSales.toFixed(2)} ج.م
                      </td>
                      <td className="p-3 font-mono font-semibold tabular-nums">
                        <span
                          className={
                            cs.voidsCount >= 3 ? 'text-rose-700' : 'text-slate-700'
                          }
                        >
                          {cs.voidsCount} مرات
                        </span>
                      </td>
                      <td className="p-3 font-mono font-semibold text-rose-700 tabular-nums">
                        {cs.voidsValue.toFixed(2)} ج.م
                      </td>
                      <td className="p-3 font-mono font-semibold text-slate-900 tabular-nums">
                        {cs.totalDiscounts.toFixed(2)} ج.م
                      </td>
                      <td className="p-3 font-mono text-slate-700 tabular-nums">
                        {cs.reprintsCount} نسخ مكررة
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SHIFT Z-REPORTS HISTORY */}
      {activeReportSubTab === 'z_reports' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                تقارير تقفيل الورديات اليومية المفصلة (المطلوب vs ما كتبه الكاشير)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                مقارنة تفصيلية باليوم والساعة لكل وردية توضح المبلغ المطلوب والمبلغ المسلم في الكاش والفيزا والمحافظ والمصاريف
              </p>
            </div>
          </div>

          {zReports.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs">
              لم يتم إقفال أي وردية اليوم بعد. عند قيام الكاشير بتقفيل الوردية سيظهر التقرير المفصل هنا.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {zReports.map((rep) => {
                const actualVisa = rep.actualVisaCounted ?? rep.visaTotal;
                const actualInsta = rep.actualInstapayCounted ?? rep.instapayTotal;
                const visaDiff = rep.visaDifference ?? actualVisa - rep.visaTotal;
                const instaDiff = rep.instapayDifference ?? actualInsta - rep.instapayTotal;
                const totalExpected =
                  rep.totalExpectedAllMethods ??
                  rep.expectedCash + rep.visaTotal + rep.instapayTotal;
                const totalActual =
                  rep.totalActualAllMethods ??
                  rep.actualCashCounted + actualVisa + actualInsta;
                const totalDiff =
                  rep.totalDifferenceAllMethods ?? totalActual - totalExpected;

                return (
                  <div
                    key={rep.id}
                    className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                      <div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-slate-900 text-sm tabular-nums">
                            {rep.shiftNumber}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-slate-900 font-semibold">
                            {rep.cashierName}
                          </span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-slate-600">{rep.branch}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {rep.date} · {rep.ordersCount} فاتورة
                        </div>
                      </div>

                      {Math.abs(totalDiff) < 0.01 ? (
                        <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                          مطابق تماماً (0.00 ج)
                        </span>
                      ) : totalDiff < 0 ? (
                        <span className="px-2.5 py-1 rounded-md bg-rose-50 text-rose-700 border border-rose-200 font-semibold font-mono tabular-nums">
                          عجز: {Math.abs(totalDiff).toFixed(2)} ج.م
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold font-mono tabular-nums">
                          زيادة: +{totalDiff.toFixed(2)} ج.م
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-white p-2.5 rounded-lg border border-slate-200">
                      <div>
                        <span className="text-slate-500 block">عهدة بداية الوردية</span>
                        <strong className="font-mono text-slate-900 tabular-nums">
                          {rep.openingCash.toFixed(2)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">إجمالي مبيعات الوردية</span>
                        <strong className="font-mono text-slate-900 tabular-nums">
                          {rep.totalShiftSales.toFixed(2)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">المصاريف والنثرية</span>
                        <strong className="font-mono text-rose-700 tabular-nums">
                          -{(rep.drawerPayouts || 0).toFixed(2)} ج
                        </strong>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                      <table className="w-full text-right text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                            <th className="p-2">طريقة الدفع</th>
                            <th className="p-2">المبلغ المطلوب</th>
                            <th className="p-2">المسجل فعلياً</th>
                            <th className="p-2">الفرق</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          <tr>
                            <td className="p-2 font-semibold text-slate-900">
                              الكاش الصافي بالدرج
                            </td>
                            <td className="p-2 font-mono font-medium text-slate-700 tabular-nums">
                              {rep.expectedCash.toFixed(2)} ج
                            </td>
                            <td className="p-2 font-mono font-bold text-slate-900 tabular-nums">
                              {rep.actualCashCounted.toFixed(2)} ج
                            </td>
                            <td
                              className={`p-2 font-mono font-bold tabular-nums ${
                                Math.abs(rep.difference) < 0.01
                                  ? 'text-emerald-700'
                                  : rep.difference < 0
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {Math.abs(rep.difference) < 0.01
                                ? 'مطابق'
                                : rep.difference < 0
                                ? `عجز ${Math.abs(rep.difference).toFixed(2)} ج`
                                : `زيادة +${rep.difference.toFixed(2)} ج`}
                            </td>
                          </tr>

                          <tr>
                            <td className="p-2 font-semibold text-slate-900">
                              الفيزا (ماكينة الكارت)
                            </td>
                            <td className="p-2 font-mono font-medium text-slate-700 tabular-nums">
                              {rep.visaTotal.toFixed(2)} ج
                            </td>
                            <td className="p-2 font-mono font-bold text-slate-900 tabular-nums">
                              {actualVisa.toFixed(2)} ج
                            </td>
                            <td
                              className={`p-2 font-mono font-bold tabular-nums ${
                                Math.abs(visaDiff) < 0.01
                                  ? 'text-emerald-700'
                                  : visaDiff < 0
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {Math.abs(visaDiff) < 0.01
                                ? 'مطابق'
                                : visaDiff < 0
                                ? `عجز ${Math.abs(visaDiff).toFixed(2)} ج`
                                : `زيادة +${visaDiff.toFixed(2)} ج`}
                            </td>
                          </tr>

                          <tr>
                            <td className="p-2 font-semibold text-slate-900">
                              إنستا باي والمحافظ
                            </td>
                            <td className="p-2 font-mono font-medium text-slate-700 tabular-nums">
                              {rep.instapayTotal.toFixed(2)} ج
                            </td>
                            <td className="p-2 font-mono font-bold text-slate-900 tabular-nums">
                              {actualInsta.toFixed(2)} ج
                            </td>
                            <td
                              className={`p-2 font-mono font-bold tabular-nums ${
                                Math.abs(instaDiff) < 0.01
                                  ? 'text-emerald-700'
                                  : instaDiff < 0
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {Math.abs(instaDiff) < 0.01
                                ? 'مطابق'
                                : instaDiff < 0
                                ? `عجز ${Math.abs(instaDiff).toFixed(2)} ج`
                                : `زيادة +${instaDiff.toFixed(2)} ج`}
                            </td>
                          </tr>

                          <tr className="bg-slate-50 font-bold">
                            <td className="p-2 text-slate-900">الإجمالي الكلي</td>
                            <td className="p-2 font-mono text-slate-900 tabular-nums">
                              {totalExpected.toFixed(2)} ج
                            </td>
                            <td className="p-2 font-mono text-slate-900 tabular-nums">
                              {totalActual.toFixed(2)} ج
                            </td>
                            <td
                              className={`p-2 font-mono tabular-nums ${
                                Math.abs(totalDiff) < 0.01
                                  ? 'text-emerald-700'
                                  : totalDiff < 0
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {Math.abs(totalDiff) < 0.01
                                ? 'مطابق 100%'
                                : totalDiff < 0
                                ? `إجمالي عجز: ${Math.abs(totalDiff).toFixed(2)} ج`
                                : `إجمالي زيادة: +${totalDiff.toFixed(2)} ج`}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {(rep.extraExpensesTitle || rep.notes) && (
                      <div className="text-[11px] text-slate-700 bg-white px-3 py-2 rounded-lg border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        {rep.extraExpensesTitle && (
                          <span>
                            <strong className="text-rose-700">بيان المصاريف:</strong>{' '}
                            {rep.extraExpensesTitle}
                          </span>
                        )}
                        {rep.notes && (
                          <span>
                            <strong className="text-slate-900">ملاحظات:</strong> {rep.notes}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: SECURITY AUDIT LOG */}
      {activeReportSubTab === 'audit_log' && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                سجل الرقابة الأمني الكامل (Audit Log)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                يوثق كل عملية حذف صنف، تسجيل هالك، خصم، إعادة طباعة بون، أو سحب نقدية من الدرج بالتوقيت والسبب
              </p>
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <div className="py-12 text-center text-slate-500 text-xs">
              لا توجد أي عمليات استثنائية مسجلة حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                    <th className="p-3">التوقيت</th>
                    <th className="p-3">نوع الحركة</th>
                    <th className="p-3">التفاصيل</th>
                    <th className="p-3">السبب المسجل</th>
                    <th className="p-3">الكاشير</th>
                    <th className="p-3">الأثر المالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-800">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50">
                      <td className="p-3 font-mono text-slate-600 tabular-nums">{log.timestamp}</td>
                      <td className="p-3 font-semibold text-slate-900">
                        {log.title || log.description}
                      </td>
                      <td className="p-3 text-slate-700">
                        {log.details || log.description}
                      </td>
                      <td className="p-3 text-emerald-700 font-medium">
                        {log.reason || '—'}
                      </td>
                      <td className="p-3 text-slate-600">{log.cashierName}</td>
                      <td className="p-3 font-mono font-bold text-rose-700 tabular-nums">
                        {log.amountImpact ? `${log.amountImpact.toFixed(2)} ج.م` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: PROFIT & LOSS STATEMENT */}
      {activeReportSubTab === 'pnl' && (
        <div className="space-y-5">
          <ExecutiveFinancialCharts
            orders={orders}
            expenses={expenses}
            products={products}
            currency={currency}
            dialect={dialect}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500 font-semibold mb-1">
                صافي إيرادات المبيعات (بعد الخصم)
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 tabular-nums tracking-tight">
                {formatCurrency(netSales, currency, dialect)}
              </div>
              <div className="mt-2 text-xs text-slate-600 flex items-center gap-1 font-medium tabular-nums">
                <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                <span>إجمالي عدد الفواتير المكتملة: {scaledOrdersCount}</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="text-xs text-slate-500 font-semibold mb-1">
                إجمالي تكلفة الخامات والمصروفات
              </div>
              <div className="text-2xl font-bold font-mono text-rose-700 tabular-nums tracking-tight">
                {formatCurrency(totalExpenses + estimatedCogs, currency, dialect)}
              </div>
              <div className="mt-2 text-xs text-slate-500">
                شامل تكلفة البضاعة والخامات والمصروفات التشغيلية
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5">
              <div className="text-xs text-emerald-800 font-semibold mb-1">
                صافي الربح التشغيلي الحقيقي
              </div>
              <div className="text-2xl font-bold font-mono text-emerald-700 tabular-nums tracking-tight">
                {formatCurrency(netOperatingProfit, currency, dialect)}
              </div>
              <div className="mt-2 text-xs text-emerald-800 font-semibold tabular-nums">
                هامش الربح الصافي:{' '}
                {netSales > 0 ? ((netOperatingProfit / netSales) * 100).toFixed(1) : 0}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 5: MENU ENGINEERING */}
      {activeReportSubTab === 'menu_engineering' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <Flame className="h-5 w-5 text-emerald-600" />
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  الأصناف النجوم (الأعلى مبيعاً وربحية)
                </h3>
                <p className="text-xs text-slate-500">
                  أصناف تحقق أعلى هامش ربح وتُطلب بكثرة
                </p>
              </div>
            </div>
            <div className="space-y-2.5">
              {starProducts.map((item, idx) => (
                <div
                  key={item.product.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-7 w-7 rounded-lg bg-emerald-50 text-emerald-700 font-mono font-bold text-xs flex items-center justify-center border border-emerald-200 tabular-nums">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-slate-900 text-xs sm:text-sm">
                        {item.product.nameEg}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        سعر البيع: {item.product.price} ج · التكلفة: {item.product.cost} ج ·
                        هامش الربح:{' '}
                        <strong className="text-emerald-700">{item.profitMarginPct}%</strong>
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="font-mono font-bold text-sm text-emerald-700 tabular-nums">
                      +{formatCurrency(item.totalProfitGenerated, currency, dialect)}
                    </div>
                    <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                      مبيعات: {item.soldQty} {item.product.unit}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-200">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  أصناف راكدة أو بطيئة الحركة
                </h3>
                <p className="text-xs text-slate-500">
                  أصناف قليلة الحركة في الوردية — يُنصح بعمل عروض كومبو عليها
                </p>
              </div>
            </div>
            <div className="space-y-2.5">
              {slowProducts.map((item) => (
                <div
                  key={item.product.id}
                  className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-slate-900 text-xs sm:text-sm">
                      {item.product.nameEg}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      الرصيد بالمخزن:{' '}
                      <strong className="text-slate-900">{item.product.stock}</strong> · هامش
                      الربح: {item.profitMarginPct}%
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200 font-mono tabular-nums">
                    مبيعات: {item.soldQty} فقط
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 5 RECEIPTS EMAIL VIEWER & BACKGROUND DISPATCH MODAL */}
      {showEmailPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-3 sm:p-5 overflow-y-auto"
          onClick={() => setShowEmailPreviewModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="معاينة البونات المرسلة لإيميل الإدارة"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-5xl rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl space-y-5 text-slate-900 my-auto"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    الـ 5 بونات المرسلة تلقائياً لإيميل الإدارة ({ownerEmail})
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    يتم إرسال الـ 5 بونات بشكل منظم في الخلفية مباشرة من داخل النظام
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSendingEmail}
                  onClick={() => handleDispatchAlertEmail(false)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-xs transition-colors cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {isSendingEmail
                      ? 'جاري إرسال الـ 5 بونات...'
                      : 'إرسال الـ 5 بونات الآن'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEmailPreviewModal(false)}
                  className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Receipt className="h-4 w-4 text-slate-600" />
                  <span>البونات الخمسة المرفقة في الرسالة</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(buildFiveReceiptsEmailText());
                    setCopiedReport(true);
                    setTimeout(() => setCopiedReport(false), 2000);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-emerald-800 font-semibold transition-colors cursor-pointer"
                >
                  {copiedReport ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>تم نسخ الـ 5 بونات</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>نسخ الـ 5 بونات</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {flaggedReceipts.map((bon, idx) => {
                  const isRefund = bon.status === 'refunded';
                  return (
                    <div
                      key={bon.id}
                      className="rounded-xl bg-slate-50 text-slate-900 p-3.5 border border-slate-200 flex flex-col justify-between text-[11px]"
                    >
                      <div>
                        <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-2 mb-2">
                          <span className="font-bold text-xs text-slate-900">
                            بون {idx + 1}
                          </span>
                          <span className="font-mono font-bold text-slate-700 tabular-nums">
                            #{bon.orderNumber}
                          </span>
                        </div>
                        <div className="space-y-1 mb-2 text-[11px]">
                          {bon.items.map((it, iIdx) => (
                            <div key={iIdx} className="flex justify-between font-medium">
                              <span>
                                {it.quantity}× {it.product.nameEg || it.product.nameAr}
                              </span>
                              <span className="font-mono tabular-nums">{(getCartItemUnitPrice(it) * it.quantity).toFixed(0)} ج</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="border-t border-dashed border-slate-300 pt-2">
                        <div className="flex justify-between font-bold text-rose-700 font-mono tabular-nums">
                          <span>الإجمالي:</span>
                          <span>{bon.total.toFixed(0)} ج.م</span>
                        </div>
                        <div
                          className={`mt-1 text-center py-0.5 px-1.5 rounded text-[10px] font-semibold ${
                            isRefund
                              ? 'bg-rose-50 text-rose-800 border border-rose-200'
                              : 'bg-amber-50 text-amber-900 border border-amber-200'
                          }`}
                        >
                          {bon.refundReason || 'خصم'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
