import React from 'react';
import type { Currency, Dialect } from '../../../types';
import { formatCurrency as formatCurrencyUtil } from '../../../utils/formatters';
import { Card, CardContent } from '../../ui/card';

/**
 * شاشة إجماليات للقراءة فقط.
 * SECURITY (audit T5): هذا المكوّن لا يحسب أي رقم مالي. كل القيم تأتي
 * محسوبة من الأعلى كـ props (`subtotal`, `discountAmount`, `taxAmount`,
 * `serviceChargeAmount`, `deliveryFeeAmount`, `grandTotal`).
 * واجبه الوحيد تنسيق العرض وإظهار السطر الأهم (الإجمالي النهائي).
 */
export interface TotalsPanelProps {
  subtotal?: number;
  discountAmount?: number;
  taxAmount?: number;
  serviceChargeAmount?: number;
  deliveryFeeAmount?: number;
  grandTotal: number;
  currency?: Currency;
  dialect?: Dialect;
  formatMoney?: (amount: number) => string;
  showSubtotal?: boolean;
  showDiscount?: boolean;
  showTax?: boolean;
  showServiceCharge?: boolean;
  showDeliveryFee?: boolean;
  labels?: {
    subtotal?: string;
    discount?: string;
    tax?: string;
    serviceCharge?: string;
    deliveryFee?: string;
    grandTotal?: string;
  };
}

export const TotalsPanel: React.FC<TotalsPanelProps> = ({
  subtotal,
  discountAmount,
  taxAmount,
  serviceChargeAmount,
  deliveryFeeAmount,
  grandTotal,
  currency = 'EGP',
  dialect = 'ar',
  formatMoney,
  showSubtotal = true,
  showDiscount = true,
  showTax = true,
  showServiceCharge = true,
  showDeliveryFee = true,
  labels = {},
}) => {
  const fmt = (amount: number) =>
    formatMoney ? formatMoney(amount) : formatCurrencyUtil(amount, currency, dialect);

  const hasDiscount =
    showDiscount && typeof discountAmount === 'number' && discountAmount !== 0;
  const hasServiceCharge =
    showServiceCharge &&
    typeof serviceChargeAmount === 'number' &&
    serviceChargeAmount !== 0;
  const hasDeliveryFee =
    showDeliveryFee &&
    typeof deliveryFeeAmount === 'number' &&
    deliveryFeeAmount !== 0;

  return (
    <Card>
      <CardContent className="space-y-1 p-2">
        {showSubtotal && typeof subtotal === 'number' ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>{labels.subtotal ?? 'الإجمالي قبل الخصم والضريبة'}</span>
            <span className="tabular-nums">{fmt(subtotal)}</span>
          </div>
        ) : null}

        {hasDiscount ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>{labels.discount ?? 'الخصم'}</span>
            <span className="tabular-nums">‏−{fmt(discountAmount ?? 0)}</span>
          </div>
        ) : null}

        {showTax && typeof taxAmount === 'number' ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>{labels.tax ?? 'الضريبة'}</span>
            <span className="tabular-nums">{fmt(taxAmount)}</span>
          </div>
        ) : null}

        {hasServiceCharge ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>{labels.serviceCharge ?? 'رسوم الخدمة'}</span>
            <span className="tabular-nums">{fmt(serviceChargeAmount ?? 0)}</span>
          </div>
        ) : null}

        {hasDeliveryFee ? (
          <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
            <span>{labels.deliveryFee ?? 'رسوم التوصيل'}</span>
            <span className="tabular-nums">{fmt(deliveryFeeAmount ?? 0)}</span>
          </div>
        ) : null}

        <div className="flex items-center justify-between gap-2 border-t pt-1.5">
          <span className="text-xs font-extrabold text-foreground">
            {labels.grandTotal ?? 'الإجمالي المستحق'}
          </span>
          <span
            key={grandTotal}
            className="text-base sm:text-lg font-extrabold tabular-nums text-primary inline-block animate-hesba-pop"
          >
            {fmt(grandTotal)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
};
