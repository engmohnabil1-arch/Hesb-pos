import {
  AuditLogEntry,
  BOMRecipe,
  Order,
  Product,
  ShiftZReport,
  getCartItemUnitPrice,
} from '../types';
import {
  getEffectiveOrderTotal,
  getOrderItemUnitCost,
  isOrderCountableSale,
  resolveCanonicalOrderDate,
} from './accountingEngine';
import { multiplyMoney, roundMoney, roundQuantity, subtractMoney } from './money';
import { getProductBranchStock } from '../services/inventoryService';

export interface CashierAnomalyFinding {
  cashierName: string;
  ordersCount: number;
  totalSales: number;
  refundsCount: number;
  refundRatePct: number;
  discountedOrdersCount: number;
  discountRatePct: number;
  totalDiscountValue: number;
  shortageShiftsCount: number;
  totalCashVariance: number;
  outOfHoursRefundsCount: number;
  auditRiskEventsCount: number;
  riskScore: number; // 0-100
  riskLevel: 'normal' | 'watch' | 'high_risk';
  flags: string[];
}

export interface StockDepletionForecastRow {
  productId: string;
  sku: string;
  nameAr: string;
  unit: string;
  currentStock: number;
  lowStockThreshold: number;
  directUnitsSold: number;
  bomIngredientConsumed: number;
  totalConsumedInWindow: number;
  dailyBurnRate: number;
  daysUntilStockout: number;
  suggestedReorderQty: number;
  soonestExpiryDate?: string;
  daysToExpiry?: number;
  status: 'critical' | 'warning' | 'healthy' | 'stagnant';
  recommendationAr: string;
}

export interface RecipeProfitabilityRow {
  productId: string;
  recipeId?: string;
  nameAr: string;
  category: string;
  sellingPrice: number;
  bomOrUnitCost: number;
  unitProfit: number;
  foodCostPct: number;
  marginPct: number;
  soldQty: number;
  totalRevenue: number;
  totalProfit: number;
  hasBomRecipe: boolean;
  ingredientBreakdown: {
    ingredientName: string;
    quantityPerUnit: number;
    unitCost: number;
    lineCost: number;
  }[];
  recommendationAr: string;
}

