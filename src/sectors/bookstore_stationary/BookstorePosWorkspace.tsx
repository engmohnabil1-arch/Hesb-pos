import React, { useState } from 'react';
import { BookOpen, Copy, Printer } from 'lucide-react';
import type { Currency, Dialect, Product, UserRole } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import {
  ProductTileGrid,
  type ProductTileGridCategory,
} from '../../components/pos/screens/ProductTileGrid';
import { BookstorePanel } from '../../components/BookstorePanel';
import { TouchNumpad } from '../../components/pos/TouchNumpad';

export interface BookstorePosWorkspaceProps {
  products: Product[];
  categories: ProductTileGridCategory[];
  favorites?: Product[];
  onToggleFavorite?: (product: Product) => void;
  bestSellerIds?: string[];
  currency: Currency;
  dialect: Dialect;
  selectedCategoryId?: string;
  onSelectCategory?: (categoryId: string) => void;
  onActivateProduct: (product: Product) => void;
  isOutOfStock: (product: Product) => boolean;
  userRole: UserRole;
  onAddQuickItemToCart: (params: {
    nameAr: string;
    price: number;
    unit?: string;
    notes?: string;
    customerName?: string;
    customerPhone?: string;
  }) => void;
}

type BookstoreTab = 'print_center' | 'books_stationery';

export const BookstorePosWorkspace: React.FC<BookstorePosWorkspaceProps> = ({
  products,
  categories,
  favorites,
  onToggleFavorite,
  bestSellerIds,
  currency,
  dialect,
  selectedCategoryId,
  onSelectCategory,
  onActivateProduct,
  isOutOfStock,
  userRole,
  onAddQuickItemToCart,
}) => {
  const isAdmin = userRole !== 'cashier';
  const [activeTab, setActiveTab] = useState<BookstoreTab>('books_stationery');
  const [pagesInput, setPagesInput] = useState<string>('30');
  const [pageRate, setPageRate] = useState<number>(1.0);
  const [bindingCost, setBindingCost] = useState<number>(0);

  const pagesNum = Math.max(0, Number(pagesInput) || 0);
  const totalPrintCost = Math.round((pagesNum * pageRate + bindingCost) * 100) / 100;

  const tabBtnClass = (tab: BookstoreTab) =>
    `pos-touch-target shrink-0 rounded-xl border px-3.5 py-2 text-xs font-extrabold transition-colors cursor-pointer flex items-center gap-2 whitespace-nowrap ${
      activeTab === tab
        ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)] shadow-sm'
        : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-low)]'
    }`;

  return (
    <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('books_stationery')}
            className={tabBtnClass('books_stationery')}
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>الكتب والأدوات والتصوير السريع</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('print_center')}
            className={tabBtnClass('print_center')}
          >
            <Printer className="h-4 w-4 shrink-0" />
            <span>حاسبة التصوير والطباعة والتغليف</span>
          </button>
        </div>
      </div>

      {activeTab === 'books_stationery' && (
        <div className="flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
          <div className="shrink-0 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-2.5 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-1.5">
              <Copy className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
              <span>تصوير فوري بضغطة واحدة:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: '10 ورقات A4', pages: 10, price: 10 },
                { label: '25 ورقة A4', pages: 25, price: 25 },
                { label: '50 ورقة + تغليف سلك', pages: 50, price: 65 },
                { label: 'طباعة ألوان 10 ورقات', pages: 10, price: 35 },
              ].map((job) => (
                <button
                  key={job.label}
                  type="button"
                  onClick={() =>
                    onAddQuickItemToCart({
                      nameAr: job.label,
                      price: job.price,
                      unit: `${job.pages} ورقة`,
                    })
                  }
                  className="pos-touch-target-sm h-9 px-3 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-primary-container)]/50 hover:bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] text-xs font-extrabold cursor-pointer"
                >
                  {job.label} ({formatCurrency(job.price, currency, dialect)})
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveTab('print_center')}
                className="pos-touch-target-sm h-9 px-3 rounded-xl bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-extrabold cursor-pointer"
              >
                حاسبة مفصلة
              </button>
            </div>
          </div>

          <ProductTileGrid
            showSearch={false}
            favorites={favorites}
            onToggleFavorite={onToggleFavorite}
            bestSellerIds={bestSellerIds}
            products={products}
            categories={categories}
            currency={currency}
            dialect={dialect}
            selectedCategoryId={selectedCategoryId}
            onSelectCategory={onSelectCategory}
            onActivateProduct={onActivateProduct}
            isOutOfStock={isOutOfStock}
          />
        </div>
      )}

      {activeTab === 'print_center' && (
        <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pe-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 space-y-3">
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] p-4 space-y-3">
                <h3 className="text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  تسعير الطباعة والتغليف السريع بالتاتش
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      فئة سعر الورقة:
                    </label>
                    <select
                      value={pageRate}
                      onChange={(e) => setPageRate(Number(e.target.value) || 1)}
                      className="pos-touch-target-sm w-full h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                    >
                      <option value={0.75}>أبيض وأسود وجهين (0.75 ج)</option>
                      <option value={1}>أبيض وأسود ليزر (1.00 ج)</option>
                      <option value={3}>ألوان ليزر (3.00 ج)</option>
                      <option value={5}>طباعة كوشيه/صور (5.00 ج)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1">
                      التغليف والتكعيب:
                    </label>
                    <select
                      value={bindingCost}
                      onChange={(e) => setBindingCost(Number(e.target.value) || 0)}
                      className="pos-touch-target-sm w-full h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-2.5 text-xs font-bold text-[var(--md-sys-color-on-surface)]"
                    >
                      <option value={0}>تدبيس فقط (مجاني)</option>
                      <option value={15}>تغليف سلك حلزوني (+15 ج)</option>
                      <option value={35}>تغليف حراري فاخر (+35 ج)</option>
                    </select>
                  </div>
                </div>
              </div>

              <BookstorePanel
                isAdmin={isAdmin}
                onAddQuickItemToCart={onAddQuickItemToCart}
              />
            </div>

            <div className="lg:col-span-5">
              <TouchNumpad
                title="عدد الورق / الصفحات"
                unitLabel="ورقة"
                allowDecimal={false}
                value={pagesInput}
                onChange={setPagesInput}
                presets={[
                  { label: '10', value: '10' },
                  { label: '25', value: '25' },
                  { label: '50', value: '50' },
                  { label: '100', value: '100' },
                  { label: '200', value: '200' },
                ]}
                onConfirm={() => {
                  if (pagesNum <= 0 || totalPrintCost <= 0) return;
                  onAddQuickItemToCart({
                    nameAr: `تصوير/طباعة ${pagesNum} ورقة${bindingCost > 0 ? ' + تغليف' : ''}`,
                    price: totalPrintCost,
                    unit: `${pagesNum} ورقة`,
                    notes: `سعر الورقة: ${pageRate} ج`,
                  });
                }}
                confirmLabel={`إضافة ${pagesNum} ورقة (${formatCurrency(
                  totalPrintCost,
                  currency,
                  dialect
                )})`}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
