import React, { useState } from 'react';
import {
  Calculator,
  TrendingUp,
  ShieldAlert,
  Clock,
  Coins,
  Send,
  Sparkles,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';

export const RoiCalculatorWidget: React.FC = () => {
  const [dailyOrders, setDailyOrders] = useState<number>(180);
  const [avgTicketEgp, setAvgTicketEgp] = useState<number>(120);
  const [leakagePercent, setLeakagePercent] = useState<number>(4.5);
  const [branchesCount, setBranchesCount] = useState<number>(1);
  const [storeType, setStoreType] = useState<string>('مطعم وكافيه');
  const [tcoHorizonYears, setTcoHorizonYears] = useState<number>(3);
  const [cloudMonthlyFeePerStation, setCloudMonthlyFeePerStation] = useState<number>(950);

  // Mathematical Calculations
  const dailyRevenue = dailyOrders * avgTicketEgp * branchesCount;
  const monthlyRevenue = dailyRevenue * 30;
  const annualRevenue = dailyRevenue * 365;

  // Prevented waste & cashier leakage savings
  const annualPreventedLossEgp = Math.round(annualRevenue * (leakagePercent / 100));
  const monthlyPreventedLossEgp = Math.round(annualPreventedLossEgp / 12);

  // Peak throughput speed gain (+32% faster checkout)
  const savedMinutesPerDay = Math.round((dailyOrders * 22) / 60); // 22 seconds saved per transaction

  // Total Cost of Ownership (TCO) Analysis
  // Cloud POS: Base subscription per station * 12 months * years with compounding 12% inflation
  let cloudPosTcoTotal = 0;
  for (let y = 1; y <= tcoHorizonYears; y++) {
    const inflatedMonthly = cloudMonthlyFeePerStation * Math.pow(1.12, y - 1);
    cloudPosTcoTotal += Math.round(inflatedMonthly * 12 * branchesCount);
  }

  // Hisba Perpetual License: One-time perpetual license estimate
  const hisbaOneTimeLicenseEst = branchesCount * 4500;
  const hisbaZeroRenewalsTotal = hisbaOneTimeLicenseEst;
  const netTcoCashSavings = Math.max(0, cloudPosTcoTotal - hisbaZeroRenewalsTotal);

  // WhatsApp Quote Builder
  const generateWhatsAppLink = () => {
    const text = encodeURIComponent(
      `مرحباً م/ محمد نبيل (فريق حِسبة POS) 👋\n\n` +
        `أرغب في الحصول على دراسة جدوى هندسية وتوريد لمنشأتي:\n` +
        `• النشاط التجاري: ${storeType}\n` +
        `• عدد الفروع: ${branchesCount} فرع\n` +
        `• متوسط الأوردرات اليومية: ${dailyOrders} طلب/يوم\n` +
        `• متوسط الشيك: ${avgTicketEgp} ج.م\n` +
        `• الوفر المالي السنوي المتوقع من منع الهالك: ${annualPreventedLossEgp.toLocaleString(
          'ar-EG'
        )} ج.م\n` +
        `• وفر التكاليف مقارنة بالاشتراكات الشهرية على ${tcoHorizonYears} سنوات: ${netTcoCashSavings.toLocaleString(
          'ar-EG'
        )} ج.م\n\n` +
        `يرجى التنسيق معي لتحديد موعد المعاينة والتوريد والتدريب.`
    );
    return `https://wa.me/201151586158?text=${text}`;
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 border border-slate-700/80 rounded-3xl p-5 sm:p-8 shadow-2xl text-white relative overflow-hidden">
      {/* Glow Effect */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-6 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Calculator className="h-6 w-6" />
          </div>
          <div>
            <h3 className="text-base sm:text-xl font-black text-white">
              حاسبة العائد الاستثماري والوفر المالي المباشر (ROI & Waste Reduction)
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              احسب بالأرقام كم ستوفر شهرياً وسنوياً عند ضبط الدرج، منع تسريب الهالك، وتسريع خدمة العملاء
            </p>
          </div>
        </div>

        <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-black">
          دراسة جدوى هندسية فورية
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Sliders Area (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Activity Selector */}
          <div>
            <label className="text-xs font-bold text-slate-300 mb-2 block">
              نوع النشاط التجاري:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {['مطعم وكافيه', 'سوبرماركت', 'محمصة بن', 'محل ملابس'].map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setStoreType(act)}
                  className={`py-2 px-2.5 rounded-xl text-xs font-black transition-all cursor-pointer ${
                    storeType === act
                      ? 'bg-amber-500 text-slate-950 font-black shadow-md'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                  }`}
                >
                  {act}
                </button>
              ))}
            </div>
          </div>

          {/* Slider 1: Daily Orders */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-slate-300">متوسط عدد الطلبات اليومية (لكل فرع):</span>
              <span className="font-mono font-black text-amber-400 text-sm">
                {dailyOrders} طلب / يوم
              </span>
            </div>
            <input
              type="range"
              min={30}
              max={1200}
              step={10}
              value={dailyOrders}
              onChange={(e) => setDailyOrders(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>30 طلب</span>
              <span>600 طلب</span>
              <span>1200 طلب</span>
            </div>
          </div>

          {/* Slider 2: Average Ticket */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-slate-300">متوسط قيمة الفاتورة (شيك العميل):</span>
              <span className="font-mono font-black text-amber-400 text-sm">
                {avgTicketEgp} ج.م
              </span>
            </div>
            <input
              type="range"
              min={40}
              max={800}
              step={10}
              value={avgTicketEgp}
              onChange={(e) => setAvgTicketEgp(Number(e.target.value))}
              className="w-full accent-amber-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>40 ج.م</span>
              <span>400 ج.م</span>
              <span>800 ج.م</span>
            </div>
          </div>

          {/* Slider 3: Leakage % */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <span className="font-bold text-slate-300">
                نسبة الهالك والتسريب غير المراقب المتوقعة:
              </span>
              <span className="font-mono font-black text-rose-400 text-sm">
                {leakagePercent}% من الإيراد
              </span>
            </div>
            <input
              type="range"
              min={1.5}
              max={12.0}
              step={0.5}
              value={leakagePercent}
              onChange={(e) => setLeakagePercent(Number(e.target.value))}
              className="w-full accent-rose-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono">
              <span>1.5% (منشأة منضبطة)</span>
              <span>5% (متوسط السوق)</span>
              <span>12% (هالك مرتفع)</span>
            </div>
          </div>

          {/* Branches count */}
          <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-800/80 border border-slate-700">
            <span className="text-xs font-bold text-slate-300">عدد الفروع / نقاط البيع:</span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 5, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setBranchesCount(num)}
                  className={`w-8 h-8 rounded-xl font-mono text-xs font-black transition cursor-pointer ${
                    branchesCount === num
                      ? 'bg-teal-500 text-slate-950 font-black'
                      : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {/* TCO Horizon Comparison Selector */}
          <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-amber-500/30 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-amber-400">
                مقارنة تكلفة التملك الكلية (TCO): حِسبة vs برامج الاشتراك الشهري
              </span>
              <span className="text-white/60 font-mono text-[11px]">{tcoHorizonYears} سنوات</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { y: 1, label: 'سنة واحدة' },
                { y: 3, label: '3 سنوات (موصى بها)' },
                { y: 5, label: '5 سنوات (مدى طويل)' },
              ].map((item) => (
                <button
                  key={item.y}
                  type="button"
                  onClick={() => setTcoHorizonYears(item.y)}
                  className={`py-1.5 px-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    tcoHorizonYears === item.y
                      ? 'bg-amber-400 text-black font-black shadow-sm'
                      : 'bg-slate-800/80 text-white/70 hover:bg-slate-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Calculation Cards & ROI Results (5 cols) */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-4 bg-slate-950 border border-slate-800 rounded-3xl p-5">
          <div className="space-y-3">
            <div className="text-xs font-black text-slate-400 pb-2 border-b border-slate-800 flex items-center justify-between">
              <span>المؤشرات المالية ودراسة الجدوى:</span>
              <span className="text-emerald-400 font-bold text-[11px]">بدون اشتراك شهري</span>
            </div>

            {/* TCO Comparison Card */}
            <div className="p-4 rounded-2xl bg-gradient-to-l from-amber-950/60 via-slate-900 to-slate-900 border border-amber-500/40 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-amber-400 font-bold flex items-center gap-1.5">
                  <Coins className="h-4 w-4" />
                  <span>وفر التملك المباشر (TCO على {tcoHorizonYears} سنوات):</span>
                </span>
                <span className="text-[10px] bg-amber-400/20 text-amber-300 px-2 py-0.5 rounded-full font-bold">
                  وفر تملّك
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-mono font-black text-amber-400 tabular-nums">
                +{netTcoCashSavings.toLocaleString('ar-EG')} ج.م
              </div>
              <div className="text-[11px] text-slate-300 space-y-1 pt-1 border-t border-white/[0.08]">
                <div className="flex justify-between">
                  <span className="text-rose-400">برامج الاشتراكات الشهرية ({branchesCount} فرع):</span>
                  <span className="font-mono text-rose-300">{cloudPosTcoTotal.toLocaleString('ar-EG')} ج.م</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-400">منظومة حِسبة (رخصة تملك مدى الحياة):</span>
                  <span className="font-mono text-emerald-300">0 ج.م تجديد شهري</span>
                </div>
              </div>
            </div>

            {/* Annual Prevented Leakage Hero Card */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-l from-emerald-950/70 to-slate-900 border border-emerald-500/40 space-y-1">
              <div className="flex items-center justify-between text-xs text-emerald-400 font-bold">
                <span>الوفر من سد عجز الدرج والهالك سنوياً:</span>
                <span className="font-mono text-xs">%{leakagePercent} ضبط</span>
              </div>
              <div className="text-xl sm:text-2xl font-mono font-black text-emerald-400 tabular-nums">
                +{annualPreventedLossEgp.toLocaleString('ar-EG')} ج.م / سنة
              </div>
            </div>

            {/* Speed & Throughput Gain */}
            <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-400 shrink-0" />
                <div>
                  <div className="font-black text-white">وقت الانتظار الموفر يومياً:</div>
                  <div className="text-[10px] text-slate-400">استجابة كاشير سريعة F1-F12</div>
                </div>
              </div>
              <span className="text-xs font-mono font-black text-amber-400">
                +{savedMinutesPerDay} دقيقة / يوم
              </span>
            </div>
          </div>

          {/* Action Button: WhatsApp Direct Quote */}
          <a
            href={generateWhatsAppLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-2xl bg-gradient-to-l from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/20 active:scale-95 transition-all text-center cursor-pointer"
          >
            <Send className="h-4 w-4" />
            <span>طلب المقايسة الهندسية ودراسة الجدوى عبر واتساب 💬</span>
          </a>
        </div>
      </div>
    </div>
  );
};
