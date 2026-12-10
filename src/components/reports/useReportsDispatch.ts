// Alert email dispatch (5 flagged receipts to owner), extracted verbatim
// from ReportsView (Phase 7, step 50). Sending state lives in the hook;
// the flagged receipts and the email/log setters are injected from the
// parent under their original names.
import { useState } from 'react';
import { auth as firebaseAuth } from '../../utils/firebaseSync';
import { getCartItemUnitPrice } from '../../types/Invoice';
import type { Order } from '../../types';
import { resolveApiUrl } from '../../utils/lanClient';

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

      // SECURITY (audit M-09): this used to POST the branch's sales data to formsubmit.co, a
      // free third-party relay: customer/order details left the shop, the owner's mailbox was
      // never proven to be the destination, and the call was fire-and-forget so every failure
      // still showed "تم الإرسال بنجاح". Reports now go through the owner's own AgentMail
      // mailbox (same origin, owner-token gated); if that is not configured or the owner is not
      // signed in, nothing is sent and the operator is told the truth.
      const ownerToken =
        (await firebaseAuth.currentUser?.getIdToken().catch(() => '')) || '';
      if (!ownerToken) {
        throw new Error('OWNER_NOT_SIGNED_IN');
      }
      const textBody = Object.entries(payload)
        .filter(([key]) => !key.startsWith('_'))
        .map(([key, value]) => `${key}: ${value}`)
        .join('\n');
      const response = await fetch(resolveApiUrl('/api/agentmail/send'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ to: ownerEmail, subject, text: textBody }),
      });
      if (!response.ok) {
        throw new Error(`REPORT_MAIL_FAILED_${response.status}`);
      }
    } catch (err) {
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
          subject: `تعذر إرسال الـ 5 بونات إلى ${ownerEmail}`,
          reason:
            err instanceof Error && err.message === 'OWNER_NOT_SIGNED_IN'
              ? 'سجّل دخول المالك ببريد Firebase وفعّل AgentMail من الإعدادات ثم أعد المحاولة'
              : 'فشل إرسال البريد — راجع إعداد AgentMail في الخادم',
        },
        ...prev,
      ]);
      setIsSendingEmail(false);
      setEmailSentToast(
        `لم يتم إرسال البونات: إرسال البريد يحتاج تسجيل دخول المالك وتفعيل AgentMail (لا تُرسل بيانات المتجر لأي طرف ثالث).`
      );
      setTimeout(() => setEmailSentToast(null), 7000);
      return;
    }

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
