import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartItem } from '../../../types';
import {
  getCartItemDisplayTitle,
  getCartItemLineKey,
  getCartItemUnitPrice,
} from '../../../types';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import { ScrollArea } from '../../ui/scroll-area';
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
  onUpdateItemDetails,
  onAppendNoteTag,
  emptyTitle = 'السلة فارغة',
  emptyHint = 'اضغط على منتج لإضافته هنا.',
}) => {
  if (items.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-xl border border-dashed bg-card p-8 text-center text-muted-foreground">
        <ShoppingBag className="h-10 w-10" />
        <p className="font-semibold text-foreground">{emptyTitle}</p>
        <p className="text-sm">{emptyHint}</p>
      </div>
    );
  }

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="flex flex-col gap-2 pb-2">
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
              className="rounded-xl border bg-card p-3 shadow-sm transition-[border-color,box-shadow] duration-150 hover:border-primary/50 hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-card-foreground">
                    {getCartItemDisplayTitle(item)}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {unitPriceText} × {item.quantity}
                  </p>
                  {item.notes ? (
                    <p className="mt-1 text-xs text-muted-foreground">
                      ملاحظة: {item.notes}
                    </p>
                  ) : null}
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <input
                      type="text"
                      value={item.notes ?? ''}
                      onChange={(e) => onUpdateNotes?.(lineKey, e.target.value)}
                      placeholder="ملاحظة للصنف (سكر/ثلج…)"
                      className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-2.5 text-xs"
                      aria-label="ملاحظة الصنف"
                    />
                    {['بدون سكر', 'سكر زيادة', 'ثلج', 'حار'].map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        disabled={!onAppendNoteTag}
                        onClick={() => onAppendNoteTag?.(lineKey, tag)}
                        className="h-9 rounded-full border px-3 text-[11px] font-bold transition-all duration-150 hover:border-primary hover:text-primary active:scale-95 disabled:opacity-40"
                      >
                        {tag}
                      </button>
                    ))}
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
                        className="h-9 w-20 rounded-xl border bg-background px-2 text-center text-xs tabular-nums focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 transition-shadow"
                        aria-label="كمية دقيقة"
                      />
                    ) : null}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0 text-destructive hover:text-destructive"
                  onClick={() => onRemove?.(lineKey)}
                  aria-label="حذف الصنف"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-11 w-11"
                    onClick={() => onDecrement?.(lineKey)}
                    aria-label="تقليل الكمية"
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <span
                    className={cn(
                      'min-w-12 text-center text-lg font-extrabold tabular-nums',
                    )}
                    aria-live="polite"
                  >
                    {item.quantity}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-11 w-11"
                    onClick={() => onIncrement?.(lineKey)}
                    aria-label="زيادة الكمية"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-base font-extrabold text-primary">
                  {lineTotalText}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
};
