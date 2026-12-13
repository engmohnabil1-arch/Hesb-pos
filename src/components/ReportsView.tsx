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
  FileCheck2,
  Landmark,
  ShieldAlert,
} from 'lucide-react';
import {
  Order,
  Expense,
  Product,
  BOMRecipe,
  ReceiptSettings,
  Currency,
  Dialect,
  AuditLogEntry,
  ShiftZReport,
  Branch,
  BusinessActivityMode,
  UserRole,
  getCartItemUnitPrice,
} from '../types';
import { useReportsEmail } from './reports/useReportsEmail';
import { useReportsDispatch } from './reports/useReportsDispatch';
import { useReportsExport } from './reports/useReportsExport';
import { ReportsPanel } from './reports/ReportsPanel';
import { formatCurrency } from '../utils/formatters';
import { downloadCsvFile } from '../utils/csv';
import { ExecutiveFinancialCharts } from './ExecutiveFinancialCharts';
import { GeneralLedgerView } from './GeneralLedgerView';
import { EInvoiceQueueView } from './EInvoiceQueueView';
import { AdvancedAnalyticsPanel } from './AdvancedAnalyticsPanel';
import {
  addMoney,
  multiplyMoney,
  roundMoney,
  roundQuantity,
  subtractMoney,
  sumMoney,
} from '../utils/money';
import {
  getEffectiveOrderTax,
  getEffectiveOrderTotal,
  getOrderCardCollection,
  getOrderCashCollection,
  getOrderCOGS,
  getOrderCreditReceivable,
  getOrderItemUnitCost,
  getOrderLineNetRevenueMap,
  getOrderNetRevenueExTaxAndDelivery,
  getOrderWalletCollection,
  hasUnknownOrderCost,
  isOperatingExpense,
  parseZReportTimestampMs,
  resolveCanonicalExpenseDate,
  resolveCanonicalOrderDate,
} from '../utils/accountingEngine';
import {
  canUserDeleteInvoice,
  getVisibleInvoicesForRole,
} from '../services/invoiceService';
import { getSectorCategoryDefinitions } from '../data/sectorsCatalog';
import {
  isDemoTransactionsClearedFor,
  resolveSalonGenderFromStorage,
} from '../services/resetService';
import { readSectorScopedHubState } from '../utils/sectorHubSync';
import {
  Md3DataTableShell,
  Md3KpiGrid,
  MetricCell,
  SideDrawer,
  StatusIndicator,
  EmptyStateView,
  ModalShell,
} from './ui/SaasPrimitives';

interface ReportsViewProps {
  orders: Order[];
  expenses: Expense[];
  products: Product[];
  recipes?: BOMRecipe[];
  receiptSettings?: ReceiptSettings;
  currency: Currency;
  dialect: Dialect;
  auditLogs?: AuditLogEntry[];
  zReports?: ShiftZReport[];
  activeBranch?: Branch;
  branches?: Branch[];
  ownerEmail?: string;
  businessType?: BusinessActivityMode;
  salonGenderMode?: string;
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
  recipes = [],
  receiptSettings,
  currency,
  dialect,
  auditLogs = [],
  zReports = [],
  activeBranch,
  branches = [],
  ownerEmail: initialOwnerEmail = 'engmohnabil1@gmail.com',
  businessType = 'restaurant_cafe',
  salonGenderMode,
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
    | 'general_ledger'
    | 'trial_balance'
    | 'balance_sheet'
    | 'einvoice_queue'
    | 'advanced_analytics'
  >('Enterprise_channels');

  React.useEffect(() => {
    if (
      userRole === 'cashier' &&
      (activeReportSubTab === 'pnl' ||
        activeReportSubTab === 'menu_engineering' ||
        activeReportSubTab === 'general_ledger' ||
        activeReportSubTab === 'trial_balance' ||
        activeReportSubTab === 'balance_sheet' ||
        activeReportSubTab === 'einvoice_queue' ||
        activeReportSubTab === 'advanced_analytics')
    ) {
      setActiveReportSubTab('Enterprise_channels');
    }
  }, [userRole, activeReportSubTab]);

  // Interactive Enterprise Filters (Branch + Period + Order Channel + Payment Method)
  const [branchScope, setBranchScope] = useState<'current_branch' | 'all_branches'>('current_branch');
  const [periodFilter, setPeriodFilter] = useState<'today' | 'yesterday' | 'week' | 'month'>('today');
  const [channelFilter, setChannelFilter] = useState<'all' | 'dine_in' | 'takeaway' | 'delivery'>('all');
  const [paymentFilter, setPaymentFilter] = useState<'all' | 'cash' | 'card' | 'instapay' | 'credit'>('all');
  const [tableDensity, setTableDensity] = useState<'standard' | 'compact'>('standard');
  const [selectedInvoice, setSelectedInvoice] = useState<Order | null>(null);

  const activeBranchId = activeBranch?.id || '';
  const activeBranchName = activeBranch?.name || '';
  const isSingleBranch = branches.length <= 1;
  const matchesSelectedBranch = React.useCallback(
    (rec: { branch?: string; branchId?: string }) => {
      if (branchScope === 'all_branches' || (!activeBranchName && !activeBranchId)) return true;
      // ACCOUNTING (audit H-07): a record booked against another branch never falls through to
      // the name comparison below, so a renamed or duplicated branch name cannot move its money.
      if (activeBranchId && rec.branchId) return rec.branchId === activeBranchId;
      if (activeBranchId && rec.branch) return rec.branch === activeBranchName;
      if (rec.branch) return rec.branch === activeBranchName;
      return isSingleBranch;
    },
    [branchScope, activeBranchId, activeBranchName, isSingleBranch]
  );

  const scopedOrders = React.useMemo(
    () => orders.filter(matchesSelectedBranch),
    [orders, matchesSelectedBranch]
  );
  const scopedExpenses = React.useMemo(
    () => expenses.filter(matchesSelectedBranch),
    [expenses, matchesSelectedBranch]
  );
  const scopedZReports = React.useMemo(
    () => zReports.filter(matchesSelectedBranch),
    [zReports, matchesSelectedBranch]
  );
  const scopedAuditLogs = React.useMemo(
    () => auditLogs.filter(matchesSelectedBranch),
    [auditLogs, matchesSelectedBranch]
  );

