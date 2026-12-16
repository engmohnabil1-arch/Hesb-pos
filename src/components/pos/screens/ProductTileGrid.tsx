import React, { useMemo, useState } from 'react';
import { Package, Search, Star } from 'lucide-react';
import type { Currency, Dialect, Product } from '../../../types';
import { formatCurrency } from '../../../utils/formatters';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { cn } from '../../../lib/utils';
import { sanitizeImageUrl } from '../../../utils/urlSecurity';

export interface ProductTileGridCategory {
  id: string;
  label: string;
  count: number;
}

export interface ProductTileGridProps {
  products: Product[];
  categories: ProductTileGridCategory[];
  /**
   * SECURITY (audit POS-favorites): مفضلة الكاشير الحالية (ids من PosView).
   * PosView يمرّر المنتجات المفضلة كاملةً؛ والنجمة على البلاطة تبدّل العضوية
   * عبر onToggleFavorite. التبويب يظهر فقط عند وجود مفضلة واحدة على الأقل.
   */
  favorites?: Product[];
  /** SECURITY (audit POS-favorites): تبديل منتج من/إلى مفضلة الكاشير. غيابه يُخفي النجمة. */
  onToggleFavorite?: (product: Product) => void;
  bestSellerIds?: string[];
  currency?: Currency;
  dialect?: Dialect;
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onActivateProduct: (product: Product) => void;
  isOutOfStock?: (product: Product) => boolean;
  searchPlaceholder?: string;
  showSearch?: boolean;
}

const FAVORITES_CATEGORY_ID = '__favorites__';
const BEST_SELLERS_CATEGORY_ID = '__best_sellers__';