export function analyzeCashierAnomalies(params: {
  orders: Order[];
  auditLogs: AuditLogEntry[];
  zReports: ShiftZReport[];
  branchName?: string;
}): CashierAnomalyFinding[] {
  const { orders, auditLogs, zReports, branchName } = params;
  const scopedOrders = branchName
    ? orders.filter((o) => !o.branch || o.branch === branchName)
    : orders;
  const scopedLogs = branchName
    ? auditLogs.filter((l) => !l.branch || l.branch === branchName)
    : auditLogs;
  const scopedZ = branchName
    ? zReports.filter((z) => !z.branch || z.branch === branchName)
    : zReports;

  const cashierMap = new Map<
    string,
    {
      ordersCount: number;
      totalSales: number;
      refundsCount: number;
      discountedOrdersCount: number;
      totalDiscountValue: number;
      shortageShiftsCount: number;
      totalCashVariance: number;
      outOfHoursRefundsCount: number;
      auditRiskEventsCount: number;
    }
  >();

  const ensureCashier = (name: string) => {
    const clean = (name || '').trim() || 'كاشير غير محدد';
    if (!cashierMap.has(clean)) {
      cashierMap.set(clean, {
        ordersCount: 0,
        totalSales: 0,
        refundsCount: 0,
        discountedOrdersCount: 0,
        totalDiscountValue: 0,
        shortageShiftsCount: 0,
        totalCashVariance: 0,
        outOfHoursRefundsCount: 0,
        auditRiskEventsCount: 0,
      });
    }
    return cashierMap.get(clean)!;
  };

  for (const ord of scopedOrders) {
    const entry = ensureCashier(ord.cashierName || 'كاشير غير محدد');
    entry.ordersCount += 1;
    const effTotal = getEffectiveOrderTotal(ord);
    if (isOrderCountableSale(ord)) {
      entry.totalSales = roundMoney(entry.totalSales + effTotal);
    }

    const isRefund =
      ord.status === 'refunded' ||
      ord.isRefundCreditNote ||
      (ord.partialRefundAmount || 0) > 0;
    if (isRefund) {
      entry.refundsCount += 1;
      const d = resolveCanonicalOrderDate(ord);
      if (d) {
        const hour = d.getHours();
        if (hour >= 1 && hour <= 7) {
          entry.outOfHoursRefundsCount += 1;
        }
      }
    }

    if ((ord.discountAmount || 0) > 0) {
      entry.discountedOrdersCount += 1;
      entry.totalDiscountValue = roundMoney(entry.totalDiscountValue + (ord.discountAmount || 0));
    }
  }

  for (const z of scopedZ) {
    const entry = ensureCashier(z.cashierName || 'كاشير غير محدد');
    const diff = z.totalDifferenceAllMethods ?? z.difference ?? 0;
    entry.totalCashVariance = roundMoney(entry.totalCashVariance + diff);
    if (diff < -10) {
      entry.shortageShiftsCount += 1;
    }
  }

  for (const log of scopedLogs) {
    if (
      log.actionType === 'void_item' ||
      log.actionType === 'waste_item' ||
      log.actionType === 'clear_cart' ||
      log.actionType === 'refund_order' ||
      log.actionType === 'discount_applied' ||
      log.actionType === 'post_print_edit'
    ) {
      const entry = ensureCashier(log.cashierName || 'كاشير غير محدد');
      entry.auditRiskEventsCount += 1;
    }
  }

  // Team baseline averages for anomaly comparison
  const allEntries = Array.from(cashierMap.entries());
  const totalOrdersTeam = allEntries.reduce((s, [, v]) => s + v.ordersCount, 0);
  const totalRefundsTeam = allEntries.reduce((s, [, v]) => s + v.refundsCount, 0);
  const avgRefundRatePct = totalOrdersTeam > 0 ? (totalRefundsTeam / totalOrdersTeam) * 100 : 0;

  return allEntries
    .map(([cashierName, m]) => {
      const refundRatePct =
        m.ordersCount > 0 ? roundMoney((m.refundsCount / m.ordersCount) * 100) : 0;
      const discountRatePct =
        m.ordersCount > 0 ? roundMoney((m.discountedOrdersCount / m.ordersCount) * 100) : 0;

      const flags: string[] = [];
      let score = 0;

      if (m.refundsCount >= 2 && (refundRatePct >= 15 || refundRatePct > avgRefundRatePct * 2 + 5)) {
        flags.push(
          `نسبة مرتجعات مرتفعة (${refundRatePct}% مقابل متوسط الفريق ${avgRefundRatePct.toFixed(1)}%)`
        );
        score += 35;
      } else if (m.refundsCount > 0 && refundRatePct >= 10) {
        flags.push(`معدل مرتجعات يستوجب المراجعة (${refundRatePct}%)`);
        score += 18;
      }

      if (m.discountedOrdersCount >= 2 && discountRatePct >= 25) {
        flags.push(`تكرار منح خصومات في ${discountRatePct}% من الفواتير`);
        score += 25;
      }

      if (m.shortageShiftsCount > 0 || m.totalCashVariance < -20) {
        flags.push(
          `عجز في إقفال الدرج بإجمالي ${Math.abs(m.totalCashVariance).toFixed(2)} (${m.shortageShiftsCount} وردية)`
        );
        score += 30;
      }

      if (m.outOfHoursRefundsCount > 0) {
        flags.push(`مرتجع خارج ساعات الذروة (فجراً: ${m.outOfHoursRefundsCount})`);
        score += 20;
      }

      if (m.auditRiskEventsCount >= 4) {
        flags.push(`سجل عمليات حساسة مرتفع (${m.auditRiskEventsCount} حركات فتح درج/تعديل/حذف)`);
        score += 15;
      }

      const clampedScore = Math.min(100, score);
      const riskLevel: CashierAnomalyFinding['riskLevel'] =
        clampedScore >= 50 ? 'high_risk' : clampedScore >= 25 ? 'watch' : 'normal';

      if (flags.length === 0) {
        flags.push('الأداء منتظم ضمن المعدلات القياسية للوردية.');
      }

      return {
        cashierName,
        ordersCount: m.ordersCount,
        totalSales: m.totalSales,
        refundsCount: m.refundsCount,
        refundRatePct,
        discountedOrdersCount: m.discountedOrdersCount,
        discountRatePct,
        totalDiscountValue: m.totalDiscountValue,
        shortageShiftsCount: m.shortageShiftsCount,
        totalCashVariance: m.totalCashVariance,
        outOfHoursRefundsCount: m.outOfHoursRefundsCount,
        auditRiskEventsCount: m.auditRiskEventsCount,
        riskScore: clampedScore,
        riskLevel,
        flags,
      };
    })
    .sort((a, b) => b.riskScore - a.riskScore || b.totalSales - a.totalSales);
}

