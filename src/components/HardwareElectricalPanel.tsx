// Hardware/electrical panel split out of GeneralCommercialHub (phase 4 batch 3, step 4).
// JSX and the five quick-calc states moved together (byte-identical); the states
// were used nowhere outside this section. Props: isAdmin + onAddQuickItemToCart.
import React, { useState } from 'react';
import { Ruler, Plus } from 'lucide-react';

export interface HardwareElectricalPanelProps {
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

export const HardwareElectricalPanel: React.FC<HardwareElectricalPanelProps> = ({
  isAdmin,
  onAddQuickItemToCart,
}) => {
  const [wireName, setWireName] = useState('سلك السويدي نحاس أصلي 2 ملم');
  const [metersCount, setMetersCount] = useState<string>('15');
  const [meterPrice, setMeterPrice] = useState<string>('18');
  const [warrantyMonths, setWarrantyMonths] = useState<string>('12');
  const [tradeDiscountPct, setTradeDiscountPct] = useState<number>(0);

  return (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Ruler className="h-4 w-4" />
              </div>
              <span>حاسبة البيع بالمتر / اللفة وشهادة الضمان</span>
            </div>
            <span className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              يُطبع الضمان تلقائياً على البون الحراري
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                اسم السلك / الخرطوم / قطعة الغيار:
              </label>
              <input
                type="text"
                value={wireName}
                onChange={(e) => setWireName(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الكمية بالمتر / القطعة:
              </label>
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={metersCount}
                onChange={(e) => setMetersCount(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-center font-mono tabular-nums text-xs font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                <span>سعر المتر / الوحدة:</span>
              </label>
              <input
                type="number"
                min="1"
                readOnly={!isAdmin}
                value={meterPrice}
                onChange={(e) => {
                  if (!isAdmin) return;
                  setMeterPrice(e.target.value);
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
                مدة الضمان على البون:
              </label>
              <select
                value={warrantyMonths}
                onChange={(e) => setWarrantyMonths(e.target.value)}
                className="w-full h-10 rounded-2xl bg-[var(--md-sys-color-surface-container-low)] border border-[var(--md-sys-color-outline-variant)] px-3 text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="0">بدون ضمان</option>
                <option value="6">ضمان 6 شهور</option>
                <option value="12">ضمان سنة (12 شهر)</option>
                <option value="24">ضمان سنتين (24 شهر)</option>
                <option value="60">ضمان 5 سنوات</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[var(--md-sys-color-outline-variant)]">
            {isAdmin ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)]">
                  خصم المقاول / الفني:
                </span>
                <div className="md3-segmented">
                  {[0, 5, 10, 15].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setTradeDiscountPct(pct)}
                      data-active={tradeDiscountPct === pct ? 'true' : 'false'}
                      className="font-mono tabular-nums text-[11px] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {pct === 0 ? 'سعر جمهور' : `خصم فني ${pct}%`}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-xs font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                السعر المعتمد للجمهور
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const m = parseFloat(metersCount) || 1;
                const p = parseFloat(meterPrice) || 10;
                const gross = m * p;
                const net = Math.round(gross * (1 - tradeDiscountPct / 100));
                const wLabel =
                  warrantyMonths !== '0'
                    ? `شامل ضمان ${warrantyMonths} شهر من تاريخ الفاتورة`
                    : 'مفحوص بحالة ممتازة';
                onAddQuickItemToCart({
                  nameAr: `${wireName} (${m} متر/وحدة)`,
                  price: net,
                  unit: `${m} متر × ${p} ج`,
                  notes: `${wLabel}${
                    tradeDiscountPct > 0 ? ` | بعد خصم فني ${tradeDiscountPct}%` : ''
                  }`,
                });
              }}
              className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>إضافة للفاتورة مع شهادة الضمان</span>
            </button>
          </div>
        </div>
  );
};
