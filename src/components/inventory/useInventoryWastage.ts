// Daily wastage/spoilage log state + submit handler, extracted verbatim
// from InventoryView (Phase 7, step 48). The products/business inputs are
// injected at call time; the callbacks (stock update + audit log) stay in
// InventoryView and are injected under their original names.
import { useState } from 'react';
import type { BusinessActivityMode, Product, UserRole } from '../../types';
import type { SalonGenderMode } from '../../types';
import { readSectorScopedHubState, writeSectorScopedHubState } from '../../utils/sectorHubSync';
import { isDemoTransactionsClearedFor, isResetInProgress } from '../../services/resetService';
import { multiplyMoney } from '../../utils/money';
import { getAvailableStockForBranch } from '../../services/inventoryService';

export interface UseInventoryWastageDeps {
  products: Product[];
  businessType: BusinessActivityMode;
  salonGenderMode: SalonGenderMode | string | undefined;
  activeBranchId?: string;
  onUpdateProductStock: (productId: string, newStock: number) => boolean | void;
  onRecordWasteStock?: (product: Product, quantity: number) => void;
  onRecordAuditLog: (...args: any[]) => void;
  userRole: UserRole;
}

export function useInventoryWastage(deps: UseInventoryWastageDeps) {
  const { products, businessType, salonGenderMode, activeBranchId, onUpdateProductStock, onRecordWasteStock, onRecordAuditLog, userRole } = deps;

  // Daily Wastage & Spoilage Log State (إذن الهالك والتالف اليومي)
  const [wasteProductId, setWasteProductId] = useState<string>(products[0]?.id || '');
  const [wasteQty, setWasteQty] = useState<number>(1);
  const [wasteReason, setWasteReason] = useState<string>('انتهاء صلاحية / تلف طبيعي');
  const [wasteReportedBy, setWasteReportedBy] = useState<string>('مسؤول الوردية / الشيف');
  const [wasteNotes, setWasteNotes] = useState<string>('');
  const [wasteSavedBanner, setWasteSavedBanner] = useState<string | null>(null);
  const buildInitialWastageHistory = (
    targetBusinessType: BusinessActivityMode,
    targetSalonGender?: string
  ) => {
    const saved = readSectorScopedHubState<
      | {
          id: string;
          voucherNo: string;
          date: string;
          productName: string;
          sku: string;
          quantity: number;
          unit: string;
          unitCost: number;
          totalLoss: number;
          reason: string;
          reportedBy: string;
          notes: string;
        }[]
      | null
    >('hisba_inventory_wastage_v2', targetBusinessType, null, targetSalonGender);
    if (Array.isArray(saved)) return saved;
    if (isDemoTransactionsClearedFor(targetBusinessType, targetSalonGender)) return [];
    return [
      {
        id: 'wst-101',
        voucherNo: 'WST-2026-01',
        date: new Date().toLocaleDateString('ar-EG'),
        productName: products[0]?.nameEg || 'صنف أساسي',
        sku: products[0]?.sku || 'SKU-101',
        quantity: 2,
        unit: products[0]?.unit || 'قطعة',
        unitCost: products[0]?.cost || 45,
        totalLoss: (products[0]?.cost || 45) * 2,
        reason:
          targetBusinessType === 'produce_market'
            ? 'فرز يومي واستبعاد ثمار تالفة'
            : targetBusinessType === 'beauty_salon'
            ? 'استهلاك داخلي بالمغسلة والصبغة'
            : 'تلف أثناء التشغيل اليومي',
        reportedBy: 'مسؤول الفرع والمخزن',
        notes: 'تم استبعاده من البيع وخصمه من الرصيد الفعلي',
      },
    ];
  };

  const [wastageHistory, setWastageHistory] = useState<
    {
      id: string;
      voucherNo: string;
      date: string;
      productName: string;
      sku: string;
      quantity: number;
      unit: string;
      unitCost: number;
      totalLoss: number;
      reason: string;
      reportedBy: string;
      notes: string;
    }[]
  >(() => buildInitialWastageHistory(businessType, salonGenderMode));

  const handleRecordWastageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetProd = products.find((p) => p.id === wasteProductId) || products[0];
    if (!targetProd || wasteQty <= 0) return;

    // ACCOUNTING (audit H-02): waste must be measured and deducted on the same branch slot,
    // exactly like a sale — never from the company-level `product.stock` figure (which can be
    // another branch's last-traded number). Prefer the shared waste path (deductProductStock
    // with FEFO batches); fall back to a branch-scoped absolute set for older hosts that do
    // not inject it. The audit entry is classified as waste so Reports counts it (ReportsView
    // filters on actionType 'waste_item' / isWaste), not as a stocktake adjustment.
    const availableInBranch = getAvailableStockForBranch(targetProd, activeBranchId);
    if (onRecordWasteStock) {
      onRecordWasteStock(targetProd, wasteQty);
    } else {
      const newStock = Math.max(0, availableInBranch - wasteQty);
      const stockUpdated = onUpdateProductStock(targetProd.id, newStock);
      if (stockUpdated === false) return;
    }

    const lossAmount = multiplyMoney(wasteQty, targetProd.cost);
    const entry = {
      id: `wst-${Date.now()}`,
      voucherNo: `WST-${new Date().getFullYear()}-${String(wastageHistory.length + 1).padStart(4, '0')}`,
      date:
        new Date().toLocaleDateString('ar-EG') +
        ' · ' +
        new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }),
      productName: targetProd.nameEg,
      sku: targetProd.sku,
      quantity: wasteQty,
      unit: targetProd.unit,
      unitCost: targetProd.cost,
      totalLoss: lossAmount,
      reason: wasteReason,
      reportedBy: wasteReportedBy || 'مسؤول الفرع',
      notes: wasteNotes || 'إذن إعدام هالك معتمد',
    };

    const nextHistory = [entry, ...wastageHistory];
    setWastageHistory(nextHistory);
    if (!isResetInProgress()) {
      writeSectorScopedHubState(
        'hisba_inventory_wastage_v2',
        businessType,
        nextHistory,
        salonGenderMode
      );
    }
    if (onRecordAuditLog) {
      onRecordAuditLog({
        // ACCOUNTING (audit H-02): classified as waste (was 'stocktake_adjustment' with
        // isWaste:false, so Reports' waste filter never counted this path).
        actionType: 'waste_item',
        title: `إذن إعدام هالك وتالف (${entry.voucherNo}) — ${targetProd.nameEg}`,
        description: `خصم ${wasteQty} ${targetProd.unit} (${wasteReason})`,
        cashierName: wasteReportedBy || 'مسؤول المخزن',
        approvedBy: userRole === 'admin' ? 'المالك' : 'مدير الفرع',
        amountImpact: lossAmount,
        isWaste: true,
      });
    }

    setWasteSavedBanner(
      `تم تسجيل إذن هالك (${entry.voucherNo}) لصنف (${targetProd.nameEg}) وخصم (${wasteQty} ${targetProd.unit}) من الرصيد الفعلي`
    );
    setWasteQty(1);
    setWasteNotes('');
    setTimeout(() => setWasteSavedBanner(null), 4000);
  };

  return {
    wasteProductId, setWasteProductId,
    wasteQty, setWasteQty,
    wasteReason, setWasteReason,
    wasteReportedBy, setWasteReportedBy,
    wasteNotes, setWasteNotes,
    wasteSavedBanner, setWasteSavedBanner,
    wastageHistory, setWastageHistory,
    handleRecordWastageSubmit,
    buildInitialWastageHistory,
  };
}
