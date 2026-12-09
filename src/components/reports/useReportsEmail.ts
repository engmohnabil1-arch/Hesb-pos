// Owner email + alert thresholds state, extracted verbatim from ReportsView
// (Phase 7, step 49). The initial owner email comes from the parent prop.
import { useState } from 'react';

export interface UseReportsEmailDeps {
  initialOwnerEmail: string;
}

export function useReportsEmail(deps: UseReportsEmailDeps) {
  const { initialOwnerEmail } = deps;

  // Owner Email & Alert Thresholds Configuration
  const [ownerEmail, setOwnerEmail] = useState<string>(() => {
    return localStorage.getItem('bunni_owner_alert_email') || initialOwnerEmail;
  });
  const [voidOrdersThreshold, setVoidOrdersThreshold] = useState<number>(5);
  const [discountPctThreshold, setDiscountPctThreshold] = useState<number>(10);
  const [showEmailPreviewModal, setShowEmailPreviewModal] = useState<boolean>(false);
  const [emailSentToast, setEmailSentToast] = useState<string | null>(null);
  const [copiedReport, setCopiedReport] = useState<boolean>(false);
  const [, setSentEmailLogs] = useState<
    { id: string; time: string; to: string; subject: string; reason: string }[]
  >([
    {
      id: 'em-1',
      time: 'اليوم - تلقائي',
      to: initialOwnerEmail,
      subject: 'تقرير المراقبة اللحظية لحركات الكاشير والخصومات',
      reason: 'مراقبة دورية مفعلة',
    },
  ]);

  const handleSaveEmail = (val: string) => {
    setOwnerEmail(val);
    localStorage.setItem('bunni_owner_alert_email', val);
  };
  return {
    ownerEmail, setOwnerEmail,
    voidOrdersThreshold, setVoidOrdersThreshold,
    discountPctThreshold, setDiscountPctThreshold,
    showEmailPreviewModal, setShowEmailPreviewModal,
    emailSentToast, setEmailSentToast,
    copiedReport, setCopiedReport,
    setSentEmailLogs,
    handleSaveEmail,
  };
}
