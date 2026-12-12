import React, { useEffect, useRef } from 'react';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartItem } from '../../../types';
import {
  getCartItemDisplayTitle,
  getCartItemLineKey,
  getCartItemUnitPrice,
} from '../../../types';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import { multiplyMoney, roundMoney } from '../../../utils/money';

export interface CartPanelProps {
  items: CartItem[];
  currencySymbol?: string;
  formatMoney?: (amount: number) => string;
  onIncrement?: (lineKey: string) => void;
  onDecrement?: (lineKey: string) => void;
  onRemove?: (lineKey: string) => void;
  onUpdateNotes?: (lineKey: string, notes: string) => void;
  onSetExactQuantity?: (lineKey: string, quantity: number) => void;
  onUpdateItemDetails?: (lineKey: string, updates: Partial<CartItem>) => void;
  onAppendNoteTag?: (lineKey: string, tag: string) => void;
  emptyTitle?: string;
  emptyHint?: string;
  noteQuickTags?: string[];
}

export const CartPanel: React.FC<CartPanelProps> = ({
  items,
  currencySymbol = 'ج.م',
  formatMoney,
  onIncrement,
  onDecrement,
  onRemove,
  onUpdateNotes,
  onSetExactQuantity,
  onUpdateItemDetails: _onUpdateItemDetails,
  onAppendNoteTag,
  emptyTitle = 'السلة فارغة',
  emptyHint = 'اضغط على منتج لإضافته هنا.',
  noteQuickTags = ['بدون سكر', 'سكر زيادة', 'ثلج', 'حار'],
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef<number>(items.length);

  useEffect(() => {
    if (items.length > prevCountRef.current && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({
        top: scrollContainerRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
    prevCountRef.current = items.length;
  }, [items.length]);

  if (items.length === 0) {
    return (
      <div className="flex h-full min-h-[110px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed bg-card p-3 text-center text-muted-foreground">
        <ShoppingBag className="h-6 w-6" />
        <p className="text-xs font-semibold text-foreground">{emptyTitle}</p>
        <p className="text-[11px]">{emptyHint}</p>
      </div>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className="h-full min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1"
    >
      <div className="flex flex-col gap-1.5 pb-1">
        {items.map((item) => {
          const lineKey = getCartItemLineKey(item);
          const unitPrice = getCartItemUnitPrice(item);
          const lineTotal = multiplyMoney(unitPrice, item.quantity);
          const lineTotalText = formatMoney
            ? formatMoney(lineTotal)
            : `${roundMoney(lineTotal).toFixed(2)} ${currencySymbol}`;
          const unitPriceText = formatMoney
            ? formatMoney(unitPrice)
            : `${roundMoney(unitPrice).toFixed(2)} ${currencySymbol}`;
          return (
            <div
              key={lineKey}
              className="rounded-lg border bg-card p-2 shadow-2xs transition-[border-color,box-shadow] duration-150 hover:border-primary/50 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold leading-snug text-card-foreground break-words">
                    {getCartItemDisplayTitle(item)}
                  </p>
                  <p className="mt-0.5 text-[10.5px] leading-tight text-muted-foreground tabular-nums">
                    {unitPriceText} × {item.quantity}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="pos-touch-target-sm h-7 w-7 shrink-0 text-destructive hover:text-destructive"
                  onClick={() => onRemove?.(lineKey)}
                  aria-label="حذف الصنف"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="pos-touch-target-sm h-7 w-7 rounded-md transition-transform duration-100 active:scale-90"
                    onClick={() => onDecrement?.(lineKey)}
                    aria-label="تقليل الكمية"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </Button>
                  <span
                    key={`qty-label-${lineKey}-${item.quantity}`}
                    className={cn(
                      'min-w-7 text-center text-xs font-extrabold tabular-nums inline-block animate-hesba-pop',
                    )}
                    aria-live="polite"
                  >
                    {item.quantity}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="pos-touch-target-sm h-7 w-7 rounded-md transition-transform duration-100 active:scale-90"
                    onClick={() => onIncrement?.(lineKey)}
                    aria-label="زيادة الكمية"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                  {onSetExactQuantity ? (
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      defaultValue={item.quantity}
                      key={`qty-${lineKey}-${item.quantity}`}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= 0) onSetExactQuantity(lineKey, v);
                      }}
                      className="pos-touch-target-sm h-7 w-14 rounded-md border bg-background px-1 text-center text-[11px] tabular-nums focus:outline-none focus:border-primary"
                      aria-label="كمية دقيقة"
                    />
                  ) : null}
                </div>
                <p
                  key={`line-total-${lineKey}-${lineTotal}`}
                  className="text-xs sm:text-[13px] font-extrabold tabular-nums text-primary whitespace-nowrap animate-hesba-pop"
                >
                  {lineTotalText}
                </p>
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <input
                  type="text"
                  value={item.notes ?? ''}
                  onChange={(e) => onUpdateNotes?.(lineKey, e.target.value)}
                  placeholder="ملاحظة…"
                  className="h-7 min-w-20 flex-1 rounded-md border bg-background px-1.5 text-[10.5px]"
                  aria-label="ملاحظة الصنف"
                />
                {noteQuickTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    disabled={!onAppendNoteTag}
                    onClick={() => onAppendNoteTag?.(lineKey, tag)}
                    className="h-6 rounded-md border px-1.5 text-[10px] font-semibold leading-none transition-all duration-150 hover:border-primary hover:text-primary active:scale-95 disabled:opacity-40 whitespace-nowrap"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
