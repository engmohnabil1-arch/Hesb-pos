import React, { useState } from 'react';
import {
  Coffee,
  Clock,
  CheckCircle2,
  Play,
  CheckCheck,
  Sparkles,
  History,
  RotateCcw,
  Volume2,
  VolumeX,
  Flame,
  CakeSlice,
  AlertTriangle,
  Layers,
  Store,
} from 'lucide-react';
import { KdsTicket, Branch, UserRole, AppPermissions } from '../types';
import { INITIAL_BRANCHES } from '../data/initialData';

interface KdsViewProps {
  tickets: KdsTicket[];
  branches?: Branch[];
  activeBranch?: Branch;
  userRole?: UserRole;
  permissions?: AppPermissions;
  onUpdateTicketStatus: (
    ticketId: string,
    status: 'new' | 'preparing' | 'ready' | 'delivered'
  ) => void;
}

const classifyItemStation = (name: string): 'bar' | 'kitchen' | 'pastry' => {
  const n = name.toLowerCase();
  if (
    n.includes('كيك') ||
    n.includes('تشيز') ||
    n.includes('وافل') ||
    n.includes('كريب') ||
    n.includes('كرواسون') ||
    n.includes('باتيه') ||
    n.includes('مولتن') ||
    n.includes('براونيز') ||
    n.includes('تارت') ||
    n.includes('دونات') ||
    n.includes('كوكيز') ||
    n.includes('سينابون') ||
    n.includes('كنافة') ||
    n.includes('بسبوسة') ||
    n.includes('بقلاوة') ||
    n.includes('أرز بلبن') ||
    n.includes('أم علي') ||
    n.includes('حلويات') ||
    n.includes('مخبوزات')
  ) {
    return 'pastry';
  }
  if (
    n.includes('برجر') ||
    n.includes('مشوي') ||
    n.includes('كفتة') ||
    n.includes('شيش') ||
    n.includes('فراخ') ||
    n.includes('دجاج') ||
    n.includes('لحم') ||
    n.includes('ستيك') ||
    n.includes('شاورما') ||
    n.includes('بيتزا') ||
    n.includes('مكرونة') ||
    n.includes('باستا') ||
    n.includes('ساندوتش') ||
    n.includes('وجبة') ||
    n.includes('بطاطس') ||
    n.includes('أرز') ||
    n.includes('سلطة') ||
    n.includes('طاجن') ||
    n.includes('حواوشي') ||
    n.includes('فاهيتا') ||
    n.includes('كرسبي')
  ) {
    return 'kitchen';
  }
  return 'bar';
};

