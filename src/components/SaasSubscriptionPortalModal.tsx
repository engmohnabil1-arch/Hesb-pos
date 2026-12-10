import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Crown,
  LogIn,
  MessageCircle,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Wallet,
} from 'lucide-react';
import { BusinessActivityMode } from '../types';
import {
  ACTIVITY_LICENSE_CODES,
  DeviceLicenseState,
  getActivityArabicTitle,
  syncCloudActivationForDevice,
} from '../utils/licenseManager';
import {
  auth,
  isVerifiedOwnerUser,
  publishCloudLicenseForOwner,
  setCloudLicenseRevokedForOwner,
  signInWithGoogleCloud,
} from '../utils/firebaseSync';
import { ModalShell, StatusIndicator } from './ui/SaasPrimitives';
import { resolveApiUrl } from '../utils/lanClient';

interface SaasPlanDef {
  id: 'monthly_30' | 'quarterly_90' | 'annual_365' | 'lifetime';
  labelAr: string;
  days: number | null;
  priceEgp: number;
}

interface SaasOrderRow {
  id: string;
  deviceSerial: string;
  activityCode: string;
  customerName: string;
  phone?: string;
  planId: SaasPlanDef['id'];
  planLabel: string;
  amountEgp: number;
  gateway: string;
  status: 'pending_payment' | 'awaiting_verification' | 'paid' | 'failed';
  transferReference?: string;
  externalTransactionId?: string;
  signedToken?: string;
  createdAtIso: string;
}

interface SaasDeviceRow {
  deviceSerial: string;
  activityCode: string;
  customerName: string;
  planId: SaasPlanDef['id'];
  planLabel: string;
  status: 'active' | 'suspended';
  revoked: boolean;
  expiresAtIso: string | null;
  signedToken: string;
  updatedAtIso: string;
}

interface SaasSubscriptionPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  deviceSerial: string;
  businessType: BusinessActivityMode;
  storeName: string;
  onLicenseUpdated: (nextState: DeviceLicenseState) => void;
}

