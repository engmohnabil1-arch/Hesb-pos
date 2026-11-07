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
    image: 'https://images.unsplash.com/photo-1510591509098-f4fdc6d0ff04?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'sb-2',
    nameAr: 'بن برازيلي سانتوس محمص (وزن)',
    category: 'محمصة',
    price: 180,
    barcode: '2000001002505', // EAN-13 scale barcode (250g)
    unit: '250 جم',
    image: 'https://images.unsplash.com/photo-1587734195503-904fca47e0e9?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'sb-3',
    nameAr: 'برجر شيدر أنجوس فاخر',
    category: 'مطعم',
    price: 175,
    barcode: '6222002002',
    unit: 'ساندوتش',
    image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&auto=format&fit=crop&q=80',
  },
  {
    id: 'sb-4',
    nameAr: 'جبن رومي قديم مبشور (ميزان)',
    category: 'سوبرماركت',
    price: 95,
    barcode: '2000002003808', // EAN-13 scale barcode (380g)
    unit: '380 جم',
    image: 'https://images.unsplash.com/photo-1486297678162-eb2a19b0a32d?w=400&auto=format&fit=crop&q=80',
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
    <div className="bg-slate-900 border border-slate-700/80 rounded-3xl p-5 sm:p-7 shadow-2xl text-white relative overflow-hidden">
      {/* Background Tech Glow */}
      <div className="absolute top-0 right-0 w-72 h-72 bg-teal-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header & Latency Indicator */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-5 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-teal-500/20 border border-teal-500/40 flex items-center justify-center text-teal-400">
            <Zap className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base sm:text-lg font-black text-white">
                معمل تجربة الكاشير التفاعلي الحي (Virtual POS Sandbox)
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-teal-500/20 text-teal-300 text-[10px] font-black border border-teal-500/30">
                مباشر
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              اختبر سرعة محرك حِسبة، فك شفرة ميزان الباركود، والطباعة دون أي تسجيل دخول
            </p>
          </div>
        </div>

        {/* Real-time Latency Badge */}
        <div className="flex items-center gap-2 bg-slate-800/80 border border-slate-700 rounded-xl px-3 py-1.5 text-xs font-mono">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="text-slate-400">زمن الاستجابة:</span>
          <span className="text-emerald-400 font-black tabular-nums">{latencyMs}ms</span>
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
              <span className="text-xs font-black text-slate-300 flex items-center gap-1.5">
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
                    className={`py-1 px-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer text-center ${
                      selectedTareGrams === tare.g
                        ? 'bg-amber-400 text-black font-black'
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
                    <div className="font-black text-white group-hover:text-teal-300">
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
                    <div className="font-black text-white group-hover:text-teal-300">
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
                className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-gradient-to-r from-amber-500/20 to-teal-500/20 hover:from-amber-500/30 hover:to-teal-500/30 border border-amber-500/40 text-right text-xs font-bold transition-all cursor-pointer active:scale-95 group"
              >
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4 text-amber-400 shrink-0 animate-pulse" />
                  <div>
                    <div className="font-black text-white group-hover:text-amber-300">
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
              <span className="text-xs font-black text-slate-300">
                أصناف نموذجية (اضغط لإضافتها للسلة فوراً):
              </span>
              <span className="text-[11px] text-slate-400">4 أصناف قطاعية</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5">
              {SANDBOX_CATALOG.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => addItemToCart(item)}
                  className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700/90 hover:border-teal-500/70 text-right transition-all cursor-pointer active:scale-95 group"
                >
                  <img
                    src={item.image}
                    alt={item.nameAr}
                    className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-700"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-black text-white group-hover:text-teal-300 truncate">
                      {item.nameAr}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-xs font-mono font-bold text-amber-400">
                        {item.price} ج.م
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700 text-slate-300">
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
        <div className="lg:col-span-5 bg-slate-950 border border-slate-800 rounded-2xl p-4 flex flex-col justify-between space-y-3">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-4 w-4 text-teal-400" />
                <span className="text-xs font-black text-white">سلة الفاتورة التجريبية</span>
                <span className="px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-300 font-mono text-[10px]">
                  {cart.reduce((s, i) => s + i.qty, 0)}
                </span>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-[11px] font-bold text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>تفريغ</span>
                </button>
              )}
            </div>

            {/* Cart Items List */}
            <div className="mt-3 space-y-2 max-h-48 overflow-y-auto no-scrollbar">
              {cart.length === 0 ? (
                <div className="py-8 text-center text-slate-500 text-xs font-bold">
                  السلة فارغة. اضغط على أي صنف أو جرب محاكاة مسح الباركود أعلاه!
                </div>
              ) : (
                cart.map((line, idx) => (
                  <div
                    key={`${line.item.id}-${idx}`}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold text-slate-200 truncate">{line.item.nameAr}</div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {line.qty} × {line.item.price} ج.م
                      </div>
                    </div>
                    <div className="text-xs font-mono font-black text-amber-300">
                      {(line.qty * line.item.price).toFixed(2)} ج.م
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Totals & Fast Checkout Trigger */}
          <div className="pt-3 border-t border-slate-800 space-y-2">
            <div className="flex justify-between text-xs text-slate-400 font-mono">
              <span>المجموع قبل الضريبة:</span>
              <span>{subtotal.toFixed(2)} ج.م</span>
            </div>
            <div className="flex justify-between text-xs text-slate-400 font-mono">
              <span>ضريبة القيمة المضافة (14%):</span>
              <span>{tax.toFixed(2)} ج.م</span>
            </div>
            <div className="flex justify-between text-sm font-black text-white font-mono pt-1 border-t border-slate-800">
              <span>الإجمالي النهائي:</span>
              <span className="text-emerald-400">{total.toFixed(2)} ج.م</span>
            </div>

            <button
              type="button"
              disabled={cart.length === 0}
              onClick={triggerCheckout}
              className={`w-full py-2.5 px-3 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer ${
                cart.length > 0
                  ? 'bg-gradient-to-l from-teal-500 to-emerald-500 text-slate-950 hover:from-teal-400 hover:to-emerald-400 shadow-lg shadow-teal-500/20 active:scale-95'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Printer className="h-4 w-4" />
              <span>إصدار الفاتورة وتجربة البون الفوري (F2)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Generated Thermal Receipt Preview (When Checkout Triggered) */}
      {isReceiptGenerated && (
        <div className="mt-5 p-4 rounded-2xl bg-slate-800/90 border border-teal-500/40 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black text-teal-300 flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              تم توليد الفاتورة برقم ({receiptNumber}) وتشفير الـ QR خلال {latencyMs}ms!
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
