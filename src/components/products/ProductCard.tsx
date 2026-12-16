/**
 * SECURITY (audit T5b): الكارت يعرض السعر كما وصل فقط — صفر حساب مالي هنا.
 */
import React from 'react';
import type { Product } from '../../types';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { cn } from '../../lib/utils';
import { sanitizeImageUrl } from '../../utils/urlSecurity';

export interface ProductCardProps {
  product: Product;
  formatMoney?: (amount: number) => string;
  onEdit?: (product: Product) => void;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  formatMoney,
  onEdit,
  className,
}) => {
  const inactive = product.isOutOfStock86 === true;
  const priceText = formatMoney ? formatMoney(product.price) : String(product.price);
  const safeImageUrl = sanitizeImageUrl(product.imageUrl);
  return (
    <Card className={cn('min-h-24', className)}>
      <CardContent className="flex h-full items-center gap-3 p-3">
        {safeImageUrl ? (
          <img
            src={safeImageUrl}
            alt={product.nameAr}
            className="h-16 w-16 shrink-0 rounded-lg object-cover"
            loading="lazy"
          />
        ) : (
          <span
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-muted text-xl font-bold text-muted-foreground"
            aria-hidden="true"
          >
            {product.nameAr.charAt(0)}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold">{product.nameAr}</span>
          <span className="mt-1 block text-sm font-extrabold text-primary tabular-nums">
            {priceText}
          </span>
          <span className="mt-1 flex flex-wrap gap-1">
            <Badge variant="secondary">
              {product.categoryNameAr || product.category}
            </Badge>
            <Badge variant={inactive ? 'destructive' : 'default'}>
              {inactive ? 'موقوف' : 'نشط'}
            </Badge>
          </span>
        </span>
        {onEdit ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onEdit(product)}
            aria-label={`تعديل ${product.nameAr}`}
          >
            تعديل
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
};
