// Alert email dispatch (5 flagged receipts to owner), extracted verbatim
// from ReportsView (Phase 7, step 50). Sending state lives in the hook;
// the flagged receipts and the email/log setters are injected from the
// parent under their original names.
import { useState } from 'react';
import { getCartItemUnitPrice } from '../../types/Invoice';
import type { Order } from '../../types';

export interface UseReportsDispatchDeps {
  flaggedReceipts: Order[];
  activeBranch: { name: string } | undefined;
  ownerEmail: string;
  setSentEmailLogs: (updater: (prev: { id: string; time: string; to: string; subject: string; reason: string }[]) => { id: string; time: string; to: string; subject: string; reason: string }[]) => void;
  setEmailSentToast: (v: string | null) => void;
}

export function useReportsDispatch(deps: UseReportsDispatchDeps) {
  const { flaggedReceipts, activeBranch, ownerEmail, setSentEmailLogs, setEmailSentToast } = deps;

  const [isSendingEmail, setIsSendingEmail] = useState<boolean>(false);

  const handleDispatchAlertEmail = async (isAutoTriggered: boolean = false) => {
    if (isSendingEmail) return;
    setIsSendingEmail(true);

    const subject = `5 بونات (${activeBranch?.name || 'المطعم والكافيه'}) — ${new Date().toLocaleTimeString(
      'ar-EG',
      {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }
    )}`;

    try {
      const payload: Record<string, string> = {
        _subject: subject,
        _template: 'box',
        _captcha: 'false',
      };
      flaggedReceipts.forEach((bon, idx) => {
        const itemsSummary = bon.items
          .map(
            (i) =>
              `${i.quantity}× ${i.product.nameEg || i.product.nameAr} (${
                getCartItemUnitPrice(i) * i.quantity
              } ج.م)`
          )
          .join(' + ');
        payload[`بون رقم ${idx + 1} (#${bon.orderNumber})`] =
          `الوقت: ${bon.timestamp} | الكاشير: ${bon.cashierName} | الأصناف: ${itemsSummary} | الإجمالي: ${bon.total} ج.م | السبب: ${
            bon.refundReason || 'خصم'
          }`;
      });

      await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(ownerEmail)}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
      }).catch(() => {});
    } catch {}

    setSentEmailLogs((prev) => [
      {
        id: `em-${Date.now()}`,
        time: new Date().toLocaleTimeString('ar-EG', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        }),
        to: ownerEmail,
        subject: `إرسال الـ 5 بونات مباشرة إلى ${ownerEmail}`,
        reason: isAutoTriggered
          ? 'إرسال تلقائي فور وصول 5 بونات'
          : 'إرسال مباشر من داخل النظام',
      },
      ...prev,
    ]);

    setIsSendingEmail(false);
    setEmailSentToast(
      `تم إرسال البونات المحددة مباشرة في الخلفية إلى (${ownerEmail}) بنجاح!`
    );
    setTimeout(() => setEmailSentToast(null), 5000);
  };
  return { isSendingEmail, setIsSendingEmail, handleDispatchAlertEmail };
}
