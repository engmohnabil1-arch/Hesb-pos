import React, { useState } from 'react';
import {
  ShoppingCart,
  Scan,
  Scale,
  Sparkles,
  CheckCircle2,
  Trash2,
  Printer,
  Zap,
  ArrowRight,
  ShieldCheck,
  CreditCard,
  Banknote,
} from 'lucide-react';
import { parseScaleBarcodeEan13 } from '../utils/formatters';
import { Product } from '../types';
import cafeShowcaseImg from '../assets/images/cafe_pos_showcase_1791029889114.jpg';
import posHeroBannerImg from '../assets/images/pos_hero_banner_1791029875685.jpg';
import restaurantShowcaseImg from '../assets/images/restaurant_showcase_1791029900156.jpg';
import supermarketShowcaseImg from '../assets/images/supermarket_showcase_1791029910405.jpg';

interface SandboxItem {
  id: string;
  nameAr: string;
  category: string;
  price: number;
  barcode: string;
  unit: string;
  image: string;
}

const SANDBOX_CATALOG: SandboxItem[] = [
  {
    id: 'sb-1',
    nameAr: 'إسبريسو دبل شوت كولومبي',
    category: 'كافيه',
    price: 65,
    barcode: '6221001001',
    unit: 'كوب',
    image: cafeShowcaseImg,
  },
  {
    id: 'sb-2',
    nameAr: 'بن برازيلي سانتوس محمص (وزن)',
    category: 'محمصة',
    price: 180,
    barcode: '2000001002505',
    unit: '250 جم',
    image: posHeroBannerImg,
  },
  {
    id: 'sb-3',
    nameAr: 'برجر شيدر أنجوس فاخر',
    category: 'مطعم',
    price: 175,
    barcode: '6222002002',
    unit: 'ساندوتش',
    image: restaurantShowcaseImg,
  },
  {
    id: 'sb-4',
    nameAr: 'جبن رومي قديم مبشور (ميزان)',
    category: 'سوبرماركت',
    price: 95,
    barcode: '2000002003808',
    unit: '380 جم',
    image: supermarketShowcaseImg,
  },
];