  const isDateInPeriod = (
    d: Date | null,
    period: 'today' | 'yesterday' | 'week' | 'month'
  ): boolean => {
    if (!d || isNaN(d.getTime())) return false;
    const now = new Date();
    const endOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999
    ).getTime();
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
      // Calendar week starting Saturday (Egypt/GCC standard)
      const dayOfWeek = now.getDay(); // 0=Sun .. 6=Sat
      const daysSinceSaturday = (dayOfWeek + 1) % 7;
      const startOfCalendarWeek = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - daysSinceSaturday
      ).getTime();
      return targetMs >= startOfCalendarWeek && targetMs <= endOfToday;
    }
    // Calendar month from day 1 at 00:00:00
    const startOfCalendarMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return targetMs >= startOfCalendarMonth && targetMs <= endOfToday;
  };

  const {
    ownerEmail, setOwnerEmail, voidOrdersThreshold, setVoidOrdersThreshold,
    discountPctThreshold, setDiscountPctThreshold, showEmailPreviewModal, setShowEmailPreviewModal,
    emailSentToast, setEmailSentToast, copiedReport, setCopiedReport, setSentEmailLogs,
    handleSaveEmail,
  } = useReportsEmail({ initialOwnerEmail });

  // Audit M-08/A-15: rows written before `createdAtIso` existed carry only an Arabic label
  // ("اليوم 10:30 م"). Resolving that against the wall clock re-dated old sales. The closed-shift
  // ledger and the synced row timestamps give the real day back, so build one index first and
  // let every period/date calculation read from it.
  const ledgerDayAnchors = React.useMemo(() => {
    const byBranch = new Map<string, number>();
    for (const z of scopedZReports) {
      const ms =
        z.createdAtIso && Number.isFinite(Date.parse(z.createdAtIso))
          ? Date.parse(z.createdAtIso)
          : parseZReportTimestampMs(z);
      if (!Number.isFinite(ms) || ms <= 0) continue;
      const key = String(z.branch || '');
      byBranch.set(key, Math.max(byBranch.get(key) || 0, ms));
    }
    return byBranch;
  }, [scopedZReports]);
  const resolveOrderDate = React.useCallback(
    (invoice: Order) => {
      if (invoice.createdAtIso) return resolveCanonicalOrderDate(invoice);
      const anchorMs = ledgerDayAnchors.get(String(invoice.branch || ''));
      return resolveCanonicalOrderDate(
        invoice,
        Number.isFinite(anchorMs) && (anchorMs as number) > 0
          ? new Date(anchorMs as number).toISOString()
          : null
      );
    },
    [ledgerDayAnchors]
  );

  const roleVisibleOrders = getVisibleInvoicesForRole(scopedOrders, userRole, cashierName);
  const periodOrders = roleVisibleOrders.filter((invoice) =>
    isDateInPeriod(resolveOrderDate(invoice), periodFilter)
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
  const refundedOrders = filteredOrders.filter(
    (invoice) => invoice.status === 'refunded' && !invoice.isRefundCreditNote
  );

  const grossSales = sumMoney(completedOrders.map((invoice) => invoice.subtotal));
  const totalTaxCollected = sumMoney(completedOrders.map((invoice) => getEffectiveOrderTax(invoice)));
  const totalDiscountsFromOrders = sumMoney(completedOrders.map((invoice) => invoice.discountAmount));
  const totalDeliveryFees = sumMoney(
    completedOrders.map((invoice) => invoice.deliveryDetails?.deliveryFee ?? 0)
  );
  const netSales = sumMoney(
    completedOrders.map((invoice) => getOrderNetRevenueExTaxAndDelivery(invoice))
  );
  const totalGrossWithTaxAndDelivery = sumMoney(
    completedOrders.map((invoice) => getEffectiveOrderTotal(invoice))
  );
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
        const d = resolveOrderDate(invoice);
        return d ? d.toDateString() === nowRef.toDateString() : false;
      })
      .map((invoice) => getEffectiveOrderTotal(invoice))
  );
  const yesterdayRealRevenue = sumMoney(
    roleVisibleOrders
      .filter((invoice) => {
        if (invoice.status !== 'completed') return false;
        const d = resolveOrderDate(invoice);
        return d ? d.toDateString() === yRef.toDateString() : false;
      })
      .map((invoice) => getEffectiveOrderTotal(invoice))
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

  const dineInRevenue = sumMoney(dineInOrders.map((invoice) => getEffectiveOrderTotal(invoice)));
  const takeawayRevenue = sumMoney(takeawayOrders.map((invoice) => getEffectiveOrderTotal(invoice)));
  const deliveryRevenue = sumMoney(deliveryOrders.map((invoice) => getEffectiveOrderTotal(invoice)));
  const totalAllChannelsRevenue = Math.max(
    1,
    sumMoney([dineInRevenue, takeawayRevenue, deliveryRevenue])
  );

  // 3. Voids, Cancellations & Waste Analytics
  const voidAuditEntries = scopedAuditLogs.filter(
    (l) =>
      l.actionType === 'void_item' ||
      l.actionType === 'waste_item' ||
      l.actionType === 'clear_cart' ||
      l.actionType === 'refund_order'
  );

  const wasteOnlyEntries = scopedAuditLogs.filter(
    (l) => l.actionType === 'waste_item' || Boolean(l.isWaste)
  );
  const returnToStockEntries = voidAuditEntries.filter(
    (l) => l.actionType !== 'waste_item' && !l.isWaste
  );

  const totalWasteCostValue = addMoney(
    sumMoney(wasteOnlyEntries.map((e) => e.amountImpact || 0)),
    sumMoney(refundedOrders.filter((o) => o.isWasteRefund).map((o) => o.total))
  );

  const totalReturnToStockValue = addMoney(
    sumMoney(returnToStockEntries.map((e) => e.amountImpact || 0)),
    sumMoney(refundedOrders.filter((o) => !o.isWasteRefund).map((o) => o.total))
  );

  const totalCancellationEventsCount =
    refundedOrders.length +
    voidAuditEntries.filter((e) => e.actionType !== 'refund_order').length;

  const totalCancelledMoneyValue = addMoney(
    sumMoney(refundedOrders.map((o) => o.total)),
    sumMoney(
      voidAuditEntries
        .filter((e) => e.actionType !== 'refund_order')
        .map((e) => e.amountImpact || 0)
    )
  );

  const cancellationRateBase = addMoney(grossSales, totalCancelledMoneyValue);
  const cancellationRatePct =
    cancellationRateBase > 0
      ? (totalCancelledMoneyValue / cancellationRateBase) * 100
      : 0;

  // 4. Discounts Analytics
  const discountedOrders = completedOrders.filter((o) => o.discountAmount > 0);
  const discountAuditEntries = scopedAuditLogs.filter(
    (l) => l.actionType === 'discount_applied'
  );
  const totalDiscountValue = Math.max(
    totalDiscountsFromOrders,
    sumMoney(discountAuditEntries.map((e) => e.amountImpact || 0))
  );
  const discountRatePct =
    grossSales > 0 ? (totalDiscountValue / grossSales) * 100 : 0;

  // Anomaly Detection Flags
  const isHighVoidsAlert = totalCancellationEventsCount >= voidOrdersThreshold;
  const isHighDiscountAlert = discountRatePct >= discountPctThreshold;

  const cashSalesTotal = sumMoney(
    completedOrders.map((invoice) => getOrderCashCollection(invoice))
  );

  const cardSalesTotal = sumMoney(
    completedOrders.map((invoice) => getOrderCardCollection(invoice))
  );

  const instapaySalesTotal = sumMoney(
    completedOrders.map((invoice) => getOrderWalletCollection(invoice))
  );

  const creditDueTotal = sumMoney(
    completedOrders.map((invoice) => getOrderCreditReceivable(invoice))
  );

  // 6. Category Matrix (Reconciled Net Ex-VAT Sales, Variant-aware COGS, Cost %, Net Profit per Category)
  const resolvedSalonGender = salonGenderMode || resolveSalonGenderFromStorage();
  const categoryDefinitions: { id: Product['category']; name: string }[] =
    getSectorCategoryDefinitions(businessType, resolvedSalonGender);

  const categoryAnalytics = categoryDefinitions.map((catDef) => {
    let soldQty = 0;
    let revenue = 0;
    let cogs = 0;

    completedOrders.forEach((ord) => {
      const lineNetRevs = getOrderLineNetRevenueMap(ord);
      ord.items.forEach((it, idx) => {
        if (it.product.category !== catDef.id) return;
        soldQty = roundQuantity(soldQty + it.quantity);
        revenue = addMoney(
          revenue,
          lineNetRevs[idx] ?? multiplyMoney(getCartItemUnitPrice(it), it.quantity)
        );
        cogs = addMoney(cogs, multiplyMoney(getOrderItemUnitCost(it), it.quantity));
      });
    });

    soldQty = roundQuantity(soldQty);
    const profit = subtractMoney(revenue, cogs);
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

  // 7. Enterprise Inventory Variance Report (Computed dynamically from real sales + recorded wastage vouchers & waste audit logs)
  const inventoryVarianceItems = React.useMemo(() => {
    const demoCleared = isDemoTransactionsClearedFor(businessType, resolvedSalonGender);
    const itemsMap = new Map<
      string,
      {
        id: string;
        item: string;
        unit: string;
        unitCost: number;
        theoreticalQty: number;
        actualQty: number;
        reason: string;
      }
    >();

    const soldQtyByName = new Map<string, number>();
    completedOrders.forEach((ord) => {
      ord.items.forEach((it) => {
        const key = (it.product.nameEg || it.product.nameAr || '').trim();
        if (!key) return;
        soldQtyByName.set(key, roundQuantity((soldQtyByName.get(key) || 0) + (it.quantity || 0)));
      });
    });

    interface SavedWastageVoucher {
      id?: string;
      productName?: string;
      quantity?: number;
      unit?: string;
      unitCost?: number;
      reason?: string;
    }
    const wastageList = readSectorScopedHubState<SavedWastageVoucher[]>(
      'hisba_inventory_wastage_v2',
      businessType,
      [],
      resolvedSalonGender
    );
    if (Array.isArray(wastageList)) {
      wastageList.forEach((w, idx) => {
        if (!w || (w.id === 'wst-101' && (demoCleared || completedOrders.length === 0))) return;
        const name = String(w.productName || '').trim();
        const wastedQty = Number(w.quantity || 0);
        if (!name || wastedQty <= 0) return;
        const matchedProd = products.find(
          (p) => p.nameEg === name || p.nameAr === name
        );
        const theoQty = soldQtyByName.get(name) || 0;
        const existing = itemsMap.get(name);
        if (existing) {
          existing.actualQty = roundQuantity(existing.actualQty + wastedQty);
          existing.reason = w.reason || existing.reason;
        } else {
          itemsMap.set(name, {
            id: w.id || `wst-var-${idx}`,
            item: name,
            unit: w.unit || matchedProd?.unit || 'وحدة',
            unitCost: Number(w.unitCost ?? matchedProd?.cost ?? 0),
            theoreticalQty: theoQty,
            actualQty: roundQuantity(theoQty + wastedQty),
            reason: w.reason || 'إذن هالك وتالف مسجل من المخزن',
          });
        }
      });
    }

    wasteOnlyEntries.forEach((entry, idx) => {
      const title = (entry.title || entry.description || `هالك تشغيل #${idx + 1}`).trim();
      const impact = Number(entry.amountImpact || 0);
      if (impact <= 0) return;
      if (!itemsMap.has(title)) {
        itemsMap.set(title, {
          id: entry.id || `audit-waste-${idx}`,
          item: title,
          unit: 'حركة',
          unitCost: impact,
          theoreticalQty: 0,
          actualQty: 1,
          reason: entry.reason || entry.details || 'تسوية هالك مسجلة بسجل الرقابة',
        });
      }
    });

    return Array.from(itemsMap.values());
  }, [businessType, resolvedSalonGender, completedOrders, products, wasteOnlyEntries]);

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
      const dName = ord.deliveryDetails?.driverName || 'طيار الفرع غير محدد';
      const existing = map.get(dName) || {
        driverName: dName,
        ordersCount: 0,
        ordersRevenue: 0,
        deliveryFeesTotal: 0,
        cashToCollect: 0,
      };
      const fee = ord.deliveryDetails?.deliveryFee ?? 0;
      existing.ordersCount += 1;
      existing.ordersRevenue = addMoney(existing.ordersRevenue, ord.total);
      existing.deliveryFeesTotal = addMoney(existing.deliveryFeesTotal, fee);
      const cashPortion =
        ord.paymentMethod === 'cash'
          ? ord.total
          : ord.paymentMethod === 'split'
          ? ord.splitCashAmount || 0
          : ord.paymentMethod === 'credit'
          ? ord.paidAmount || 0
          : 0;
      if (cashPortion > 0) {
        existing.cashToCollect = addMoney(existing.cashToCollect, cashPortion);
      }
      map.set(dName, existing);
    });

    return Array.from(map.values());
  }, [deliveryOrders]);

  // 9. Cashier Forensic Matrix
  const cashierNames = Array.from(
    new Set([
      ...periodOrders.map((o) => o.cashierName),
      ...scopedAuditLogs.map((a) => a.cashierName),
    ])
  ).filter(Boolean);

  const cashierStats = cashierNames.map((cName) => {
    const cOrders = completedOrders.filter((o) => o.cashierName === cName);
    const cSales = cOrders.reduce((s, o) => s + o.total, 0);
    const cDiscounts = cOrders.reduce((s, o) => s + o.discountAmount, 0);
    const cVoids = scopedAuditLogs.filter(
      (a) =>
        a.cashierName === cName &&
        (a.actionType === 'void_item' ||
          a.actionType === 'waste_item' ||
          a.actionType === 'clear_cart' ||
          a.actionType === 'refund_order')
    );
    const cReprints = scopedAuditLogs.filter(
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
  const estimatedCogs = sumMoney(completedOrders.map((o) => getOrderCOGS(o)));
  const unknownCostOrdersCount = completedOrders.filter((o) => hasUnknownOrderCost(o)).length;
  const periodExpenses = scopedExpenses.filter((e) =>
    isDateInPeriod(
      e.createdAtIso
        ? resolveCanonicalExpenseDate(e)
        : resolveCanonicalExpenseDate(
            e,
            (() => {
              const anchorMs = ledgerDayAnchors.get(String(e.branch || ''));
              return Number.isFinite(anchorMs) && (anchorMs as number) > 0
                ? new Date(anchorMs as number).toISOString()
                : null;
            })()
          ),
      periodFilter
    )
  );
  // Supplier purchase & inventory GRN cash payouts (raw_materials / green_beans) are balance-sheet / treasury settlements,
  // not operating expenses, because sold inventory is already expensed via COGS.
  const operatingPeriodExpenses = periodExpenses.filter(isOperatingExpense);
  const totalExpenses = sumMoney(operatingPeriodExpenses.map((e) => e.amount));
  const wastageLossCost = sumMoney(
    inventoryVarianceItems.map((v) =>
      multiplyMoney(Math.max(0, subtractMoney(v.actualQty, v.theoreticalQty)), v.unitCost)
    )
  );
  const grossProfit = subtractMoney(netSales, estimatedCogs);
  const netOperatingProfit = subtractMoney(grossProfit, totalExpenses);
  const netProfitAfterWastage = subtractMoney(netOperatingProfit, wastageLossCost);

  // 11. Menu Engineering
  const productPerformance = products.map((prod) => {
    const soldQty = roundQuantity(
      completedOrders.reduce((acc, ord) => {
        const matchingItems = ord.items.filter((i) => i.product.id === prod.id);
        return acc + matchingItems.reduce((s, i) => s + i.quantity, 0);
      }, 0)
    );
    const unitProfit = subtractMoney(prod.price, prod.cost);
    const profitMarginPct =
      prod.price > 0 ? Math.round((unitProfit / prod.price) * 100) : 0;
    const totalProfitGenerated = multiplyMoney(unitProfit, soldQty);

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

  const { isSendingEmail, setIsSendingEmail, handleDispatchAlertEmail } = useReportsDispatch({
    flaggedReceipts,
    activeBranch,
    ownerEmail,
    setSentEmailLogs,
    setEmailSentToast,
  });

  const { exportToExcel } = useReportsExport({ filteredOrders });

  // SECURITY (audit UI-finalize): التبديل الصامت فقط — لا زر ظاهر. القيمة تُقرأ من localStorage عند أول تحميل فقط.
  // SECURITY (audit UI-finalize2): الواجهة الجديدة للتقارير دائمًا — لا قراءة من التخزين (نفس سبب الكاشير).
  const [useNewReportsUi] = useState<boolean>(true);
  if (useNewReportsUi) {
    const newReportsTabs = [
      { id: 'Enterprise_channels', label: 'المبيعات والأقسام والضرائب' },
      {
        id: 'Enterprise_variance',
        label: isGym
          ? 'جرد البروتين بار والمستهلكات'
          : isElectrical
          ? 'مطابقة قص الكابلات والمخزون'
          : isBookstore
          ? 'جرد ورق التصوير والأحبار'
          : 'انحراف الخامات والهدر والطيارين',
      },
      { id: 'five_receipts', label: 'تنبيهات الإدارة والفواتير الموقوفة' },
      { id: 'forensic_rates', label: 'رقابة المرتجعات والخصومات' },
      { id: 'z_reports', label: 'إغلاق الورديات', count: scopedZReports.length },
      { id: 'audit_log', label: 'السجل الرقابي', count: scopedAuditLogs.length },
      { id: 'pnl', label: 'قائمة الدخل والأرباح (P&L)' },
      { id: 'menu_engineering', label: 'تحليل ربحية الأصناف' },
      { id: 'general_ledger', label: 'دفتر الأستاذ والقيد المزدوج' },
      { id: 'trial_balance', label: 'ميزان المراجعة' },
      { id: 'balance_sheet', label: 'المركز المالي والميزانية' },
      { id: 'einvoice_queue', label: 'الفوترة الإلكترونية (ZATCA / ETA)' },
      { id: 'advanced_analytics', label: 'تحليلات المخاطر والنفاد والريسبي' },
    ].filter(
      (tab) =>
        userRole !== 'cashier' ||
        (tab.id !== 'pnl' &&
          tab.id !== 'menu_engineering' &&
          tab.id !== 'general_ledger' &&
          tab.id !== 'trial_balance' &&
          tab.id !== 'balance_sheet' &&
          tab.id !== 'einvoice_queue' &&
          tab.id !== 'advanced_analytics')
    );
    return (
      <div className="space-y-4">
        <ReportsPanel
          unknownCostOrdersCount={unknownCostOrdersCount}
          kpis={{
            totalSales: totalGrossWithTaxAndDelivery,
            ordersCount: scaledOrdersCount,
            averageTicket: avgTicketValue,
            refundsCount: refundedOrders.length,
            refundsAmount: sumMoney(refundedOrders.map((invoice) => invoice.total)),
            netSales,
            cogs: estimatedCogs,
            expenses: totalExpenses,
            operatingProfit: netOperatingProfit,
            taxCollected: totalTaxCollected,
            grossSales,
            discounts: totalDiscountValue,
            deliveryFees: totalDeliveryFees,
            growthPct: realGrowthPct,
          }}
          chartData={[
            { id: 'dine-in', label: 'صالة وطاولات', value: dineInRevenue, ordersCount: dineInOrders.length, amount: dineInRevenue },
            { id: 'takeaway', label: 'استلام', value: takeawayRevenue, ordersCount: takeawayOrders.length, amount: takeawayRevenue },
            { id: 'delivery', label: 'توصيل', value: deliveryRevenue, ordersCount: deliveryOrders.length, amount: deliveryRevenue },
          ].filter((row) => row.ordersCount > 0)}
          chartDirection="rtl"
          tableRows={[
            { id: 'dine-in', label: 'صالة وطاولات', sales: dineInRevenue, ordersCount: dineInOrders.length, amount: dineInRevenue },
            { id: 'takeaway', label: 'استلام', sales: takeawayRevenue, ordersCount: takeawayOrders.length, amount: takeawayRevenue },
            { id: 'delivery', label: 'توصيل', sales: deliveryRevenue, ordersCount: deliveryOrders.length, amount: deliveryRevenue },
          ].filter((row) => row.ordersCount > 0)}
          categoriesRows={categoryAnalytics.map((cat) => ({
            id: cat.id,
            label: cat.name,
            sales: cat.revenue,
            ordersCount: cat.soldQty,
            amount: cat.profit,
            note: `تكلفة ${formatCurrency(cat.cogs, currency, dialect)} · ${cat.foodCostPct.toFixed(1)}%`,
          }))}
          taxRows={[
            { id: 'gross', label: 'إجمالي المبيعات قبل الخصم والضريبة', amount: grossSales },
            { id: 'discounts', label: 'إجمالي الخصومات الممنوحة', amount: -totalDiscountValue },
            { id: 'net', label: 'صافي المبيعات الخاضعة للضريبة', amount: netSales },
            { id: 'tax', label: 'ضريبة القيمة المضافة المحصلة (VAT 14%)', amount: totalTaxCollected },
            { id: 'delivery', label: 'إجمالي رسوم توصيل الدليفري', amount: totalDeliveryFees },
            { id: 'total', label: 'الإجمالي الشامل المحصل', amount: totalGrossWithTaxAndDelivery },
          ]}
          paymentsRows={[
            { id: 'cash', label: 'النقدية بالدرج (كاش)', amount: cashSalesTotal },
            { id: 'card', label: 'بطاقات بنكية وفيزا', amount: cardSalesTotal },
            { id: 'instapay', label: 'إنستا باي ومحافظ إلكترونية', amount: instapaySalesTotal },
            { id: 'credit', label: 'مبيعات آجلة على الحساب (ذمم)', amount: creditDueTotal },
          ]}
          productRows={starProducts.map((item) => ({
            id: item.product.id,
            label: item.product.nameEg || item.product.nameAr,
            sales: item.totalProfitGenerated,
            ordersCount: item.soldQty,
            amount: item.totalProfitGenerated,
            note: `${item.product.unit} · هامش ${item.profitMarginPct}%`,
          }))}
          slowProductRows={slowProducts.map((item) => ({
            id: item.product.id,
            label: item.product.nameEg || item.product.nameAr,
            sales: 0,
            ordersCount: item.soldQty,
            amount: item.profitMarginPct,
            note: `الرصيد بالمخزن ${item.product.stock}`,
          }))}
          cashierRows={cashierStats.map((cs) => ({
            id: cs.name,
            label: cs.name,
            sales: cs.totalSales,
            ordersCount: cs.ordersCount,
            amount: cs.totalDiscounts,
            note: `إلغاء ${cs.voidsCount} · ${formatCurrency(cs.voidsValue, currency, dialect)} · إعادة طباعة ${cs.reprintsCount}`,
          }))}
          cancellationRows={[
            ...refundedOrders.map((ord) => ({
              id: ord.id,
              label: `#${ord.orderNumber} · ${ord.refundReason || 'مرتجع فاتورة'}`,
              sales: ord.total,
              ordersCount: 1,
              amount: ord.total,
              note: ord.cashierName,
            })),
            ...voidAuditEntries.map((log) => ({
              id: log.id,
              label: log.title || log.description || log.orderNumber || 'حركة إلغاء',
              sales: log.amountImpact || 0,
              ordersCount: 1,
              amount: log.amountImpact || 0,
              note: `${log.cashierName} · ${log.reason || 'بدون سبب'}`,
            })),
            {
              id: 'summary',
              label: 'إجمالي الملغي',
              sales: totalCancelledMoneyValue,
              ordersCount: totalCancellationEventsCount,
              amount: totalCancelledMoneyValue,
              note: `معدل ${cancellationRatePct.toFixed(1)}% · حد الإنذار ${voidOrdersThreshold} · خصومات ${discountRatePct.toFixed(1)}% (حد ${discountPctThreshold}%)`,
            },
          ]}
          discountRows={[
            ...discountedOrders.map((ord) => ({
              id: ord.id,
              label: `#${ord.orderNumber}`,
              sales: ord.subtotal,
              ordersCount: 1,
              amount: ord.discountAmount,
              note: `${ord.cashierName} · ${ord.customerName || 'موافقة المدير (PIN)'}`,
            })),
            ...discountAuditEntries.map((log) => ({
              id: log.id,
              label: log.title || log.description || 'خصم من السجل الرقابي',
              sales: log.amountImpact || 0,
              ordersCount: 1,
              amount: log.amountImpact || 0,
              note: log.cashierName,
            })),
          ]}
          varianceRows={[
            ...inventoryVarianceItems.map((v) => ({
              id: v.id,
              label: v.item,
              sales: v.unitCost,
              ordersCount: v.actualQty,
              amount: Math.max(0, v.actualQty - v.theoreticalQty) * v.unitCost,
              note: `نظري ${v.theoreticalQty} ${v.unit} · سبب: ${v.reason}`,
            })),
            { id: 'waste', label: 'هالك بعد التحضير', amount: totalWasteCostValue, note: 'خصم نهائي من المخزون' },
            { id: 'return', label: 'مرتجع سليم للمخزن', amount: totalReturnToStockValue, note: 'إلغاء قبل التحضير' },
          ]}
          driverRows={driverSettlements.map((drv) => ({
            id: drv.driverName,
            label: drv.driverName,
            sales: drv.ordersRevenue,
            ordersCount: drv.ordersCount,
            amount: drv.cashToCollect,
            note: `رسوم توصيل ${formatCurrency(drv.deliveryFeesTotal, currency, dialect)}`,
          }))}
          zReportRows={scopedZReports.map((rep) => ({
            id: rep.id,
            label: `${rep.shiftNumber} · ${rep.cashierName} · ${rep.date}`,
            sales: rep.totalShiftSales,
            ordersCount: rep.ordersCount,
            amount: rep.difference,
            note: `متوقع ${formatCurrency(rep.expectedCash, currency, dialect)} · فعلي ${formatCurrency(rep.actualCashCounted, currency, dialect)}`,
          }))}
          auditRows={scopedAuditLogs.map((log) => ({
            id: log.id,
            label: log.title || log.description || log.actionType,
            sales: log.amountImpact || 0,
            ordersCount: 1,
            amount: log.amountImpact || 0,
            note: `${log.timestamp} · ${log.cashierName} · ${log.reason || '—'}`,
          }))}
          recentInvoices={filteredOrders.slice(0, 50).map((invoice) => ({
            id: invoice.id,
            orderNumber: invoice.orderNumber,
            timestamp: invoice.timestamp,
            cashierName: invoice.cashierName,
            channelLabel:
              invoice.orderType === 'dine_in'
                ? 'صالة'
                : invoice.orderType === 'delivery'
                ? 'دليفري'
                : 'تيك أواي',
            paymentMethod: invoice.paymentMethod,
            total: invoice.total,
            status: invoice.status,
            hasUnknownCost: hasUnknownOrderCost(invoice),
          }))}
          invoiceTotalCount={filteredOrders.length}
          canInspectInvoice={true}
          canDeleteInvoice={canUserDeleteInvoice(userRole) && Boolean(onDeleteInvoice)}
          periodStart={(() => {
            const start = new Date();
            start.setHours(0, 0, 0, 0);
            if (periodFilter === 'yesterday') start.setDate(start.getDate() - 1);
            if (periodFilter === 'week') {
              const daysSinceSaturday = (start.getDay() + 1) % 7;
              start.setDate(start.getDate() - daysSinceSaturday);
            }
            if (periodFilter === 'month') start.setDate(1);
            return start.toISOString().slice(0, 10);
          })()}
          periodEnd={new Date().toISOString().slice(0, 10)}
          periodValue={periodFilter}
          periodOptions={[
            { value: 'today', label: 'اليوم' },
            { value: 'yesterday', label: 'الأمس' },
            { value: 'week', label: 'هذا الأسبوع' },
            { value: 'month', label: 'هذا الشهر' },
          ]}
          onPeriodSelect={(value) =>
            setPeriodFilter(value as 'today' | 'yesterday' | 'week' | 'month')
          }
          channelValue={channelFilter}
          channelOptions={[
            { value: 'all', label: 'كل قنوات البيع (شامل)' },
            ...(showDineIn ? [{ value: 'dine_in', label: 'الصالة والطاولات (Dine-In)' }] : []),
            { value: 'takeaway', label: 'التيك أواي السريع (Takeaway)' },
            { value: 'delivery', label: 'الدليفري والتوصيل (Delivery)' },
          ]}
          onChannelChange={(value) =>
            setChannelFilter(value as 'all' | 'dine_in' | 'takeaway' | 'delivery')
          }
          paymentValue={paymentFilter}
          paymentOptions={[
            { value: 'all', label: 'كل طرق الدفع' },
            { value: 'cash', label: 'كاش فقط' },
            { value: 'card', label: 'فيزا / ماستر كارد' },
            { value: 'instapay', label: 'إنستا باي ومحافظ' },
            { value: 'credit', label: 'مبيعات آجلة (ذمم)' },
          ]}
          onPaymentChange={(value) =>
            setPaymentFilter(value as 'all' | 'cash' | 'card' | 'instapay' | 'credit')
          }
          branchValue={branchScope}
          branchOptions={
            branches.length > 1
              ? [
                  { value: 'current_branch', label: `الفرع الحالي (${activeBranch?.name || 'الرئيسي'})` },
                  { value: 'all_branches', label: `كل الفروع (${branches.length})` },
                ]
              : undefined
          }
          onBranchChange={(value) =>
            setBranchScope(value as 'current_branch' | 'all_branches')
          }
          tabs={newReportsTabs}
          activeTab={activeReportSubTab}
          onTabChange={(id) =>
            setActiveReportSubTab(
              id as
                | 'Enterprise_channels'
                | 'Enterprise_variance'
                | 'five_receipts'
                | 'forensic_rates'
                | 'z_reports'
                | 'audit_log'
                | 'pnl'
                | 'menu_engineering'
                | 'general_ledger'
                | 'trial_balance'
                | 'balance_sheet'
                | 'einvoice_queue'
                | 'advanced_analytics'
            )
          }
          formatMoney={(amount) => formatCurrency(amount, currency, dialect)}
          onExport={exportToExcel}
          onPrint={() => window.print()}
          onInspectInvoice={(id) => {
            const found = filteredOrders.find((invoice) => invoice.id === id);
            if (found) setSelectedInvoice(found);
          }}
          onDeleteInvoice={(id) => onDeleteInvoice?.(id)}
          exportDisabled={filteredOrders.length === 0}
        >
          {activeReportSubTab === 'pnl' && userRole !== 'cashier' ? (
            <div className="space-y-4">
              <ExecutiveFinancialCharts
                orders={scopedOrders}
                expenses={scopedExpenses}
                products={products}
                currency={currency}
                dialect={dialect}
              />
              <p className="text-xs text-muted-foreground">
                صافي التشغيل {formatCurrency(netOperatingProfit, currency, dialect)} · مجمل الربح{' '}
                {formatCurrency(grossProfit, currency, dialect)} · خسارة هالك{' '}
                {formatCurrency(wastageLossCost, currency, dialect)} · المعدل بعد الهالك{' '}
                {formatCurrency(netProfitAfterWastage, currency, dialect)}
              </p>
            </div>
          ) : null}
          {(activeReportSubTab === 'general_ledger' ||
            activeReportSubTab === 'trial_balance' ||
            activeReportSubTab === 'balance_sheet') &&
          userRole !== 'cashier' ? (
            <GeneralLedgerView
              key={activeReportSubTab}
              businessType={businessType}
              salonGenderMode={salonGenderMode}
              orders={orders}
              expenses={expenses}
              products={products}
              zReports={zReports}
              activeBranch={activeBranch}
              branches={branches}
              currency={currency}
              dialect={dialect}
              initialSubView={
                activeReportSubTab === 'trial_balance'
                  ? 'trial_balance'
                  : activeReportSubTab === 'balance_sheet'
                  ? 'balance_sheet'
                  : 'journal'
              }
            />
          ) : null}
          {activeReportSubTab === 'einvoice_queue' && userRole !== 'cashier' ? (
            <EInvoiceQueueView
              businessType={businessType}
              salonGenderMode={salonGenderMode}
              orders={orders}
              receiptSettings={receiptSettings}
              currency={currency}
              dialect={dialect}
            />
          ) : null}
          {activeReportSubTab === 'advanced_analytics' && userRole !== 'cashier' ? (
            <AdvancedAnalyticsPanel
              orders={orders}
              products={products}
              recipes={recipes}
              auditLogs={auditLogs}
              zReports={zReports}
              branchId={branchScope === 'all_branches' ? undefined : activeBranch?.id}
              branchName={branchScope === 'all_branches' ? undefined : activeBranch?.name}
              currency={currency}
              dialect={dialect}
            />
          ) : null}
        </ReportsPanel>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      {/* LIVE SYNC BAR FOR MOBILE & OWNER REPORTING */}
      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] dark:bg-[#0D131D] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              isCloudConnected ? 'bg-[var(--md-sys-color-primary)]' : 'bg-[var(--hesba-warn)]'
            }`}
          />
          <span className="font-bold">
            {isCloudConnected
              ? 'تقارير سحابية لحظية مُفعّلة — أي فاتورة أو تقرير Z من الكاشير يسمع هنا فوراً'
              : 'وضع محلي أوفلاين — اربط حساب Google لعرض تقارير الكاشير لحظياً على موبايلك'}
          </span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#1B1E22] border border-white/10 font-mono tabular-nums text-[11px] text-slate-200" dir="ltr">
            {storeCloudCode}
          </span>
          {pendingOutboxCount > 0 && (
            <span className="text-[var(--hesba-warn)] font-bold text-[11px] font-mono tabular-nums">
              · {pendingOutboxCount} حركة بانتظار المزامنة
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {lastCloudSyncIso && (
            <span className="text-[11px] text-slate-300 hidden sm:inline font-mono tabular-nums">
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
              className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              <span>تحديث التقارير</span>
            </button>
          ) : (
            onOpenCloudModal && (
              <button
                type="button"
                onClick={onOpenCloudModal}
                className="px-3.5 py-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-bold text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
              >
                ربط البث اللحظي
              </button>
            )
          )}
        </div>
      </div>

      {/* ROW 1: EXECUTIVE INTERACTIVE FILTER BAR */}
      <div className="md3-card p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
            <Filter className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
            <span>نطاق التقرير</span>
          </span>

          {/* Period Selector */}
          <div className="md3-segmented">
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
                className={`whitespace-nowrap shrink-0 cursor-pointer ${
                  periodFilter === p.id ? 'is-active' : ''
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Order Channel Filter */}
          {!isGym && (
            <select
              aria-label="فلتر قنوات البيع"
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value as any)}
              className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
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
            aria-label="فلتر طرق الدفع"
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value as any)}
            className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
          >
            <option value="all">كل طرق الدفع</option>
            <option value="cash">كاش فقط</option>
            <option value="card">فيزا / ماستر كارد</option>
            <option value="instapay">إنستا باي ومحافظ</option>
            <option value="credit">مبيعات آجلة (ذمم)</option>
          </select>

          {/* Branch Scope Selector */}
          {branches.length > 1 && (
            <select
              aria-label="نطاق الفروع"
              value={branchScope}
              onChange={(e) => setBranchScope(e.target.value as 'current_branch' | 'all_branches')}
              className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
            >
              <option value="current_branch">
                الفرع الحالي ({activeBranchName || 'الرئيسي'})
              </option>
              <option value="all_branches">كل الفروع ({branches.length})</option>
            </select>
          )}
        </div>

        {/* Actions: Export Excel, Print */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={exportToExcel}
            className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] px-4 py-2 text-xs font-bold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            <span>تصدير Excel</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-1.5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-4 py-2 text-xs font-bold text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
            <span>طباعة</span>
          </button>
        </div>
      </div>

      {/* ROW 2: 8 EXECUTIVE ANALYTICS & FORENSIC SUB-TABS */}
      <div className="md3-card p-1.5 flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap md:flex-wrap">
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
            label: `إغلاق الورديات (${scopedZReports.length})`,
            icon: Calculator,
          },
          {
            id: 'audit_log',
            label: `السجل الرقابي (${scopedAuditLogs.length})`,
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
          {
            id: 'general_ledger',
            label: 'دفتر الأستاذ والقيد المزدوج',
            icon: BookOpen,
          },
          {
            id: 'trial_balance',
            label: 'ميزان المراجعة',
            icon: Scale,
          },
          {
            id: 'balance_sheet',
            label: 'المركز المالي والميزانية',
            icon: Landmark,
          },
          {
            id: 'einvoice_queue',
            label: 'الفوترة الإلكترونية (ZATCA / ETA)',
            icon: FileCheck2,
          },
          {
            id: 'advanced_analytics',
            label: 'تحليلات المخاطر والنفاد والريسبي',
            icon: ShieldAlert,
          },
        ]
          .filter(
            (tab) =>
              userRole !== 'cashier' ||
              (tab.id !== 'pnl' &&
                tab.id !== 'menu_engineering' &&
                tab.id !== 'general_ledger' &&
                tab.id !== 'trial_balance' &&
                tab.id !== 'balance_sheet' &&
                tab.id !== 'einvoice_queue' &&
                tab.id !== 'advanced_analytics')
          )
          .map((tab) => {
            const Icon = tab.icon;
            const active = activeReportSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveReportSubTab(tab.id as any)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)]'
                    : 'text-[var(--md-sys-color-on-surface-variant)] hover:bg-[var(--md-sys-color-surface-container)] hover:text-[var(--md-sys-color-on-surface)]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[var(--md-sys-color-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)]'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
      </div>

      {/* ROW 2.5: EXECUTIVE CARBON KPI LEDGER STRIP FOR REPORTS */}
      <Md3KpiGrid columnsClass="grid-cols-2 md:grid-cols-5">
        <MetricCell
          label="صافي المبيعات"
          value={formatCurrency(netSales, currency, dialect)}
          footnote={
            <span className="font-mono tabular-nums">{filteredOrders.length} فاتورة مسجلة</span>
          }
        />

        {userRole !== 'cashier' && (
          <MetricCell
            label="تكلفة البضاعة المباعة"
            value={formatCurrency(estimatedCogs, currency, dialect)}
            tone="danger"
            footnote={
              <span className="font-mono tabular-nums text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                {netSales > 0 ? ((estimatedCogs / netSales) * 100).toFixed(1) : '0.0'}% من الإيراد
              </span>
            }
          />
        )}

        <MetricCell
          label="المصروفات التشغيلية"
          value={formatCurrency(totalExpenses, currency, dialect)}
          tone="warning"
          footnote="سندات صرف وخزينة"
        />

        {userRole !== 'cashier' && (
          <MetricCell
            label="صافي أرباح التشغيل"
            value={formatCurrency(netOperatingProfit, currency, dialect)}
            tone="obsidian"
            footnote={
              <span className="font-mono tabular-nums text-[var(--md-sys-color-on-primary-container)]">
                هامش: {netSales > 0 ? ((netOperatingProfit / netSales) * 100).toFixed(1) : '0.0'}%
              </span>
            }
          />
        )}

        <div className="col-span-2 md:col-span-1">
          <MetricCell
            label="ضريبة القيمة المضافة المحصلة"
            value={formatCurrency(totalTaxCollected, currency, dialect)}
            footnote="ضريبة محصلة فعلياً من الفواتير"
          />
        </div>
      </Md3KpiGrid>

      {unknownCostOrdersCount > 0 && (
        <div
          role="status"
          className="p-3.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-amber-950 dark:text-amber-200 text-xs flex items-start gap-2.5"
        >
          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <span className="font-extrabold">تنبيه دقة هامش الربح: </span>
            يوجد{' '}
            <span className="font-mono font-extrabold tabular-nums">{unknownCostOrdersCount}</span>{' '}
            فواتير مكتملة تحتوي على بنود خدمة أو أصناف بدون تكلفة مسجلة (تكلفة تقديرية/صفر)، لذا قد يظهر هامش التشغيل أعلى من الفعلي.
          </p>
        </div>
      )}

      {/* Email Dispatched Toast */}
      {emailSentToast && (
        <div className="p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[#0D1512] text-xs font-bold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[#0D1512] shrink-0" />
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
          <div className="md3-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
              <div>
                <p className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 m-0">
                  <Layers className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                  <span>
                    {isGym
                      ? 'تحليل إيرادات الجيم حسب القطاعات (باقات العضوية / التدريب الشخصي PT / المكملات)'
                      : isElectrical
                      ? 'تحليل المبيعات حسب القنوات (مبيعات المعرض / توريدات المواقع / الكابلات والعدد)'
                      : isBookstore
                      ? 'تحليل المبيعات حسب القنوات (الكتب والقرطاسية / مركز التصوير والطباعة / التوصيل)'
                      : 'تحليل المبيعات حسب قنوات التشغيل (الصالة / التيك أواي / الدليفري)'}
                  </span>
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  {isGym
                    ? 'مقارنة إيرادات اشتراكات العضوية مقابل جلسات التدريب الشخصي PT ومبيعات البروتين بار'
                    : 'مقارنة أداء قنوات البيع من حيث عدد الفواتير، متوسط الفاتورة، ونسبة المساهمة'}
                </p>
              </div>
              <StatusIndicator
                tone="success"
                label={
                  realGrowthPct !== null
                    ? `معدل النمو مقارنة بأمس: ${realGrowthPct >= 0 ? '+' : ''}${realGrowthPct.toFixed(1)}%`
                    : `${completedOrders.length} فاتورة فعلية في النطاق المحدد`
                }
              />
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
                      ringColor: 'var(--md-sys-color-primary)',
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
                      ringColor: 'var(--md-sys-color-primary)',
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
                    className="md3-card-interactive bg-[var(--md-sys-color-surface-container-low)] p-5 space-y-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-1.5 font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm">
                          <Icon className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] shrink-0" />
                          <span>{ch.title}</span>
                        </div>
                        <div className="text-2xl font-extrabold font-mono text-[var(--md-sys-color-on-surface)] tracking-tight tabular-nums">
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
                            stroke="var(--md-sys-color-outline-variant)"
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
                          <span className="text-xs font-extrabold font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                            {safePct.toFixed(0)}%
                          </span>
                          <span className="text-[10px] font-medium text-[var(--md-sys-color-on-surface-variant)]">
                            الحصة
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--md-sys-color-outline-variant)] text-[11px]">
                      <div>
                        <span className="text-[var(--md-sys-color-on-surface-variant)] block">عدد الطلبات</span>
                        <strong className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {ch.ordersCount} طلب
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--md-sys-color-on-surface-variant)] block">متوسط الفاتورة</span>
                        <strong className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {avgOrder.toFixed(0)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--md-sys-color-on-surface-variant)] block">نسبة المساهمة</span>
                        <strong className="font-mono text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                          {ch.sharePct.toFixed(1)}%
                        </strong>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 2. Sales & Cost % by Category Table (MD3 Data Table) */}
          <Md3DataTableShell
            title={
              !isGym && !isElectrical && !isBookstore && !isFashion && !isPerfumery
                ? 'أداء الأقسام ونسبة تكلفة الخامات'
                : 'أداء الأقسام ونسبة التكلفة المباشرة'
            }
            meta={`${categoryAnalytics.length} أقسام`}
            density={tableDensity}
            onToggleDensity={() =>
              setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
            }
          >
            <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
              <thead>
                <tr>
                  <th>القسم الرئيسي</th>
                  <th>الكمية المباعة</th>
                  <th>إجمالي المبيعات</th>
                  <th>تكلفة الخامات</th>
                  <th>نسبة التكلفة</th>
                  <th>مجمل الربح الصافي</th>
                </tr>
              </thead>
              <tbody>
                {categoryAnalytics.map((cat) => (
                  <tr key={cat.id}>
                    <td className="font-bold text-[var(--md-sys-color-on-surface)]">{cat.name}</td>
                    <td className="font-mono font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {cat.soldQty} وحدة
                    </td>
                    <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                      {formatCurrency(cat.revenue, currency, dialect)}
                    </td>
                    <td className="font-mono font-semibold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                      {formatCurrency(cat.cogs, currency, dialect)}
                    </td>
                    <td className="font-mono font-bold tabular-nums">
                      <span
                        className={
                          cat.foodCostPct > 45 ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]' : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                        }
                      >
                        {cat.foodCostPct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="font-mono font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                      +{formatCurrency(cat.profit, currency, dialect)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Md3DataTableShell>

          {/* 3. Official VAT Tax & Payment Methods Reconciliation Table */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Tax / VAT Table */}
            <div className="md3-card p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
                <p className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 m-0">
                  <Receipt className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                  <span>التقرير الضريبي الرسمي (VAT 14%)</span>
                </p>
                <StatusIndicator tone="warning" label="جاهز للإقرار الضريبي" />
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">إجمالي المبيعات قبل الخصم والضريبة</span>
                  <strong className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                    {formatCurrency(grossSales, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">إجمالي الخصومات الممنوحة (−)</span>
                  <strong className="font-mono text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                    -{formatCurrency(totalDiscountValue, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">صافي المبيعات الخاضعة للضريبة</span>
                  <strong className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                    {formatCurrency(netSales, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-3 rounded-2xl bg-[var(--md-sys-color-secondary-container)]/70 dark:bg-[var(--md-sys-color-secondary-container)]/30 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60">
                  <span className="text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] font-bold">
                    ضريبة القيمة المضافة المحصلة (VAT 14%)
                  </span>
                  <strong className="font-mono font-bold text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--hesba-warn)] tabular-nums">
                    {formatCurrency(totalTaxCollected, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)]">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] font-semibold">إجمالي رسوم توصيل الدليفري</span>
                  <strong className="font-mono text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] tabular-nums">
                    {formatCurrency(totalDeliveryFees, currency, dialect)}
                  </strong>
                </div>
                <div className="flex justify-between p-3.5 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-sm">
                  <span className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-extrabold">الإجمالي الشامل المحصل</span>
                  <strong className="font-mono font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                    {formatCurrency(totalGrossWithTaxAndDelivery, currency, dialect)}
                  </strong>
                </div>
              </div>
            </div>

            {/* Payment Methods Breakdown Table */}
            <div className="md3-card p-5 space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
                <p className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 m-0">
                  <Calculator className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />
                  <span>تقرير طرق التحصيل والمدفوعات</span>
                </p>
              </div>

              <div className="space-y-2.5 text-xs">
                {[
                  {
                    label: 'النقدية بالدرج (كاش)',
                    amount: cashSalesTotal,
                    icon: Banknote,
                    iconColor: 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]',
                    amountColor: 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]',
                  },
                  {
                    label: 'بطاقات بنكية وفيزا',
                    amount: cardSalesTotal,
                    icon: CreditCard,
                    iconColor: 'text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]',
                    amountColor: 'text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]',
                  },
                  {
                    label: 'إنستا باي ومحافظ إلكترونية',
                    amount: instapaySalesTotal,
                    icon: Smartphone,
                    iconColor: 'text-[var(--md-sys-color-on-surface-variant)]',
                    amountColor: 'text-[var(--md-sys-color-on-surface)]',
                  },
                  {
                    label: 'مبيعات آجلة على الحساب (ذمم)',
                    amount: creditDueTotal,
                    icon: BookOpen,
                    iconColor: 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]',
                    amountColor: 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]',
                  },
                ].map((pm, idx) => {
                  const totalPayments = Math.max(
                    1,
                    sumMoney([cashSalesTotal, cardSalesTotal, instapaySalesTotal, creditDueTotal])
                  );
                  const pct = (pm.amount / totalPayments) * 100;
                  const PmIcon = pm.icon;
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-between"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="h-9 w-9 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-center shrink-0">
                          <PmIcon className={`h-4 w-4 shrink-0 ${pm.iconColor}`} />
                        </div>
                        <div>
                          <div className="font-bold text-[var(--md-sys-color-on-surface)]">{pm.label}</div>
                          <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono mt-0.5 tabular-nums">
                            نسبة التحصيل: {pct.toFixed(1)}%
                          </div>
                        </div>
                      </div>
                      <div className={`font-mono font-extrabold text-sm tabular-nums ${pm.amountColor}`}>
                        {formatCurrency(pm.amount, currency, dialect)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {filteredOrders.length === 0 ? (
            <EmptyStateView
              icon={<Receipt className="h-5 w-5" />}
              title="لا توجد فواتير مطابقة"
              description="لا توجد فواتير مطابقة للفلتر الحالي."
            />
          ) : (
            <Md3DataTableShell
              title={`سجل الفواتير الصادرة (${filteredOrders.length})`}
              meta={
                canUserDeleteInvoice(userRole)
                  ? 'صلاحية المالك: فحص وحذف الفواتير متاح'
                  : 'صلاحية الكاشير: عرض مبيعاتك فقط'
              }
              density={tableDensity}
              onToggleDensity={() =>
                setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
              }
            >
              <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                <thead>
                  <tr>
                    <th>رقم الفاتورة</th>
                    <th>الوقت</th>
                    <th>الكاشير</th>
                    <th>القناة</th>
                    <th>طريقة الدفع</th>
                    <th>الإجمالي</th>
                    <th className="text-center">إجراء</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.slice(0, 50).map((invoice) => (
                    <tr
                      key={invoice.id}
                      onClick={() => setSelectedInvoice(invoice)}
                      className="cursor-pointer"
                    >
                      <td className="font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface)]">
                        {invoice.orderNumber}
                      </td>
                      <td className="text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">{invoice.timestamp}</td>
                      <td className="font-semibold text-[var(--md-sys-color-on-surface)]">{invoice.cashierName}</td>
                      <td>
                        {invoice.orderType === 'dine_in'
                          ? 'صالة'
                          : invoice.orderType === 'delivery'
                          ? 'دليفري'
                          : 'تيك أواي'}
                      </td>
                      <td className="font-mono text-[var(--md-sys-color-on-surface-variant)]">{invoice.paymentMethod}</td>
                      <td className="font-mono font-bold tabular-nums text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                        {formatCurrency(invoice.total, currency, dialect)}
                      </td>
                      <td className="text-center" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoice(invoice)}
                            className="px-3 py-1 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            فحص
                          </button>
                          {canUserDeleteInvoice(userRole) && onDeleteInvoice && (
                            <button
                              type="button"
                              onClick={() => onDeleteInvoice(invoice.id)}
                              className="px-3 py-1 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 hover:bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] hover:text-white border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-[11px] font-bold transition whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              حذف
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}
        </div>
      )}

      {/* =====================================================================
          SUB-TAB B: INVENTORY VARIANCE, WASTE VS RETURN & DRIVERS
         ===================================================================== */}
      {activeReportSubTab === 'Enterprise_variance' && (
        <div className="space-y-5">
          {/* 1. Inventory Variance Report */}
          {inventoryVarianceItems.length === 0 ? (
            <EmptyStateView
              icon={<Scale className="h-5 w-5" />}
              title="لا توجد بيانات انحراف معياري مسجلة حتى الآن"
              description="يتم احتساب الانحراف تلقائياً بعد تسجيل فواتير بيع وجرد مخزون."
            />
          ) : (
            <Md3DataTableShell
              title="تقرير الانحراف المعياري للمخزون والريسبي"
              meta={`انحراف الخامات: -${inventoryVarianceItems
                .reduce(
                  (s, v) => s + Math.max(0, v.actualQty - v.theoreticalQty) * v.unitCost,
                  0
                )
                .toFixed(0)} ج.م`}
              density={tableDensity}
              onToggleDensity={() =>
                setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
              }
            >
              <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                <thead>
                  <tr>
                    <th>الخامة / المكون الأساسي</th>
                    <th>الاستهلاك النظري</th>
                    <th>الاستهلاك الفعلي (الجرد)</th>
                    <th>كمية الانحراف</th>
                    <th>قيمة العجز</th>
                    <th>التشخيص التلقائي للسبب</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryVarianceItems.map((v) => {
                    const diffQty = v.actualQty - v.theoreticalQty;
                    const diffCost = diffQty * v.unitCost;
                    const diffPct =
                      v.theoreticalQty > 0 ? (diffQty / v.theoreticalQty) * 100 : 0;
                    return (
                      <tr key={v.id}>
                        <td className="font-bold text-[var(--md-sys-color-on-surface)]">{v.item}</td>
                        <td className="font-mono font-semibold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                          {v.theoreticalQty} {v.unit}
                        </td>
                        <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {v.actualQty} {v.unit}
                        </td>
                        <td className="font-mono font-bold tabular-nums">
                          {diffQty <= 0.01 ? (
                            <StatusIndicator tone="success" label="0.00 (مطابق)" />
                          ) : (
                            <span className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">
                              +{diffQty.toFixed(2)} {v.unit} ({diffPct.toFixed(1)}%)
                            </span>
                          )}
                        </td>
                        <td className="font-mono font-bold tabular-nums">
                          {diffCost <= 1 ? (
                            <span className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">0 ج.م</span>
                          ) : (
                            <span className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">-{diffCost.toFixed(0)} ج.م</span>
                          )}
                        </td>
                        <td className="text-[var(--md-sys-color-on-surface-variant)]">{v.reason}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}

          {/* 2. Waste vs Return to Stock + Delivery Drivers Settlement */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Waste vs Return to Stock */}
            <div className="md3-card p-5 space-y-4">
              <div className="pb-2.5 border-b border-[var(--md-sys-color-outline-variant)]">
                <p className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] m-0">
                  تحليل المرتجعات: هالك فعلي مقابل مرتجع سليم للمخزن
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  يفصل بين الأصناف التي تلفت بعد دخولها التحضير وبين الأصناف التي أُلغيت وعادت للمخزن
                </p>
              </div>

              <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-2">
                <MetricCell
                  label="هالك بعد التحضير"
                  value={formatCurrency(totalWasteCostValue, currency, dialect)}
                  footnote="تم خصمه نهائياً من المخزون ولا يعود للرف"
                  tone="danger"
                  icon={<Flame className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]" />}
                />
                <MetricCell
                  label="مرتجع سليم للمخزن"
                  value={formatCurrency(totalReturnToStockValue, currency, dialect)}
                  footnote="إلغاء قبل التحضير — تمت إعادته لرصيد المخزن"
                  tone="success"
                  icon={<RefreshCw className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
                />
              </Md3KpiGrid>
            </div>

            {/* Delivery Drivers Financial Settlement OR PT Trainers Commission Settlement */}
            {!isGym && driverSettlements.length === 0 ? (
              <div className="md3-card p-5">
                <EmptyStateView
                  icon={<Bike className="h-5 w-5" />}
                  title="لا توجد طلبات توصيل مسجلة"
                  description="لا توجد طلبات توصيل (دليفري) مسجلة في هذه الفترة حتى الآن."
                />
              </div>
            ) : (
              <Md3DataTableShell
                title={
                  isGym
                    ? 'تقرير عمولات كباتن التدريب الشخصي (PT)'
                    : 'تقرير تصفية عهدة الطيارين والمناديب'
                }
                meta={isGym ? '3 كباتن' : `${driverSettlements.length} مندوب`}
                density={tableDensity}
                onToggleDensity={() =>
                  setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
                }
              >
                <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                  <thead>
                    <tr>
                      <th>{isGym ? 'اسم الكابتن المدرب' : 'اسم الطيار (الكابتن)'}</th>
                      <th>{isGym ? 'باقات وحصص PT' : 'عدد الطلبات'}</th>
                      <th>{isGym ? 'عمولة الكابتن (30%)' : 'رسوم التوصيل'}</th>
                      <th>{isGym ? 'صافي إيراد الجيم' : 'المطلوب توريده للخزينة'}</th>
                    </tr>
                  </thead>
                  <tbody>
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
                      <tr key={idx}>
                        <td className="font-bold text-[var(--md-sys-color-on-surface)]">{drv.driverName}</td>
                        <td className="font-mono font-semibold tabular-nums">
                          {drv.ordersCount} {isGym ? 'مشترك' : 'أوردر'}
                        </td>
                        <td className="font-mono text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] font-bold tabular-nums">
                          {drv.deliveryFeesTotal} ج.م
                        </td>
                        <td className="font-mono font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                          {drv.cashToCollect} ج.م
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Md3DataTableShell>
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 0: THE 5 RECEIPTS & OWNER EMAIL */}
      {activeReportSubTab === 'five_receipts' && (
        <div className="md3-card p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 flex items-center justify-center text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] shrink-0">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)] m-0">
                  الإشعارات الرقابية المرسلة لبريد الإدارة العامة
                </p>
                <span className="text-xs font-mono text-[var(--md-sys-color-on-surface-variant)]">{ownerEmail}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={() => handleDispatchAlertEmail(false)}
                className="flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] disabled:opacity-60 text-white font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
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
                className="flex items-center gap-1.5 h-9 px-4 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedReport ? 'تم النسخ' : 'نسخ التقرير'}
              </button>
            </div>
          </div>

          {/* Compact Settings Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-[var(--md-sys-color-surface-container-low)] p-4 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">البريد الإلكتروني للإدارة</label>
              <input
                type="email"
                dir="ltr"
                value={ownerEmail}
                onChange={(e) => handleSaveEmail(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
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
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
            <div>
              <label className="block text-[var(--md-sys-color-on-surface)] font-bold mb-1">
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
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>
          </div>

          {/* Visual Receipts Grid */}
          {flaggedReceipts.length === 0 ? (
            <EmptyStateView
              icon={<Receipt className="h-5 w-5" />}
              title="سجل الرقابة نظيف تماماً"
              description="لا توجد فواتير ملغاة أو بخصومات استثنائية في هذه الوردية حتى الآن."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              {flaggedReceipts.map((bon, idx) => {
                const isRefund = bon.status === 'refunded';
                return (
                  <div
                    key={bon.id}
                    className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] p-3.5 border border-[var(--md-sys-color-outline-variant)] flex flex-col justify-between text-[11px]"
                  >
                    <div>
                      <div className="flex items-center justify-between border-b border-dashed border-[var(--md-sys-color-outline-variant)] pb-2 mb-2">
                        <span className="font-extrabold text-xs text-[var(--md-sys-color-on-surface)]">
                          بون {idx + 1}
                        </span>
                        <span className="font-mono font-bold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                          #{bon.orderNumber}
                        </span>
                      </div>

                      <div className="space-y-0.5 text-[11px] text-[var(--md-sys-color-on-surface-variant)] border-b border-dashed border-[var(--md-sys-color-outline-variant)] pb-2 mb-2">
                        <div className="flex justify-between">
                          <span>الوقت:</span>
                          <strong className="text-[var(--md-sys-color-on-surface)] font-mono tabular-nums">{bon.timestamp}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>الكاشير:</span>
                          <strong className="text-[var(--md-sys-color-on-surface)]">{bon.cashierName}</strong>
                        </div>
                      </div>

                      <div className="space-y-1.5 mb-3">
                        {bon.items.map((it, iIdx) => (
                          <div
                            key={iIdx}
                            className="bg-[var(--md-sys-color-surface-container-lowest)] rounded-xl p-2 border border-[var(--md-sys-color-outline-variant)]"
                          >
                            <div className="flex justify-between font-bold text-[var(--md-sys-color-on-surface)]">
                              <span>
                                {it.quantity}× {it.product.nameEg || it.product.nameAr}
                              </span>
                              <span className="font-mono tabular-nums">
                                {(getCartItemUnitPrice(it) * it.quantity).toFixed(0)} ج
                              </span>
                            </div>
                            {it.notes && (
                              <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                                {it.notes}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border-t border-dashed border-[var(--md-sys-color-outline-variant)] pt-2 space-y-1.5">
                      {bon.discountAmount > 0 && (
                        <div className="flex justify-between text-[11px] text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-bold font-mono tabular-nums">
                          <span>الخصم:</span>
                          <span>-{bon.discountAmount} ج.م</span>
                        </div>
                      )}
                      <div className="flex justify-between items-center font-extrabold text-xs text-[var(--md-sys-color-on-surface)]">
                        <span>الإجمالي:</span>
                        <span className="font-mono text-sm text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                          {bon.total.toFixed(0)} ج.م
                        </span>
                      </div>

                      <div className="pt-0.5">
                        <StatusIndicator
                          tone={isRefund ? 'danger' : 'warning'}
                          label={bon.refundReason || 'خصم على الفاتورة'}
                        />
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
          {/* 4 Key Rate Unified MD3 Ledger Strip */}
          <Md3KpiGrid columnsClass="grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <MetricCell
              label="معدل وصافي المبيعات"
              value={formatCurrency(netSales, currency, dialect)}
              footnote={`أوردرات: ${scaledOrdersCount} · متوسط البون: ${avgTicketValue.toFixed(0)} ج`}
              tone="success"
              icon={<TrendingUp className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
            />
            <MetricCell
              label="معدل الإلغاء والحذف والمرتجع"
              value={`${totalCancellationEventsCount} عمليات (${cancellationRatePct.toFixed(1)}%)`}
              footnote={`قيمة الملغي: ${totalCancelledMoneyValue.toFixed(2)} ج.م · حد الإنذار: ${voidOrdersThreshold}`}
              tone={isHighVoidsAlert ? 'danger' : 'default'}
              icon={<Ban className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]" />}
            />
            <MetricCell
              label="معدل ونسبة الخصومات"
              value={`${formatCurrency(totalDiscountValue, currency, dialect)} (${discountRatePct.toFixed(1)}%)`}
              footnote={`فواتير بخصم: ${discountedOrders.length} · حد الإنذار: ${discountPctThreshold}%`}
              tone={isHighDiscountAlert ? 'warning' : 'default'}
              icon={<Percent className="h-4 w-4 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]" />}
            />
            <div className="p-4 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-bold">
                <span>توزيع المبيعات حسب النوع</span>
                <BarChart3 className="h-4 w-4 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]" />
              </div>
              <div className="space-y-1 text-xs pt-0.5">
                <div className="flex justify-between">
                  <span className="text-[var(--md-sys-color-on-surface-variant)]">الأصناف الرئيسية:</span>
                  <strong className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                    {mainMealsSalesTotal.toFixed(0)} ج.م
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--md-sys-color-on-surface-variant)]">الطلبات والمشروبات:</span>
                  <strong className="font-mono text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                    {sandwichesAndDrinksSalesTotal.toFixed(0)} ج.م
                  </strong>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-[var(--md-sys-color-outline-variant)] text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                  <span>كاش: {cashSalesTotal.toFixed(0)} ج</span>
                  <span>
                    فيزا/انستا: {(cardSalesTotal + instapaySalesTotal).toFixed(0)} ج
                  </span>
                </div>
              </div>
            </div>
          </Md3KpiGrid>

          {/* SECTION A: DETAILED CANCELLED / VOIDED / REFUNDED ORDERS TABLE */}
          {refundedOrders.length === 0 && voidAuditEntries.length === 0 ? (
            <EmptyStateView
              icon={<Ban className="h-5 w-5" />}
              title="لا توجد أي أوردرات ملغاة أو أصناف محذوفة اليوم"
              description="السجل التشغيلي لم يسجل أي عمليات حذف أو استرجاع حتى الآن."
            />
          ) : (
            <Md3DataTableShell
              title="كشف الأوردرات والأصناف الملغاة والمرتجعة بالتفصيل"
              meta={`${totalCancellationEventsCount} حركات · ${totalCancelledMoneyValue.toFixed(2)} ج.م`}
              density={tableDensity}
              onToggleDensity={() =>
                setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
              }
            >
              <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                <thead>
                  <tr>
                    <th>رقم الأوردر / الحركة</th>
                    <th>التاريخ والوقت</th>
                    <th>نوع الإلغاء والأصناف</th>
                    <th>السبب المسجل</th>
                    <th>الكاشير</th>
                    <th>حالة المخزن</th>
                    <th>المبلغ الملغي</th>
                  </tr>
                </thead>
                <tbody>
                  {refundedOrders.map((ord) => (
                    <tr key={ord.id} className="bg-[var(--md-sys-color-error-container)]/40 dark:bg-[var(--md-sys-color-error)]/20">
                      <td className="font-mono font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                        {ord.orderNumber}
                      </td>
                      <td className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                        <div className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                          <span>{ord.timestamp}</span>
                        </div>
                      </td>
                      <td>
                        <span className="font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] block">
                          إلغاء واسترجاع فاتورة مطبوعة بالكامل
                        </span>
                        <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {ord.items
                            .map((i) => `${i.product.nameEg} (×${i.quantity})`)
                            .join(' + ')}
                        </span>
                      </td>
                      <td className="text-[var(--md-sys-color-on-surface)] font-semibold">
                        {ord.refundReason || 'مرتجع فاتورة مطبوعة باعتماد المدير (PIN)'}
                      </td>
                      <td className="text-[var(--md-sys-color-on-surface-variant)]">{ord.cashierName}</td>
                      <td className="text-[var(--md-sys-color-on-surface-variant)] text-xs">
                        تمت معالجة المخزن
                      </td>
                      <td className="font-mono font-extrabold text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)] tabular-nums">
                        − {ord.total.toFixed(2)} ج.م
                      </td>
                    </tr>
                  ))}

                  {voidAuditEntries.map((log) => {
                    const isWaste =
                      log.actionType === 'waste_item' || Boolean(log.isWaste);
                    return (
                      <tr key={log.id}>
                        <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {log.orderNumber || 'أثناء الطلب'}
                        </td>
                        <td className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface-variant)]" />
                            <span>{log.timestamp}</span>
                          </div>
                        </td>
                        <td>
                          <div className="font-bold text-[var(--md-sys-color-on-surface)]">
                            {log.title || log.description}
                          </div>
                          {log.details && (
                            <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                              {log.details}
                            </div>
                          )}
                        </td>
                        <td className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold">
                          {log.reason || 'بدون سبب'}
                        </td>
                        <td className="text-[var(--md-sys-color-on-surface-variant)]">{log.cashierName}</td>
                        <td>
                          <StatusIndicator
                            tone={isWaste ? 'danger' : 'success'}
                            label={isWaste ? 'هالك (خصم من المخزن)' : 'رجع للمخزن سليم'}
                          />
                        </td>
                        <td className="font-mono font-extrabold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                          {log.amountImpact ? `${log.amountImpact.toFixed(2)} ج.م` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}

          {/* SECTION B: DETAILED DISCOUNTS TABLE */}
          {discountedOrders.length === 0 && discountAuditEntries.length === 0 ? (
            <EmptyStateView
              icon={<Percent className="h-5 w-5" />}
              title="لا توجد خصومات مسجلة اليوم"
              description="لم يتم منح أي خصومات على الفواتير اليوم حتى الآن."
            />
          ) : (
            <Md3DataTableShell
              title="كشف الخصومات التفصيلي (الأوردرات المخصومة، نسبة الخصم، الكاشير، والتوقيت)"
              meta={`${totalDiscountValue.toFixed(2)} ج.م (${discountRatePct.toFixed(1)}%)`}
              density={tableDensity}
              onToggleDensity={() =>
                setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
              }
            >
              <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                <thead>
                  <tr>
                    <th>رقم الفاتورة</th>
                    <th>التوقيت</th>
                    <th>الأصل قبل الخصم</th>
                    <th>قيمة الخصم</th>
                    <th>نسبة الخصم %</th>
                    <th>الصافي المدفوع</th>
                    <th>الكاشير</th>
                    <th>العميل / السبب</th>
                  </tr>
                </thead>
                <tbody>
                  {discountedOrders.map((ord) => {
                    const pct =
                      ord.subtotal > 0
                        ? ((ord.discountAmount / ord.subtotal) * 100).toFixed(1)
                        : '0';
                    return (
                      <tr key={ord.id}>
                        <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {ord.orderNumber}
                        </td>
                        <td className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">{ord.timestamp}</td>
                        <td className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                          {ord.subtotal.toFixed(2)} ج.م
                        </td>
                        <td className="font-mono font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                          -{ord.discountAmount.toFixed(2)} ج.م
                        </td>
                        <td className="font-mono font-bold text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] tabular-nums">
                          {pct}%
                        </td>
                        <td className="font-mono font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                          {ord.total.toFixed(2)} ج.م
                        </td>
                        <td className="text-[var(--md-sys-color-on-surface-variant)]">{ord.cashierName}</td>
                        <td className="text-[var(--md-sys-color-on-surface-variant)]">
                          {ord.customerName || 'موافقة المدير (PIN)'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}

          {/* SECTION C: CASHIER PERFORMANCE & RISK MATRIX */}
          <Md3DataTableShell
            title="تقييم أداء ورقابة موظفي الكاشير (المبيعات مقابل الإلغاءات والخصومات)"
            meta={`${cashierStats.length} كاشير`}
            density={tableDensity}
            onToggleDensity={() =>
              setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
            }
          >
            <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
              <thead>
                <tr>
                  <th>اسم الكاشير</th>
                  <th>عدد الفواتير المكتملة</th>
                  <th>إجمالي المبيعات</th>
                  <th>عدد مرات الإلغاء/الحذف</th>
                  <th>قيمة الملغي عنده</th>
                  <th>الخصومات الممنوحة</th>
                  <th>إعادة طباعة البون (COPY)</th>
                </tr>
              </thead>
              <tbody>
                {cashierStats.map((cs, idx) => (
                  <tr key={idx}>
                    <td className="font-bold text-[var(--md-sys-color-on-surface)]">{cs.name}</td>
                    <td className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {cs.ordersCount} فاتورة
                    </td>
                    <td className="font-mono font-extrabold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                      {cs.totalSales.toFixed(2)} ج.م
                    </td>
                    <td className="font-mono font-bold tabular-nums">
                      <span
                        className={
                          cs.voidsCount >= 3 ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]' : 'text-[var(--md-sys-color-on-surface-variant)]'
                        }
                      >
                        {cs.voidsCount} مرات
                      </span>
                    </td>
                    <td className="font-mono font-bold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                      {cs.voidsValue.toFixed(2)} ج.م
                    </td>
                    <td className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                      {cs.totalDiscounts.toFixed(2)} ج.م
                    </td>
                    <td className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                      {cs.reprintsCount} نسخ مكررة
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Md3DataTableShell>
        </div>
      )}

      {/* SUB-TAB 2: SHIFT Z-REPORTS HISTORY */}
      {activeReportSubTab === 'z_reports' && (
        <div className="md3-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
            <div>
              <p className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm m-0">
                تقارير تقفيل الورديات اليومية المفصلة (المطلوب vs ما كتبه الكاشير)
              </p>
              <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                مقارنة تفصيلية باليوم والساعة لكل وردية توضح المبلغ المطلوب والمبلغ المسلم في الكاش والفيزا والمحافظ والمصاريف
              </p>
            </div>
          </div>

          {scopedZReports.length === 0 ? (
            <EmptyStateView
              icon={<Clock className="h-5 w-5" />}
              title="لم يتم إقفال أي وردية اليوم بعد"
              description="عند قيام الكاشير بتقفيل الوردية سيظهر التقرير التفصيلي للمطابقة هنا."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {scopedZReports.map((rep) => {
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
                    className="p-4 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] space-y-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--md-sys-color-outline-variant)]">
                      <div>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono font-extrabold text-[var(--md-sys-color-on-surface)] text-sm tabular-nums">
                            {rep.shiftNumber}
                          </span>
                          <span aria-hidden="true" className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                          <span className="text-[var(--md-sys-color-on-surface)] font-bold">
                            {rep.cashierName}
                          </span>
                          <span aria-hidden="true" className="text-[var(--md-sys-color-on-surface-variant)]">·</span>
                          <span className="text-[var(--md-sys-color-on-surface-variant)]">{rep.branch}</span>
                        </div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 font-mono tabular-nums">
                          {rep.date} · {rep.ordersCount} فاتورة
                        </div>
                      </div>

                      {Math.abs(totalDiff) < 0.01 ? (
                        <StatusIndicator tone="success" label="مطابق تماماً (0.00 ج)" />
                      ) : totalDiff < 0 ? (
                        <StatusIndicator
                          tone="danger"
                          label={`عجز: ${Math.abs(totalDiff).toFixed(2)} ج.م`}
                        />
                      ) : (
                        <StatusIndicator
                          tone="warning"
                          label={`زيادة: +${totalDiff.toFixed(2)} ج.م`}
                        />
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[11px] bg-[var(--md-sys-color-surface-container-lowest)] p-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                      <div>
                        <span className="text-[var(--md-sys-color-on-surface-variant)] block font-medium">عهدة بداية الوردية</span>
                        <strong className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {rep.openingCash.toFixed(2)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--md-sys-color-on-surface-variant)] block font-medium">إجمالي مبيعات الوردية</span>
                        <strong className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                          {rep.totalShiftSales.toFixed(2)} ج
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--md-sys-color-on-surface-variant)] block font-medium">المصاريف والنثرية</span>
                        <strong className="font-mono text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] tabular-nums">
                          -{(rep.drawerPayouts || 0).toFixed(2)} ج
                        </strong>
                      </div>
                    </div>

                    <div className="md3-table-wrap">
                      <table className="md3-table is-compact text-[11px]">
                        <thead>
                          <tr>
                            <th>طريقة الدفع</th>
                            <th>المبلغ المطلوب</th>
                            <th>المسجل فعلياً</th>
                            <th>الفرق</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="font-bold text-[var(--md-sys-color-on-surface)]">
                              الكاش الصافي بالدرج
                            </td>
                            <td className="font-mono font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {rep.expectedCash.toFixed(2)} ج
                            </td>
                            <td className="font-mono font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {rep.actualCashCounted.toFixed(2)} ج
                            </td>
                            <td
                              className={`font-mono font-bold tabular-nums ${
                                Math.abs(rep.difference) < 0.01
                                  ? 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                                  : rep.difference < 0
                                  ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                                  : 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]'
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
                            <td className="font-bold text-[var(--md-sys-color-on-surface)]">
                              الفيزا (ماكينة الكارت)
                            </td>
                            <td className="font-mono font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {rep.visaTotal.toFixed(2)} ج
                            </td>
                            <td className="font-mono font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {actualVisa.toFixed(2)} ج
                            </td>
                            <td
                              className={`font-mono font-bold tabular-nums ${
                                Math.abs(visaDiff) < 0.01
                                  ? 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                                  : visaDiff < 0
                                  ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                                  : 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]'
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
                            <td className="font-bold text-[var(--md-sys-color-on-surface)]">
                              إنستا باي والمحافظ
                            </td>
                            <td className="font-mono font-medium text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
                              {rep.instapayTotal.toFixed(2)} ج
                            </td>
                            <td className="font-mono font-extrabold text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {actualInsta.toFixed(2)} ج
                            </td>
                            <td
                              className={`font-mono font-bold tabular-nums ${
                                Math.abs(instaDiff) < 0.01
                                  ? 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                                  : instaDiff < 0
                                  ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                                  : 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]'
                              }`}
                            >
                              {Math.abs(instaDiff) < 0.01
                                ? 'مطابق'
                                : instaDiff < 0
                                ? `عجز ${Math.abs(instaDiff).toFixed(2)} ج`
                                : `زيادة +${instaDiff.toFixed(2)} ج`}
                            </td>
                          </tr>

                          <tr className="bg-[var(--md-sys-color-surface-container-low)] font-extrabold">
                            <td className="text-[var(--md-sys-color-on-surface)]">الإجمالي الكلي</td>
                            <td className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {totalExpected.toFixed(2)} ج
                            </td>
                            <td className="font-mono text-[var(--md-sys-color-on-surface)] tabular-nums">
                              {totalActual.toFixed(2)} ج
                            </td>
                            <td
                              className={`font-mono tabular-nums ${
                                Math.abs(totalDiff) < 0.01
                                  ? 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'
                                  : totalDiff < 0
                                  ? 'text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]'
                                  : 'text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]'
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
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 py-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] flex flex-wrap items-center justify-between gap-2">
                        {rep.extraExpensesTitle && (
                          <span>
                            <strong className="text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]">بيان المصاريف:</strong>{' '}
                            {rep.extraExpensesTitle}
                          </span>
                        )}
                        {rep.notes && (
                          <span>
                            <strong className="text-[var(--md-sys-color-on-surface)]">ملاحظات:</strong> {rep.notes}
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
        <div className="space-y-4">
          {scopedAuditLogs.length === 0 ? (
            <EmptyStateView
              icon={<History className="h-5 w-5" />}
              title="سجل الرقابة نظيف تماماً"
              description="لا توجد أي عمليات استثنائية أو حذف أو خصومات مسجلة حتى الآن."
            />
          ) : (
            <Md3DataTableShell
              title="سجل الرقابة الأمني الكامل"
              meta={`${scopedAuditLogs.length} حركة`}
              density={tableDensity}
              onToggleDensity={() =>
                setTableDensity((prev) => (prev === 'compact' ? 'standard' : 'compact'))
              }
            >
              <table className={`md3-table ${tableDensity === 'compact' ? 'is-compact' : ''}`}>
                <thead>
                  <tr>
                    <th>التوقيت</th>
                    <th>نوع الحركة</th>
                    <th>التفاصيل</th>
                    <th>السبب المسجل</th>
                    <th>الكاشير</th>
                    <th>الأثر المالي</th>
                  </tr>
                </thead>
                <tbody className="text-[var(--md-sys-color-on-surface-variant)]">
                  {scopedAuditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="font-mono text-[var(--md-sys-color-on-surface-variant)] tabular-nums">{log.timestamp}</td>
                      <td className="font-bold text-[var(--md-sys-color-on-surface)]">
                        {log.title || log.description}
                      </td>
                      <td className="text-[var(--md-sys-color-on-surface-variant)]">
                        {log.details || log.description}
                      </td>
                      <td className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-semibold">
                        {log.reason || '—'}
                      </td>
                      <td className="text-[var(--md-sys-color-on-surface-variant)]">{log.cashierName}</td>
                      <td
                        className={`font-mono font-bold tabular-nums ${
                          log.amountImpact
                            ? log.amountImpact > 0
                              ? 'text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-on-primary-container)]'
                              : 'text-[var(--md-sys-color-error)] dark:text-[var(--md-sys-color-error)]'
                            : 'text-[var(--md-sys-color-on-surface-variant)]'
                        }`}
                      >
                        {log.amountImpact ? `${log.amountImpact > 0 ? '+' : '−'} ${Math.abs(log.amountImpact).toFixed(2)} ج.م` : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Md3DataTableShell>
          )}
        </div>
      )}

      {/* SUB-TAB 4: PROFIT & LOSS STATEMENT */}
      {userRole !== 'cashier' && activeReportSubTab === 'pnl' && (
        <div className="space-y-5">
          <ExecutiveFinancialCharts
            orders={scopedOrders}
            expenses={scopedExpenses}
            products={products}
            currency={currency}
            dialect={dialect}
          />

          <Md3KpiGrid columnsClass="grid-cols-1 md:grid-cols-3">
            <MetricCell
              label="صافي إيرادات المبيعات (بعد الخصم)"
              value={formatCurrency(netSales, currency, dialect)}
              footnote={`إجمالي عدد الفواتير المكتملة: ${scaledOrdersCount}`}
              icon={<TrendingUp className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
            />
            <MetricCell
              label="إجمالي تكلفة الخامات والمصروفات"
              value={formatCurrency(addMoney(totalExpenses, estimatedCogs), currency, dialect)}
              footnote="شامل تكلفة البضاعة والخامات والمصروفات التشغيلية"
              tone="danger"
              icon={<Calculator className="h-4 w-4 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)]" />}
            />
            <MetricCell
              label="صافي الربح التشغيلي الحقيقي"
              value={formatCurrency(netOperatingProfit, currency, dialect)}
              footnote={`هامش الربح الصافي: ${netSales > 0 ? ((netOperatingProfit / netSales) * 100).toFixed(1) : 0}%`}
              tone="obsidian"
              icon={<CheckCircle2 className="h-4 w-4 text-[var(--md-sys-color-on-primary-container)]" />}
            />
          </Md3KpiGrid>

          {wastageLossCost > 0 && (
            <div className="rounded-2xl border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 bg-[var(--md-sys-color-secondary-container)]/70 dark:bg-[var(--md-sys-color-secondary-container)]/30 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] shrink-0" />
                <div>
                  <div className="font-extrabold text-[var(--md-sys-color-on-surface)]">
                    تسوية الهالك والتالف المسجل في قائمة الدخل (P&amp;L)
                  </div>
                  <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                    تكلفة الإعدام والهالك المخزني غير النقدية لا تخصم من رصيد الخزينة النقدي ولكنها تؤثر على الربحية الصافية
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div>
                  <span className="text-[var(--md-sys-color-on-surface-variant)] block text-[11px]">
                    خسائر الهالك والتالف:
                  </span>
                  <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] text-sm">
                    -{formatCurrency(wastageLossCost, currency, dialect)}
                  </strong>
                </div>
                <div className="border-r border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 pr-4">
                  <span className="text-[var(--md-sys-color-on-surface-variant)] block text-[11px]">
                    صافي الربح المعدّل بعد الهالك:
                  </span>
                  <strong className="font-mono tabular-nums text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] text-sm">
                    {formatCurrency(netProfitAfterWastage, currency, dialect)}
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 5: MENU ENGINEERING */}
      {userRole !== 'cashier' && activeReportSubTab === 'menu_engineering' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="md3-card p-5 space-y-4">
            <div className="flex items-center gap-2.5 pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Flame className="h-4 w-4" />
              </div>
              <div>
                <p className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm m-0">
                  الأصناف النجوم (الأعلى مبيعاً وربحية)
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  أصناف تحقق أعلى هامش ربح وتُطلب بكثرة
                </p>
              </div>
            </div>
            <div className="space-y-2.5">
              {starProducts.map((item, idx) => (
                <div
                  key={item.product.id}
                  className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="h-8 w-8 rounded-2xl bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] font-mono font-extrabold text-xs flex items-center justify-center border border-[var(--md-sys-color-outline-variant)] tabular-nums shrink-0">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm truncate">
                        {item.product.nameEg}
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 tabular-nums">
                        بيع: {item.product.price} ج · تكلفة: {item.product.cost} ج · هامش:{' '}
                        <strong className="text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">{item.profitMarginPct}%</strong>
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="font-mono font-extrabold text-sm text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] tabular-nums">
                      +{formatCurrency(item.totalProfitGenerated, currency, dialect)}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                      {item.soldQty} {item.product.unit}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="md3-card p-5 space-y-4">
            <div className="flex items-center gap-2.5 pb-3.5 border-b border-[var(--md-sys-color-outline-variant)]">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] flex items-center justify-center shrink-0">
                <AlertTriangle className="h-4 w-4" />
              </div>
              <div>
                <p className="font-extrabold text-[var(--md-sys-color-on-surface)] text-sm m-0">
                  أصناف راكدة أو بطيئة الحركة
                </p>
                <p className="text-xs text-[var(--md-sys-color-on-surface-variant)]">
                  أصناف قليلة الحركة في الوردية — يُنصح بعمل عروض كومبو عليها
                </p>
              </div>
            </div>
            <div className="space-y-2.5">
              {slowProducts.map((item) => (
                <div
                  key={item.product.id}
                  className="p-3.5 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--md-sys-color-on-surface)] text-xs sm:text-sm truncate">
                      {item.product.nameEg}
                    </div>
                    <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] mt-0.5 tabular-nums">
                      الرصيد بالمخزن:{' '}
                      <strong className="text-[var(--md-sys-color-on-surface)]">{item.product.stock}</strong> · هامش
                      الربح: {item.profitMarginPct}%
                    </div>
                  </div>
                  <StatusIndicator
                    tone="warning"
                    label={`مبيعات: ${item.soldQty} فقط`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 9-11: GENERAL LEDGER, TRIAL BALANCE & BALANCE SHEET */}
      {(activeReportSubTab === 'general_ledger' ||
        activeReportSubTab === 'trial_balance' ||
        activeReportSubTab === 'balance_sheet') &&
        userRole !== 'cashier' && (
          <GeneralLedgerView
            key={activeReportSubTab}
            businessType={businessType}
            salonGenderMode={salonGenderMode}
            orders={orders}
            expenses={expenses}
            products={products}
            zReports={zReports}
            activeBranch={activeBranch}
            branches={branches}
            currency={currency}
            dialect={dialect}
            initialSubView={
              activeReportSubTab === 'trial_balance'
                ? 'trial_balance'
                : activeReportSubTab === 'balance_sheet'
                ? 'balance_sheet'
                : 'journal'
            }
          />
        )}

      {/* TAB 12: LIVE E-INVOICING QUEUE (ZATCA / ETA) */}
      {activeReportSubTab === 'einvoice_queue' && userRole !== 'cashier' && (
        <EInvoiceQueueView
          businessType={businessType}
          salonGenderMode={salonGenderMode}
          orders={orders}
          receiptSettings={receiptSettings}
          currency={currency}
          dialect={dialect}
        />
      )}

      {/* TAB 13: ADVANCED ANALYTICS (ANOMALIES, DEPLETION, RECIPE BOM PROFIT) */}
      {activeReportSubTab === 'advanced_analytics' && userRole !== 'cashier' && (
        <AdvancedAnalyticsPanel
          orders={orders}
          products={products}
          recipes={recipes}
          auditLogs={auditLogs}
          zReports={zReports}
          branchId={branchScope === 'all_branches' ? undefined : activeBranch?.id}
          branchName={branchScope === 'all_branches' ? undefined : activeBranch?.name}
          currency={currency}
          dialect={dialect}
        />
      )}

      {/* 5 RECEIPTS EMAIL VIEWER & BACKGROUND DISPATCH MODAL */}
      <ModalShell
        isOpen={showEmailPreviewModal}
        onClose={() => setShowEmailPreviewModal(false)}
        title={`الـ 5 بونات المرسلة تلقائياً لإيميل الإدارة (${ownerEmail})`}
        subtitle="يتم إرسال الـ 5 بونات بشكل منظم في الخلفية مباشرة من داخل النظام"
        icon={<Mail className="h-5 w-5" />}
        maxWidthClass="max-w-5xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setShowEmailPreviewModal(false)}
              className="h-10 px-5 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              إغلاق
            </button>
            <button
              type="button"
              disabled={isSendingEmail}
              onClick={() => handleDispatchAlertEmail(false)}
              className="h-10 flex items-center gap-1.5 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 disabled:opacity-60 text-[var(--md-sys-color-on-primary)] font-bold text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              <span>
                {isSendingEmail
                  ? 'جاري إرسال الـ 5 بونات...'
                  : 'إرسال الـ 5 بونات الآن'}
              </span>
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
              <Receipt className="h-4 w-4 text-[var(--md-sys-color-on-surface-variant)]" />
              <span>البونات الخمسة المرفقة في الرسالة</span>
            </span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(buildFiveReceiptsEmailText());
                setCopiedReport(true);
                setTimeout(() => setCopiedReport(false), 2000);
              }}
              className="h-9 flex items-center gap-1.5 px-4 rounded-full bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                  className="rounded-2xl bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] p-3.5 border border-[var(--md-sys-color-outline-variant)] flex flex-col justify-between text-[11px]"
                >
                  <div>
                    <div className="flex items-center justify-between border-b border-dashed border-[var(--md-sys-color-outline)] pb-2 mb-2">
                      <span className="font-extrabold text-xs text-[var(--md-sys-color-on-surface)]">
                        بون {idx + 1}
                      </span>
                      <span className="font-mono font-bold text-[var(--md-sys-color-on-surface-variant)] tabular-nums">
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
                  <div className="border-t border-dashed border-[var(--md-sys-color-outline)] pt-2">
                    <div className="flex justify-between font-extrabold text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-mono tabular-nums">
                      <span>الإجمالي:</span>
                      <span>{bon.total.toFixed(0)} ج.م</span>
                    </div>
                    <div className="mt-1.5 flex justify-center">
                      <StatusIndicator
                        tone={isRefund ? 'danger' : 'warning'}
                        label={bon.refundReason || 'خصم'}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </ModalShell>

      {/* MD3 SIDE DRAWER: INVOICE LEDGER INSPECTOR */}
      <SideDrawer
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        title={selectedInvoice ? `تفاصيل الفاتورة #${selectedInvoice.orderNumber}` : ''}
        subtitle={
          selectedInvoice
            ? `${selectedInvoice.timestamp} · ${selectedInvoice.cashierName} · ${selectedInvoice.paymentMethod}`
            : undefined
        }
        icon={<Receipt className="h-4 w-4" />}
        footer={
          selectedInvoice && (
            <div className="flex items-center justify-between w-full gap-2">
              {canUserDeleteInvoice(userRole) && onDeleteInvoice ? (
                <button
                  type="button"
                  onClick={() => {
                    onDeleteInvoice(selectedInvoice.id);
                    setSelectedInvoice(null);
                  }}
                  className="h-9 px-4 rounded-full bg-[var(--md-sys-color-error-container)] dark:bg-[var(--md-sys-color-error)]/40 hover:bg-[var(--md-sys-color-error)] text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] hover:text-white border border-[var(--md-sys-color-error-container)] dark:border-[var(--md-sys-color-error)]/60 text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  حذف الفاتورة
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setSelectedInvoice(null)}
                className="h-9 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all"
              >
                إغلاق
              </button>
            </div>
          )
        }
      >
        {selectedInvoice && (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-2">
              <div className="flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)] pb-2">
                <span className="font-bold text-[var(--md-sys-color-on-surface)]">بيانات المستند والقناة</span>
                <StatusIndicator
                  tone={selectedInvoice.status === 'refunded' ? 'danger' : 'success'}
                  label={selectedInvoice.status === 'refunded' ? 'فاتورة مسترجعة' : 'فاتورة معتمدة'}
                />
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-[var(--md-sys-color-on-surface-variant)] block">القناة</span>
                  <strong className="text-[var(--md-sys-color-on-surface)]">
                    {selectedInvoice.orderType === 'dine_in'
                      ? 'صالة'
                      : selectedInvoice.orderType === 'delivery'
                      ? 'دليفري'
                      : 'تيك أواي'}
                  </strong>
                </div>
                <div>
                  <span className="text-[var(--md-sys-color-on-surface-variant)] block">طريقة السداد</span>
                  <strong className="font-mono text-[var(--md-sys-color-on-surface)]">{selectedInvoice.paymentMethod}</strong>
                </div>
                {selectedInvoice.customerName && (
                  <div className="col-span-2">
                    <span className="text-[var(--md-sys-color-on-surface-variant)] block">العميل</span>
                    <strong className="text-[var(--md-sys-color-on-surface)]">
                      {selectedInvoice.customerName}
                      {selectedInvoice.customerPhone ? ` · ${selectedInvoice.customerPhone}` : ''}
                    </strong>
                  </div>
                )}
                {selectedInvoice.refundReason && (
                  <div className="col-span-2 text-[var(--md-sys-color-on-error-container)] dark:text-[var(--md-sys-color-on-error-container)] font-semibold">
                    سبب المرتجع: {selectedInvoice.refundReason}
                  </div>
                )}
              </div>
            </div>

            <div className="md3-table-wrap bg-[var(--md-sys-color-surface-container-lowest)]">
              <table className="md3-table is-compact">
                <thead>
                  <tr>
                    <th>الصنف</th>
                    <th className="text-center">الكمية</th>
                    <th>السعر</th>
                    <th>الإجمالي</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInvoice.items.map((item, idx) => {
                    const unitP = getCartItemUnitPrice(item);
                    return (
                      <tr key={idx}>
                        <td>
                          <div className="font-bold text-[var(--md-sys-color-on-surface)]">
                            {item.product.nameEg || item.product.nameAr}
                          </div>
                          {item.selectedVariantLabel && (
                            <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                              {item.selectedVariantLabel}
                            </div>
                          )}
                        </td>
                        <td className="text-center font-mono tabular-nums font-bold">
                          {item.quantity}
                        </td>
                        <td className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                          {formatCurrency(unitP, currency, dialect)}
                        </td>
                        <td className="font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)]">
                          {formatCurrency(multiplyMoney(unitP, item.quantity), currency, dialect)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3.5 space-y-1.5">
              <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                <span>المجموع الفرعي</span>
                <span className="font-mono tabular-nums font-bold">
                  {formatCurrency(selectedInvoice.subtotal, currency, dialect)}
                </span>
              </div>
              {selectedInvoice.discountAmount > 0 && (
                <div className="flex justify-between text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] font-semibold">
                  <span>الخصم</span>
                  <span className="font-mono tabular-nums">
                    -{formatCurrency(selectedInvoice.discountAmount, currency, dialect)}
                  </span>
                </div>
              )}
              {selectedInvoice.taxAmount > 0 && (
                <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)]">
                  <span>الضريبة (VAT)</span>
                  <span className="font-mono tabular-nums font-bold">
                    {formatCurrency(selectedInvoice.taxAmount, currency, dialect)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-[var(--md-sys-color-outline-variant)] text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                <span>الإجمالي النهائي</span>
                <span className="font-mono tabular-nums text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]">
                  {formatCurrency(selectedInvoice.total, currency, dialect)}
                </span>
              </div>
            </div>
          </div>
        )}
      </SideDrawer>
    </div>
  );
};
