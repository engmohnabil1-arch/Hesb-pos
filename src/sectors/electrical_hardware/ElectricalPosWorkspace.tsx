import React, { useMemo, useState } from 'react';
import {
  Barcode,
  Calculator,
  Package,
  Plus,
  Ruler,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import type { Currency, Dialect, Product, QuickItemInput, UserRole } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { TouchNumpad } from '../../components/pos/TouchNumpad';
import { HardwareElectricalPanel } from '../../components/HardwareElectricalPanel';

export interface ElectricalPosWorkspaceProps {
  products: Product[];
  categories: ProductTileGridCategory[];
  favorites?: Product[];
  onToggleFavorite?: (product: Product) => void;
  bestSellerIds?: string[];
  currency: Currency;
  dialect: Dialect;
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onActivateProduct: (product: Product) => void;
  isOutOfStock: (product: Product) => boolean;
  userRole: UserRole;
  isTouchLayout: boolean;
  onAddQuickItemToCart: (params: QuickItemInput) => void;
}

type ElectricalTab = 'catalog' | 'cable_cut' | 'serial_warranty';

const QUICK_METER_PRESETS = [
  { label: '5 م', value: '5' },
  { label: '10 م', value: '10' },
  { label: '15 م', value: '15' },
  { label: '25 م', value: '25' },
  { label: '50 م', value: '50' },
  { label: 'لفة 100 م', value: '100' },
];

export const ElectricalPosWorkspace: React.FC<ElectricalPosWorkspaceProps> = ({
  products,
  categories,
  favorites,
  onToggleFavorite,
  bestSellerIds,
  currency,
  dialect,
  selectedCategoryId,
  onSelectCategory,
  onActivateProduct,
  isOutOfStock,
  userRole,
  isTouchLayout,
  onAddQuickItemToCart,
}) => {
  const isAdmin = userRole !== 'cashier';
  const [activeTab, setActiveTab] = useState<ElectricalTab>('catalog');

  const wireProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          p.category === 'specialty_beans' ||
          p.nameAr.includes('سلك') ||
          p.nameAr.includes('كابل') ||
          p.nameAr.includes('بكرة')
      ),
    [products]
  );

  const serializedProducts = useMemo(
    () =>
      products.filter(
        (p) =>
          (Array.isArray(p.serialNumbers) && p.serialNumbers.length > 0) ||
          p.nameAr.includes('ضمان') ||
          p.category === 'pastries' ||
          p.category === 'gear'
      ),
    [products]
  );

  const [selectedWireId, setSelectedWireId] = useState<string>(() => wireProducts[0]?.id || '');
  const activeWire =
    wireProducts.find((p) => p.id === selectedWireId) || wireProducts[0] || products[0];

  const [metersInput, setMetersInput] = useState<string>('15');
  const [meterUnitPrice, setMeterUnitPrice] = useState<string>(() =>
    activeWire ? String(Math.max(5, Math.round(activeWire.price / 100))) : '18'
  );
  const [warrantyMonths, setWarrantyMonths] = useState<number>(12);
  const [tradeDiscountPct, setTradeDiscountPct] = useState<number>(0);

  const [selectedSerialByProduct, setSelectedSerialByProduct] = useState<Record<string, string>>(
    {}
  );
  const [serialPromptProduct, setSerialPromptProduct] = useState<Product | null>(null);
  const [promptSerialChoice, setPromptSerialChoice] = useState<string>('');
  const [promptCustomSerial, setPromptCustomSerial] = useState<string>('');
  const [promptWarrantyMonths, setPromptWarrantyMonths] = useState<number>(12);

  const handleSelectWire = (prod: Product) => {
    setSelectedWireId(prod.id);
    const estMeterPrice = prod.unit.includes('100')
      ? Math.max(1, Math.round(prod.price / 100))
      : prod.unit.includes('5 متر')
      ? Math.max(1, Math.round(prod.price / 5))
      : prod.price;
    setMeterUnitPrice(String(estMeterPrice));
  };

  const metersNum = Math.max(0, Number(metersInput) || 0);
  const unitPriceNum = Math.max(0, Number(meterUnitPrice) || 0);
  const grossCutTotal = metersNum * unitPriceNum;
  const netCutTotal = Math.round(grossCutTotal * (1 - tradeDiscountPct / 100) * 100) / 100;

  // AUDIT H-09: a cut is a real stock movement. Wires are stocked in rolls (100 m / 5 m), so the
  // cart quantity must be expressed in the product's own stock unit — never as a phantom metre.
  const metersPerStockUnitOf = (wire: Product): number =>
    wire.unit.includes('100') ? 100 : wire.unit.includes('5 متر') ? 5 : 1;

  const wireSourceFor = (wire: Product, meters: number, total: number) => {
    const stockQty = meters / metersPerStockUnitOf(wire);
    return {
      productId: wire.id,
      quantity: stockQty,
      unitPrice: Math.round((total / stockQty) * 100) / 100,
      warrantyMonths,
    };
  };

  const handleAddCableCutToCart = () => {
    if (!activeWire || metersNum <= 0 || netCutTotal <= 0) return;
    onAddQuickItemToCart({
      nameAr: `${activeWire.nameAr} — قص ${metersNum} متر`,
      price: netCutTotal,
      unit: `قص ${metersNum} متر`,
      notes: [
        `سعر المتر: ${unitPriceNum}`,
        tradeDiscountPct > 0 ? `خصم فني ${tradeDiscountPct}%` : null,
        warrantyMonths > 0 ? `ضمان ${warrantyMonths} شهر` : null,
      ]
        .filter(Boolean)
        .join(' | '),
      source: wireSourceFor(activeWire, metersNum, netCutTotal),
    });
  };

  const tabBtnClass = (tab: ElectricalTab) =>
    `pos-touch-target shrink-0 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
      activeTab === tab
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] shadow-sm'
        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-low)]'
    }`;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
      {/* Primary Electrical Selling Mode Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('catalog')}
            className={tabBtnClass('catalog')}
          >
            <Package className="h-4 w-4 shrink-0" />
            <span>الأصناف والباركود</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('cable_cut')}
            className={tabBtnClass('cable_cut')}
          >
            <Ruler className="h-4 w-4 shrink-0" />
            <span>قص السلك بالمتر واللفة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('serial_warranty')}
            className={tabBtnClass('serial_warranty')}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>السيريال وشهادات الضمان ({serializedProducts.length})</span>
          </button>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] px-2">
          <Wrench className="h-3.5 w-3.5 text-[var(--md-sys-color-primary)]" />
          <span>وضع الكهرباء والعدد — باركود + قص بالمتر + ضمان</span>
        </div>
      </div>

      {/* Tab 1: Fast Catalog + Quick Cable Cut Strip */}
      {activeTab === 'catalog' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          {wireProducts.length > 0 && (
            <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                <Calculator className="h-4 w-4 text-[var(--md-sys-color-primary)] shrink-0" />
                <span>قص سريع بالمتر:</span>
                <select
                  value={activeWire?.id || ''}
                  onChange={(e) => {
                    const found = wireProducts.find((p) => p.id === e.target.value);
                    if (found) handleSelectWire(found);
                  }}
                  aria-label="اختيار السلك للقص"
                  className="pos-touch-target-sm h-9 max-w-[220px] rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                >
                  {wireProducts.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.nameAr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {['5', '10', '20', '50'].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      const qty = Number(m);
                      const pricePerM = Math.max(0, Number(meterUnitPrice) || 18);
                      const total = Math.round(qty * pricePerM * 100) / 100;
                      if (activeWire && total > 0) {
                        onAddQuickItemToCart({
                          nameAr: `${activeWire.nameAr} — قص ${qty} متر`,
                          price: total,
                          unit: `قص ${qty} متر`,
                          notes: `سعر المتر: ${pricePerM}`,
                          source: wireSourceFor(activeWire, qty, total),
                        });
                      }
                    }}
                    className="pos-touch-target-sm h-9 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-primary-container)]/50 hover:bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-extrabold cursor-pointer transition-colors"
                  >
                    + {m} متر
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setActiveTab('cable_cut')}
                  className="pos-touch-target-sm h-9 px-3 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-extrabold cursor-pointer flex items-center gap-1"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  <span>مقاس مخصص</span>
                </button>
              </div>
            </div>
          )}

          <ProductTileGrid
            showSearch={false}
            favorites={favorites}
            onToggleFavorite={onToggleFavorite}
            bestSellerIds={bestSellerIds}
            products={products}
            categories={categories}
            currency={currency}
            dialect={dialect}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={onSelectCategory}
            onActivateProduct={(prod) => {
              const serials = prod.serialNumbers || [];
              if (serials.length > 0) {
                setSerialPromptProduct(prod);
                setPromptSerialChoice(serials[0] || '');
                setPromptCustomSerial('');
                setPromptWarrantyMonths(12);
                return;
              }
              onActivateProduct(prod);
            }}
            isOutOfStock={isOutOfStock}
          />
        </div>
      )}

      {/* Tab 2: Dedicated Meter / Roll Cutting Workspace with Touch Numpad */}
      {activeTab === 'cable_cut' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 space-y-3">
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2">
                  <Ruler className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                  <span>1. اختر السلك / الكابل / البكرة</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(wireProducts.length > 0 ? wireProducts : products).map((prod) => {
                    const isSelected = activeWire?.id === prod.id;
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => handleSelectWire(prod)}
                        className={`pos-touch-target rounded-xl border p-3 text-right transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                            : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-surface-container)]'
                        }`}
                      >
                        <div className="text-xs font-extrabold line-clamp-2">{prod.nameAr}</div>
                        <div className="mt-1 flex items-center justify-between text-[11px] font-bold opacity-85">
                          <span>{prod.unit}</span>
                          <span className="font-mono tabular-nums">
                            {formatCurrency(prod.price, currency, dialect)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      سعر المتر الواحد:
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      step="0.5"
                      readOnly={!isAdmin}
                      value={meterUnitPrice}
                      onChange={(e) => isAdmin && setMeterUnitPrice(e.target.value)}
                      className={`pos-touch-target-sm w-full h-10 rounded-xl border px-3 text-center font-mono tabular-nums text-sm font-extrabold ${
                        isAdmin
                          ? 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                          : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] cursor-not-allowed'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      الضمان على الفاتورة:
                    </label>
                    <select
                      value={warrantyMonths}
                      onChange={(e) => setWarrantyMonths(Number(e.target.value) || 0)}
                      className="pos-touch-target-sm w-full h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                    >
                      <option value={0}>بدون ضمان</option>
                      <option value={12}>ضمان سنة (12 شهر)</option>
                      <option value={24}>ضمان سنتين (24 شهر)</option>
                      <option value={60}>ضمان 5 سنوات (60 شهر)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      خصم فني/مقاول:
                    </label>
                    <select
                      value={tradeDiscountPct}
                      onChange={(e) => setTradeDiscountPct(Number(e.target.value) || 0)}
                      className="pos-touch-target-sm w-full h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                    >
                      <option value={0}>سعر قطاعي (0%)</option>
                      <option value={5}>خصم صنايعي (5%)</option>
                      <option value={10}>خصم مقاول (10%)</option>
                    </select>
                  </div>
                </div>

                <div className="rounded-xl bg-[var(--md-sys-color-primary-container)]/50 border border-[var(--md-sys-color-primary)]/30 p-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)]">
                    <span>الإجمالي لقص </span>
                    <span className="font-mono font-black text-[var(--md-sys-color-primary)]">
                      {metersNum} متر
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-lg font-black text-[var(--md-sys-color-primary)]">
                    {formatCurrency(netCutTotal, currency, dialect)}
                  </div>
                </div>
              </div>

              <HardwareElectricalPanel
                isAdmin={isAdmin}
                products={products}
                onAddQuickItemToCart={onAddQuickItemToCart}
              />
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. أدخل الطول بالمتر (تاتش سريع)"
                unitLabel="متر"
                value={metersInput}
                onChange={setMetersInput}
                presets={QUICK_METER_PRESETS}
                onConfirm={handleAddCableCutToCart}
                confirmLabel={`إضافة ${metersNum} متر (${formatCurrency(netCutTotal, currency, dialect)})`}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Serialized Equipment & Warranty Tagging */}
      {activeTab === 'serial_warranty' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pe-1">
          {serializedProducts.map((prod) => {
            const serials = prod.serialNumbers || [];
            const chosenSerial = selectedSerialByProduct[prod.id] || serials[0] || '';
            return (
              <div
                key={prod.id}
                className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                      {prod.nameAr}
                    </span>
                    <span className="rounded-md bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-2 py-0.5 font-mono text-[10px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                      {prod.sku}
                    </span>
                  </div>

                  {serials.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1">
                        <Barcode className="h-3.5 w-3.5" />
                        <span>اختر السيريال:</span>
                      </span>
                      {serials.map((sn) => {
                        const active = chosenSerial === sn;
                        return (
                          <button
                            key={sn}
                            type="button"
                            onClick={() =>
                              setSelectedSerialByProduct((prev) => ({ ...prev, [prod.id]: sn }))
                            }
                            className={`pos-touch-target-sm h-8 px-2.5 rounded-lg border font-mono text-[11px] font-bold cursor-pointer ${
                              active
                                ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                                : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                            }`}
                          >
                            {sn}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={selectedSerialByProduct[prod.id] || ''}
                        onChange={(e) =>
                          setSelectedSerialByProduct((prev) => ({
                            ...prev,
                            [prod.id]: e.target.value,
                          }))
                        }
                        placeholder="أدخل رقم السيريال يدوياً (اختياري)…"
                        className="pos-touch-target-sm h-9 w-full sm:w-72 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 font-mono text-xs text-[var(--md-sys-color-on-surface)]"
                      />
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono tabular-nums text-sm font-black text-[var(--md-sys-color-primary)]">
                    {formatCurrency(prod.price, currency, dialect)}
                  </span>
                  <button
                    type="button"
                    disabled={isOutOfStock(prod)}
                    onClick={() => {
                      const sn = chosenSerial.trim();
                      if (sn) {
                        onAddQuickItemToCart({
                          nameAr: `${prod.nameAr} [S/N: ${sn}]`,
                          price: prod.price,
                          unit: prod.unit,
                          notes: `سيريال: ${sn} — ضمان ساري`,
                          // AUDIT H-09: a serialised unit is a real, single-piece stock movement.
                          source: {
                            productId: prod.id,
                            quantity: 1,
                            unitPrice: prod.price,
                            serialNumber: sn,
                          },
                        });
                      } else {
                        onActivateProduct(prod);
                      }
                    }}
                    className="pos-touch-target h-10 px-4 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-extrabold cursor-pointer flex items-center gap-1.5 disabled:opacity-45"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{chosenSerial ? 'إضافة بالسيريال' : 'إضافة للفاتورة'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {serialPromptProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="تحديد السيريال والضمان"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface)] p-4 shadow-2xl space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-[var(--md-sys-color-primary)] flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  <span>تحديد السيريال ومدة الضمان</span>
                </div>
                <h4 className="mt-1 text-sm font-black text-[var(--md-sys-color-on-surface)]">
                  {serialPromptProduct.nameAr}
                </h4>
              </div>
              <span className="font-mono tabular-nums text-sm font-black text-[var(--md-sys-color-primary)]">
                {formatCurrency(serialPromptProduct.price, currency, dialect)}
              </span>
            </div>

            {(serialPromptProduct.serialNumbers || []).length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                  اختر السيريال المتاح من المخزون:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(serialPromptProduct.serialNumbers || []).map((sn) => {
                    const active = promptSerialChoice === sn && !promptCustomSerial.trim();
                    return (
                      <button
                        key={sn}
                        type="button"
                        onClick={() => {
                          setPromptSerialChoice(sn);
                          setPromptCustomSerial('');
                        }}
                        className={`pos-touch-target-sm h-9 px-3 rounded-xl border font-mono text-xs font-bold cursor-pointer ${
                          active
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)]'
                        }`}
                      >
                        {sn}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  أو سيريال مخصص:
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={promptCustomSerial}
                  onChange={(e) => setPromptCustomSerial(e.target.value)}
                  placeholder="S/N يدوي (اختياري)"
                  className="pos-touch-target-sm h-10 w-full rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3 font-mono text-xs text-[var(--md-sys-color-on-surface)]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                  مدة الضمان على الفاتورة:
                </label>
                <select
                  value={promptWarrantyMonths}
                  onChange={(e) => setPromptWarrantyMonths(Number(e.target.value) || 0)}
                  className="pos-touch-target-sm h-10 w-full rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                >
                  <option value={0}>بدون ضمان</option>
                  <option value={12}>ضمان سنة (12 شهر)</option>
                  <option value={24}>ضمان سنتين (24 شهر)</option>
                  <option value={60}>ضمان 5 سنوات (60 شهر)</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[var(--md-sys-color-outline-variant)]">
              <button
                type="button"
                onClick={() => setSerialPromptProduct(null)}
                className="pos-touch-target-sm h-10 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={() => {
                  onActivateProduct(serialPromptProduct);
                  setSerialPromptProduct(null);
                }}
                className="pos-touch-target-sm h-10 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-bold text-[var(--md-sys-color-on-surface)] cursor-pointer"
              >
                إضافة بدون سيريال
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosenSn = (promptCustomSerial.trim() || promptSerialChoice.trim());
                  if (!chosenSn) {
                    onActivateProduct(serialPromptProduct);
                  } else {
                    onAddQuickItemToCart({
                      nameAr: `${serialPromptProduct.nameAr} [S/N: ${chosenSn}]`,
                      price: serialPromptProduct.price,
                      unit: serialPromptProduct.unit,
                      notes:
                        promptWarrantyMonths > 0
                          ? `سيريال: ${chosenSn} — ضمان ${promptWarrantyMonths} شهر`
                          : `سيريال: ${chosenSn}`,
                      source: {
                        productId: serialPromptProduct.id,
                        quantity: 1,
                        unitPrice: serialPromptProduct.price,
                        serialNumber: chosenSn,
                        warrantyMonths: promptWarrantyMonths > 0 ? promptWarrantyMonths : undefined,
                      },
                    });
                  }
                  setSerialPromptProduct(null);
                }}
                className="pos-touch-target h-10 px-4 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-extrabold cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة بالسيريال</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