export const KdsView: React.FC<KdsViewProps> = ({
  tickets,
  branches = INITIAL_BRANCHES,
  activeBranch,
  userRole = 'cashier',
  permissions,
  onUpdateTicketStatus,
}) => {
  const canSwitchBranches =
    userRole !== 'cashier' || Boolean(permissions?.cashier?.canAccessCallCenter);

  const [statusFilter, setStatusFilter] = useState<
    'active' | 'new' | 'preparing' | 'ready' | 'delivered'
  >('active');
  const [stationFilter, setStationFilter] = useState<
    'all' | 'bar' | 'kitchen' | 'pastry'
  >('all');
  const [branchFilter, setBranchFilter] = useState<string>('all');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [checkedItemsMap, setCheckedItemsMap] = useState<Record<string, boolean>>({});
  const [recalledBanner, setRecalledBanner] = useState<string | null>(null);

  const playKitchenBell = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.45);
    } catch (_e) {}
  };

  const effectiveBranchFilter =
    !canSwitchBranches && activeBranch?.name ? activeBranch.name : branchFilter;

  // Filter tickets by branch & station first
  const stationMatchingTickets = tickets.filter((t) => {
    if (
      effectiveBranchFilter !== 'all' &&
      (t.branch || branches[0]?.name) !== effectiveBranchFilter
    ) {
      return false;
    }
    if (stationFilter === 'all') return true;
    return t.items.some((item) => classifyItemStation(item.name) === stationFilter);
  });

  const activeTickets = stationMatchingTickets.filter((t) => t.status !== 'delivered');
  const newTicketsCount = stationMatchingTickets.filter((t) => t.status === 'new').length;
  const preparingTicketsCount = stationMatchingTickets.filter((t) => t.status === 'preparing').length;
  const readyTicketsCount = stationMatchingTickets.filter((t) => t.status === 'ready').length;
  const deliveredTickets = stationMatchingTickets.filter((t) => t.status === 'delivered');
  const deliveredTicketsCount = deliveredTickets.length;
  const lateTicketsCount = activeTickets.filter((t) => t.elapsedMinutes >= 7).length;

  const displayedTickets = stationMatchingTickets.filter((t) => {
    if (statusFilter === 'active') return t.status !== 'delivered';
    return t.status === statusFilter;
  });

  const handleRecallLastCompleted = () => {
    const allDelivered = tickets.filter((t) => t.status === 'delivered');
    if (allDelivered.length === 0) return;
    const lastCompleted = allDelivered[0];
    onUpdateTicketStatus(lastCompleted.id, 'ready');
    if (soundEnabled) playKitchenBell();
    setRecalledBanner(`تم استرجاع الطلب (${lastCompleted.orderNumber}) إلى شاشة التحضير الفورية`);
    setTimeout(() => setRecalledBanner(null), 3500);
  };

  const toggleItemChecked = (ticketId: string, idx: number) => {
    const key = `${ticketId}_${idx}`;
    setCheckedItemsMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div className="space-y-4">
      {recalledBanner && (
        <div className="rounded-2xl bg-amber-50 border border-amber-300 px-4 py-3 text-xs font-black text-amber-900 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-amber-700" />
            <span>{recalledBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setRecalledBanner(null)}
            className="text-amber-800 hover:text-amber-950 font-black"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Command Bar for Kitchen / Barista */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-[#0F4C5C] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-black text-slate-900">
                  شاشة المطبخ والبار الفورية (KDS Kitchen Display)
                </h2>
                <span className="text-xs font-bold text-emerald-700">
                  · مباشر من الكاشير والصالة
                </span>
                {lateTicketsCount > 0 && (
                  <span className="text-xs font-black text-rose-600 flex items-center gap-1">
                    · <AlertTriangle className="h-3.5 w-3.5" /> {lateTicketsCount} طلب متأخر
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                فرز الطلبات حسب محطة التحضير (البار / المطبخ الساخن / الحلويات) مع استرجاع الطلبات المكتملة بالخطأ
              </p>
            </div>
          </div>

          {/* Recall Last Order & Sound Bell Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRecallLastCompleted}
              disabled={tickets.filter((t) => t.status === 'delivered').length === 0}
              className="px-3.5 py-2 rounded-xl text-xs font-black transition-all border border-amber-300 bg-amber-50 hover:bg-amber-500 text-amber-900 hover:text-slate-950 disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1.5 shadow-2xs"
              title="استرجاع آخر طلب تم تسليمه بالخطأ إلى الشاشة النشطة"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>استرجاع آخر طلب مكتمل (Recall)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKitchenBell();
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all border flex items-center gap-1.5 ${
                soundEnabled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                  : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-emerald-700" />
                  <span>جرس التنبيه مفعل</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-slate-500" />
                  <span>التنبيه صامت</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Row 1.5: Multi-Branch Kitchen Filter (لتوزيع أوردرات الكول سنتر على مطابخ الفروع) */}
        {canSwitchBranches && branches.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100">
            <span className="text-xs font-black text-slate-700 flex items-center gap-1 ml-1">
              <Store className="h-3.5 w-3.5 text-[#0F4C5C]" />
              <span>مطبخ الفرع:</span>
            </span>
            <button
              type="button"
              onClick={() => setBranchFilter('all')}
              className={`px-3 py-1 rounded-xl text-xs font-black transition-all ${
                branchFilter === 'all'
                  ? 'bg-[#0F4C5C] text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              كل الفروع ({tickets.filter((t) => t.status !== 'delivered').length})
            </button>
            {branches.map((b) => {
              const cnt = tickets.filter(
                (t) =>
                  t.status !== 'delivered' &&
                  (t.branch || branches[0]?.name) === b.name
              ).length;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBranchFilter(b.name)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                    branchFilter === b.name
                      ? 'bg-amber-500 text-slate-950 font-black shadow-2xs'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {b.name} ({cnt})
                </button>
              );
            })}
          </div>
        )}

        {/* Row 2: Station Routing Filter + Ticket Status Filter */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          {/* Station Filter (محطات التحضير) */}
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {[
              { id: 'all', label: 'كل المحطات', icon: Layers },
              { id: 'bar', label: 'بار المشروبات والقهوة', icon: Coffee },
              { id: 'kitchen', label: 'المطبخ الساخن والمشويات', icon: Flame },
              { id: 'pastry', label: 'الحلويات والمخبوزات', icon: CakeSlice },
            ].map((st) => {
              const Icon = st.icon;
              const active = stationFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStationFilter(st.id as any)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black whitespace-nowrap transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-white text-[#0F4C5C] shadow-xs border border-slate-200/80'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{st.label}</span>
                </button>
              );
            })}
          </div>

          {/* Filter Tabs & KPI Counters */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth flex-nowrap sm:flex-wrap pb-1">
            <button
              onClick={() => setStatusFilter('active')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all border ${
                statusFilter === 'active'
                  ? 'bg-[#0F4C5C] text-white border-[#0F4C5C] shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              النشطة ({activeTickets.length})
            </button>
            <button
              onClick={() => setStatusFilter('new')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all border ${
                statusFilter === 'new'
                  ? 'bg-amber-600 text-white border-amber-600 shadow-xs'
                  : 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100'
              }`}
            >
              طلب جديد ({newTicketsCount})
            </button>
            <button
              onClick={() => setStatusFilter('preparing')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all border ${
                statusFilter === 'preparing'
                  ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                  : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
              }`}
            >
              قيد التحضير ({preparingTicketsCount})
            </button>
            <button
              onClick={() => setStatusFilter('ready')}
              className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all border ${
                statusFilter === 'ready'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              جاهز للتسليم ({readyTicketsCount})
            </button>
            <button
              onClick={() => setStatusFilter('delivered')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 ${
                statusFilter === 'delivered'
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>تم التسليم ({deliveredTicketsCount})</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Kanban Ticket Grid */}
      {displayedTickets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center bg-white shadow-2xs">
          <CheckCircle2 className="h-12 w-12 mx-auto text-emerald-600 mb-3" />
          <h3 className="font-black text-slate-900 text-base">
            لا توجد طلبات في هذه المحطة حالياً
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            أي فاتورة جديدة من الكاشير ستظهر هنا فوراً مع تنبيه صوتي
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {displayedTickets.map((ticket) => {
            const isLate = ticket.elapsedMinutes >= 7 && ticket.status !== 'delivered';
            const isMedium =
              ticket.elapsedMinutes >= 4 &&
              ticket.elapsedMinutes < 7 &&
              ticket.status !== 'delivered';

            const headerBarColor =
              ticket.status === 'new'
                ? 'bg-amber-500 text-slate-950'
                : ticket.status === 'preparing'
                ? 'bg-[#0F4C5C] text-white'
                : ticket.status === 'ready'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-200 text-slate-700';

            const visibleItems =
              stationFilter === 'all'
                ? ticket.items
                : ticket.items.filter(
                    (it) => classifyItemStation(it.name) === stationFilter
                  );

            return (
              <div
                key={ticket.id}
                className={`rounded-2xl border bg-white shadow-xs overflow-hidden flex flex-col justify-between transition-all ${
                  isLate
                    ? 'border-rose-400 ring-2 ring-rose-500/20'
                    : ticket.status === 'new'
                    ? 'border-amber-300'
                    : ticket.status === 'preparing'
                    ? 'border-sky-300'
                    : 'border-slate-200'
                }`}
              >
                <div>
                  {/* Ticket Status Top Banner */}
                  <div
                    className={`px-4 py-3 flex items-center justify-between ${headerBarColor}`}
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-base font-black tracking-tight">
                          {ticket.orderNumber}
                        </span>
                        {ticket.branch && (
                          <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-black/20 flex items-center gap-1">
                            <Store className="h-3 w-3" />
                            <span>{ticket.branch}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-bold opacity-90 mt-0.5">
                        {ticket.customerName || 'طلب تيك أواي سريع'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-mono font-black px-2.5 py-1 rounded-lg flex items-center gap-1 ${
                          isLate
                            ? 'bg-rose-600 text-white animate-pulse'
                            : isMedium
                            ? 'bg-amber-100 text-amber-950'
                            : 'bg-white/20 text-current'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>{ticket.elapsedMinutes} د</span>
                      </span>

                      <span className="text-[11px] font-black px-2.5 py-1 rounded-lg bg-black/15">
                        {ticket.status === 'new'
                          ? 'جديد'
                          : ticket.status === 'preparing'
                          ? 'يتحضر'
                          : ticket.status === 'ready'
                          ? 'جاهز'
                          : 'تم التسليم'}
                      </span>
                    </div>
                  </div>

                  {/* Ticket Line Items (Interactive check-off per item for chef/barista) */}
                  <div className="p-4 space-y-2.5">
                    {visibleItems.map((item, idx) => {
                      const itemStation = classifyItemStation(item.name);
                      const isItemDone = !!checkedItemsMap[`${ticket.id}_${idx}`];
                      return (
                        <div
                          key={idx}
                          onClick={() => toggleItemChecked(ticket.id, idx)}
                          className={`p-3 rounded-xl border space-y-1.5 cursor-pointer transition-all select-none ${
                            isItemDone
                              ? 'bg-emerald-50/70 border-emerald-300 opacity-75'
                              : 'bg-slate-50 border-slate-200/80 hover:border-slate-300'
                          }`}
                          title="اضغط للتعليم على الصنف كـ تم تحضيره داخل التذكرة"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`h-5 w-5 rounded-md border flex items-center justify-center text-xs font-black ${
                                  isItemDone
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-white border-slate-300 text-transparent'
                                }`}
                              >
                                ✓
                              </span>
                              <span
                                className={`font-black text-sm ${
                                  isItemDone
                                    ? 'line-through text-slate-500'
                                    : 'text-slate-900'
                                }`}
                              >
                                {item.name}
                              </span>
                            </div>
                            <span className="font-mono font-black text-sm text-white bg-[#0F4C5C] px-2.5 py-0.5 rounded-lg shrink-0">
                              ×{item.quantity}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-500 pr-7">
                            <span>
                              {itemStation === 'bar'
                                ? 'قسم البار والمشروبات'
                                : itemStation === 'kitchen'
                                ? 'قسم المطبخ الساخن'
                                : 'قسم الحلويات والمخبوزات'}
                            </span>
                          </div>

                          {item.grind && (
                            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-bold mr-7">
                              الطحن / التحضير: {item.grind}
                            </div>
                          )}

                          {item.notes && (
                            <div className="text-xs text-sky-900 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-lg font-bold mr-7">
                              ملاحظة: {item.notes}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="p-4 pt-0">
                  {ticket.status === 'new' && (
                    <button
                      onClick={() => onUpdateTicketStatus(ticket.id, 'preparing')}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#0F4C5C] hover:bg-[#0b3946] text-white font-black text-xs transition-all shadow-xs"
                    >
                      <Play className="h-4 w-4 fill-white" />
                      <span>بدء التحضير الآن</span>
                    </button>
                  )}

                  {ticket.status === 'preparing' && (
                    <button
                      onClick={() => onUpdateTicketStatus(ticket.id, 'ready')}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-black text-xs transition-all shadow-xs"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>الطلب جاهز على الكاونتر</span>
                    </button>
                  )}

                  {ticket.status === 'ready' && (
                    <button
                      onClick={() => onUpdateTicketStatus(ticket.id, 'delivered')}
                      className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-black text-xs transition-all shadow-xs"
                    >
                      <CheckCheck className="h-4 w-4" />
                      <span>تأكيد تسليم الطلب للعميل ✓</span>
                    </button>
                  )}

                  {ticket.status === 'delivered' && (
                    <button
                      onClick={() => {
                        onUpdateTicketStatus(ticket.id, 'ready');
                        setRecalledBanner(
                          `تم استرجاع الطلب (${ticket.orderNumber}) إلى قائمة الجاهز للتسليم`
                        );
                        setTimeout(() => setRecalledBanner(null), 3000);
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-500 text-amber-900 hover:text-slate-950 border border-amber-300 font-black text-xs transition-all"
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>إعادة استرجاع الطلب للشاشة النشطة (Recall)</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
