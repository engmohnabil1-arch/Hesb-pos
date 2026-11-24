import React from 'react';
import {
  Plus,
  LayoutGrid,
  List,
  Coffee,
  ShoppingBag,
  SlidersHorizontal,
  RotateCcw,
  Edit3,
  Droplets,
  Flame,
  Scissors,
  Crown,
  ChevronLeft,
  ChevronRight,
  Layers,
} from 'lucide-react';
import {
  BusinessActivityMode,
  CartItem,
  Currency,
  Dialect,
  Product,
} from '../../types';
import { getProductPriceSummary } from '../../utils/menuCatalogPackage';
import { formatCurrency } from '../../utils/formatters';
import { DEFAULT_VIRTUAL_BRANDS } from '../../utils/i18n';

export interface ProductGridCategory {
  id: string;
  label: string;
  count: number;
}

export interface ProductGridProps {
  products: Product[];
  modeProductsCount: number;
  categories: ProductGridCategory[];
  selectedCategory: string;
  onSelectCategory: (categoryId: string) => void;
  layoutMode: 'grid' | 'compact' | 'list';
  onLayoutModeChange: (mode: 'grid' | 'compact' | 'list') => void;
  isTouchModeLarge: boolean;
  cart: CartItem[];
  outOfStock86Map: Record<string, boolean>;
  is86ManageMode: boolean;
  onToggle86ManageMode: () => void;
  onToggleProduct86: (product: Product) => void;
  onActivateProduct: (product: Product, customQuantity?: number) => void;
  onEditProductRequest?: (product: Product) => void;
  onRestoreDefaultProducts?: () => void;
  businessType: BusinessActivityMode;
  userRole: string;
  currency: Currency;
  dialect: Dialect;
  isEnglish: boolean;
  fallbackImageUrl: string;
  canManageProducts: boolean;
  canSeeStockAndProfits: boolean;
  selectedVirtualBrandId: string;
  onSelectVirtualBrand: (brandId: string) => void;
}

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  modeProductsCount,
  categories,
  selectedCategory,
  onSelectCategory,
  layoutMode,
  onLayoutModeChange,
  isTouchModeLarge,
  cart,
  outOfStock86Map,
  is86ManageMode,
  onToggle86ManageMode,
  onToggleProduct86,
  onActivateProduct,
  onEditProductRequest,
  onRestoreDefaultProducts,
  businessType,
  userRole,
  currency,
  dialect,
  isEnglish,
  fallbackImageUrl,
  canManageProducts,
  canSeeStockAndProfits,
  selectedVirtualBrandId,
  onSelectVirtualBrand,
}) => {
  const quantityInCartByProductId = React.useMemo(() => {
    const qtyMap = new Map<string, number>();
    for (const cartItem of cart) {
      const current = qtyMap.get(cartItem.product.id) ?? 0;
      qtyMap.set(cartItem.product.id, Number((current + cartItem.quantity).toFixed(3)));
    }
    return qtyMap;
  }, [cart]);

  const [categoryWrapMode, setCategoryWrapMode] = React.useState<'wrapped' | 'scroll'>('wrapped');
  const catScrollRef = React.useRef<HTMLDivElement | null>(null);
  const dragStateRef = React.useRef<{ active: boolean; startX: number; scrollLeft: number; moved: boolean }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
    moved: false,
  });

  const scrollCategoriesBy = (delta: number) => {
    const el = catScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 min-w-0 gap-2.5">
      {businessType === 'restaurant_cafe' &&
        userRole === 'admin' &&
        DEFAULT_VIRTUAL_BRANDS.length > 1 && (
          <div className="shrink-0 min-w-0 flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-bold">
            <span className="text-xs text-slate-500 font-bold shrink-0">
              {isEnglish ? 'Brand:' : 'البراند:'}
            </span>
            {DEFAULT_VIRTUAL_BRANDS.map((brand) => {
              const active = selectedVirtualBrandId === brand.id;
              return (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => onSelectVirtualBrand(brand.id)}
                  className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap border shrink-0 ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  <span>{isEnglish ? brand.nameEn : brand.nameAr}</span>
                </button>
              );
            })}
          </div>
        )}

      {/* Categories Strip (Contained Multi-Row OR Smooth Horizontal Drag/Arrow Scroll) + View Toggle */}
      <div className="shrink-0 min-w-0 flex flex-col gap-2 bg-white rounded-2xl border border-slate-200 p-2 sm:p-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {categoryWrapMode === 'scroll' && (
              <button
                type="button"
                onClick={() => scrollCategoriesBy(220)}
                aria-label="تمرير الأقسام لليمين"
                className="h-11 w-11 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer border border-slate-200"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}

            <div
              ref={catScrollRef}
              onWheel={(e) => {
                if (categoryWrapMode !== 'scroll') return;
                const el = catScrollRef.current;
                if (!el) return;
                if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                  e.preventDefault();
                  el.scrollLeft -= e.deltaY;
                }
              }}
              onMouseDown={(e) => {
                if (categoryWrapMode !== 'scroll') return;
                const el = catScrollRef.current;
                if (!el) return;
                dragStateRef.current = {
                  active: true,
                  startX: e.pageX,
                  scrollLeft: el.scrollLeft,
                  moved: false,
                };
              }}
              onMouseMove={(e) => {
                if (!dragStateRef.current.active || categoryWrapMode !== 'scroll') return;
                const el = catScrollRef.current;
                if (!el) return;
                const walk = e.pageX - dragStateRef.current.startX;
                if (Math.abs(walk) > 4) dragStateRef.current.moved = true;
                el.scrollLeft = dragStateRef.current.scrollLeft - walk;
              }}
              onMouseUp={() => {
                dragStateRef.current.active = false;
                setTimeout(() => {
                  dragStateRef.current.moved = false;
                }, 0);
              }}
              onMouseLeave={() => {
                dragStateRef.current.active = false;
              }}
              className={
                categoryWrapMode === 'wrapped'
                  ? 'flex flex-wrap items-center gap-1.5 w-full min-w-0 max-h-[104px] overflow-y-auto pr-0.5'
                  : 'flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto scroll-smooth flex-nowrap pb-1 cursor-grab active:cursor-grabbing select-none snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
              }
            >
              {categories.map((category) => {
                const isSelected = selectedCategory === category.id;
                const CategoryIcon =
                  businessType === 'beauty_salon'
                    ? category.id === 'all'
                      ? LayoutGrid
                      : category.id === 'espresso_drinks'
                      ? Scissors
                      : category.id === 'cold_signature'
                      ? Droplets
                      : category.id === 'specialty_beans'
                      ? Flame
                      : category.id === 'pastries'
                      ? Crown
                      : ShoppingBag
                    : category.id === 'all'
                    ? LayoutGrid
                    : category.id === 'specialty_beans'
                    ? Flame
                    : category.id === 'espresso_drinks'
                    ? Coffee
                    : category.id === 'cold_signature'
                    ? Droplets
                    : ShoppingBag;

                return (
                  <button
                    key={category.id}
                    type="button"
                    onClick={() => {
                      if (dragStateRef.current.moved) return;
                      onSelectCategory(category.id);
                    }}
                    className={`h-11 sm:h-12 px-3.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-1.5 border cursor-pointer shrink-0 snap-start ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-[0_6px_16px_-8px_rgba(11,15,20,0.45)]'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <CategoryIcon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? 'text-emerald-400' : 'text-slate-500'
                      }`}
                    />
                    <span>{category.label}</span>
                    <span
                      className={`text-[11px] font-mono font-bold tabular-nums ${
                        isSelected ? 'text-slate-300' : 'text-slate-400'
                      }`}
                    >
                      {category.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {categoryWrapMode === 'scroll' && (
              <button
                type="button"
                onClick={() => scrollCategoriesBy(-220)}
                aria-label="تمرير الأقسام لليسار"
                className="h-11 w-11 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 cursor-pointer border border-slate-200"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
            {categories.length > 4 && (
              <button
                type="button"
                onClick={() =>
                  setCategoryWrapMode((prev) => (prev === 'wrapped' ? 'scroll' : 'wrapped'))
                }
                title={
                  categoryWrapMode === 'wrapped'
                    ? 'ضغط الأقسام في شريط أفقي قابل للسحب'
                    : 'عرض كل الأقسام بالكامل في صفوف'
                }
                className={`h-11 px-2.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                  categoryWrapMode === 'wrapped'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                    : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{categoryWrapMode === 'wrapped' ? 'شريط سحب' : 'كل الأقسام'}</span>
              </button>
            )}

            <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0 gap-1">
          <button
            type="button"
            onClick={() => onLayoutModeChange('grid')}
            title="عرض بطاقات كبيرة"
            className={`h-11 flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              layoutMode === 'grid'
                ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LayoutGrid className="h-4 w-4" />
            <span className="hidden md:inline">{isEnglish ? 'Cards' : 'بطاقات'}</span>
          </button>
          <button
            type="button"
            onClick={() => onLayoutModeChange('compact')}
            title="عرض شبكي مكثف"
            className={`h-11 flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              layoutMode === 'compact'
                ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            <span className="hidden md:inline">{isEnglish ? 'Compact' : 'مكثفة'}</span>
          </button>
          <button
            type="button"
            onClick={() => onLayoutModeChange('list')}
            title="عرض قائمة سريعة"
            className={`h-11 flex items-center gap-1.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              layoutMode === 'list'
                ? 'bg-white text-slate-900 shadow-2xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <List className="h-4 w-4" />
            <span className="hidden md:inline">{isEnglish ? 'List' : 'قائمة'}</span>
          </button>
        </div>
        </div>
        </div>
      </div>

      {is86ManageMode && (
        <div className="shrink-0 rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-950">
            <span className="px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 font-mono tabular-nums">
              86
            </span>
            <span>اضغط على أي صنف لإيقافه مؤقتاً (نفد اليوم) أو إعادة تفعيله فوراً</span>
          </div>
          <button
            type="button"
            onClick={onToggle86ManageMode}
            className="h-11 px-3.5 rounded-lg bg-slate-900 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
          >
            إنهاء وضع 86
          </button>
        </div>
      )}

      {products.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-3">
          <Coffee className="h-10 w-10 mx-auto text-slate-400 mb-1" />
          <p className="font-bold text-sm text-slate-800">
            {modeProductsCount === 0
              ? 'تم تصفير الأصناف التجريبية سابقاً على هذا المتصفح'
              : 'لا توجد أصناف مطابقة للبحث'}
          </p>
          <p className="text-xs text-slate-500">
            {modeProductsCount === 0
              ? 'يمكنك استعادة المنيو والأصناف الافتراضية الجاهزة لهذا القطاع فوراً بضغطة زر:'
              : 'جرب البحث بكلمة أخرى أو اختر قسم «كل الأصناف»'}
          </p>
          {modeProductsCount === 0 && onRestoreDefaultProducts && (
            <div className="pt-2 flex justify-center">
              <button
                type="button"
                onClick={onRestoreDefaultProducts}
                className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center gap-2 transition cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                <span>استعادة الأصناف والمنيو الافتراضي فوراً</span>
              </button>
            </div>
          )}
        </div>
      ) : layoutMode === 'grid' ? (
        <div
          className={`grid ${
            isTouchModeLarge
              ? 'grid-cols-2 sm:grid-cols-3 gap-3.5'
              : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3'
          } flex-1 min-h-0 max-h-[68vh] lg:max-h-none overflow-y-auto content-start pb-4 pr-0.5`}
        >
          {products.map((product) => {
            const inCartQty = quantityInCartByProductId.get(product.id) ?? 0;
            const isMarked86 = Boolean(outOfStock86Map[product.id] || product.isOutOfStock86);
            const isOutOfStock = product.stock <= 0 || isMarked86;
            const isLowStock = !isOutOfStock && product.stock <= product.lowStockThreshold;
            const priceSummary = getProductPriceSummary(product);

            return (
              <div
                key={product.id}
                onClick={() => {
                  if (is86ManageMode) {
                    onToggleProduct86(product);
                    return;
                  }
                  if (!isOutOfStock) onActivateProduct(product);
                }}
                className={`group relative flex flex-col justify-between select-none overflow-hidden rounded-2xl border transition-all ${
                  is86ManageMode
                    ? 'border-amber-400 ring-1 ring-amber-400/40 bg-white cursor-pointer'
                    : isOutOfStock
                    ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                    : inCartQty > 0
                    ? 'border-emerald-600 ring-1 ring-emerald-600/25 bg-white cursor-pointer'
                    : 'border-slate-200 bg-white hover:border-slate-400 hover:shadow-xs cursor-pointer'
                }`}
              >
                <div
                  className={`relative ${
                    isTouchModeLarge ? 'h-36 sm:h-40' : 'h-28 sm:h-32'
                  } w-full overflow-hidden bg-slate-100`}
                >
                  <img
                    src={product.imageUrl || fallbackImageUrl}
                    alt={product.nameEg}
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== fallbackImageUrl) {
                        target.src = fallbackImageUrl;
                      }
                    }}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />

                  {inCartQty > 0 && (
                    <div className="absolute top-2.5 left-2.5 h-7 min-w-[32px] px-2 rounded-lg bg-emerald-600 text-white font-mono font-extrabold text-xs flex items-center justify-center tabular-nums shadow-xs">
                      {inCartQty}×
                    </div>
                  )}

                  {isMarked86 ? (
                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        onToggleProduct86(product);
                      }}
                      className="absolute top-2.5 right-2.5 rounded-lg bg-rose-600 hover:bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs transition-colors whitespace-nowrap"
                      title="اضغط لإعادة تفعيل الصنف للبيع"
                    >
                      موقوف (86)
                    </button>
                  ) : isOutOfStock ? (
                    <span className="absolute top-2.5 right-2.5 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                      نفد
                    </span>
                  ) : isLowStock && canSeeStockAndProfits ? (
                    <span className="absolute top-2.5 right-2.5 rounded-lg bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white shadow-xs tabular-nums">
                      متبقي {product.stock}
                    </span>
                  ) : null}
                </div>

                <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between bg-white space-y-2">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors leading-snug line-clamp-2">
                      {product.nameEg}
                    </h4>

                    {priceSummary.hasVariants && (
                      <p className="mt-1 text-xs font-medium text-slate-500 truncate">
                        {product.variants?.length} أحجام / خيارات
                      </p>
                    )}
                    {!priceSummary.hasVariants &&
                      businessType === 'retail_fashion' &&
                      product.availableSizes && (
                        <p className="mt-1 text-xs font-medium text-slate-500 truncate">
                          {product.availableSizes.slice(0, 4).join(' · ')}
                        </p>
                      )}
                    {businessType === 'supermarket' && product.expiryDate && (
                      <p className="mt-1 text-xs font-medium text-emerald-700 truncate">
                        صلاحية: {product.expiryDate}
                      </p>
                    )}
                    {businessType === 'produce_market' && (
                      <div className="mt-2 grid grid-cols-3 gap-1">
                        {[
                          { label: 'نصف ك', qty: 0.5 },
                          { label: '1 ك', qty: 1 },
                          { label: '2 ك', qty: 2 },
                        ].map((weightOption) => (
                          <button
                            key={weightOption.label}
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              if (!isOutOfStock) onActivateProduct(product, weightOption.qty);
                            }}
                            className="h-11 rounded-lg bg-emerald-50 hover:bg-emerald-600 text-emerald-900 hover:text-white border border-emerald-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            +{weightOption.label}
                          </button>
                        ))}
                      </div>
                    )}
                    {businessType === 'patisserie_sweets' && product.unit.includes('كيلو') && (
                      <div className="mt-2 grid grid-cols-3 gap-1">
                        {[
                          { label: 'ربع ك', qty: 0.25 },
                          { label: 'نصف ك', qty: 0.5 },
                          { label: '1 ك', qty: 1 },
                        ].map((weightOption) => (
                          <button
                            key={weightOption.label}
                            type="button"
                            onClick={(event) => {
                              event.stopPropagation();
                              if (!isOutOfStock) onActivateProduct(product, weightOption.qty);
                            }}
                            className="h-11 rounded-lg bg-amber-50 hover:bg-amber-600 text-amber-950 hover:text-white border border-amber-200 text-xs font-bold transition-colors cursor-pointer"
                          >
                            +{weightOption.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                    <span className="font-extrabold text-sm sm:text-base font-mono tabular-nums text-slate-900">
                      {priceSummary.hasVariants
                        ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                        : formatCurrency(product.price, currency, dialect)}
                    </span>

                    <div className="flex items-center gap-1.5">
                      {canManageProducts && onEditProductRequest && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onEditProductRequest(product);
                          }}
                          title="تعديل الصنف"
                          className="h-11 w-11 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors border border-slate-200 cursor-pointer"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      )}
                      <span
                        className={`h-11 w-11 rounded-xl flex items-center justify-center transition-colors ${
                          isOutOfStock
                            ? 'bg-slate-100 text-slate-400'
                            : inCartQty > 0
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-slate-900 group-hover:bg-slate-900 group-hover:text-white'
                        }`}
                      >
                        <Plus className="h-4 w-4 stroke-[2.5]" />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : layoutMode === 'compact' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 flex-1 min-h-0 max-h-[68vh] lg:max-h-none overflow-y-auto content-start pb-4 pr-0.5">
          {products.map((product) => {
            const inCartQty = quantityInCartByProductId.get(product.id) ?? 0;
            const isMarked86 = Boolean(outOfStock86Map[product.id] || product.isOutOfStock86);
            const isOutOfStock = product.stock <= 0 || isMarked86;
            const priceSummary = getProductPriceSummary(product);

            return (
              <div
                key={product.id}
                onClick={() => {
                  if (is86ManageMode) {
                    onToggleProduct86(product);
                    return;
                  }
                  if (!isOutOfStock) onActivateProduct(product);
                }}
                className={`group relative flex flex-col justify-between p-3 rounded-2xl border transition-all select-none cursor-pointer shadow-[0_2px_10px_-8px_rgba(11,15,20,0.18)] hover:shadow-[0_12px_28px_-16px_rgba(11,15,20,0.28)] ${
                  is86ManageMode
                    ? 'border-amber-400 ring-1 ring-amber-400/40 bg-white'
                    : isOutOfStock
                    ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                    : inCartQty > 0
                    ? 'border-emerald-600 ring-1 ring-emerald-600/25 bg-white'
                    : 'border-slate-200 bg-white hover:border-slate-400'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <img
                    src={product.imageUrl || fallbackImageUrl}
                    alt={product.nameEg}
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== fallbackImageUrl) {
                        target.src = fallbackImageUrl;
                      }
                    }}
                    className="h-12 w-12 rounded-xl object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                      {product.nameEg}
                    </h4>
                    <p className="text-[11px] font-mono text-slate-400 truncate mt-0.5">
                      {priceSummary.hasVariants
                        ? `${product.variants?.length} أحجام`
                        : product.sku || product.barcode}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="font-extrabold text-sm font-mono tabular-nums text-slate-900">
                    {priceSummary.hasVariants
                      ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                      : formatCurrency(product.price, currency, dialect)}
                  </span>
                  {isOutOfStock ? (
                    <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-rose-50 text-rose-700">
                      نفد
                    </span>
                  ) : inCartQty > 0 ? (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-mono text-xs font-bold tabular-nums">
                      {inCartQty}×
                    </span>
                  ) : (
                    <span className="h-11 w-11 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-slate-900 group-hover:text-white flex items-center justify-center transition-colors">
                      <Plus className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-2 flex-1 min-h-0 max-h-[68vh] lg:max-h-none overflow-y-auto pb-4 pr-0.5">
          {products.map((product) => {
            const inCartQty = quantityInCartByProductId.get(product.id) ?? 0;
            const isOutOfStock = product.stock <= 0;
            const priceSummary = getProductPriceSummary(product);
            return (
              <div
                key={product.id}
                onClick={() => !isOutOfStock && onActivateProduct(product)}
                className={`flex items-center justify-between p-3 rounded-xl border transition-all min-h-[64px] ${
                  isOutOfStock
                    ? 'border-rose-200 bg-slate-50 opacity-60 cursor-not-allowed'
                    : inCartQty > 0
                    ? 'border-emerald-600 ring-1 ring-emerald-600/20 bg-white cursor-pointer'
                    : 'border-slate-200 bg-white hover:border-slate-400 cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={product.imageUrl || fallbackImageUrl}
                    alt={product.nameEg}
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== fallbackImageUrl) {
                        target.src = fallbackImageUrl;
                      }
                    }}
                    className="h-12 w-12 rounded-xl object-cover bg-slate-100 shrink-0"
                  />
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 truncate">{product.nameEg}</h4>
                    <p className="text-xs font-medium text-slate-500">
                      {priceSummary.hasVariants
                        ? `${product.variants?.length} أحجام/خيارات`
                        : product.unit}
                      {canSeeStockAndProfits ? ` · المتاح بالمخزن: ${product.stock}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-extrabold text-base font-mono tabular-nums text-slate-900">
                    {priceSummary.hasVariants
                      ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                      : formatCurrency(product.price, currency, dialect)}
                  </span>
                  <span
                    className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap flex items-center justify-center ${
                      isOutOfStock
                        ? 'bg-rose-50 text-rose-700'
                        : inCartQty > 0
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-900 hover:bg-slate-900 hover:text-white'
                    }`}
                  >
                    {isOutOfStock
                      ? 'نفد'
                      : inCartQty > 0
                      ? `${inCartQty}× في السلة`
                      : '+ إضافة'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