function matchesSearch(product: Product, query: string): boolean {
  const q = query.trim();
  if (!q) return true;
  const haystack = [
    product.nameAr,
    product.nameEg,
    product.nameEn,
    product.sku,
    product.barcode,
    product.categoryNameAr,
    product.categoryNameEn,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((token) => haystack.includes(token));
}

export const ProductTileGrid: React.FC<ProductTileGridProps> = ({
  products,
  categories,
  favorites,
  onToggleFavorite,
  bestSellerIds,
  currency = 'EGP',
  dialect = 'ar',
  selectedCategoryId,
  onSelectCategory,
  onActivateProduct,
  isOutOfStock,
  searchPlaceholder = 'ابحث بالاسم أو الباركود…',
  showSearch = true,
}) => {
  const [internalCategoryId, setInternalCategoryId] = useState<string | null>(
    selectedCategoryId ?? null,
  );
  const [query, setQuery] = useState('');
  // SECURITY (audit fav-filter): التبويبات الخاصة (مفضلة/أكثر مبيعًا) فلتر داخلي
  // في الشبكة فقط — لا تُمرَّر لـPosView فلا تصفّر قايمة المنتجات عنده.
  const internalTabId =
    internalCategoryId === FAVORITES_CATEGORY_ID ||
    internalCategoryId === BEST_SELLERS_CATEGORY_ID
      ? internalCategoryId
      : null;
  const activeCategoryId = internalTabId ?? internalCategoryId ?? selectedCategoryId;

  const bestSellerIdSet = useMemo(
    () => new Set(bestSellerIds ?? []),
    [bestSellerIds],
  );
  const favoriteIdSet = useMemo(
    () => new Set((favorites ?? []).map((product) => product.id)),
    [favorites],
  );
  const categoryLabelMap = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat.label])),
    [categories],
  );

  const filterTabs = useMemo(() => {
    const tabs: ProductTileGridCategory[] = [];
    // SECURITY (audit POS-favorites): يظهر التبويب فقط مع مفضلة فعلية للكاشير.
    if ((favorites?.length ?? 0) > 0) {
      tabs.push({
        id: FAVORITES_CATEGORY_ID,
        label: 'المفضلة',
        count: favorites?.length ?? 0,
      });
    }
    if (bestSellerIdSet.size > 0) {
      tabs.push({
        id: BEST_SELLERS_CATEGORY_ID,
        label: 'الأكثر مبيعًا',
        count: bestSellerIdSet.size,
      });
    }
    tabs.push({ id: 'all', label: 'الكل', count: products.length });
    tabs.push(...categories);
    return tabs;
  }, [bestSellerIdSet.size, categories, favorites?.length, products.length]);

  const visibleProducts = useMemo(() => {
    let list = products;
    if (activeCategoryId === FAVORITES_CATEGORY_ID) {
      list = list.filter((product) => favoriteIdSet.has(product.id));
    } else if (activeCategoryId === BEST_SELLERS_CATEGORY_ID) {
      list = list.filter((product) => bestSellerIdSet.has(product.id));
    } else if (activeCategoryId && activeCategoryId !== 'all') {
      list = list.filter((product) => product.category === activeCategoryId);
    }
    return showSearch && query.trim()
      ? list.filter((product) => matchesSearch(product, query))
      : list;
  }, [
    activeCategoryId,
    bestSellerIdSet,
    favoriteIdSet,
    products,
    query,
    showSearch,
  ]);

  const handleSelectCategory = (categoryId: string) => {
    setInternalCategoryId(categoryId);
    // التبويبات الخاصة داخلية فقط؛ الباقي يصل لـPosView كالمعتاد.
    if (
      categoryId !== FAVORITES_CATEGORY_ID &&
      categoryId !== BEST_SELLERS_CATEGORY_ID
    ) {
      onSelectCategory?.(categoryId);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="shrink-0 flex flex-col gap-1.5">
        {showSearch ? (
          <div className="relative min-w-48 flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 ps-8 text-xs font-semibold"
              aria-label="بحث المنتجات"
            />
          </div>
        ) : null}
        <div
          className="flex min-w-0 w-full flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="تصنيفات المنتجات"
        >
          {filterTabs.map((tab) => {
            const isActive =
              tab.id === activeCategoryId ||
              (tab.id === 'all' && !activeCategoryId);
            return (
              <Button
                key={tab.id}
                type="button"
                size="sm"
                variant={isActive ? 'default' : 'outline'}
                className="h-7 sm:h-8 w-auto min-w-0 shrink-0 gap-1.5 rounded-lg px-2.5 text-[11px] font-bold whitespace-nowrap transition-transform duration-150 active:scale-95"
                onClick={() => handleSelectCategory(tab.id)}
              >
                {tab.id === BEST_SELLERS_CATEGORY_ID || tab.id === FAVORITES_CATEGORY_ID ? (
                  <Star className="h-3 w-3 shrink-0" />
                ) : null}
                <span>{tab.label}</span>
                <span
                  className={cn(
                    'rounded-md px-1.5 py-0 text-[10px] font-bold leading-4 tabular-nums',
                    isActive
                      ? 'bg-primary-foreground/20 text-primary-foreground'
                      : 'bg-muted text-muted-foreground',
                  )}
                >
                  {tab.count}
                </span>
              </Button>
            );
          })}
        </div>
      </div>

      {visibleProducts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed bg-card p-6 text-center text-muted-foreground">
          <Package className="h-8 w-8" />
          <p className="text-sm font-semibold text-foreground">لا توجد منتجات مطابقة</p>
          <p className="text-xs">جرّب تغيير البحث أو التصنيف.</p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1">
          <div className="grid grid-cols-2 gap-2 pb-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {visibleProducts.map((product) => {
              const outOfStock = isOutOfStock?.(product) ?? false;
              const isBestSeller = bestSellerIdSet.has(product.id);
              const isFavorite = favoriteIdSet.has(product.id);
              const displayName =
                product.nameEg || product.nameAr || product.nameEn || product.sku;
              const categoryDisplay =
                product.categoryNameAr ||
                categoryLabelMap.get(product.category) ||
                product.category;
              return (
                <button
                  key={product.id}
                  data-ui-motion
                  type="button"
                  disabled={outOfStock}
                  onClick={() => onActivateProduct(product)}
                  className={cn(
                    'group flex flex-col justify-between gap-1.5 rounded-xl border bg-card p-2 text-start shadow-2xs transition-[transform,border-color,background-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-primary hover:shadow-md active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-55',
                    outOfStock && 'bg-muted/60',
                  )}
                >
                  <div className="relative w-full overflow-hidden rounded-lg">
                    {sanitizeImageUrl(product.imageUrl) ? (
                      <img
                        src={sanitizeImageUrl(product.imageUrl)}
                        alt=""
                        className="h-14 sm:h-16 w-full rounded-lg object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <span className="flex h-12 sm:h-14 w-full items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <Package className="h-4 w-4" />
                      </span>
                    )}

                    {isBestSeller ? (
                      <span className="absolute top-1 start-1 inline-flex items-center gap-0.5 rounded-md bg-primary/95 px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-primary-foreground shadow-xs">
                        <Star className="h-2.5 w-2.5 shrink-0" />
                        <span>الأكثر مبيعًا</span>
                      </span>
                    ) : null}

                    {onToggleFavorite ? (
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={
                          isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'
                        }
                        aria-pressed={isFavorite}
                        title={isFavorite ? 'إزالة من المفضلة' : 'إضافة للمفضلة'}
                        onClick={(event) => {
                          event.stopPropagation();
                          onToggleFavorite(product);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            event.stopPropagation();
                            onToggleFavorite(product);
                          }
                        }}
                        className={cn(
                          'absolute top-1 end-1 flex h-6 w-6 items-center justify-center rounded-full border shadow-xs backdrop-blur-xs transition-transform duration-150 active:scale-90',
                          isFavorite
                            ? 'border-amber-400 bg-amber-50/95 text-amber-500 dark:bg-amber-950/85'
                            : 'border-[var(--md-sys-color-outline-variant)] bg-card/90 text-muted-foreground hover:text-amber-500',
                        )}
                      >
                        <Star
                          className={cn(
                            'h-3 w-3',
                            isFavorite && 'fill-amber-400',
                          )}
                        />
                      </span>
                    ) : null}
                  </div>

                  <div className="min-w-0 w-full space-y-0.5">
                    <span className="block w-full text-xs font-bold leading-snug text-card-foreground break-words line-clamp-2">
                      {displayName}
                    </span>
                    <span className="block w-full truncate text-[10px] leading-tight text-muted-foreground">
                      {categoryDisplay}
                      {product.isTaxExempt ? ' · معفى ضريبياً' : ''}
                    </span>
                  </div>

                  <span className="flex w-full items-end justify-between gap-1.5 pt-0.5">
                    <span className="text-xs sm:text-[13px] font-extrabold tabular-nums text-primary">
                      {formatCurrency(product.price, currency, dialect)}
                    </span>
                    <span className="text-[10px] tabular-nums text-muted-foreground whitespace-nowrap">
                      {outOfStock ? 'ناقص' : `المخزون: ${product.stock}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
