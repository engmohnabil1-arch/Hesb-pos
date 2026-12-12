import React, { useMemo, useState } from 'react';
import { AlertTriangle, Barcode, CalendarClock, Layers, PackageCheck, SearchCheck } from 'lucide-react';
import type { Currency, Dialect, Product } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { TouchNumpad } from '../../components/pos/TouchNumpad';

export interface SupermarketPosWorkspaceProps {
  products: Product[];
  categories: ProductTileGridCategory[];
  favorites?: Product[];
  onToggleFavorite?: (product: Product) => void;
  bestSellerIds?: string[];
  currency: Currency;
  dialect: Dialect;
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onActivateProduct: (product: Product, customQty?: number) => void;
  onAddProductWithOptions: (
    product: Product,
    customQty?: number,
    options?: { notes?: string; appliedUnitPrice?: number }
  ) => void;
  isOutOfStock: (product: Product) => boolean;
}

type SupermarketTab = 'fast_scan' | 'bulk_numpad' | 'expiry_alerts';

const QTY_MULTIPLIERS = [1, 2, 3, 6, 12];

export const SupermarketPosWorkspace: React.FC<SupermarketPosWorkspaceProps> = ({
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
  onAddProductWithOptions,
  isOutOfStock,
}) => {
  const [activeTab, setActiveTab] = useState<SupermarketTab>('fast_scan');
  const [qtyMultiplier, setQtyMultiplier] = useState<number>(1);
  const [priceCheckMode, setPriceCheckMode] = useState<boolean>(false);
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [selectedBulkProductId, setSelectedBulkProductId] = useState<string>(
    () => products[0]?.id || ''
  );
  const [bulkQtyInput, setBulkQtyInput] = useState<string>('6');

  const bulkProduct =
    products.find((p) => p.id === selectedBulkProductId) || products[0] || null;
  const bulkQtyNum = Math.max(0, Number(bulkQtyInput) || 0);

  const productsWithExpiry = useMemo(() => {
    const nowMs = Date.now();
    return products
      .filter((p) => Boolean(p.expiryDate))
      .map((p) => {
        const expMs = Date.parse(String(p.expiryDate));
        const daysLeft = Number.isFinite(expMs)
          ? Math.ceil((expMs - nowMs) / (1000 * 60 * 60 * 24))
          : 9999;
        return { product: p, daysLeft };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [products]);

  const handleTileTap = (product: Product) => {
    if (priceCheckMode) {
      setInspectedProduct(product);
      return;
    }
    if (qtyMultiplier > 1) {
      onAddProductWithOptions(product, qtyMultiplier, {
        notes: `كمية مجمعة ×${qtyMultiplier}`,
      });
      setQtyMultiplier(1);
      return;
    }
    onActivateProduct(product, 1);
  };

  const tabBtnClass = (tab: SupermarketTab) =>
    `pos-touch-target shrink-0 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
      activeTab === tab
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] shadow-sm'
        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-low)]'
    }`;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('fast_scan')}
            className={tabBtnClass('fast_scan')}
          >
            <Barcode className="h-4 w-4 shrink-0" />
            <span>البيع السريع والباركود</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('bulk_numpad')}
            className={tabBtnClass('bulk_numpad')}
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span>كمية سريعة / كرتونة</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('expiry_alerts')}
            className={tabBtnClass('expiry_alerts')}
          >
            <CalendarClock className="h-4 w-4 shrink-0" />
            <span>متابعة الصلاحية ({productsWithExpiry.length})</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setPriceCheckMode((prev) => !prev);
            if (priceCheckMode) setInspectedProduct(null);
          }}
          className={`pos-touch-target-sm h-10 px-3.5 rounded-xl border text-xs font-extrabold cursor-pointer flex items-center gap-1.5 whitespace-nowrap transition-colors ${
            priceCheckMode
              ? 'bg-amber-600 text-white border-amber-600'
              : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
          }`}
        >
          <SearchCheck className="h-4 w-4 shrink-0" />
          <span>{priceCheckMode ? 'إغلاق فحص السعر' : 'فحص السعر'}</span>
        </button>
      </div>

      {activeTab === 'fast_scan' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          {priceCheckMode && (
            <div className="shrink-0 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
              {inspectedProduct ? (
                <>
                  <div className="min-w-0 space-y-0.5">
                    <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                      {inspectedProduct.nameAr}
                    </div>
                    <div className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                      باركود: {inspectedProduct.barcode || inspectedProduct.sku} · المتاح:{' '}
                      {inspectedProduct.stock} {inspectedProduct.unit}
                      {inspectedProduct.expiryDate ? ` · صلاحية: ${inspectedProduct.expiryDate}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono tabular-nums text-base font-black text-[var(--md-sys-color-primary)]">
                      {formatCurrency(inspectedProduct.price, currency, dialect)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onActivateProduct(inspectedProduct, 1);
                        setPriceCheckMode(false);
                        setInspectedProduct(null);
                      }}
                      className="pos-touch-target-sm h-9 px-3 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-extrabold cursor-pointer"
                    >
                      أضف للفاتورة
                    </button>
                  </div>
                </>
              ) : (
                <div className="text-xs font-bold text-amber-800 dark:text-amber-200">
                  وضع فحص السعر نشط: اضغط على أي صنف لعرض سعره وتاريخ الصلاحية والرصيد دون إضافته للفاتورة.
                </div>
              )}
            </div>
          )}

          <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] px-1">
              مضاعف الضغطة السريعة:
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {QTY_MULTIPLIERS.map((mult) => (
                <button
                  key={mult}
                  type="button"
                  onClick={() => setQtyMultiplier(mult)}
                  className={`pos-touch-target-sm h-9 px-3 rounded-xl border font-mono tabular-nums text-xs font-extrabold cursor-pointer transition-colors ${
                    qtyMultiplier === mult
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  ×{mult}
                </button>
              ))}
            </div>
          </div>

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
            onActivateProduct={handleTileTap}
            isOutOfStock={isOutOfStock}
          />
        </div>
      )}

      {activeTab === 'bulk_numpad' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
              <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                1. اختر الصنف لإدخال كمية كبيرة أو باكتات
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {products.map((prod) => {
                  const selected = bulkProduct?.id === prod.id;
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      onClick={() => setSelectedBulkProductId(prod.id)}
                      className={`pos-touch-target rounded-xl border p-3 text-right cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                          : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                      }`}
                    >
                      <div className="text-xs font-extrabold line-clamp-2">{prod.nameAr}</div>
                      <div className="mt-1 flex items-center justify-between text-[11px] font-bold opacity-85 font-mono tabular-nums">
                        <span>متاح: {prod.stock}</span>
                        <span>{formatCurrency(prod.price, currency, dialect)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="2. أدخل عدد القطع / الباكتات"
                unitLabel="قطعة"
                allowDecimal={false}
                value={bulkQtyInput}
                onChange={setBulkQtyInput}
                presets={[
                  { label: '2', value: '2' },
                  { label: '4', value: '4' },
                  { label: '6 (نصف دستة)', value: '6' },
                  { label: '12 (دستة)', value: '12' },
                  { label: '24 (كرتونة)', value: '24' },
                ]}
                onConfirm={() => {
                  if (!bulkProduct || bulkQtyNum <= 0) return;
                  onAddProductWithOptions(bulkProduct, bulkQtyNum);
                }}
                confirmLabel={
                  bulkProduct
                    ? `إضافة ×${bulkQtyNum} (${formatCurrency(
                        bulkProduct.price * bulkQtyNum,
                        currency,
                        dialect
                      )})`
                    : 'إضافة للفاتورة'
                }
              />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'expiry_alerts' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-2 pe-1">
          {productsWithExpiry.length === 0 ? (
            <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-6 text-center text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              لا توجد أصناف مسجل لها تاريخ صلاحية حالياً.
            </div>
          ) : (
            productsWithExpiry.map(({ product, daysLeft }) => {
              const isExpired = daysLeft <= 0;
              const isNear = daysLeft > 0 && daysLeft <= 30;
              return (
                <div
                  key={product.id}
                  className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                      {product.nameAr}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                        انتهاء: {product.expiryDate}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`inline-flex items-center gap-1 font-extrabold ${
                          isExpired
                            ? 'text-red-600 dark:text-red-400'
                            : isNear
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isExpired || isNear ? (
                          <AlertTriangle className="h-3.5 w-3.5" />
                        ) : (
                          <PackageCheck className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {isExpired
                            ? 'منتهي الصلاحية'
                            : `متبقي ${daysLeft} يوم`}
                        </span>
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isOutOfStock(product)}
                    onClick={() => onActivateProduct(product, 1)}
                    className="pos-touch-target-sm h-10 px-4 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-extrabold cursor-pointer disabled:opacity-45"
                  >
                    بيع ({formatCurrency(product.price, currency, dialect)})
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
