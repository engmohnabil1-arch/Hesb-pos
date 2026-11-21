import React, { useState } from 'react';
import {
  Coffee,
  Clock,
  CheckCircle2,
  Play,
  CheckCheck,
  History,
  RotateCcw,
  Volume2,
  VolumeX,
  Flame,
  CakeSlice,
  AlertTriangle,
  Layers,
  Store,
  Check,
  X,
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
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-semibold text-amber-900 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-amber-700 shrink-0" />
            <span>{recalledBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setRecalledBanner(null)}
            aria-label="إغلاق"
            className="p-1 rounded-lg text-amber-700 hover:text-amber-950 hover:bg-amber-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top Obsidian Command Bar for Kitchen / Barista */}
      <div className="rounded-2xl border border-[#E4E4DF] bg-white overflow-hidden">
        <div className="bg-[#0B0F14] text-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-xl bg-[#131A22] border border-white/10 text-[var(--hesba-accent-on-dark,#FBBF24)] flex items-center justify-center shrink-0">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-white">
                  شاشة المطبخ والبار الفورية (KDS Kitchen Display)
                </h2>
                <span className="text-xs font-bold text-emerald-400">
                  · مباشر من الكاشير والصالة
                </span>
                {lateTicketsCount > 0 && (
                  <span className="text-xs font-bold text-rose-400 flex items-center gap-1 font-mono tabular-nums">
                    · <AlertTriangle className="h-3.5 w-3.5" /> {lateTicketsCount} طلب متأخر
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1">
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
              className="px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border border-white/15 bg-[#131A22] hover:bg-[#1B2430] text-white disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="استرجاع آخر طلب تم تسليمه بالخطأ إلى الشاشة النشطة"
            >
              <RotateCcw className="h-3.5 w-3.5 text-amber-400" />
              <span>استرجاع آخر طلب مكتمل (Recall)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKitchenBell();
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                soundEnabled
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                  : 'bg-[#131A22] text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>جرس التنبيه مفعل</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                  <span>التنبيه صامت</span>
                </>
              )}
            </button>
          </div>
        </div>
        <div className="p-4 sm:px-5 space-y-3 bg-white">

        {/* Row 1.5: Multi-Branch Kitchen Filter (لتوزيع أوردرات الكول سنتر على مطابخ الفروع) */}
        {canSwitchBranches && branches.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-3 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-600 flex items-center gap-1.5 ml-1">
              <Store className="h-3.5 w-3.5 text-slate-700" />
              <span>مطبخ الفرع:</span>
            </span>
            <button
              type="button"
              onClick={() => setBranchFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                branchFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              كل الفروع (<span className="font-mono tabular-nums">{tickets.filter((t) => t.status !== 'delivered').length}</span>)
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
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    branchFilter === b.name
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {b.name} (<span className="font-mono tabular-nums">{cnt}</span>)
                </button>
              );
            })}
          </div>
        )}

        {/* Row 2: Station Routing Filter + Ticket Status Filter */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-3 border-t border-slate-100">
          {/* Station Filter (محطات التحضير) */}
          <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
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
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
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
              type="button"
              onClick={() => setStatusFilter('active')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === 'active'
                  ? 'bg-[#0B0F14] text-white border-[#0B0F14]'
                  : 'bg-white text-slate-700 border-[#E4E4DF] hover:bg-[#F9F9F7]'
              }`}
            >
              النشطة (<span className="font-mono tabular-nums">{activeTickets.length}</span>)
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('new')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === 'new'
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
              }`}
            >
              طلب جديد (<span className="font-mono tabular-nums">{newTicketsCount}</span>)
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('preparing')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === 'preparing'
                  ? 'bg-sky-700 text-white border-sky-700'
                  : 'bg-white text-sky-800 border-sky-200 hover:bg-sky-50'
              }`}
            >
              قيد التحضير (<span className="font-mono tabular-nums">{preparingTicketsCount}</span>)
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('ready')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === 'ready'
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              جاهز للتسليم (<span className="font-mono tabular-nums">{readyTicketsCount}</span>)
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('delivered')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors border flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === 'delivered'
                  ? 'bg-[#0B0F14] text-white border-[#0B0F14]'
                  : 'bg-white text-slate-600 border-[#E4E4DF] hover:bg-[#F9F9F7]'
              }`}
            >
              <History className="h-3.5 w-3.5" />
              <span>تم التسليم (<span className="font-mono tabular-nums">{deliveredTicketsCount}</span>)</span>
            </button>
          </div>
        </div>
        </div>
      </div>

      {/* Live Kanban Ticket Grid */}
      {displayedTickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-12 text-center bg-white">
          <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-600 mb-3" />
          <h3 className="font-bold text-slate-900 text-base">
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
                ? 'bg-amber-50 border-b border-amber-200 text-amber-950'
                : ticket.status === 'preparing'
                ? 'bg-[#0B0F14] border-b border-[#0B0F14] text-white'
                : ticket.status === 'ready'
                ? 'bg-emerald-600 border-b border-emerald-600 text-white'
                : 'bg-[#F4F4F2] border-b border-[#E4E4DF] text-slate-700';

            const visibleItems =
              stationFilter === 'all'
                ? ticket.items
                : ticket.items.filter(
                    (it) => classifyItemStation(it.name) === stationFilter
                  );

            return (
              <div
                key={ticket.id}
                className={`rounded-2xl border bg-white overflow-hidden flex flex-col justify-between transition-colors ${
                  isLate
                    ? 'border-rose-400 ring-1 ring-rose-500/20'
                    : ticket.status === 'new'
                    ? 'border-amber-300'
                    : ticket.status === 'preparing'
                    ? 'border-[#0B0F14]/30'
                    : 'border-[#E4E4DF]'
                }`}
              >
                <div>
                  {/* Ticket Status Top Banner */}
                  <div
                    className={`px-4 py-3 flex items-center justify-between gap-2 ${headerBarColor}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono tabular-nums text-base font-bold tracking-tight">
                          {ticket.orderNumber}
                        </span>
                        {ticket.branch && (
                          <span className="text-[11px] font-medium opacity-85 flex items-center gap-1">
                            <span>·</span>
                            <Store className="h-3 w-3 shrink-0" />
                            <span className="truncate max-w-[110px]">{ticket.branch}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium opacity-85 mt-0.5 truncate">
                        {ticket.customerName || 'طلب تيك أواي سريع'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-xs font-mono tabular-nums font-semibold px-2 py-1 rounded-md flex items-center gap-1 ${
                          isLate
                            ? 'bg-rose-600 text-white'
                            : isMedium
                            ? 'bg-amber-100 text-amber-900'
                            : ticket.status === 'new'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-black/15 text-current'
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        <span>{ticket.elapsedMinutes} د</span>
                      </span>

                      <span className="text-[11px] font-semibold px-2 py-1 rounded-md bg-black/10">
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
                  <div className="divide-y divide-slate-100">
                    {visibleItems.map((item, idx) => {
                      const itemStation = classifyItemStation(item.name);
                      const isItemDone = !!checkedItemsMap[`${ticket.id}_${idx}`];
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleItemChecked(ticket.id, idx)}
                          className={`w-full text-right px-4 py-3 space-y-1.5 cursor-pointer transition-colors select-none block ${
                            isItemDone
                              ? 'bg-emerald-50/60 opacity-75'
                              : 'bg-white hover:bg-slate-50'
                          }`}
                          title="اضغط للتعليم على الصنف كـ تم تحضيره داخل التذكرة"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                  isItemDone
                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                    : 'bg-white border-slate-300 text-transparent'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                              </span>
                              <span
                                className={`font-semibold text-sm truncate ${
                                  isItemDone
                                    ? 'line-through text-slate-500'
                                    : 'text-slate-900'
                                }`}
                              >
                                {item.name}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums font-bold text-xs text-white bg-slate-900 px-2.5 py-0.5 rounded-md shrink-0">
                              ×{item.quantity}
                            </span>
                          </div>

                          <div className="text-[11px] font-medium text-slate-500 pr-7">
                            {itemStation === 'bar'
                              ? 'قسم البار والمشروبات'
                              : itemStation === 'kitchen'
                              ? 'قسم المطبخ الساخن'
                              : 'قسم الحلويات والمخبوزات'}
                          </div>

                          {item.grind && (
                            <div className="text-xs text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg font-medium mr-7">
                              الطحن / التحضير: {item.grind}
                            </div>
                          )}

                          {item.notes && (
                            <div className="text-xs text-sky-900 bg-sky-50 border border-sky-200 px-2.5 py-1 rounded-lg font-medium mr-7">
                              ملاحظة: {item.notes}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="p-3.5 border-t border-slate-100 bg-slate-50/50">
                  {ticket.status === 'new' && (
                    <button
                      type="button"
                      onClick={() => onUpdateTicketStatus(ticket.id, 'preparing')}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-white" />
                      <span>بدء التحضير الآن</span>
                    </button>
                  )}

                  {ticket.status === 'preparing' && (
                    <button
                      type="button"
                      onClick={() => onUpdateTicketStatus(ticket.id, 'ready')}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>الطلب جاهز على الكاونتر</span>
                    </button>
                  )}

                  {ticket.status === 'ready' && (
                    <button
                      type="button"
                      onClick={() => onUpdateTicketStatus(ticket.id, 'delivered')}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CheckCheck className="h-4 w-4" />
                      <span>تأكيد تسليم الطلب للعميل</span>
                    </button>
                  )}

                  {ticket.status === 'delivered' && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateTicketStatus(ticket.id, 'ready');
                        setRecalledBanner(
                          `تم استرجاع الطلب (${ticket.orderNumber}) إلى قائمة الجاهز للتسليم`
                        );
                        setTimeout(() => setRecalledBanner(null), 3000);
                      }}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4 text-amber-600" />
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
