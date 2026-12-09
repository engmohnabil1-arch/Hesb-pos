// Beauty salon panel split out of GeneralCommercialHub (phase 4 batch 3, step 7).
// JSX moved byte-identical. The seven session states moved with it (used nowhere
// else; initial values still derive from isWomenSalon inside the panel). Appointments
// state stays in the parent hub (load/save/sync effects live there) and is passed in
// as props, together with recordSalonServiceCommission and the appointment entry states.
import React, { useState } from 'react';
import { Scissors, Calendar, Plus } from 'lucide-react';
import { StatusIndicator } from './ui/SaasPrimitives';

export interface SalonAppointmentRow {
  id: string;
  customerName: string;
  customerPhone: string;
  serviceName: string;
  stylistName: string;
  timeSlot: string;
  totalPrice: number;
  depositPaid: number;
  status: 'waiting' | 'in_chair' | 'completed';
}

export interface SalonCommissionInput {
  stylistName: string;
  chair: string;
  serviceName: string;
  servicePrice: number;
  commissionPct: number;
  commissionAmount: number;
  customerName?: string;
}

export interface SalonPanelProps {
  isWomenSalon: boolean;
  onAddQuickItemToCart: (item: {
    nameAr: string;
    price: number;
    unit: string;
    notes?: string;
    customerName?: string;
    customerPhone?: string;
  }) => void;
  recordSalonServiceCommission: (input: SalonCommissionInput) => void;
  salonAppointments: SalonAppointmentRow[];
  setSalonAppointments: React.Dispatch<React.SetStateAction<SalonAppointmentRow[]>>;
  newAptCustomer: string;
  setNewAptCustomer: React.Dispatch<React.SetStateAction<string>>;
  newAptPhone: string;
  setNewAptPhone: React.Dispatch<React.SetStateAction<string>>;
  newAptService: string;
  setNewAptService: React.Dispatch<React.SetStateAction<string>>;
  newAptStylist: string;
  newAptTime: string;
  setNewAptTime: React.Dispatch<React.SetStateAction<string>>;
  newAptTotal: string;
  setNewAptTotal: React.Dispatch<React.SetStateAction<string>>;
  newAptDeposit: string;
  setNewAptDeposit: React.Dispatch<React.SetStateAction<string>>;
}

