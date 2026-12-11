/**
 * SECURITY (audit T5b): الكتالوج يعرض/يفرز فقط — السعر كما وصل، وصفر حساب مالي.
 * ملاحظة: الفرز بالسعر ترتيب عرض لا حساب مالي إطلاقًا.
 */
import React, { useMemo, useState } from 'react';
import type { Product } from '../../types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../ui/table';
import { ToggleGroup, ToggleGroupItem } from '../ui/toggle-group';
import { ProductCard } from './ProductCard';
import {
  ProductFilters,
  type ProductSortKey,
  type ProductStatusFilter,
} from './ProductFilters';
import { CATEGORY_ALL } from './CategoryChips';

export interface ProductCatalogProps {
  products: Product[];
  categories?: string[];
  formatMoney?: (amount: number) => string;
  onEdit?: (product: Product) => void;
  onAdd?: () => void;
  initialView?: 'grid' | 'table';
  className?: string;
}

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  products,
  categories,
  formatMoney,
  onEdit,
  onAdd,
  initialView = 'grid',
  className,
}) => {
  const [view, setView] = useState<'grid' | 'table'>(initialView);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>(CATEGORY_ALL);
  const [status, setStatus] = useState<ProductStatusFilter>('all');
  const [sortKey, setSortKey] = useState<ProductSortKey>('name');
  const resolvedCategories = useMemo(() => {
    if (categories && categories.length > 0) return categories;
    return Array.from(
      new Set(products.map((p) => p.categoryNameAr || p.category)),
    );
  }, [categories, products]);
  const visible = useMemo(() => {
    const q = search.trim();
    const filtered = products.filter((p) => {
      if (
        category !== CATEGORY_ALL &&
        (p.categoryNameAr || p.category) !== category
      )
        return false;
      if (status === 'active' && p.isOutOfStock86 === true) return false;
      if (status === 'inactive' && p.isOutOfStock86 !== true) return false;
      if (!q) return true;
      return (
        p.nameAr.includes(q) ||
        p.nameEn.includes(q) ||
        p.barcode.includes(q) ||
        p.sku.includes(q)
      );
    });
    return [...filtered].sort((a, b) =>
      sortKey === 'price'
        ? a.price - b.price
        : a.nameAr.localeCompare(b.nameAr, 'ar'),
    );
  }, [products, search, category, status, sortKey]);
  const fmt = (amount: number) =>
    formatMoney ? formatMoney(amount) : String(amount);
  return (
    <section className={className} aria-label="كتالوج المنتجات">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">المنتجات</h2>
        <div className="flex items-center gap-2">
          <ToggleGroup
            type="single"
            value={view}
            onValueChange={(v) => {
              if (v === 'grid' || v === 'table') setView(v);
            }}
            aria-label="طريقة العرض"
          >
            <ToggleGroupItem value="grid" aria-label="عرض شبكي">
              شبكة
            </ToggleGroupItem>
            <ToggleGroupItem value="table" aria-label="عرض جدول">
              جدول
            </ToggleGroupItem>
          </ToggleGroup>
          {onAdd ? (
            <Button type="button" onClick={onAdd}>
              إضافة منتج
            </Button>
          ) : null}
        </div>
      </div>
      <ProductFilters
        searchValue={search}
        onSearchChange={setSearch}
        categories={resolvedCategories}
        activeCategory={category}
        onCategoryChange={setCategory}
        status={status}
        onStatusChange={setStatus}
        sortKey={sortKey}
        onSortKeyChange={setSortKey}
      />
      {visible.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed bg-card p-8 text-center text-muted-foreground">
          لا توجد منتجات مطابقة.
        </p>
      ) : view === 'grid' ? (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {visible.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              formatMoney={formatMoney}
              onEdit={onEdit}
            />
          ))}
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>المنتج</TableHead>
                <TableHead>السعر</TableHead>
                <TableHead>التصنيف</TableHead>
                <TableHead>الباركود</TableHead>
                <TableHead>الحالة</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-bold">{p.nameAr}</TableCell>
                  <TableCell className="tabular-nums">{fmt(p.price)}</TableCell>
                  <TableCell>{p.categoryNameAr || p.category}</TableCell>
                  <TableCell dir="ltr" className="text-start tabular-nums">
                    {p.barcode}
                  </TableCell>
                  <TableCell>
                    <Badge variant={p.isOutOfStock86 ? 'destructive' : 'default'}>
                      {p.isOutOfStock86 ? 'موقوف' : 'نشط'}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
};