export const SaasSubscriptionPortalModal: React.FC<SaasSubscriptionPortalModalProps> = ({
  isOpen,
  onClose,
  deviceSerial,
  businessType,
  storeName,
  onLicenseUpdated,
}) => {
  const [portalTab, setPortalTab] = useState<'checkout' | 'owner_admin'>('checkout');
  const [plans, setPlans] = useState<SaasPlanDef[]>([
    { id: 'monthly_30', labelAr: 'الباقة الشهرية (30 يوم)', days: 30, priceEgp: 350 },
    { id: 'quarterly_90', labelAr: 'الباقة الربع سنوية (90 يوم)', days: 90, priceEgp: 900 },
    { id: 'annual_365', labelAr: 'الباقة السنوية الاحترافية (365 يوم)', days: 365, priceEgp: 2900 },
    { id: 'lifetime', labelAr: 'رخصة الملكية الدائمة (مدى الحياة)', days: null, priceEgp: 5900 },
  ]);
  const [gatewaysMeta, setGatewaysMeta] = useState({
    paymobConfigured: false,
    fawryConfigured: false,
    instapayWalletNumber: '01151586158',
    vodafoneCashNumber: '01018657101',
  });

  const [selectedPlanId, setSelectedPlanId] = useState<SaasPlanDef['id']>('annual_365');
  const [gateway, setGateway] = useState<'instapay' | 'vodafone_cash' | 'paymob' | 'fawry'>(
    'instapay'
  );
  const [customerName, setCustomerName] = useState<string>(storeName || '');
  const [phone, setPhone] = useState<string>('');
  const [transferRef, setTransferRef] = useState<string>('');
  const [copiedWallet, setCopiedWallet] = useState<boolean>(false);
  const [createdOrder, setCreatedOrder] = useState<SaasOrderRow | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string>('');
  const [fawryRef, setFawryRef] = useState<string>('');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);

  // Owner Admin Console state
  const [adminOrders, setAdminOrders] = useState<SaasOrderRow[]>([]);
  const [adminDevices, setAdminDevices] = useState<SaasDeviceRow[]>([]);
  const [adminError, setAdminError] = useState<string>('');
  const [adminNeedsAuth, setAdminNeedsAuth] = useState<boolean>(false);
  const [adminBusy, setAdminBusy] = useState<boolean>(false);
  const [signingKeyReady, setSigningKeyReady] = useState<boolean>(false);

  const availableGateways: Array<{
    id: 'instapay' | 'vodafone_cash' | 'paymob' | 'fawry';
    label: string;
    hint: string;
  }> = [
    { id: 'instapay', label: 'InstaPay إنستا باي', hint: 'تحويل فوري بدون رسوم إضافية' },
    { id: 'vodafone_cash', label: 'فودافون كاش', hint: 'تحويل مباشر للمحفظة الرسمية' },
    ...(gatewaysMeta.paymobConfigured
      ? [{ id: 'paymob' as const, label: 'Paymob فيزا/ميزة', hint: 'بطاقة بنكية' }]
      : []),
    ...(gatewaysMeta.fawryConfigured
      ? [{ id: 'fawry' as const, label: 'Fawry كود فوري', hint: 'دفع عبر كود فوري' }]
      : []),
  ];

  useEffect(() => {
    if (!isOpen) return;
    fetch(resolveApiUrl('/api/saas/plans'))
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && Array.isArray(d.plans)) setPlans(d.plans);
        if (d?.gateways) setGatewaysMeta(d.gateways);
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (
      (gateway === 'paymob' && !gatewaysMeta.paymobConfigured) ||
      (gateway === 'fawry' && !gatewaysMeta.fawryConfigured)
    ) {
      setGateway('instapay');
    }
  }, [gateway, gatewaysMeta.paymobConfigured, gatewaysMeta.fawryConfigured]);

  const loadOwnerAdmin = async () => {
    setAdminError('');
    setAdminNeedsAuth(false);
    setAdminBusy(true);
    try {
      const currentUser = auth.currentUser;
      const idToken = await currentUser?.getIdToken();
      if (!idToken || !isVerifiedOwnerUser(currentUser)) {
        setAdminNeedsAuth(true);
        setAdminError('يلزم تسجيل الدخول بحساب المالك المعتمد (Google) لعرض طلبات التحويل وإدارة الأجهزة.');
        return;
      }
      const resp = await fetch(resolveApiUrl('/api/saas/admin/overview'), {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setAdminError(data?.error || 'صلاحيات المالك مطلوبة.');
        return;
      }
      setSigningKeyReady(Boolean(data.signingKeyConfigured));
      setAdminOrders(data.orders || []);
      setAdminDevices(data.devices || []);
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'تعذر تحميل بيانات الاشتراكات.');
    } finally {
      setAdminBusy(false);
    }
  };

  const handleOwnerGoogleSignIn = async () => {
    setAdminBusy(true);
    setAdminError('');
    try {
      const user = await signInWithGoogleCloud();
      if (!isVerifiedOwnerUser(user)) {
        setAdminNeedsAuth(true);
        setAdminError('هذا الحساب ليس ضمن حسابات المالك المعتمدة.');
        return;
      }
      setAdminNeedsAuth(false);
      await loadOwnerAdmin();
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'تعذر إتمام تسجيل الدخول عبر Google.');
    } finally {
      setAdminBusy(false);
    }
  };

  useEffect(() => {
    if (isOpen && portalTab === 'owner_admin') {
      loadOwnerAdmin();
    }
  }, [isOpen, portalTab]);

  const handleCreateCheckout = async () => {
    setErrorMsg('');
    setStatusMsg('');
    setBusy(true);
    try {
      const activityCode = ACTIVITY_LICENSE_CODES[businessType] || 'RST';
      const resp = await fetch(resolveApiUrl('/api/saas/checkout'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deviceSerial,
          activityCode,
          customerName: customerName.trim() || storeName || 'عميل حِسبة',
          phone: phone.trim(),
          planId: selectedPlanId,
          gateway,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'تعذر بدء عملية الاشتراك.');
        return;
      }
      if (data.claimToken && typeof localStorage !== 'undefined') {
        try {
          localStorage.setItem(
            `hisba_saas_claim_token_${deviceSerial.trim().toUpperCase()}`,
            String(data.claimToken)
          );
        } catch {
          // ignore storage quota errors
        }
      }
      setCreatedOrder(data.order);
      setPaymentUrl(data.paymentUrl || '');
      setFawryRef(data.fawryReference || '');
      setStatusMsg(
        `تم إنشاء طلب الاشتراك رقم ${data.order.id} — أكمل التحويل ثم أدخل رقم المرجع لتسليمه للمالك.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'خطأ في الاتصال بالخادم.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitProof = async () => {
    if (!createdOrder) return;
    setErrorMsg('');
    setBusy(true);
    try {
      const resp = await fetch(resolveApiUrl('/api/saas/submit-transfer-proof'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: createdOrder.id,
          transferReference: transferRef.trim(),
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setErrorMsg(data?.error || 'تعذر تسجيل مرجع التحويل.');
        return;
      }
      setCreatedOrder(data.order);
      setStatusMsg(
        'تم تسجيل مرجع التحويل بنجاح. بمجرد اعتماد المالك للتحويل سيتم تفعيل الجهاز سحابياً أو بالضغط على «سحب حالة التفعيل والتجديد الآن».'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إرسال مرجع التحويل.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckAndActivateNow = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await syncCloudActivationForDevice(deviceSerial, businessType);
      if (res.state) {
        onLicenseUpdated(res.state);
      }
      if (res.status === 'activated') {
        setStatusMsg(res.message || 'تم تفعيل وتجديد الترخيص بنجاح!');
      } else {
        setErrorMsg(res.message || 'الطلب لا يزال بانتظار اعتماد التحويل من المالك.');
      }
    } finally {
      setBusy(false);
    }
  };

  const mirrorActivationToFirestore = async (
    dev: SaasDeviceRow | undefined,
    phoneNum?: string
  ) => {
    const user = auth.currentUser;
    if (!dev || !user || !isVerifiedOwnerUser(user) || !dev.signedToken) return;
    try {
      await publishCloudLicenseForOwner({
        user,
        deviceSerial: dev.deviceSerial,
        activityCode: dev.activityCode,
        signedToken: dev.signedToken,
        customerName: dev.customerName,
        customerPhone: phoneNum || 'غير مسجل',
        expiresAt: dev.expiresAtIso || 'LIFETIME',
      });
    } catch {
      // Non-blocking fallback when Firestore rules/offline unavailable
    }
  };

  const mirrorRevocationToFirestore = async (targetSerial: string, revoked: boolean) => {
    const user = auth.currentUser;
    if (!user || !isVerifiedOwnerUser(user)) return;
    try {
      await setCloudLicenseRevokedForOwner({
        user,
        deviceSerial: targetSerial,
        revoked,
      });
    } catch {
      // Non-blocking fallback
    }
  };

  const handleAdminApprove = async (orderId: string) => {
    setAdminBusy(true);
    setAdminError('');
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const resp = await fetch(resolveApiUrl('/api/saas/admin/approve-payment'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ orderId }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setAdminError(data?.error || 'تعذر اعتماد التحويل وتوقيع HSB2.');
      } else {
        await mirrorActivationToFirestore(data.device, data.order?.phone);
        await loadOwnerAdmin();
        if (data.device?.deviceSerial === deviceSerial) {
          const syncRes = await syncCloudActivationForDevice(deviceSerial, businessType);
          if (syncRes.state) onLicenseUpdated(syncRes.state);
        }
      }
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminToggleDevice = async (
    targetSerial: string,
    action: 'suspend' | 'reactivate'
  ) => {
    setAdminBusy(true);
    setAdminError('');
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const resp = await fetch(resolveApiUrl('/api/saas/admin/device-status'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ deviceSerial: targetSerial, action }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setAdminError(data?.error || 'تعذر تحديث حالة الجهاز.');
      } else {
        await mirrorRevocationToFirestore(targetSerial, action === 'suspend');
        await loadOwnerAdmin();
        if (targetSerial === deviceSerial) {
          const syncRes = await syncCloudActivationForDevice(deviceSerial, businessType);
          if (syncRes.state) onLicenseUpdated(syncRes.state);
        }
      }
    } finally {
      setAdminBusy(false);
    }
  };

  const handleAdminRenew = async (targetSerial: string, planId: SaasPlanDef['id']) => {
    setAdminBusy(true);
    setAdminError('');
    try {
      const idToken = await auth.currentUser?.getIdToken();
      const resp = await fetch(resolveApiUrl('/api/saas/admin/renew-device'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ deviceSerial: targetSerial, planId }),
      });
      const data = await resp.json();
      if (!resp.ok || !data?.ok) {
        setAdminError(data?.error || 'تعذر تجديد الاشتراك.');
      } else {
        await mirrorActivationToFirestore(data.device);
        await loadOwnerAdmin();
        if (targetSerial === deviceSerial) {
          const syncRes = await syncCloudActivationForDevice(deviceSerial, businessType);
          if (syncRes.state) onLicenseUpdated(syncRes.state);
        }
      }
    } finally {
      setAdminBusy(false);
    }
  };

  const activeWalletNumber =
    gateway === 'instapay'
      ? gatewaysMeta.instapayWalletNumber
      : gatewaysMeta.vodafoneCashNumber;

  const handleCopyWallet = () => {
    try {
      navigator.clipboard.writeText(activeWalletNumber);
      setCopiedWallet(true);
      setTimeout(() => setCopiedWallet(false), 2000);
    } catch {}
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      title="بوابة الاشتراكات وتجديد التراخيص (HSB2)"
      subtitle={`سيريال الجهاز: ${deviceSerial} · القطاع: ${getActivityArabicTitle(businessType)}`}
      icon={<Crown className="h-5 w-5" />}
      maxWidthClass="max-w-4xl"
    >
      <div className="space-y-4" dir="rtl">
        <div className="md3-segmented w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setPortalTab('checkout')}
            className={`px-4 py-2 text-xs ${portalTab === 'checkout' ? 'is-active' : ''}`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>طلب اشتراك وتجديد الترخيص</span>
          </button>
          <button
            type="button"
            onClick={() => setPortalTab('owner_admin')}
            className={`px-4 py-2 text-xs ${portalTab === 'owner_admin' ? 'is-active' : ''}`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>لوحة المالك (اعتماد التحويلات وإدارة الأجهزة)</span>
          </button>
        </div>

        {portalTab === 'checkout' && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {plans.map((p) => {
                const active = selectedPlanId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(p.id);
                      setCreatedOrder(null);
                      setPaymentUrl('');
                      setFawryRef('');
                      setStatusMsg('');
                      setErrorMsg('');
                    }}
                    className={`rounded-2xl border p-4 text-right transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--md-sys-color-primary-container)] border-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary-container)]'
                        : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{p.labelAr}</div>
                    <div className="text-xl font-mono font-black mt-2 tabular-nums">
                      {p.priceEgp} <span className="text-xs font-sans">ج.م</span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="اسم النشاط / المنشأة..."
                className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-bold"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="رقم الموبايل للتأكيد (010...)"
                className="h-10 rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 text-xs font-mono font-bold"
              />
            </div>

            {!gatewaysMeta.paymobConfigured && !gatewaysMeta.fawryConfigured && (
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] px-3.5 py-2.5 text-[11px] font-semibold text-[var(--md-sys-color-on-surface-variant)]">
                طرق الدفع النشطة حالياً هي التحويل المباشر المعتمد عبر <strong>InstaPay</strong> أو{' '}
                <strong>فودافون كاش</strong> (لا توجد بوابات فيزا/بطاقات بنكية مربوطة حالياً). فور اعتماد المالك للتحويل يتم توقيع وتفعيل الترخيص تلقائياً على هذا الجهاز.
              </div>
            )}

            <div
              className={`grid gap-2 ${
                availableGateways.length <= 2
                  ? 'grid-cols-1 sm:grid-cols-2'
                  : 'grid-cols-2 sm:grid-cols-4'
              }`}
            >
              {availableGateways.map((gw) => (
                <button
                  key={gw.id}
                  type="button"
                  onClick={() => {
                    setGateway(gw.id);
                    setCreatedOrder(null);
                    setPaymentUrl('');
                    setFawryRef('');
                    setStatusMsg('');
                    setErrorMsg('');
                  }}
                  className={`p-3 rounded-2xl border text-xs font-bold text-right cursor-pointer ${
                    gateway === gw.id
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-[var(--md-sys-color-surface-container-low)] border-[var(--md-sys-color-outline-variant)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5 shrink-0" />
                    <span>{gw.label}</span>
                  </div>
                  <div className="text-[10px] opacity-85 mt-1">{gw.hint}</div>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleCreateCheckout}
                className="h-11 px-5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <CreditCard className="h-4 w-4" />
                <span>{busy ? 'جاري التنفيذ...' : 'إنشاء طلب الاشتراك الآن'}</span>
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleCheckAndActivateNow}
                className="h-11 px-5 rounded-full border border-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-xs font-extrabold flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="h-4 w-4" />
                <span>سحب حالة التفعيل والتجديد الآن</span>
              </button>
            </div>

            {errorMsg && (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 p-3 text-xs font-bold text-rose-800 dark:text-rose-200">
                {errorMsg}
              </div>
            )}

            {statusMsg && (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 p-3 text-xs font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{statusMsg}</span>
              </div>
            )}

            {createdOrder && (
              <div className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between font-extrabold">
                  <span>تفاصيل طلب الاشتراك: {createdOrder.id}</span>
                  <StatusIndicator
                    tone={createdOrder.status === 'paid' ? 'success' : 'warning'}
                    label={
                      createdOrder.status === 'paid'
                        ? 'معتمد ومفعل'
                        : createdOrder.status === 'awaiting_verification'
                        ? 'بانتظار مراجعة المالك'
                        : 'بانتظار التحويل'
                    }
                  />
                </div>

                {paymentUrl && (
                  <a
                    href={paymentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-emerald-600 text-white font-bold"
                  >
                    <span>فتح صفحة الدفع الآمن (Paymob)</span>
                  </a>
                )}

                {fawryRef && (
                  <div className="p-3 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] font-mono font-bold">
                    كود الدفع عبر فوري (PayAtFawry): {fawryRef}
                  </div>
                )}

                {(gateway === 'instapay' || gateway === 'vodafone_cash') && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--md-sys-color-surface-container-lowest)] border border-[var(--md-sys-color-outline-variant)] p-3">
                      <div className="font-semibold">
                        حوّل مبلغ{' '}
                        <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                          {createdOrder.amountEgp} ج.م
                        </strong>{' '}
                        على الرقم المعتمد:{' '}
                        <strong className="font-mono text-sm" dir="ltr">
                          {activeWalletNumber}
                        </strong>
                      </div>
                      <button
                        type="button"
                        onClick={handleCopyWallet}
                        className="h-8 px-3 rounded-full border border-[var(--md-sys-color-outline-variant)] font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-[var(--md-sys-color-surface-container)]"
                      >
                        <Copy className="h-3 w-3" />
                        <span>{copiedWallet ? 'تم النسخ' : 'نسخ الرقم'}</span>
                      </button>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={transferRef}
                        onChange={(e) => setTransferRef(e.target.value)}
                        placeholder="أدخل رقم المرجع / رقم الهاتف المحول منه..."
                        className="flex-1 h-10 rounded-xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-lowest)] px-3 text-xs font-mono"
                      />
                      <button
                        type="button"
                        disabled={busy || transferRef.trim().length < 4}
                        onClick={handleSubmitProof}
                        className="h-10 px-4 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer disabled:opacity-50"
                      >
                        تأكيد مرجع التحويل
                      </button>
                      <a
                        href={`https://wa.me/201151586158?text=${encodeURIComponent(
                          `السلام عليكم، قمت بتحويل اشتراك حِسبة POS\nرقم الطلب: ${createdOrder.id}\nسيريال الجهاز: ${createdOrder.deviceSerial}\nالباقة: ${createdOrder.planLabel} (${createdOrder.amountEgp} ج.م)\nطريقة التحويل: ${gateway}\nمرجع التحويل: ${transferRef.trim() || 'مرفق صورة التحويل'}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="h-10 px-4 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        <span>إرسال الإيصال واتساب</span>
                      </a>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {portalTab === 'owner_admin' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-bold">
                حالة مفتاح التوقيع Ed25519 على الخادم:{' '}
                <StatusIndicator
                  tone={signingKeyReady ? 'success' : 'danger'}
                  label={signingKeyReady ? 'جاهز للتوقيع التلقائي HSB2' : 'مفتاح التوقيع غير مهيأ'}
                />
              </div>
              <div className="flex items-center gap-2">
                {adminNeedsAuth && (
                  <button
                    type="button"
                    disabled={adminBusy}
                    onClick={handleOwnerGoogleSignIn}
                    className="h-9 px-3.5 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="h-3.5 w-3.5" />
                    <span>تسجيل دخول المالك (Google)</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={adminBusy}
                  onClick={loadOwnerAdmin}
                  className="h-9 px-3.5 rounded-full border border-[var(--md-sys-color-outline-variant)] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${adminBusy ? 'animate-spin' : ''}`} />
                  <span>تحديث القائمة</span>
                </button>
              </div>
            </div>

            {adminError && (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 p-3 text-xs font-bold text-rose-800 dark:text-rose-200">
                {adminError}
              </div>
            )}

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold">طلبات الدفع والتحويلات بانتظار الاعتماد ({adminOrders.length})</h4>
              <div className="space-y-2 max-h-52 overflow-y-auto">
                {adminOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold">
                        {ord.customerName} · <span className="font-mono">{ord.deviceSerial}</span>
                      </div>
                      <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                        {ord.planLabel} · {ord.amountEgp} ج.م ·{' '}
                        {ord.gateway === 'instapay'
                          ? 'إنستا باي'
                          : ord.gateway === 'vodafone_cash'
                          ? 'فودافون كاش'
                          : ord.gateway}
                        {ord.transferReference ? ` · مرجع: ${ord.transferReference}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusIndicator
                        tone={ord.status === 'paid' ? 'success' : 'warning'}
                        label={
                          ord.status === 'paid'
                            ? 'معتمد ومفعل'
                            : ord.status === 'awaiting_verification'
                            ? 'بانتظار مراجعة المالك'
                            : ord.status === 'failed'
                            ? 'فشل / مرفوض'
                            : 'بانتظار التحويل'
                        }
                      />
                      {ord.status !== 'paid' && (
                        <button
                          type="button"
                          disabled={adminBusy}
                          onClick={() => handleAdminApprove(ord.id)}
                          className="h-8 px-3 rounded-full bg-emerald-600 text-white font-bold cursor-pointer"
                        >
                          اعتماد وتوقيع HSB2
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-extrabold">الأجهزة المفعلة والموقوفة ({adminDevices.length})</h4>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {adminDevices.map((dev) => (
                  <div
                    key={dev.deviceSerial}
                    className="rounded-2xl border border-[var(--md-sys-color-outline-variant)] bg-[var(--md-sys-color-surface-container-low)] p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <Smartphone className="h-4 w-4 text-[var(--md-sys-color-primary)]" />
                      <div>
                        <div className="font-bold font-mono">
                          {dev.deviceSerial} ({dev.activityCode})
                        </div>
                        <div className="text-[11px] text-[var(--md-sys-color-on-surface-variant)]">
                          {dev.customerName} · {dev.planLabel} · انتهاء:{' '}
                          {dev.expiresAtIso || 'مدى الحياة'}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <StatusIndicator
                        tone={dev.status === 'active' && !dev.revoked ? 'success' : 'danger'}
                        label={dev.status === 'active' && !dev.revoked ? 'نشط' : 'معلق'}
                      />
                      <button
                        type="button"
                        disabled={adminBusy}
                        onClick={() => handleAdminRenew(dev.deviceSerial, 'annual_365')}
                        className="h-8 px-3 rounded-full bg-[var(--md-sys-color-primary)] text-[var(--md-sys-color-on-primary)] font-bold cursor-pointer"
                      >
                        تجديد سنة
                      </button>
                      {dev.status === 'active' && !dev.revoked ? (
                        <button
                          type="button"
                          disabled={adminBusy}
                          onClick={() => handleAdminToggleDevice(dev.deviceSerial, 'suspend')}
                          className="h-8 px-3 rounded-full bg-rose-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <PauseCircle className="h-3.5 w-3.5" />
                          <span>تعليق</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={adminBusy}
                          onClick={() => handleAdminToggleDevice(dev.deviceSerial, 'reactivate')}
                          className="h-8 px-3 rounded-full bg-emerald-600 text-white font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <PlayCircle className="h-3.5 w-3.5" />
                          <span>إعادة تفعيل</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
};
