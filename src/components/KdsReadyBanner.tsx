// Live KDS “order ready” banner (extracted verbatim from App.tsx, Phase 7 step 29).
// Pure presentational: the ticket + delivered/dismiss callbacks stay owned by App;
// the null case renders nothing, exactly like the old inline conditional.
import React from 'react';
import { BellRing, CheckCircle2, X } from 'lucide-react';
import type { KdsTicket } from '../types';

export function KdsReadyBanner({
  ticket,
  onDelivered,
  onDismiss,
}: {
  ticket: KdsTicket | null;
  onDelivered: (ticketId: string) => void;
  onDismiss: () => void;
}) {
  if (!ticket) return null;
  const kdsReadyBannerTicket = ticket;

  <div className="mb-4 rounded-2xl border border-emerald-200 dark:border-emerald-800/60 bg-[var(--md-sys-color-surface-container-lowest)] p-3.5 shadow-sm flex flex-wrap items-center justify-between gap-3">
    <div className="flex items-center gap-3">
      <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
        <BellRing className="h-4 w-4" />
      </div>
      <div>
        <div className="text-xs sm:text-sm font-extrabold text-[var(--md-sys-color-on-surface)]">
          طلب جاهز للاستلام: {kdsReadyBannerTicket.customerName || `طلب رقم ${kdsReadyBannerTicket.orderNumber.replace(/^#/, '')}`}
        </div>
        <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 mt-0.5">
          الأصناف: {kdsReadyBannerTicket.items.map((it) => `${it.quantity}× ${it.name}`).join(' ، ')}
        </div>
      </div>
    </div>

    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          onDelivered(kdsReadyBannerTicket.id);
          onDismiss();
        }}
        className="px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
      >
        <CheckCircle2 className="h-4 w-4" />
        <span>تم التسليم للعميل</span>
      </button>
      <button
        type="button"
        onClick={() => onDismiss()}
        className="h-8 w-8 rounded-full bg-[var(--md-sys-color-surface-container)] border border-[var(--md-sys-color-outline-variant)] hover:bg-[var(--md-sys-color-surface-container-high)] text-[var(--md-sys-color-on-surface-variant)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        title="إخفاء التنبيه"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  </div>
}
