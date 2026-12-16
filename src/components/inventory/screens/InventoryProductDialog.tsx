import React, { useEffect, useState } from 'react';
import type { Product } from '../../../types';
import { cn } from '../../../lib/utils';
import { isSafeImageUrl, sanitizeImageUrl } from '../../../utils/urlSecurity';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../ui/dialog';
import { Input } from '../../ui/input';
import { Label } from '../../ui/label';
import { getInventoryStatus } from './InventoryTable';

/**
 * نموذج إضافة/تعديل صنف للعرض والإدخال فقط.
 * SECURITY (audit T6): لا يخصم مخزونًا ولا يحسب تكلفة/ربحًا. الحفظ
 * يُسلَّم للأعلى عبر `onSave(draft)`، ومنطق الكتابة يبقى في الشاشة
 * الحالية (`InventoryView`/`ProductFormModal`) عند الربط لاحقًا.
 */
export interface ProductFormDraft {
  nameAr: string;
  nameEg: string;
  sku: string;
  barcode: string;
  categoryNameAr: string;
  price: string;
  stock: string;
  lowStockThreshold: string;
  expiryDate: string;
  imageUrl: string;
  isTaxExempt: boolean;
}

export interface InventoryProductDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  categories?: { id: string; label: string }[];
  onSave?: (draft: ProductFormDraft, productId: string | null) => void;
  saveDisabled?: boolean;
}

function productToDraft(product?: Product | null): ProductFormDraft {
  return {
    nameAr: product?.nameAr ?? '',
    nameEg: product?.nameEg ?? '',
    sku: product?.sku ?? '',
    barcode: product?.barcode ?? '',
    categoryNameAr: product?.categoryNameAr ?? '',
    price: product ? String(product.price) : '',
    stock: product ? String(product.stock) : '',
    lowStockThreshold: product ? String(product.lowStockThreshold) : '',
    expiryDate: product?.expiryDate ?? '',
    imageUrl: sanitizeImageUrl(product?.imageUrl),
    isTaxExempt: product?.isTaxExempt === true,
  };
}

export const InventoryProductDialog: React.FC<InventoryProductDialogProps> = ({
  open,
  onOpenChange,
  product,
  categories,
  onSave,
  saveDisabled,
}) => {
  const [draft, setDraft] = useState<ProductFormDraft>(() =>
    productToDraft(product),
  );
  const [urlError, setUrlError] = useState<string>('');

  useEffect(() => {
    if (open) {
      setUrlError('');
      setDraft(productToDraft(product));
    }
  }, [open, product]);

  const isEditing = Boolean(product);
  const statusInfo = product ? getInventoryStatus(product) : null;

  const updateField = <K extends keyof ProductFormDraft>(
    field: K,
    value: ProductFormDraft[K],
  ) => setDraft((prev) => ({ ...prev, [field]: value }));

  const handleSave = () => {
    if (!isSafeImageUrl(draft.imageUrl)) {
      setUrlError('رابط الصورة غير مسموح: يُسمح فقط بروابط http/https أو المسارات المحلية /');
      return;
    }
    setUrlError('');
    onSave?.(
      { ...draft, imageUrl: sanitizeImageUrl(draft.imageUrl) },
      product?.id ?? null,
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {isEditing ? 'تعديل صنف' : 'إضافة صنف جديد'}
            {statusInfo ? (
              <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
            ) : null}
          </DialogTitle>
          <DialogDescription>
            عدّل بيانات الصنف. الحفظ يتم من الشاشة الأم — هذا الحوار للإدخال
            والعرض فقط.
          </DialogDescription>
        </DialogHeader>

        <div className="grid max-h-[60vh] grid-cols-1 gap-4 overflow-y-auto pe-1 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="inv-name-eg">الاسم (عربي/مصري)</Label>
            <Input
              id="inv-name-eg"
              value={draft.nameEg}
              onChange={(e) => updateField('nameEg', e.target.value)}
              placeholder="مثال: قهوة عربية"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="inv-name-ar">الاسم (رسمي)</Label>
            <Input
              id="inv-name-ar"
              value={draft.nameAr}
              onChange={(e) => updateField('nameAr', e.target.value)}
              placeholder="الاسم بالعربية الفصحى"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="inv-sku">كود الصنف SKU</Label>
            <Input
              id="inv-sku"
              value={draft.sku}
              onChange={(e) => updateField('sku', e.target.value)}
              placeholder="COFFEE-001"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="inv-barcode">الباركود</Label>
            <Input
              id="inv-barcode"
              value={draft.barcode}
              onChange={(e) => updateField('barcode', e.target.value)}
              placeholder="امسح أو اكتب الباركود"
              dir="ltr"
              className="text-start"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="inv-category">التصنيف</Label>
            {categories && categories.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {categories.map((category) => (
                  <Button
                    key={category.id}
                    type="button"
                    size="sm"
                    variant={
                      draft.categoryNameAr === category.label
                        ? 'default'
                        : 'outline'
                    }
                    onClick={() =>
                      updateField('categoryNameAr', category.label)
                    }
                  >
                    {category.label}
                  </Button>
                ))}
              </div>
            ) : (
              <Input
                id="inv-category"
                value={draft.categoryNameAr}
                onChange={(e) =>
                  updateField('categoryNameAr', e.target.value)
                }
                placeholder="اسم التصنيف"
              />
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="inv-expiry">تاريخ انتهاء الصلاحية</Label>
            <Input
              id="inv-expiry"
              type="date"
              value={draft.expiryDate}
              onChange={(e) => updateField('expiryDate', e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="inv-price">سعر البيع</Label>
            <Input
              id="inv-price"
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={draft.price}
              onChange={(e) => updateField('price', e.target.value)}
              placeholder="0.00"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="inv-stock">الكمية الحالية</Label>
            <Input
              id="inv-stock"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={draft.stock}
              onChange={(e) => updateField('stock', e.target.value)}
              placeholder="0"
            />
          </div>

          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="inv-min">الحد الأدنى للتنبيه</Label>
            <Input
              id="inv-min"
              type="number"
              min="0"
              step="1"
              inputMode="numeric"
              value={draft.lowStockThreshold}
              onChange={(e) =>
                updateField('lowStockThreshold', e.target.value)
              }
              placeholder="0"
            />
            <p className="text-xs text-muted-foreground">
              عند نزول الكمية لهذا الحد أو تحته تظهر شارة «قارب على النفاد»
              وتنبيه بصري في صف الصنف.
            </p>
          </div>

          <div className={cn('space-y-2 sm:col-span-2')}>
            <Label htmlFor="inv-image">رابط صورة (اختياري)</Label>
            <Input
              id="inv-image"
              value={draft.imageUrl}
              onChange={(e) => {
                updateField('imageUrl', e.target.value);
                if (urlError) setUrlError('');
              }}
              placeholder="https://…"
              dir="ltr"
              className="text-start"
            />
            {urlError ? (
              <p className="text-xs font-bold text-destructive">{urlError}</p>
            ) : null}
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-foreground sm:col-span-2">
            <input
              type="checkbox"
              checked={draft.isTaxExempt}
              onChange={(e) => updateField('isTaxExempt', e.target.checked)}
            />
            <span>صنف معفى من ضريبة القيمة المضافة (0% VAT)</span>
          </label>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            إلغاء
          </Button>
          <Button
            type="button"
            onClick={handleSave}
            disabled={saveDisabled || !onSave}
          >
            حفظ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
