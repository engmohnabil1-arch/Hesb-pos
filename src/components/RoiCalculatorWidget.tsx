import React, { useState } from 'react';
import {
  Calculator,
  Clock,
  Coins,
  Send,
  CheckCircle2,
} from 'lucide-react';

export const RoiCalculatorWidget: React.FC = () => {
  const [dailyOrders, setDailyOrders] = useState<number>(180);
  const [avgTicketEgp, setAvgTicketEgp] = useState<number>(120);
  const [leakagePercent, setLeakagePercent] = useState<number>(4.5);
  const [branchesCount, setBranchesCount] = useState<number>(1);
  const [storeType, setStoreType] = useState<string>('مطعم وكافيه');
  const [tcoHorizonYears, setTcoHorizonYears] = useState<number>(3);
  const [cloudMonthlyFeePerStation] = useState<number>(950);

  // Mathematical Calculations
  const dailyRevenue = dailyOrders * avgTicketEgp * branchesCount;
  const annualRevenue = dailyRevenue * 365;

  // Prevented waste & cashier leakage savings
  const annualPreventedLossEgp = Math.round(annualRevenue * (leakagePercent / 100));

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

  // WhatsApp Quote Builder (preserved verbatim)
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
    <div className="bg-white border border-slate-200 rounded-xl p-5 sm:p-8 shadow-sm text-slate-900">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-5 border-b border-slate-200">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-emerald-700 shrink-0">
            <Calculator className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-xl font-bold text-slate-900">
              حاسبة العائد الاستثماري والوفر المالي المباشر (ROI & Waste Reduction)
            </h3>
            <p className="text-xs text-slate-600 mt-0.5 font-medium">
              احسب بالأرقام كم ستوفر شهرياً وسنوياً عند ضبط الدرج، منع تسريب الهالك، وتسريع خدمة العملاء
            </p>
          </div>
        </div>

        <span className="px-3 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
          <span>دراسة جدوى هندسية فورية</span>
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-6">
        {/* Sliders Area (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Activity Selector */}
          <div>
            <span className="text-xs font-bold text-slate-700 mb-2 block">
              نوع النشاط التجاري:
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {['مطعم وكافيه', 'سوبرماركت', 'محمصة بن', 'محل ملابس'].map((act) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => setStoreType(act)}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    storeType === act
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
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
              <label htmlFor="roi-daily-orders" className="font-bold text-slate-700">
                متوسط عدد الطلبات اليومية (لكل فرع):
              </label>
              <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                {dailyOrders} طلب / يوم
              </span>
            </div>
            <input
              id="roi-daily-orders"
              type="range"
              min={30}
              max={1200}
              step={10}
              value={dailyOrders}
              onChange={(e) => setDailyOrders(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono tabular-nums">
              <span>30 طلب</span>
              <span>600 طلب</span>
              <span>1200 طلب</span>
            </div>
          </div>

          {/* Slider 2: Average Ticket */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <label htmlFor="roi-avg-ticket" className="font-bold text-slate-700">
                متوسط قيمة الفاتورة (شيك العميل):
              </label>
              <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                {avgTicketEgp} ج.م
              </span>
            </div>
            <input
              id="roi-avg-ticket"
              type="range"
              min={40}
              max={800}
              step={10}
              value={avgTicketEgp}
              onChange={(e) => setAvgTicketEgp(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono tabular-nums">
              <span>40 ج.م</span>
              <span>400 ج.م</span>
              <span>800 ج.م</span>
            </div>
          </div>

          {/* Slider 3: Leakage % */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-xs">
              <label htmlFor="roi-leakage-pct" className="font-bold text-slate-700">
                نسبة الهالك والتسريب غير المراقب المتوقعة:
              </label>
              <span className="font-mono tabular-nums font-bold text-rose-700 text-sm">
                {leakagePercent}% من الإيراد
              </span>
            </div>
            <input
              id="roi-leakage-pct"
              type="range"
              min={1.5}
              max={12.0}
              step={0.5}
              value={leakagePercent}
              onChange={(e) => setLeakagePercent(Number(e.target.value))}
              className="w-full accent-rose-600 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-mono tabular-nums">
              <span>1.5% (منشأة منضبطة)</span>
              <span>5% (متوسط السوق)</span>
              <span>12% (هالك مرتفع)</span>
            </div>
          </div>

          {/* Branches count */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-xs font-bold text-slate-700">عدد الفروع / نقاط البيع:</span>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 5, 10].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setBranchesCount(num)}
                  className={`w-8 h-8 rounded-lg font-mono tabular-nums text-xs font-bold transition-colors cursor-pointer ${
                    branchesCount === num
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>

          {/* TCO Horizon Comparison Selector */}
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-900">
                مقارنة تكلفة التملك الكلية (TCO): حِسبة vs برامج الاشتراك الشهري
              </span>
              <span className="text-slate-600 font-mono tabular-nums text-[11px]">
                {tcoHorizonYears} سنوات
              </span>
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
                  className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    tcoHorizonYears === item.y
                      ? 'bg-slate-900 text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Calculation Cards & ROI Results (5 cols) */}
        <div className="lg:col-span-5 flex flex-col justify-between space-y-4 bg-slate-900 border border-slate-800 rounded-xl p-5 text-white">
          <div className="space-y-3">
            <div className="text-xs font-bold text-slate-300 pb-2 border-b border-slate-800 flex items-center justify-between">
              <span>المؤشرات المالية ودراسة الجدوى:</span>
              <span className="text-emerald-400 font-semibold text-[11px]">بدون اشتراك شهري</span>
            </div>

            {/* TCO Comparison Card */}
            <div className="p-4 rounded-xl bg-slate-800/80 border border-slate-700 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-300 font-bold flex items-center gap-1.5">
                  <Coins className="h-4 w-4 shrink-0" />
                  <span>وفر التملك المباشر (TCO على {tcoHorizonYears} سنوات):</span>
                </span>
                <span className="text-[10px] bg-amber-500/15 border border-amber-400/30 text-amber-300 px-2 py-0.5 rounded-md font-semibold whitespace-nowrap shrink-0">
                  وفر تملّك
                </span>
              </div>
              <div className="text-2xl sm:text-3xl font-mono font-bold text-amber-300 tabular-nums">
                +{netTcoCashSavings.toLocaleString('ar-EG')} ج.م
              </div>
              <div className="text-[11px] text-slate-300 space-y-1 pt-1.5 border-t border-slate-700">
                <div className="flex justify-between">
                  <span className="text-rose-300">برامج الاشتراكات الشهرية ({branchesCount} فرع):</span>
                  <span className="font-mono tabular-nums text-rose-300">
                    {cloudPosTcoTotal.toLocaleString('ar-EG')} ج.م
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-emerald-300">منظومة حِسبة (رخصة تملك مدى الحياة):</span>
                  <span className="font-mono tabular-nums text-emerald-300">0 ج.م تجديد شهري</span>
                </div>
              </div>
            </div>

            {/* Annual Prevented Leakage Hero Card */}
            <div className="p-3.5 rounded-xl bg-emerald-950/60 border border-emerald-700/50 space-y-1">
              <div className="flex items-center justify-between text-xs text-emerald-300 font-bold">
                <span>الوفر من سد عجز الدرج والهالك سنوياً:</span>
                <span className="font-mono tabular-nums text-xs">%{leakagePercent} ضبط</span>
              </div>
              <div className="text-xl sm:text-2xl font-mono font-bold text-emerald-300 tabular-nums">
                +{annualPreventedLossEgp.toLocaleString('ar-EG')} ج.م / سنة
              </div>
            </div>

            {/* Speed & Throughput Gain */}
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-bold text-white">وقت الانتظار الموفر يومياً:</div>
                  <div className="text-[10px] text-slate-400 font-mono">استجابة كاشير سريعة F1-F12</div>
                </div>
              </div>
              <span className="text-xs font-mono tabular-nums font-bold text-emerald-300 whitespace-nowrap shrink-0">
                +{savedMinutesPerDay} دقيقة / يوم
              </span>
            </div>
          </div>

          {/* Action Button: WhatsApp Direct Quote */}
          <a
            href={generateWhatsAppLink()}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full py-3 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors text-center cursor-pointer whitespace-nowrap"
          >
            <Send className="h-4 w-4 shrink-0" />
            <span>طلب المقايسة الهندسية ودراسة الجدوى عبر واتساب</span>
          </a>
        </div>
      </div>
    </div>
  );
};
