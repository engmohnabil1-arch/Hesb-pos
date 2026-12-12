import React from 'react';
import { PauseCircle, PlayCircle, Printer, Wallet } from 'lucide-react';
import { Button } from '../../ui/button';
import { cn } from '../../../lib/utils';

export interface PosActionBarProps {
  onHoldOrder?: () => void;
  onResumeOrders?: () => void;
  onPay?: () => void;
  onPrint?: () => void;
  holdDisabled?: boolean;
  resumeDisabled?: boolean;
  payDisabled?: boolean;
  printDisabled?: boolean;
  isPaying?: boolean;
  payLabel?: string;
  heldCount?: number;
  className?: string;
}

export const PosActionBar: React.FC<PosActionBarProps> = ({
  onHoldOrder,
  onResumeOrders,
  onPay,
  onPrint,
  holdDisabled,
  resumeDisabled,
  payDisabled,
  printDisabled,
  isPaying = false,
  payLabel = 'دفع',
  heldCount = 0,
  className,
}) => (
  <div
    className={cn(
      'grid grid-cols-2 gap-1.5 xl:grid-cols-4',
      className,
    )}
  >
    <Button
      type="button"
      variant="outline"
      className="pos-touch-target h-8 sm:h-9 gap-1 rounded-lg px-1.5 text-[11px] font-bold whitespace-normal leading-tight transition-transform duration-100 active:scale-[0.97] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-on-surface)] dark:bg-[#1A2533] dark:text-[#EDF5FA] dark:border-[#33465C] dark:hover:bg-[#243244] dark:hover:text-white disabled:opacity-60"
      onClick={onHoldOrder}
      disabled={holdDisabled || !onHoldOrder}
    >
      <PauseCircle className="h-3.5 w-3.5 shrink-0" />
      تعليق الطلب
    </Button>

    <Button
      type="button"
      variant="outline"
      className="pos-touch-target relative h-8 sm:h-9 gap-1 rounded-lg px-1.5 text-[11px] font-bold whitespace-normal leading-tight transition-transform duration-100 active:scale-[0.97] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-on-surface)] dark:bg-[#1A2533] dark:text-[#EDF5FA] dark:border-[#33465C] dark:hover:bg-[#243244] dark:hover:text-white disabled:opacity-60"
      onClick={onResumeOrders}
      disabled={resumeDisabled || !onResumeOrders}
    >
      <PlayCircle className="h-3.5 w-3.5 shrink-0" />
      الطلبات المعلّقة
      {heldCount > 0 ? (
        <span
          key={heldCount}
          className="absolute -top-1.5 end-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground animate-hesba-pop"
        >
          {heldCount}
        </span>
      ) : null}
    </Button>

    <Button
      type="button"
      variant="outline"
      className="pos-touch-target h-8 sm:h-9 gap-1 rounded-lg px-1.5 text-[11px] font-bold whitespace-normal leading-tight transition-transform duration-100 active:scale-[0.97] bg-[var(--md-sys-color-surface-container-low)] hover:bg-[var(--md-sys-color-surface-container)] border-[var(--md-sys-color-outline-variant)] text-[var(--md-sys-color-on-surface)] hover:text-[var(--md-sys-color-on-surface)] dark:bg-[#1A2533] dark:text-[#EDF5FA] dark:border-[#33465C] dark:hover:bg-[#243244] dark:hover:text-white disabled:opacity-60"
      onClick={onPrint}
      disabled={printDisabled || !onPrint}
    >
      <Printer className="h-3.5 w-3.5 shrink-0" />
      طباعة
    </Button>

    <Button
      type="button"
      className="pos-touch-target h-8 sm:h-9 gap-1 rounded-lg px-1.5 text-[11px] font-extrabold whitespace-normal leading-tight shadow-sm transition-transform duration-100 active:scale-[0.97]"
      onClick={onPay}
      disabled={payDisabled || isPaying || !onPay}
    >
      <Wallet className="h-3.5 w-3.5 shrink-0" />
      {isPaying ? 'جارٍ الدفع…' : payLabel}
    </Button>
  </div>
);
