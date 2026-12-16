import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  CheckCircle2,
  Smartphone,
  CreditCard,
  Banknote,
  Star,
  X,
  QrCode,
  ExternalLink,
} from 'lucide-react';
import { CartItem, Currency, Dialect } from '../types';
import { formatCurrency } from '../utils/formatters';
import { AppLogo } from './AppLogo';
import { normalizeLang } from '../utils/i18n';
import { sanitizeImageUrl } from '../utils/urlSecurity';
import { EmptyStateView, StatusIndicator } from './ui/SaasPrimitives';

interface CustomerDisplayModalProps {
  isOpen: boolean;
  onClose: () => void;
  branchName: string;
  cart: CartItem[];
  subtotal: number;
  discountAmount: number;
  taxAmount: number;
  deliveryFee: number;
  total: number;
  paidAmount: number;
  changeAmount: number;
  paymentMethod: string;
  currency: Currency;
  dialect: Dialect;
  customerName?: string;
  virtualBrandName?: string;
}

export const CustomerDisplayModal: React.FC<CustomerDisplayModalProps> = ({
  isOpen,
  onClose,
  branchName,
  cart,
  subtotal,
  discountAmount,
  taxAmount,
  deliveryFee,
  total,
  paidAmount,
  changeAmount,
  paymentMethod,
  currency,
  dialect,
  customerName,
  virtualBrandName,
}) => {
  const [selectedRating, setSelectedRating] = useState<number | null>(null);
  const isEn = normalizeLang(dialect) === 'en';

  if (!isOpen) return null;

  const totalPieces = cart.reduce((sum, i) => sum + i.quantity, 0);

  const handleOpenPopoutWindow = () => {
    try {
      window.open(
        `${window.location.origin}${window.location.pathname}?app=customer_display`,
        'hesba_cds_screen',
        'width=1024,height=768,menubar=no,toolbar=no,location=no,status=no'
      );
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[3px] p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="شاشة عرض العميل التفاعلية"
        className="w-full max-w-5xl rounded-3xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] shadow-2xl overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top CDS Frame Bar */}
        <div className="bg-[var(--md-sys-color-surface-container-lowest)] px-5 py-3.5 flex items-center justify-between border-b border-[var(--md-sys-color-outline-variant)]">
          <div className="flex items-center gap-3">
            <AppLogo size="sm" theme="obsidian" />
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  {isEn
                    ? 'Interactive Customer Display Screen (CDS)'
                    : 'شاشة عرض العميل التفاعلية (Customer Display Screen - CDS)'}
                </span>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  <span>{isEn ? 'Live' : 'مباشر Live'}</span>
                </span>
              </div>
              <p className="text-[11px] text-slate-300 font-medium mt-0.5">
                {virtualBrandName ? `${virtualBrandName} · ` : ''}
                {branchName} —{' '}
                {isEn
                  ? 'Displays real-time invoice and quick payment QR code'
                  : 'تظهر للعميل تفاصيل الفاتورة اللحظية ورمز الدفع السريع'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleOpenPopoutWindow}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={isEn ? 'Open as external window for 2nd monitor' : 'فتح كنافذة مستقلة للشاشة الثانية'}
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{isEn ? 'Dual Screen Pop-out' : 'نافذة شاشة ثانية مستقلة'}</span>
            </button>

            <button
              type="button"
              aria-label={isEn ? 'Close' : 'إغلاق'}
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-white transition-colors cursor-pointer shrink-0"
              title={isEn ? 'Close' : 'إغلاق شاشة العميل'}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Dual-Column Customer Display */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 p-5 sm:p-6">
          {/* RIGHT COLUMN (7 cols): Live Itemized Customer Receipt */}
          <div className="lg:col-span-7 md3-card p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--md-sys-color-outline-variant)] gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                    {customerName
                      ? isEn
                        ? `Welcome, ${customerName}`
                        : `أهلاً بك يا ${customerName}`
                      : isEn
                      ? 'Welcome — Your Order Details'
                      : 'أهلاً بك — تفاصيل طلبك الحالي'}
                  </h3>
                  <p className="text-xs text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                    {isEn
                      ? 'Please review your items and quantities on screen'
                      : 'يرجى مراجعة الأصناف والكميات المسجلة على الشاشة'}
                  </p>
                </div>
                <StatusIndicator
                  tone="info"
                  label={`${cart.length} ${isEn ? 'Items' : 'أصناف'} · ${totalPieces} ${isEn ? 'Pcs' : 'قطع'}`}
                />
              </div>

              {cart.length === 0 ? (
                <div className="py-6">
                  <EmptyStateView
                    icon={<ShoppingBag className="h-5 w-5" />}
                    title={isEn ? `Welcome to ${branchName}` : `مرحباً بك في ${branchName}`}
                    description={
                      isEn
                        ? 'Your order items and totals will appear here live as entered by cashier'
                        : 'ستظهر أصناف طلبك وتفاصيل الفاتورة هنا فور تسجيلها بواسطة الكاشير'
                    }
                  />
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1 divide-y divide-[var(--md-sys-color-outline-variant)]">
                  {cart.map((item, index) => (
                    <div
                      key={item.product.id}
                      className="pt-2.5 first:pt-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="h-6 w-6 rounded-full bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {index + 1}
                        </span>
                        <div className="relative h-12 w-12 rounded-2xl bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] shrink-0 overflow-hidden flex items-center justify-center">
                          <ShoppingBag className="h-5 w-5 text-[var(--md-sys-color-on-surface-variant)]" />
                          {sanitizeImageUrl(item.product.imageUrl) && (
                            <img
                              src={sanitizeImageUrl(item.product.imageUrl)}
                              alt={item.product.nameEg}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className="absolute inset-0 h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs sm:text-sm font-bold text-[var(--md-sys-color-on-surface)] truncate">
                            {isEn ? item.product.nameEn || item.product.nameEg : item.product.nameEg}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium mt-0.5">
                            <span className="font-mono tabular-nums">
                              {item.quantity} × {formatCurrency(item.product.price, currency, dialect)}
                            </span>
                            {item.selectedSize && (
                              <span className="text-amber-700 dark:text-amber-400">· {item.selectedSize}</span>
                            )}
                            {item.selectedColor && (
                              <span className="text-sky-700 dark:text-sky-400">· {item.selectedColor}</span>
                            )}
                            {item.notes && (
                              <span className="text-emerald-700 dark:text-emerald-400">· {item.notes}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono font-bold text-sm text-[var(--md-sys-color-on-surface)] tabular-nums shrink-0">
                        {formatCurrency(item.product.price * item.quantity, currency, dialect)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Totals Box */}
            <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-2 text-xs">
              <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] font-medium">
                <span>{isEn ? 'Subtotal:' : 'المجموع الفرعي:'}</span>
                <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                  {formatCurrency(subtotal, currency, dialect)}
                </span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 dark:text-emerald-400 font-semibold">
                  <span>{isEn ? 'Discount Applied:' : 'قيمة الخصم الممنوح:'}</span>
                  <span className="font-mono tabular-nums">
                    -{formatCurrency(discountAmount, currency, dialect)}
                  </span>
                </div>
              )}

              <div className="flex justify-between text-[var(--md-sys-color-on-surface-variant)] font-medium">
                <span>{isEn ? 'VAT Tax:' : 'ضريبة القيمة المضافة:'}</span>
                <span className="font-mono font-bold text-[var(--md-sys-color-on-surface)] tabular-nums">
                  +{formatCurrency(taxAmount, currency, dialect)}
                </span>
              </div>

              {deliveryFee > 0 && (
                <div className="flex justify-between text-sky-700 dark:text-sky-400 font-semibold">
                  <span>{isEn ? 'Delivery Fee:' : 'خدمة التوصيل:'}</span>
                  <span className="font-mono tabular-nums">
                    +{formatCurrency(deliveryFee, currency, dialect)}
                  </span>
                </div>
              )}

              <div className="pt-2.5 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between">
                <span className="text-sm sm:text-base font-extrabold text-[var(--md-sys-color-on-surface)]">
                  {isEn ? 'Total Due:' : 'الإجمالي المطلوب سداده:'}
                </span>
                <span className="text-2xl font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  {formatCurrency(total, currency, dialect)}
                </span>
              </div>

              {paymentMethod === 'cash' && paidAmount > 0 && (
                <div className="pt-2 border-t border-[var(--md-sys-color-outline-variant)] flex items-center justify-between text-emerald-800 dark:text-emerald-300 font-semibold">
                  <span>{isEn ? 'Paid Cash:' : 'المستلم نقداً:'} <span className="font-mono tabular-nums">{formatCurrency(paidAmount, currency, dialect)}</span></span>
                  <span>{isEn ? 'Change:' : 'الباقي لك:'} <span className="font-mono tabular-nums">{formatCurrency(changeAmount, currency, dialect)}</span></span>
                </div>
              )}
            </div>
          </div>

          {/* LEFT COLUMN (5 cols): QR Digital Payment & Customer Feedback */}
          <div className="lg:col-span-5 flex flex-col justify-between space-y-4">
            {/* Digital Payment & QR Box */}
            <div className="md3-card p-5 text-center space-y-3">
              <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                <QrCode className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>{isEn ? 'Instant Digital Payment (InstaPay / Apple Pay)' : 'الدفع الإلكتروني السريع (InstaPay / Apple Pay)'}</span>
              </div>

              <div className="mx-auto w-40 h-40 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-white p-3 flex flex-col items-center justify-center shadow-xs">
                <svg viewBox="0 0 100 100" className="w-full h-full text-slate-900">
                  <rect x="8" y="8" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                  <rect x="15" y="15" width="12" height="12" fill="currentColor" />
                  <rect x="66" y="8" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                  <rect x="73" y="15" width="12" height="12" fill="currentColor" />
                  <rect x="8" y="66" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="6" />
                  <rect x="15" y="73" width="12" height="12" fill="currentColor" />
                  <rect x="42" y="12" width="6" height="6" fill="currentColor" />
                  <rect x="52" y="18" width="6" height="12" fill="currentColor" />
                  <rect x="42" y="34" width="14" height="6" fill="currentColor" />
                  <rect x="12" y="44" width="18" height="6" fill="currentColor" />
                  <rect x="38" y="46" width="10" height="10" fill="#059669" />
                  <rect x="56" y="42" width="8" height="16" fill="currentColor" />
                  <rect x="72" y="44" width="18" height="6" fill="currentColor" />
                  <rect x="42" y="64" width="6" height="14" fill="currentColor" />
                  <rect x="54" y="68" width="14" height="6" fill="currentColor" />
                  <rect x="74" y="62" width="8" height="18" fill="currentColor" />
                  <rect x="44" y="84" width="22" height="6" fill="currentColor" />
                  <rect x="76" y="84" width="14" height="6" fill="currentColor" />
                </svg>
              </div>

              <div className="space-y-1">
                <div className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                  {isEn ? 'Scan QR Code to Pay ' : 'امسح الكود للدفع الفوري بقيمة '}
                  <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatCurrency(total, currency, dialect)}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--md-sys-color-on-surface-variant)] font-medium">
                  {isEn
                    ? 'We accept Cash, Cards, MADA, Apple Pay, InstaPay & Wallets'
                    : 'ندعم الدفع النقدي، البطاقات البنكية، إنستا باي، والمحافظ الذكية'}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px] font-bold">
                <div className="rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] py-2 px-2 flex items-center justify-center gap-1 text-[var(--md-sys-color-on-surface-variant)]">
                  <Banknote className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>{isEn ? 'Cash' : 'نقدي'}</span>
                </div>
                <div className="rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] py-2 px-2 flex items-center justify-center gap-1 text-[var(--md-sys-color-on-surface-variant)]">
                  <CreditCard className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                  <span>{isEn ? 'Card / MADA' : 'فيزا / مدى'}</span>
                </div>
                <div className="rounded-full bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] py-2 px-2 flex items-center justify-center gap-1 text-[var(--md-sys-color-on-surface-variant)]">
                  <Smartphone className="h-3.5 w-3.5 text-violet-600 dark:text-violet-400" />
                  <span>{isEn ? 'InstaPay' : 'إنستا باي'}</span>
                </div>
              </div>
            </div>

            {/* Customer Instant Experience Rating */}
            <div className="md3-card p-5 text-center space-y-3">
              <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-[var(--md-sys-color-on-surface)]">
                <Star className="h-4 w-4 text-amber-500" />
                <span>{isEn ? 'How was your experience today?' : 'كيف تقيّم سرعة وجودة الخدمة اليوم؟'}</span>
              </div>

              {selectedRating ? (
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>
                    {isEn
                      ? `Thank you for your rating! We are happy to serve you at ${branchName}.`
                      : `شكراً لتقييمك! نسعد دائماً بخدمتك في ${branchName}`}
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 5, label: isEn ? 'Excellent' : 'ممتازة', sub: isEn ? 'Superb' : 'خدمة رائعة' },
                    { id: 4, label: isEn ? 'Very Good' : 'جيدة جداً', sub: isEn ? 'Fast' : 'سريعة ومنظمة' },
                    { id: 3, label: isEn ? 'Acceptable' : 'مقبولة', sub: isEn ? 'Needs work' : 'تحتاج تحسين' },
                  ].map((rate) => (
                    <button
                      key={rate.id}
                      type="button"
                      onClick={() => setSelectedRating(rate.id)}
                      className="md3-card-interactive bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-primary)] hover:text-[var(--md-sys-color-on-primary)] p-2.5 text-center group cursor-pointer"
                    >
                      <div className="text-xs font-bold text-[var(--md-sys-color-on-surface)] group-hover:text-[var(--md-sys-color-on-primary)]">
                        {rate.label}
                      </div>
                      <div className="text-[10px] text-[var(--md-sys-color-on-surface-variant)] group-hover:text-[var(--md-sys-color-on-primary)]/80 font-medium mt-0.5">
                        {rate.sub}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * Dedicated Standalone Customer Display Screen (CDS)
 * Renders on a secondary external monitor (opened via URL ?app=customer_display)
 * and listens live on BroadcastChannel('hisba_pos_customer_display_v1')
 */
export const CustomerDisplayStandalone: React.FC = () => {
  const [cdsState, setCdsState] = useState<{
    branchName: string;
    cart: CartItem[];
    subtotal: number;
    discountAmount: number;
    taxAmount: number;
    deliveryFee: number;
    total: number;
    paidAmount: number;
    changeAmount: number;
    paymentMethod: string;
    currency: Currency;
    dialect: Dialect;
    customerName?: string;
    selectedBrand?: string;
  }>({
    branchName: 'منظومة حِسبة (Hesba POS)',
    cart: [],
    subtotal: 0,
    discountAmount: 0,
    taxAmount: 0,
    deliveryFee: 0,
    total: 0,
    paidAmount: 0,
    changeAmount: 0,
    paymentMethod: 'cash',
    currency: 'EGP',
    dialect: 'ar',
  });

  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('hisba_pos_customer_display_v1');
      bc.onmessage = (ev) => {
        if (ev.data && ev.data.type === 'CDS_SYNC') {
          setCdsState(ev.data);
        }
      };
      return () => bc.close();
    }
  }, []);

  return (
    <div className="min-h-screen w-full bg-[var(--md-sys-color-surface)] p-4 sm:p-8 flex items-center justify-center">
      <div className="w-full max-w-6xl">
        <CustomerDisplayModal
          isOpen={true}
          onClose={() => window.close()}
          branchName={cdsState.branchName}
          cart={cdsState.cart}
          subtotal={cdsState.subtotal}
          discountAmount={cdsState.discountAmount}
          taxAmount={cdsState.taxAmount}
          deliveryFee={cdsState.deliveryFee}
          total={cdsState.total}
          paidAmount={cdsState.paidAmount}
          changeAmount={cdsState.changeAmount}
          paymentMethod={cdsState.paymentMethod}
          currency={cdsState.currency}
          dialect={cdsState.dialect}
          customerName={cdsState.customerName}
          virtualBrandName={cdsState.selectedBrand}
        />
      </div>
    </div>
  );
};
