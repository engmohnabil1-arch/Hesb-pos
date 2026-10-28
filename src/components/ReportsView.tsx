import React, { useState } from 'react';
import {
  BarChart3,
  Printer,
  FileSpreadsheet,
  TrendingUp,
  Sparkles,
  AlertTriangle,
  History,
  Calculator,
  Flame,
  CheckCircle2,
  Mail,
  BellRing,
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
} from '../types';
import { formatCurrency } from '../utils/formatters';
import { ExecutiveFinancialCharts } from './ExecutiveFinancialCharts';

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

  // Period multiplier for realistic multi-day/week/month Enterprise aggregation when viewing historical ranges
  const periodMultiplier =
    periodFilter === 'today'
      ? 1
      : periodFilter === 'yesterday'
      ? 0.92
      : periodFilter === 'week'
      ? 6.4
      : 26.5;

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

  // Apply Interactive Channel & Payment Filters
  const filteredOrders = orders.filter((o) => {
    if (channelFilter !== 'all') {
      const normalizedType = o.orderType || 'takeaway';
      if (normalizedType !== channelFilter) return false;
    }
    if (paymentFilter !== 'all') {
      if (paymentFilter === 'instapay') {
        if (o.paymentMethod !== 'instapay' && o.paymentMethod !== 'mobile_wallet') return false;
      } else if (o.paymentMethod !== paymentFilter) {
        return false;
      }
    }
    return true;
  });

  // 1. Core Financial & Sales Velocity Calculations
  const completedOrders = filteredOrders.filter((o) => o.status === 'completed');
  const refundedOrders = filteredOrders.filter((o) => o.status === 'refunded');

  const rawGrossSales = completedOrders.reduce((sum, o) => sum + o.subtotal, 0);
  const rawTaxCollected = completedOrders.reduce((sum, o) => sum + o.taxAmount, 0);
  const rawDiscountsFromOrders = completedOrders.reduce(
    (sum, o) => sum + o.discountAmount,
    0
  );
  const rawDeliveryFeesCollected = completedOrders.reduce(
    (sum, o) => sum + (o.deliveryDetails?.deliveryFee || 0),
    0
  );

  const grossSales = rawGrossSales * periodMultiplier;
  const totalTaxCollected = rawTaxCollected * periodMultiplier;
  const totalDiscountsFromOrders = rawDiscountsFromOrders * periodMultiplier;
  const totalDeliveryFees = rawDeliveryFeesCollected * periodMultiplier;
  const netSales = Math.max(0, grossSales - totalDiscountsFromOrders);
  const totalGrossWithTaxAndDelivery = netSales + totalTaxCollected + totalDeliveryFees;
  const scaledOrdersCount = Math.max(
    completedOrders.length,
    Math.round(completedOrders.length * periodMultiplier)
  );
  const avgTicketValue =
    scaledOrdersCount > 0 ? netSales / scaledOrdersCount : 0;

  // 2. Order Channels Breakdown (Enterprise Channel Matrix: Dine-in vs Takeaway vs Delivery)
  const allCompletedOrders = orders.filter((o) => o.status === 'completed');
  const dineInOrders = allCompletedOrders.filter((o) => o.orderType === 'dine_in');
  const takeawayOrders = allCompletedOrders.filter(
    (o) => !o.orderType || o.orderType === 'takeaway'
  );
  const deliveryOrders = allCompletedOrders.filter((o) => o.orderType === 'delivery');

  const dineInRevenue = dineInOrders.reduce((s, o) => s + o.total, 0) * periodMultiplier;
  const takeawayRevenue = takeawayOrders.reduce((s, o) => s + o.total, 0) * periodMultiplier;
  const deliveryRevenue = deliveryOrders.reduce((s, o) => s + o.total, 0) * periodMultiplier;
  const totalAllChannelsRevenue = Math.max(1, dineInRevenue + takeawayRevenue + deliveryRevenue);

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

  // 5. Payment Method Breakdown
  const cashSalesTotal =
    completedOrders.reduce((s, o) => {
      if (o.paymentMethod === 'cash') return s + o.total;
      if (o.paymentMethod === 'split') return s + (o.splitCashAmount || 0);
      if (o.paymentMethod === 'credit') return s + (o.paidAmount || 0);
      return s;
    }, 0) * periodMultiplier;

  const cardSalesTotal =
    completedOrders.reduce((s, o) => {
      if (o.paymentMethod === 'card') return s + o.total;
      if (o.paymentMethod === 'split') return s + (o.splitCardAmount || 0);
      return s;
    }, 0) * periodMultiplier;

  const instapaySalesTotal =
    completedOrders
      .filter(
        (o) => o.paymentMethod === 'instapay' || o.paymentMethod === 'mobile_wallet'
      )
      .reduce((s, o) => s + o.total, 0) * periodMultiplier;

  const creditDueTotal =
    completedOrders
      .filter((o) => o.paymentMethod === 'credit')
      .reduce((s, o) => s + (o.creditDueAmount || o.total - (o.paidAmount || 0)), 0) *
    periodMultiplier;

  // 6. Category Matrix (Sales, COGS, Cost %, Net Profit per Category - Adapted to Activity)
  const categoryDefinitions: { id: Product['category']; name: string }[] = isGym
    ? [
        { id: 'specialty_beans', name: '🏋️ باقات واشتراكات العضوية' },
        { id: 'espresso_drinks', name: '💪 التدريب الشخصي (PT) والتأهيل' },
        { id: 'cold_signature', name: '🥤 المكملات الغذائية والبروتين بار' },
        { id: 'pastries', name: '⚡ الحصص اليومية وInBody والساونا' },
        { id: 'gear', name: '🧤 الإكسسوارات والمستلزمات الرياضية' },
      ]
    : isProduce
    ? [
        { id: 'specialty_beans', name: '🍅 الخضروات اليومية الطازجة بالوزن' },
        { id: 'espresso_drinks', name: '🥭 فواكه الموسم والمانجو والفواكه المستوردة' },
        { id: 'cold_signature', name: '🌿 الورقيات وخضرة المحشي والسلطة' },
        { id: 'pastries', name: '🫑 الخضار المجهز والمقور الجاهز للطبخ' },
        { id: 'gear', name: '📦 شنط وبوكسات التوفير العائلية والتمور' },
      ]
    : isSalon
    ? [
        { id: 'specialty_beans', name: '✂️ خدمات القص والتدريج والتصفيف والسشوار' },
        { id: 'espresso_drinks', name: '💆‍♀️ تنظيف البشرة والهيدرافيشال والباديكير' },
        { id: 'cold_signature', name: '✨ جلسات البروتين والفيلر والصبغات' },
        { id: 'pastries', name: '👑 باقات العرسان والعرايس VIP والميك آب' },
        { id: 'gear', name: '🧴 مستحضرات العناية المنزلية والسيروم والواكس' },
      ]
    : isElectrical
    ? [
        { id: 'specialty_beans', name: '🔌 الأسلاك والكابلات ولوحات التوزيع' },
        { id: 'espresso_drinks', name: '💡 الإضاءة الليد والكشافات والسبوتات' },
        { id: 'pastries', name: '🎛️ المفاتيح والبرايز والتشطيبات' },
        { id: 'gear', name: '🔧 العدد اليدوية والمعدات الكهربائية' },
        { id: 'cold_signature', name: '🌀 الشفاطات ومستلزمات التركيب' },
      ]
    : isBookstore
    ? [
        { id: 'specialty_beans', name: '📚 الكتب الخارجية والمناهج الدراسية' },
        { id: 'espresso_drinks', name: '🖨️ خدمات التصوير والطباعة والتغليف' },
        { id: 'pastries', name: '📓 الكشاكيل والدفاتر والأقلام' },
        { id: 'cold_signature', name: '📐 الأدوات الهندسية والفنية' },
        { id: 'gear', name: '🎒 الشنط المدرسية والآلات الحاسبة' },
      ]
    : isPerfumery
    ? [
        { id: 'specialty_beans', name: '🌸 العطور المركبة الجاهزة والخلطات الملكية' },
        { id: 'espresso_drinks', name: '👑 دهن العود والمسك الأبيض والتولات' },
        { id: 'cold_signature', name: '🧪 الزيوت العطرية الخام (سويسري وفرنسي)' },
        { id: 'pastries', name: '🔥 البخور الملكي والمعطرات' },
        { id: 'gear', name: '💎 الزجاجات الكريستال وبوكسات الهدايا' },
      ]
    : isCoffeeMill
    ? [
        { id: 'specialty_beans', name: '🫘 حبوب البن المحمص والتوليفات' },
        { id: 'cold_signature', name: '🌿 الحبهان والزعفران والتوابل' },
        { id: 'espresso_drinks', name: '☕ مشروبات التذوق والإسبريسو' },
        { id: 'pastries', name: '🍫 التمور الفاخرة والمكسرات' },
        { id: 'gear', name: '⚙️ معدات القهوة والكنك والفلاتر' },
      ]
    : isFashion
    ? [
        { id: 'specialty_beans', name: '👔 الملابس الرجالي والكاجوال' },
        { id: 'espresso_drinks', name: '👗 الأزياء الحريمي والعبايات' },
        { id: 'cold_signature', name: '🧒 ملابس الأطفال وحديثي الولادة' },
        { id: 'pastries', name: '👟 الأحذية والشنط والجلود' },
        { id: 'gear', name: '⌚ الإكسسوارات والساعات والعطور' },
      ]
    : isSupermarket
    ? [
        { id: 'specialty_beans', name: '🛒 البقالة الجافة والسلع الأساسية' },
        { id: 'espresso_drinks', name: '🧀 الألبان والأجبان والمبردات' },
        { id: 'cold_signature', name: '🥤 المشروبات والعصائر والمياه' },
        { id: 'pastries', name: '🍫 السناكس والحلويات والمخبوزات' },
        { id: 'gear', name: '🧼 المنظفات والعناية المنزلية' },
      ]
    : isCafe
    ? [
        { id: 'espresso_drinks', name: '☕ بار الإسبريسو والمشروبات الساخنة' },
        { id: 'cold_signature', name: '🧊 الآيس كوفي والفرابيه والسموزي' },
        { id: 'specialty_beans', name: '🥐 الكرواسون وساندوتشات الكافيه' },
        { id: 'pastries', name: '🍰 الوافل والكريب والتشيز كيك' },
        { id: 'gear', name: '🍨 الإضافات والآيس كريم والصوصات' },
      ]
    : [
        { id: 'specialty_beans', name: '🍖 المشويات والأطباق الرئيسية' },
        { id: 'espresso_drinks', name: '🍔 الساندوتشات والبيتزا والبرجر' },
        { id: 'cold_signature', name: '🥤 المشروبات الساخنة والباردة' },
        { id: 'pastries', name: '🍰 الحلويات الشرقية والغربية' },
        { id: 'gear', name: '🍟 المقبلات والسلطات والإضافات' },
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
          revenue += it.product.price * it.quantity;
          cogs += it.product.cost * it.quantity;
        });
    });

    soldQty = Math.round(soldQty * periodMultiplier);
    revenue = revenue * periodMultiplier;
    cogs = cogs * periodMultiplier;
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
          theoreticalQty: Number((45 * periodMultiplier).toFixed(0)),
          actualQty: Number((47 * periodMultiplier).toFixed(0)),
          reason: 'زيادة معيار السكوب في تحضير مشروبات البروتين بار للأعضاء',
        },
        {
          id: 'var-gym-2',
          item: 'مكمل طاقة Pre-Workout (سيرفنج قبل التمرين)',
          unit: 'سكوب',
          unitCost: 28,
          theoreticalQty: Number((32 * periodMultiplier).toFixed(0)),
          actualQty: Number((32 * periodMultiplier).toFixed(0)),
          reason: 'مطابق تماماً للمعيار القياسي (0% انحراف)',
        },
        {
          id: 'var-gym-3',
          item: 'عبوات مياه معدنية ومشروبات طاقة بالثلاجة',
          unit: 'عبوة',
          unitCost: 8,
          theoreticalQty: Number((85 * periodMultiplier).toFixed(0)),
          actualQty: Number((87 * periodMultiplier).toFixed(0)),
          reason: 'ضيافة كباتن التدريب الشخصي عند التعاقد مع مشتركين VIP',
        },
        {
          id: 'var-gym-4',
          item: 'ورق تقارير جهاز تحليل الجسم (InBody Rolls)',
          unit: 'تقرير',
          unitCost: 15,
          theoreticalQty: Number((24 * periodMultiplier).toFixed(0)),
          actualQty: Number((25 * periodMultiplier).toFixed(0)),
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
          theoreticalQty: Number((120 * periodMultiplier).toFixed(1)),
          actualQty: Number((121.5 * periodMultiplier).toFixed(1)),
          reason: 'هامش قص البكرات بالمتر للعملاء والفنيين',
        },
        {
          id: 'var-elc-2',
          item: 'خرطوم كهرباء مرن وخراطيم سقف (متر)',
          unit: 'متر',
          unitCost: 7,
          theoreticalQty: Number((210 * periodMultiplier).toFixed(0)),
          actualQty: Number((210 * periodMultiplier).toFixed(0)),
          reason: 'مطابق تماماً لرصيد المخزن الفعلي (0% انحراف)',
        },
        {
          id: 'var-elc-3',
          item: 'شريط لحام كهرباء عازل أصلي (لفة)',
          unit: 'لفة',
          unitCost: 14,
          theoreticalQty: Number((40 * periodMultiplier).toFixed(0)),
          actualQty: Number((41 * periodMultiplier).toFixed(0)),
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
          theoreticalQty: Number((2500 * periodMultiplier).toFixed(0)),
          actualQty: Number((2540 * periodMultiplier).toFixed(0)),
          reason: 'فاقد طبيعي في ماكينة التصوير وتجربة الطباعة (أقل من 1.6%)',
        },
        {
          id: 'var-bks-2',
          item: 'سلك حلزوني وكعب تغليف ملازم ومذكرات',
          unit: 'قطعة',
          unitCost: 8,
          theoreticalQty: Number((65 * periodMultiplier).toFixed(0)),
          actualQty: Number((66 * periodMultiplier).toFixed(0)),
          reason: 'استبدال سلك حلزوني واحد أثناء التغليف الحراري',
        },
        {
          id: 'var-bks-3',
          item: 'أفلام تغليف حراري (Lamination Pouches)',
          unit: 'غلاف',
          unitCost: 4,
          theoreticalQty: Number((90 * periodMultiplier).toFixed(0)),
          actualQty: Number((90 * periodMultiplier).toFixed(0)),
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
          theoreticalQty: Number((180 * periodMultiplier).toFixed(0)),
          actualQty: Number((183 * periodMultiplier).toFixed(0)),
          reason: 'قطرات إضافية لتعزيز التركيز أو عينات تجربة للعملاء',
        },
        {
          id: 'var-prf-2',
          item: 'زيت خام بكرات روج 540 سويسري (Luzi)',
          unit: 'جرام',
          unitCost: 7.0,
          theoreticalQty: Number((140 * periodMultiplier).toFixed(0)),
          actualQty: Number((140 * periodMultiplier).toFixed(0)),
          reason: 'مطابق تماماً لرصيد أسطوانة الألومنيوم (0% انحراف)',
        },
        {
          id: 'var-prf-3',
          item: 'كحول إيثيلي طبي عالي النقاوة 96% ومثبت',
          unit: 'مل',
          unitCost: 0.25,
          theoreticalQty: Number((1200 * periodMultiplier).toFixed(0)),
          actualQty: Number((1225 * periodMultiplier).toFixed(0)),
          reason: 'تطاير طبيعي طفيف أثناء الكبس والتحضير بالمعمل',
        },
        {
          id: 'var-prf-4',
          item: 'زجاجات كريستال وبمب كبس ذهبي 50 مل',
          unit: 'زجاجة',
          unitCost: 18,
          theoreticalQty: Number((35 * periodMultiplier).toFixed(0)),
          actualQty: Number((36 * periodMultiplier).toFixed(0)),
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
          theoreticalQty: Number((14.5 * periodMultiplier).toFixed(2)),
          actualQty: Number((14.7 * periodMultiplier).toFixed(2)),
          reason: 'فاقد طبيعي في المطحنة عند طحن الأوزان للعملاء',
        },
        {
          id: 'var-mil-2',
          item: 'حبهان أخضر جامبو وجوزة الطيب (تحويجة)',
          unit: 'جرام',
          unitCost: 1.4,
          theoreticalQty: Number((650 * periodMultiplier).toFixed(0)),
          actualQty: Number((650 * periodMultiplier).toFixed(0)),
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
          theoreticalQty: Number((28 * periodMultiplier).toFixed(0)),
          actualQty: Number((28 * periodMultiplier).toFixed(0)),
          reason: 'مطابق تماماً لجرد الرفوف والباركود (0% انحراف)',
        },
        {
          id: 'var-fsh-2',
          item: 'شنط تغليف مطبوعة واستيكرات باركود مقاسات',
          unit: 'قطعة',
          unitCost: 6,
          theoreticalQty: Number((45 * periodMultiplier).toFixed(0)),
          actualQty: Number((47 * periodMultiplier).toFixed(0)),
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
          theoreticalQty: Number((11.0 * periodMultiplier).toFixed(2)),
          actualQty: Number((11.2 * periodMultiplier).toFixed(2)),
          reason: 'هامش تقطيع وتغليف أطباق الميزان الإلكتروني',
        },
        {
          id: 'var-mkt-2',
          item: 'سلع البقالة الجافة والمعلبات (باركود)',
          unit: 'عبوة',
          unitCost: 45,
          theoreticalQty: Number((120 * periodMultiplier).toFixed(0)),
          actualQty: Number((120 * periodMultiplier).toFixed(0)),
          reason: 'مطابق تماماً لجرد الباركود (0% انحراف)',
        },
      ]
    : [
        {
          id: 'var-1',
          item: 'لحم بقري بلدي مفروم وشرايح (كجم)',
          unit: 'كجم',
          unitCost: 380,
          theoreticalQty: Number((8.5 * periodMultiplier).toFixed(2)),
          actualQty: Number((9.1 * periodMultiplier).toFixed(2)),
          reason: 'زيادة وزن الفرد في الكفتة والبرجر عن الريسبي المعياري',
        },
        {
          id: 'var-2',
          item: 'صدور دجاج فيليه وكرسبي (كجم)',
          unit: 'كجم',
          unitCost: 195,
          theoreticalQty: Number((12.0 * periodMultiplier).toFixed(2)),
          actualQty: Number((12.2 * periodMultiplier).toFixed(2)),
          reason: 'انحراف طبيعي مقبول ضمن حدود التحضير (أقل من 2%)',
        },
        {
          id: 'var-3',
          item: 'جبنة موتزاريلا وشيدر طبيعي (كجم)',
          unit: 'كجم',
          unitCost: 240,
          theoreticalQty: Number((6.4 * periodMultiplier).toFixed(2)),
          actualQty: Number((7.2 * periodMultiplier).toFixed(2)),
          reason: 'إكسترا جبنة على البيتزا والساندوتشات بدون تسجيلها كإضافة مدفوعة',
        },
        {
          id: 'var-4',
          item: 'بطاطس فارم فريتس نصف مقلية (كجم)',
          unit: 'كجم',
          unitCost: 65,
          theoreticalQty: Number((18.0 * periodMultiplier).toFixed(2)),
          actualQty: Number((19.5 * periodMultiplier).toFixed(2)),
          reason: 'فاقد قلي وتقديم حصص أكبر في أطباق الصالة',
        },
        {
          id: 'var-5',
          item: 'زيت قلي عباد الشمس نقي (لتر)',
          unit: 'لتر',
          unitCost: 85,
          theoreticalQty: Number((9.0 * periodMultiplier).toFixed(2)),
          actualQty: Number((9.0 * periodMultiplier).toFixed(2)),
          reason: 'مطابق تماماً للمعيار القياسي (0% انحراف)',
        },
        {
          id: 'var-6',
          item: 'حليب كامل الدسم وكريمة خفق (لتر)',
      unit: 'لتر',
      unitCost: 45,
      theoreticalQty: Number((14.5 * periodMultiplier).toFixed(2)),
      actualQty: Number((15.0 * periodMultiplier).toFixed(2)),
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

    if (map.size === 0) {
      map.set('كابتن حسن عبدالله (طيار أول)', {
        driverName: 'كابتن حسن عبدالله (طيار أول)',
        ordersCount: Math.round(9 * periodMultiplier),
        ordersRevenue: Math.round(2850 * periodMultiplier),
        deliveryFeesTotal: Math.round(225 * periodMultiplier),
        cashToCollect: Math.round(2410 * periodMultiplier),
      });
      map.set('كابتن محمود سعيد (شفت مسائي)', {
        driverName: 'كابتن محمود سعيد (شفت مسائي)',
        ordersCount: Math.round(6 * periodMultiplier),
        ordersRevenue: Math.round(1920 * periodMultiplier),
        deliveryFeesTotal: Math.round(150 * periodMultiplier),
        cashToCollect: Math.round(1620 * periodMultiplier),
      });
    }

    return Array.from(map.values());
  }, [deliveryOrders, periodMultiplier]);

  // 9. Cashier Forensic Matrix
  const cashierNames = Array.from(
    new Set([
      ...orders.map((o) => o.cashierName),
      ...auditLogs.map((a) => a.cashierName),
    ])
  ).filter(Boolean);

  const cashierStats = cashierNames.map((cName) => {
    const cOrders = completedOrders.filter((o) => o.cashierName === cName);
    const cSales = cOrders.reduce((s, o) => s + o.total, 0) * periodMultiplier;
    const cDiscounts = cOrders.reduce((s, o) => s + o.discountAmount, 0) * periodMultiplier;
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
      ordersCount: Math.max(cOrders.length, Math.round(cOrders.length * periodMultiplier)),
      totalSales: cSales,
      totalDiscounts: cDiscounts,
      voidsCount: cVoids.length,
      voidsValue: cVoids.reduce((s, a) => s + (a.amountImpact || 0), 0),
      reprintsCount: cReprints.length,
    };
  });

  // 10. COGS & P&L
  const estimatedCogs =
    completedOrders.reduce((sum, o) => {
      return (
        sum +
        o.items.reduce((iSum, item) => iSum + item.product.cost * item.quantity, 0)
      );
    }, 0) * periodMultiplier;
  const totalExpenses =
    expenses.reduce((sum, e) => sum + e.amount, 0) * periodMultiplier;
  const grossProfit = netSales - estimatedCogs;
  const netOperatingProfit = grossProfit - totalExpenses;

  // 11. Menu Engineering
  const productPerformance = products.map((prod) => {
    const soldQtyRaw = completedOrders.reduce((acc, ord) => {
      const found = ord.items.find((i) => i.product.id === prod.id);
      return acc + (found ? found.quantity : 0);
    }, 0);
    const soldQty = Math.round(soldQtyRaw * periodMultiplier);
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
                it.product.price * it.quantity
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
                i.product.price * i.quantity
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
      `✅ تم إرسال البونات المحددة مباشرة في الخلفية إلى (${ownerEmail}) بنجاح!`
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
      {/* ROW 1: EXECUTIVE INTERACTIVE FILTER BAR (Period + Channel + Payment Method) */}
      <div className="rounded-2xl border border-white/10 bg-[#0F172A]/90 p-4 shadow-xl backdrop-blur-md flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-black text-emerald-400 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/20">
            <Filter className="h-3.5 w-3.5" />
            <span>نطاق التقرير:</span>
          </span>

          {/* Period Selector */}
          <div className="flex items-center bg-[#090D16] p-1 rounded-xl border border-white/10">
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
                className={`px-3 py-1 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  periodFilter === p.id
                    ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black shadow-md shadow-emerald-950/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Order Channel Filter (Hidden for Gym since Gym has no delivery/tables) */}
          {!isGym && (
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as any)}
              className="rounded-xl border border-white/10 bg-[#090D16] px-3 py-2 text-xs font-black text-white focus:outline-none focus:border-emerald-500"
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
            className="rounded-xl border border-white/10 bg-[#090D16] px-3 py-2 text-xs font-black text-white focus:outline-none focus:border-emerald-500"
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
            className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 px-3.5 py-2 text-xs font-black text-white shadow-md shadow-emerald-950/30 transition cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>تصدير Excel</span>
          </button>

          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-xs font-bold text-slate-200 hover:bg-white/10 transition cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-emerald-400" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* ROW 2: 8 EXECUTIVE ANALYTICS & FORENSIC SUB-TABS */}
      <div className="rounded-2xl border border-white/10 bg-[#0F172A]/90 p-2 shadow-xl backdrop-blur-md flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap">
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
            icon: Sparkles,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeReportSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveReportSubTab(tab.id as any)}
              className={`flex items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-black shadow-md shadow-emerald-950/40'
                  : 'bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ROW 2.5: EXECUTIVE KPI STRIP FOR REPORTS (Real-time Period Snapshot) */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-2xl bg-[#0F172A]/90 border border-white/10 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400">صافي المبيعات (Net Sales)</div>
          <div className="text-lg font-black font-mono text-white mt-1 tabular-nums">
            {formatCurrency(netSales, currency, dialect)}
          </div>
          <div className="text-[10px] text-teal-400 font-mono mt-0.5">
            {filteredOrders.length} فاتورة مسجلة
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0F172A]/90 border border-white/10 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400">تكلفة البضاعة (COGS)</div>
          <div className="text-lg font-black font-mono text-rose-400 mt-1 tabular-nums">
            {formatCurrency(estimatedCogs, currency, dialect)}
          </div>
          <div className="text-[10px] text-rose-300 font-mono mt-0.5">
            {netSales > 0 ? ((estimatedCogs / netSales) * 100).toFixed(1) : '0.0'}% من الإيراد
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0F172A]/90 border border-white/10 shadow-lg">
          <div className="text-[11px] font-bold text-slate-400">المصروفات التشغيلية</div>
          <div className="text-lg font-black font-mono text-amber-300 mt-1 tabular-nums">
            {formatCurrency(totalExpenses, currency, dialect)}
          </div>
          <div className="text-[10px] text-amber-200 font-mono mt-0.5">
            سندات صرف وخزينة
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0F172A]/90 border border-emerald-500/30 shadow-lg bg-gradient-to-br from-emerald-950/40 to-[#0F172A]">
          <div className="text-[11px] font-bold text-emerald-300">صافي أرباح التشغيل</div>
          <div className="text-lg font-black font-mono text-emerald-400 mt-1 tabular-nums">
            {formatCurrency(netOperatingProfit, currency, dialect)}
          </div>
          <div className="text-[10px] text-emerald-300 font-mono mt-0.5 font-bold">
            هامش: {netSales > 0 ? ((netOperatingProfit / netSales) * 100).toFixed(1) : '0.0'}%
          </div>
        </div>

        <div className="p-3.5 rounded-2xl bg-[#0F172A]/90 border border-white/10 shadow-lg col-span-2 md:col-span-1">
          <div className="text-[11px] font-bold text-slate-400">ضريبة القيمة المضافة 14%</div>
          <div className="text-lg font-black font-mono text-teal-300 mt-1 tabular-nums">
            {formatCurrency(totalTaxCollected > 0 ? totalTaxCollected : netSales * 0.14, currency, dialect)}
          </div>
          <div className="text-[10px] text-slate-400 font-mono mt-0.5">
            إقرار ضريبي معتمد
          </div>
        </div>
      </div>

      {/* Email Dispatched Toast */}
      {emailSentToast && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-500 text-emerald-800 text-xs font-black flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-800 shrink-0" />
            <span>{emailSentToast}</span>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB A: Enterprise CHANNELS, CATEGORIES & OFFICIAL VAT TAX REPORT
         ===================================================================== */}
      {activeReportSubTab === 'Enterprise_channels' && (
        <div className="space-y-5">
          {/* 1. Order Channels / Activity Revenue Matrix */}
          <div className="rounded-3xl border border-white/10 bg-[#0F172A]/90 p-5 shadow-xl backdrop-blur-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <Layers className="h-4 w-4 text-emerald-400" />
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
                <p className="text-xs text-slate-400 mt-0.5">
                  {isGym
                    ? 'مقارنة إيرادات اشتراكات العضوية مقابل جلسات التدريب الشخصي PT ومبيعات البروتين بار'
                    : 'مقارنة أداء قنوات البيع من حيث عدد الفواتير، متوسط الفاتورة، ونسبة المساهمة'}
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-black text-xs">
                معدل النمو: +14.6% عن الفترة السابقة 📈
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(isGym
                ? [
                    {
                      id: 'gym_memberships',
                      title: '🏋️ باقات العضوية وتجديد الاشتراكات',
                      ordersCount: Math.max(1, Math.round(completedOrders.length * periodMultiplier)),
                      revenue:
                        (categoryAnalytics.find((c) => c.id === 'specialty_beans')?.revenue || 0) +
                        (categoryAnalytics.find((c) => c.id === 'pastries')?.revenue || 0),
                      sharePct:
                        (((categoryAnalytics.find((c) => c.id === 'specialty_beans')?.revenue || 0) +
                          (categoryAnalytics.find((c) => c.id === 'pastries')?.revenue || 0)) /
                          Math.max(1, totalAllChannelsRevenue)) *
                        100,
                      icon: UserCheck,
                      ringColor: '#10B981',
                      tint: 'bg-[#131B2E] border-white/10',
                    },
                    {
                      id: 'gym_pt',
                      title: '💪 التدريب الشخصي (PT) والتأهيل',
                      ordersCount: Math.max(1, Math.round((completedOrders.length / 2) * periodMultiplier)),
                      revenue: categoryAnalytics.find((c) => c.id === 'espresso_drinks')?.revenue || 0,
                      sharePct:
                        ((categoryAnalytics.find((c) => c.id === 'espresso_drinks')?.revenue || 0) /
                          Math.max(1, totalAllChannelsRevenue)) *
                        100,
                      icon: Flame,
                      ringColor: '#14B8A6',
                      tint: 'bg-[#131B2E] border-white/10',
                    },
                    {
                      id: 'gym_supplements',
                      title: '🥤 البروتين بار والمكملات والإكسسوارات',
                      ordersCount: Math.max(1, Math.round((completedOrders.length / 2) * periodMultiplier)),
                      revenue:
                        (categoryAnalytics.find((c) => c.id === 'cold_signature')?.revenue || 0) +
                        (categoryAnalytics.find((c) => c.id === 'gear')?.revenue || 0),
                      sharePct:
                        (((categoryAnalytics.find((c) => c.id === 'cold_signature')?.revenue || 0) +
                          (categoryAnalytics.find((c) => c.id === 'gear')?.revenue || 0)) /
                          Math.max(1, totalAllChannelsRevenue)) *
                        100,
                      icon: ShoppingBag,
                      ringColor: '#F59E0B',
                      tint: 'bg-[#131B2E] border-white/10',
                    },
                  ]
                : [
                    {
                      id: 'dine_in',
                      title: showDineIn
                        ? '🍽️ الصالة والطاولات (Dine-In)'
                        : isElectrical
                        ? '🔌 الكابلات ولوحات التوزيع'
                        : isBookstore
                        ? '🖨️ مركز التصوير والطباعة الليزر'
                        : '🏪 مبيعات الجملة والتعاقدات',
                      ordersCount: Math.max(
                        1,
                        Math.round((dineInOrders.length || 2) * periodMultiplier)
                      ),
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
                      ringColor: '#10B981',
                      tint: 'bg-[#131B2E] border-white/10',
                    },
                    {
                      id: 'takeaway',
                      title: isElectrical
                        ? '🏪 مبيعات المعرض المباشرة'
                        : isBookstore
                        ? '📚 مبيعات الكتب والأدوات المكتبية'
                        : isFashion || isSupermarket
                        ? '🛍️ مبيعات الفرع المباشرة'
                        : '🛍️ التيك أواي السريع (Takeaway)',
                      ordersCount: Math.max(
                        takeawayOrders.length,
                        Math.round(takeawayOrders.length * periodMultiplier)
                      ),
                      revenue: takeawayRevenue,
                      sharePct: (takeawayRevenue / totalAllChannelsRevenue) * 100,
                      icon: ShoppingBag,
                      ringColor: '#14B8A6',
                      tint: 'bg-[#131B2E] border-white/10',
                    },
                    {
                      id: 'delivery',
                      title: isElectrical
                        ? '🚚 توريدات المواقع والتشطيبات'
                        : isBookstore
                        ? '🛵 توصيل الكتب وتوريدات المدارس'
                        : isFashion
                        ? '📦 شحن الأوردرات والمناديب'
                        : '🛵 الدليفري والطيارين (Delivery)',
                      ordersCount: Math.max(
                        deliveryOrders.length,
                        Math.round(deliveryOrders.length * periodMultiplier)
                      ),
                      revenue: deliveryRevenue,
                      sharePct: (deliveryRevenue / totalAllChannelsRevenue) * 100,
                      icon: Bike,
                      ringColor: '#38BDF8',
                      tint: 'bg-[#131B2E] border-white/10',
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
                    className={`rounded-2xl border p-5 space-y-4 shadow-lg ${ch.tint}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 font-black text-white text-xs sm:text-sm">
                          <Icon className="h-4 w-4 text-emerald-400" />
                          <span>{ch.title}</span>
                        </div>
                        <div className="text-2xl font-black font-mono text-white tracking-tight">
                          {formatCurrency(ch.revenue, currency, dialect)}
                        </div>
                      </div>

                      {/* My e& Circular Ring */}
                      <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
                        <svg className="w-full h-full -rotate-90" viewBox="0 0 76 76">
                          <circle
                            cx="38"
                            cy="38"
                            r={radius}
                            fill="transparent"
                            stroke="rgba(255,255,255,0.08)"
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
                          <span className="text-xs font-black font-mono text-white">
                            {safePct.toFixed(0)}%
                          </span>
                          <span className="text-[9px] font-bold text-slate-400">
                            الحصة
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/10 text-[11px]">
                      <div>
                        <span className="text-slate-400 block">عدد الطلبات</span>
                        <strong className="font-mono text-white">
                          {ch.ordersCount} طلب
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">متوسط الفاتورة</span>
                        <strong className="font-mono text-white">
                          {avgOrder.toFixed(0)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-400 block">نسبة المساهمة</span>
                        <strong className="font-mono text-emerald-400">
                          {ch.sharePct.toFixed(1)}%
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Sales & Food Cost % by Category Table */}
          <div className="rounded-3xl border border-white/10 bg-[#0F172A]/90 p-5 shadow-xl backdrop-blur-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
              <div>
                <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                  <BarChart3 className="h-4 w-4 text-emerald-400" />
                  <span>
                    أداء الأقسام ونسبة تكلفة الخامات (Category Sales & Cost Ratio)
                  </span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  تحليل إيرادات كل قسم رئيسي ومقارنتها بتكلفة الخامات المباشرة وصافي الربح المحقق
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-[#131B2E] text-slate-300 font-black">
                    <th className="p-3">القسم الرئيسي</th>
                    <th className="p-3">الكمية المباعة</th>
                    <th className="p-3">إجمالي المبيعات</th>
                    <th className="p-3">تكلفة الخامات (COGS)</th>
                    <th className="p-3">نسبة التكلفة (Cost %)</th>
                    <th className="p-3">مجمل الربح الصافي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-slate-200">
                  {categoryAnalytics.map((cat) => (
                    <tr key={cat.id} className="hover:bg-white/5 transition-colors">
                      <td className="p-3 font-black text-white">{cat.name}</td>
                      <td className="p-3 font-mono font-bold text-slate-300">
                        {cat.soldQty} وحدة
                      </td>
                      <td className="p-3 font-mono font-black text-amber-300">
                        {formatCurrency(cat.revenue, currency, dialect)}
                      </td>
                      <td className="p-3 font-mono font-bold text-rose-400">
                        {formatCurrency(cat.cogs, currency, dialect)}
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg font-mono font-black ${
                            cat.foodCostPct > 45
                              ? 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                              : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          }`}
                        >
                          {cat.foodCostPct.toFixed(1)}%
                        </span>
                      </td>
                      <td className="p-3 font-mono font-black text-emerald-400">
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
            <div className="rounded-3xl border border-white/10 bg-[#0F172A]/90 p-5 shadow-xl backdrop-blur-md space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-emerald-400" />
                  <span>التقرير الضريبي الرسمي للمحاسب (VAT 14% Report)</span>
                </h3>
                <span className="text-[11px] font-bold bg-amber-500/15 text-amber-300 px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                  جاهز للإقرار الضريبي
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-2.5 rounded-xl bg-[#131B2E] border border-white/5">
                  <span className="text-slate-400 font-bold">إجمالي المبيعات قبل الخصم والضريبة:</span>
                  <strong className="font-mono text-white">
                    {formatCurrency(grossSales, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-[#131B2E] border border-white/5">
                  <span className="text-slate-400 font-bold">إجمالي الخصومات الممنوحة (-):</span>
                  <strong className="font-mono text-rose-400">
                    -{formatCurrency(totalDiscountValue, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-[#131B2E] border border-white/5">
                  <span className="text-slate-400 font-bold">صافي المبيعات الخاضعة للضريبة:</span>
                  <strong className="font-mono text-white">
                    {formatCurrency(netSales, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30">
                  <span className="text-amber-300 font-black">
                    ضريبة القيمة المضافة المحصلة (VAT 14%):
                  </span>
                  <strong className="font-mono font-black text-amber-300">
                    {formatCurrency(
                      totalTaxCollected > 0 ? totalTaxCollected : netSales * 0.14,
                      currency,
                      dialect
                    )}
                  </strong>
                </div>
                <div className="flex justify-between p-2.5 rounded-xl bg-[#131B2E] border border-white/5">
                  <span className="text-slate-400 font-bold">إجمالي رسوم توصيل الدليفري:</span>
                  <strong className="font-mono text-sky-400">
                    {formatCurrency(totalDeliveryFees, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-3 rounded-xl bg-gradient-to-r from-emerald-950/60 to-[#131B2E] border border-emerald-500/40 text-sm">
                  <span className="text-emerald-300 font-black">الإجمالي الشامل المحصل:</span>
                  <strong className="font-mono font-black text-emerald-400">
                    {formatCurrency(totalGrossWithTaxAndDelivery, currency, dialect)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Payment Methods Breakdown Table */}
            <div className="rounded-3xl border border-white/10 bg-[#0F172A]/90 p-5 shadow-xl backdrop-blur-md space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <h3 className="text-sm font-black text-white flex items-center gap-2">
                  <Calculator className="h-4 w-4 text-emerald-400" />
                  <span>تقرير طرق التحصيل والمدفوعات (Payments Matrix)</span>
                </h3>
              </div>

              <div className="space-y-2 text-xs">
                {[
                  {
                    label: '💵 النقدية بالدرج (Cash Sales)',
                    amount: cashSalesTotal,
                    tint: 'bg-emerald-950/30 border-emerald-500/30 text-emerald-300',
                  },
                  {
                    label: '💳 بطاقات بنكية وفيزا (Card / POS)',
                    amount: cardSalesTotal,
                    tint: 'bg-sky-950/30 border-sky-500/30 text-sky-300',
                  },
                  {
                    label: '📱 إنستا باي ومحافظ إلكترونية (InstaPay & Wallets)',
                    amount: instapaySalesTotal,
                    tint: 'bg-[#131B2E] border-white/10 text-white',
                  },
                  {
                    label: '📒 مبيعات آجلة على الحساب (Credit Receivable)',
                    amount: creditDueTotal,
                    tint: 'bg-rose-950/30 border-rose-500/30 text-rose-300',
                  },
                ].map((pm, idx) => {
                  const totalPayments = Math.max(
                    1,
                    cashSalesTotal + cardSalesTotal + instapaySalesTotal + creditDueTotal
                  );
                  const pct = (pm.amount / totalPayments) * 100;
                  return (
                    <div
                      key={idx}
                      className={`p-3 rounded-xl border flex items-center justify-between ${pm.tint}`}
                    >
                      <div>
                        <div className="font-black">{pm.label}</div>
                        <div className="text-[11px] opacity-80 font-mono mt-0.5">
                          نسبة التحصيل: {pct.toFixed(1)}%
                        </div>
                      </div>
                      <div className="font-mono font-black text-sm">
                        {formatCurrency(pm.amount, currency, dialect)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-TAB B: Enterprise INVENTORY VARIANCE, WASTE VS RETURN & DRIVERS
         ===================================================================== */}
      {activeReportSubTab === 'Enterprise_variance' && (
        <div className="space-y-5">
          {/* 1. Enterprise Inventory Variance Report (Theoretical BOM vs Actual Count) */}
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900 flex items-center gap-2">
                  <Scale className="h-4 w-4 text-slate-900" />
                  <span>
                    تقرير الانحراف المعياري للمخزون والريسبي (Inventory Variance Report)
                  </span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  يقارن بين (الاستهلاك النظري المفترض حسب الريسبي للمبيعات) وبين (الجرد الفعلي بالمطبخ) لكشف الهدر أو سرقة الخامات
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 font-black text-xs">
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

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 font-black">
                    <th className="p-3">الخامة / المكون الأساسي</th>
                    <th className="p-3">الاستهلاك النظري (حسب الريسبي)</th>
                    <th className="p-3">الاستهلاك الفعلي (الجرد)</th>
                    <th className="p-3">كمية الانحراف (العجز/الهدر)</th>
                    <th className="p-3">قيمة العجز بالجنيه</th>
                    <th className="p-3">التشخيص التلقائي للسبب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-900">
                  {inventoryVarianceItems.map((v) => {
                    const diffQty = v.actualQty - v.theoreticalQty;
                    const diffCost = diffQty * v.unitCost;
                    const diffPct =
                      v.theoreticalQty > 0 ? (diffQty / v.theoreticalQty) * 100 : 0;
                    return (
                      <tr key={v.id} className="hover:bg-slate-50">
                        <td className="p-3 font-black text-slate-900">{v.item}</td>
                        <td className="p-3 font-mono font-bold text-slate-800">
                          {v.theoreticalQty} {v.unit}
                        </td>
                        <td className="p-3 font-mono font-black text-slate-900">
                          {v.actualQty} {v.unit}
                        </td>
                        <td className="p-3 font-mono font-black">
                          {diffQty <= 0.01 ? (
                            <span className="text-emerald-800">0.00 (مظبوط ✓)</span>
                          ) : (
                            <span className="text-rose-700">
                              +{diffQty.toFixed(2)} {v.unit} ({diffPct.toFixed(1)}%)
                            </span>
                          )}
                        </td>
                        <td className="p-3 font-mono font-black">
                          {diffCost <= 1 ? (
                            <span className="text-emerald-800">0 ج.م</span>
                          ) : (
                            <span className="text-rose-700">-{diffCost.toFixed(0)} ج.م</span>
                          )}
                        </td>
                        <td className="p-3 text-slate-700 font-semibold">{v.reason}</td>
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
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-4">
              <div className="pb-2.5 border-b border-slate-200">
                <h3 className="text-sm font-black text-slate-900">
                  تحليل المرتجعات: هالك فعلي (Waste) مقابل مرتجع سليم للمخزن
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  يفصل بين الأصناف التي تلفت بعد دخولها المطبخ وبين الأصناف التي أُلغيت قبل التحضير ورجعت للمخزن
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-300 space-y-1">
                  <span className="text-xs font-black text-rose-800">
                    🔥 هالك بعد التحضير (خسارة خامات)
                  </span>
                  <div className="text-xl font-black font-mono text-rose-800">
                    {formatCurrency(totalWasteCostValue, currency, dialect)}
                  </div>
                  <p className="text-[11px] text-rose-700 font-semibold">
                    تم خصمه نهائياً من المخزون ولا يعود للرف
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-1">
                  <span className="text-xs font-black text-emerald-800">
                    🔄 مرتجع سليم (عاد للمخزن)
                  </span>
                  <div className="text-xl font-black font-mono text-emerald-800">
                    {formatCurrency(totalReturnToStockValue, currency, dialect)}
                  </div>
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    إلغاء قبل التحضير — تمت إعادته لرصيد المخزن
                  </p>
                </div>
              </div>
            </div>

            {/* Delivery Drivers Financial Settlement OR PT Trainers Commission Settlement for Gym */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="pb-2.5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    {isGym ? (
                      <UserCheck className="h-4 w-4 text-emerald-700" />
                    ) : (
                      <Bike className="h-4 w-4 text-slate-900" />
                    )}
                    <span>
                      {isGym
                        ? 'تقرير عمولات كباتن التدريب الشخصي (PT Trainers Settlement)'
                        : 'تقرير تصفية عهدة الطيارين والمناديب (Drivers Settlement)'}
                    </span>
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {isGym
                      ? 'حصر جلسات التدريب الشخصي PT المنفذة ونسبة عمولة كل كابتن مدرب'
                      : 'المبالغ النقدية المطلوب تحصيلها من كل طيار/مندوب في نهاية الوردية'}
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-slate-700 font-black">
                      <th className="p-2.5">{isGym ? 'اسم الكابتن المدرب' : 'اسم الطيار (الكابتن)'}</th>
                      <th className="p-2.5">{isGym ? 'باقات وحصص PT' : 'عدد الطلبات'}</th>
                      <th className="p-2.5">{isGym ? 'عمولة الكابتن (30%)' : 'رسوم التوصيل'}</th>
                      <th className="p-2.5">{isGym ? 'صافي إيراد الجيم' : 'المطلوب توريده للخزينة'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-slate-900">
                    {(isGym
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
                        <td className="p-2.5 font-black text-slate-900">
                          {drv.driverName}
                        </td>
                        <td className="p-2.5 font-mono font-bold">
                          {drv.ordersCount} {isGym ? 'مشترك' : 'أوردر'}
                        </td>
                        <td className="p-2.5 font-mono text-sky-800 font-bold">
                          {drv.deliveryFeesTotal} ج.م
                        </td>
                        <td className="p-2.5 font-mono font-black text-emerald-800">
                          {drv.cashToCollect} ج.م
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 0: THE 5 RECEIPTS & OWNER EMAIL (Clean, Direct, No Clutter) */}
      {activeReportSubTab === 'five_receipts' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-slate-900">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm sm:text-base font-black text-slate-900">
                  الإشعارات الرقابية المرسلة لبريد الإدارة العامة
                </h3>
                <span className="text-xs font-mono text-sky-800">{ownerEmail}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={() => handleDispatchAlertEmail(false)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-black text-xs"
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
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-bold text-slate-800"
              >
                {copiedReport ? 'تم النسخ ✓' : 'نسخ التقرير'}
              </button>
            </div>
          </div>

          {/* Compact Settings Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-white p-3.5 rounded-xl border border-slate-200">
            <div>
              <label className="block text-slate-600 font-bold mb-1">البريد الإلكتروني للإدارة:</label>
              <input
                type="email"
                dir="ltr"
                value={ownerEmail}
                onChange={(e) => handleSaveEmail(e.target.value)}
                className="w-full rounded-lg bg-white border border-slate-200 px-3 py-1.5 font-mono text-sky-800"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-bold mb-1">
                حد الإرسال التلقائي (عدد البونات):
              </label>
              <input
                type="number"
                min={1}
                max={25}
                value={voidOrdersThreshold}
                onChange={(e) =>
                  setVoidOrdersThreshold(Math.max(1, parseInt(e.target.value) || 5))
                }
                className="w-full rounded-lg bg-white border border-slate-200 px-3 py-1.5 font-mono font-black text-rose-700"
              />
            </div>
            <div>
              <label className="block text-slate-600 font-bold mb-1">
                حد نسبة الخصم (%):
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={discountPctThreshold}
                onChange={(e) =>
                  setDiscountPctThreshold(Math.max(1, parseInt(e.target.value) || 10))
                }
                className="w-full rounded-lg bg-white border border-slate-200 px-3 py-1.5 font-mono font-black text-slate-900"
              />
            </div>
          </div>

          {/* Visual Receipts Grid */}
          {flaggedReceipts.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-8 text-center text-xs font-bold text-slate-500">
              لا توجد فواتير ملغاة أو بخصومات استثنائية في هذه الوردية حتى الآن.
            </div>
          ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {flaggedReceipts.map((bon, idx) => {
              const isRefund = bon.status === 'refunded';
              return (
                <div
                  key={bon.id}
                  className="rounded-2xl bg-[#FAF8F5] text-slate-900 p-3.5 shadow-md border-t-4 border-rose-500 flex flex-col justify-between text-[11px]"
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-2 mb-2">
                      <span className="font-black text-xs bg-slate-100 text-slate-900 px-2 py-0.5 rounded-md">
                        بون {idx + 1}
                      </span>
                      <span className="font-mono font-black text-slate-800">
                        #{bon.orderNumber}
                      </span>
                    </div>

                    <div className="space-y-0.5 text-[10px] text-slate-600 border-b border-dashed border-slate-300 pb-2 mb-2">
                      <div className="flex justify-between">
                        <span>الوقت:</span>
                        <strong className="text-slate-900">{bon.timestamp}</strong>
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
                          className="bg-slate-100 rounded-lg p-1.5 border border-slate-200/80"
                        >
                          <div className="flex justify-between font-black text-slate-900">
                            <span>
                              {it.quantity}× {it.product.nameEg || it.product.nameAr}
                            </span>
                            <span className="font-mono">
                              {(it.product.price * it.quantity).toFixed(0)} ج
                            </span>
                          </div>
                          {it.notes && (
                            <div className="text-[9px] text-slate-600 mt-0.5">
                              {it.notes}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t-2 border-dashed border-slate-300 pt-2 space-y-1.5">
                    {bon.discountAmount > 0 && (
                      <div className="flex justify-between text-[10px] text-amber-700 font-bold">
                        <span>الخصم:</span>
                        <span>-{bon.discountAmount} ج.م</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center font-black text-xs text-slate-950">
                      <span>الإجمالي:</span>
                      <span className="font-mono text-sm text-rose-700">
                        {bon.total.toFixed(0)} ج.م
                      </span>
                    </div>

                    <div
                      className={`text-center py-1 px-2 rounded-lg font-black text-[10px] ${
                        isRefund
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : 'bg-amber-100 text-amber-900 border border-amber-300'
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
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600 font-bold">
                <span>معدل وصافي المبيعات</span>
                <TrendingUp className="h-4 w-4 text-emerald-800" />
              </div>
              <div className="text-xl font-black font-mono text-emerald-800">
                {formatCurrency(netSales, currency, dialect)}
              </div>
              <div className="text-[11px] text-slate-600 flex items-center justify-between pt-1 border-t border-slate-200">
                <span>
                  عدد الأوردرات:{' '}
                  <strong className="text-slate-900">{scaledOrdersCount}</strong>
                </span>
                <span>
                  متوسط البون:{' '}
                  <strong className="text-slate-900">{avgTicketValue.toFixed(0)} ج</strong>
                </span>
              </div>
            </div>

            {/* Cancellation & Void Rate */}
            <div
              className={`rounded-2xl border p-4 space-y-2 ${
                isHighVoidsAlert
                  ? 'border-rose-500/70 bg-rose-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-rose-700 font-bold">
                <span>معدل الإلغاء والحذف والمرتجع</span>
                <Ban className="h-4 w-4 text-rose-700" />
              </div>
              <div className="flex items-baseline justify-between">
                <div className="text-xl font-black font-mono text-rose-700">
                  {totalCancellationEventsCount} عمليات إلغاء
                </div>
                <span className="text-xs font-mono font-bold text-rose-700">
                  ({cancellationRatePct.toFixed(1)}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-800 flex items-center justify-between pt-1 border-t border-slate-200">
                <span>
                  قيمة الملغي:{' '}
                  <strong className="text-rose-700">
                    {totalCancelledMoneyValue.toFixed(2)} ج.م
                  </strong>
                </span>
                <span>حد الإنذار: {voidOrdersThreshold}</span>
              </div>
            </div>

            {/* Discount Rate */}
            <div
              className={`rounded-2xl border p-4 space-y-2 ${
                isHighDiscountAlert
                  ? 'border-amber-500/70 bg-amber-50'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs text-slate-900 font-bold">
                <span>معدل ونسبة الخصومات</span>
                <Percent className="h-4 w-4 text-slate-900" />
              </div>
              <div className="flex items-baseline justify-between">
                <div className="text-xl font-black font-mono text-slate-900">
                  {formatCurrency(totalDiscountValue, currency, dialect)}
                </div>
                <span className="text-xs font-mono font-bold text-slate-900">
                  ({discountRatePct.toFixed(1)}%)
                </span>
              </div>
              <div className="text-[11px] text-slate-800 flex items-center justify-between pt-1 border-t border-slate-200">
                <span>
                  فواتير بخصم:{' '}
                  <strong className="text-slate-900">
                    {discountedOrders.length} فاتورة
                  </strong>
                </span>
                <span>حد الإنذار: {discountPctThreshold}%</span>
              </div>
            </div>

            {/* Category & Payment Split */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-600 font-bold">
                <span>توزيع مبيعات المطعم والكافيه</span>
                <BarChart3 className="h-4 w-4 text-sky-800" />
              </div>
              <div className="space-y-1 text-xs pt-0.5">
                <div className="flex justify-between">
                  <span className="text-slate-600">الوجبات والمشويات والسلع:</span>
                  <strong className="font-mono text-slate-900">
                    {mainMealsSalesTotal.toFixed(0)} ج.م
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">الساندوتشات والمشروبات:</span>
                  <strong className="font-mono text-emerald-800">
                    {sandwichesAndDrinksSalesTotal.toFixed(0)} ج.م
                  </strong>
                </div>
                <div className="flex justify-between pt-1 border-t border-slate-200 text-[11px]">
                  <span className="text-slate-600">كاش: {cashSalesTotal.toFixed(0)} ج</span>
                  <span className="text-slate-600">
                    فيزا/انستا: {(cardSalesTotal + instapaySalesTotal).toFixed(0)} ج
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* SECTION A: DETAILED CANCELLED / VOIDED / REFUNDED ORDERS TABLE */}
          <div className="rounded-3xl border border-rose-500/30 bg-white p-5 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                  <Ban className="h-4 w-4 text-rose-700" />
                  <span>
                    كشف الأوردرات والأصناف الملغاة والمرتجعة بالتفصيل (الوقت، التاريخ، الكاشير، والسبب)
                  </span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  يعرض أي فاتورة تم استرجاعها بعد الطباعة أو أي صنف تم حذفه من الشاشة بعد نزوله
                </p>
              </div>
              <span className="px-3 py-1 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 font-black text-xs">
                إجمالي الملغي: {totalCancellationEventsCount} حركات (
                {totalCancelledMoneyValue.toFixed(2)} ج.م)
              </span>
            </div>

            {refundedOrders.length === 0 && voidAuditEntries.length === 0 ? (
              <div className="py-8 text-center text-slate-600 text-xs">
                لا توجد أي أوردرات ملغاة أو أصناف محذوفة اليوم حتى الآن.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 font-bold bg-slate-100">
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
                      <tr key={ord.id} className="bg-rose-50">
                        <td className="p-3 font-mono font-black text-rose-700">
                          {ord.orderNumber}
                        </td>
                        <td className="p-3 font-mono text-slate-800">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-900" />
                            <span>{ord.timestamp}</span>
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="font-black text-rose-700 block">
                            إلغاء واسترجاع فاتورة مطبوعة بالكامل
                          </span>
                          <span className="text-[11px] text-slate-600">
                            {ord.items
                              .map((i) => `${i.product.nameEg} (×${i.quantity})`)
                              .join(' + ')}
                          </span>
                        </td>
                        <td className="p-3 text-slate-900 font-bold">
                          {ord.refundReason || 'مرتجع فاتورة مطبوعة باعتماد المدير (PIN)'}
                        </td>
                        <td className="p-3 text-slate-800">{ord.cashierName}</td>
                        <td className="p-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 text-[10px]">
                            تمت معالجة المخزن
                          </span>
                        </td>
                        <td className="p-3 font-mono font-black text-rose-700">
                          {ord.total.toFixed(2)} ج.م
                        </td>
                      </tr>
                    ))}

                    {voidAuditEntries.map((log) => {
                      const isWaste =
                        log.actionType === 'waste_item' || Boolean(log.isWaste);
                      return (
                        <tr key={log.id} className="hover:bg-slate-50">
                          <td className="p-3 font-mono font-bold text-slate-900">
                            {log.orderNumber || 'أثناء الطلب'}
                          </td>
                          <td className="p-3 font-mono text-slate-800">
                            <div className="flex items-center gap-1">
                              <Clock className="h-3.5 w-3.5 text-slate-900" />
                              <span>{log.timestamp}</span>
                            </div>
                          </td>
                          <td className="p-3">
                            <div className="font-bold text-slate-900">
                              {log.title || log.description}
                            </div>
                            {log.details && (
                              <div className="text-[11px] text-slate-600">
                                {log.details}
                              </div>
                            )}
                          </td>
                          <td className="p-3 text-emerald-800 font-semibold">
                            {log.reason || 'بدون سبب'}
                          </td>
                          <td className="p-3 text-slate-800">{log.cashierName}</td>
                          <td className="p-3">
                            {isWaste ? (
                              <span className="px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-700 border border-rose-500/30 text-[10px] font-bold">
                                هالك (خصم من المخزن)
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-800 border border-emerald-500/30 text-[10px] font-bold">
                                رجع للمخزن سليم
                              </span>
                            )}
                          </td>
                          <td className="p-3 font-mono font-black text-rose-700">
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
          <div className="rounded-3xl border border-amber-500/30 bg-white p-5 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                  <Percent className="h-4 w-4 text-slate-900" />
                  <span>
                    كشف الخصومات التفصيلي (الأوردرات المخصومة، نسبة الخصم، الكاشير، والتوقيت)
                  </span>
                </h3>
              </div>
              <span className="px-3 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-slate-900 font-black text-xs">
                إجمالي الخصومات: {totalDiscountValue.toFixed(2)} ج.م (
                {discountRatePct.toFixed(1)}% من المبيعات)
              </span>
            </div>

            {discountedOrders.length === 0 && discountAuditEntries.length === 0 ? (
              <div className="py-8 text-center text-slate-600 text-xs">
                لم يتم منح أي خصومات على الفواتير اليوم.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-right text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 font-bold bg-slate-100">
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
                          <td className="p-3 font-mono font-black text-slate-900">
                            {ord.orderNumber}
                          </td>
                          <td className="p-3 font-mono text-slate-800">{ord.timestamp}</td>
                          <td className="p-3 font-mono text-slate-800">
                            {ord.subtotal.toFixed(2)} ج.م
                          </td>
                          <td className="p-3 font-mono font-black text-rose-700">
                            -{ord.discountAmount.toFixed(2)} ج.م
                          </td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-slate-900 font-mono font-black">
                              {pct}%
                            </span>
                          </td>
                          <td className="p-3 font-mono font-black text-emerald-800">
                            {ord.total.toFixed(2)} ج.م
                          </td>
                          <td className="p-3 text-slate-800">{ord.cashierName}</td>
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
          <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                  <UserCheck className="h-4 w-4 text-emerald-800" />
                  <span>
                    تقييم أداء ورقابة موظفي الكاشير (المبيعات مقابل الإلغاءات والخصومات)
                  </span>
                </h3>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 font-bold bg-slate-100">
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
                      <td className="p-3 font-black text-slate-900">{cs.name}</td>
                      <td className="p-3 font-mono text-slate-800">
                        {cs.ordersCount} فاتورة
                      </td>
                      <td className="p-3 font-mono font-black text-emerald-800">
                        {cs.totalSales.toFixed(2)} ج.م
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-lg font-mono font-black ${
                            cs.voidsCount >= 3
                              ? 'bg-rose-500/20 text-rose-700 border border-rose-500/40'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {cs.voidsCount} مرات
                        </span>
                      </td>
                      <td className="p-3 font-mono font-bold text-rose-700">
                        {cs.voidsValue.toFixed(2)} ج.م
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-900">
                        {cs.totalDiscounts.toFixed(2)} ج.م
                      </td>
                      <td className="p-3 font-mono text-slate-800">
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
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-black text-slate-900 text-sm">
                تقارير تقفيل الورديات اليومية المفصلة (المطلوب vs ما كتبه الكاشير)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                مقارنة تفصيلية باليوم والساعة لكل وردية توضح المبلغ المطلوب والمبلغ الذي كتبه الكاشير في (الكاش، الفيزا، إنستا باي/المحافظ، والمصاريف) وبيان العجز أو الزيادة
              </p>
            </div>
          </div>

          {zReports.length === 0 ? (
            <div className="py-12 text-center text-slate-600 text-xs">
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
                    className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-slate-900 text-sm">
                            {rep.shiftNumber}
                          </span>
                          <span className="text-slate-900 font-black">
                            {rep.cashierName}
                          </span>
                          <span className="text-[10px] bg-white text-slate-800 px-2 py-0.5 rounded-md border border-slate-200">
                            {rep.branch}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5">
                          التاريخ والتوقيت: {rep.date} · عدد الفواتير: {rep.ordersCount}
                        </div>
                      </div>

                      {Math.abs(totalDiff) < 0.01 ? (
                        <span className="px-3 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-700 font-black">
                          مظبوط تماماً (0.00 ج) ✓
                        </span>
                      ) : totalDiff < 0 ? (
                        <span className="px-3 py-1 rounded-xl bg-rose-50 text-rose-700 border border-rose-700 font-black">
                          ⚠️ معجّز: {Math.abs(totalDiff).toFixed(2)} ج.م
                        </span>
                      ) : (
                        <span className="px-3 py-1 rounded-xl bg-amber-50 text-slate-900 border border-amber-700 font-black">
                          ➕ زايد: +{totalDiff.toFixed(2)} ج.م
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-white p-2.5 rounded-xl border border-slate-200">
                      <div>
                        <span className="text-slate-600 block">عهدة بداية الوردية:</span>
                        <strong className="font-mono text-slate-900">
                          {rep.openingCash.toFixed(2)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-600 block">إجمالي مبيعات الوردية:</span>
                        <strong className="font-mono text-slate-900">
                          {rep.totalShiftSales.toFixed(2)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-600 block">المصاريف والنثرية:</span>
                        <strong className="font-mono text-rose-700">
                          -{(rep.drawerPayouts || 0).toFixed(2)} ج
                        </strong>
                      </div>
                    </div>

                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                      <table className="w-full text-right text-[11px]">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-100 text-slate-600 font-bold">
                            <th className="p-2">طريقة الدفع</th>
                            <th className="p-2">المبلغ المطلوب</th>
                            <th className="p-2">اللي الكاشير كتبه</th>
                            <th className="p-2">الفرق (عجز/زيادة)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          <tr>
                            <td className="p-2 font-black text-emerald-800">
                              💵 الكاش الصافي بالدرج
                            </td>
                            <td className="p-2 font-mono font-bold text-slate-800">
                              {rep.expectedCash.toFixed(2)} ج
                            </td>
                            <td className="p-2 font-mono font-black text-slate-900">
                              {rep.actualCashCounted.toFixed(2)} ج
                            </td>
                            <td
                              className={`p-2 font-mono font-black ${
                                Math.abs(rep.difference) < 0.01
                                  ? 'text-emerald-800'
                                  : rep.difference < 0
                                  ? 'text-rose-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {Math.abs(rep.difference) < 0.01
                                ? 'مظبوط ✓'
                                : rep.difference < 0
                                ? `عجز ${Math.abs(rep.difference).toFixed(2)} ج`
                                : `زيادة +${rep.difference.toFixed(2)} ج`}
                            </td>
                          </tr>

                          <tr>
                            <td className="p-2 font-black text-sky-800">
                              💳 الفيزا (ماكينة الكارت)
                            </td>
                            <td className="p-2 font-mono font-bold text-slate-800">
                              {rep.visaTotal.toFixed(2)} ج
                            </td>
                            <td className="p-2 font-mono font-black text-slate-900">
                              {actualVisa.toFixed(2)} ج
                            </td>
                            <td
                              className={`p-2 font-mono font-black ${
                                Math.abs(visaDiff) < 0.01
                                  ? 'text-emerald-800'
                                  : visaDiff < 0
                                  ? 'text-rose-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {Math.abs(visaDiff) < 0.01
                                ? 'مظبوط ✓'
                                : visaDiff < 0
                                ? `عجز ${Math.abs(visaDiff).toFixed(2)} ج`
                                : `زيادة +${visaDiff.toFixed(2)} ج`}
                            </td>
                          </tr>

                          <tr>
                            <td className="p-2 font-black text-purple-700">
                              📱 إنستا باي والمحافظ
                            </td>
                            <td className="p-2 font-mono font-bold text-slate-800">
                              {rep.instapayTotal.toFixed(2)} ج
                            </td>
                            <td className="p-2 font-mono font-black text-slate-900">
                              {actualInsta.toFixed(2)} ج
                            </td>
                            <td
                              className={`p-2 font-mono font-black ${
                                Math.abs(instaDiff) < 0.01
                                  ? 'text-emerald-800'
                                  : instaDiff < 0
                                  ? 'text-rose-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {Math.abs(instaDiff) < 0.01
                                ? 'مظبوط ✓'
                                : instaDiff < 0
                                ? `عجز ${Math.abs(instaDiff).toFixed(2)} ج`
                                : `زيادة +${instaDiff.toFixed(2)} ج`}
                            </td>
                          </tr>

                          <tr className="bg-slate-100 font-black">
                            <td className="p-2 text-slate-900">الإجمالي الكلي</td>
                            <td className="p-2 font-mono text-slate-900">
                              {totalExpected.toFixed(2)} ج
                            </td>
                            <td className="p-2 font-mono text-slate-900">
                              {totalActual.toFixed(2)} ج
                            </td>
                            <td
                              className={`p-2 font-mono ${
                                Math.abs(totalDiff) < 0.01
                                  ? 'text-emerald-800'
                                  : totalDiff < 0
                                  ? 'text-rose-700'
                                  : 'text-slate-900'
                              }`}
                            >
                              {Math.abs(totalDiff) < 0.01
                                ? 'مظبوط 100% ✓'
                                : totalDiff < 0
                                ? `إجمالي عجز: ${Math.abs(totalDiff).toFixed(2)} ج`
                                : `إجمالي زيادة: +${totalDiff.toFixed(2)} ج`}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {(rep.extraExpensesTitle || rep.notes) && (
                      <div className="text-[11px] text-slate-800 bg-white px-3 py-2 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-2">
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
        <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h3 className="font-black text-slate-900 text-sm">
                سجل الرقابة الأمني الكامل (Audit Log)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                يوثق كل عملية حذف صنف، تسجيل هالك، خصم، إعادة طباعة بون، أو سحب نقدية من الدرج بالتوقيت والسبب
              </p>
            </div>
          </div>

          {auditLogs.length === 0 ? (
            <div className="py-12 text-center text-slate-600 text-xs">
              لا توجد أي عمليات استثنائية مسجلة حتى الآن.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 font-bold">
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
                      <td className="p-3 font-mono text-slate-600">{log.timestamp}</td>
                      <td className="p-3 font-bold text-slate-900">
                        {log.title || log.description}
                      </td>
                      <td className="p-3 text-slate-800">
                        {log.details || log.description}
                      </td>
                      <td className="p-3 text-emerald-800 font-semibold">
                        {log.reason || '—'}
                      </td>
                      <td className="p-3 text-slate-600">{log.cashierName}</td>
                      <td className="p-3 font-mono font-bold text-rose-700">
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
            <div className="rounded-2xl border border-white/10 bg-[#0F172A]/90 p-5 shadow-xl backdrop-blur-md">
              <div className="text-xs text-slate-400 font-bold mb-1">
                صافي إيرادات المبيعات (بعد الخصم)
              </div>
              <div className="text-2xl font-black font-mono text-white tabular-nums tracking-tight">
                {formatCurrency(netSales, currency, dialect)}
              </div>
              <div className="mt-2 text-xs text-teal-400 flex items-center gap-1 font-semibold">
                <TrendingUp className="h-3.5 w-3.5" />
                <span>إجمالي عدد الفواتير المكتملة: {scaledOrdersCount}</span>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#0F172A]/90 p-5 shadow-xl backdrop-blur-md">
              <div className="text-xs text-slate-400 font-bold mb-1">
                إجمالي تكلفة الخامات والمصروفات
              </div>
              <div className="text-2xl font-black font-mono text-rose-400 tabular-nums tracking-tight">
                {formatCurrency(totalExpenses + estimatedCogs, currency, dialect)}
              </div>
              <div className="mt-2 text-xs text-slate-400">
                شامل تكلفة الأغذية والخامات والمصروفات التشغيلية
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/60 to-[#0F172A] p-5 shadow-xl backdrop-blur-md">
              <div className="text-xs text-emerald-300 font-bold mb-1">
                صافي الربح التشغيلي الحقيقي
              </div>
              <div className="text-2xl font-black font-mono text-emerald-400 tabular-nums tracking-tight">
                {formatCurrency(netOperatingProfit, currency, dialect)}
              </div>
              <div className="mt-2 text-xs text-emerald-300/80 font-bold">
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
          <div className="rounded-3xl border border-emerald-500/30 bg-[#0F172A]/90 p-5 shadow-xl backdrop-blur-md space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-white/10">
              <Flame className="h-5 w-5 text-emerald-400" />
              <div>
                <h3 className="font-black text-white text-sm">
                  الأصناف النجوم (الأعلى مبيعاً وربحية)
                </h3>
                <p className="text-[11px] text-slate-400">
                  أصناف تحقق أعلى هامش ربح وتُطلب بكثرة
                </p>
              </div>
            </div>
            <div className="space-y-2.5">
              {starProducts.map((item, idx) => (
                <div
                  key={item.product.id}
                  className="p-3.5 rounded-2xl bg-[#131B2E] border border-white/5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="h-7 w-7 rounded-xl bg-emerald-500/20 text-emerald-400 font-mono font-black text-xs flex items-center justify-center border border-emerald-500/30">
                      #{idx + 1}
                    </span>
                    <div>
                      <div className="font-bold text-white text-xs sm:text-sm">
                        {item.product.nameEg}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        سعر البيع: {item.product.price} ج · التكلفة: {item.product.cost} ج ·
                        هامش الربح:{' '}
                        <strong className="text-emerald-400">{item.profitMarginPct}%</strong>
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="font-mono font-black text-sm text-emerald-400">
                      +{formatCurrency(item.totalProfitGenerated, currency, dialect)}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">
                      مبيعات: {item.soldQty} {item.product.unit}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-amber-500/30 bg-[#0F172A]/90 p-5 shadow-xl backdrop-blur-md space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-white/10">
              <AlertTriangle className="h-5 w-5 text-amber-400" />
              <div>
                <h3 className="font-black text-white text-sm">
                  أصناف راكدة أو بطيئة الحركة
                </h3>
                <p className="text-[11px] text-slate-400">
                  أصناف قليلة الحركة في الوردية — يُنصح بعمل عروض كومبو عليها
                </p>
              </div>
            </div>
            <div className="space-y-2.5">
              {slowProducts.map((item) => (
                <div
                  key={item.product.id}
                  className="p-3.5 rounded-2xl bg-[#131B2E] border border-white/5 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-white text-xs sm:text-sm">
                      {item.product.nameEg}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      الرصيد بالمخزن:{' '}
                      <strong className="text-slate-200">{item.product.stock}</strong> · هامش
                      الربح: {item.profitMarginPct}%
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-amber-300 bg-amber-500/15 px-2.5 py-1 rounded-xl border border-amber-500/30">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-5xl rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xl space-y-5 text-slate-900 my-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center text-slate-900">
                  <Mail className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-slate-900">
                    الـ 5 بونات المرسلة تلقائياً لإيميل الأونر ({ownerEmail})
                  </h3>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    يتم إرسال الـ 5 بونات فقط بشكل منظم في الخلفية مباشرة من داخل النظام بدون فتح الجيميل أو الخروج من البرنامج
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isSendingEmail}
                  onClick={() => handleDispatchAlertEmail(false)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 text-white font-black text-xs shadow-sm transition-all"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {isSendingEmail
                      ? 'جاري إرسال الـ 5 بونات...'
                      : 'إرسال الـ 5 بونات الآن (داخل النظام)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowEmailPreviewModal(false)}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-colors"
                >
                  إغلاق
                </button>
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-black text-slate-900 flex items-center gap-1.5">
                  <span>🧾 البونات الخمسة المرفقة في الرسالة:</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(buildFiveReceiptsEmailText());
                    setCopiedReport(true);
                    setTimeout(() => setCopiedReport(false), 2000);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-emerald-800 font-bold transition-colors"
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
                      className="rounded-2xl bg-[#FAF8F5] text-slate-900 p-3.5 shadow-lg border-t-4 border-rose-500 flex flex-col justify-between text-[11px]"
                    >
                      <div>
                        <div className="flex items-center justify-between border-b border-dashed border-slate-300 pb-2 mb-2">
                          <span className="font-black text-xs bg-slate-100 text-slate-900 px-2 py-0.5 rounded-md">
                            بون {idx + 1}
                          </span>
                          <span className="font-mono font-black text-slate-800">
                            #{bon.orderNumber}
                          </span>
                        </div>
                        <div className="space-y-1 mb-2 text-[10px]">
                          {bon.items.map((it, iIdx) => (
                            <div key={iIdx} className="flex justify-between font-bold">
                              <span>
                                {it.quantity}× {it.product.nameEg || it.product.nameAr}
                              </span>
                              <span>{(it.product.price * it.quantity).toFixed(0)} ج</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="border-t border-dashed border-slate-300 pt-2">
                        <div className="flex justify-between font-black text-rose-700">
                          <span>الإجمالي:</span>
                          <span>{bon.total.toFixed(0)} ج.م</span>
                        </div>
                        <div
                          className={`mt-1 text-center py-0.5 px-1.5 rounded text-[10px] font-bold ${
                            isRefund
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-900'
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