export function analyzeStockDepletionForecast(params: {
  products: Product[];
  orders: Order[];
  recipes: BOMRecipe[];
  windowDays?: number;
  branchId?: string;
  branchName?: string;
  nowMs?: number;
}): StockDepletionForecastRow[] {
  const {
    products,
    orders,
    recipes,
    windowDays = 14,
    branchId,
    branchName,
    nowMs = Date.now(),
  } = params;

  const safeWindowDays = Math.max(1, windowDays);
  const cutoffMs = nowMs - safeWindowDays * 24 * 60 * 60 * 1000;

  const recentOrders = orders.filter((o) => {
    if (!isOrderCountableSale(o)) return false;
    if (branchName && o.branch && o.branch !== branchName) return false;
    const d = resolveCanonicalOrderDate(o);
    if (!d) return true; // legacy orders without timestamp still help estimate
    return d.getTime() >= cutoffMs;
  });

  const resolveMatchedRecipe = (productId: string, productNameEg?: string, productNameAr?: string) => {
    const nameLower = (productNameEg || productNameAr || '').trim().toLowerCase();
    return recipes.find(
      (r) =>
        (r.productId && r.productId === productId) ||
        (nameLower && r.productName.trim().toLowerCase() === nameLower)
    );
  };

  const resolveRawProduct = (ing: BOMRecipe['ingredients'][number], parentId: string) => {
    const ingNameLower = (ing.name || '').trim().toLowerCase();
    return ing.inventoryProductId
      ? products.find((p) => p.id === ing.inventoryProductId)
      : products.find(
          (p) =>
            p.id !== parentId &&
            ((p.nameEg || '').trim().toLowerCase() === ingNameLower ||
              (p.nameAr || '').trim().toLowerCase() === ingNameLower)
        );
  };

  const resolveUnitFactor = (ingredientUnit: string, rawProductUnit: string): number => {
    const ingU = String(ingredientUnit || '').trim().toLowerCase();
    const rawU = String(rawProductUnit || '').trim().toLowerCase();
    const isGram = (u: string) => u === 'جرام' || u === 'جم' || u === 'g' || u === 'gm' || u === 'gram';
    const isKg = (u: string) => u.includes('كيلو') || u.includes('كجم') || u === 'kg' || u === 'kilo';
    if (isGram(ingU) && isKg(rawU)) return 0.001;
    if (isKg(ingU) && isGram(rawU)) return 1000;
    const isMl = (u: string) => u === 'مل' || u === 'مللي' || u === 'ml';
    const isLiter = (u: string) => u.includes('لتر') || u === 'l' || u === 'ltr' || u === 'liter';
    if (isMl(ingU) && isLiter(rawU)) return 0.001;
    if (isLiter(ingU) && isMl(rawU)) return 1000;
    return 1;
  };

  const directSoldMap = new Map<string, number>();
  const bomConsumedMap = new Map<string, number>();

  for (const ord of recentOrders) {
    for (const item of ord.items) {
      const prodId = item.product.id;
      const qty = Math.max(0, item.quantity || 0);
      if (qty <= 0) continue;

      const recipe = resolveMatchedRecipe(prodId, item.product.nameEg, item.product.nameAr);
      if (recipe && recipe.ingredients.length > 0) {
        for (const ing of recipe.ingredients) {
          const rawProd = resolveRawProduct(ing, prodId);
          if (rawProd && rawProd.id !== prodId) {
            const factor = resolveUnitFactor(ing.unit, rawProd.unit);
            const rawDeduction = roundQuantity(Math.max(0, ing.amount) * factor * qty);
            if (rawDeduction > 0) {
              const prev = bomConsumedMap.get(rawProd.id) || 0;
              bomConsumedMap.set(rawProd.id, roundQuantity(prev + rawDeduction));
            }
          }
        }
      }
      const prevDirect = directSoldMap.get(prodId) || 0;
      directSoldMap.set(prodId, roundQuantity(prevDirect + qty));
    }
  }

  return products
    .filter((prod) => prod.trackStock !== false)
    .map((prod) => {
      const branchSnap = getProductBranchStock(prod, branchId);
      const currentStock = Math.max(0, branchSnap.stock);
      const directUnitsSold = directSoldMap.get(prod.id) || 0;
      const bomIngredientConsumed = bomConsumedMap.get(prod.id) || 0;
      const hasBom = Boolean(resolveMatchedRecipe(prod.id, prod.nameEg, prod.nameAr));
      const effectiveBurnUnits = hasBom
        ? Math.max(bomIngredientConsumed, directUnitsSold)
        : roundQuantity(directUnitsSold + bomIngredientConsumed);

      const dailyBurnRate = roundQuantity(effectiveBurnUnits / safeWindowDays);
      const daysUntilStockout =
        dailyBurnRate > 0 ? Math.max(0, Math.round((currentStock / dailyBurnRate) * 10) / 10) : 999;

      // Target 14 days safety coverage + lowStockThreshold buffer
      const target14DaysNeed = roundQuantity(dailyBurnRate * 14 + (prod.lowStockThreshold || 0));
      const suggestedReorderQty =
        dailyBurnRate > 0
          ? Math.max(0, Math.ceil(target14DaysNeed - currentStock))
          : currentStock <= (prod.lowStockThreshold || 0)
          ? Math.max(5, (prod.lowStockThreshold || 5) * 2 - currentStock)
          : 0;

      // Soonest batch expiry check
      let soonestExpiryDate: string | undefined;
      let daysToExpiry: number | undefined;
      if (Array.isArray(prod.batches) && prod.batches.length > 0) {
        const activeExpiring = prod.batches
          .filter((b) => (!branchId || !b.branchId || b.branchId === branchId) && b.remainingQty > 0 && b.expiryDate)
          .sort((a, b) => new Date(a.expiryDate!).getTime() - new Date(b.expiryDate!).getTime());
        if (activeExpiring[0]?.expiryDate) {
          soonestExpiryDate = activeExpiring[0].expiryDate;
          daysToExpiry = Math.ceil(
            (new Date(soonestExpiryDate).getTime() - nowMs) / (1000 * 60 * 60 * 24)
          );
        }
      }

      let status: StockDepletionForecastRow['status'] = 'healthy';
      let recommendationAr = 'الرصيد متوازن وفق معدل السحب الحالي.';

      if (currentStock <= 0 || (dailyBurnRate > 0 && daysUntilStockout <= 3)) {
        status = 'critical';
        recommendationAr =
          currentStock <= 0
            ? `نافد تماماً — يُوصى بتوريد ${Math.max(10, suggestedReorderQty)} ${prod.unit} فوراً.`
            : `ينفد خلال ${daysUntilStockout} يوم! اطلب ${suggestedReorderQty} ${prod.unit} لتغطية أسبوعين.`;
      } else if (
        currentStock <= (prod.lowStockThreshold || 0) ||
        (dailyBurnRate > 0 && daysUntilStockout <= 7) ||
        (daysToExpiry !== undefined && daysToExpiry <= 14)
      ) {
        status = 'warning';
        recommendationAr =
          daysToExpiry !== undefined && daysToExpiry <= 14
            ? `تشغيلة تنتهي خلال ${daysToExpiry} يوم (${soonestExpiryDate}) — أولوية صرف/تخفيض سعر.`
            : `رصيد يكفي ${daysUntilStockout === 999 ? 'فترة قصيرة' : `${daysUntilStockout} يوم`} — جهز أمر توريد لـ ${suggestedReorderQty} ${prod.unit}.`;
      } else if (effectiveBurnUnits === 0 && currentStock > 0) {
        status = 'stagnant';
        recommendationAr = 'صنف راكد لم يسجل حركة سحب خلال الفترة — أدرجه في باقة عروض.';
      }

      return {
        productId: prod.id,
        sku: prod.sku,
        nameAr: prod.nameEg || prod.nameAr,
        unit: prod.unit,
        currentStock,
        lowStockThreshold: prod.lowStockThreshold || 0,
        directUnitsSold,
        bomIngredientConsumed,
        totalConsumedInWindow: effectiveBurnUnits,
        dailyBurnRate,
        daysUntilStockout,
        suggestedReorderQty,
        soonestExpiryDate,
        daysToExpiry,
        status,
        recommendationAr,
      };
    })
    .sort((a, b) => {
      const rank = { critical: 0, warning: 1, stagnant: 2, healthy: 3 };
      return rank[a.status] - rank[b.status] || a.daysUntilStockout - b.daysUntilStockout;
    });
}

