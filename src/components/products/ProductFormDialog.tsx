/**
 * SECURITY (audit T5b + T14): نموذج حقول فقط — يبني مسودة ويعطيها لـ onSave.
 * لا يحسب سعرًا/ضريبة/خصمًا، ولا يحفظ شيء بنفسه. يتحقق من قائمة سماح روابط الصور.
 */
import React, { useEffect, useState } from 'react';
import type { Product } from '../../types';
import { isSafeImageUrl, sanitizeImageUrl } from '../../utils/urlSecurity';
import { Button } from '../ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../ui/dialog';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Textarea } from '../ui/textarea';

export interface ProductDraft {
  nameAr: string;
  nameEn: string;
  price: number;
  category: string;
  categoryNameAr: string;
  barcode: string;
  description: string;
  imageUrl: string;
  isOutOfStock86: boolean;
  isTaxExempt: boolean;
}

export interface ProductFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product?: Product | null;
  onSave: (draft: ProductDraft, editingId?: string) => void;
}

const emptyDraft: ProductDraft = {
  nameAr: '',
  nameEn: '',
  price: 0,
  category: '',
  categoryNameAr: '',
  barcode: '',
  description: '',
  imageUrl: '',
  isOutOfStock86: false,
  isTaxExempt: false,
};

export const ProductFormDialog: React.FC<ProductFormDialogProps> = ({
  open,
  onOpenChange,
  product,
  onSave,
}) => {
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft);
  const [urlError, setUrlError] = useState<string>('');
  useEffect(() => {
    if (!open) return;
    setUrlError('');
    setDraft(
      product
        ? {
            nameAr: product.nameAr,
            nameEn: product.nameEn,
            price: product.price,
            category: product.category,
            categoryNameAr: product.categoryNameAr || product.category,
            barcode: product.barcode,
            description: product.description || '',
            imageUrl: sanitizeImageUrl(product.imageUrl),
            isOutOfStock86: product.isOutOfStock86 === true,
            isTaxExempt: product.isTaxExempt === true,
          }
        : emptyDraft,
    );
  }, [open, product]);
  const set = (patch: Partial<ProductDraft>) =>
    setDraft((d) => ({ ...d, ...patch }));
  const priceText = Number.isFinite(draft.price) ? String(draft.price) : '';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{product ? 'تعديل منتج' : 'إضافة منتج'}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3">
          <div>
            <Label htmlFor="pf-name">الاسم</Label>
            <Input
              id="pf-name"
              value={draft.nameAr}
              onChange={(e) => set({ nameAr: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="pf-name-en">الاسم بالإنجليزية</Label>
            <Input
              id="pf-name-en"
              value={draft.nameEn}
              onChange={(e) => set({ nameEn: e.target.value })}
              dir="ltr"
            />
          </div>
          <div>
            <Label htmlFor="pf-price">السعر</Label>
            <Input
              id="pf-price"
              type="number"
              inputMode="decimal"
              value={priceText}
              onChange={(e) => set({ price: e.target.valueAsNumber })}
            />
          </div>
          <div>
            <Label htmlFor="pf-category">التصنيف</Label>
            <Input
              id="pf-category"
              value={draft.categoryNameAr}
              onChange={(e) =>
                set({
                  categoryNameAr: e.target.value,
                  category: e.target.value,
                })
              }
            />
          </div>
          <div>
            <Label htmlFor="pf-barcode">الباركود</Label>
            <Input
              id="pf-barcode"
              value={draft.barcode}
              onChange={(e) => set({ barcode: e.target.value })}
              dir="ltr"
              className="text-start"
            />
          </div>
          <div>
            <Label htmlFor="pf-desc">الوصف</Label>
            <Textarea
              id="pf-desc"
              value={draft.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          </div>
          <div>
            <Label htmlFor="pf-image">رابط الصورة</Label>
            <Input
              id="pf-image"
              value={draft.imageUrl}
              onChange={(e) => {
                set({ imageUrl: e.target.value });
                if (urlError) setUrlError('');
              }}
              dir="ltr"
              className="text-start"
            />
            {urlError ? (
              <p className="mt-1 text-xs font-bold text-destructive">{urlError}</p>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={!draft.isOutOfStock86}
                onChange={(e) => set({ isOutOfStock86: !e.target.checked })}
              />{' '}
              نشط
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.isTaxExempt}
                onChange={(e) => set({ isTaxExempt: e.target.checked })}
              />{' '}
              معفى من ضريبة القيمة المضافة (0%)
            </label>
          </div>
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
            onClick={() => {
              if (!isSafeImageUrl(draft.imageUrl)) {
                setUrlError('رابط الصورة غير مسموح: يُسمح فقط بروابط http/https أو المسارات المحلية /');
                return;
              }
              onSave({ ...draft, imageUrl: sanitizeImageUrl(draft.imageUrl) }, product?.id);
              onOpenChange(false);
            }}
          >
            حفظ
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
