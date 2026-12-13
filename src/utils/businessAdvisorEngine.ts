import { Product, Order } from '../types';
import { isOrderCountableSale } from './accountingEngine';

export interface BurnRateProductInsight {
  productId: string;
  nameAr: string;
  nameEn: string;
  category: string;
  currentStock: number;
  unit: string;
  unitCost: number;
  sellingPrice: number;
  totalSoldLast7Days: number;
  dailyBurnRate: number; // units consumed per day
  daysUntilStockout: number; // e.g. 2.4 days
  status: 'critical' | 'warning' | 'normal' | 'dead';
  statusAr: string;
  statusEn: string;
  actionRecommendationAr: string;
  actionRecommendationEn: string;
}

export interface BusinessAdvisorReport {
  criticalStockouts: BurnRateProductInsight[];
  warningStockouts: BurnRateProductInsight[];
  deadStockItems: BurnRateProductInsight[];
  totalDeadCapitalEgp: number;
  topMovingItems: BurnRateProductInsight[];
  averageDailySalesUnits: number;
  insightsCount: number;
}

export function analyzeBusinessAdvisor(
  products: Product[],
  orders: Order[]
): BusinessAdvisorReport {
  // 1. Calculate sales per product in countable completed orders
  const productSalesMap = new Map<string, number>();

  orders.forEach((o) => {
    if (isOrderCountableSale(o)) {
      o.items.forEach((item) => {
        const id = item.product.id;
        const current = productSalesMap.get(id) || 0;
        productSalesMap.set(id, current + (item.quantity || 1));
      });
    }
  });

  const insights: BurnRateProductInsight[] = products
    .filter((p) => p.trackStock !== false)
    .map((p) => {
    const soldTotal = productSalesMap.get(p.id) || 0;
    // Approximate daily burn rate based on recent days (minimum 7-day divisor or simulated realistic daily rate)
    const effectiveDays = Math.max(3, Math.min(14, orders.length > 0 ? 7 : 3));
    const dailyRate = Number((soldTotal / effectiveDays).toFixed(2));
    const stock = Number(p.stock) || 0;

    let daysUntilStockout = 999;
    if (dailyRate > 0) {
      daysUntilStockout = Number((stock / dailyRate).toFixed(1));
    } else if (stock === 0) {
      daysUntilStockout = 0;
    }

    let status: BurnRateProductInsight['status'] = 'normal';
    let statusAr = 'طبيعي ومستقر';
    let statusEn = 'Healthy Stock';
    let actionRecommendationAr = 'المخزون متوازن ويكفي دورة التشغيل الاعتيادية';
    let actionRecommendationEn = 'Stock level is healthy and covers typical demand.';

    if (stock <= 0) {
      status = 'critical';
      statusAr = 'منفد بالكامل 🚨';
      statusEn = 'Out of Stock 🚨';
      actionRecommendationAr = 'الصنف نفد تماماً! يوصى بإصدار أمر توريد فوري وإيقاف الصنف مؤقتاً';
      actionRecommendationEn = 'Item is completely stockout! Issue urgent PO to supplier.';
    } else if (dailyRate > 0 && daysUntilStockout <= 3) {
      status = 'critical';
      statusAr = 'خطر نفاد وشيك (أقل من 3 أيام) 🔥';
      statusEn = 'Critical Stockout (<3 Days) 🔥';
      actionRecommendationAr = `يسحب بمعدل ${dailyRate} ${p.unit}/يوم وسينفد خلال ${daysUntilStockout} يوم. اطلب توريداً عاجلاً الآن!`;
      actionRecommendationEn = `Burning at ${dailyRate} ${p.unit}/day. Depletion in ${daysUntilStockout} days. Order restocking now!`;
    } else if (dailyRate > 0 && daysUntilStockout <= 7) {
      status = 'warning';
      statusAr = 'تنبيه إعادة طلب (أقل من أسبوع) ⚠️';
      statusEn = 'Reorder Alert (<7 Days) ⚠️';
      actionRecommendationAr = `متبقي كمية تكفي ${daysUntilStockout} أيام فقط. أدرجه في خطة مشتريات الأسبوع.`;
      actionRecommendationEn = `Covers only ${daysUntilStockout} days. Include in upcoming supplier PO.`;
    } else if (soldTotal === 0 && stock > 0) {
      status = 'dead';
      statusAr = 'صنف راكد بدون حركة ❄️';
      statusEn = 'Dead Stock / Zero Movement ❄️';
      actionRecommendationAr = `مخزون راكد (${stock} ${p.unit}) مجمد رأس مال. أدخله في كومبو ترويجي أو خصم 20% لتصريفه.`;
      actionRecommendationEn = `Dead inventory (${stock} ${p.unit}). Bundle into promotional combo to liquidate tied capital.`;
    }

    return {
      productId: p.id,
      nameAr: p.nameEg || p.nameAr,
      nameEn: p.nameEn || p.nameEg,
      category: p.category,
      currentStock: stock,
      unit: p.unit,
      unitCost: p.cost,
      sellingPrice: p.price,
      totalSoldLast7Days: soldTotal,
      dailyBurnRate: dailyRate,
      daysUntilStockout,
      status,
      statusAr,
      statusEn,
      actionRecommendationAr,
      actionRecommendationEn,
    };
  });

  const criticalStockouts = insights.filter((i) => i.status === 'critical');
  const warningStockouts = insights.filter((i) => i.status === 'warning');
  const deadStockItems = insights.filter((i) => i.status === 'dead');

  const totalDeadCapitalEgp = deadStockItems.reduce(
    (sum, item) => sum + item.currentStock * item.unitCost,
    0
  );

  const topMovingItems = [...insights]
    .filter((i) => i.dailyBurnRate > 0)
    .sort((a, b) => b.dailyBurnRate - a.dailyBurnRate)
    .slice(0, 5);

  const totalSold = Array.from(productSalesMap.values()).reduce((a, b) => a + b, 0);
  const averageDailySalesUnits = Number((totalSold / 7).toFixed(1));

  return {
    criticalStockouts,
    warningStockouts,
    deadStockItems,
    totalDeadCapitalEgp: Number(totalDeadCapitalEgp.toFixed(2)),
    topMovingItems,
    averageDailySalesUnits,
    insightsCount: criticalStockouts.length + warningStockouts.length + deadStockItems.length,
  };
}
