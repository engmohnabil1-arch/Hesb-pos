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
      'grid grid-cols-2 gap-2 sm:grid-cols-4',
      className,
    )}
  >
    <Button
      type="button"
      variant="outline"
      className="h-14 text-base"
      onClick={onHoldOrder}
      disabled={holdDisabled || !onHoldOrder}
    >
      <PauseCircle className="h-5 w-5" />
      تعليق الطلب
    </Button>

    <Button
      type="button"
      variant="outline"
      className="relative h-14 text-base"
      onClick={onResumeOrders}
      disabled={resumeDisabled || !onResumeOrders}
    >
      <PlayCircle className="h-5 w-5" />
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
      className="h-14 text-base"
      onClick={onPrint}
      disabled={printDisabled || !onPrint}
    >
      <Printer className="h-5 w-5" />
      طباعة
    </Button>

    <Button
      type="button"
      className="h-14 rounded-xl text-base font-extrabold shadow-sm"
      onClick={onPay}
      disabled={payDisabled || isPaying || !onPay}
    >
      <Wallet className="h-5 w-5" />
      {isPaying ? 'جارٍ الدفع…' : payLabel}
    </Button>
  </div>
);
