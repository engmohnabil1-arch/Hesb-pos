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
import { EmptyStateView, StatusIndicator } from './ui/SaasPrimitives';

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

const classifyItemStation = (
  name: string,
  category?: string
): 'bar' | 'kitchen' | 'pastry' => {
  const cat = (category || '').toLowerCase();
  if (cat === 'pastries' || cat.includes('sweet') || cat.includes('pastr') || cat.includes('dessert') || cat.includes('bakery')) {
    return 'pastry';
  }
  if (cat.includes('grill') || cat.includes('kitchen') || cat.includes('meal') || cat.includes('food') || cat.includes('burger') || cat.includes('pizza')) {
    return 'kitchen';
  }
  if (cat === 'espresso_drinks' || cat === 'cold_signature' || cat === 'specialty_beans') {
    return 'bar';
  }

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
    n.includes('مخبوزات') ||
    n.includes('cake') ||
    n.includes('waffle') ||
    n.includes('crepe') ||
    n.includes('croissant') ||
    n.includes('brownie') ||
    n.includes('donut') ||
    n.includes('pastry')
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
    n.includes('كرسبي') ||
    n.includes('burger') ||
    n.includes('pizza') ||
    n.includes('pasta') ||
    n.includes('sandwich') ||
    n.includes('steak') ||
    n.includes('chicken') ||
    n.includes('fries') ||
    n.includes('grill')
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
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  React.useEffect(() => {
    const ticker = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(ticker);
  }, []);

  const getTicketElapsedMinutes = (ticket: KdsTicket): number => {
    if (ticket.createdAtIso) {
      const createdTs = Date.parse(ticket.createdAtIso);
      if (Number.isFinite(createdTs)) {
        return Math.max(0, Math.floor((nowMs - createdTs) / 60_000));
      }
    }
    return Math.max(0, ticket.elapsedMinutes || 0);
  };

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
    return t.items.some((item) => classifyItemStation(item.name, item.category) === stationFilter);
  });

  const activeTickets = stationMatchingTickets.filter((t) => t.status !== 'delivered');
  const newTicketsCount = stationMatchingTickets.filter((t) => t.status === 'new').length;
  const preparingTicketsCount = stationMatchingTickets.filter((t) => t.status === 'preparing').length;
  const readyTicketsCount = stationMatchingTickets.filter((t) => t.status === 'ready').length;
  const deliveredTickets = stationMatchingTickets.filter((t) => t.status === 'delivered');
  const deliveredTicketsCount = deliveredTickets.length;
  const lateTicketsCount = activeTickets.filter((t) => getTicketElapsedMinutes(t) >= 7).length;

  const displayedTickets = stationMatchingTickets.filter((t) => {
    if (statusFilter === 'active') return t.status !== 'delivered';
    return t.status === statusFilter;
  });

  const handleRecallLastCompleted = () => {
    if (deliveredTickets.length === 0) return;
    const lastCompleted = deliveredTickets[0];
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
        <div className="rounded-2xl bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 px-4 py-3 text-xs font-semibold text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RotateCcw className="h-4 w-4 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] shrink-0" />
            <span>{recalledBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setRecalledBanner(null)}
            aria-label="إغلاق"
            className="p-1.5 rounded-full text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)] hover:text-[var(--md-sys-color-on-secondary-container)] dark:hover:text-white hover:bg-[var(--md-sys-color-secondary-container)] dark:hover:bg-[var(--md-sys-color-secondary-container)]/50 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Top MD3 Command Bar for Kitchen / Barista */}
      <div className="md3-card overflow-hidden">
        {/* v2: اللوح الغامق للمطبخ = أردواز دافي موحد للنهار والليل */}
        <div className="bg-[#131518] dark:bg-[#101214] text-white p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="h-10 w-10 rounded-2xl bg-[#1B1E22] border border-white/10 text-[var(--md-sys-color-on-primary-container)] flex items-center justify-center shrink-0">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                  شاشة المطبخ والبار الفورية
                </h2>
                <span className="text-xs font-bold text-[var(--md-sys-color-on-primary-container)]">
                  · مباشر من الكاشير والصالة
                </span>
                {lateTicketsCount > 0 && (
                  <span className="text-xs font-bold text-[#FFB4AB] flex items-center gap-1 font-mono tabular-nums">
                    · <AlertTriangle className="h-3.5 w-3.5" /> {lateTicketsCount} طلب متأخر
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                فرز الطلبات حسب محطة التحضير (البار / المطبخ الساخن / الحلويات) مع استرجاع الطلبات المكتملة بالخطأ
              </p>
            </div>
          </div>

          {/* Recall Last Order & Sound Bell Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRecallLastCompleted}
              disabled={deliveredTickets.length === 0}
              className="px-4 py-2 rounded-full text-xs font-bold transition-colors border border-white/15 bg-[#1B1E22] hover:bg-[#2B2F34] text-white disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="استرجاع آخر طلب تم تسليمه بالخطأ إلى الشاشة النشطة"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[var(--hesba-warn)]" />
              <span>استرجاع آخر طلب مكتمل (Recall)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKitchenBell();
              }}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-colors border flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                soundEnabled
                  ? 'bg-[var(--md-sys-color-primary)]/15 text-[var(--md-sys-color-on-primary-container)] border-[var(--md-sys-color-primary)]/30 hover:bg-[var(--md-sys-color-primary)]/25'
                  : 'bg-[#162032] text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[var(--md-sys-color-on-primary-container)]" />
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

        <div className="p-4 sm:px-5 space-y-3 bg-[var(--md-sys-color-surface-container-lowest)]">
          {/* Multi-Branch Kitchen Filter */}
          {canSwitchBranches && branches.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 pb-3 border-b border-[var(--md-sys-color-outline-variant)]">
              <span className="text-xs font-bold text-[var(--md-sys-color-on-surface-variant)] flex items-center gap-1.5 ml-1">
                <Store className="h-3.5 w-3.5 text-[var(--md-sys-color-on-surface)]" />
                <span>مطبخ الفرع:</span>
              </span>
              <div className="md3-segmented flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar">
                <button
                  type="button"
                  onClick={() => setBranchFilter('all')}
                  className={branchFilter === 'all' ? 'is-active' : ''}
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
                      className={branchFilter === b.name ? 'is-active' : ''}
                    >
                      {b.name} (<span className="font-mono tabular-nums">{cnt}</span>)
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Row 2: Station Routing Filter + Ticket Status Filter */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* Station Filter (محطات التحضير) */}
            <div className="md3-segmented overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap">
              {[
                { id: 'all', label: 'كل المحطات', icon: Layers },
                { id: 'bar', label: 'بار المشروبات والقهوة', icon: Coffee },
                { id: 'kitchen', label: 'المطبخ الساخن والمشويات', icon: Flame },
                { id: 'pastry', label: 'الحلويات والمخبوزات', icon: CakeSlice },
              ].map((st) => {
                const Icon = st.icon;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStationFilter(st.id as any)}
                    className={stationFilter === st.id ? 'is-active' : ''}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{st.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Filter Tabs & KPI Counters */}
            <div className="md3-segmented overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap">
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={statusFilter === 'active' ? 'is-active' : ''}
              >
                النشطة (<span className="font-mono tabular-nums">{activeTickets.length}</span>)
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('new')}
                className={statusFilter === 'new' ? 'is-active' : ''}
              >
                طلب جديد (<span className="font-mono tabular-nums">{newTicketsCount}</span>)
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('preparing')}
                className={statusFilter === 'preparing' ? 'is-active' : ''}
              >
                قيد التحضير (<span className="font-mono tabular-nums">{preparingTicketsCount}</span>)
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('ready')}
                className={statusFilter === 'ready' ? 'is-active' : ''}
              >
                جاهز للتسليم (<span className="font-mono tabular-nums">{readyTicketsCount}</span>)
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('delivered')}
                className={statusFilter === 'delivered' ? 'is-active' : ''}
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
        <EmptyStateView
          icon={<CheckCircle2 className="h-6 w-6 text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)]" />}
          title="لا توجد طلبات في هذه المحطة حالياً"
          description="أي فاتورة جديدة من الكاشير ستظهر هنا فوراً مع تنبيه صوتي وتوزيع تلقائي حسب محطة التحضير."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5">
          {displayedTickets.map((ticket) => {
            const liveElapsedMinutes = getTicketElapsedMinutes(ticket);
            const isLate = liveElapsedMinutes >= 7 && ticket.status !== 'delivered';
            const isMedium =
              liveElapsedMinutes >= 4 &&
              liveElapsedMinutes < 7 &&
              ticket.status !== 'delivered';

            const headerBarColor =
              ticket.status === 'new'
                ? 'bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/50 border-b border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 text-[var(--md-sys-color-on-surface)]'
                : ticket.status === 'preparing'
                ? 'bg-[#1B1E22] dark:bg-[#17191C] border-b border-[#1B1E22] text-white'
                : ticket.status === 'ready'
                ? 'bg-[var(--md-sys-color-primary)] border-b border-[var(--md-sys-color-primary)] text-white dark:text-[#0D1512]'
                : 'bg-[var(--md-sys-color-surface-container-low)] border-b border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface-variant)]';

            const topBandColor = isLate
              ? 'bg-[var(--md-sys-color-error)]'
              : ticket.status === 'new'
              ? 'bg-[var(--hesba-warn)]'
              : ticket.status === 'preparing'
              ? 'bg-[var(--md-sys-color-secondary-container)]'
              : ticket.status === 'ready'
              ? 'bg-[var(--md-sys-color-primary)]'
              : 'bg-[var(--md-sys-color-outline)]';

            const visibleItems =
              stationFilter === 'all'
                ? ticket.items
                : ticket.items.filter(
                    (it) => classifyItemStation(it.name, it.category) === stationFilter
                  );

            const statusLabel =
              ticket.status === 'new'
                ? 'جديد'
                : ticket.status === 'preparing'
                ? 'يتحضر'
                : ticket.status === 'ready'
                ? 'جاهز'
                : 'تم التسليم';

            const statusTone =
              ticket.status === 'new'
                ? 'warning'
                : ticket.status === 'preparing'
                ? 'info'
                : ticket.status === 'ready'
                ? 'success'
                : 'neutral';

            return (
              <div
                key={ticket.id}
                className={`rounded-3xl border bg-[var(--md-sys-color-surface-container-lowest)] overflow-hidden flex flex-col justify-between ${
                  isLate
                    ? 'border-[var(--md-sys-color-error)] dark:border-[var(--md-sys-color-error)]'
                    : ticket.status === 'new'
                    ? 'border-[var(--hesba-warn)] dark:border-[var(--hesba-warn)]'
                    : 'border-[var(--md-sys-color-outline-variant)]'
                }`}
              >
                <div>
                  <div className={`h-1.5 w-full ${topBandColor}`} />
                  {/* Tier 1: Ticket Status Top Banner */}
                  <div
                    className={`px-4 py-3 flex items-center justify-between gap-2 ${headerBarColor}`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono tabular-nums text-base font-extrabold tracking-tight">
                          {ticket.orderNumber}
                        </span>
                        {ticket.branch && (
                          <span className="text-[11px] font-medium opacity-80 flex items-center gap-1">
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

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`text-xs font-mono tabular-nums font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                          isLate
                            ? 'bg-[var(--md-sys-color-error)] text-white dark:text-[#4A130D]'
                            : isMedium
                            ? 'bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/70 text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)]'
                            : ticket.status === 'preparing' || ticket.status === 'ready'
                            ? 'bg-white/15 text-white'
                            : 'bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)]'
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        <span>{liveElapsedMinutes} د</span>
                      </span>

                      {ticket.status === 'preparing' || ticket.status === 'ready' ? (
                        <span className="text-[11px] font-bold text-white/90">
                          {statusLabel}
                        </span>
                      ) : (
                        <StatusIndicator label={statusLabel} tone={statusTone} />
                      )}
                    </div>
                  </div>

                  {/* Tier 2: Ticket Line Items (Interactive 48px touch check-off per item for chef/barista) */}
                  <div className="divide-y divide-[var(--md-sys-color-outline-variant)]">
                    {visibleItems.map((item, idx) => {
                      const itemStation = classifyItemStation(item.name, item.category);
                      const isItemDone = !!checkedItemsMap[`${ticket.id}_${idx}`];
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => toggleItemChecked(ticket.id, idx)}
                          className={`w-full min-h-[48px] text-right px-4 py-3 space-y-1.5 cursor-pointer transition-colors select-none block ${
                            isItemDone
                              ? 'bg-[var(--md-sys-color-primary-container)]/60 dark:bg-[var(--md-sys-color-primary)]/30 opacity-75'
                              : 'bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container-low)]'
                          }`}
                          title="اضغط للتعليم على الصنف كـ تم تحضيره داخل التذكرة"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                className={`h-6 w-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${
                                  isItemDone
                                    ? 'bg-[var(--md-sys-color-primary)] border-[var(--md-sys-color-primary)] text-white'
                                    : 'bg-[var(--md-sys-color-surface-container-lowest)] border-[var(--md-sys-color-outline)] text-transparent'
                                }`}
                              >
                                <Check className="h-4 w-4 stroke-[2.5]" />
                              </span>
                              <span
                                className={`font-bold text-sm truncate ${
                                  isItemDone
                                    ? 'line-through text-[var(--md-sys-color-on-surface-variant)]'
                                    : 'text-[var(--md-sys-color-on-surface)]'
                                }`}
                              >
                                {item.name}
                              </span>
                            </div>
                            <span className="font-mono tabular-nums font-extrabold text-xs text-[var(--md-sys-color-on-primary)] bg-[var(--md-sys-color-primary)] px-2.5 py-1 rounded-full shrink-0">
                              ×{item.quantity}
                            </span>
                          </div>

                          <div className="text-[11px] font-medium text-[var(--md-sys-color-on-surface-variant)] pr-8">
                            {itemStation === 'bar'
                              ? 'قسم البار والمشروبات'
                              : itemStation === 'kitchen'
                              ? 'قسم المطبخ الساخن'
                              : 'قسم الحلويات والمخبوزات'}
                          </div>

                          {item.grind && (
                            <div className="text-xs text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 px-2.5 py-1 rounded-xl font-medium mr-8">
                              الطحن / التحضير: {item.grind}
                            </div>
                          )}

                          {item.modifiersText && (
                            <div className="text-xs text-[var(--md-sys-color-on-primary-container)] dark:text-[var(--md-sys-color-on-primary-container)] bg-[var(--md-sys-color-primary-container)] dark:bg-[var(--md-sys-color-primary)]/40 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-primary)]/60 px-2.5 py-1 rounded-xl font-semibold mr-8">
                              الإضافات: {item.modifiersText}
                            </div>
                          )}

                          {item.notes && (
                            <div className="text-xs text-[var(--md-sys-color-on-secondary-container)] dark:text-[var(--md-sys-color-on-secondary-container)] bg-[var(--md-sys-color-secondary-container)] dark:bg-[var(--md-sys-color-secondary-container)]/40 border border-[var(--md-sys-color-secondary-container)] dark:border-[var(--md-sys-color-secondary-container)]/60 px-2.5 py-1 rounded-xl font-medium mr-8">
                              ملاحظة: {item.notes}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tier 3: Touch-First Kitchen Bump Action Footer */}
                <div className="p-3 border-t border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)]">
                  {ticket.status === 'new' && (
                    <button
                      type="button"
                      onClick={() => onUpdateTicketStatus(ticket.id, 'preparing')}
                      className="pos-touch-btn w-full min-h-[48px] flex items-center justify-center gap-2 rounded-full bg-[var(--md-sys-color-primary)] hover:opacity-95 text-[var(--md-sys-color-on-primary)] font-extrabold text-xs transition-all whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      <span>بدء التحضير الآن</span>
                    </button>
                  )}

                  {ticket.status === 'preparing' && (
                    <button
                      type="button"
                      onClick={() => onUpdateTicketStatus(ticket.id, 'ready')}
                      className="pos-touch-btn w-full min-h-[48px] flex items-center justify-center gap-2 rounded-full bg-[var(--md-sys-color-secondary-container)] hover:bg-[var(--md-sys-color-secondary-container)] text-white font-extrabold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      <span>الطلب جاهز على الكاونتر</span>
                    </button>
                  )}

                  {ticket.status === 'ready' && (
                    <button
                      type="button"
                      onClick={() => onUpdateTicketStatus(ticket.id, 'delivered')}
                      className="pos-touch-btn w-full min-h-[48px] flex items-center justify-center gap-2 rounded-full bg-[var(--md-sys-color-primary)] hover:bg-[var(--md-sys-color-primary)] text-white font-extrabold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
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
                      className="pos-touch-btn w-full min-h-[44px] flex items-center justify-center gap-2 rounded-full bg-[var(--md-sys-color-surface-container-lowest)] hover:bg-[var(--md-sys-color-surface-container)] text-[var(--md-sys-color-on-surface)] border border-[var(--md-sys-color-outline-variant)] font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-4 w-4 text-[var(--hesba-warn)] dark:text-[var(--hesba-warn)]" />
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
