import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowRight,
  Ban,
  CheckCircle2,
  CloudUpload,
  Download,
  FileCode,
  FileText,
  HardDrive,
  KeyRound,
  Layers,
  Loader2,
  Lock,
  LogOut,
  Monitor,
  PackageCheck,
  Power,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Upload,
} from 'lucide-react';
import { ALL_12_SECTORS_CATALOG } from '../data/sectorsCatalog';
import {
  auth,
  isVerifiedOwnerUser,
  listOwnerDeviceActivations,
  listOwnerIssuedLicenses,
  onAuthStateChanged,
  OWNER_ALLOWED_EMAIL,
  OwnerDeviceActivationRecord,
  OwnerIssuedLicenseRecord,
  publishCloudLicenseForOwner,
  setCloudLicenseRevokedForOwner,
  signInWithGoogleCloud,
  signOutCloud,
  User,
} from '../utils/firebaseSync';
import {
  getActivityArabicTitle,
  inspectSignedLicenseToken,
  InspectedSignedLicense,
} from '../utils/licenseManager';
import {
  downloadDirectDesktopLauncher,
  downloadDynamicApkPackageZip,
  downloadExternalPcTestKitZip,
  downloadPrivateAuthorityConsole,
  downloadStandaloneAppBundle,
  downloadStandaloneDeliveryAggregatorBridge,
  downloadStandaloneSalesPlaybook,
  downloadWindowsDesktopAppInstaller,
  fetchOwnerVaultStatus,
  type OwnerVaultBackendStatus,
} from '../utils/standaloneKeygenBuilder';

interface OwnerDistributionVaultProps {
  onExitVault?: () => void;
}

type VaultTab = 'packager' | 'cloud_licenses' | 'offline_authority';

