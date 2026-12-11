/**
 * SECURITY (audit T5b): شاشة الكتالوج للعرض والتحرير البصري فقط.
 * ممنوع حساب أي سعر أو ضريبة أو خصم هنا — السعر يأتي جاهزًا من الأعلى
 * ويعاد كما هو في onSave. الحفظ الفعلي والتحقق من الرابط مسؤولية الشاشة الأم.
 */
import React from 'react';
import { Button } from '../ui/button';
import { cn } from '../../lib/utils';

export interface CategoryChipsProps {
  categories: string[];
  activeCategory: string;
  onSelect: (category: string) => void;
  className?: string;
}

export const CATEGORY_ALL = '__all__';

export const CategoryChips: React.FC<CategoryChipsProps> = ({
  categories,
  activeCategory,
  onSelect,
  className,
}) => (
  <div
    className={cn('flex gap-2 overflow-x-auto pb-1', className)}
    role="tablist"
    aria-label="تصنيفات المنتجات"
  >
    <Button
      type="button"
      role="tab"
      aria-selected={activeCategory === CATEGORY_ALL}
      variant={activeCategory === CATEGORY_ALL ? 'default' : 'secondary'}
      className="shrink-0"
      onClick={() => onSelect(CATEGORY_ALL)}
    >
      الكل
    </Button>
    {categories.map((category) => (
      <Button
        key={category}
        type="button"
        role="tab"
        aria-selected={activeCategory === category}
        variant={activeCategory === category ? 'default' : 'secondary'}
        className="shrink-0"
        onClick={() => onSelect(category)}
      >
        {category}
      </Button>
    ))}
  </div>
);
