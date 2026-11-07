import { useEffect } from 'react';

export interface ShortcutDefinition {
  key: string;
  label: string;
  labelAr: string;
  description: string;
  action: () => void;
  badge?: string;
  category?: 'checkout' | 'cart' | 'navigation' | 'hardware';
}

export interface UseKeyboardShortcutsOptions {
  enabled?: boolean;
  onSearchFocus?: () => void;
  onFastCash?: () => void;
  onCardPay?: () => void;
  onToggleOrderType?: () => void;
  onHoldCart?: () => void;
  onRecallCart?: () => void;
  onOpenBarcodeModal?: () => void;
  onKickDrawer?: () => void;
  onToggleFullscreen?: () => void;
  onEscape?: () => void;
  onSplitBill?: () => void;
}

export function useKeyboardShortcuts({
  enabled = true,
  onSearchFocus,
  onFastCash,
  onCardPay,
  onToggleOrderType,
  onHoldCart,
  onRecallCart,
  onOpenBarcodeModal,
  onKickDrawer,
  onToggleFullscreen,
  onEscape,
  onSplitBill,
}: UseKeyboardShortcutsOptions) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const activeElement = document.activeElement;
      const tagName = activeElement?.tagName.toLowerCase();
      const isInput =
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        (activeElement as HTMLElement)?.isContentEditable;

      // Escape always works
      if (event.key === 'Escape') {
        event.preventDefault();
        onEscape?.();
        return;
      }

      // F1: Focus Search Box
      if (event.key === 'F1') {
        event.preventDefault();
        onSearchFocus?.();
        return;
      }

      // F2: Fast Cash Checkout
      if (event.key === 'F2') {
        event.preventDefault();
        onFastCash?.();
        return;
      }

      // F3: Cycle Order Type (Takeaway / Dine-in / Delivery)
      if (event.key === 'F3') {
        event.preventDefault();
        onToggleOrderType?.();
        return;
      }

      // F4: Card Payment
      if (event.key === 'F4') {
        event.preventDefault();
        onCardPay?.();
        return;
      }

      // F7: Split Bill
      if (event.key === 'F7') {
        event.preventDefault();
        onSplitBill?.();
        return;
      }

      // F8: Park / Hold Cart
      if (event.key === 'F8') {
        event.preventDefault();
        onHoldCart?.();
        return;
      }

      // F9: Recall Held Orders
      if (event.key === 'F9') {
        event.preventDefault();
        onRecallCart?.();
        return;
      }

      // F10: Barcode / Electronic Scale Dialog
      if (event.key === 'F10') {
        event.preventDefault();
        onOpenBarcodeModal?.();
        return;
      }

      // F11: Fullscreen toggle (built-in or custom)
      if (event.key === 'F11') {
        if (onToggleFullscreen) {
          event.preventDefault();
          onToggleFullscreen();
        }
        return;
      }

      // F12: Kick Electric Cash Drawer
      if (event.key === 'F12') {
        event.preventDefault();
        onKickDrawer?.();
        return;
      }

      // Space: Fast Cash Checkout only if NOT currently typing in an input
      if (event.code === 'Space' && !isInput) {
        event.preventDefault();
        onFastCash?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    enabled,
    onSearchFocus,
    onFastCash,
    onCardPay,
    onToggleOrderType,
    onHoldCart,
    onRecallCart,
    onOpenBarcodeModal,
    onKickDrawer,
    onToggleFullscreen,
    onEscape,
    onSplitBill,
  ]);
}

export const KEYBOARD_HIGHWAY_ITEMS: {
  key: string;
  labelAr: string;
  descAr: string;
  color: string;
}[] = [
  { key: 'F1', labelAr: 'بحث سريع', descAr: 'تركيز فوري على حقل البحث', color: 'bg-slate-700 text-white' },
  { key: 'F2', labelAr: 'كاش فوري', descAr: 'إنهاء الفاتورة نقدياً', color: 'bg-emerald-600 text-white' },
  { key: 'F3', labelAr: 'نوع الطلب', descAr: 'سفري / صالة / توصيل', color: 'bg-amber-600 text-white' },
  { key: 'F4', labelAr: 'بطاقة بنكية', descAr: 'دفع بالفيزا والمحافظ', color: 'bg-blue-600 text-white' },
  { key: 'F7', labelAr: 'تقسيم شيك', descAr: 'تقسيم الفاتورة بالأصناف', color: 'bg-purple-600 text-white' },
  { key: 'F8', labelAr: 'تعليق طلب', descAr: 'حفظ الفاتورة معلقة بالذاكرة', color: 'bg-orange-600 text-white' },
  { key: 'F9', labelAr: 'استرجاع معلق', descAr: 'استدعاء الطلبات المعلقة', color: 'bg-indigo-600 text-white' },
  { key: 'F10', labelAr: 'ميزان / باركود', descAr: 'فتح فاحص الباركود والميزان', color: 'bg-teal-600 text-white' },
  { key: 'F12', labelAr: 'فتح الدرج', descAr: 'نبضة كهربائية لفتح درج النقدية', color: 'bg-rose-600 text-white' },
  { key: 'Space', labelAr: 'كاش سريع', descAr: 'تحصيل نقدي عند عدم الكتابة', color: 'bg-slate-900 text-white' },
  { key: 'Esc', labelAr: 'إلغاء / إغلاق', descAr: 'إغلاق النوافذ المنبثقة', color: 'bg-slate-200 text-slate-800' },
];
