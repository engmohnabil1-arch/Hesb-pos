import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { BusinessActivityMode } from '../../types';
import {
  arNum,
  money,
  SECTOR_SIM_MENUS,
  SECTORS,
  waLink,
} from './websiteData';

export interface WebsiteTryPageProps {
  selectedSectorId: BusinessActivityMode;
  onChangeSectorId: (id: BusinessActivityMode) => void;
  onToast?: (msg: string) => void;
}

interface CartRow {
  id: string;
  name: string;
  unit: string;
  price: number;
  qty: number;
}

export const WebsiteTryPage: React.FC<WebsiteTryPageProps> = ({
  selectedSectorId,
  onChangeSectorId,
  onToast,
}) => {
  const activeSector = useMemo(
    () => SECTORS.find((s) => s.id === selectedSectorId) || SECTORS[0],
    [selectedSectorId]
  );

  const menuItems = useMemo(
    () =>
      SECTOR_SIM_MENUS[activeSector.id] || SECTOR_SIM_MENUS.restaurant_cafe,
    [activeSector.id]
  );

  const [cart, setCart] = useState<CartRow[]>(() => {
    const base =
      SECTOR_SIM_MENUS[activeSector.id] || SECTOR_SIM_MENUS.restaurant_cafe;
    return base.slice(0, 2).map((item, idx) => ({
      ...item,
      qty: idx === 0 ? 1 : 2,
    }));
  });

  const [discountPct, setDiscountPct] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<'كاش' | 'بطاقة بنكية' | 'إنستاباي'>('كاش');
  const [issuedReceipt, setIssuedReceipt] = useState<{
    invoiceNo: string;
    timeLabel: string;
    items: CartRow[];
    subtotal: number;
    discount: number;
    vat: number;
    total: number;
    payment: string;
  } | null>(null);

  // WhatsApp Private Deployment & Consultation Booking Form
  const [ownerName, setOwnerName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [terminalsCount, setTerminalsCount] = useState(2);
  const [bookingSectorId, setBookingSectorId] = useState<BusinessActivityMode>(
    activeSector.id
  );
  const [bookingNotes, setBookingNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const handleSelectSector = (secId: BusinessActivityMode) => {
    onChangeSectorId(secId);
    setBookingSectorId(secId);
    const items = SECTOR_SIM_MENUS[secId] || SECTOR_SIM_MENUS.restaurant_cafe;
    setCart(items.slice(0, 2).map((item, idx) => ({ ...item, qty: idx === 0 ? 1 : 1 })));
    setIssuedReceipt(null);
    setDiscountPct(0);
  };

  const addToCart = (item: (typeof menuItems)[number]) => {
    setIssuedReceipt(null);
    setCart((prev) => {
      const existing = prev.find((r) => r.id === item.id);
      if (existing) {
        return prev.map((r) => (r.id === item.id ? { ...r, qty: r.qty + 1 } : r));
      }
      return [...prev, { ...item, qty: 1 }];
    });
  };

  const updateQty = (id: string, delta: number) => {
    setIssuedReceipt(null);
    setCart((prev) =>
      prev
        .map((r) => (r.id === id ? { ...r, qty: r.qty + delta } : r))
        .filter((r) => r.qty > 0)
    );
  };

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.price * item.qty, 0),
    [cart]
  );
  const discountAmount = Math.round((subtotal * discountPct) / 100);
  const netBeforeTax = Math.max(0, subtotal - discountAmount);
  const vatAmount = Math.round(netBeforeTax * 0.14);
  const grandTotal = netBeforeTax + vatAmount;

  const handleIssueSimulatedReceipt = () => {
    if (cart.length === 0) {
      if (onToast) onToast('أضف صنفاً واحداً على الأقل لإصدار الفاتورة التجريبية');
      return;
    }
    const num = Math.floor(1040 + Math.random() * 8900);
    setIssuedReceipt({
      invoiceNo: `SIM-${num}`,
      timeLabel: new Date().toLocaleTimeString('ar-EG', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      items: cart,
      subtotal,
      discount: discountAmount,
      vat: vatAmount,
      total: grandTotal,
      payment: paymentMethod,
    });
    if (onToast) onToast('تم إصدار معاينة الفاتورة الحرارية بنجاح');
  };

  const handleBookingSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    const cleanPhone = phoneInput.replace(/[^\d+]/g, '');
    if (!ownerName.trim() || ownerName.trim().length < 2) {
      setFormError('يرجى إدخال اسم صاحب العمل أو المسؤول.');
      return;
    }
    if (cleanPhone.length < 9) {
      setFormError('يرجى إدخال رقم هاتف أو واتساب صحيح للتواصل.');
      return;
    }

    const secObj = SECTORS.find((s) => s.id === bookingSectorId) || activeSector;
    const message = [
      'مرحباً م. محمد نبيل، أود طلب تجهيز وتفعيل منظومة حِسبة لمتجري:',
      `• الاسم: ${ownerName.trim()}`,
      `• اسم النشاط / المحل: ${storeName.trim() || 'لم يحدد بعد'}`,
      `• القطاع المطلوب: ${secObj.name} (${secObj.shortCode})`,
      `• عدد نقاط البيع والأجهزة: ${arNum(terminalsCount)} جهاز`,
      `• رقم التواصل: ${phoneInput.trim()}`,
      bookingNotes.trim() ? `• ملاحظات: ${bookingNotes.trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    setFormSuccess(
      `تم تجهيز طلب المقايسة لقطاع «${secObj.name}» بنجاح — يتم الآن فتح محادثة واتساب المباشرة مع م. محمد نبيل.`
    );
    window.open(waLink(message), '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="pb-16">
      {/* ---------------- DARK EXECUTIVE HEADER ---------------- */}
      <section className="bg-[#050C0A] text-white border-b border-emerald-950">
        <div className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 py-10 lg:py-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="web-type-small font-bold text-[#F59E0B] tracking-wide">
                معاينة حية داخل المتصفح · ١٢ قطاعاً تجارياً · صفر بيانات حقيقية
              </div>
              <h1
                className="web-type-h1 font-black leading-[1.2] text-white"
                style={{ fontFamily: "'Cairo', 'IBM Plex Sans Arabic', sans-serif", textWrap: 'balance' }}
              >
                جرّب محاكي كاشير حِسبة التفاعلي
              </h1>
              <p className="web-type-body leading-7 text-slate-300 font-medium">
                اختر قطاع نشاطك التجاري الآن لتشاهد الأصناف، الحساب الآلي، ومعاينة الفاتورة الحرارية الموثقة بختم QR. النسخ التشغيلية الفعلية والمفعلة تُسلم ومؤمنة حصرياً عن طريق مهندس المنظومة بعد معاينة أجهزتك.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <a
                href="#private-booking"
                className="h-11 px-5 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#050C0A] web-type-body font-extrabold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle size={15} />
                <span>احجز تجهيز نسختك</span>
                <ArrowLeft size={14} />
              </a>
            </div>
          </div>

          {/* Interactive 12-Sector Switcher Strip */}
          <div className="mt-8 pt-6 border-t border-white/10">
            <div className="web-type-small font-bold text-emerald-300 mb-3">
              اختر القطاع التجاري لتحديث شاشة المحاكي فوراً:
            </div>
            <div className="flex flex-wrap gap-2">
              {SECTORS.map((sec) => {
                const isSelected = sec.id === activeSector.id;
                const Icon = sec.icon;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => handleSelectSector(sec.id)}
                    className={`px-3.5 py-2 rounded-lg web-type-small font-bold inline-flex items-center gap-2 border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#10B981] text-[#050C0A] border-[#10B981]'
                        : 'bg-[#0B1714] text-slate-200 border-white/10 hover:border-emerald-500/50 hover:text-white'
                    }`}
                  >
                    <Icon size={14} className={isSelected ? 'text-[#050C0A]' : 'text-[#10B981]'} />
                    <span>{sec.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- LIVE SIMULATOR WORKSPACE ---------------- */}
      <section className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 mt-8">
        <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-6 items-start">
          {/* Left: Interactive Menu & Quick Add */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div>
                <div className="web-type-caption font-bold text-[#B45309] font-mono tabular-nums">
                  {activeSector.code} · {activeSector.categoryLabel}
                </div>
                <h2 className="web-type-h5 font-extrabold text-slate-900 mt-0.5">
                  واجهة البيع السريع — {activeSector.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setCart(menuItems.slice(0, 2).map((it) => ({ ...it, qty: 1 })));
                  setIssuedReceipt(null);
                  setDiscountPct(0);
                }}
                className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 web-type-small font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw size={13} />
                <span>إعادة ضبط</span>
              </button>
            </div>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
              {menuItems.map((item) => {
                const inCart = cart.find((r) => r.id === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => addToCart(item)}
                    className={`text-start rounded-xl border p-3.5 transition-colors flex flex-col justify-between gap-2.5 cursor-pointer ${
                      inCart
                        ? 'border-emerald-600 bg-emerald-50/40'
                        : 'border-slate-200 bg-[#F9FBFA] hover:border-emerald-500 hover:bg-white'
                    }`}
                  >
                    <div>
                      <div className="web-type-caption font-semibold text-slate-500">
                        {item.unit}
                      </div>
                      <div className="web-type-body font-extrabold text-slate-900 mt-1 leading-snug">
                        {item.name}
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <span className="font-mono font-bold web-type-body text-[#065F46] tabular-nums">
                        {money(item.price)} ج.م
                      </span>
                      <span className="w-7 h-7 rounded-lg bg-[#050C0A] text-white flex items-center justify-center text-xs font-bold">
                        {inCart ? arNum(inCart.qty) : <Plus size={14} />}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[#F4F7F6] border border-slate-200 p-4 flex items-start gap-3">
              <ShieldCheck size={18} className="text-[#065F46] shrink-0 mt-0.5" />
              <div className="web-type-small text-slate-700 leading-6">
                <strong className="text-slate-900">دورة عمل هذا القطاع:</strong>{' '}
                {activeSector.workflow}
              </div>
            </div>
          </div>

          {/* Right: Active Cart OR Simulated Thermal Receipt */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Receipt size={18} className="text-[#065F46]" />
                <h3 className="web-type-body-lg font-extrabold text-slate-900">
                  {issuedReceipt ? 'معاينة البون الحراري (80mm)' : 'فاتورة البيع النشطة'}
                </h3>
              </div>
              <span className="web-type-caption font-mono font-bold text-slate-500 tabular-nums">
                {issuedReceipt ? issuedReceipt.invoiceNo : `${arNum(cart.length)} أصناف`}
              </span>
            </div>

            {issuedReceipt ? (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#FAF8F4] border border-slate-200 p-5 text-slate-900 font-mono web-type-small space-y-3">
                  <div className="text-center border-b border-dashed border-slate-300 pb-3 space-y-1">
                    <div className="font-extrabold web-type-body-lg">منظومة حِسبة · نموذج فاتورة</div>
                    <div className="web-type-caption text-slate-600">{activeSector.name}</div>
                    <div className="web-type-caption text-slate-500 tabular-nums">
                      رقم {issuedReceipt.invoiceNo} · {issuedReceipt.timeLabel}
                    </div>
                  </div>

                  <div className="space-y-2 border-b border-dashed border-slate-300 pb-3">
                    {issuedReceipt.items.map((row) => (
                      <div key={row.id} className="flex items-center justify-between gap-2">
                        <span className="truncate font-sans font-semibold text-slate-800">
                          {arNum(row.qty)}× {row.name}
                        </span>
                        <span className="font-bold tabular-nums shrink-0">
                          {money(row.price * row.qty)}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="space-y-1 web-type-caption">
                    <div className="flex justify-between">
                      <span>الإجمالي قبل الضريبة</span>
                      <span className="tabular-nums">{money(issuedReceipt.subtotal)} ج.م</span>
                    </div>
                    {issuedReceipt.discount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>الخصم التجاري</span>
                        <span className="tabular-nums">-{money(issuedReceipt.discount)} ج.م</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>ضريبة القيمة المضافة (١٤٪)</span>
                      <span className="tabular-nums">{money(issuedReceipt.vat)} ج.م</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-slate-300 web-type-body font-black text-slate-950">
                      <span>الإجمالي المستحق ({issuedReceipt.payment})</span>
                      <span className="tabular-nums">{money(issuedReceipt.total)} ج.م</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-dashed border-slate-300 flex items-center justify-between gap-3">
                    <div className="web-type-micro font-sans text-slate-600 leading-5">
                      <div>ختم الفاتورة الإلكترونية المشفر (TLV QR)</div>
                      <div>متوافق مع معايير ETA / ZATCA</div>
                    </div>
                    {/* Deterministic decorative SVG QR visual for simulator receipt */}
                    <svg
                      width="52"
                      height="52"
                      viewBox="0 0 21 21"
                      className="shrink-0 bg-white p-1 border border-slate-200 rounded"
                      aria-hidden="true"
                    >
                      <rect x="0" y="0" width="7" height="7" fill="#0F172A" />
                      <rect x="1" y="1" width="5" height="5" fill="#FFFFFF" />
                      <rect x="2" y="2" width="3" height="3" fill="#0F172A" />
                      <rect x="14" y="0" width="7" height="7" fill="#0F172A" />
                      <rect x="15" y="1" width="5" height="5" fill="#FFFFFF" />
                      <rect x="16" y="2" width="3" height="3" fill="#0F172A" />
                      <rect x="0" y="14" width="7" height="7" fill="#0F172A" />
                      <rect x="1" y="15" width="5" height="5" fill="#FFFFFF" />
                      <rect x="2" y="16" width="3" height="3" fill="#0F172A" />
                      <rect x="9" y="2" width="3" height="2" fill="#0F172A" />
                      <rect x="8" y="8" width="5" height="5" fill="#0F172A" />
                      <rect x="15" y="10" width="4" height="2" fill="#0F172A" />
                      <rect x="9" y="15" width="3" height="4" fill="#0F172A" />
                      <rect x="15" y="15" width="5" height="5" fill="#0F172A" />
                    </svg>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIssuedReceipt(null)}
                  className="w-full h-11 rounded-xl bg-[#050C0A] hover:bg-slate-800 text-white web-type-body font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw size={14} />
                  <span>إجراء عملية بيع تجريبية أخرى</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {cart.length === 0 ? (
                  <div className="rounded-xl bg-[#F4F7F6] border border-slate-200 p-8 text-center web-type-body text-slate-500">
                    اختر أي صنف من القائمة يميناً لإضافته إلى الفاتورة التجريبية.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[260px] overflow-y-auto pe-1">
                    {cart.map((row) => (
                      <div
                        key={row.id}
                        className="rounded-xl border border-slate-200 bg-[#F9FBFA] px-3 py-2.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="web-type-small font-bold text-slate-900 truncate">
                            {row.name}
                          </div>
                          <div className="web-type-caption font-mono text-slate-500 tabular-nums">
                            {money(row.price)} × {arNum(row.qty)} = {money(row.price * row.qty)} ج.م
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => updateQty(row.id, -1)}
                            aria-label="إنقاص الكمية"
                            className="w-7 h-7 rounded-md border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                          >
                            {row.qty === 1 ? <Trash2 size={12} className="text-rose-600" /> : <Minus size={12} />}
                          </button>
                          <span className="w-6 text-center font-mono web-type-small font-bold tabular-nums">
                            {arNum(row.qty)}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(row.id, 1)}
                            aria-label="زيادة الكمية"
                            className="w-7 h-7 rounded-md border border-slate-200 bg-white hover:bg-slate-100 flex items-center justify-center cursor-pointer"
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Discount & Payment Controls */}
                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                  <div>
                    <div className="web-type-caption font-bold text-slate-600 mb-1.5">
                      الخصم التجاري:
                    </div>
                    <div className="flex items-center gap-1">
                      {[0, 5, 10, 15].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setDiscountPct(pct)}
                          className={`flex-1 py-1.5 rounded-lg web-type-caption font-mono font-bold border cursor-pointer transition-colors ${
                            discountPct === pct
                              ? 'bg-[#050C0A] text-white border-[#050C0A]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {arNum(pct)}٪
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="web-type-caption font-bold text-slate-600 mb-1.5">
                      طريقة السداد:
                    </div>
                    <div className="flex items-center gap-1">
                      {(['كاش', 'بطاقة بنكية', 'إنستاباي'] as const).map((pm) => (
                        <button
                          key={pm}
                          type="button"
                          onClick={() => setPaymentMethod(pm)}
                          className={`flex-1 py-1.5 px-1 rounded-lg web-type-micro font-bold border cursor-pointer transition-colors whitespace-nowrap truncate ${
                            paymentMethod === pm
                              ? 'bg-[#065F46] text-white border-[#065F46]'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {pm}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Totals */}
                <div className="rounded-xl bg-[#050C0A] text-white p-4 space-y-1.5 web-type-small">
                  <div className="flex justify-between text-slate-300">
                    <span>المجموع الفرعي</span>
                    <span className="font-mono tabular-nums">{money(subtotal)} ج.م</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-amber-300">
                      <span>الخصم ({arNum(discountPct)}٪)</span>
                      <span className="font-mono tabular-nums">-{money(discountAmount)} ج.م</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-300">
                    <span>ضريبة القيمة المضافة (١٤٪)</span>
                    <span className="font-mono tabular-nums">{money(vatAmount)} ج.م</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-white/15 web-type-body-lg font-extrabold text-[#10B981]">
                    <span>الإجمالي النهائي</span>
                    <span className="font-mono tabular-nums">{money(grandTotal)} ج.م</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleIssueSimulatedReceipt}
                  className="w-full h-12 rounded-xl bg-[#10B981] hover:bg-[#059669] text-[#050C0A] web-type-body font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Printer size={16} />
                  <span>إصدار ومعاينة الفاتورة الحرارية</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ---------------- PRIVATE PROVISIONING & CONSULTATION FORM ---------------- */}
      <section id="private-booking" className="mx-auto max-w-[1160px] px-4 sm:px-5 lg:px-8 mt-10">
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid lg:grid-cols-[0.95fr_1.05fr] items-stretch">
          <div className="bg-[#050C0A] text-white p-6 sm:p-8 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="web-type-small font-bold text-[#F59E0B]">
                بروتوكول التوريد والتفعيل الحصري
              </div>
              <h2
                className="web-type-h2 font-black leading-snug text-white"
                style={{ fontFamily: "'Cairo', 'IBM Plex Sans Arabic', sans-serif" }}
              >
                لماذا لا ننشر روابط تحميل عامة على الموقع؟
              </h2>
              <p className="web-type-body leading-7 text-slate-300">
                حماية نشاطك المالي تبدأ من منع تداول الحزم التنفيذية أو آليات الترخيص عبر الإنترنت المفتوح. عند تعاقدك، يتولى المهندس محمد نبيل إعداد نسختك الخاصة المغلقة على قطاعك وتوثيقها برقم عتاد جهازك لتعمل بكفاءة أوفلاين ١٠٠٪.
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/15 web-type-small text-emerald-100">
              <div className="flex items-start gap-2.5">
                <Lock size={15} className="text-[#10B981] shrink-0 mt-1" />
                <span>نسخة معزولة ومقفولة على قطاع نشاطك التجاري وشاشاته فقط</span>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={15} className="text-[#10B981] shrink-0 mt-1" />
                <span>ترخيص دائم موقّع رقمياً (Ed25519) وموثق باسم مشروعك</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Check size={15} className="text-[#10B981] shrink-0 mt-1" />
                <span>تهيئة الطابعات الحرارية والموازين وشاشات المطبخ قبل التسليم</span>
              </div>
            </div>
          </div>

          <form onSubmit={handleBookingSubmit} className="p-6 sm:p-8 space-y-4">
            <div>
              <h3 className="web-type-h5 font-extrabold text-slate-900">
                اطلب تجهيز وتفعيل منظومتك الخاصة
              </h3>
              <p className="web-type-small text-slate-500 mt-1">
                أدخل بيانات نشاطك لإرسال مقايسة سريعة مباشرة عبر واتساب المطور.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="book-owner" className="block web-type-small font-bold text-slate-700 mb-1">
                  اسم المسؤول أو المالك *
                </label>
                <input
                  id="book-owner"
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  placeholder="مثال: أ. أحمد محمود"
                  className="w-full h-11 rounded-xl border border-slate-200 bg-[#F9FBFA] px-3.5 web-type-body font-medium text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label htmlFor="book-phone" className="block web-type-small font-bold text-slate-700 mb-1">
                  رقم الهاتف / واتساب *
                </label>
                <input
                  id="book-phone"
                  type="tel"
                  dir="ltr"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="01XXXXXXXXX"
                  className="w-full h-11 rounded-xl border border-slate-200 bg-[#F9FBFA] px-3.5 web-type-body font-mono text-slate-900 text-start focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="book-store" className="block web-type-small font-bold text-slate-700 mb-1">
                  اسم النشاط التجاري / العلامة
                </label>
                <input
                  id="book-store"
                  type="text"
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  placeholder="مثال: مطعم ومشويات النخبة"
                  className="w-full h-11 rounded-xl border border-slate-200 bg-[#F9FBFA] px-3.5 web-type-body font-medium text-slate-900 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label htmlFor="book-sector" className="block web-type-small font-bold text-slate-700 mb-1">
                  القطاع المطلوب تجهيزه
                </label>
                <select
                  id="book-sector"
                  value={bookingSectorId}
                  onChange={(e) => setBookingSectorId(e.target.value as BusinessActivityMode)}
                  className="w-full h-11 rounded-xl border border-slate-200 bg-[#F9FBFA] px-3 web-type-body font-bold text-slate-900 focus:outline-none focus:border-emerald-600"
                >
                  {SECTORS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between web-type-small font-bold text-slate-700 mb-1.5">
                <span>عدد نقاط البيع والأجهزة المتوقع:</span>
                <span className="font-mono text-[#065F46] tabular-nums">
                  {arNum(terminalsCount)} جهاز
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={15}
                value={terminalsCount}
                onChange={(e) => setTerminalsCount(Number(e.target.value))}
                className="w-full accent-[#065F46] cursor-pointer"
              />
            </div>

            <div>
              <label htmlFor="book-notes" className="block web-type-small font-bold text-slate-700 mb-1">
                ملحوظات إضافية (طابعات، فروع، أو متطلبات خاصة)
              </label>
              <textarea
                id="book-notes"
                rows={2}
                value={bookingNotes}
                onChange={(e) => setBookingNotes(e.target.value)}
                placeholder="مثال: طابعة حرارية 80mm وشاشة مطبخ KDS"
                className="w-full rounded-xl border border-slate-200 bg-[#F9FBFA] p-3 web-type-body font-medium text-slate-900 focus:outline-none focus:border-emerald-600 resize-none"
              />
            </div>

            {formError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 web-type-small font-bold text-rose-800">
                {formError}
              </div>
            )}

            {formSuccess && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 web-type-small font-bold text-emerald-900 flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                <span>{formSuccess}</span>
              </div>
            )}

            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-[#050C0A] hover:bg-[#064E3B] text-white web-type-body font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <MessageCircle size={16} className="text-[#10B981]" />
              <span>إرسال الطلب عبر واتساب م. محمد نبيل</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};

export default WebsiteTryPage;
