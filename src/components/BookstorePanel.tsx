// Bookstore/stationery panel split out of GeneralCommercialHub (phase 4 batch 3, step 5).
// JSX and the four quick-calc states moved together (byte-identical); the states
// were used nowhere outside this section. Props: isAdmin + onAddQuickItemToCart.
import React, { useState } from 'react';
import { Printer, Plus } from 'lucide-react';

export interface BookstorePanelProps {
  isAdmin: boolean;
  onAddQuickItemToCart: (item: {
    nameAr: string;
    price: number;
    unit: string;
    notes?: string;
    customerName?: string;
    customerPhone?: string;
  }) => void;
}

export const BookstorePanel: React.FC<BookstorePanelProps> = ({
  isAdmin,
  onAddQuickItemToCart,
}) => {
  const [serviceType, setServiceType] = useState('تصوير ورق ليزر A4');
  const [pagesCount, setPagesCount] = useState<string>('50');
  const [pageRate, setPageRate] = useState<string>('1.0');
  const [bindingExtra, setBindingExtra] = useState<number>(15);

  return (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Printer className="h-4 w-4" />
              </div>
              <span>حاسبة خدمات التصوير والطباعة والتغليف للمكتبات</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                نوع الخدمة الفورية:
              </label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="تصوير ورق ليزر A4">تصوير ورق ليزر A4</option>
                <option value="طباعة ألوان ليزر فاخرة">طباعة ألوان ليزر فاخرة</option>
                <option value="طباعة أبحاث ومذكرات جامعية">طباعة أبحاث ومذكرات جامعية</option>
                <option value="شنطة مستلزمات مدرسية مجمعة">شنطة مستلزمات مدرسية مجمعة</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                عدد الورق / النسخ:
              </label>
              <input
                type="number"
                min="1"
                value={pagesCount}
                onChange={(e) => setPagesCount(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                <span>سعر الورقة (ج.م):</span>
              </label>
              <input
                type="number"
                step="0.25"
                min="0.25"
                readOnly={!isAdmin}
                value={pageRate}
                onChange={(e) => {
                  if (!isAdmin) return;
                  setPageRate(e.target.value);
                }}
                className={`w-full h-10 rounded-2xl border px-3 text-center font-mono tabular-nums text-xs font-extrabold ${
                  isAdmin
                    ? 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]'
                    : 'bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)] cursor-not-allowed'
                }`}
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                إضافة تغليف / كعب سلك:
              </label>
              <select
                value={bindingExtra}
                onChange={(e) => setBindingExtra(parseInt(e.target.value, 10))}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value={0}>بدون تغليف (0 ج)</option>
                <option value={15}>كعب سلك حلزوني (+15 ج)</option>
                <option value={25}>تغليف حراري فاخر (+25 ج)</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
            <div className="px-4 py-2 rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] text-xs font-bold text-[var(--md-sys-color-on-surface-variant)]">
              الإجمالي المحسوب:{' '}
              <span className="text-[var(--md-sys-color-on-surface)] font-mono tabular-nums text-sm font-extrabold">
                {(
                  (parseFloat(pagesCount) || 1) * (parseFloat(pageRate) || 1) +
                  bindingExtra
                ).toFixed(2)}{' '}
                ج.م
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                const cnt = parseFloat(pagesCount) || 1;
                const rate = parseFloat(pageRate) || 1;
                const total = Math.round(cnt * rate + bindingExtra);
                onAddQuickItemToCart({
                  nameAr: `${serviceType} (${cnt} ورقة)`,
                  price: total,
                  unit: 'خدمة مكتبية',
                  notes:
                    bindingExtra > 0
                      ? `شامل تغليف/كعب سلك بقيمة ${bindingExtra} ج`
                      : undefined,
                });
              }}
              className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة الخدمة للفاتورة</span>
            </button>
          </div>
        </div>
  );
};
