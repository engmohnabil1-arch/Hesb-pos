import React, { useState } from 'react';
import { Receipt } from 'lucide-react';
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
  SideDrawer,
  StatusIndicator,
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
}) => {
  const isGym = businessType === 'gym_fitness';
  const isElectrical = businessType === 'electrical_hardware';
  const isBookstore = businessType === 'bookstore_stationary';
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
    ownerEmail,
    voidOrdersThreshold,
    discountPctThreshold,
    setEmailSentToast,
    setSentEmailLogs,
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

  useReportsDispatch({
    flaggedReceipts,
    activeBranch,
    ownerEmail,
    setSentEmailLogs,
    setEmailSentToast,
  });

  const { exportToExcel } = useReportsExport({ filteredOrders });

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