export const OwnerDistributionVault: React.FC<OwnerDistributionVaultProps> = ({
  onExitVault,
}) => {
  const [authUser, setAuthUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>('');
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);

  const [activeTab, setActiveTab] = useState<VaultTab>('packager');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Tab 1: Customer Installer Packager State
  const [selectedSector, setSelectedSector] = useState<string>('restaurant_cafe');
  const [salonGender, setSalonGender] = useState<'men_barber' | 'women_salon'>('men_barber');
  const [selectedRole, setSelectedRole] = useState<'pos_only' | 'admin_only' | 'kds_only' | 'all'>('all');
  const [customStoreName, setCustomStoreName] = useState<string>('');
  const [cleanStart, setCleanStart] = useState<boolean>(true);
  const [embeddedHsb2Input, setEmbeddedHsb2Input] = useState<string>('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [vaultStatus, setVaultStatus] = useState<OwnerVaultBackendStatus | null>(null);
  const [isLoadingVaultStatus, setIsLoadingVaultStatus] = useState<boolean>(false);

  // Tab 2: Cloud Licensing & Kill Switch State
  const [tokenInput, setTokenInput] = useState<string>('');
  const [customerName, setCustomerName] = useState<string>('');
  const [customerPhone, setCustomerPhone] = useState<string>('');
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [licenses, setLicenses] = useState<OwnerIssuedLicenseRecord[]>([]);
  const [activations, setActivations] = useState<OwnerDeviceActivationRecord[]>([]);
  const [isLoadingLedger, setIsLoadingLedger] = useState<boolean>(false);
  const [ledgerSearch, setLedgerSearch] = useState<string>('');
  const [togglingSerial, setTogglingSerial] = useState<string | null>(null);
  const licFileRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 4200);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthReady(true);
      if (!user) {
        setAuthUser(null);
        return;
      }
      if (!isVerifiedOwnerUser(user)) {
        const attemptedEmail = user.email || 'حساب غير معروف';
        setAuthError(
          `تم رفض الوصول: الحساب (${attemptedEmail}) غير مخوّل. خزنة التوزيع والترخيص حصرية للبريد الرسمي للمالك (${OWNER_ALLOWED_EMAIL}).`
        );
        try {
          await signOutCloud();
        } catch {}
        setAuthUser(null);
        return;
      }
      setAuthError('');
      setAuthUser(user);
    });
    return () => unsub();
  }, []);

  const refreshCloudLedger = useCallback(async () => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) return;
    setIsLoadingLedger(true);
    try {
      const [licList, actList] = await Promise.all([
        listOwnerIssuedLicenses(authUser),
        listOwnerDeviceActivations(authUser),
      ]);
      setLicenses(licList);
      setActivations(actList);
    } catch (err) {
      showToast(
        'err',
        err instanceof Error ? err.message : 'تعذر تحميل سجل التراخيص من السحابة'
      );
    } finally {
      setIsLoadingLedger(false);
    }
  }, [authUser, showToast]);

  const refreshVaultBackendStatus = useCallback(async () => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) return;
    setIsLoadingVaultStatus(true);
    try {
      const idToken = await authUser.getIdToken();
      const status = await fetchOwnerVaultStatus(idToken);
      setVaultStatus(status);
    } catch {
      setVaultStatus(null);
    } finally {
      setIsLoadingVaultStatus(false);
    }
  }, [authUser]);

  useEffect(() => {
    if (authUser && isVerifiedOwnerUser(authUser)) {
      if (activeTab === 'cloud_licenses') {
        refreshCloudLedger();
      } else if (activeTab === 'packager') {
        refreshVaultBackendStatus();
      }
    }
  }, [authUser, activeTab, refreshCloudLedger, refreshVaultBackendStatus]);

  const handleOwnerSignIn = async () => {
    setAuthError('');
    setIsSigningIn(true);
    try {
      const user = await signInWithGoogleCloud();
      if (!isVerifiedOwnerUser(user)) {
        const attempted = user.email || 'غير معروف';
        await signOutCloud();
        setAuthUser(null);
        setAuthError(
          `مرفوض أمنياً: الحساب (${attempted}) غير مطابق لحساب المالك (${OWNER_ALLOWED_EMAIL}).`
        );
      } else {
        setAuthUser(user);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'تعذر إتمام تسجيل الدخول بحساب Google'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const selectedSectorMeta = useMemo(
    () =>
      ALL_12_SECTORS_CATALOG.find((s) => s.id === selectedSector) ||
      ALL_12_SECTORS_CATALOG[0],
    [selectedSector]
  );

  useEffect(() => {
    if (!selectedSectorMeta.hasKds && selectedRole === 'kds_only') {
      setSelectedRole('pos_only');
    }
  }, [selectedSectorMeta, selectedRole]);

  const inspectedEmbeddedToken: InspectedSignedLicense | null = useMemo(() => {
    if (!embeddedHsb2Input.trim()) return null;
    return inspectSignedLicenseToken(embeddedHsb2Input);
  }, [embeddedHsb2Input]);

  const inspectedToken: InspectedSignedLicense = useMemo(() => {
    if (!tokenInput.trim()) return { valid: false };
    return inspectSignedLicenseToken(tokenInput);
  }, [tokenInput]);

  useEffect(() => {
    if (inspectedToken.valid && inspectedToken.customerName && !customerName.trim()) {
      setCustomerName(inspectedToken.customerName);
    }
  }, [inspectedToken, customerName]);

  const handleUploadHesbalic = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setTokenInput(content);
      try {
        const parsed = JSON.parse(content) as { customerName?: string; phone?: string };
        if (parsed.customerName) setCustomerName(parsed.customerName);
        if (parsed.phone) setCustomerPhone(parsed.phone);
      } catch {}
    };
    reader.readAsText(f, 'UTF-8');
  };

  const handlePublishToCloud = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser || !isVerifiedOwnerUser(authUser)) return;
    if (!inspectedToken.valid || !inspectedToken.deviceSerial || !inspectedToken.activityCode || !inspectedToken.token) {
      showToast('err', inspectedToken.errorMessage || 'يرجى إدخال توكن HSB2 صحيح وموقّع أولاً.');
      return;
    }
    setIsPublishing(true);
    try {
      const res = await publishCloudLicenseForOwner({
        user: authUser,
        deviceSerial: inspectedToken.deviceSerial,
        activityCode: inspectedToken.activityCode,
        signedToken: inspectedToken.token,
        customerName: customerName.trim() || inspectedToken.customerName || 'عميل حِسبة',
        customerPhone: customerPhone.trim() || 'غير مسجل',
        expiresAt: inspectedToken.expiresAtCode || 'LIFETIME',
        licenseId: inspectedToken.licenseId,
      });
      showToast(
        'ok',
        `تم نشر التفعيل السحابي للجهاز (${res.deviceSerial}) بنجاح — يمكن للعميل الآن التفعيل بضغطة زر.`
      );
      setTokenInput('');
      setCustomerName('');
      setCustomerPhone('');
      await refreshCloudLedger();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'فشل نشر التفعيل في Firestore');
    } finally {
      setIsPublishing(false);
    }
  };

  const handleToggleRevoke = async (lic: OwnerIssuedLicenseRecord) => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) return;
    setTogglingSerial(lic.deviceSerial);
    try {
      await setCloudLicenseRevokedForOwner({
        user: authUser,
        deviceSerial: lic.deviceSerial,
        licenseId: lic.licenseId,
        revoked: !lic.revoked,
      });
      showToast(
        'ok',
        !lic.revoked
          ? `تم إيقاف الترخيص فوراً عن الجهاز ${lic.deviceSerial}`
          : `تمت إعادة تفعيل الترخيص للجهاز ${lic.deviceSerial}`
      );
      await refreshCloudLedger();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'تعذر تعديل حالة الترخيص');
    } finally {
      setTogglingSerial(null);
    }
  };

  const filteredLicenses = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return licenses;
    return licenses.filter(
      (l) =>
        l.deviceSerial.toLowerCase().includes(q) ||
        l.customerName.toLowerCase().includes(q) ||
        l.customerPhone.toLowerCase().includes(q) ||
        l.activityCode.toLowerCase().includes(q)
    );
  }, [licenses, ledgerSearch]);

  const activationStatusMap = useMemo(() => {
    const m = new Map<string, OwnerDeviceActivationRecord>();
    for (const a of activations) {
      m.set(a.deviceSerial, a);
    }
    return m;
  }, [activations]);

  const runPackagerAction = async (
    key: string,
    successMsg: string,
    fn: (idToken: string) => Promise<void> | void
  ) => {
    if (!authUser || !isVerifiedOwnerUser(authUser)) {
      showToast('err', 'يرجى تأكيد تسجيل الدخول بحساب المالك أولاً.');
      return;
    }
    setBusyAction(key);
    try {
      const idToken = await authUser.getIdToken(true);
      await fn(idToken);
      showToast('ok', successMsg);
      refreshVaultBackendStatus();
    } catch (err) {
      showToast(
        'err',
        err instanceof Error
          ? err.message
          : 'تعذر تجهيز الحزمة من الخزنة المحمية على الخادم.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  // ---------------- SECURITY GATE ----------------
  if (!authReady) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#050C0A] text-white flex items-center justify-center p-6"
      >
        <div className="flex items-center gap-3 text-sm font-bold text-emerald-300">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>جاري التحقق من هوية خزنة المالك...</span>
        </div>
      </div>
    );
  }

  if (!authUser || !isVerifiedOwnerUser(authUser)) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-[#050C0A] text-white flex items-center justify-center p-4 sm:p-6"
      >
        <div className="w-full max-w-md rounded-2xl bg-[#0B1714] border border-emerald-500/25 p-6 sm:p-8 shadow-2xl space-y-6">
          <div className="flex items-center gap-3.5">
            <div className="h-12 w-12 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
              <Lock className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-white">
                خزنة التوزيع والتراخيص الخاصة
              </h1>
              <p className="text-xs text-emerald-200/75 mt-0.5">
                وصول مقيد هندسياً لمالك المنظومة فقط
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/35 border border-white/10 p-4 text-xs leading-6 text-slate-300 space-y-2">
            <div className="flex items-center gap-2 text-amber-300 font-bold">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              <span>حماية مزدوجة (Zero-Public Exposure)</span>
            </div>
            <p>
              هذه البوابة السرية معزولة تماماً عن الموقع العام وعن نسخ العملاء. لا يمكن لأي زائر تحميل ملفات التشغيل أو الاطلاع على سجل التراخيص دون المصادقة الرسمية ببريد المالك المعتمد:
            </p>
            <div
              dir="ltr"
              className="font-mono text-[11px] font-bold text-emerald-300 bg-black/40 border border-emerald-500/20 rounded-lg px-3 py-2 text-center select-all"
            >
              {OWNER_ALLOWED_EMAIL}
            </div>
          </div>

          {authError && (
            <div className="rounded-xl bg-rose-950/70 border border-rose-500/40 p-3.5 text-xs font-bold text-rose-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={handleOwnerSignIn}
              className="w-full h-12 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#050C0A] font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              <span>دخول المالك الموثق عبر Google</span>
            </button>

            {onExitVault && (
              <button
                type="button"
                onClick={onExitVault}
                className="w-full h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>العودة للموقع العام</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------------- AUTHENTICATED OWNER CONSOLE ----------------
  return (
    <div dir="rtl" className="min-h-screen bg-[#F4F7F6] text-slate-900 flex flex-col">
      {/* Authoritative Dark Obsidian Top Header */}
      <header className="bg-[#050C0A] text-white border-b border-emerald-500/25 sticky top-0 z-40">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-extrabold text-white flex items-center gap-2">
                <span>خزنة المالك للتوزيع والتراخيص — حِسبة</span>
                <span className="font-mono text-[10px] font-bold text-amber-300 border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 rounded">
                  OWNER VAULT
                </span>
              </div>
              <div className="text-[11px] text-emerald-200/80 font-mono" dir="ltr">
                {authUser.email}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onExitVault && (
              <button
                type="button"
                onClick={onExitVault}
                className="h-9 px-3.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRight className="h-3.5 w-3.5" />
                <span>واجهة العرض</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => signOutCloud()}
              className="h-9 px-3.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs font-bold text-rose-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>قفل الخزنة والخروج</span>
            </button>
          </div>
        </div>

        {/* Vault Tabs */}
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 flex flex-wrap gap-1.5 pb-2.5">
          {[
            { id: 'packager' as VaultTab, label: '١. بناء وتصدير حزم العملاء (١٢ قطاع)', icon: Layers },
            { id: 'cloud_licenses' as VaultTab, label: '٢. نشر وإدارة التراخيص السحابية (Kill Switch)', icon: CloudUpload },
            { id: 'offline_authority' as VaultTab, label: '٣. سلطة التوقيع المحلية المعزولة (CLI)', icon: Terminal },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-emerald-500 text-[#050C0A]'
                    : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <tab.icon className="h-3.5 w-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] w-full px-4 sm:px-6 py-6 sm:py-8 flex-1 space-y-6">
        {toast && (
          <div
            role="status"
            className={`rounded-xl px-4 py-3 border text-xs sm:text-sm font-bold flex items-center gap-2 ${
              toast.type === 'ok'
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            {toast.type === 'ok' ? (
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {/* TAB 1: PACKAGER */}
        {activeTab === 'packager' && (
          <div className="grid lg:grid-cols-[1.15fr_0.85fr] gap-6 items-start">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
              <div className="border-b border-slate-200 pb-4 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    بناء وتنزيل نسخ التشغيل الأوفلاين (معزولة ١٠٠٪ عن الموقع)
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-5">
                    تُبنى هذه الملفات لحظياً عبر خادم الخزنة المحمي (<code className="font-mono">/api/vault/core-bundle</code>) بتحقق فوري من توكن Google الخاص بك. لا يحتوي الموقع العام على أي جزء من منظومة التشغيل.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-[11px] font-bold">
                  {isLoadingVaultStatus ? (
                    <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 inline-flex items-center gap-1.5">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      فحص الخادم...
                    </span>
                  ) : vaultStatus?.coreBundleReady ? (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      Core Ready ({Math.round(vaultStatus.coreBundleSizeBytes / 1024)} KB)
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 inline-flex items-center gap-1.5">
                      <HardDrive className="h-3.5 w-3.5" />
                      سيتم البناء التلقائي عند أول تحميل
                    </span>
                  )}
                </div>
              </div>

              {/* 12 Sectors Selector */}
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-800">
                  ١. حدد النشاط التجاري (القطاع):
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {ALL_12_SECTORS_CATALOG.map((sec) => {
                    const sel = selectedSector === sec.id;
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setSelectedSector(sec.id)}
                        className={`p-3 rounded-xl border text-right transition-colors cursor-pointer ${
                          sel
                            ? 'bg-[#050C0A] text-white border-[#050C0A]'
                            : 'bg-slate-50 hover:bg-white text-slate-800 border-slate-200'
                        }`}
                      >
                        <div
                          className={`text-[10.5px] font-mono font-bold tabular-nums ${
                            sel ? 'text-emerald-400' : 'text-slate-500'
                          }`}
                        >
                          {sec.code}
                        </div>
                        <div className="text-xs font-bold mt-0.5 truncate">
                          {sec.labelAr}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedSector === 'beauty_salon' && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    فصل نسخة الصالون (100% معزول):
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSalonGender('men_barber')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        salonGender === 'men_barber'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      صالون حلاقة رجالي
                    </button>
                    <button
                      type="button"
                      onClick={() => setSalonGender('women_salon')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        salonGender === 'women_salon'
                          ? 'bg-slate-900 text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      كوافير وبيوتي سنتر حريمي
                    </button>
                  </div>
                </div>
              )}

              {/* Station Role + Options */}
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="vault-role" className="block text-xs font-bold text-slate-800">
                    ٢. دور الشاشة الافتراضي:
                  </label>
                  <select
                    id="vault-role"
                    value={selectedRole}
                    onChange={(e) =>
                      setSelectedRole(
                        e.target.value as 'pos_only' | 'admin_only' | 'kds_only' | 'all'
                      )
                    }
                    className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-900"
                  >
                    <option value="all">المنظومة الكاملة (كاشير + إدارة)</option>
                    <option value="pos_only">شاشة الكاشير فقط (POS Locked)</option>
                    <option value="admin_only">شاشة الإدارة والمالك فقط (Admin)</option>
                    {selectedSectorMeta.hasKds && (
                      <option value="kds_only">
                        {selectedSectorMeta.kdsLabelAr || 'شاشة المطبخ (KDS)'}
                      </option>
                    )}
                  </select>
                </div>

                <div className="space-y-2">
                  <label htmlFor="vault-store-name" className="block text-xs font-bold text-slate-800">
                    ٣. اسم المنشأة على البون والأيقونة (اختياري):
                  </label>
                  <input
                    id="vault-store-name"
                    type="text"
                    value={customStoreName}
                    onChange={(e) => setCustomStoreName(e.target.value)}
                    placeholder="مثال: مطعم البركة — فرع المهندسين"
                    className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-bold text-slate-800 cursor-pointer bg-slate-50 border border-slate-200 rounded-xl p-3">
                <input
                  type="checkbox"
                  checked={cleanStart}
                  onChange={(e) => setCleanStart(e.target.checked)}
                  className="h-4 w-4 accent-emerald-600"
                />
                <span>
                  بداية نظيفة (Clean-Start): تسليم نسخة خالية من بيانات التجربة ليبدأ العميل إدخال أصنافه مباشرة
                </span>
              </label>

              {/* Optional Pre-embedded Signed HSB2 License */}
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
                <label
                  htmlFor="vault-embed-hsb2"
                  className="block text-xs font-bold text-slate-800"
                >
                  ٤. تضمين ترخيص موقّع HSB2 مسبقاً داخل النسخة (اختياري):
                </label>
                <input
                  id="vault-embed-hsb2"
                  type="text"
                  dir="ltr"
                  spellCheck={false}
                  value={embeddedHsb2Input}
                  onChange={(e) => setEmbeddedHsb2Input(e.target.value)}
                  placeholder="اتركه فارغاً ليُنشئ الكمبيوتر الخارجي سيريالاً خاصاً به، أو الصق توكن HSB2 هنا"
                  className="w-full h-9 rounded-lg border border-slate-300 bg-white px-3 font-mono text-[11px] text-slate-900 focus:border-emerald-600 focus:outline-none"
                />
                {inspectedEmbeddedToken && (
                  <div
                    className={`text-[11px] font-bold px-2.5 py-1.5 rounded-lg border ${
                      inspectedEmbeddedToken.valid &&
                      inspectedEmbeddedToken.activityMode === selectedSector
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {!inspectedEmbeddedToken.valid
                      ? inspectedEmbeddedToken.errorMessage || 'توكن HSB2 غير صحيح'
                      : inspectedEmbeddedToken.activityMode !== selectedSector
                        ? `هذا التوكن لقطاع (${inspectedEmbeddedToken.activityCode}) ولا يطابق القطاع المحدد حالياً`
                        : `سيتم تضمين تفعيل جهاز (${inspectedEmbeddedToken.deviceSerial}) — ${inspectedEmbeddedToken.durationLabelAr}`}
                  </div>
                )}
              </div>

              {/* Primary External-PC Full Test Kit CTA */}
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  runPackagerAction(
                    'external_kit',
                    `تم تنزيل حزمة التجربة والتفعيل الكاملة على كمبيوتر خارجي لقطاع «${selectedSectorMeta.labelAr}» (.ZIP)`,
                    (idToken) =>
                      downloadExternalPcTestKitZip(
                        selectedSector,
                        selectedRole,
                        cleanStart,
                        salonGender,
                        {
                          explicitIdToken: idToken,
                          customStoreName,
                          embeddedLicenseToken: embeddedHsb2Input,
                        }
                      )
                  )
                }
                className="w-full h-13 px-4 rounded-xl bg-[#050C0A] hover:bg-slate-900 border border-emerald-500/40 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 shadow-sm"
              >
                {busyAction === 'external_kit' ? (
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-400 shrink-0" />
                ) : (
                  <PackageCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                )}
                <span>
                  {busyAction === 'external_kit'
                    ? 'جاري تجميع الحزمة المشفرة...'
                    : 'تحميل حزمة التجربة الكاملة على كمبيوتر خارجي (.ZIP) — البرنامج + الـ .EXE + أداة التفعيل'}
                </span>
              </button>

              {/* Build / Download Individual Targets */}
              <div className="grid sm:grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'exe',
                      `تم تجهيز وتنزيل مُسطّب الويندوز (.EXE) لقطاع «${selectedSectorMeta.labelAr}» بنجاح.`,
                      (idToken) =>
                        downloadWindowsDesktopAppInstaller(
                          selectedSector,
                          undefined,
                          cleanStart,
                          salonGender,
                          selectedRole,
                          customStoreName,
                          {
                            explicitIdToken: idToken,
                            customStoreName,
                            embeddedLicenseToken: embeddedHsb2Input,
                          }
                        )
                    )
                  }
                  className="h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Monitor className="h-4 w-4 shrink-0" />
                  <span>
                    {busyAction === 'exe' ? 'جاري بناء .EXE...' : 'تحميل مُسطّب الويندوز فقط (.EXE)'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'html',
                      `تم تجهيز وتنزيل ملف التشغيل الأوفلاين (.HTML) لقطاع «${selectedSectorMeta.labelAr}» بنجاح.`,
                      (idToken) =>
                        downloadStandaloneAppBundle(
                          selectedRole === 'pos_only'
                            ? 'pos'
                            : selectedRole === 'admin_only'
                              ? 'admin'
                              : selectedRole === 'kds_only'
                                ? 'kds'
                                : 'full',
                          selectedSector,
                          cleanStart,
                          salonGender,
                          {
                            explicitIdToken: idToken,
                            customStoreName,
                            embeddedLicenseToken: embeddedHsb2Input,
                          }
                        )
                    )
                  }
                  className="h-12 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <FileCode className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>
                    {busyAction === 'html' ? 'جاري التجميع...' : 'تحميل نسخة أوفلاين مستقلة (.HTML)'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'zip',
                      `تم تجهيز حزمة أندرويد الأوفلاين لقطاع «${selectedSectorMeta.labelAr}» بنجاح.`,
                      (idToken) =>
                        downloadDynamicApkPackageZip(
                          selectedSector,
                          cleanStart,
                          salonGender,
                          {
                            explicitIdToken: idToken,
                            customStoreName,
                            embeddedLicenseToken: embeddedHsb2Input,
                          }
                        )
                    )
                  }
                  className="h-11 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Archive className="h-4 w-4 text-emerald-700 shrink-0" />
                  <span>حزمة أندرويد الشاملة (.ZIP)</span>
                </button>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'shortcut',
                      'تم تنزيل أداة إصلاح اختصارات سطح المكتب الأوفلاين.',
                      () =>
                        downloadDirectDesktopLauncher(
                          selectedSector,
                          customStoreName,
                          salonGender,
                          selectedRole === 'admin_only'
                            ? 'admin'
                            : selectedRole === 'kds_only'
                              ? 'kds'
                              : selectedRole === 'pos_only'
                                ? 'pos'
                                : 'all'
                        )
                    )
                  }
                  className="h-11 px-4 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-900 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  <Download className="h-4 w-4 text-slate-700 shrink-0" />
                  <span>إصلاح اختصارات سطح المكتب الأوفلاين (.bat)</span>
                </button>
              </div>

              <div className="pt-3 border-t border-slate-200 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadStandaloneSalesPlaybook()}
                  className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>دليل عرض المبيعات للقطاعات الـ ١٢</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadStandaloneDeliveryAggregatorBridge()}
                  className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCode className="h-3.5 w-3.5" />
                  <span>وحدة ربط منصات التوصيل</span>
                </button>
              </div>
            </div>

            {/* External Computer Testing & Isolated Authority Guide */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
              <div className="border-b border-slate-200 pb-4">
                <div className="flex items-center gap-2 text-xs font-extrabold text-emerald-700">
                  <ShieldCheck className="h-4 w-4" />
                  <span>تجهيز والتجربة على كمبيوتر خارجي (أوفلاين ١٠٠٪)</span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-6">
                  الموقع العام أصبح للعرض والمحاكي الافتراضي فقط ولا يفتح النظام نهائياً. لتجربة القطاع المختار (<b className="text-slate-900">{selectedSectorMeta.labelAr}</b>) مع التفعيل الكامل على أي كمبيوتر آخر:
                </p>
              </div>

              <ol className="space-y-3 text-xs text-slate-700 leading-6">
                <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="font-extrabold text-slate-900 mb-0.5">
                    ١. نزّل حزمة التجربة الكاملة (.ZIP) أو المُسطّب (.EXE)
                  </div>
                  <span>
                    انقل الملف عبر فلاشة USB إلى الكمبيوتر الخارجي. افتح ملف <code className="font-mono text-emerald-700">.html</code> مباشرة في Chrome/Edge أو شغّل <code className="font-mono text-emerald-700">Hesba-EXE-Setup-Wizard</code> لتثبيته في <code className="font-mono">C:\Users\Public\HesbaPOS</code>.
                  </span>
                </li>
                <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="font-extrabold text-slate-900 mb-0.5">
                    ٢. احصل على سيريال الكمبيوتر الخارجي (HSB-XXXX-XXXX)
                  </div>
                  <span>
                    فور تشغيل البرنامج على الكمبيوتر الخارجي، سيُنشئ بصمة وسيريالاً فريداً خاصاً بذلك الجهاز ويعرضه في شاشة التفعيل.
                  </span>
                </li>
                <li className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="font-extrabold text-slate-900 mb-0.5">
                    ٣. أصدر التفعيل من أداتك المعزولة ومفتاحك المحلي
                  </div>
                  <span>
                    افتح برنامج التفعيل المعزول <code className="font-mono text-amber-700">Hesba-Private-Authority.html</code>، وحمّل ملف مفتاحك الخاص <code className="font-mono">hesba-private-key.local.json</code> (غير موجود بالموقع أو السيرفر)، ثم ولّد كود <code className="font-mono">HSB2...</code>.
                  </span>
                </li>
              </ol>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-950 space-y-2.5">
                <div className="font-extrabold flex items-center gap-1.5">
                  <KeyRound className="h-4 w-4 text-amber-700 shrink-0" />
                  <span>تنزيل أداة التفعيل المعزولة للمالك فقط</span>
                </div>
                <p className="text-[11.5px] leading-5 text-amber-900">
                  ملف <code className="font-mono font-bold">Hesba-Private-Authority.html</code> يحتوي الواجهة فقط بدون المفتاح الخاص، ولا يعمل بدون ملف <code className="font-mono">hesba-private-key.local.json</code> المحفوظ لديك. لا تسلمه أبداً للعملاء.
                </p>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    runPackagerAction(
                      'authority',
                      'تم تنزيل برنامج التفعيل المعزول للمالك (Hesba-Private-Authority.html).',
                      (idToken) => downloadPrivateAuthorityConsole(idToken)
                    )
                  }
                  className="w-full h-10 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {busyAction === 'authority' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <KeyRound className="h-4 w-4" />
                  )}
                  <span>تحميل أداة التفعيل المعزولة (Hesba-Private-Authority.html)</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CLOUD LICENSE PUBLISHING & KILL SWITCH */}
        {activeTab === 'cloud_licenses' && (
          <div className="space-y-6">
            <form
              onSubmit={handlePublishToCloud}
              className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    نشر ترخيص موقّع رقمياً على السحابة
                  </h2>
                  <p className="text-xs text-slate-600 mt-1">
                    الترخيص يُوقّع محلياً على جهازك داخل <code className="font-mono">developer-vault</code> ثم يُلصق هنا ليتمكن جهاز العميل من التفعيل السحابي بضغطة زر وتحتفظ أنت بصلاحية إيقافه فوراً.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => licFileRef.current?.click()}
                  className="h-9 px-3.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>استيراد ملف (.hesbalic)</span>
                </button>
                <input
                  ref={licFileRef}
                  type="file"
                  accept=".hesbalic,.json,.txt"
                  onChange={handleUploadHesbalic}
                  className="hidden"
                />
              </div>

              <div className="space-y-2">
                <label htmlFor="vault-hsb2-input" className="block text-xs font-bold text-slate-800">
                  التوكن الموقّع (HSB2 Token) أو محتوى ملف .hesbalic:
                </label>
                <textarea
                  id="vault-hsb2-input"
                  rows={3}
                  dir="ltr"
                  spellCheck={false}
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="HSB2.<payload_b64u>.<ed25519_sig_b64u>"
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:bg-white focus:border-emerald-600 focus:outline-none"
                />
              </div>

              {tokenInput.trim() && (
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    inspectedToken.valid
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                  }`}
                >
                  {inspectedToken.valid ? (
                    <div className="grid sm:grid-cols-4 gap-3 font-bold">
                      <div>
                        <span className="text-[11px] text-emerald-700 block">سيريال الجهاز</span>
                        <span className="font-mono tabular-nums" dir="ltr">
                          {inspectedToken.deviceSerial}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-emerald-700 block">القطاع المعتمد</span>
                        <span>
                          {inspectedToken.activityMode
                            ? getActivityArabicTitle(inspectedToken.activityMode)
                            : inspectedToken.activityCode}{' '}
                          ({inspectedToken.activityCode})
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-emerald-700 block">الصلاحية</span>
                        <span className="font-mono tabular-nums">
                          {inspectedToken.expiresAtCode}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-emerald-700 block">التوقيع الرقمي</span>
                        <span className="inline-flex items-center gap-1 text-emerald-800">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Ed25519 موثق
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="font-bold">{inspectedToken.errorMessage}</div>
                  )}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="vault-cust-name" className="block text-xs font-bold text-slate-800 mb-1.5">
                    اسم العميل / النشاط التجاري (يُحفظ في السجل السري للمالك):
                  </label>
                  <input
                    id="vault-cust-name"
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="مثال: كافيه رويال — أ. أحمد محمود"
                    className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-medium text-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="vault-cust-phone" className="block text-xs font-bold text-slate-800 mb-1.5">
                    رقم هاتف العميل (واتساب المتابعة):
                  </label>
                  <input
                    id="vault-cust-phone"
                    type="text"
                    dir="ltr"
                    required
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="01012345678"
                    className="w-full h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-mono font-bold text-slate-900"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isPublishing || !inspectedToken.valid}
                className="h-11 px-6 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isPublishing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CloudUpload className="h-4 w-4" />
                )}
                <span>نشر وتفعيل الترخيص سحابياً للجهاز</span>
              </button>
            </form>

            {/* Issued Licenses Ledger + Remote Kill Switch */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    سجل الأجهزة والتراخيص المصدرة ({licenses.length})
                  </h3>
                  <p className="text-xs text-slate-500">
                    تحكم فوري بالإيقاف عن بُعد (Remote Kill Switch) أو إعادة التفعيل لأي جهاز
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="h-3.5 w-3.5 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={ledgerSearch}
                      onChange={(e) => setLedgerSearch(e.target.value)}
                      placeholder="بحث بالسيريال أو الاسم..."
                      className="h-9 pr-8 pl-3 rounded-lg border border-slate-300 bg-slate-50 text-xs font-medium text-slate-900 w-52"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={refreshCloudLedger}
                    disabled={isLoadingLedger}
                    className="h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isLoadingLedger ? 'animate-spin' : ''}`} />
                    <span>تحديث</span>
                  </button>
                </div>
              </div>

              {isLoadingLedger ? (
                <div className="py-10 text-center text-xs font-bold text-slate-500">
                  جاري جلب سجل التراخيص من Firestore...
                </div>
              ) : filteredLicenses.length === 0 ? (
                <div className="py-10 text-center text-xs font-semibold text-slate-500 border border-dashed border-slate-200 rounded-xl">
                  لا توجد تراخيص سحابية منشورة مطابقة حالياً. الصق توكن HSB2 بالأعلى لنشر أول جهاز.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2.5 px-3 font-bold">سيريال الجهاز</th>
                        <th className="py-2.5 px-3 font-bold">القطاع</th>
                        <th className="py-2.5 px-3 font-bold">العميل والهاتف</th>
                        <th className="py-2.5 px-3 font-bold">الانتهاء</th>
                        <th className="py-2.5 px-3 font-bold">الحالة</th>
                        <th className="py-2.5 px-3 font-bold">التحكم</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredLicenses.map((lic) => {
                        const liveAct = activationStatusMap.get(lic.deviceSerial);
                        const isRevoked = liveAct ? liveAct.revoked : lic.revoked;
                        return (
                          <tr key={lic.licenseId} className="hover:bg-slate-50/70">
                            <td className="py-3 px-3 font-mono font-bold text-slate-900 tabular-nums" dir="ltr">
                              {lic.deviceSerial}
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-emerald-700">
                              {lic.activityCode}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-bold text-slate-900">{lic.customerName}</div>
                              <div className="text-[11px] font-mono text-slate-500 tabular-nums" dir="ltr">
                                {lic.customerPhone}
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono text-slate-700 tabular-nums">
                              {lic.expiresAt}
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                                  isRevoked
                                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                }`}
                              >
                                {isRevoked ? 'موقوف عن بُعد' : 'مفعّل وساري'}
                              </span>
                            </td>
                            <td className="py-3 px-3">
                              <button
                                type="button"
                                disabled={togglingSerial === lic.deviceSerial}
                                onClick={() => handleToggleRevoke(lic)}
                                className={`h-8 px-3 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                                  isRevoked
                                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                    : 'bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200'
                                }`}
                              >
                                {isRevoked ? (
                                  <>
                                    <Power className="h-3.5 w-3.5" />
                                    <span>إعادة تفعيل</span>
                                  </>
                                ) : (
                                  <>
                                    <Ban className="h-3.5 w-3.5" />
                                    <span>إيقاف فوري</span>
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: OFFLINE SIGNING AUTHORITY GUIDE */}
        {activeTab === 'offline_authority' && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
              <div className="h-10 w-10 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
                <KeyRound className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  معمل التوقيع الرقمي المعزول (Zero-Secret Architecture)
                </h2>
                <p className="text-xs text-slate-600">
                  المفتاح الخاص للتوقيع (Ed25519 Private Key) لا يدخل الكود المصدري للموقع ولا الخادم السحابي إطلاقاً.
                </p>
              </div>
            </div>

            <div className="grid md:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                <div className="font-mono font-bold text-emerald-700">STEP 01 · التجهيز والتسليم</div>
                <div className="font-extrabold text-slate-900 text-sm">
                  تصدير نسخة العميل من الخزنة
                </div>
                <p className="text-slate-600 leading-6">
                  من تبويب «بناء وتصدير حزم العملاء» تختار القطاع والاسم وتنزّل ملف الـ .EXE أو الـ .HTML وترسله للعميل مباشرة. العميل يرى فقط رقم جهازه (HSB-XXXX-XXXX).
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                <div className="font-mono font-bold text-amber-700">STEP 02 · التوقيع الأوفلاين</div>
                <div className="font-extrabold text-slate-900 text-sm">
                  توليد التوكن من جهازك الشخصي
                </div>
                <p className="text-slate-600 leading-6">
                  شغّل مولد التراخيص المعزول على حاسوبك الشخصي فقط لأخذ سيريال العميل وإصدار كود <code className="font-mono">HSB2....</code> أو ملف <code className="font-mono">.hesbalic</code>.
                </p>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                <div className="font-mono font-bold text-emerald-700">STEP 03 · التفعيل والتحكم</div>
                <div className="font-extrabold text-slate-900 text-sm">
                  تفعيل فوري + إيقاف عن بُعد
                </div>
                <p className="text-slate-600 leading-6">
                  الصق التوكن في تبويب «نشر وإدارة التراخيص السحابية» ليتم ربطه بسيريال العميل في Firestore، أو أرسل له ملف <code className="font-mono">.hesbalic</code> لتفعيل أوفلاين ١٠٠٪.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                dir="ltr"
                className="flex-1 min-w-[260px] rounded-xl bg-[#050C0A] text-emerald-300 font-mono text-xs p-4 border border-emerald-500/20 space-y-1.5"
              >
                <div className="text-slate-400"># Launch local offline Ed25519 License Authority on your machine:</div>
                <div>node developer-vault/start-authority.mjs</div>
              </div>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() =>
                  runPackagerAction(
                    'authority_tab3',
                    'تم تنزيل أداة التفعيل المعزولة (Hesba-Private-Authority.html).',
                    (idToken) => downloadPrivateAuthorityConsole(idToken)
                  )
                }
                className="h-12 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shrink-0"
              >
                {busyAction === 'authority_tab3' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                <span>تنزيل Hesba-Private-Authority.html</span>
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default OwnerDistributionVault;