export function analyzeRecipeProfitability(params: {
  products: Product[];
  orders: Order[];
  recipes: BOMRecipe[];
  branchId?: string;
  branchName?: string;
}): RecipeProfitabilityRow[] {
  const { products, orders, recipes, branchId, branchName } = params;

  const findRecipeForProduct = (prod: Product): BOMRecipe | undefined => {
    const prodNameLower = (prod.nameEg || prod.nameAr || '').trim().toLowerCase();
    return recipes.find(
      (r) =>
        (r.productId && r.productId === prod.id) ||
        (prodNameLower && r.productName.trim().toLowerCase() === prodNameLower)
    );
  };

  const resolveRawIngProduct = (ing: BOMRecipe['ingredients'][number], parentId: string) => {
    const ingNameLower = (ing.name || '').trim().toLowerCase();
    return ing.inventoryProductId
      ? products.find((p) => p.id === ing.inventoryProductId)
      : products.find(
          (p) =>
            p.id !== parentId &&
            ((p.nameEg || '').trim().toLowerCase() === ingNameLower ||
              (p.nameAr || '').trim().toLowerCase() === ingNameLower)
        );
  };

  const convertIngUnit = (ingredientUnit: string, rawProductUnit: string): number => {
    const ingU = String(ingredientUnit || '').trim().toLowerCase();
    const rawU = String(rawProductUnit || '').trim().toLowerCase();
    const isGram = (u: string) => u === 'جرام' || u === 'جم' || u === 'g' || u === 'gm' || u === 'gram';
    const isKg = (u: string) => u.includes('كيلو') || u.includes('كجم') || u === 'kg' || u === 'kilo';
    if (isGram(ingU) && isKg(rawU)) return 0.001;
    if (isKg(ingU) && isGram(rawU)) return 1000;
    const isMl = (u: string) => u === 'مل' || u === 'مللي' || u === 'ml';
    const isLiter = (u: string) => u.includes('لتر') || u === 'l' || u === 'ltr' || u === 'liter';
    if (isMl(ingU) && isLiter(rawU)) return 0.001;
    if (isLiter(ingU) && isMl(rawU)) return 1000;
    return 1;
  };

  const scopedOrders = orders.filter(
    (o) => isOrderCountableSale(o) && (!branchName || !o.branch || o.branch === branchName)
  );

  const salesByProduct = new Map<
    string,
    { soldQty: number; totalRevenue: number; totalObservedCogs: number }
  >();

  for (const ord of scopedOrders) {
    for (const item of ord.items) {
      const pid = item.product.id;
      const qty = Math.max(0, item.quantity || 0);
      if (qty <= 0) continue;
      const lineRev = multiplyMoney(getCartItemUnitPrice(item), qty);
      const lineCogs = multiplyMoney(getOrderItemUnitCost(item), qty);
      const prev = salesByProduct.get(pid) || {
        soldQty: 0,
        totalRevenue: 0,
        totalObservedCogs: 0,
      };
      salesByProduct.set(pid, {
        soldQty: roundQuantity(prev.soldQty + qty),
        totalRevenue: roundMoney(prev.totalRevenue + lineRev),
        totalObservedCogs: roundMoney(prev.totalObservedCogs + lineCogs),
      });
    }
  }

  return products
    .filter((p) => p.price > 0)
    .map((prod) => {
      const recipe = findRecipeForProduct(prod);
      const ingredientBreakdown: RecipeProfitabilityRow['ingredientBreakdown'] = [];
      let bomUnitCost = 0;

      if (recipe && recipe.ingredients.length > 0) {
        for (const ing of recipe.ingredients) {
          const ingProd = resolveRawIngProduct(ing, prod.id);
          const rawBranchAvgCost = ingProd
            ? getProductBranchStock(ingProd, branchId).avgCost
            : 0;
          const convertedQty =
            ingProd && rawBranchAvgCost > 0
              ? roundQuantity(Math.max(0, ing.amount) * convertIngUnit(ing.unit, ingProd.unit))
              : Math.max(0, ing.amount);
          const lineCost =
            ingProd && rawBranchAvgCost > 0
              ? multiplyMoney(rawBranchAvgCost, convertedQty)
              : roundMoney(Math.max(0, ing.cost || 0));
          const displayUnitCost =
            convertedQty > 0 ? roundMoney(lineCost / convertedQty) : roundMoney(rawBranchAvgCost);

          bomUnitCost = roundMoney(bomUnitCost + lineCost);
          ingredientBreakdown.push({
            ingredientName: ing.name || ingProd?.nameEg || 'مكون',
            quantityPerUnit: ing.amount,
            unitCost: displayUnitCost,
            lineCost,
          });
        }
        if (bomUnitCost <= 0 && recipe.totalCost > 0) {
          bomUnitCost = roundMoney(recipe.totalCost);
        }
      } else {
        bomUnitCost = roundMoney(getProductBranchStock(prod, branchId).avgCost);
      }

      const sellingPrice = roundMoney(prod.price);
      const unitProfit = subtractMoney(sellingPrice, bomUnitCost);
      const foodCostPct =
        sellingPrice > 0 ? Math.round((bomUnitCost / sellingPrice) * 1000) / 10 : 0;
      const marginPct =
        sellingPrice > 0 ? Math.round((unitProfit / sellingPrice) * 1000) / 10 : 0;

      const perf = salesByProduct.get(prod.id) || {
        soldQty: 0,
        totalRevenue: 0,
        totalObservedCogs: 0,
      };

      const totalProfit =
        perf.soldQty > 0
          ? roundMoney(
              perf.totalRevenue -
                (recipe ? multiplyMoney(bomUnitCost, perf.soldQty) : perf.totalObservedCogs)
            )
          : 0;

      let recommendationAr = 'هامش ربح قوي وصحي وفق تكلفة الخامات الحالية.';
      if (unitProfit <= 0) {
        recommendationAr = 'تنبيه حرج: تكلفة الريسبي تتجاوز سعر البيع! ارفع السعر أو راجع المقادير فوراً.';
      } else if (foodCostPct >= 45 || marginPct < 30) {
        recommendationAr = `تكلفة الخامات مرتفعة (${foodCostPct}%) — يُنصح بتعديل السعر أو تقليل الهالك.`;
      } else if (perf.soldQty >= 5 && marginPct >= 60) {
        recommendationAr = 'صنف نجم (Star): ربحية عالية وإقبال ممتاز — رشحه في أعلى المنيو.';
      } else if (!recipe) {
        recommendationAr = 'يُحسب بناءً على تكلفة الصنف الأساسية (أضف ريسبي لاحتساب أدق).';
      }

      return {
        productId: prod.id,
        recipeId: recipe?.id,
        nameAr: prod.nameEg || prod.nameAr,
        category: prod.category,
        sellingPrice,
        bomOrUnitCost: bomUnitCost,
        unitProfit,
        foodCostPct,
        marginPct,
        soldQty: perf.soldQty,
        totalRevenue: perf.totalRevenue,
        totalProfit,
        hasBomRecipe: Boolean(recipe && recipe.ingredients.length > 0),
        ingredientBreakdown,
        recommendationAr,
      };
    })
    .sort((a, b) => {
      if (a.hasBomRecipe !== b.hasBomRecipe) return a.hasBomRecipe ? -1 : 1;
      return b.totalProfit - a.totalProfit || a.marginPct - b.marginPct;
    });
}