export const SalonPanel: React.FC<SalonPanelProps> = ({
  isWomenSalon,
  onAddQuickItemToCart,
  recordSalonServiceCommission,
  salonAppointments,
  setSalonAppointments,
  newAptCustomer,
  setNewAptCustomer,
  newAptPhone,
  setNewAptPhone,
  newAptService,
  setNewAptService,
  newAptStylist,
  newAptTime,
  setNewAptTime,
  newAptTotal,
  setNewAptTotal,
  newAptDeposit,
  setNewAptDeposit,
}) => {
  const [salonStylistName, setSalonStylistName] = useState(
  isWomenSalon ? 'مدام سارة (صبغة وبروتين وعرائس)' : 'كابتن إسلام (حلاقة وتدريج VIP)'
  );
  const [salonChairNumber, setSalonChairNumber] = useState(
  isWomenSalon ? 'كرسي 3 - حريمي وتصفيف' : 'كرسي 1 - رجالي'
  );
  const [salonServiceName, setSalonServiceName] = useState(
  isWomenSalon
  ? 'سيشوار وبيبي ليس شعر حريمي + سيروم لمعان'
  : 'قص وتدريج شعر وذقن VIP + غسيل واستشوار'
  );
  const [salonServicePrice, setSalonServicePrice] = useState<string>(isWomenSalon ? '200' : '180');
  const [salonCommissionPct, setSalonCommissionPct] = useState<number>(30);
  const [salonCustomerName, setSalonCustomerName] = useState('');
  const [salonCustomerPhone, setSalonCustomerPhone] = useState('');

  return (
        <div className="md3-card p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-[var(--md-sys-color-primary-container)] text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
                <Scissors className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
                  لوحة إدارة كراسي الكوافير والبيوتي سنتر وحجوزات المواعيد
                </h4>
                <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-0.5">
                  تخصيص المختص لكل جلسة وحساب العمولة الفورية وجدول مواعيد العرسان والعرائس
                </p>
              </div>
            </div>
            <span className="text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
              حساب عمولة المختص تلقائياً · حجوزات مواعيد وعربون
            </span>
          </div>

          {/* Quick Service & Package Presets */}
          <div className="flex flex-wrap gap-1.5">
            {[
              { name: 'قص وتدريج شعر وذقن VIP + غسيل واستشوار', price: 180, comm: 35 },
              { name: 'سيشوار وبيبي ليس شعر حريمي + سيروم لمعان', price: 200, comm: 30 },
              { name: 'جلسة تنظيف بشرة عميق بالبخار وماسكات تفتيح', price: 350, comm: 30 },
              { name: 'صبغة شعر عالمية + هايلايت / بالياج احترافي', price: 950, comm: 25 },
              { name: 'فرد شعر بروتين برازيلي معالج (شعر متوسط)', price: 1800, comm: 25 },
              { name: 'باقة عريس ملكي شاملة (قص + بشرة + حمام مغربي)', price: 1200, comm: 30 },
              { name: 'باقة عروسة ملكية كاملة (ميك آب + تسريحة + باديكير)', price: 3500, comm: 25 },
            ].map((srv) => {
              const active = salonServiceName === srv.name;
              return (
                <button
                  key={srv.name}
                  type="button"
                  onClick={() => {
                    setSalonServiceName(srv.name);
                    setSalonServicePrice(String(srv.price));
                    setSalonCommissionPct(srv.comm);
                  }}
                  className={`h-8 px-3 rounded-full text-[11px] font-bold transition-all cursor-pointer border whitespace-nowrap shrink-0 font-mono tabular-nums ${
                    active
                      ? 'bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] border-[var(--md-sys-color-primary)]'
                      : 'bg-[var(--md-sys-color-surface-container-lowest)] text-[var(--md-sys-color-on-surface)] border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container)]'
                  }`}
                >
                  {srv.name} ({srv.price} ج)
                </button>
              );
            })}
          </div>

          {/* Stylist, Chair, Price, Commission, and Customer Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الخدمة أو الباقة المنفذة
              </label>
              <input
                type="text"
                value={salonServiceName}
                onChange={(e) => setSalonServiceName(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الكابتن / الكوافيرة (المختص)
              </label>
              <select
                value={salonStylistName}
                onChange={(e) => setSalonStylistName(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="كابتن إسلام (حلاقة وتدريج VIP)">كابتن إسلام (حلاقة وتدريج VIP)</option>
                <option value="مدام سارة (صبغة وبروتين وعرائس)">مدام سارة (صبغة وبروتين وعرائس)</option>
                <option value="كابتن كريم (استشوار وتنظيف بشرة)">كابتن كريم (استشوار وتنظيف بشرة)</option>
                <option value="كوافيرة نورهان (ميك آب وباديكير)">كوافيرة نورهان (ميك آب وباديكير)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                الكرسي / الغرفة
              </label>
              <select
                value={salonChairNumber}
                onChange={(e) => setSalonChairNumber(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-bold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              >
                <option value="كرسي 1 - رجالي">كرسي 1 - رجالي</option>
                <option value="كرسي 2 - رجالي">كرسي 2 - رجالي</option>
                <option value="كرسي 3 - حريمي وتصفيف">كرسي 3 - حريمي وتصفيف</option>
                <option value="ركن البروتين والصبغة">ركن البروتين والصبغة</option>
                <option value="غرفة VIP العرسان والعرائس">غرفة VIP العرسان والعرائس</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5">
                سعر الخدمة (ج.م)
              </label>
              <input
                type="number"
                value={salonServicePrice}
                onChange={(e) => setSalonServicePrice(e.target.value)}
                className="w-full h-10 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[var(--md-sys-color-on-surface-variant)] mb-1.5 font-mono tabular-nums">
                عمولة المختص ({salonCommissionPct}%)
              </label>
              <div className="md3-segmented w-full h-10">
                {[20, 25, 30, 35, 50].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setSalonCommissionPct(pct)}
                    data-active={salonCommissionPct === pct ? 'true' : 'false'}
                    className="flex-1 text-[11px] font-mono tabular-nums cursor-pointer"
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Optional Customer Info + Add Service to Cart */}
          {(() => {
            const sPrice = parseFloat(salonServicePrice) || 0;
            const stylistCommissionVal = Math.round((sPrice * salonCommissionPct) / 100);
            const salonNetShare = sPrice - stylistCommissionVal;

            return (
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--md-sys-color-surface-container-low)] p-3.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)]">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="اسم العميل / العريس / العروسة (اختياري)..."
                    value={salonCustomerName}
                    onChange={(e) => setSalonCustomerName(e.target.value)}
                    className="w-48 h-9 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <input
                    type="text"
                    placeholder="رقم الموبايل / واتساب..."
                    value={salonCustomerPhone}
                    onChange={(e) => setSalonCustomerPhone(e.target.value)}
                    className="w-36 h-9 px-3 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] text-xs font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                  />
                  <div className="flex items-center gap-2 text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] font-mono tabular-nums">
                    <span>
                      عمولة المختص ({salonCommissionPct}%): <strong className="text-[var(--md-sys-color-on-surface)]">{stylistCommissionVal} ج.م</strong>
                    </span>
                    <span aria-hidden="true" className="opacity-40">·</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-extrabold">
                      صافي السنتر: {salonNetShare} ج.م
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onAddQuickItemToCart({
                      nameAr: `${salonServiceName} — [${salonStylistName} | ${salonChairNumber}]`,
                      price: sPrice,
                      unit: 'جلسة',
                      notes: `تنفيذ: ${salonStylistName} (${salonChairNumber}) | عمولة المختص ${salonCommissionPct}% (${stylistCommissionVal} ج.م)`,
                      customerName: salonCustomerName.trim() || undefined,
                      customerPhone: salonCustomerPhone.trim() || undefined,
                    });
                    recordSalonServiceCommission({
                      stylistName: salonStylistName,
                      chair: salonChairNumber,
                      serviceName: salonServiceName,
                      servicePrice: sPrice,
                      commissionPct: salonCommissionPct,
                      commissionAmount: stylistCommissionVal,
                      customerName: salonCustomerName.trim() || undefined,
                    });
                  }}
                  className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 font-mono tabular-nums"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة الجلسة للفاتورة ({sPrice} ج.م)</span>
                </button>
              </div>
            );
          })()}

          {/* Today's Salon & Bridal Appointments Radar */}
          <div className="pt-3.5 border-t border-[var(--md-sys-color-outline-variant)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <span className="text-xs font-extrabold text-[var(--md-sys-color-on-surface)] flex items-center gap-2 font-mono tabular-nums">
                <Calendar className="w-4 h-4 text-[var(--md-sys-color-on-surface-variant)]" />
                <span>جدول مواعيد اليوم وحجوزات العرسان والعرائس والبروتين ({salonAppointments.length} حجز)</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  placeholder="اسم العميل/العروسة..."
                  value={newAptCustomer}
                  onChange={(e) => setNewAptCustomer(e.target.value)}
                  className="w-32 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="text"
                  placeholder="الموبايل..."
                  value={newAptPhone}
                  onChange={(e) => setNewAptPhone(e.target.value)}
                  className="w-24 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="text"
                  placeholder="الباقة/الخدمة..."
                  value={newAptService}
                  onChange={(e) => setNewAptService(e.target.value)}
                  className="w-32 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="text"
                  placeholder="الموعد (08:00 م)"
                  value={newAptTime}
                  onChange={(e) => setNewAptTime(e.target.value)}
                  className="w-24 h-9 px-2.5 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-semibold text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="number"
                  placeholder="الإجمالي"
                  value={newAptTotal}
                  onChange={(e) => setNewAptTotal(e.target.value)}
                  className="w-20 h-9 px-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <input
                  type="number"
                  placeholder="العربون"
                  value={newAptDeposit}
                  onChange={(e) => setNewAptDeposit(e.target.value)}
                  className="w-20 h-9 px-2 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] text-xs font-mono tabular-nums font-extrabold text-center text-[var(--md-sys-color-on-surface)] focus:bg-[var(--md-sys-color-surface-container-lowest)] focus:outline-none focus:border-[var(--md-sys-color-primary)]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newAptCustomer.trim()) return;
                    setSalonAppointments((prev) => [
                      ...prev,
                      {
                        id: `apt-${Date.now()}`,
                        customerName: newAptCustomer.trim(),
                        customerPhone: newAptPhone.trim() || '01000000000',
                        serviceName: newAptService.trim() || 'جلسة تجميل وعناية',
                        stylistName: newAptStylist,
                        timeSlot: newAptTime.trim() || '08:00 م',
                        totalPrice: parseFloat(newAptTotal) || 500,
                        depositPaid: parseFloat(newAptDeposit) || 0,
                        status: 'waiting',
                      },
                    ]);
                    setNewAptCustomer('');
                    setNewAptPhone('');
                  }}
                  className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-90 text-[var(--md-sys-color-on-primary)] text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-all"
                >
                  + حجز موعد جديد
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {salonAppointments.map((apt) => {
                const remaining = Math.max(0, apt.totalPrice - apt.depositPaid);
                return (
                  <div
                    key={apt.id}
                    className={`md3-card-interactive p-3.5 text-xs flex flex-col justify-between gap-2.5 ${
                      apt.status === 'in_chair'
                        ? 'border-[var(--md-sys-color-primary)]'
                        : apt.status === 'completed'
                        ? 'border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-[var(--md-sys-color-on-surface)] truncate">{apt.customerName}</span>
                        <span className="text-[11px] font-mono tabular-nums font-bold text-[var(--md-sys-color-on-surface-variant)] shrink-0">
                          {apt.timeSlot}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] mt-1">{apt.serviceName}</p>
                      <div className="flex items-center justify-between gap-2 mt-1.5">
                        <span className="text-[11px] font-bold text-[var(--md-sys-color-on-surface)]">
                          المختص: {apt.stylistName}
                        </span>
                        <StatusIndicator
                          tone={
                            apt.status === 'completed'
                              ? 'success'
                              : apt.status === 'in_chair'
                              ? 'info'
                              : 'warning'
                          }
                          label={
                            apt.status === 'completed'
                              ? 'مكتمل'
                              : apt.status === 'in_chair'
                              ? 'على الكرسي'
                              : 'في الانتظار'
                          }
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-[var(--md-sys-color-outline-variant)]">
                      <span className="text-[11px] font-mono tabular-nums text-[var(--md-sys-color-on-surface-variant)]">
                        {apt.totalPrice} ج · عربون {apt.depositPaid} ج ·{' '}
                        <strong className="text-rose-700 dark:text-rose-400">متبقي {remaining} ج</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onAddQuickItemToCart({
                            nameAr: `تصفية حجز: ${apt.serviceName} (${apt.customerName})`,
                            price: remaining > 0 ? remaining : apt.totalPrice,
                            unit: 'باقة',
                            notes: `إجمالي الباقة ${apt.totalPrice} ج - عربون مدفوع ${apt.depositPaid} ج - متبقي ${remaining} ج | تنفيذ: ${apt.stylistName}`,
                            customerName: apt.customerName,
                            customerPhone: apt.customerPhone,
                          });
                          setSalonAppointments((prev) =>
                            prev.map((a) =>
                              a.id === apt.id ? { ...a, status: 'completed' } : a
                            )
                          );
                        }}
                        className="h-8 px-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors font-mono tabular-nums"
                      >
                        تحصيل المتبقي ({remaining} ج)
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
  );
};
