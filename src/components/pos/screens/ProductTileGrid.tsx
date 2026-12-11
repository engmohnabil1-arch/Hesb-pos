import React, { useMemo, useState } from 'react';
import { Package, Search, Star } from 'lucide-react';
import type { Currency, Dialect, Product } from '../../../types';
import { formatCurrency } from '../../../utils/formatters';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Input } from '../../ui/input';
import { ScrollArea } from '../../ui/scroll-area';
import { cn } from '../../../lib/utils';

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
    return query.trim() ? list.filter((product) => matchesSearch(product, query)) : list;
  }, [
    activeCategoryId,
    bestSellerIdSet,
    favoriteIdSet,
    products,
    query,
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
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex flex-col gap-2">
        <div className="relative min-w-52 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={searchPlaceholder}
            className="h-11 ps-9 text-base"
            aria-label="بحث المنتجات"
          />
        </div>
        <div className="min-w-0 w-full overflow-x-auto no-scrollbar">
          <div className="flex gap-2 pb-1">
            {filterTabs.map((tab) => {
              const isActive =
                tab.id === activeCategoryId ||
                (tab.id === 'all' && !activeCategoryId);
              return (
                <Button
                  key={tab.id}
                  type="button"
                  variant={isActive ? 'default' : 'outline'}
                  className="h-11 min-w-24 shrink-0 whitespace-nowrap rounded-full px-3.5 transition-transform duration-150 active:scale-95"
                  onClick={() => handleSelectCategory(tab.id)}
                >
                  {tab.id === BEST_SELLERS_CATEGORY_ID || tab.id === FAVORITES_CATEGORY_ID ? (
                    <Star className="h-4 w-4" />
                  ) : null}
                  <span>{tab.label}</span>
                  <Badge variant={isActive ? 'secondary' : 'outline'}>
                    {tab.count}
                  </Badge>
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      {visibleProducts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card p-8 text-center text-muted-foreground">
          <Package className="h-10 w-10" />
          <p className="font-semibold text-foreground">لا توجد منتجات مطابقة</p>
          <p className="text-sm">جرّب تغيير البحث أو التصنيف.</p>
        </div>
      ) : (
        <ScrollArea className="min-h-0 flex-1">
          <div className="grid grid-cols-2 gap-3 pb-2 sm:grid-cols-3 xl:grid-cols-4">
            {visibleProducts.map((product) => {
              const outOfStock = isOutOfStock?.(product) ?? false;
              const isBestSeller = bestSellerIdSet.has(product.id);
              const displayName =
                product.nameEg || product.nameAr || product.nameEn || product.sku;
              return (
                <button
                  key={product.id}
                  data-ui-motion
                  type="button"
                  disabled={outOfStock}
                  onClick={() => onActivateProduct(product)}
                  className={cn(
                    'group flex min-h-24 flex-col justify-between gap-1.5 rounded-xl border bg-card p-2.5 text-start shadow-sm transition-[transform,border-color,background-color,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:border-primary hover:shadow-md active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-55',
                    outOfStock && 'bg-muted/60',
                  )}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <span className="block text-[13px] font-bold leading-snug text-card-foreground [overflow-wrap:anywhere]">
                        {displayName}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">
                        {product.categoryNameAr || product.category}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {isBestSeller ? (
                        <Badge className="shrink-0">
                          <Star className="h-3 w-3" />
                          الأكثر مبيعًا
                        </Badge>
                      ) : null}
                      {onToggleFavorite ? (
                        <span
                          role="button"
                          tabIndex={0}
                          aria-label={
                            favoriteIdSet.has(product.id)
                              ? 'إزالة من المفضلة'
                              : 'إضافة للمفضلة'
                          }
                          aria-pressed={favoriteIdSet.has(product.id)}
                          title={
                            favoriteIdSet.has(product.id)
                              ? 'إزالة من المفضلة'
                              : 'إضافة للمفضلة'
                          }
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
                            'flex h-7 w-7 items-center justify-center rounded-full border transition-transform duration-150 active:scale-90',
                            favoriteIdSet.has(product.id)
                              ? 'border-amber-400 bg-amber-50 text-amber-500 dark:bg-amber-950/40'
                              : 'border-[var(--md-sys-color-outline-variant)] bg-card text-muted-foreground hover:text-amber-500',
                          )}
                        >
                          <Star
                            className={cn(
                              'h-3.5 w-3.5',
                              favoriteIdSet.has(product.id) && 'fill-amber-400',
                            )}
                          />
                        </span>
                      ) : null}
                    </span>
                  </span>

                  {product.imageUrl ? (
                    <img
                      src={product.imageUrl}
                      alt=""
                      className="h-12 w-full rounded-lg object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <span className="flex h-12 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                      <Package className="h-5 w-5" />
                    </span>
                  )}

                  <span className="flex items-end justify-between gap-2">
                    <span className="text-sm font-extrabold text-primary">
                      {formatCurrency(product.price, currency, dialect)}
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {outOfStock ? 'ناقص' : `المخزون: ${product.stock}`}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
};
