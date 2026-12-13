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
import { EmptyStateView } from '../ui/SaasPrimitives';
import { resolveProductImage } from '../../utils/productImages';

/** v2: صورة التيل — لو imageUrl هو بانر الشوكييس العام نستخدم الرسم التوضيحي المطابق للصنف */
function resolveProductTileImage(product: { imageUrl: string; nameEg: string; category: string; sku: string }, fallbackImageUrl: string): string {
  const explicit = product.imageUrl && !/showcase/i.test(product.imageUrl) ? product.imageUrl : null;
  return explicit || resolveProductImage(product.nameEg, product.category, product.sku) || fallbackImageUrl;
}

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
  layoutMode: 'tiles' | 'grid' | 'compact' | 'list';
  onLayoutModeChange: (mode: 'tiles' | 'grid' | 'compact' | 'list') => void;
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

  const getCategoryTileTheme = React.useCallback(
    (catId: string): { band: string; tint: string; dot: string } => {
      // v2: شريط التصنيف موحّد على الأخضر — هدوء، مفيش تنويع ألوان عشوائي
      const palette = [
        { band: 'bg-[var(--md-sys-color-primary)]', tint: 'bg-[var(--md-sys-color-primary-container)]/[0.06] dark:bg-[var(--md-sys-color-primary-container)]/[0.08]', dot: 'bg-[var(--md-sys-color-primary)] dark:bg-[var(--md-sys-color-primary-container)]' },
      ];
      let hash = 0;
      for (let i = 0; i < catId.length; i++) {
        hash = (hash * 31 + catId.charCodeAt(i)) >>> 0;
      }
      return palette[hash % palette.length];
    },
    []
  );

  const [categoryWrapMode, setCategoryWrapMode] = React.useState<'scroll' | 'wrapped'>('wrapped');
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
          <div className="shrink-0 min-w-0 flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs font-bold touch-pan-x no-scrollbar">
            <span className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-semibold shrink-0">
              {isEnglish ? 'Brand:' : 'العلامة:'}
            </span>
            {DEFAULT_VIRTUAL_BRANDS.map((brand) => {
              const active = selectedVirtualBrandId === brand.id;
              return (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => onSelectVirtualBrand(brand.id)}
                  className={`flex items-center gap-1 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer whitespace-nowrap border shrink-0 ${
                    active
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  <span>{isEnglish ? brand.nameEn : brand.nameAr}</span>
                </button>
              );
            })}
          </div>
        )}

      {/* Categories Strip + M3 Filter Chips & Segmented Layout Switcher */}
      <div className="shrink-0 min-w-0 flex flex-col gap-2 bg-[var(--md-sys-color-surface-container-lowest)] rounded-2xl border border-[var(--md-sys-color-outline-variant)] p-2 sm:p-2.5 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            {categoryWrapMode === 'scroll' && (
              <button
                type="button"
                onClick={() => scrollCategoriesBy(220)}
                aria-label="تمرير الأقسام لليمين"
                className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0 cursor-pointer border border-[var(--md-sys-color-outline-variant)]"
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
                  ? 'flex flex-wrap items-center gap-1.5 w-full min-w-0 pr-0.5 max-h-[4.6rem] overflow-y-auto overscroll-contain'
                  : 'flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto scroll-smooth flex-nowrap pb-0.5 cursor-grab active:cursor-grabbing select-none touch-pan-x overscroll-x-contain no-scrollbar'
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
                    className={`h-8 px-3 rounded-full text-[11px] font-bold whitespace-nowrap max-w-full transition-colors flex items-center gap-1.5 border cursor-pointer shrink-0 ${
                      isSelected
                        ? 'bg-[var(--md-sys-color-secondary-container)] text-[var(--md-sys-color-on-secondary-container)] border-transparent shadow-2xs'
                        : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)] hover:text-[var(--md-sys-color-on-surface)]'
                    }`}
                  >
                    <CategoryIcon
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isSelected ? 'text-[var(--md-sys-color-primary)]' : 'text-[var(--md-sys-color-on-surface-variant)]'
                      }`}
                    />
                    <span className="truncate">{category.label}</span>
                    <span
                      className={`text-[10px] font-mono font-bold tabular-nums ${
                        isSelected ? 'opacity-80' : 'text-[var(--md-sys-color-outline)]'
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
                className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] flex items-center justify-center shrink-0 cursor-pointer border border-[var(--md-sys-color-outline-variant)]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
            {categories.length > 2 && (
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
                className={`h-9 px-3 rounded-full border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  categoryWrapMode === 'wrapped'
                    ? 'bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary-container)]/40 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] dark:border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container-low)] text-[var(--md-sys-color-on-surface-variant)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{categoryWrapMode === 'wrapped' ? 'شريط سحب' : 'كل الأقسام'}</span>
              </button>
            )}

            <div className="md3-segmented shrink-0">
              <button
                type="button"
                onClick={() => onLayoutModeChange('tiles')}
                title="بلاطات لمس سريعة (M3 Touch Tiles)"
                className={`h-8 flex items-center gap-1.5 px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  layoutMode === 'tiles' ? 'is-active' : ''
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{isEnglish ? 'Tiles' : 'بلاطات لمس'}</span>
              </button>
              <button
                type="button"
                onClick={() => onLayoutModeChange('grid')}
                title="عرض بطاقات كبيرة"
                className={`h-8 flex items-center gap-1.5 px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  layoutMode === 'grid' ? 'is-active' : ''
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{isEnglish ? 'Cards' : 'بطاقات'}</span>
              </button>
              <button
                type="button"
                onClick={() => onLayoutModeChange('compact')}
                title="عرض شبكي مكثف"
                className={`h-8 flex items-center gap-1.5 px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  layoutMode === 'compact' ? 'is-active' : ''
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{isEnglish ? 'Compact' : 'مكثفة'}</span>
              </button>
              <button
                type="button"
                onClick={() => onLayoutModeChange('list')}
                title="عرض قائمة سريعة"
                className={`h-8 flex items-center gap-1.5 px-2.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  layoutMode === 'list' ? 'is-active' : ''
                }`}
              >
                <List className="h-3.5 w-3.5" />
                <span className="hidden md:inline">{isEnglish ? 'List' : 'قائمة'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {is86ManageMode && (
        <div className="shrink-0 rounded-2xl bg-[var(--md-sys-color-tertiary-container)] dark:bg-[var(--md-sys-color-tertiary-container)]/50 border border-[var(--md-sys-color-on-tertiary-container)] dark:border-[var(--md-sys-color-on-tertiary-container)] px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)]">
            <span className="px-2 py-0.5 rounded-full bg-[var(--hesba-warn)] text-slate-950 font-mono tabular-nums">
              86
            </span>
            <span>اضغط على أي صنف لإيقافه مؤقتاً (نفد اليوم) أو إعادة تفعيله فوراً</span>
          </div>
          <button
            type="button"
            onClick={onToggle86ManageMode}
            className="h-9 px-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            إنهاء وضع 86
          </button>
        </div>
      )}

      {products.length === 0 ? (
        <EmptyStateView
          icon={<Coffee className="h-5 w-5" />}
          title={
            modeProductsCount === 0
              ? 'تم تصفير الأصناف التجريبية سابقاً على هذا المتصفح'
              : 'لا توجد أصناف مطابقة للبحث'
          }
          description={
            modeProductsCount === 0
              ? 'يمكنك استعادة المنيو والأصناف الافتراضية الجاهزة لهذا القطاع فوراً بضغطة زر.'
              : 'جرب البحث بكلمة أخرى أو اختر قسم «كل الأصناف»'
          }
          action={
            modeProductsCount === 0 && onRestoreDefaultProducts ? (
              <button
                type="button"
                onClick={onRestoreDefaultProducts}
                className="h-10 px-5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-2 transition cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-4 w-4" />
                <span>استعادة الأصناف والمنيو الافتراضي فوراً</span>
              </button>
            ) : undefined
          }
        />
      ) : layoutMode === 'tiles' ? (
        <div
          className={`grid ${
            isTouchModeLarge
              ? 'grid-cols-2 sm:grid-cols-3 gap-3'
              : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5'
          } flex-1 min-h-0 overflow-y-auto content-start pb-20 lg:pb-4 pr-0.5`}
        >
          {products.map((product) => {
            const inCartQty = quantityInCartByProductId.get(product.id) ?? 0;
            const isMarked86 = Boolean(outOfStock86Map[product.id] || product.isOutOfStock86);
            const tracksStock = product.trackStock !== false;
            const isOutOfStock = (tracksStock && product.stock <= 0) || isMarked86;
            const isLowStock =
              !isOutOfStock && tracksStock && product.stock <= product.lowStockThreshold;
            const priceSummary = getProductPriceSummary(product);
            const tileTheme = getCategoryTileTheme(String(product.category || 'default'));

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
                className={`pos-square-tile group relative flex flex-col justify-between overflow-hidden select-none ${
                  isTouchModeLarge ? 'min-h-[144px]' : 'min-h-[126px]'
                } ${
                  is86ManageMode
                    ? '!border-[var(--md-sys-color-on-tertiary-container)] ring-1 ring-[var(--md-sys-color-on-tertiary-container)]/50 cursor-pointer'
                    : isOutOfStock
                    ? 'is-disabled !bg-[var(--md-sys-color-surface-container-low)] opacity-60 cursor-not-allowed'
                    : inCartQty > 0
                    ? '!border-2 !border-[var(--md-sys-color-primary)] !bg-[var(--md-sys-color-primary-container)]/35 cursor-pointer'
                    : 'cursor-pointer'
                }`}
              >
                <div className={`h-2 w-full shrink-0 ${isOutOfStock ? 'bg-[var(--md-sys-color-error-container)]' : tileTheme.band}`} />

                <div className={`p-3 flex-1 flex flex-col justify-between gap-2 ${!isOutOfStock && inCartQty === 0 ? tileTheme.tint : ''}`}>
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold text-[var(--md-sys-color-on-surface-variant)] truncate tabular-nums">
                      <span className={`h-2 w-2 rounded-full shrink-0 ${isOutOfStock ? 'bg-[var(--md-sys-color-error-container)]' : tileTheme.dot}`} />
                      <span className="truncate">
                        {priceSummary.hasVariants
                          ? `${product.variants?.length} خيارات`
                          : product.sku || product.unit || 'صنف'}
                      </span>
                    </span>

                    {isMarked86 ? (
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleProduct86(product);
                        }}
                        className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-error)] text-white text-[10px] font-bold whitespace-nowrap cursor-pointer"
                      >
                        موقوف 86
                      </button>
                    ) : isOutOfStock ? (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-error)] text-white text-[10px] font-bold whitespace-nowrap">
                        نفد
                      </span>
                    ) : inCartQty > 0 ? (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-mono font-extrabold text-xs tabular-nums whitespace-nowrap">
                        {inCartQty}×
                      </span>
                    ) : isLowStock && canSeeStockAndProfits ? (
                      <span className="text-[10px] font-mono font-bold text-[var(--md-sys-color-on-tertiary-container)] dark:text-[var(--md-sys-color-on-tertiary-container)] tabular-nums whitespace-nowrap">
                        متبقي {product.stock}
                      </span>
                    ) : null}
                  </div>

                  <p className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] leading-snug line-clamp-2 transition-colors">
                    {product.nameEg}
                  </p>

                  <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)]/70 flex items-center justify-between gap-1.5">
                    <span className="text-base font-extrabold font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                      {priceSummary.hasVariants
                        ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                        : formatCurrency(product.price, currency, dialect)}
                    </span>

                    <div className="flex items-center gap-1 shrink-0">
                      {canManageProducts && onEditProductRequest && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onEditProductRequest(product);
                          }}
                          title="تعديل الصنف"
                          className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center border border-[var(--md-sys-color-outline-variant)] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <span
                        className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors ${
                          isOutOfStock
                            ? 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-outline)]'
                            : inCartQty > 0
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] group-hover:bg-[var(--md-sys-color-primary)] group-hover:text-[var(--md-sys-color-on-primary)]'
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
      ) : layoutMode === 'grid' ? (
        <div
          className={`grid ${
            isTouchModeLarge
              ? 'grid-cols-2 sm:grid-cols-3 gap-3'
              : 'grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2'
          } flex-1 min-h-0 overflow-y-auto content-start pb-20 lg:pb-4 pr-0.5`}
        >
          {products.map((product) => {
            const inCartQty = quantityInCartByProductId.get(product.id) ?? 0;
            const isMarked86 = Boolean(outOfStock86Map[product.id] || product.isOutOfStock86);
            const tracksStock = product.trackStock !== false;
            const isOutOfStock = (tracksStock && product.stock <= 0) || isMarked86;
            const isLowStock =
              !isOutOfStock && tracksStock && product.stock <= product.lowStockThreshold;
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
                    ? 'border-[var(--md-sys-color-on-tertiary-container)] ring-1 ring-[var(--md-sys-color-on-tertiary-container)]/50 bg-[var(--md-sys-color-surface-container-lowest)] cursor-pointer'
                    : isOutOfStock
                    ? 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] opacity-60 cursor-not-allowed'
                    : inCartQty > 0
                    ? 'border-2 border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-surface-container-lowest)] shadow-sm cursor-pointer'
                    : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:border-[var(--md-sys-color-primary)] shadow-2xs cursor-pointer'
                }`}
              >
                {/* Tier 1: Visual Media Header */}
                <div
                  className={`relative shrink-0 ${
                    isTouchModeLarge ? 'h-28 sm:h-32' : 'h-20 sm:h-24'
                  } w-full overflow-hidden bg-[var(--md-sys-color-surface-container)] border-b border-[var(--md-sys-color-outline-variant)]`}
                >
                  <img
                    src={resolveProductTileImage(product, fallbackImageUrl)}
                    alt={product.nameEg}
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== fallbackImageUrl) {
                        target.src = fallbackImageUrl;
                      }
                    }}
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />

                  {inCartQty > 0 && (
                    <div className="absolute top-2.5 left-2.5 h-7 min-w-[32px] px-2.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-mono font-extrabold text-xs flex items-center justify-center tabular-nums shadow-xs">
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
                      className="absolute top-2.5 right-2.5 rounded-full bg-[var(--md-sys-color-error)] hover:bg-[var(--md-sys-color-primary)] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs transition-colors whitespace-nowrap"
                      title="اضغط لإعادة تفعيل الصنف للبيع"
                    >
                      موقوف (86)
                    </button>
                  ) : isOutOfStock ? (
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-[var(--md-sys-color-error)] px-2.5 py-1 text-[11px] font-bold text-white shadow-xs">
                      نفد
                    </span>
                  ) : isLowStock && canSeeStockAndProfits ? (
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-[var(--hesba-warn)] px-2.5 py-0.5 text-[11px] font-bold text-slate-950 shadow-xs font-mono tabular-nums">
                      متبقي {product.stock}
                    </span>
                  ) : null}
                </div>

                {/* Tier 2: Structured Identity & Metadata */}
                <div className="p-3 sm:p-3.5 flex-1 flex flex-col justify-between bg-[var(--md-sys-color-surface-container-lowest)] space-y-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium mb-1">
                      <span className="truncate">
                        {priceSummary.hasVariants
                          ? `${product.variants?.length} خيارات`
                          : product.unit || 'وحدة'}
                      </span>
                      {canSeeStockAndProfits && !isOutOfStock && product.trackStock !== false && (
                        <span className="font-mono tabular-nums shrink-0">
                          رصيد: {product.stock}
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-primary)] transition-colors leading-snug line-clamp-2">
                      {product.nameEg}
                    </p>

                    {!priceSummary.hasVariants &&
                      businessType === 'retail_fashion' &&
                      product.availableSizes && (
                        <p className="mt-1 text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] truncate">
                          {product.availableSizes.slice(0, 4).join(' · ')}
                        </p>
                      )}
                    {businessType === 'supermarket' && product.expiryDate && (
                      <p className="mt-1 text-[11px] font-semibold text-[var(--md-sys-color-primary)] dark:text-[var(--md-sys-color-primary)] truncate font-mono tabular-nums">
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
                            className="h-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-on-primary)] border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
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
                            className="h-8 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--hesba-warn)] text-[var(--md-sys-color-on-surface)] hover:text-white border border-[var(--md-sys-color-outline-variant)] text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                          >
                            +{weightOption.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Tier 3: Price & Primary Add Dock */}
                  <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]/70 flex items-center justify-between gap-2">
                    <span className="font-extrabold text-xs sm:text-sm font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                      {priceSummary.hasVariants
                        ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                        : formatCurrency(product.price, currency, dialect)}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {canManageProducts && onEditProductRequest && (
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            onEditProductRequest(product);
                          }}
                          title="تعديل الصنف"
                          className="h-7 w-7 rounded-full bg-[var(--md-sys-color-surface-container)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] hover:text-[var(--md-sys-color-on-surface)] flex items-center justify-center transition-colors border border-[var(--md-sys-color-outline-variant)] cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <span
                        className={`h-7 w-7 rounded-full flex items-center justify-center transition-colors ${
                          isOutOfStock
                            ? 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-outline)]'
                            : inCartQty > 0
                            ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)]'
                            : 'bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface)] group-hover:bg-[var(--md-sys-color-primary)] group-hover:text-[var(--md-sys-color-on-primary)]'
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
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5 flex-1 min-h-0 overflow-y-auto content-start pb-20 lg:pb-4 pr-0.5">
          {products.map((product) => {
            const inCartQty = quantityInCartByProductId.get(product.id) ?? 0;
            const isMarked86 = Boolean(outOfStock86Map[product.id] || product.isOutOfStock86);
            const isOutOfStock =
              (product.trackStock !== false && product.stock <= 0) || isMarked86;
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
                className={`group relative flex flex-col justify-between p-3 rounded-2xl border transition-all select-none cursor-pointer min-h-[104px] ${
                  is86ManageMode
                    ? 'border-[var(--md-sys-color-on-tertiary-container)] ring-1 ring-[var(--md-sys-color-on-tertiary-container)]/50 bg-[var(--md-sys-color-surface-container-lowest)]'
                    : isOutOfStock
                    ? 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] opacity-60 cursor-not-allowed'
                    : inCartQty > 0
                    ? 'border-2 border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/30'
                    : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:border-[var(--md-sys-color-primary)]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <img
                    src={resolveProductTileImage(product, fallbackImageUrl)}
                    alt={product.nameEg}
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== fallbackImageUrl) {
                        target.src = fallbackImageUrl;
                      }
                    }}
                    className="h-11 w-11 rounded-xl object-cover bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] leading-snug line-clamp-2">
                      {product.nameEg}
                    </p>
                    <p className="text-[11px] font-mono text-[var(--md-sys-color-on-surface-variant)] truncate mt-0.5">
                      {priceSummary.hasVariants
                        ? `${product.variants?.length} أحجام`
                        : product.sku || product.barcode}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 pt-2 border-t border-[var(--md-sys-color-outline-variant)]/70 flex items-center justify-between gap-2">
                  <span className="font-extrabold text-sm font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                    {priceSummary.hasVariants
                      ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                      : formatCurrency(product.price, currency, dialect)}
                  </span>
                  {isOutOfStock ? (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]">
                      نفد
                    </span>
                  ) : inCartQty > 0 ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-mono text-xs font-bold tabular-nums">
                      {inCartQty}×
                    </span>
                  ) : (
                    <span className="h-9 w-9 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] group-hover:bg-[var(--md-sys-color-primary)] group-hover:text-[var(--md-sys-color-on-primary)] flex items-center justify-center transition-colors">
                      <Plus className="h-4 w-4" />
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-1.5 flex-1 min-h-0 overflow-y-auto content-start pb-20 lg:pb-4 pr-0.5">
          {products.map((product) => {
            const inCartQty = quantityInCartByProductId.get(product.id) ?? 0;
            const isOutOfStock =
              (product.trackStock !== false && product.stock <= 0) ||
              Boolean(outOfStock86Map[product.id] || product.isOutOfStock86);
            const priceSummary = getProductPriceSummary(product);
            return (
              <div
                key={product.id}
                onClick={() => !isOutOfStock && onActivateProduct(product)}
                className={`flex items-center justify-between p-2.5 rounded-2xl border transition-all min-h-[60px] ${
                  isOutOfStock
                    ? 'border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)] bg-[var(--md-sys-color-surface-container-low)] opacity-60 cursor-not-allowed'
                    : inCartQty > 0
                    ? 'border-2 border-[var(--md-sys-color-primary)] bg-[var(--md-sys-color-primary-container)]/25 cursor-pointer'
                    : 'border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] hover:border-[var(--md-sys-color-primary)] cursor-pointer'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={resolveProductTileImage(product, fallbackImageUrl)}
                    alt={product.nameEg}
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (target.src !== fallbackImageUrl) {
                        target.src = fallbackImageUrl;
                      }
                    }}
                    className="h-11 w-11 rounded-xl object-cover bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)] truncate">
                      {product.nameEg}
                    </p>
                    <p className="text-xs font-medium text-[var(--md-sys-color-on-surface-variant)]">
                      {priceSummary.hasVariants
                        ? `${product.variants?.length} أحجام/خيارات`
                        : product.unit}
                      {canSeeStockAndProfits ? ` · المتاح: ${product.stock}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-extrabold text-base font-mono tabular-nums text-[var(--md-sys-color-on-surface)]">
                    {priceSummary.hasVariants
                      ? `${formatCurrency(priceSummary.minPrice, currency, dialect)}+`
                      : formatCurrency(product.price, currency, dialect)}
                  </span>
                  <span
                    className={`h-9 px-3.5 rounded-full text-xs font-bold whitespace-nowrap flex items-center justify-center transition-colors ${
                      isOutOfStock
                        ? 'bg-[var(--md-sys-color-error-container)] text-[var(--md-sys-color-on-error-container)]'
                        : inCartQty > 0
                        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-mono tabular-nums'
                        : 'bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)]'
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
