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
      'grid grid-cols-2 gap-1.5 sm:grid-cols-4',
      className,
    )}
  >
    <Button
      type="button"
      variant="outline"
      className="h-11 px-2 text-[13px] whitespace-normal leading-tight"
      onClick={onHoldOrder}
      disabled={holdDisabled || !onHoldOrder}
    >
      <PauseCircle className="h-4 w-4 shrink-0" />
      تعليق الطلب
    </Button>

    <Button
      type="button"
      variant="outline"
      className="relative h-11 px-2 text-[13px] whitespace-normal leading-tight"
      onClick={onResumeOrders}
      disabled={resumeDisabled || !onResumeOrders}
    >
      <PlayCircle className="h-4 w-4 shrink-0" />
      الطلبات المعلّقة
      {heldCount > 0 ? (
        <span className="absolute -top-1.5 end-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground">
          {heldCount}
        </span>
      ) : null}
    </Button>

    <Button
      type="button"
      variant="outline"
      className="h-11 px-2 text-[13px] whitespace-normal leading-tight"
      onClick={onPrint}
      disabled={printDisabled || !onPrint}
    >
      <Printer className="h-4 w-4 shrink-0" />
      طباعة
    </Button>

    <Button
      type="button"
      className="h-11 rounded-xl px-2 text-[13px] font-extrabold whitespace-normal leading-tight shadow-sm"
      onClick={onPay}
      disabled={payDisabled || isPaying || !onPay}
    >
      <Wallet className="h-4 w-4 shrink-0" />
      {isPaying ? 'جارٍ الدفع…' : payLabel}
    </Button>
  </div>
);
