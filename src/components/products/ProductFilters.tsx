/**
 * SECURITY (audit T5b): فلاتر عرض فقط — بحث/تصنيف/حالة/فرز، وصفر ماني هنا.
 */
import React from 'react';
import { Search } from 'lucide-react';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../ui/select';
import { CategoryChips } from './CategoryChips';

export type ProductSortKey = 'name' | 'price';
export type ProductStatusFilter = 'all' | 'active' | 'inactive';

export interface ProductFiltersProps {
  searchValue: string;
  onSearchChange: (value: string) => void;
  categories: string[];
  activeCategory: string;
  onCategoryChange: (category: string) => void;
  status: ProductStatusFilter;
  onStatusChange: (status: ProductStatusFilter) => void;
  sortKey: ProductSortKey;
  onSortKeyChange: (key: ProductSortKey) => void;
  className?: string;
}

export const ProductFilters: React.FC<ProductFiltersProps> = ({
  searchValue,
  onSearchChange,
  categories,
  activeCategory,
  onCategoryChange,
  status,
  onStatusChange,
  sortKey,
  onSortKeyChange,
  className,
}) => (
  <div className={className}>
    <div className="flex flex-col gap-3 md:flex-row md:items-end">
      <div className="relative flex-1">
        <Label htmlFor="product-catalog-search" className="mb-1 block">
          بحث
        </Label>
        <Search
          className="pointer-events-none absolute bottom-2 start-3 h-4 w-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          id="product-catalog-search"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="ابحث بالاسم أو الباركود…"
          className="ps-9"
        />
      </div>
      <div>
        <Label htmlFor="product-status-filter" className="mb-1 block">
          الحالة
        </Label>
        <Select
          value={status}
          onValueChange={(value) =>
            onStatusChange(value as ProductStatusFilter)
          }
        >
          <SelectTrigger id="product-status-filter" className="w-full md:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">الكل</SelectItem>
            <SelectItem value="active">نشط</SelectItem>
            <SelectItem value="inactive">موقوف</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <Label htmlFor="product-sort-filter" className="mb-1 block">
          الفرز
        </Label>
        <Select
          value={sortKey}
          onValueChange={(value) => onSortKeyChange(value as ProductSortKey)}
        >
          <SelectTrigger id="product-sort-filter" className="w-full md:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name">بالاسم</SelectItem>
            <SelectItem value="price">بالسعر</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
    <CategoryChips
      categories={categories}
      activeCategory={activeCategory}
      onSelect={onCategoryChange}
      className="mt-3"
    />
  </div>
);