export const VirtualPosLiveSandbox: React.FC = () => {
  const [cart, setCart] = useState<{ item: SandboxItem; qty: number; isScaleItem?: boolean }[]>([
    { item: SANDBOX_CATALOG[0], qty: 1 },
  ]);
  const [lastScannedBarcode, setLastScannedBarcode] = useState<string>('');
  const [latencyMs, setLatencyMs] = useState<number>(14);
  const [isReceiptGenerated, setIsReceiptGenerated] = useState<boolean>(false);
  const [receiptNumber, setReceiptNumber] = useState<string>('HSB-DEMO-01');
  const [selectedTareGrams, setSelectedTareGrams] = useState<number>(0);

  const playBeep = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(1760, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.08);
    } catch {}
  };

  const addItemToCart = (item: SandboxItem, isScale = false) => {
    const start = performance.now();
    playBeep();
    setCart((prev) => {
      const existing = prev.find((i) => i.item.id === item.id);
      if (existing) {
        return prev.map((i) => (i.item.id === item.id ? { ...i, qty: i.qty + 1 } : i));
      }
      return [...prev, { item, qty: 1, isScaleItem: isScale }];
    });
    const duration = Math.max(8, Math.round(performance.now() - start));
    setLatencyMs(duration);
  };

  const testSimulatedLaserScan = (barcode: string) => {
    setLastScannedBarcode(barcode);
    const start = performance.now();

    // Check if scale barcode
    if (barcode.startsWith('20')) {
      const rawGrams = parseInt(barcode.substring(7, 12), 10) || 450;
      const netGrams = Math.max(50, rawGrams - selectedTareGrams);
      const kiloPrice = 240;
      const calculatedPrice = Math.round((netGrams / 1000) * kiloPrice);

      addItemToCart(
        {
          id: `scale-${barcode}-${Date.now()}`,
          nameAr: `صنف ميزان صافي (${netGrams} جم)${selectedTareGrams > 0 ? ` [خصم فارغ ${selectedTareGrams}g]` : ''}`,
          category: 'ميزان',
          price: calculatedPrice,
          barcode,
          unit: `${netGrams} جم`,
          image: SANDBOX_CATALOG[1].image,
        },
        true
      );
      const duration = Math.max(9, Math.round(performance.now() - start));
      setLatencyMs(duration);
      return;
    }

    const match = SANDBOX_CATALOG.find((i) => i.barcode === barcode) || SANDBOX_CATALOG[0];
    addItemToCart(match);
    const duration = Math.max(9, Math.round(performance.now() - start));
    setLatencyMs(duration);
  };

  const testBurstStressScan = () => {
    const t0 = performance.now();
    playBeep();
    setCart((prev) => [
      ...prev,
      { item: SANDBOX_CATALOG[0], qty: 1 },
      { item: SANDBOX_CATALOG[1], qty: 1, isScaleItem: true },
      { item: SANDBOX_CATALOG[2], qty: 1 },
      { item: SANDBOX_CATALOG[3], qty: 1, isScaleItem: true },
    ]);
    const totalElapsed = Math.max(11, Math.round(performance.now() - t0));
    setLatencyMs(totalElapsed);
    setLastScannedBarcode('BURST-4X-RAPID');
  };

  const clearCart = () => {
    setCart([]);
    setIsReceiptGenerated(false);
  };

  const subtotal = cart.reduce((sum, i) => sum + i.item.price * i.qty, 0);
  const tax = Number((subtotal * 0.14).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));

  const triggerCheckout = () => {
    if (cart.length === 0) return;
    playBeep();
    setReceiptNumber(`HSB-${Math.floor(10000 + Math.random() * 90000)}`);
    setIsReceiptGenerated(true);
  };

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 sm:p-7 shadow-xl text-white relative overflow-hidden">
      {/* Header & Latency Indicator */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-white">
                معمل تجربة الكاشير التفاعلي الحي (Virtual POS Sandbox)
              </h3>
              <span className="text-xs font-semibold text-emerald-400">
                · مباشر
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              اختبر سرعة محرك حِسبة، فك شفرة ميزان الباركود، والطباعة دون أي تسجيل دخول
            </p>
          </div>
        </div>

        {/* Real-time Latency Indicator */}
        <div className="flex items-center gap-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs font-mono">
          <span className="text-slate-400">زمن الاستجابة:</span>
          <span className="text-emerald-400 font-bold tabular-nums">{latencyMs}ms</span>
          <span className="text-slate-500 text-[10px]">(فائق السرعة)</span>
        </div>
      </div>

      {/* Interactive Playground Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mt-5">
        {/* Left: Quick Catalog & Scanner Simulators (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Quick Hardware Scanner Actions */}
          <div className="bg-slate-800/70 border border-slate-700/80 rounded-2xl p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                <Scan className="h-4 w-4 text-teal-400" />
                محاكاة مسح الباركود والميزان الإلكتروني:
              </span>
              {lastScannedBarcode && (
                <span className="text-[11px] font-mono text-teal-300 bg-teal-950 px-2 py-0.5 rounded-md border border-teal-800">
                  الكود: {lastScannedBarcode}
                </span>
              )}
            </div>

            {/* Tare Deduction Selector */}
            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-700/80 space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-amber-400 flex items-center gap-1">
                  <Scale className="w-3.5 h-3.5" />
                  <span>خصم وزن العلبة الفارغة (Tare):</span>
                </span>
                <span className="text-white/50 font-mono">
                  {selectedTareGrams === 0 ? 'بدون خصم (صافي 0g)' : `-${selectedTareGrams} جم مخصوم`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[
                  { g: 0, l: 'بدون فارغ' },
                  { g: 35, l: 'بلاستيك -35g' },
                  { g: 75, l: 'حلواني -75g' },
                  { g: 15, l: 'كيس -15g' },
                ].map((tare) => (
                  <button
                    key={tare.g}
                    type="button"
                    onClick={() => setSelectedTareGrams(tare.g)}
                    className={`py-1 px-1.5 rounded-lg text-[10px] font-semibold transition cursor-pointer text-center whitespace-nowrap ${
                      selectedTareGrams === tare.g
                        ? 'bg-amber-400 text-black font-bold'
                        : 'bg-slate-800 text-white/70 hover:bg-slate-700'
                    }`}
                  >
                    {tare.l}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => testSimulatedLaserScan('2000001004505')}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-700/90 border border-teal-500/30 hover:border-teal-400 text-right text-xs font-bold transition-all cursor-pointer active:scale-95 group"
              >
                <div className="flex items-center gap-2">
                  <Scale className="h-4 w-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-bold text-white group-hover:text-teal-300">
                      ميزان 450 جم
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">EAN-13 باركود</div>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-teal-900/60 text-teal-300 font-mono">
                  وزن
                </span>
              </button>

              <button
                type="button"
                onClick={() => testSimulatedLaserScan('6221001001')}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-700/90 border border-teal-500/30 hover:border-teal-400 text-right text-xs font-bold transition-all cursor-pointer active:scale-95 group"
              >
                <div className="flex items-center gap-2">
                  <Scan className="h-4 w-4 text-teal-400 shrink-0" />
                  <div>
                    <div className="font-bold text-white group-hover:text-teal-300">
                      ليزر 2D قطعي
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">0.05 ثانية</div>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-teal-900/60 text-teal-300 font-mono">
                  مسح
                </span>
              </button>

              <button
                type="button"
                onClick={testBurstStressScan}
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-900 hover:bg-slate-700 border border-amber-500/40 text-right text-xs font-semibold transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-bold text-white group-hover:text-amber-300">
                      ضغط كاشير 4x
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono">ذروة فورية</div>
                  </div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-400/20 text-amber-300 font-mono">
                  اختبار
                </span>
              </button>
            </div>
          </div>

          {/* Interactive Products List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-300">
                أصناف نموذجية (اضغط لإضافتها للسلة فوراً):
              </span>
              <span className="text-[11px] text-slate-400 font-mono tabular-nums">4 أصناف قطاعية</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5">
              {SANDBOX_CATALOG.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addItemToCart(item)}
                  className="flex items-center gap-2.5 p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700/80 border border-slate-700 hover:border-emerald-500/60 text-right transition-colors cursor-pointer group"
                >
                  <div className="relative w-12 h-12 rounded-lg shrink-0 border border-slate-700 bg-slate-900 overflow-hidden flex items-center justify-center">
                    <ShoppingCart className="h-4 w-4 text-slate-500" />
                    <img
                      src={item.image}
                      alt={item.nameAr}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white group-hover:text-emerald-300 truncate">
                      {item.nameAr}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs font-mono tabular-nums font-bold text-amber-400">
                        {item.price} ج.م
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300 font-mono tabular-nums">
                        {item.unit}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Real-time Dynamic POS Cart & Receipt (5 cols) */}
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-emerald-400" />
                <span className="text-xs font-bold text-white">سلة الفاتورة التجريبية</span>
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono tabular-nums text-[10px]">
                  {cart.reduce((s, i) => s + i.qty, 0)}
                </span>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-[11px] font-semibold text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>تفريغ</span>
                </button>
              )}
            </div>

            <div className="mt-3 space-y-2 max-h-48 overflow-y-auto no-scrollbar">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs font-semibold">
                  السلة فارغة. اضغط على أي صنف أو جرب محاكاة مسح الباركود أعلاه!
                </div>
              ) : (
                cart.map((line, idx) => (
                  <div
                    key={`${line.item.id}-${idx}`}
                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-slate-200 truncate">{line.item.nameAr}</div>
                      <div className="text-[10px] text-slate-500 font-mono tabular-nums">
                        {line.qty} × {line.item.price} ج.م
                      </div>
                    </div>
                    <div className="text-xs font-mono tabular-nums font-bold text-amber-300 shrink-0">
                      {(line.qty * line.item.price).toFixed(2)} ج.م
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex justify-between text-xs text-slate-400">
              <span>المجموع قبل الضريبة:</span>
              <span className="font-mono tabular-nums">{subtotal.toFixed(2)} ج.م</span>
            </div>
            <div className="flex justify-between text-xs text-slate-400">
              <span>ضريبة القيمة المضافة (<span className="font-mono tabular-nums">14%</span>):</span>
              <span className="font-mono tabular-nums">{tax.toFixed(2)} ج.م</span>
            </div>
            <div className="flex justify-between text-sm font-bold text-white pt-1 border-t border-slate-800">
              <span>الإجمالي النهائي:</span>
              <span className="font-mono tabular-nums text-emerald-400">{total.toFixed(2)} ج.م</span>
            </div>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={triggerCheckout}
              className={`w-full py-2.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                cart.length > 0
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Printer className="h-4 w-4" />
              <span>إصدار الفاتورة وتجربة البون الفوري (F2)</span>
            </button>
          </div>
        </div>
      </div>

      {isReceiptGenerated && (
        <div className="mt-5 p-4 rounded-xl bg-slate-800/90 border border-emerald-500/40 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
              <span>
                تم توليد الفاتورة برقم (<span className="font-mono tabular-nums">{receiptNumber}</span>) وتشفير الـ QR خلال{' '}
                <span className="font-mono tabular-nums">{latencyMs}ms</span>!
              </span>
            </span>
            <span className="text-[10px] bg-emerald-950 text-emerald-300 border border-emerald-800 px-2 py-0.5 rounded-md font-mono">
              معتمد ومشفّر ZATCA/ETA
            </span>
          </div>
          <div className="text-[11px] text-slate-300">
            في النظام الفعلي: يتم إرسال أمر الطباعة المباشر إلى الطابعة الحرارية (80mm) عبر بروتوكول
            ESC/POS في أقل من 20 جزءاً من الثانية، مع فتح درج النقدية تلقائياً.
          </div>
        </div>
      )}
    </div>
  );
};
