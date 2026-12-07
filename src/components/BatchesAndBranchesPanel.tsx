import React, { useMemo, useState } from 'react';
import {
  Boxes,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Building2,
  Layers,
} from 'lucide-react';
import { Branch, Currency, Dialect, InventoryBatchLot, Product } from '../types';
import { getProductBranchStock } from '../services/inventoryService';
import { formatCurrency } from '../utils/formatters';
import {
  EmptyStateView,
  Md3DataTableShell,
  Md3KpiGrid,
  MetricCell,
  StatusIndicator,
} from './ui/SaasPrimitives';

interface BatchesAndBranchesPanelProps {
  products: Product[];
  branches: Branch[];
  currentBranch: Branch;
  currency: Currency;
  dialect: Dialect;
  onAddBatchLot?: (params: {
    productId: string;
    branchId: string;
    branchName: string;
    batchNumber: string;
    quantity: number;
    unitCost: number;
    expiryDate?: string;
    supplierName?: string;
  }) => void;
}

export const BatchesAndBranchesPanel: React.FC<BatchesAndBranchesPanelProps> = ({
  products,
  branches,
  currentBranch,
  currency,
  dialect,
  onAddBatchLot,
}) => {
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [subPanel, setSubPanel] = useState<'batches' | 'branch_matrix'>('batches');

  // Add batch form state
  const [lotProductId, setLotProductId] = useState<string>(products[0]?.id || '');
  const [lotBranchId, setLotBranchId] = useState<string>(currentBranch.id);
  const [lotNumber, setLotNumber] = useState<string>('');
  const [lotQty, setLotQty] = useState<number>(10);
  const [lotCost, setLotCost] = useState<number>(products[0]?.cost || 0);
  const [lotExpiry, setLotExpiry] = useState<string>('');
  const [lotSupplier, setLotSupplier] = useState<string>('');
  const [savedNotice, setSavedNotice] = useState<string>('');

  const allBatches = useMemo(() => {
    const list: Array<InventoryBatchLot & { productName: string; productUnit: string; productSku: string }> = [];
    for (const p of products) {
      if (!Array.isArray(p.batches)) continue;
      for (const b of p.batches) {
        if (branchFilter !== 'all' && b.branchId !== branchFilter) continue;
        list.push({
          ...b,
          productName: p.nameEg || p.nameAr,
          productUnit: p.unit,
          productSku: p.sku,
        });
      }
    }
    // FEFO sort: active lots first, soonest expiry first
    return list.sort((a, b) => {
      if ((a.remainingQty > 0) !== (b.remainingQty > 0)) {
        return a.remainingQty > 0 ? -1 : 1;
      }
      if (a.expiryDate && b.expiryDate && a.expiryDate !== b.expiryDate) {
        return a.expiryDate.localeCompare(b.expiryDate);
      }
      if (a.expiryDate && !b.expiryDate) return -1;
      if (!a.expiryDate && b.expiryDate) return 1;
      return b.receivedAtIso.localeCompare(a.receivedAtIso);
    });
  }, [products, branchFilter]);

  const nowMs = Date.now();
  const getExpiryInfo = (expiryDate?: string) => {
    if (!expiryDate) {
      return { daysLeft: null as number | null, tone: 'neutral' as const, label: 'بدون تاريخ انتهاء' };
    }
    const expMs = new Date(expiryDate).getTime();
    if (!Number.isFinite(expMs)) {
      return { daysLeft: null, tone: 'neutral' as const, label: expiryDate };
    }
    const daysLeft = Math.ceil((expMs - nowMs) / (1000 * 60 * 60 * 24));
    if (daysLeft < 0) {
      return { daysLeft, tone: 'danger' as const, label: `منتهية منذ ${Math.abs(daysLeft)} يوم` };
    }
    if (daysLeft <= 14) {
      return { daysLeft, tone: 'danger' as const, label: `خطر: متبقي ${daysLeft} يوم` };
    }
    if (daysLeft <= 30) {
      return { daysLeft, tone: 'warning' as const, label: `قريب: متبقي ${daysLeft} يوم` };
    }
    return { daysLeft, tone: 'success' as const, label: `سارية (${daysLeft} يوم)` };
  };

  const kpis = useMemo(() => {
    const active = allBatches.filter((b) => b.remainingQty > 0);
    let expiringSoon = 0;
    let expired = 0;
    for (const b of active) {
      const info = getExpiryInfo(b.expiryDate);
      if (info.daysLeft !== null) {
        if (info.daysLeft < 0) expired += 1;
        else if (info.daysLeft <= 30) expiringSoon += 1;
      }
    }
    const totalValuationAllBranches = products.reduce((sum, p) => {
      if (branches.length <= 1) {
        return sum + Math.max(0, p.stock) * Math.max(0, p.cost);
      }
      return (
        sum +
        branches.reduce((bSum, br) => {
          const snap =
            br.id === currentBranch.id
              ? { stock: p.stock, avgCost: p.cost }
              : getProductBranchStock(p, br.id);
          return bSum + Math.max(0, snap.stock) * Math.max(0, snap.avgCost);
        }, 0)
      );
    }, 0);
    return {
      activeLotsCount: active.length,
      expiringSoon,
      expired,
      totalValuationAllBranches,
    };
  }, [allBatches, products, branches, currentBranch.id]);

  const handleSubmitLot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddBatchLot || !lotProductId || lotQty <= 0) return;
    const br = branches.find((b) => b.id === lotBranchId) || currentBranch;
    const targetProd = products.find((p) => p.id === lotProductId);
    onAddBatchLot({
      productId: lotProductId,
      branchId: br.id,
      branchName: br.name,
      batchNumber: lotNumber.trim() || `LOT-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`,
      quantity: lotQty,
      unitCost: lotCost > 0 ? lotCost : targetProd?.cost || 0,
      expiryDate: lotExpiry || undefined,
      supplierName: lotSupplier || undefined,
    });
    setLotNumber('');
    setLotExpiry('');
    setSavedNotice(`تم تسجيل التشغيلة وإضافتها لمخزن «${br.name}» بنجاح (تتبع FEFO مفعل).`);
    setTimeout(() => setSavedNotice(''), 4000);
  };

  return (
    <div className="space-y-4">
      <div className="md3-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="md3-segmented">
          <button
            type="button"
            onClick={() => setSubPanel('batches')}
            className={`flex items-center gap-1.5 cursor-pointer ${subPanel === 'batches' ? 'is-active' : ''}`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            <span>الدفعات وتواريخ الصلاحية (Batch/Lot FEFO)</span>
          </button>
          <button
            type="button"
            onClick={() => setSubPanel('branch_matrix')}
            className={`flex items-center gap-1.5 cursor-pointer ${subPanel === 'branch_matrix' ? 'is-active' : ''}`}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>مقارنة أرصدة وتكلفة الفروع ({branches.length})</span>
          </button>
        </div>

        <select
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="h-9 rounded-full border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-bold"
        >
          <option value="all">كل الفروع والمخازن</option>
          {branches.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      </div>

      <Md3KpiGrid columnsClass="grid-cols-2 md:grid-cols-4">
        <MetricCell
          label="تشغيلات / دفعات نشطة"
          value={kpis.activeLotsCount}
          icon={<Layers className="h-4 w-4 text-[var(--md-sys-color-primary)]" />}
          footnote="تُصرف تلقائياً بالأقرب انتهاءً (FEFO)"
        />
        <MetricCell
          label="تنتهي خلال 30 يوماً"
          value={kpis.expiringSoon}
          tone={kpis.expiringSoon > 0 ? 'warning' : 'success'}
          footnote="أولوية صرف وعروض تصريف"
        />
        <MetricCell
          label="دفعات منتهية الصلاحية"
          value={kpis.expired}
          tone={kpis.expired > 0 ? 'danger' : 'default'}
          footnote="تستلزم إذن إعدام هالك"
        />
        <MetricCell
          label="إجمالي تقييم المخزون (كل الفروع)"
          value={formatCurrency(kpis.totalValuationAllBranches, currency, dialect)}
          tone="obsidian"
          footnote="محسوب بمتوسط التكلفة المرجح لكل فرع"
        />
      </Md3KpiGrid>

      {savedNotice && (
        <div className="rounded-2xl bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/35 border border-[var(--md-sys-color-primary-container)] dark:border-[var(--md-sys-color-primary)]/60 p-3 text-xs font-bold text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {subPanel === 'batches' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Add New Lot Form */}
          {onAddBatchLot && (
            <form onSubmit={handleSubmitLot} className="lg:col-span-4 md3-card p-5 space-y-3 text-xs">
              <div className="flex items-center gap-2 pb-2.5 border-b border-[var(--md-sys-color-outline-variant)]">
                <Plus className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                <h3 className="font-extrabold text-sm">تسجيل دفعة / تشغيلة جديدة</h3>
              </div>

              <div>
                <label className="block font-bold mb-1">الصنف / الخامة / الزيت العطري:</label>
                <select
                  value={lotProductId}
                  onChange={(e) => {
                    const p = products.find((x) => x.id === e.target.value);
                    setLotProductId(e.target.value);
                    if (p) setLotCost(p.cost);
                  }}
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-semibold"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nameEg} ({p.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">الفرع / المخزن المستلم:</label>
                <select
                  value={lotBranchId}
                  onChange={(e) => setLotBranchId(e.target.value)}
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-semibold"
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">رقم التشغيلة (Lot #):</label>
                  <input
                    type="text"
                    dir="ltr"
                    value={lotNumber}
                    onChange={(e) => setLotNumber(e.target.value)}
                    placeholder="LOT-2026-01"
                    className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">تاريخ الانتهاء (EXP):</label>
                  <input
                    type="date"
                    value={lotExpiry}
                    onChange={(e) => setLotExpiry(e.target.value)}
                    className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">الكمية الواردة:</label>
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={lotQty}
                    onChange={(e) => setLotQty(Number(e.target.value))}
                    className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">تكلفة الوحدة لهذه الدفعة:</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={lotCost}
                    onChange={(e) => setLotCost(Number(e.target.value))}
                    className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">المورد / المصدر (اختياري):</label>
                <input
                  type="text"
                  value={lotSupplier}
                  onChange={(e) => setLotSupplier(e.target.value)}
                  placeholder="اسم المورد أو رقم الفاتورة"
                  className="w-full h-9 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3"
                />
              </div>

              <button
                type="submit"
                className="w-full h-10 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer"
              >
                إضافة الدفعة للمخزن
              </button>
            </form>
          )}

          {/* Batches Table */}
          <div className={onAddBatchLot ? 'lg:col-span-8' : 'lg:col-span-12'}>
            {allBatches.length === 0 ? (
              <EmptyStateView
                icon={<Boxes className="h-5 w-5" />}
                title="لا توجد دفعات (Batch/Lot) مسجلة بعد"
                description="عند استلام بضاعة من الموردين أو تسجيل تشغيلة جديدة ستظهر هنا بتكلفتها وتاريخ صلاحيتها وتُصرف تلقائياً بنظام FEFO."
              />
            ) : (
              <Md3DataTableShell
                title="سجل الدفعات والتشغيلات (مرتب بالأقرب انتهاءً FEFO)"
                meta={`${allBatches.length} تشغيلة`}
              >
                <table className="md3-table is-compact">
                  <thead>
                    <tr>
                      <th>التشغيلة</th>
                      <th>الصنف</th>
                      <th>الفرع</th>
                      <th>المتبقي / الوارد</th>
                      <th>تكلفة الوحدة</th>
                      <th>الصلاحية</th>
                    </tr>
                  </thead>
                  <tbody>
                    {allBatches.map((lot) => {
                      const exp = getExpiryInfo(lot.expiryDate);
                      return (
                        <tr key={lot.id}>
                          <td>
                            <div className="font-mono font-extrabold text-[var(--md-sys-color-primary)]">
                              {lot.batchNumber}
                            </div>
                            <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                              {lot.supplierName || lot.grnRef || 'تشغيلة مخزنية'}
                            </div>
                          </td>
                          <td className="font-bold">{lot.productName}</td>
                          <td className="text-xs font-semibold">{lot.branchName}</td>
                          <td className="font-mono tabular-nums font-bold">
                            <span className={lot.remainingQty <= 0 ? 'opacity-50' : 'text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]'}>
                              {lot.remainingQty}
                            </span>{' '}
                            / {lot.receivedQty} {lot.productUnit}
                          </td>
                          <td className="font-mono tabular-nums font-bold">
                            {formatCurrency(lot.unitCost, currency, dialect)}
                          </td>
                          <td>
                            <StatusIndicator
                              tone={lot.remainingQty <= 0 ? 'neutral' : exp.tone}
                              label={lot.remainingQty <= 0 ? 'منصرفة بالكامل' : exp.label}
                              icon={
                                exp.tone === 'danger' && lot.remainingQty > 0 ? (
                                  <AlertTriangle className="h-3 w-3" />
                                ) : undefined
                              }
                            />
                            {lot.expiryDate && (
                              <div className="font-mono text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                                {lot.expiryDate}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Md3DataTableShell>
            )}
          </div>
        </div>
      ) : (
        <Md3DataTableShell
          title="مصفوفة فصل الرصيد ومتوسط التكلفة حسب كل فرع"
          meta={`${products.length} صنف × ${branches.length} فرع`}
        >
          <table className="md3-table is-compact">
            <thead>
              <tr>
                <th>الصنف</th>
                <th>الوحدة</th>
                {branches.map((br) => (
                  <th key={br.id}>
                    {br.name} {br.id === currentBranch.id ? '(النشط)' : ''}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {products.slice(0, 80).map((prod) => (
                <tr key={prod.id}>
                  <td className="font-bold">{prod.nameEg}</td>
                  <td className="text-xs text-[var(--md-sys-color-on-surface-variant)]">{prod.unit}</td>
                  {branches.map((br) => {
                    const snap =
                      br.id === currentBranch.id
                        ? { stock: prod.stock, avgCost: prod.cost }
                        : getProductBranchStock(prod, br.id);
                    return (
                      <td key={br.id} className="font-mono tabular-nums text-xs">
                        <div className="font-extrabold text-[var(--md-sys-color-on-surface)]">
                          {snap.stock} {prod.unit}
                        </div>
                        <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)]">
                          تكلفة: {snap.avgCost.toFixed(2)}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Md3DataTableShell>
      )}
    </div>
  );
};
